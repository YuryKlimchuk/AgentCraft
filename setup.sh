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

die() {
  printf 'Error: %s\n' "$*" >&2
  exit 1
}

SRC="$(CDPATH= cd -P -- "$(dirname "$0")" && pwd -P)"
[ -d "$TARGET" ] || die "target directory does not exist: $TARGET"
TARGET_ABS="$(CDPATH= cd -P -- "$TARGET" && pwd -P)"
if [ "$TARGET_ABS" = "$SRC" ] || [ "$TARGET_ABS" -ef "$SRC" ]; then
  die "target directory is the AgentCraft source itself ($SRC). Run setup.sh in a different target repository."
fi

echo "AgentCraft setup → $TARGET_ABS"

# Walk from the physical root: a checked leaf alone says nothing about its parents.
# These checks assume the target tree is not being changed concurrently.
check_path() {
  local rest="$1" kind="$2" create_dirs="${3:-0}"
  local path="${TARGET_ABS%/}" part expected
  while :; do
    if [[ "$rest" == */* ]]; then
      part="${rest%%/*}"; rest="${rest#*/}"; expected=directory
    else
      part="$rest"; rest=""; expected="$kind"
    fi
    case "$part" in ''|.|..) die "invalid installation path: $1" ;; esac
    path="$path/$part"
    if [ -L "$path" ]; then
      die "refusing symlink at installation path: $path"
    elif [ -e "$path" ]; then
      if [ "$expected" = directory ]; then
        [ -d "$path" ] || die "expected a directory at installation path: $path"
      else
        [ -f "$path" ] || die "expected a regular file at installation path: $path"
      fi
    elif [ "$expected" = directory ] && [ "$create_dirs" -eq 1 ]; then
      mkdir "$path" || die "could not create installation directory: $path"
    fi
    [ -n "$rest" ] || break
  done
}

MANIFEST_KEY=.pi/agentcraft-manifest
VERSION_KEY=.pi/agentcraft-version
MANIFEST="$TARGET_ABS/$MANIFEST_KEY"
check_path "$MANIFEST_KEY" file
check_path "$VERSION_KEY" file
check_path AGENTS.md file
check_path openspec/config.yaml file
for dir in .pi/agents .pi/skills docs/agentcraft; do
  check_path "$dir" directory
done

STAGE=""
ASSET_STAGE=""
METADATA_STAGE=""
cleanup() {
  [ -z "$ASSET_STAGE" ] || rm -rf "$ASSET_STAGE"
  [ -z "$METADATA_STAGE" ] || rm -rf "$METADATA_STAGE"
  [ -z "$STAGE" ] || rm -rf "$STAGE"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
STAGE="$(mktemp -d)"

hash_file() {
  # Hash stdin so tool-specific escaping of path names cannot affect the digest.
  if command -v sha256sum >/dev/null 2>&1; then
    sha256sum < "$1" | cut -d' ' -f1
  elif command -v shasum >/dev/null 2>&1; then
    shasum -a 256 < "$1" | cut -d' ' -f1
  elif command -v openssl >/dev/null 2>&1; then
    openssl dgst -sha256 < "$1" | awk '{print $NF}'
  else
    die "no sha256 tool available (sha256sum, shasum, or openssl required)"
  fi
}

manifest_hash() {
  [ -f "$MANIFEST" ] || return 0
  AGENTCRAFT_KEY="$1" awk '
    substr($0, 65, 1) == " " && substr($0, 66) == ENVIRON["AGENTCRAFT_KEY"] {
      hash = substr($0, 1, 64); entries++
    }
    END { if (entries == 1 && hash ~ /^[0-9a-f]+$/) print hash }
  ' "$MANIFEST"
}

prepare_manifest() {
  local hash="$1" key="$2"
  check_path "$MANIFEST_KEY" file
  if [ -f "$MANIFEST" ]; then
    AGENTCRAFT_KEY="$key" awk '
      substr($0, 65, 1) != " " || substr($0, 66) != ENVIRON["AGENTCRAFT_KEY"]
    ' "$MANIFEST" > "$STAGE/manifest"
  else
    : > "$STAGE/manifest"
  fi
  printf '%s %s\n' "$hash" "$key" >> "$STAGE/manifest"
  LC_ALL=C sort -k2 "$STAGE/manifest" > "$METADATA_STAGE/manifest"
}

publish_metadata() {
  local name="$1" key="$2"
  check_path "$key" file
  mv -f "$METADATA_STAGE/$name" "$TARGET_ABS/$key"
}

stage_asset() {
  local src="$1" key="$2" dest="$TARGET_ABS/$2"
  check_path "$key" file 1
  # Stage next to the destination to keep the final rename on the same filesystem.
  ASSET_STAGE="$(mktemp -d "${dest%/*}/.agentcraft.XXXXXX")"
  if [ -f "$dest" ]; then
    cp -p "$dest" "$ASSET_STAGE/file"
  fi
  cp "$src" "$ASSET_STAGE/file"
}

publish_asset() {
  local key="$1"
  check_path "$key" file
  mv -f "$ASSET_STAGE/file" "$TARGET_ABS/$key"
}

remove_asset_stage() {
  rmdir "$ASSET_STAGE"
  ASSET_STAGE=""
}

install_managed() {
  local src="$1" key="$2" dest="$TARGET_ABS/$2"
  local src_hash dest_hash old_hash
  case "$key" in *$'\n'*) die "cannot record a path with a newline in the manifest: $key" ;; esac
  check_path "$key" file
  src_hash="$(hash_file "$src")"

  if [ -f "$dest" ]; then
    [ "$UPDATE" -eq 1 ] || return 0
    dest_hash="$(hash_file "$dest")"
    # Identical content is not proof of ownership; leave its entry (if any) alone.
    [ "$dest_hash" != "$src_hash" ] || return 0
    check_path "$MANIFEST_KEY" file
    old_hash="$(manifest_hash "$key")"
    if [ "$dest_hash" != "$old_hash" ]; then
      echo "  skip (locally modified or foreign): $key" >&2
      return 0
    fi
  fi

  stage_asset "$src" "$key"
  prepare_manifest "$src_hash" "$key"
  publish_asset "$key"
  # Checkpoint each successful asset. The two renames are not a transaction:
  # if interrupted between them, the new content is not proven on retry.
  publish_metadata manifest "$MANIFEST_KEY"
  remove_asset_stage
}

install_if_absent() {
  local src="$1" key="$2"
  check_path "$key" file
  if [ -f "$TARGET_ABS/$key" ]; then
    echo "  skip $key (already exists)"
  else
    stage_asset "$src" "$key"
    publish_asset "$key"
    remove_asset_stage
  fi
}

enumerate_files() {
  local list="$1" root="$2"; shift 2
  find "$root" "$@" -type f -print0 > "$list" || die "failed to enumerate files under $root"
}

install_tree() {
  local src_dir="$1" prefix="$2" install_file="$3"
  local f
  enumerate_files "$STAGE/files" "$src_dir"
  while IFS= read -r -d '' f; do
    "$install_file" "$f" "$prefix/${f#"$src_dir"/}"
  done < "$STAGE/files"
}

# Locate the first nonblank line after frontmatter, then copy the body bytes as-is.
core_body() {
  local body_line
  if ! body_line="$(awk '
    NR == 1 { if ($0 !~ /^---[ \t]*\r?$/) exit 1; next }
    !closed { if ($0 ~ /^---[ \t]*\r?$/) closed = 1; next }
    /[^[:space:]]/ { print NR; exit }
  ' "$1")" || [ -z "$body_line" ]; then
    die "expected frontmatter on the first line and a nonempty contract body in $1"
  fi
  tail -n "+$body_line" "$1"
}

assemble_agents() {
  local core id pi
  mkdir "$STAGE/agents"
  for core in "$SRC"/agents/*.md; do
    [ -f "$core" ] || continue
    [ "${core##*/}" != README.md ] || continue
    id="${core##*/}"
    pi="$SRC/platforms/pi/agents/$id"
    [ -f "$pi" ] || die "no Pi adapter for agent '${id%.md}' (expected platforms/pi/agents/$id)"
    {
      cat "$pi"
      printf '\n'
      core_body "$core"
    } > "$STAGE/agents/$id"
  done
}

# A skill includes its whole directory. A nested SKILL.md is already covered by
# an ancestor that also has a SKILL.md, so install only the top-most directories.
install_skills() {
  local root="$SRC/skills" skill dir parent prefix
  [ -d "$root" ] || return 0
  enumerate_files "$STAGE/skills" "$root" -name SKILL.md
  while IFS= read -r -d '' skill; do
    dir="${skill%/*}"
    parent="$dir"
    while [ "$parent" != "$root" ]; do
      parent="${parent%/*}"
      if [ -f "$parent/SKILL.md" ] && [ ! -L "$parent/SKILL.md" ]; then
        continue 2
      fi
    done
    prefix=.pi/skills
    [ "$dir" = "$root" ] || prefix="$prefix/${dir#"$root"/}"
    install_tree "$dir" "$prefix" install_managed
  done < "$STAGE/skills"
}

install_root_markdown_docs() {
  local dir="$1" src_file
  enumerate_files "$STAGE/files" "$SRC/$dir" -maxdepth 1 -name '*.md'
  while IFS= read -r -d '' src_file; do
    install_managed "$src_file" "docs/agentcraft/${src_file#"$SRC"/}"
  done < "$STAGE/files"
}

# Reference copies for humans, under docs/agentcraft/, preserving source paths.
install_docs() {
  local src_file rel
  install_root_markdown_docs agents
  if [ -d "$SRC/quality-gates" ]; then
    install_root_markdown_docs quality-gates
  fi
  if [ -d "$SRC/workflows" ]; then
    install_root_markdown_docs workflows
  fi

  for rel in \
    skills/README.md \
    integrations/openspec/README.md \
    platforms/README.md \
    platforms/pi/README.md; do
    src_file="$SRC/$rel"
    [ -f "$src_file" ] || continue
    install_managed "$src_file" "docs/agentcraft/$rel"
  done
}

assemble_agents
for dir in .pi/agents .pi/skills docs/agentcraft; do
  check_path "$dir" directory 1
done
METADATA_STAGE="$(mktemp -d "$TARGET_ABS/.pi/.agentcraft.XXXXXX")"

install_tree "$STAGE/agents" .pi/agents install_managed
install_skills
install_docs

openspec="$SRC/integrations/openspec"
if [ -f "$openspec/config.yaml" ]; then
  install_if_absent "$openspec/config.yaml" openspec/config.yaml
fi
if [ -d "$openspec/schemas/agentcraft" ]; then
  install_tree "$openspec/schemas/agentcraft" openspec/schemas/agentcraft install_if_absent
fi
install_if_absent "$SRC/templates/AGENTS.md" AGENTS.md

write_version_stamp() {
  local commit checkout installed_at
  commit=unknown
  if command -v git >/dev/null 2>&1 &&
     checkout="$(git -C "$SRC" rev-parse --show-toplevel 2>/dev/null)" && [ "$checkout" -ef "$SRC" ]; then
    commit="$(git -C "$SRC" rev-parse --verify HEAD 2>/dev/null)" || commit=unknown
  fi
  installed_at="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
  printf 'agentcraft-commit: %s\ninstalled-at: %s\n' "$commit" "$installed_at" > "$METADATA_STAGE/version"
  publish_metadata version "$VERSION_KEY"
}

check_path "$MANIFEST_KEY" file
if [ ! -f "$MANIFEST" ]; then
  : > "$METADATA_STAGE/manifest"
  publish_metadata manifest "$MANIFEST_KEY"
fi
write_version_stamp

echo "Done. Review .pi/agents, .pi/skills, docs/agentcraft/, openspec/, AGENTS.md."
