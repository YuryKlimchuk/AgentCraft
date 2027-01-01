# Maintainer's guide

Step-by-step procedures for changing AgentCraft. Each section states what exists today and
what is a model waiting for its entities. For the reasoning behind the structure read
[`architecture.md`](architecture.md); for what the tests check read [`tests.md`](tests.md).

Contents:

1. [Prerequisites](#1-prerequisites)
2. [Agent contract: format and how to create an agent](#2-agent-contract-format-and-how-to-create-an-agent)
3. [Skills: how to add and assign them](#3-skills-how-to-add-and-assign-them)
4. [Machine quality gates: how to define and apply them](#4-machine-quality-gates-how-to-define-and-apply-them)
5. [Workflows: the model and how a scenario will be created](#5-workflows-the-model-and-scenario-library)
6. [OpenSpec integration: applying and updating the schema](#6-openspec-integration-applying-and-updating-the-schema)
7. [Pi implementation: install, use, update](#7-pi-implementation-install-use-update)
8. [Adding a new platform](#8-adding-a-new-platform)
9. [Verifying and testing](#9-verifying-and-testing)
10. [Deferred work and roadmap](#10-deferred-work-and-roadmap)

## 1. Prerequisites

- `bash`, `git`, and Node.js (any current release; the validator uses built-in modules only).
- A clone of the repository and a green test run before you start:

```bash
git clone --branch refactor/v2 https://github.com/YuryKlimchuk/AgentCraft.git
cd AgentCraft
bash tests/run.sh          # expect: exit 0, "failed: 0" in both suites
```

- Conventions that apply to every change: English everywhere; Markdown plus flat YAML
  frontmatter; no external dependencies; no execution machinery (see [`AGENTS.md`](../AGENTS.md)
  for the full rule list); `bash tests/run.sh` green before every commit.

## 2. Agent contract: format and how to create an agent

Reference: [`agents/README.md`](../agents/README.md) (format), [`platforms/pi/README.md`](../platforms/pi/README.md) (adapter).

An agent is **two files** that the validator keeps consistent:

| File | Content |
|---|---|
| `agents/<id>.md` | the core contract — frontmatter `id`, `title`, `summary`, `access` + ten `##` sections |
| `platforms/pi/agents/<id>.md` | the Pi adapter — frontmatter only, no body |

### 2.1 Create the core contract

1. Choose a `kebab-case` id that collides neither with an existing role nor with a built-in
   agent of a supported platform (on Pi, for example, `reviewer` is taken — that is why the
   role is `code-reviewer`).
2. Create `agents/<id>.md` from this skeleton:

```markdown
---
id: <id>
title: <Title>
summary: <One sentence — platforms show it as the agent's description.>
access: <read-only | write-docs | write-code>
---

## Identity
## Responsibility
## Allowed Actions
## Forbidden Actions
## Inputs
## Outputs
## Assigned Skills
## Quality Gates
## Handoff Conditions
## Failure Handling
```

3. Fill every section (the validator rejects empty ones). Follow the writing guidance in
   `agents/README.md`: second person, imperative, checkable rules; boundaries over
   encouragement; outputs other roles depend on are defined once, in the producing role.
4. Choose `access` by the role's outputs — reports only → `read-only`; documents →
   `write-docs`; code → `write-code` — and pick the least permissive level that still lets
   the role deliver.
5. Write both sections as required:
   - `Assigned Skills`: state which skills are assigned and their purpose, or state that
     none are assigned. Use the logical reference `skills/README.md`.
   - `Quality Gates`: name applicable machine checks and the evidence to supply or consume;
     if none assess the role's output, say so. Use `quality-gates/README.md` as the logical
     reference. Put substantive criteria in `Handoff Conditions`.
   Keep both references in backticks rather than Markdown links: the same body is installed
   in locations with different relative paths.
6. Word escalation neutrally in `Failure Handling` ("escalate to the sponsor through the
   platform's channel"). Never name a platform tool, call syntax, package or path — the
   validator checks platform-specific tokens and frontmatter keys in the core and integrations.
7. Keep `summary` to one sentence. Commas are literal in scalars; the validator splits
   only list fields on commas. The adapter `description` preserves the scalar text.

### 2.2 Create the Pi adapter

1. Look up the row for the chosen `access` in the mapping table of
   [`platforms/pi/README.md`](../platforms/pi/README.md):

   | `access` | `tools` | `acceptanceRole` |
   |---|---|---|
   | `read-only` | `read, grep, find, ls, bash` | `read-only` |
   | `write-docs` | `read, grep, find, ls, bash, write` | `writer` |
   | `write-code` | `read, grep, find, ls, bash, edit, write` | `writer` |

2. Create `platforms/pi/agents/<id>.md` containing **only** this frontmatter:

```yaml
---
name: <id>
description: <the core summary — character for character>
tools: <from the table>
acceptanceRole: <from the table>
thinking: high
systemPromptMode: replace
inheritProjectContext: true
inheritSkills: false
---
```

   Omit `advertise` and omit `skills` unless the role has assigned skills. Do not list
   the escalation tool in `tools` — `pi-subagents` injects it
   (see *Escalation* in the Pi README).

### 2.3 Register, verify, assemble

1. Add the role to the team table in [`agents/README.md`](../agents/README.md), to the
   *Current assignment* table in [`platforms/pi/README.md`](../platforms/pi/README.md), and to
   *The agent team* in the root [`README.md`](../README.md).
2. If other roles consume the new role's outputs, update their `Inputs` sections.
3. Run the tests and read the `agent <id>` and `pi-agent <id>` lines:

```bash
bash tests/run.sh
```

4. Inspect the assembled result in a scratch target:

```bash
tmp=$(mktemp -d) && ./setup.sh "$tmp" >/dev/null && head -12 "$tmp/.pi/agents/<id>.md" && rm -rf "$tmp"
```

   You should see the Pi frontmatter followed by one blank line and `## Identity`.

### 2.4 Change an existing agent

Edit the body of `agents/<id>.md` freely within the ten sections. If you change `summary`,
copy the new text into the adapter's `description`; if you change `access`, update `tools`
and `acceptanceRole` from the table and the *Current assignment* row. Run `bash tests/run.sh`.

## 3. Skills: how to add and assign them

Reference: [`skills/README.md`](../skills/README.md). The current catalogue covers the
Developer profile ([ADR-0013](decisions/ADR-0013-developer-skills-pilot.md),
[ADR-0014](decisions/ADR-0014-developer-java-spring-profile.md),
[ADR-0015](decisions/ADR-0015-developer-ddd-practices.md)), the Product Owner profile
([ADR-0017](decisions/ADR-0017-product-owner-brief.md)), the Analyst profile
([ADR-0018](decisions/ADR-0018-analyst-requirements.md)), the Architect profile
([ADR-0019](decisions/ADR-0019-architect-design-profile.md)), the QA Planner profile
([ADR-0020](decisions/ADR-0020-qa-planner-test-plan.md)), the QA Tester profile
([ADR-0021](decisions/ADR-0021-qa-tester-evidence.md)) and the Code Reviewer profile
([ADR-0022](decisions/ADR-0022-code-reviewer-maintainability.md)). Record any further expansion.

### 3.1 Layout

```
skills/<group>/<skill-name>/SKILL.md     # group directories are free-form, any depth
skills/<group>/<skill-name>/examples/    # optional
skills/<group>/<skill-name>/templates/   # optional
```

The skill name is the **directory name**, globally unique across the whole tree.

### 3.2 Create a skill

1. Create the directory and `SKILL.md` following the Agent Skills specification:

```markdown
---
name: <skill-name>            # kebab-case, equals the directory name
description: <what the skill does and when to apply it — specific>
---

# <Title>

<actionable instructions: steps, rules, examples, anti-patterns>
```

2. Keep the body platform-free: no tool names, escalation mechanisms or install paths. Do
   not restate a role's responsibilities — those belong to the contract.

### 3.3 Installation

Nothing to configure: `setup.sh` already walks `skills/**` for `SKILL.md` files and copies
each skill directory to `<target>/.pi/skills/<same relative path>`. Pi discovers `SKILL.md`
recursively, so grouping is transparent.

### 3.4 Assign skills to agents

1. In `platforms/pi/agents/<id>.md` add the skill names as a comma-separated list (or one
   bare name for a single skill):

```yaml
skills: <skill-a>, <skill-b>
```

   `inheritSkills: false` stays; the agent then receives exactly these skills.
2. Update the contract's `Assigned Skills` section to record the intent.
3. Run `bash tests/run.sh`. The validator checks skill-file names and descriptions and
   rejects unknown or duplicate assignments.

## 4. Machine quality gates: how to define and apply them

Reference: [`quality-gates/README.md`](../quality-gates/README.md) and
[ADR-0016](decisions/ADR-0016-machine-quality-gates.md). Five implementation gates and the
structure gates for [product briefs](../quality-gates/QG-PRODUCT-BRIEF-STRUCTURE.md),
[requirements](../quality-gates/QG-REQUIREMENTS-STRUCTURE.md),
[design](../quality-gates/QG-DESIGN-STRUCTURE.md), [test plans](../quality-gates/QG-TEST-PLAN-STRUCTURE.md) and
[QA reports](../quality-gates/QG-TEST-REPORT-STRUCTURE.md) ship as managed documents. Do not add a runner or scenario to make a gate available.

### 4.1 The model in brief

- A gate is attached to a **workflow step**; the step is complete only when every mandatory
  gate is satisfied (`PASSED` or a permitted, justified `NOT_APPLICABLE`) or explicitly
  waived by an authorised human. A waiver leaves the gate `FAILED`.
- Statuses: `PASSED`, `FAILED`, `BLOCKED`, `NOT_APPLICABLE`. Absence of a check is not
  success; a verdict without evidence is `FAILED`; `BLOCKED` on a mandatory gate escalates to
  a human; only a human may waive, recorded as `WAIVED-BY-HUMAN: <who> — <why>` while the
  status stays `FAILED`.
- Results come from commands or machine-readable reports for the candidate. Keep
  diagnostics separate from review findings and QA conclusions. An existing-test change
  warning is evaluated by the diff check but relevance is a subsequent human or review
  judgement.

### 4.2 Define a machine gate

1. Create `quality-gates/QG-<NAME>.md` with the frontmatter fields from the model:

```yaml
---
id: QG-<NAME>                       # upper-case name, equals the file name
title: <title>
category: <agent-specific | shared>
scope: <what object is inspected>
owner: <agent id>                   # agent-specific gates only; omit for shared gates
verification: <automated | executable>
verifier: <tool:<name> for automated | executable-command for executable>
independent: <true | false>
not-applicable-allowed: <true | false>
mandatory: <true | false>
---
```

2. Write the body sections in order: `Purpose`, `Applies to`, `Conditions`, `Pass criteria`,
   `Verification method`, `Required evidence`, `On failure`, and `When NOT_APPLICABLE` if
   `not-applicable-allowed: true`.
3. Specify how inputs, exit statuses and machine reports determine each verdict. Use project
   tools and stay platform-independent. Do not delegate a verdict to a reviewer or a model.
4. Run `bash tests/run.sh`. It validates the definition and its installation, not the target
   project's gate commands. Exercise any documented command separately on representative
   input.

### 4.3 Assign a gate to a step

Use the scenario and gate definitions alongside the target repository's tools. For
implementation checks, agree on the base, candidate, required
project checks, test paths and line budget before evaluating the change. For the
brief and requirements checks, run the reference command on the respective candidate
before sponsor agreement. The Analyst check also works on a bounded task without a
product brief. To check a design, give the checker both the candidate design and the
exact approved requirements it implements. For a test plan, provide its candidate file,
the approved requirements and, when applicable, the approved product brief. This checks
scenario records and coverage links, not execution or whether the scenarios are adequate.
Neither the test plan nor this check depends on the final implementation checklist.
After independent QA, the caller checks the exact QA Tester response against the approved
plan, using an unchanged temporary copy if needed. The QA Tester does not write a report
file. The command checks scenario coverage and local evidence and finding links, not
execution, the quality of screenshots or scenario results.

List each applicable gate id in the scenario frontmatter and its step table. Record implementation gate evidence before substantive review and QA; record
report gate evidence after QA. Do not assign an agent to judge the machine result. A role
contract can name available gates; the scenario chooses which gates apply.

## 5. Workflows: the model and scenario library

Reference: [`workflows/README.md`](../workflows/README.md). Four scenarios ship under
[ADR-0023](decisions/ADR-0023-manual-workflow-library.md). A workflow is a document;
nothing in AgentCraft executes it.

### 5.1 Create a scenario

1. Record the decision to add a scenario. Pick its kind of work and a `kebab-case` id.
2. Create `workflows/<id>.md`:

```yaml
---
id: <id>
title: <title>
agents:
  - <first agent id>
gates: []
human-checkpoints: []
integrations: []
---
```

   List agents in order of first appearance. Replace each `[]` with its list when the
   scenario has gate references, human checkpoints or integrations.
3. Write the body sections in order: `Purpose`, `When to use / When not to use`, `Inputs`,
   `Steps`, `Human decision points`, `Required artifacts`, `Completion criteria`,
   `Blockers and escalation`, `Completion report`.
4. Build the `Steps` table with the columns `# | Agent | Inputs | Outputs | Gate(s) | Handoff
   condition | On failure →`. Use the scenario model's simple table syntax. Each row
   assigns one existing agent; human work and decisions are explicit external handoffs.
   Mandatory gates block progression; route failures to the responsible owner.
5. Reference the scenario model's `Completion report`: record the outcome and per-attempt
   metrics, including run reference, resolved model, time, tokens, estimated cost, tool
   calls and turns. The values come from the platform (section 7.4 below).
6. Do not add state files, telemetry instructions or platform call syntax — the model forbids
   them, and the contracts do not describe order, so a scenario never requires a contract change.
7. Run `bash tests/run.sh`.

## 6. OpenSpec integration: applying and updating the schema

Reference: [`integrations/openspec/README.md`](../integrations/openspec/README.md).

### 6.1 Apply in a target repository

1. Install the `openspec` CLI to use the integration. A missing `openspec/` directory does
   not prevent AgentCraft installation; `setup.sh` creates it when needed.
2. Run `setup.sh` (or `install.sh`). It copies, **only if absent**:
   - `integrations/openspec/config.yaml` → `openspec/config.yaml` (`schema: agentcraft`);
   - `integrations/openspec/schemas/agentcraft/schema.yaml` and `templates/*.md` →
     `openspec/schemas/agentcraft/`.
3. If the target already had an `openspec/config.yaml`, `setup.sh` reports `skip` and leaves
   it alone. To switch an existing repository to the AgentCraft schema, set
   `schema: agentcraft` in that file yourself, then re-run `setup.sh` to install the schema
   directory.
4. Run the [first-use commands](../integrations/openspec/README.md#first-use-in-a-target-repository)
   to initialize `openspec/changes/` and validate the installed schema.
5. OpenSpec's artifact chain is `proposal → {specs, design} → test-plan → tasks`
   (`specs` and `design` both require `proposal`); because `tasks` requires `test-plan`, the
   plan artifact is a prerequisite for `tasks`. This dependency does not check sponsor
   approval. Follow the [artifact ownership and handoff](../integrations/openspec/README.md#artifact-ownership-and-handoff):
   the Architect prepares the change package and final checklist, and the QA Planner authors
   the plan. Obtain sponsor approval separately before finalising the checklist and implementing.

### 6.2 Update the schema from upstream

1. Compare `integrations/openspec/schemas/agentcraft/schema.yaml` and its templates with the
   current upstream `spec-driven` schema of OpenSpec.
2. Apply upstream changes to `proposal`, `specs`, `design` and `tasks`; keep the `test-plan`
   artifact (`id: test-plan`, `generates: test-plan.md`, required by `tasks`) — it is the only
   added artifact. Retain the artifact authorship and handoff guidance in the templates.
   Keep `templates/test-plan.md` aligned with the seven sections defined
   in the `qa-planner` contract.
3. Run `bash tests/run.sh` to verify schema selection, the artifact graph, generated paths,
   template references and `apply` settings in the checked-in OpenSpec assets.
4. Verify in a scratch target that a fresh `setup.sh` run installs the new files. Follow
   the first-use commands there and check that `openspec status` blocks `tasks` until the
   test plan exists. Already installed repositories are never overwritten — tell their
   owners to update `openspec/schemas/agentcraft/` by hand.

## 7. Pi implementation: install, use, update

Reference: [`platforms/pi/README.md`](../platforms/pi/README.md).

### 7.1 Install

One command, no clone (downloads the chosen revision, runs `setup.sh`, deletes the download):

```bash
curl -fsSL https://raw.githubusercontent.com/YuryKlimchuk/AgentCraft/refactor/v2/install.sh \
  | bash -s -- --ref refactor/v2 /path/to/target-repo
```

The one-command download runs a script fetched over HTTPS without verifying a signature;
prefer a trusted, inspected local checkout. The `--ref` option selects the asset revision;
if omitted it defaults to `master`.

From a local clone (offline):

```bash
./setup.sh /path/to/target-repo
```

To test the bootstrap path without the network, point it at a local checkout:

```bash
AGENTCRAFT_SOURCE=/path/to/AgentCraft ./install.sh /path/to/target-repo
```

### 7.2 Check the result

```bash
ls /path/to/target-repo/.pi/agents            # analyst.md architect.md ... qa-tester.md (7 files)
cat /path/to/target-repo/.pi/agentcraft-version
head -12 /path/to/target-repo/.pi/agents/architect.md
```

Also present: `docs/agentcraft/**` (reference copies of the contracts, the model READMEs and
the platform READMEs), `openspec/config.yaml` and
`openspec/schemas/agentcraft/**` (if they were absent), `AGENTS.md` (if it was absent),
`.pi/agentcraft-manifest`. Developer skills are installed under `.pi/skills/core/`,
`.pi/skills/java-spring/` and `.pi/skills/ddd/`. Product Owner, Analyst, Architect,
QA Planner and QA Tester skills are under `.pi/skills/product/`, `.pi/skills/analysis/`,
`.pi/skills/architecture/`, `.pi/skills/qa-planning/` and `.pi/skills/qa-execution/`.
Code Reviewer skills are under `.pi/skills/review/`.
The version stamp can report `unknown` when the source has no Git checkout metadata.

### 7.3 Use an agent

With `pi-subagents` enabled, Pi discovers `.pi/agents/*.md`. In a Pi session in the target repository ask
it to run a role by name on a task — `analyst`, `architect`, `product-owner`, `qa-planner`,
`developer`, `code-reviewer`, `qa-tester`. The agent's system prompt is the contract body;
its tools follow the `access` mapping; all seven roles have assigned skills.
Escalation goes through the channel `pi-subagents` injects (`contact_supervisor`).
Read-only roles have `bash` but must follow their contracts: static inspection only for
Code Reviewer, isolated verification for QA Tester. `acceptanceRole: read-only` informs
automatic acceptance, not OS-level enforcement.

### 7.4 Read run metrics

Use the per-run sources listed in [Metrics](../platforms/pi/README.md#metrics-where-the-completion-report-numbers-come-from),
not aggregate session totals. Record one row per execution; mark any unavailable field
`n/a` and explain the gap in the report's *Notes*.

### 7.5 Update

```bash
./setup.sh --update /path/to/target-repo
# or
curl -fsSL https://raw.githubusercontent.com/YuryKlimchuk/AgentCraft/refactor/v2/install.sh \
  | bash -s -- --ref refactor/v2 --update /path/to/target-repo
```

`--update` overwrites a managed file only if its current sha256 equals the one recorded in
`.pi/agentcraft-manifest`. Files you edited, foreign files with the same name, `AGENTS.md`,
`openspec/config.yaml` and the schema files are left alone. Differing managed-path files
without a matching manifest hash are reported as `skip (locally modified or foreign)`.
There is no pruning — for an existing v1 installation, see *Upgrading from v1* in the Pi
README before removing outdated AgentCraft files by hand.

## 8. Adding a new platform

Reference: [`platforms/README.md`](../platforms/README.md) — the seven responsibilities and
the *How to add a new platform* list. The core is never modified; if a platform seems to need
a contract change, either the contract has something platform-specific (fix the contract)
or the platform cannot run it (document the limitation).

1. Create `platforms/<name>/README.md` covering: install and update; the `access` →
   permissions table (`read-only`, `write-docs`, `write-code`); how the contract body reaches
   the agent verbatim (responsibility 1); how skills are assigned by name with inheritance off
   (2); which part of `access` is enforced and which remains contractual (3); the source of
   each of the six run metrics — duration, tokens, cost, turns, tool calls, model (7); what
   the platform cannot do; how a user opens an installed scenario and invokes its roles
   manually.
2. Create one adapter per core agent under `platforms/<name>/agents/<id>.md` (or whatever
   file the platform needs), named by the agent `id`, reusing the contract `summary` verbatim
   for any description field, carrying only platform-required fields.
3. Extend `setup.sh`: add an assembly step mirroring `assemble_agents` (adapter + newline +
   `core_body`) and an `install_tree` call for the platform's target path. Keep every
   protection: manifest hashing of assembled files, additive default, `--update` only for
   unchanged managed files, checked path components, self-install rejection, and no removal
   of user files or symlinks. Do not break the Pi paths.
4. Extend `tests/validate.mjs`: add the platform's `access` mapping next to `ACCESS_TO_PI` and
   a layer check mirroring `checkPiLayer` (one adapter per core agent, name and description
   consistency, permissions consistent with `access`, skill references resolvable, fixed
   fields present).
5. Extend `tests/setup/run.sh` with the new install paths: fresh install, assembly equality,
   repeatability, `--update`, and symlink refusal at both leaf and intermediate paths.
6. Add the platform to the table in `platforms/README.md`, to the *Platforms* section and
   *Components* table of the root `README.md`, and to the directory map in `AGENTS.md`.
7. Run `bash tests/run.sh`.

## 9. Verifying and testing

Reference: [`tests.md`](tests.md).

```bash
bash tests/run.sh              # everything: validator + setup/install regression
node tests/validate.mjs        # validator only
bash tests/setup/run.sh        # setup.sh / install.sh regression only
```

Reading the output:

- `ok` — passed; `FAIL` — must be fixed before committing; `N/A` — the optional entity type has no files in the tree being checked.
- The validator prints `passed: N, failed: M, na: K`; the setup suite prints its own summary;
  `tests/run.sh` exits non-zero if either reports a failure.
- The setup suite works in temporary directories and removes them; it never touches the
  repository.

Checks that are not automated and remain a reviewer's job: the quality of contract wording,
sufficiency of the boundaries between roles, and the correctness of the OpenSpec schema
against a running `openspec` CLI.

## 10. Deferred work and roadmap

Not part of this release, by decision; each item is picked up as its own task:

| Item | Where the model already is | What the task adds |
|---|---|---|
| **Skills expansion** | seven profiles with assigned skills and assignment validation | review of the remaining prior catalogue |
| **Additional workflow scenarios and prompt templates** | [the four-scenario library](../workflows/README.md) | consider investigation-only, verification-only or prompt templates after the pilot and a separate decision |
| **`market-analyst` role** | — | only if product and market work diverge in practice |
| **`LICENSE`, CI, `--stack` option for `setup.sh`, pruning of obsolete files on `--update`** | manual clean-up documented in `platforms/pi/README.md` *Upgrading from v1* | the files and code |

Do not pre-create directories, placeholder entities or flags for these; the validator and
installer are already written to switch on when the real files appear.

## Team execution

Follow [ADR-0026](decisions/ADR-0026-project-execution.md). Verify with disposable sessions and local remotes. Keep browser, worker and simulated evidence separate in the [report](phase-2-verification.md).

Run the [disposable runner](../scripts/run-roam-integration.sh) with its
pinned npm SDK and repeat with --ui. The runner copies the shared
frontmatter parser and quality gates. Treat the source tree used to build
a release as trusted code. It supplies executable Bash gate examples.
Run the [operator procedure](../plugins/pi-roam/team/README.md) only in
an isolated profile. Never bundle a personal credential, copy an active
profile into a fixture or use a paid provider for verification.

Team 1.1.2 reads a private server policy keyed by project ID. The
[operator guide](../plugins/pi-roam/team/README.md) specifies paths and
modes. Its repo names a clean root, exact local remote,
baseBranch, full base SHA, dedicated folder and branch, and permitted file
paths. Prepare the worktree on the same machine before the session starts.
The absolute verifier executable takes gate ID, base and candidate and
must implement the trusted project checks in isolation. Exit 0 means pass,
1 means failure and other outcomes block. A verifier is trusted code.
The add-on does not sandbox it. The [worker test](../plugins/pi-roam/test/team.integration.ts)
uses a temporary bare repository and an executable Node rounding assertion.

The [batch adapter](../plugins/pi-roam/team/batch.ts) takes an explicit
repository grant, transport and atomic persistence callback. A trusted
caller owns scheduling, per-task session setup and verification of approvals.
The [adapter tests](../plugins/pi-roam/test/team.execution.test.ts) inject
the network implementation. There is no live publishing entry point in
the generic Team UI. Never pass model or Issue fields as policy.

See [ADR-0027](decisions/ADR-0027-background-execution.md) for Team 1.1.2 worker recovery and delegation limits.

See the [1.1.2 verification matrix](team-1.1.2-verification.md) for the pilot and rollback fixture.

See [ADR-0028](decisions/ADR-0028-chat-task-control.md) for Team 1.1.3 composer controls and revision-bound decisions.
