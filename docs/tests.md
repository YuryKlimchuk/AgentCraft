# Repository tests

How the AgentCraft repository validates its own assets. These are checks on the
correctness of the repository itself, not the Quality Gates that agents apply to
their work (those are described in [quality-gates/README.md](../quality-gates/README.md)).

Everything runs dependency-free: plain Node (no npm packages) and bash.

## Entry point

[`tests/run.sh`](../tests/run.sh) is the single entry point. It runs two suites
and sums their exit codes, so the whole run is non-zero if either suite fails:

1. [`tests/validate.mjs`](../tests/validate.mjs) — the asset validator (Node ESM).
2. [`tests/setup/run.sh`](../tests/setup/run.sh) — the [`setup.sh`](../setup.sh)
   and [`install.sh`](../install.sh) regression suite.

Run everything locally with:

```bash
bash tests/run.sh
```

The output ends with `passed: N, failed: N` (validator) and the setup suite's own
`passed: N, failed: N`. A green run means `failed: 0` in both and exit code 0.

## Validator: `tests/validate.mjs`

The validator parses flat YAML frontmatter with a small in-house parser and runs
seven groups of checks plus a quality-gate category/owner consistency check. The rules are
implemented in
[`tests/validate.mjs`](../tests/validate.mjs) and described below.

1. **Frontmatter & required fields.** Each entity type has required frontmatter
   fields; the id field must equal the file/directory name and be kebab-case.
   The mini-parser understands flat scalars, comma-separated lists, `- item`
   lists, `[]` (an empty list) and quoted values. Two field-consistency rules
   are checked beyond plain presence: a quality gate's `category` is
   `agent-specific | shared`, with `owner` required for `agent-specific` and
   absent for `shared`; and a workflow's `agents` must be a non-empty list while
   `gates`, `human-checkpoints` and `integrations` may be present but empty.
2. **Core agents** ([`agents/`](../agents/README.md)). All ten required `##`
   sections (`Identity`, `Responsibility`, `Allowed Actions`, `Forbidden Actions`,
   `Inputs`, `Outputs`, `Assigned Skills`, `Quality Gates`, `Handoff Conditions`,
   `Failure Handling`) must be present and non-empty **and** be the only `##`
   headings, in this exact order (a `##` inside a fenced code block is ignored);
   `access` must be one of `read-only | write-docs | write-code`; `skills:` and
   `gates:` must be absent or empty in iteration 1; no platform-specific tokens
   are allowed in the core.
3. **Skills.** If any `skills/**/SKILL.md` exist: `name` must equal its directory,
   `description` non-empty, no duplicate names, and every referenced skill must
   resolve. In iteration 1 there are no skills, so this group reports N/A.
4. **Pi layer** ([`platforms/pi/agents/`](../platforms/pi/README.md)). For every
   core agent there must be a matching `platforms/pi/agents/<id>.md`, and every
   adapter must correspond to an existing core contract (an orphaned adapter is
   rejected); `name` must equal the core `id`; `description` must equal the core
   `summary`; `tools` and `acceptanceRole` must match the `access` mapping;
   `systemPromptMode: replace`, `inheritProjectContext: true`,
   `inheritSkills: false` are required; `advertise` must be absent; `skills:`
   absent/empty with no duplicates and all resolvable.
5. **Markdown links.** Every relative markdown link in the repository resolves to
   an existing file.
6. **Forbidden terms, two scopes.** (a) A fixed list of platform-specific tokens
   (the `PLATFORM_TOKENS` list in [`tests/validate.mjs`](../tests/validate.mjs)) is
   forbidden only inside the platform-independent
   core directories: `agents/`, `skills/`, `quality-gates/`, `workflows/`,
   `integrations/`. (b) A fixed list of obsolete v1 terms — legacy
   state/telemetry/orchestrator filenames, legacy role names, and legacy numeric
   gate identifiers — is forbidden everywhere except `docs/decisions/` and
   `docs/architecture.md`. The exact lists are the `PLATFORM_TOKENS`,
   `V1_TERMS` and the gate-id pattern in [`tests/validate.mjs`](../tests/validate.mjs).
7. **OpenSpec integration.** The custom schema at
   [`integrations/openspec/schemas/agentcraft/schema.yaml`](../integrations/openspec/schemas/agentcraft/schema.yaml)
   must declare `id: test-plan`, `generates: test-plan.md`, and the `tasks` artifact
   must require `test-plan` (checked textually, not by full YAML parsing).

### N/A semantics

Missing entities are reported as **N/A**, never as a failure. This keeps the
suite green while the repository is being built up: a directory or file that does
not exist yet (e.g. skills in iteration 1) prints `N/A <check>` and is skipped.
For the entities that do exist, full consistency is mandatory.

## Setup/install regression: `tests/setup/run.sh`

The bash suite installs into throwaway target directories and checks the mechanics
of [`setup.sh`](../setup.sh) and [`install.sh`](../install.sh):

- **Agent assembly.** An installed `.pi/agents/<id>.md` equals the Pi frontmatter
  plus a newline plus the core body (without the core frontmatter), has exactly
  one frontmatter block, and contains no `advertise`. All seven agents are present.
- **Reference copies.** The human-readable docs are copied to `docs/agentcraft/`
  (agent contracts, and the skills / quality-gates / workflows / openspec / platforms
  READMEs).
- **OpenSpec assets.** `openspec/config.yaml`, the `agentcraft` schema, and the
  five templates (`proposal`, `spec`, `design`, `tasks`, `test-plan`) are installed.
- **`AGENTS.md`** is installed from the neutral [`templates/AGENTS.md`](../templates/AGENTS.md)
  template.
- **Repeatability.** A second run preserves installed paths and file content apart from
  the version stamp's timestamp.
- **Non-destruction.** Existing `AGENTS.md`, `openspec/config.yaml`, the openspec
  schema, and user files under `.pi/agents/` are preserved; installation is additive.
- **Symlinks.** The installer refuses symlinks on installation paths without removing
  the link or changing its target.
- **Self-install.** Installing AgentCraft into its own source directory is rejected.
- **`--update`.** Only unchanged managed files are overwritten; locally modified or
  user-owned files are kept; a version stamp and a sha256 manifest are written.
- **`install.sh`.** Using a local `AGENTCRAFT_SOURCE` directory, the bootstrap
  installs the expected asset set and leaves no extra files or extraction
  directory behind.

## What is not automated

The following are judged by a human, not by the test suite:

- Quality of contract wording and the sufficiency of the role rules.
- The network path of [`install.sh`](../install.sh) (curl of the raw URL / tarball);
  the local `AGENTCRAFT_SOURCE` directory and local `file://` Git URL paths are covered.
- A real run of the `openspec` CLI (the schema is implemented against upstream
  documentation, not runtime-verified here).
- A real Pi smoke test (installing into a temporary repo and launching an agent).

## Adding a new check

For the validator, follow the conventions in [`tests/validate.mjs`](../tests/validate.mjs):

- Report results with `ok()`, `fail()`, or `napp()`; use `napp()` for entities that
  are legitimately absent.
- Add a `check…()` function and call it from `main()`.
- If the new check reads list-valued frontmatter fields, add the key to
  `LIST_KEYS` so the mini-parser splits comma-separated values (it already covers
  `tools`, `skills`, `gates`, `agents`, `human-checkpoints`, `integrations`).
  `[]` is parsed as an empty list, and a field that merely has to be present
  (rather than non-empty) is marked `emptyOk` on the entity definition in
  `checkFrontmatter`.
- For forbidden terms, put platform tokens in `PLATFORM_TOKENS` (checked in the
  core directories) and obsolete terms in `V1_TERMS` / the gate-id pattern (checked
  everywhere except the allowed historical docs).
- Keep it dependency-free Node + bash — no npm packages, `yq`, or Python libraries.

For the setup suite, add assertions to [`tests/setup/run.sh`](../tests/setup/run.sh)
using the existing `ok`/`bad`/`assert_*` helpers.

## Running locally

```bash
bash tests/run.sh
```

To run just the validator or just the setup suite:

```bash
node tests/validate.mjs
bash tests/setup/run.sh
```
