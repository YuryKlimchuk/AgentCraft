#!/usr/bin/env bash
# AgentCraft — setup/update script.
# Assembles Pi agents from the core contracts + Pi adapters and installs the
# AgentCraft assets into a target repository.
#
# Usage:
#   ./setup.sh [--update] [target-directory]   # default: current directory
#
#   --update  overwrite only files AgentCraft itself installed (tracked in
#             .pi/agentcraft-manifest); locally modified or foreign files are
#             skipped with a warning. AGENTS.md, openspec/config.yaml and the
#             OpenSpec schema files are never overwritten.
#   Default   additive: adds missing files, never overwrites.
set -euo pipefail

usage() {
  echo "Usage: ./setup.sh [--update] [target-directory]" >&2
  echo "  --update  overwrite AgentCraft-installed files only (default: additive)" >&2
}

UPDATE=0
TARGET="."
while [ $# -gt 0 ]; do
  case "$1" in
    --update|-u) UPDATE=1 ;;
    -h|--help) usage; exit 0 ;;
    -*) echo "Error: unknown option: $1" >&2; usage; exit 1 ;;
    *) TARGET="$1" ;;
  esac
  shift
done

SRC="$(cd "$(dirname "$0")" && pwd)"

if [ ! -d "$TARGET" ]; then
  echo "Error: target directory does not exist: $TARGET" >&2
  exit 1
fi

TARGET_ABS="$(cd "$TARGET" && pwd)"
if [ "$TARGET_ABS" = "$SRC" ]; then
  echo "Error: target directory is the AgentCraft source itself ($SRC). Run setup.sh in a different target repository." >&2
  exit 1
fi

echo "AgentCraft setup → $TARGET_ABS"

# 0. Never write through symlinks.
#    - Refuse symlinked parents, files, and ambiguous paths (likely user-owned):
#      .pi, docs, openspec, AGENTS.md.
#    - Replace a stray symlink with a real directory only for leaf directories
#      that AgentCraft fully owns: .pi/agents, .pi/skills, docs/agentcraft.
#    Below, copying is additive by default (adds missing files, never overwrites);
#    with --update it overwrites AgentCraft-managed files. Either way setup.sh
#    never deletes the target's own content.
refuse_symlink() {
  local p="$1"
  if [ -L "$p" ]; then
    echo "Error: refusing to write through symlink: $p" >&2
    echo "       Remove the symlink or run setup.sh against a real directory." >&2
    exit 1
  fi
}

ensure_real_dir() {
  local d="$1"
  if [ -L "$d" ]; then
    rm -f "$d"
  fi
  mkdir -p "$d"
}

refuse_symlink "$TARGET/.pi"
refuse_symlink "$TARGET/docs"
refuse_symlink "$TARGET/openspec"
refuse_symlink "$TARGET/AGENTS.md"

ensure_real_dir "$TARGET/.pi/agents"
ensure_real_dir "$TARGET/.pi/skills"
ensure_real_dir "$TARGET/docs/agentcraft"

# Intermediate directories and schema/template parents are checked after their
# parents are ensured real: a symlink here would let a copy write outside the
# target tree.
refuse_symlink "$TARGET/docs/agentcraft/agents"
refuse_symlink "$TARGET/openspec/schemas"
refuse_symlink "$TARGET/openspec/schemas/agentcraft"

# Manifest: records, for each managed file, the sha256 of the installed content.
# --update overwrites a file only when its current hash matches what a previous
# AgentCraft install recorded, so a locally modified or foreign same-named file
# is never clobbered.
MANIFEST="$TARGET_ABS/.pi/agentcraft-manifest"
NEW_MANIFEST="$TARGET_ABS/.pi/agentcraft-manifest.tmp"
STAGE="$(mktemp -d)"
trap 'rm -rf "$STAGE"; rm -f "$NEW_MANIFEST"' EXIT
: > "$NEW_MANIFEST"

hash_file() {
  if command -v sha256sum >/dev/null 2>&1; then
    sha256sum "$1" | cut -d' ' -f1
  elif command -v shasum >/dev/null 2>&1; then
    shasum -a 256 "$1" | cut -d' ' -f1
  elif command -v openssl >/dev/null 2>&1; then
    openssl dgst -sha256 "$1" | awk '{print $NF}'
  else
    echo "Error: no sha256 tool available (sha256sum, shasum, or openssl required)" >&2
    exit 1
  fi
}

manifest_hash() {
  local key="$1"
  [ -f "$MANIFEST" ] || return 0
  awk -v k="$key" '$2 == k { print $1; exit }' "$MANIFEST"
}

manifest_add() {
  printf '%s %s\n' "$1" "$2" >> "$NEW_MANIFEST"
}

install_one() {
  local src="$1" dest="$2" key="$3"
  local src_hash dest_hash old_hash

  # Never write through a symlink inside a managed tree.
  if [ -L "$dest" ]; then
    echo "  skip (symlink): $key" >&2
    old_hash="$(manifest_hash "$key")"
    [ -n "$old_hash" ] && manifest_add "$old_hash" "$key"
    return 0
  fi

  src_hash="$(hash_file "$src")"

  if [ ! -e "$dest" ]; then
    mkdir -p "$(dirname "$dest")"
    cp "$src" "$dest"
    manifest_add "$src_hash" "$key"
    return 0
  fi

  old_hash="$(manifest_hash "$key")"
  dest_hash="$(hash_file "$dest")"

  # Already identical to the source: claim it as AgentCraft-managed.
  if [ "$dest_hash" = "$src_hash" ]; then
    manifest_add "$src_hash" "$key"
    return 0
  fi

  # Differs from source.
  if [ "$UPDATE" -eq 1 ] && [ -n "$old_hash" ] && [ "$dest_hash" = "$old_hash" ]; then
    # Unmodified AgentCraft content → overwrite with the new version.
    cp "$src" "$dest"
    manifest_add "$src_hash" "$key"
  else
    # Additive install, or a locally modified / foreign file: leave it alone.
    [ -n "$old_hash" ] && manifest_add "$old_hash" "$key"
    if [ "$UPDATE" -eq 1 ]; then
      echo "  skip (locally modified or foreign): $key" >&2
    fi
  fi
}

install_tree() {
  local src_dir="$1" dest_dir="$2" prefix="$3"
  local f rel
  while IFS= read -r -d '' f; do
    rel="${f#"$src_dir"/}"
    install_one "$f" "$dest_dir/$rel" "$prefix/$rel"
  done < <(find "$src_dir" -type f -print0)
}

# Print the body of a core contract: everything after its frontmatter block
# (the second `---` line), with leading blank lines removed so the assembled
# agent has exactly one frontmatter block and a single blank separator.
core_body() {
  awk '
    n >= 2 { print; next }
    /^---[[:space:]]*$/ { n++; next }
  ' "$1" | sed '/./,$!d'
}

# Assemble every core contract + its Pi adapter into the staging directory.
# The Pi adapter is frontmatter-only; the core body follows it, so the result
# has a single frontmatter block. A missing adapter is an error.
assemble_agents() {
  local core id pi
  mkdir -p "$STAGE/agents"
  for core in "$SRC"/agents/*.md; do
    [ -f "$core" ] || continue
    [ "$(basename "$core")" = "README.md" ] && continue
    id="$(basename "$core" .md)"
    pi="$SRC/platforms/pi/agents/$id.md"
    if [ ! -f "$pi" ]; then
      echo "Error: no Pi adapter for agent '$id' (expected platforms/pi/agents/$id.md)" >&2
      exit 1
    fi
    {
      cat "$pi"
      printf '\n'
      core_body "$core"
    } > "$STAGE/agents/$id.md"
  done
}

# Copy skill directories (those that contain a SKILL.md) into .pi/skills,
# preserving the relative path from skills/. Only the top-most unique parent
# directories are installed: a nested SKILL.md is already covered by its
# ancestor. Iteration 1 ships no skills, so this normally installs nothing.
install_skills() {
  [ -d "$SRC/skills" ] || return 0

  local skill_files
  if ! skill_files="$(find "$SRC/skills" -name 'SKILL.md' -print)"; then
    echo "Error: failed to enumerate skills under $SRC/skills" >&2
    return 1
  fi

  local dirs=""
  local skill_file rel
  while IFS= read -r skill_file; do
    [ -n "$skill_file" ] || continue
    rel="$(dirname "${skill_file#"$SRC/skills"/}")"
    dirs="${dirs}${dirs:+$'\n'}${rel}"
  done <<< "$skill_files"

  local prev=""
  while IFS= read -r rel; do
    [ -n "$rel" ] || continue
    if [ -n "$prev" ] && [[ "$rel" == "$prev"/* ]]; then
      continue
    fi
    install_tree "$SRC/skills/$rel" "$TARGET_ABS/.pi/skills/$rel" ".pi/skills/$rel"
    prev="$rel"
  done <<< "$(printf '%s\n' "$dirs" | sort -u)"
}

# Reference copies for humans, under docs/agentcraft/, preserving source paths.
install_docs() {
  local src_file rel
  while IFS= read -r -d '' src_file; do
    rel="${src_file#"$SRC"/}"
    install_one "$src_file" "$TARGET_ABS/docs/agentcraft/$rel" "docs/agentcraft/$rel"
  done < <(find "$SRC/agents" -maxdepth 1 -type f -name '*.md' -print0)

  for rel in \
    skills/README.md \
    quality-gates/README.md \
    workflows/README.md \
    integrations/openspec/README.md \
    platforms/README.md \
    platforms/pi/README.md; do
    src_file="$SRC/$rel"
    [ -f "$src_file" ] || continue
    install_one "$src_file" "$TARGET_ABS/docs/agentcraft/$rel" "docs/agentcraft/$rel"
  done
}

# 1. Agents (.pi/agents) — assembled from core + Pi adapter.
assemble_agents
install_tree "$STAGE/agents" "$TARGET_ABS/.pi/agents" ".pi/agents"

# 2. Skills (.pi/skills) — skill directories containing SKILL.md.
install_skills

# 3. Documentation (docs/agentcraft/).
install_docs

# 4. OpenSpec config (only if absent; never overwritten).
if [ -f "$TARGET/openspec/config.yaml" ]; then
  echo "  skip openspec/config.yaml (already exists)"
elif [ -f "$SRC/integrations/openspec/config.yaml" ]; then
  mkdir -p "$TARGET/openspec"
  cp "$SRC/integrations/openspec/config.yaml" "$TARGET/openspec/config.yaml"
fi

# 5. OpenSpec schema files (only if absent; never overwritten).
install_openspec_schema() {
  local src_dir="$SRC/integrations/openspec/schemas/agentcraft"
  local dest_dir="$TARGET_ABS/openspec/schemas/agentcraft"
  [ -d "$src_dir" ] || return 0
  local f rel
  while IFS= read -r -d '' f; do
    rel="${f#"$src_dir"/}"
    if [ -L "$dest_dir/$rel" ]; then
      echo "  skip (symlink): openspec/schemas/agentcraft/$rel" >&2
    elif [ -e "$dest_dir/$rel" ]; then
      echo "  skip openspec/schemas/agentcraft/$rel (already exists)"
    else
      mkdir -p "$(dirname "$dest_dir/$rel")"
      cp "$f" "$dest_dir/$rel"
    fi
  done < <(find "$src_dir" -type f -print0)
}
install_openspec_schema

# 6. AGENTS.md — copy the neutral template only when the target has none.
#    An existing AGENTS.md is left untouched (it may define its own instructions).
if [ -f "$TARGET/AGENTS.md" ]; then
  echo "  skip AGENTS.md (already exists)"
else
  cp "$SRC/templates/AGENTS.md" "$TARGET/AGENTS.md"
  echo "  copied AGENTS.md template"
fi

# 7. Version stamp and manifest — record what was installed.
write_version_stamp() {
  local commit="unknown"
  if command -v git >/dev/null 2>&1 && git -C "$SRC" rev-parse --verify HEAD >/dev/null 2>&1; then
    commit="$(git -C "$SRC" rev-parse HEAD)"
  fi
  {
    echo "agentcraft-commit: $commit"
    echo "installed-at: $(date -u +%Y-%m-%dT%H:%M:%SZ)"
  } > "$TARGET_ABS/.pi/agentcraft-version"
}
write_version_stamp
sort -k2 "$NEW_MANIFEST" > "$MANIFEST"
rm -f "$NEW_MANIFEST"

echo "Done. Review .pi/agents, .pi/skills, docs/agentcraft/, openspec/, AGENTS.md."
