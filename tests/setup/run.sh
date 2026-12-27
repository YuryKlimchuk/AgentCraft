#!/usr/bin/env bash
# Regression tests for setup.sh and install.sh.
#
# Verifies:
#   - fresh install assembles the 7 Pi agents, copies docs, openspec files, AGENTS.md
#   - assembled agent == Pi frontmatter + core body, single frontmatter block, no `advertise`
#   - idempotency (second run is a no-op)
#   - non-destructive (existing AGENTS.md, openspec config/schema, user files are kept)
#   - self-install is rejected
#   - setup.sh never writes through symlinks (.pi, docs, openspec, AGENTS.md)
#   - owned leaf dirs (.pi/agents, .pi/skills, docs/agentcraft) self-heal symlinks
#   - --update overwrites only unchanged managed files; manifest + version stamp
#   - install.sh bootstraps from a local AGENTCRAFT_SOURCE and leaves no extra files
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

expect_success() {
  local desc="$1"; shift
  if "$SETUP" "$@" >"$WORK/log" 2>&1; then
    ok "$desc"
  else
    bad "$desc (setup.sh exited non-zero)"
    sed 's/^/       /' "$WORK/log" >&2
  fi
}

expect_failure() {
  local desc="$1"; shift
  if "$SETUP" "$@" >"$WORK/log" 2>&1; then
    bad "$desc (setup.sh unexpectedly succeeded)"
  else
    ok "$desc"
  fi
}

expect_install_success() {
  local desc="$1"; shift
  if AGENTCRAFT_SOURCE="$SRC" "$INSTALL" "$@" >"$WORK/log" 2>&1; then
    ok "$desc"
  else
    bad "$desc (install.sh exited non-zero)"
    sed 's/^/       /' "$WORK/log" >&2
  fi
}

assert_exists() {
  if [ -e "$2" ]; then ok "$1"; else bad "$1 ($2 missing)"; fi
}

assert_eq_file() {
  if cmp -s "$2" "$3"; then ok "$1"; else bad "$1 ($3 != $2)"; fi
}

assert_real_dir() {
  if [ -d "$2" ] && [ ! -L "$2" ]; then ok "$1"; else bad "$1 ($2 is not a real directory)"; fi
}

hash_file() {
  if command -v sha256sum >/dev/null 2>&1; then
    sha256sum "$1" | cut -d' ' -f1
  elif command -v shasum >/dev/null 2>&1; then
    shasum -a 256 "$1" | cut -d' ' -f1
  else
    openssl dgst -sha256 "$1" | awk '{print $NF}'
  fi
}

# Every relative markdown link in the installed artifacts must resolve inside the
# target repository. Uses Node (a stated dependency) with built-in modules only.
check_installed_links() {
  local root="$1"
  node - "$root" <<'NODE'
const fs = require('fs');
const path = require('path');
const root = process.argv[2];
const LINK_RE = /!?\[[^\]]*\]\(([^)\s]+)\)/g;

function* filesUnder(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const e of entries) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) yield* filesUnder(p);
    else if (e.isFile() && e.name.endsWith('.md')) yield p;
  }
}

let broken = 0;
for (const base of ['.pi/agents', 'docs/agentcraft']) {
  const abs = path.join(root, base);
  if (!fs.existsSync(abs)) continue;
  for (const file of filesUnder(abs)) {
    const content = fs.readFileSync(file, 'utf8');
    LINK_RE.lastIndex = 0;
    let m;
    while ((m = LINK_RE.exec(content)) !== null) {
      const target = m[1];
      if (/^[a-z][a-z0-9+.-]*:/i.test(target)) continue;
      if (target.startsWith('#') || target.startsWith('/') || target.startsWith('<')) continue;
      const clean = target.split('#')[0];
      if (!clean) continue;
      const resolved = path.resolve(path.dirname(file), clean);
      if (!fs.existsSync(resolved)) {
        broken++;
        process.stderr.write('  broken link: ' + path.relative(root, file) + ' -> ' + target + '\n');
      }
    }
  }
}
process.exit(broken === 0 ? 0 : 1);
NODE
}

# Identical to setup.sh's core_body: everything after the frontmatter block,
# with leading blank lines removed.
core_body() {
  awk '
    n >= 2 { print; next }
    /^---[[:space:]]*$/ { n++; next }
  ' "$1" | sed '/./,$!d'
}

# Build the expected assembled agent (Pi frontmatter + newline + core body).
assembled() {
  local id="$1" out="$2"
  { cat "$SRC/platforms/pi/agents/$id.md"; printf '\n'; core_body "$SRC/agents/$id.md"; } > "$out"
}

AGENTS="analyst architect product-owner qa-planner developer code-reviewer qa-tester"

# --- fresh install ---------------------------------------------------------
t="$(new_target fresh)"
expect_success "fresh install copies assets" "$t"
for id in $AGENTS; do
  assert_exists "  agent $id present" "$t/.pi/agents/$id.md"
done

# --- assembly of an agent --------------------------------------------------
expected="$(mktemp)"
assembled architect "$expected"
assert_eq_file "  architect.md is the assembled Pi agent" "$expected" "$t/.pi/agents/architect.md"
rm -f "$expected"

fm="$(grep -c '^---[[:space:]]*$' "$t/.pi/agents/architect.md" || true)"
if [ "$fm" = "2" ]; then
  ok "  assembled agent has exactly one frontmatter block"
else
  bad "  assembled agent frontmatter block count != 2 (got $fm)"
fi

if grep -q 'advertise' "$t/.pi/agents/architect.md"; then
  bad "  assembled agent contains 'advertise'"
else
  ok "  assembled agent has no 'advertise'"
fi

# --- core_body preserves `---` lines after the frontmatter block ------------
core_fixture="$(mktemp)"
cat > "$core_fixture" <<'EOF'
---
id: test
---
## Identity

---
A body line.
EOF
core_out="$(mktemp)"
core_body "$core_fixture" > "$core_out"
if grep -q '^---$' "$core_out"; then
  ok "  core_body preserves '---' lines in the body"
else
  bad "  core_body dropped a '---' line from the body"
fi
if grep -q '^A body line\.$' "$core_out"; then
  ok "  core_body keeps body content"
else
  bad "  core_body lost body content"
fi
rm -f "$core_fixture" "$core_out"

# --- docs reference copies --------------------------------------------------
for id in $AGENTS; do
  assert_exists "  docs/agentcraft/agents/$id.md present" "$t/docs/agentcraft/agents/$id.md"
done
assert_exists "  docs/agentcraft/agents/README.md present" "$t/docs/agentcraft/agents/README.md"
assert_exists "  docs/agentcraft/skills/README.md present" "$t/docs/agentcraft/skills/README.md"
assert_exists "  docs/agentcraft/quality-gates/README.md present" "$t/docs/agentcraft/quality-gates/README.md"
assert_exists "  docs/agentcraft/workflows/README.md present" "$t/docs/agentcraft/workflows/README.md"
assert_exists "  docs/agentcraft/integrations/openspec/README.md present" "$t/docs/agentcraft/integrations/openspec/README.md"
assert_exists "  docs/agentcraft/platforms/README.md present" "$t/docs/agentcraft/platforms/README.md"
assert_exists "  docs/agentcraft/platforms/pi/README.md present" "$t/docs/agentcraft/platforms/pi/README.md"

if command -v node >/dev/null 2>&1; then
  if check_installed_links "$t"; then
    ok "  all relative markdown links resolve in installed artifacts"
  else
    bad "  broken relative markdown links in installed artifacts"
  fi
else
  ok "  installed link check skipped (node unavailable)"
fi

# --- openspec ---------------------------------------------------------------
assert_exists "  openspec config present" "$t/openspec/config.yaml"
assert_exists "  openspec schema present" "$t/openspec/schemas/agentcraft/schema.yaml"
for tmpl in proposal spec design tasks test-plan; do
  assert_exists "  openspec template $tmpl present" "$t/openspec/schemas/agentcraft/templates/$tmpl.md"
done

# --- AGENTS.md --------------------------------------------------------------
assert_eq_file "  AGENTS.md is the neutral template" "$SRC/templates/AGENTS.md" "$t/AGENTS.md"

# --- idempotency -----------------------------------------------------------
expect_success "second run is a no-op" "$t"
assert_eq_file "  AGENTS.md unchanged after second run" "$SRC/templates/AGENTS.md" "$t/AGENTS.md"

# --- default install is additive (does not overwrite a modified agent) -----
t="$(new_target additive)"
expect_success "fresh install before additive check" "$t"
printf '\n# user tweak\n' >> "$t/.pi/agents/architect.md"
expect_success "second install does not overwrite modified file" "$t"
if grep -q 'user tweak' "$t/.pi/agents/architect.md"; then
  ok "  modified agent file preserved by additive install"
else
  bad "  additive install overwrote a modified agent file"
fi

# --- non-destructive --------------------------------------------------------
t="$(new_target keep)"
mkdir -p "$t/.pi/agents" "$t/openspec"
printf 'custom AGENTS\n' > "$t/AGENTS.md"
printf 'custom config\n' > "$t/openspec/config.yaml"
printf 'user agent\n'    > "$t/.pi/agents/custom.md"
printf 'custom AGENTS\n' > "$WORK/custom-agents"
printf 'custom config\n' > "$WORK/custom-config"
printf 'user agent\n'    > "$WORK/custom-agent"

expect_success "non-destructive install" "$t"
assert_eq_file  "  existing AGENTS.md preserved" "$WORK/custom-agents" "$t/AGENTS.md"
assert_eq_file  "  existing openspec/config.yaml preserved" "$WORK/custom-config" "$t/openspec/config.yaml"
assert_eq_file  "  user file in .pi/agents preserved" "$WORK/custom-agent" "$t/.pi/agents/custom.md"
assert_exists   "  AgentCraft assets still added" "$t/.pi/agents/architect.md"

# --- existing openspec schema is not overwritten ----------------------------
t="$(new_target schema-keep)"
mkdir -p "$t/openspec/schemas/agentcraft/templates"
printf 'custom schema\n' > "$t/openspec/schemas/agentcraft/schema.yaml"
printf 'custom schema\n' > "$WORK/custom-schema"
expect_success "non-destructive openspec schema install" "$t"
assert_eq_file "  existing openspec schema preserved" "$WORK/custom-schema" "$t/openspec/schemas/agentcraft/schema.yaml"

# --- self-install rejection --------------------------------------------------
expect_failure "self-install rejected" "$SRC"

# --- symlinked parents / ambiguous paths are refused ------------------------
t="$(new_target pi)"
outside="$(mktemp -d "$WORK/outside-pi.XXXXXX")"
ln -s "$outside" "$t/.pi"
expect_failure "refuses symlinked .pi" "$t"
if [ ! -e "$outside/agents" ]; then ok "  no write through .pi symlink"; else bad "  wrote through .pi symlink"; fi

t="$(new_target docs)"
outside="$(mktemp -d "$WORK/outside-docs.XXXXXX")"
ln -s "$outside" "$t/docs"
expect_failure "refuses symlinked docs" "$t"
if [ ! -e "$outside/agentcraft" ]; then ok "  no write through docs symlink"; else bad "  wrote through docs symlink"; fi

t="$(new_target openspec)"
outside="$(mktemp -d "$WORK/outside-openspec.XXXXXX")"
ln -s "$outside" "$t/openspec"
expect_failure "refuses symlinked openspec" "$t"
if [ ! -e "$outside/config.yaml" ]; then ok "  no write through openspec symlink"; else bad "  wrote through openspec symlink"; fi

t="$(new_target agentsmd)"
outside_file="$(mktemp "$WORK/agents-md.XXXXXX")"
printf 'do not touch\n' > "$outside_file"
ln -s "$outside_file" "$t/AGENTS.md"
expect_failure "refuses symlinked AGENTS.md" "$t"
if grep -q 'do not touch' "$outside_file" && [ -L "$t/AGENTS.md" ]; then
  ok "  AGENTS.md symlink and target left untouched"
else
  bad "  AGENTS.md symlink was modified or replaced"
fi

t="$(new_target docs-agents)"
mkdir -p "$t/docs/agentcraft"
outside="$(mktemp -d "$WORK/outside-docs-agents.XXXXXX")"
ln -s "$outside" "$t/docs/agentcraft/agents"
expect_failure "refuses symlinked docs/agentcraft/agents" "$t"
if [ ! -e "$outside/analyst.md" ]; then ok "  no write through docs/agentcraft/agents symlink"; else bad "  wrote through docs/agentcraft/agents symlink"; fi

t="$(new_target openspec-schemas)"
mkdir -p "$t/openspec"
outside="$(mktemp -d "$WORK/outside-schemas.XXXXXX")"
ln -s "$outside" "$t/openspec/schemas"
expect_failure "refuses symlinked openspec/schemas" "$t"
if [ ! -e "$outside/agentcraft" ]; then ok "  no write through openspec/schemas symlink"; else bad "  wrote through openspec/schemas symlink"; fi

# --- owned leaf dirs self-heal ----------------------------------------------
t="$(new_target agents)"
mkdir -p "$t/.pi"
outside="$(mktemp -d "$WORK/outside-agents.XXXXXX")"
ln -s "$outside" "$t/.pi/agents"
expect_success "self-heals symlinked .pi/agents" "$t"
assert_real_dir "  .pi/agents is a real directory" "$t/.pi/agents"
assert_exists   "  architect.md copied into real dir" "$t/.pi/agents/architect.md"

t="$(new_target skills)"
mkdir -p "$t/.pi"
outside="$(mktemp -d "$WORK/outside-skills.XXXXXX")"
ln -s "$outside" "$t/.pi/skills"
expect_success "self-heals symlinked .pi/skills" "$t"
assert_real_dir "  .pi/skills is a real directory" "$t/.pi/skills"

t="$(new_target agentcraft-docs)"
mkdir -p "$t/docs"
outside="$(mktemp -d "$WORK/outside-agentcraft-docs.XXXXXX")"
ln -s "$outside" "$t/docs/agentcraft"
expect_success "self-heals symlinked docs/agentcraft" "$t"
assert_real_dir "  docs/agentcraft is a real directory" "$t/docs/agentcraft"
assert_exists   "  analyst.md copied into real dir" "$t/docs/agentcraft/agents/analyst.md"

# --- --update mode ----------------------------------------------------------
t="$(new_target update-fresh)"
expect_success "--update on a fresh target installs assets" --update "$t"
assert_exists "  architect.md present after --update" "$t/.pi/agents/architect.md"
assert_exists "  version stamp written" "$t/.pi/agentcraft-version"
if grep -q '^agentcraft-commit:' "$t/.pi/agentcraft-version"; then
  ok "  version stamp records a commit"
else
  bad "  version stamp missing commit line"
fi

printf '\n# user tweak\n' >> "$t/.pi/agents/architect.md"
printf '\n# user tweak\n' >> "$t/docs/agentcraft/agents/analyst.md"
printf 'custom AGENTS\n'  > "$t/AGENTS.md"
printf 'custom config\n'  > "$t/openspec/config.yaml"
printf 'custom AGENTS\n'  > "$WORK/custom-agents-upd"
printf 'custom config\n'  > "$WORK/custom-config-upd"

expect_success "--update preserves locally modified and user-owned files" --update "$t"
if grep -q 'user tweak' "$t/.pi/agents/architect.md"; then
  ok "  locally modified agent file preserved by --update"
else
  bad "  --update clobbered a locally modified agent file"
fi
if grep -q 'user tweak' "$t/docs/agentcraft/agents/analyst.md"; then
  ok "  locally modified doc file preserved by --update"
else
  bad "  --update clobbered a locally modified doc file"
fi
assert_eq_file "  AGENTS.md preserved by --update" "$WORK/custom-agents-upd" "$t/AGENTS.md"
assert_eq_file "  openspec/config.yaml preserved by --update" "$WORK/custom-config-upd" "$t/openspec/config.yaml"

# --- manifest protects locally modified / foreign files ---------------------
t="$(new_target manifest)"
expect_success "fresh install writes manifest" "$t"
assert_exists "  manifest file present" "$t/.pi/agentcraft-manifest"
if grep -q '^[0-9a-f]\{64\} .pi/agents/architect.md$' "$t/.pi/agentcraft-manifest"; then
  ok "  manifest records an agent file"
else
  bad "  manifest missing architect.md entry"
fi

# Locally modified managed file must survive --update.
printf '\n# user tweak\n' >> "$t/.pi/agents/architect.md"
expect_success "--update keeps a locally modified file" --update "$t"
if grep -q 'user tweak' "$t/.pi/agents/architect.md"; then
  ok "  locally modified file not clobbered by --update"
else
  bad "  locally modified file was clobbered by --update"
fi

# Unmodified AgentCraft content (an old version) is overwritten on --update.
printf 'OLD VERSION\n' > "$t/.pi/agents/analyst.md"
old_hash="$(hash_file "$t/.pi/agents/analyst.md")"
grep -v ' .pi/agents/analyst.md$' "$t/.pi/agentcraft-manifest" > "$WORK/m.tmp"
printf '%s .pi/agents/analyst.md\n' "$old_hash" >> "$WORK/m.tmp"
sort -k2 "$WORK/m.tmp" > "$t/.pi/agentcraft-manifest"
expect_success "--update overwrites unmodified old content" --update "$t"
expected_analyst="$(mktemp)"
assembled analyst "$expected_analyst"
assert_eq_file "  old content updated to current assembled source" "$expected_analyst" "$t/.pi/agents/analyst.md"
rm -f "$expected_analyst"

# --- install.sh (local AGENTCRAFT_SOURCE) ----------------------------------
t="$(new_target install)"
expect_install_success "install.sh installs assets from a local source" "$t"
for id in $AGENTS; do
  assert_exists "  install.sh installed $id" "$t/.pi/agents/$id.md"
done
assert_exists "  install.sh installed openspec schema" "$t/openspec/schemas/agentcraft/schema.yaml"

# No extra files: the target holds exactly the expected asset set.
expected_list="$(mktemp)"
actual_list="$(mktemp)"
for id in $AGENTS; do
  printf '.pi/agents/%s.md\n' "$id" >> "$expected_list"
  printf 'docs/agentcraft/agents/%s.md\n' "$id" >> "$expected_list"
done
printf '%s\n' \
  ".pi/agentcraft-manifest" \
  ".pi/agentcraft-version" \
  "AGENTS.md" \
  "docs/agentcraft/agents/README.md" \
  "docs/agentcraft/skills/README.md" \
  "docs/agentcraft/quality-gates/README.md" \
  "docs/agentcraft/workflows/README.md" \
  "docs/agentcraft/integrations/openspec/README.md" \
  "docs/agentcraft/platforms/README.md" \
  "docs/agentcraft/platforms/pi/README.md" \
  "openspec/config.yaml" \
  "openspec/schemas/agentcraft/schema.yaml" \
  "openspec/schemas/agentcraft/templates/design.md" \
  "openspec/schemas/agentcraft/templates/proposal.md" \
  "openspec/schemas/agentcraft/templates/spec.md" \
  "openspec/schemas/agentcraft/templates/tasks.md" \
  "openspec/schemas/agentcraft/templates/test-plan.md" \
  >> "$expected_list"
sort "$expected_list" -o "$expected_list"
(cd "$t" && find . -type f | sed 's|^\./||' | sort) > "$actual_list"
if diff -u "$expected_list" "$actual_list" >/dev/null 2>&1; then
  ok "  install.sh leaves only the expected files in the target"
else
  bad "  install.sh left unexpected files in the target"
  diff -u "$expected_list" "$actual_list" | sed 's/^/       /' >&2 || true
fi
rm -f "$expected_list" "$actual_list"

if find "$t" -maxdepth 1 -type d -name 'agentcraft-*' | grep -q .; then
  bad "  install.sh left an agentcraft-* directory in the target"
else
  ok "  install.sh left no extraction directory in the target"
fi

expect_install_success "install.sh --update re-runs cleanly" --update "$t"

# --- install.sh resolves a SHA ref from a git URL ---------------------------
if command -v git >/dev/null 2>&1; then
  src_repo="$(mktemp -d "$WORK/git-src.XXXXXX")"
  git -C "$src_repo" init -q
  git -C "$src_repo" config user.email test@example.com
  git -C "$src_repo" config user.name test
  cat > "$src_repo/setup.sh" <<'EOF'
#!/usr/bin/env bash
touch "$1/marker"
EOF
  chmod +x "$src_repo/setup.sh"
  git -C "$src_repo" add setup.sh
  git -C "$src_repo" commit -qm init
  sha="$(git -C "$src_repo" rev-parse HEAD)"
  bare_repo="$(mktemp -d "$WORK/git-bare.XXXXXX")"
  git clone -q --bare "$src_repo" "$bare_repo"
  t="$(new_target sha)"
  if AGENTCRAFT_SOURCE="file://$bare_repo" "$INSTALL" --ref "$sha" "$t" >"$WORK/log" 2>&1; then
    if [ -e "$t/marker" ]; then
      ok "  install.sh clones a git URL at a SHA ref"
    else
      bad "  install.sh SHA ref did not run setup.sh"
    fi
  else
    bad "  install.sh SHA ref failed"
    sed 's/^/       /' "$WORK/log" >&2
  fi
else
  ok "  install.sh SHA ref test skipped (git unavailable)"
fi

# --- summary -----------------------------------------------------------------
echo
echo "passed: $PASS, failed: $FAIL"
[ "$FAIL" -eq 0 ]
