# Repository tests

These checks validate AgentCraft itself and its gate definitions, not the execution of the
[Quality Gates](../quality-gates/README.md)
that agents apply to their work. The suites use bash and Node's built-in modules; there
are no package dependencies.

## Entry point

Run all checks from the repository root:

```bash
bash tests/run.sh
```

Both suites are required. The entry point runs both even if one fails and exits non-zero
if a required suite is missing or any check fails:

1. The [asset validator](../tests/validate.mjs) and its [regression fixtures](../tests/validate.test.mjs).
   The fixtures also run the documented Bash examples for the product brief, requirements,
   design, test-plan and QA report gates against temporary inputs. They do not evaluate
   target project documents, execute tests described by a plan, or judge visual evidence.
2. The [setup and bootstrap regression suite](../tests/setup/run.sh).

A green run exits 0: look for `failed: 0` in the validator and setup summaries and no
failures in the validator fixture results. `N/A` is for optional assets or entity types
with no files, not for missing test suites or malformed existing files.

## Asset validator

1. **Frontmatter and required fields.** Each entity has its required fields. Its id
   matches the filename (or skill directory) and is lower-case kebab-case except for
   quality gates, which use `QG-<UPPER-CASE-NAME>` (e.g. `QG-REQUIREMENTS`). A gate's
   `category` must be `agent-specific` or `shared`; `owner` is required for the former
   and must be absent or empty for the latter. A gate requires a machine verifier,
   boolean flags and ordered non-empty body sections. The section describing allowed
   `NOT_APPLICABLE` cases is required only when that status is allowed. A workflow needs a non-empty `agents`
   list; `gates`, `human-checkpoints` and `integrations` must be lists but can be empty. Both core contracts and Pi adapters must be direct children of their
   respective agent directories.
2. **Core contracts.** The non-empty body must have exactly the ten required `##`
   sections, in order, each non-empty. Fenced-code examples do not count as headings.
   `access` must have a documented value, and `skills` and `gates` must be absent or
   empty in core frontmatter. See the [contract format](../agents/README.md).
3. **Skills.** If `SKILL.md` files exist, their names match their directories and are
   unique, descriptions are non-empty, and referenced skills resolve.
4. **Pi adapters.** Each core contract has one adapter, with no orphans or body text.
   The validator checks the exact field set: matching `name` and `description`,
   mapped `tools` and `acceptanceRole`, and `thinking: high`, `systemPromptMode: replace`,
   `inheritProjectContext: true` and `inheritSkills: false`. The optional `skills` list
   must be non-empty with no unknown or duplicate names; `advertise` and other extra
   fields are rejected. See the
   [Pi adapter format](../platforms/pi/README.md).
5. **Markdown links.** The validator uses the [shared checker](../tests/check-links.mjs).
   See the supported subset below.
6. **Forbidden terms.** The core (`agents/`, `skills/`, `quality-gates/`, `workflows/`)
   and the separate `integrations/` tree must be platform-independent. The validator
   checks a fixed list of distinctive identifiers, calls and paths in text, and
   checks ambiguous words such as `tools` and `thinking` as keys in YAML files or
   frontmatter, not as ordinary prose. It also checks for obsolete v1 identifiers,
   except in `docs/decisions/` and `docs/architecture.md`. The test harness is excluded
   from the forbidden-term checks so it can contain regression fixtures.
7. **OpenSpec.** The [config](../integrations/openspec/config.yaml) must select the
   `agentcraft` [schema](../integrations/openspec/schemas/agentcraft/schema.yaml). A
   limited structural reader checks the named artifacts, each `generates` output,
   the `requires` lists, references to existing template files, and `apply` tracking
   and dependency fields. It distinguishes declarations from descriptions and
   comments. This is not a full YAML or OpenSpec CLI validation and does not check
   human approval.
8. **Workflows.** Checks the nine ordered sections, a single simple Steps table,
   references to existing agents and gates, matching frontmatter inventories and
   agent-specific gate ownership. It checks definitions, not execution or outcomes.

### Frontmatter subset

The opening `---` must be on the first line; a second `---` closes the frontmatter.
Delimiters are unindented, may have trailing spaces or tabs, and work with LF or CRLF.
A byte-order mark or other preamble before the opening delimiter is not accepted.
The parser supports unindented keys, plain or single-/double-quoted single-line scalars,
comments, and flat string lists. Only `tools`, `skills`, `gates`, `agents`,
`human-checkpoints` and `integrations` are list-valued: use `[]` for an empty list,
a comma-separated value for multiple items, or one `- item` line per item. Use a
`- item` list for singleton workflow list fields, as in the [workflow example](maintainers-guide.md#51-create-a-scenario).
An adapter's `skills` may also use a single bare name. Commas in scalar fields are literal. Duplicate keys, unrecognised lines, nested
structures and unsupported YAML forms (such as flow maps and multiline scalars) fail.

### Markdown link subset

The checker visits regular `.md` files throughout the supplied root, including hidden
installation directories. It skips `.git`, `.idea` and `node_modules`, and does not
traverse symlinks when discovering Markdown files. Run it independently with:

```bash
node tests/check-links.mjs /path/to/root
```

It checks single-line inline links and images and single-line reference definitions.
Destinations may use angle brackets for spaces, percent encoding, balanced parentheses
in bare paths, and an optional quoted or parenthesized title. Local destinations must be
existing files or directories under the supplied root; a resolved symlink may not lead
outside it. Absolute filesystem paths and `file:` URLs fail. Network and other external
URLs are not fetched. Same-file and cross-file Markdown fragments are checked against
simple GitHub-style slugs for `#` headings, including repeat suffixes.

This is not a full Markdown renderer. It skips leading frontmatter, top-level fenced or
indented code, inline code spans and HTML comments. It does not resolve undefined
reference uses or check HTML links, multiline link syntax, Setext headings, custom HTML
anchors or anchors in non-Markdown files.

## Setup and bootstrap regression

The [bash suite](../tests/setup/run.sh) exercises [setup.sh](../setup.sh) and
[install.sh](../install.sh) in temporary source and target trees:

- **Fresh install.** Derives the file inventory from the source, compares the full
  assembly of every agent and the copies of the skills, machine-gate definitions, reference
  docs, OpenSpec assets and
  neutral [AGENTS.md template](../templates/AGENTS.md), and checks links across the
  whole fresh target. A temporary source fixture exercises literal `---` lines in the
  body, CRLF and malformed delimiters through the actual installer.
- **Repeat install.** Compares full path and content snapshots of the fresh target
  before and after the second run, ignoring only the `installed-at` timestamp in
  the version stamp.
- **Non-destruction.** Preserves existing user files, including untracked files that
  initially match the installed content. Refuses symlinks at destination paths and
  intermediate directories, including service files. It never replaces or removes
  those symlinks and does not change their referents; unrelated symlinks are also
  left intact. Self-install is rejected, including through a physical path alias.
- **Update and recovery.** `--update` replaces only unchanged managed files. The
  suite checks manifest and version contents, preservation of modified or foreign
  files, and recovery after a simulated write failure.
- **Bootstrap.** Tests both a local `AGENTCRAFT_SOURCE` checkout and `file://` Git
  bootstrap at a selected revision, without fetching from the network. The suite
  checks the installed file inventory and temporary-directory cleanup.

## What is not automated

The tests do not judge the quality of contract wording, launch Pi agents, run the real
OpenSpec CLI, or exercise the remote GitHub raw-script or tarball download.

## Adding or running checks

Use `ok()`, `fail()` and `napp()` in the validator; add regression cases to
[`tests/validate.test.mjs`](../tests/validate.test.mjs) for formats or invariants the
validator rejects. Use the existing assertion helpers in the setup suite to exercise
real setup/install behavior. Keep the tests dependency-free.

```bash
node tests/validate.mjs
node --test tests/validate.test.mjs
bash tests/setup/run.sh
```

### Phase 2 checks

The [validator and compiler parser](../tests/frontmatter.mjs) is shared.
Setup now includes successful offline archive extraction. On macOS the
SHA bootstrap fixture resolves Apple's Git launcher through xcrun before
assigning a private TMPDIR, keeping the empty staging assertion intact.
The [Team execution tests](../plugins/pi-roam/test/team.execution.test.ts)
exercise both diff definitions in temporary repositories. See the
[Phase 2 report](phase-2-verification.md) for evidence boundaries.
