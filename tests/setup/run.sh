#!/usr/bin/env bash
# Offline regressions for setup.sh and install.sh, using disposable fixtures.
set -euo pipefail

SRC="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
SETUP="$SRC/setup.sh"
INSTALL="$SRC/install.sh"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

PASS=0
FAIL=0

ok()  { PASS=$((PASS+1)); echo "ok   - $1"; }
bad() { FAIL=$((FAIL+1)); echo "FAIL - $1"; }
new_target() { mktemp -d "$WORK/${1:-target}.XXXXXX"; }
show_log() { sed 's/^/       /' "$WORK/log" >&2; }

expect_success() {
  local desc="$1"; shift
  if "$@" > "$WORK/log" 2>&1; then
    ok "$desc"
  else
    bad "$desc (command exited nonzero)"
    show_log
  fi
}

expect_failure() {
  local desc="$1" diagnostic="$2"; shift 2
  if "$@" > "$WORK/log" 2>&1; then
    bad "$desc (command unexpectedly succeeded)"
    show_log
  elif ! grep -Fq -- "$diagnostic" "$WORK/log" || grep -q '^Done\.' "$WORK/log"; then
    bad "$desc (unexpected diagnostic)"
    show_log
  else
    ok "$desc"
  fi
}

assert_eq_file() {
  if cmp -s "$2" "$3"; then ok "$1"; else bad "$1 ($3 != $2)"; fi
}

hash_file() {
  if command -v sha256sum >/dev/null 2>&1; then
    sha256sum < "$1" | cut -d' ' -f1
  elif command -v shasum >/dev/null 2>&1; then
    shasum -a 256 < "$1" | cut -d' ' -f1
  else
    openssl dgst -sha256 < "$1" | awk '{print $NF}'
  fi
}

assert_no_stage() {
  if [ -z "$(find "$1" -name '.agentcraft.*' -print)" ]; then
    ok "  no staging paths remain"
  else
    bad "  staging paths remain under $1"
  fi
}

# --- Fresh installation: independent byte comparisons and inventory -------
reference_docs() {
  printf '%s\n' agents/*.md skills/README.md quality-gates/*.md workflows/*.md \
    integrations/openspec/README.md platforms/README.md platforms/pi/README.md
}

fresh_inventory() (
  cd "$SRC"
  printf '%s\n' .pi/agentcraft-manifest .pi/agentcraft-version AGENTS.md openspec/config.yaml
  printf '%s\n' platforms/pi/agents/*.md | sed 's|^platforms/pi/|.pi/|'
  reference_docs | sed 's|^|docs/agentcraft/|'
  find skills -type f -name SKILL.md | while IFS= read -r skill; do
    find "${skill%/*}" -type f
  done | LC_ALL=C sort -u | sed 's|^|.pi/|'
  find integrations/openspec/schemas/agentcraft -type f | sed 's|^integrations/||'
)

assert_inventory() {
  local desc="$1" target="$2"
  (cd "$target" && find . ! -type d -print) | sed 's|^\./||' | LC_ALL=C sort > "$WORK/actual-list"
  if diff -u "$WORK/expected-list" "$WORK/actual-list" > "$WORK/log"; then
    ok "$desc"
  else
    bad "$desc"
    show_log
  fi
}

snapshot_target() (
  cd "$1"
  find . -print | LC_ALL=C sort | while IFS= read -r item; do
    if [ "$item" = ./.pi/agentcraft-version ]; then
      sed '/^installed-at: /d' "$item"
    elif [ -f "$item" ]; then
      printf '%s %s\n' "$(hash_file "$item")" "$item"
    else
      printf '%s\n' "$item"
    fi
  done
)

fresh_inventory | LC_ALL=C sort > "$WORK/expected-list"
t="$(new_target 'fresh with spaces')"
expect_success "fresh setup copies assets" "$SETUP" "$t"
assert_inventory "  setup leaves exactly the expected files" "$t"
for core in "$SRC"/agents/*.md; do
  name="${core##*/}"
  [ "$name" != README.md ] || continue
  # The published contracts have an Identity section; the fixture below checks
  # arbitrary bodies without using a test copy of setup's frontmatter parser.
  {
    cat "$SRC/platforms/pi/agents/$name"
    printf '\n'
    sed -n '/^## Identity[[:space:]]*$/,$p' "$core"
  } > "$WORK/expected-agent"
  assert_eq_file "  $name matches Pi frontmatter plus the full contract body" "$WORK/expected-agent" "$t/.pi/agents/$name"
done
while IFS= read -r rel; do
  assert_eq_file "  reference copy of $rel matches source" "$SRC/$rel" "$t/docs/agentcraft/$rel"
done < <(cd "$SRC" && reference_docs)
while IFS= read -r rel; do
  assert_eq_file "  $rel matches source" "$SRC/integrations/$rel" "$t/$rel"
done < <(grep '^openspec/' "$WORK/expected-list")
assert_eq_file "  AGENTS.md is the neutral template" "$SRC/templates/AGENTS.md" "$t/AGENTS.md"
if [ -d "$t/.pi/skills" ] && [ ! -L "$t/.pi/skills" ]; then
  ok "  .pi/skills is a real directory"
else
  bad "  expected a real .pi/skills directory"
fi
if [ -d "$t/.pi/skills/review" ] && [ ! -e "$t/.pi/skills/code-review" ]; then
  ok "  Code Reviewer skills stay outside the v1 cleanup path"
else
  bad "  expected review group and no legacy code-review directory"
fi
while IFS= read -r rel; do
  assert_eq_file "  installed $rel matches source" "$SRC/${rel#.pi/}" "$t/$rel"
done < <(grep '^\.pi/skills/' "$WORK/expected-list")
awk '/^(\.pi\/(agents|skills)|docs\/agentcraft)\//' "$WORK/expected-list" > "$WORK/managed-list"
cut -c 66- "$t/.pi/agentcraft-manifest" > "$WORK/manifest-list"
assert_eq_file "  fresh manifest tracks exactly the managed assets" "$WORK/managed-list" "$WORK/manifest-list"
if grep -q '^agentcraft-commit: ' "$t/.pi/agentcraft-version" &&
   grep -q '^installed-at: ' "$t/.pi/agentcraft-version"; then
  ok "  version stamp contains the revision and timestamp"
else
  bad "  version stamp is missing required fields"
fi
expect_success "installed Markdown links resolve across the whole fresh target" node "$SRC/tests/check-links.mjs" "$t"
snapshot_target "$t" > "$WORK/snapshot-before"
expect_success "second setup run succeeds" "$SETUP" "$t"
snapshot_target "$t" > "$WORK/snapshot-after"
assert_eq_file "  all paths and contents unchanged except the version timestamp" "$WORK/snapshot-before" "$WORK/snapshot-after"

# --- Assembly and frontmatter edge cases exercise the actual installer ------
fixture="$(new_target 'source with spaces')"
cp -R "$SETUP" "$SRC/agents" "$SRC/platforms" "$SRC/skills" "$SRC/quality-gates" \
  "$SRC/workflows" "$SRC/integrations" "$SRC/templates" "$fixture"
fsetup="$fixture/setup.sh"
core="$fixture/agents/architect.md"
cp "$core" "$WORK/original-core"
printf '## Fixture\r\n\r\n---\r\nLast body line without a newline.' > "$WORK/body"
{
  printf '%s\r\n' $'--- \t' 'id: architect' $'---\t ' '' $' \t'
  cat "$WORK/body"
} > "$core"
{
  cat "$fixture/platforms/pi/agents/architect.md"
  printf '\n'
  cat "$WORK/body"
} > "$WORK/expected-agent"
t="$(new_target assembly)"
expect_success "setup accepts exact delimiters with trailing spaces/tabs and CRLF" "$fsetup" "$t"
assert_eq_file "  install preserves a body delimiter, CRLF and missing final newline" "$WORK/expected-agent" "$t/.pi/agents/architect.md"
for variant in preamble bom indented missing-close inexact-close blank-body; do
  case "$variant" in
    preamble) printf '\n---\nid: architect\n---\nBody\n' ;;
    bom) printf '\357\273\277---\nid: architect\n---\nBody\n' ;;
    indented) printf ' ---\nid: architect\n---\nBody\n' ;;
    missing-close) printf '%s\n' '---' 'id: architect' 'Body' ;;
    inexact-close) printf '%s\n' '---' 'id: architect' '---x' 'Body' ;;
    blank-body) printf '%s\n' '---' 'id: architect' '---' $' \t\r' ;;
  esac > "$core"
  t="$(new_target "assembly-$variant")"
  expect_failure "assembly refuses $variant" "nonempty contract body" "$fsetup" "$t"
done
cp "$WORK/original-core" "$core"

gate_src=quality-gates/QG-INSTALL-FIXTURE.md
gate_key="docs/agentcraft/$gate_src"
printf 'Inert gate fixture.\n' > "$fixture/$gate_src"
mkdir "$fixture/quality-gates/nested"
printf 'Not a root gate.\n' > "$fixture/quality-gates/nested/QG-NESTED-FIXTURE.md"
printf 'Not Markdown.\n' > "$fixture/quality-gates/example.txt"
workflow_src=workflows/install-fixture.md
workflow_key="docs/agentcraft/$workflow_src"
printf 'Inert workflow fixture.\n' > "$fixture/$workflow_src"
mkdir "$fixture/workflows/nested"
printf 'Not a root workflow.\n' > "$fixture/workflows/nested/fixture.md"
printf 'Not Markdown.\n' > "$fixture/workflows/example.txt"

# --- Refuse unsafe paths without changing links, referents or occupied files --
expect_failure "self-install is rejected" "AgentCraft source itself" "$SETUP" "$SRC"
ln -s "$fixture" "$WORK/source-alias"
expect_failure "physical self-install through an alias is rejected" "AgentCraft source itself" "$fsetup" "$WORK/source-alias"

for key in .pi .pi/agents .pi/skills docs docs/agentcraft \
  docs/agentcraft/agents docs/agentcraft/skills docs/agentcraft/quality-gates \
  docs/agentcraft/workflows docs/agentcraft/integrations docs/agentcraft/integrations/openspec \
  docs/agentcraft/platforms docs/agentcraft/platforms/pi \
  openspec openspec/schemas openspec/schemas/agentcraft openspec/schemas/agentcraft/templates; do
  t="$(new_target linked-dir)"
  outside="$(new_target outside-dir)"
  mkdir -p "$(dirname "$t/$key")"
  ln -s "$outside" "$t/$key"
  expect_failure "refuses symlinked $key" "refusing symlink" "$SETUP" "$t"
  if [ "$(readlink "$t/$key" || true)" = "$outside" ] && [ -z "$(ls -A "$outside")" ]; then
    ok "  $key link and referent preserved"
  else
    bad "  $key link or referent changed"
  fi
done

printf 'untouched\n' > "$WORK/sentinel"
for key in .pi/agentcraft-manifest .pi/agentcraft-version .pi/agents/architect.md \
  "$gate_key" "$workflow_key" AGENTS.md openspec/config.yaml openspec/schemas/agentcraft/schema.yaml; do
  t="$(new_target linked-file)"
  cp "$WORK/sentinel" "$WORK/outside-file"
  mkdir -p "$(dirname "$t/$key")"
  ln -s "$WORK/outside-file" "$t/$key"
  expect_failure "refuses symlinked $key" "refusing symlink" "$fsetup" --update "$t"
  if [ "$(readlink "$t/$key" || true)" = "$WORK/outside-file" ] && cmp -s "$WORK/sentinel" "$WORK/outside-file"; then
    ok "  $key link and referent preserved"
  else
    bad "  $key link or referent changed"
  fi
done

t="$(new_target dangling-and-unused)"
mkdir "$t/.pi"
ln -s "$WORK/not-present" "$t/AGENTS.md"
expect_failure "refuses a dangling AGENTS.md symlink" "refusing symlink" "$SETUP" "$t"
if [ -L "$t/AGENTS.md" ] && [ ! -e "$WORK/not-present" ]; then
  ok "  dangling link preserved without creating referent"
else
  bad "  dangling link or referent changed"
fi
rm "$t/AGENTS.md"
ln -s "$WORK/sentinel" "$t/.pi/agentcraft-manifest.tmp"
printf 'untouched\n' > "$WORK/expected-sentinel"
expect_success "legacy fixed .tmp path is not used" "$SETUP" "$t"
if [ -L "$t/.pi/agentcraft-manifest.tmp" ]; then ok "  legacy .tmp link retained"; else bad "  legacy .tmp link lost"; fi
assert_eq_file "  legacy .tmp referent unchanged" "$WORK/expected-sentinel" "$WORK/sentinel"

for key in AGENTS.md openspec/config.yaml .pi/agentcraft-manifest .pi/agentcraft-version; do
  t="$(new_target occupied-file)"
  mkdir -p "$t/$key"
  cp "$WORK/sentinel" "$t/$key/${key##*/}"
  expect_failure "refuses directory occupying $key" "expected a regular file" "$SETUP" "$t"
  assert_eq_file "  existing file inside $key preserved" "$WORK/sentinel" "$t/$key/${key##*/}"
done

# --- Update ownership, no pruning, and only-if-absent files -----------------
t="$(new_target ownership)"
mkdir -p "$t/docs/agentcraft/agents" "$t/openspec/schemas/agentcraft" "$t/.pi/agents"
cp "$fixture/agents/analyst.md" "$t/docs/agentcraft/agents/analyst.md"
cp "$t/docs/agentcraft/agents/analyst.md" "$WORK/foreign"
for key in AGENTS.md openspec/config.yaml openspec/schemas/agentcraft/schema.yaml .pi/agents/custom.md; do
  cp "$WORK/sentinel" "$t/$key"
done
expect_success "--update on a fresh target adds assets but does not adopt identical foreign docs" "$fsetup" --update "$t"
assert_eq_file "  root gate definition copied verbatim" "$fixture/$gate_src" "$t/$gate_key"
if grep -Fxq "$(hash_file "$fixture/$gate_src") $gate_key" "$t/.pi/agentcraft-manifest" &&
   [ ! -e "$t/docs/agentcraft/quality-gates/nested" ] && [ ! -e "$t/docs/agentcraft/quality-gates/example.txt" ]; then
  ok "  root gate Markdown is managed; nested Markdown and non-Markdown are not installed"
else
  bad "  gate inventory or manifest entry is incorrect"
fi
cp "$t/$gate_key" "$WORK/old-gate"
printf '\nUpdate the gate definition.\n' >> "$fixture/$gate_src"
if grep -Fq ' docs/agentcraft/agents/analyst.md' "$t/.pi/agentcraft-manifest"; then
  bad "  identical foreign doc was added to the manifest"
else
  ok "  identical foreign doc is not managed"
fi
printf '\nForeign doc changed upstream.\n' >> "$fixture/agents/analyst.md"
printf '\nUpdate the architect contract.\n' >> "$core"
printf '\nLocally edited agent.\n' >> "$t/.pi/agents/analyst.md"
cp "$t/.pi/agents/analyst.md" "$WORK/locally-edited"
cp "$t/.pi/agents/architect.md" "$WORK/old-asset"
cp "$t/.pi/agents/qa-tester.md" "$WORK/retired-asset"
retired_entry="$(grep -F ' .pi/agents/qa-tester.md' "$t/.pi/agentcraft-manifest")"
rm "$fixture/agents/qa-tester.md" "$fixture/platforms/pi/agents/qa-tester.md"
expect_success "default setup never updates even an unchanged managed file" "$fsetup" "$t"
assert_eq_file "  default run leaves the earlier architect content" "$WORK/old-asset" "$t/.pi/agents/architect.md"
assert_eq_file "  default run leaves the earlier gate definition" "$WORK/old-gate" "$t/$gate_key"
expect_success "--update replaces only unmodified, proven managed files" "$fsetup" --update "$t"
assert_eq_file "  updated architect reference copy matches current source" "$core" "$t/docs/agentcraft/agents/architect.md"
assert_eq_file "  updated gate definition matches current source" "$fixture/$gate_src" "$t/$gate_key"
if grep -Fq 'Update the architect contract.' "$t/.pi/agents/architect.md"; then
  ok "  unchanged managed agent updated"
else
  bad "  unchanged managed agent not updated"
fi
assert_eq_file "  identical foreign doc still not overwritten after source changes" "$WORK/foreign" "$t/docs/agentcraft/agents/analyst.md"
assert_eq_file "  local agent edits preserved" "$WORK/locally-edited" "$t/.pi/agents/analyst.md"
assert_eq_file "  asset removed from source is not pruned" "$WORK/retired-asset" "$t/.pi/agents/qa-tester.md"
if grep -Fxq "$retired_entry" "$t/.pi/agentcraft-manifest"; then ok "  unrelated manifest entry retained"; else bad "  unrelated manifest entry lost"; fi
for key in AGENTS.md openspec/config.yaml openspec/schemas/agentcraft/schema.yaml .pi/agents/custom.md; do
  assert_eq_file "  existing $key preserved" "$WORK/sentinel" "$t/$key"
done

# A previous installation keeps its own workflow files and gains new assets on update.
t="$(new_target workflow-update)"
mkdir -p "$t/docs/agentcraft/workflows"
cp "$WORK/sentinel" "$t/docs/agentcraft/workflows/local.md"
cp "$WORK/sentinel" "$fixture/workflows/local.md"
expect_success "installs first set of workflows" "$fsetup" "$t"
assert_eq_file "  installed workflow matches source" "$fixture/$workflow_src" "$t/$workflow_key"
if grep -Fxq "$(hash_file "$fixture/$workflow_src") $workflow_key" "$t/.pi/agentcraft-manifest" &&
   [ ! -e "$t/docs/agentcraft/workflows/nested" ] &&
   [ ! -e "$t/docs/agentcraft/workflows/example.txt" ]; then
  ok "  root workflow Markdown is managed; nested Markdown and non-Markdown are not installed"
else
  bad "  workflow inventory or manifest entry is incorrect"
fi
printf 'Locally edited workflow.\n' > "$WORK/local-workflow"
cp "$WORK/local-workflow" "$t/docs/agentcraft/workflows/feature.md"
printf '\nUpdate the workflow definition.\n' >> "$fixture/$workflow_src"
printf '\nChanged upstream.\n' >> "$fixture/workflows/local.md"
printf 'New workflow.\n' > "$fixture/workflows/new-fixture.md"
expect_success "workflow update adds new definitions and only updates unchanged managed definitions" "$fsetup" --update "$t"
assert_eq_file "  updated workflow matches source" "$fixture/$workflow_src" "$t/$workflow_key"
assert_eq_file "  new workflow copied" "$fixture/workflows/new-fixture.md" "$t/docs/agentcraft/workflows/new-fixture.md"
assert_eq_file "  edited workflow preserved" "$WORK/local-workflow" "$t/docs/agentcraft/workflows/feature.md"
assert_eq_file "  foreign workflow preserved" "$WORK/sentinel" "$t/docs/agentcraft/workflows/local.md"

skill='example skill'
mkdir -p "$fixture/skills/$skill/nested"
printf 'inert skill fixture\n' > "$fixture/skills/$skill/SKILL.md"
printf 'inert nested fixture\n' > "$fixture/skills/$skill/nested/SKILL.md"
t="$(new_target skill)"
expect_success "setup installs a skill directory with a space in its name" "$fsetup" "$t"
printf 'updated inert nested fixture\n' > "$fixture/skills/$skill/nested/SKILL.md"
expect_success "--update matches exact manifest paths containing spaces" "$fsetup" --update "$t"
assert_eq_file "  nested skill content copied and updated" "$fixture/skills/$skill/nested/SKILL.md" "$t/.pi/skills/$skill/nested/SKILL.md"

# --- Failures of ordinary utilities (inert fixtures, no network) ------------
shims="$(new_target shims)"
cat > "$shims/find" <<'SH'
#!/usr/bin/env bash
"$REAL_FIND" "$@" || exit
if [[ "$1" == *"$FAIL_ENUM" && "$*" == *"$ENUM_ARGS"* ]]; then exit 1; fi
SH
cat > "$shims/cp" <<'SH'
#!/usr/bin/env bash
if [[ "$1" == */agents/architect.md && "$2" == */.pi/agents/.agentcraft.*/file ]]; then
  printf 'partial asset\n' > "$2"
  echo 'injected asset copy failure' >&2
  exit 1
fi
exec "$REAL_CP" "$@"
SH
cat > "$shims/sort" <<'SH'
#!/usr/bin/env bash
printf 'partial manifest\n'
echo 'injected manifest sort failure' >&2
exit 1
SH
cat > "$shims/date" <<'SH'
#!/usr/bin/env bash
printf 'partial timestamp\n'
echo 'injected date failure' >&2
exit 1
SH
cat > "$shims/mv" <<'SH'
#!/usr/bin/env bash
if [[ "$3" == */.pi/agentcraft-manifest ]]; then
  echo 'injected manifest publication failure' >&2
  exit 1
fi
exec "$REAL_MV" "$@"
SH
chmod +x "$shims"/*
# Enable only the shim each case needs.
for shim in "$shims"/*; do mkdir "$shim.dir"; mv "$shim" "$shim.dir/"; done
real_find="$(command -v find)"
real_cp="$(command -v cp)"
real_mv="$(command -v mv)"
for spec in 'skills|-name SKILL.md' 'agents|-maxdepth' 'quality-gates|-maxdepth' 'schemas/agentcraft|-print0'; do
  t="$(new_target enumeration)"
  expect_failure "failed enumeration of ${spec%|*} stops setup" "failed to enumerate files under" \
    env PATH="$shims/find.dir:$PATH" REAL_FIND="$real_find" FAIL_ENUM="/${spec%|*}" ENUM_ARGS="${spec#*|}" "$fsetup" "$t"
  assert_no_stage "$t"
done

t="$(new_target retry)"
expect_success "install before fault fixtures" "$fsetup" "$t"
cp "$t/.pi/agents/architect.md" "$WORK/old-asset"
cp "$t/.pi/agentcraft-manifest" "$WORK/old-manifest"
cp "$t/.pi/agentcraft-version" "$WORK/old-version"
cp "$t/docs/agentcraft/agents/architect.md" "$WORK/old-doc"
printf '\nAnother safe contract revision.\n' >> "$core"
for shim in cp sort; do
  expect_failure "failed $shim does not publish partially written content" "injected" \
    env PATH="$shims/$shim.dir:$PATH" REAL_CP="$real_cp" "$fsetup" --update "$t"
  assert_eq_file "  asset remains byte-for-byte unchanged after $shim failure" "$WORK/old-asset" "$t/.pi/agents/architect.md"
  assert_eq_file "  manifest remains byte-for-byte unchanged after $shim failure" "$WORK/old-manifest" "$t/.pi/agentcraft-manifest"
  assert_eq_file "  version stamp remains unchanged after $shim failure" "$WORK/old-version" "$t/.pi/agentcraft-version"
  assert_no_stage "$t"
done
expect_failure "a later source enumeration fault stops setup after an earlier checkpoint" "failed to enumerate files under" \
  env PATH="$shims/find.dir:$PATH" REAL_FIND="$real_find" FAIL_ENUM=/agents ENUM_ARGS=-maxdepth "$fsetup" --update "$t"
if grep -Fxq "$(hash_file "$t/.pi/agents/architect.md") .pi/agents/architect.md" "$t/.pi/agentcraft-manifest" &&
   grep -Fq 'Another safe contract revision.' "$t/.pi/agents/architect.md"; then
  ok "  earlier successful update remains proven in the manifest"
else
  bad "  earlier successful update lost its checkpoint"
fi
assert_eq_file "  incomplete enumeration did not update the doc" "$WORK/old-doc" "$t/docs/agentcraft/agents/architect.md"
expect_success "retry completes the partial update" "$fsetup" --update "$t"
assert_eq_file "  retry updates the remaining managed doc" "$core" "$t/docs/agentcraft/agents/architect.md"
cp "$t/.pi/agentcraft-version" "$WORK/old-version"
expect_failure "a timestamp failure does not publish a partial version stamp" "injected date failure" \
  env PATH="$shims/date.dir:$PATH" "$fsetup" --update "$t"
assert_eq_file "  old version stamp preserved on date failure" "$WORK/old-version" "$t/.pi/agentcraft-version"
assert_no_stage "$t"

cp "$t/.pi/agentcraft-manifest" "$WORK/old-manifest"
printf '\nPublished before manifest failure.\n' >> "$core"
expect_failure "a failed manifest rename preserves its old contents" "injected manifest publication failure" \
  env PATH="$shims/mv.dir:$PATH" REAL_MV="$real_mv" "$fsetup" --update "$t"
assert_eq_file "  manifest remains intact after failed rename" "$WORK/old-manifest" "$t/.pi/agentcraft-manifest"
cp "$t/.pi/agents/architect.md" "$WORK/unproven-asset"
if grep -Fq 'Published before manifest failure.' "$WORK/unproven-asset"; then
  ok "  asset was published before its checkpoint failed"
else
  bad "  fixture did not exercise the gap between the two renames"
fi
expect_success "retry after checkpoint failure completes without adopting the unproven asset" "$fsetup" --update "$t"
printf '\nSubsequent source revision.\n' >> "$core"
expect_success "a subsequent update skips the unproven asset" "$fsetup" --update "$t"
assert_eq_file "  unproven asset survives a subsequent update" "$WORK/unproven-asset" "$t/.pi/agents/architect.md"
assert_no_stage "$t"

# --- Bootstrap local, missing dependencies and local Git URL ---------------
t="$(new_target install)"
expect_success "install.sh installs assets from a local source" env AGENTCRAFT_SOURCE="$SRC" "$INSTALL" "$t"
assert_inventory "  local bootstrap leaves exactly the expected files" "$t"
expect_success "install.sh --update reruns cleanly" env AGENTCRAFT_SOURCE="$SRC" "$INSTALL" --update "$t"
assert_inventory "  bootstrap update leaves no additional files" "$t"

empty_path="$(new_target empty-path)"
expect_failure "Git URL bootstrap diagnoses unavailable Git" "git is required to clone" \
  env PATH="$empty_path" AGENTCRAFT_SOURCE=file:///absent-agentcraft /bin/bash "$INSTALL" "$t"
expect_failure "archive bootstrap diagnoses unavailable curl" "curl is required to download" \
  env PATH="$empty_path" AGENTCRAFT_SOURCE= /bin/bash "$INSTALL" "$t"
cat > "$empty_path/curl" <<'SH'
#!/bin/bash
exit 1
SH
chmod +x "$empty_path/curl"
expect_failure "archive bootstrap diagnoses unavailable tar before downloading" "tar is required to extract" \
  env PATH="$empty_path" AGENTCRAFT_SOURCE= /bin/bash "$INSTALL" "$t"
ln -s "$(command -v mktemp)" "$empty_path/mktemp"
ln -s "$(command -v rm)" "$empty_path/rm"
cat > "$empty_path/tar" <<'SH'
#!/bin/bash
exit 1
SH
chmod +x "$empty_path/tar"
bootstrap_tmp="$(new_target bootstrap-tmp)"
expect_failure "archive download errors are reported without a network call" "could not download" \
  env PATH="$empty_path" TMPDIR="$bootstrap_tmp" AGENTCRAFT_SOURCE= /bin/bash "$INSTALL" "$t"
if [ -z "$(ls -A "$bootstrap_tmp")" ]; then ok "  failed download staging cleaned"; else bad "  download staging remains"; fi
cat > "$empty_path/curl" <<'SH'
#!/bin/bash
printf 'inert archive fixture\n' > "$3"
SH
expect_failure "archive extraction errors are reported" "could not extract" \
  env PATH="$empty_path" TMPDIR="$bootstrap_tmp" AGENTCRAFT_SOURCE= /bin/bash "$INSTALL" "$t"
if [ -z "$(ls -A "$bootstrap_tmp")" ]; then ok "  failed extraction staging cleaned"; else bad "  extraction staging remains"; fi
# Exercise the successful archive path with an offline tarball and real tar.
archive_bin="$(new_target archive-bin)"
archive_src="$(new_target archive-src)"
cat > "$archive_src/setup.sh" <<'SH'
#!/bin/bash
printf '%s' archive > "$1/marker"
SH
chmod +x "$archive_src/setup.sh"
tar -czf "$WORK/source.tar.gz" -C "$(dirname "$archive_src")" "$(basename "$archive_src")"
cat > "$archive_bin/curl" <<'SH'
#!/bin/bash
cp "$FIXTURE_ARCHIVE" "$3"
SH
chmod +x "$archive_bin/curl"
archive_target="$(new_target archive-target)"
expect_success "archive bootstrap extracts and runs setup offline" env PATH="$archive_bin:$PATH" \
  FIXTURE_ARCHIVE="$WORK/source.tar.gz" TMPDIR="$bootstrap_tmp" AGENTCRAFT_SOURCE= "$INSTALL" "$archive_target"
if [ "$(cat "$archive_target/marker")" = archive ] && [ -z "$(ls -A "$bootstrap_tmp")" ]; then
  ok "  successful archive staging cleaned"
else
  bad "  archive marker missing or staging remains"
fi
expect_failure "empty --ref is rejected before resolving the source" "--ref requires a revision" \
  env AGENTCRAFT_SOURCE="$SRC" "$INSTALL" --ref= "$t"

if command -v git >/dev/null 2>&1; then
  src_repo="$(new_target git-src)"
  git -C "$src_repo" init -q
  git -C "$src_repo" config user.email test@example.com
  git -C "$src_repo" config user.name test
  cat > "$src_repo/setup.sh" <<'SH'
#!/usr/bin/env bash
[ "$GIT_TERMINAL_PROMPT" = 0 ]
printf 'fixture\n' > "$1/marker"
SH
  chmod +x "$src_repo/setup.sh"
  git -C "$src_repo" add setup.sh
  git -C "$src_repo" commit -qm init
  sha="$(git -C "$src_repo" rev-parse HEAD)"
  bare_repo="$(new_target git-bare)"
  git clone -q --bare "$src_repo" "$bare_repo"
  # Apple's git shim writes xcrun_db to TMPDIR. Exercise the selected Git
  # executable directly so staging must still be completely empty.
  bootstrap_path="$PATH"
  if [ "$(uname -s)" = Darwin ] && [ "$(command -v git)" = /usr/bin/git ]; then
    actual_git="$(xcrun --find git)"
    bootstrap_path="$(dirname "$actual_git"):$PATH"
  fi
  t="$(new_target sha)"
  expect_success "install.sh clones a Git URL at a SHA ref" \
    env PATH="$bootstrap_path" TMPDIR="$bootstrap_tmp" AGENTCRAFT_SOURCE="file://$bare_repo" "$INSTALL" --ref "$sha" "$t"
  if [ -f "$t/marker" ] && [ -z "$(ls -A "$bootstrap_tmp")" ]; then
    ok "  SHA bootstrap ran setup and cleaned its staging"
  else
    bad "  SHA bootstrap did not run setup or left staging behind"
  fi

  cp -R "$fixture" "$src_repo/nested-source"
  t="$(new_target nested-git-source)"
  expect_success "setup runs from a source directory inside an unrelated checkout" "$src_repo/nested-source/setup.sh" "$t"
  if grep -Fxq 'agentcraft-commit: unknown' "$t/.pi/agentcraft-version"; then
    ok "  nested source does not claim its parent's commit"
  else
    bad "  nested source used its parent's commit"
  fi

  worktree="$(new_target git-worktree)"
  git -C "$src_repo" worktree add -q --detach "$worktree" "$sha"
  cp -R "$fixture"/* "$worktree"
  t="$(new_target worktree-source)"
  expect_success "setup runs from a Git worktree" "$worktree/setup.sh" "$t"
  if grep -Fxq "agentcraft-commit: $sha" "$t/.pi/agentcraft-version"; then
    ok "  worktree source records its checkout's commit"
  else
    bad "  worktree source commit was not recorded"
  fi
else
  echo "N/A  - Git URL and version attribution fixtures require Git"
fi

echo
echo "passed: $PASS, failed: $FAIL"
[ "$FAIL" -eq 0 ]
