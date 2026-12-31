# AgentCraft

> **AgentCraft — portable definitions of an AI agent team: role contracts, skills, quality
> gates and workflows you install into a repository. Your agent platform runs the agents;
> your project tools verify the machine gates.**

**Status: v2, seven role profiles.** Installable assets include all seven contracts and
their assigned skills, the Pi implementation and ten machine check definitions.
Four [workflow scenarios](workflows/README.md) ship as manually followed reference documents.

The [AgentCraft 2.0 plan](docs/agentcraft-2.0.md) covers the optional Pi Roam add-on.
The [Worker PoC](plugins/pi-roam/POC.md) is verified on SDK 1.12.0. Team Management
has [Phase 1 results](docs/phase-1-verification.md) and a [Phase 2 preview](docs/phase-2-verification.md). The installation instructions below cover portable assets.

## What AgentCraft is

The AgentCraft core is a collection of definitions. Each role in the team — analyst, architect,
product owner, QA planner, developer, code reviewer, QA tester — has a written **contract**:
what it is responsible for, what it may and may not do, what it receives and produces, how
its result is checked, and what it does when it cannot proceed. You install those
definitions into a repository; the agent platform you already use (Pi today) runs them.
AgentCraft has methodological rules built in — blocking checks, independent verification,
a test plan before implementation — but it does not run anything itself.

Three ideas hold the design together:

- **Declarative core.** The core ships text that an agent platform loads. It has no
  process, no state, no scheduler and no background activity of its own.
- **Contracts over prompts.** A role is a contract with hard boundaries and verifiable
  outputs, not a persona paragraph. Boundaries between roles are explicit: if two roles could
  plausibly do something, the contracts say which one does.
- **Portable core, pluggable platforms.** The contracts contain nothing platform-specific.
  A thin adapter layer per platform maps them to that platform's fields; adding a platform
  never changes the core.

In one line: **AgentCraft defines the team; your platform runs it; your methodology tools
keep the artifacts.**

## Scope of the portable installation

- **Not a runtime.** The portable installation leaves model execution to the platform.
  Installation prepares files; running an agent is a direct call to your platform.
- **Not an orchestrator.** The portable installation does not chain agents, route work between them, or
  decide who runs next. A workflow is a document a human (or a platform session) reads.
- **Not a workflow engine.** There are no state files, status banners, schedulers or
  telemetry. Progress is visible from artifacts, not from a tracking file.
- **Not a replacement for Pi or OpenSpec.** It plugs into them and uses their own
  mechanisms (Pi agent files, OpenSpec config and schemas); it does not duplicate them.
- **Not a process you must follow for every task.** Scenarios are chosen to fit the work;
  no single sequence is imposed, and you can call one agent on its own.
- **Not a task, issue, pull-request or repository manager.**

## Quick start

Install into a target repository with one command (downloads AgentCraft, runs `setup.sh`,
removes its temporary files):

```bash
curl -fsSL https://raw.githubusercontent.com/YuryKlimchuk/AgentCraft/refactor/v2/install.sh \
  | bash -s -- --ref refactor/v2 /path/to/target-repo
```

Options: `--update` refreshes files AgentCraft installed earlier and you did not modify.
The example explicitly selects the v2 branch. `--ref` accepts a tag, branch or commit;
if omitted, `install.sh` selects `master`. The bootstrap URL chooses the script itself,
independently of the asset revision. Review the script or use a trusted local checkout
before installing.

From a local clone (offline; `setup.sh` never touches the network):

```bash
git clone --branch refactor/v2 https://github.com/YuryKlimchuk/AgentCraft.git
AgentCraft/setup.sh /path/to/target-repo            # first install: additive, never overwrites
AgentCraft/setup.sh --update /path/to/target-repo   # update unchanged AgentCraft-managed files
```

What appears in the target repository:

| Path | Content | Overwrite policy |
|---|---|---|
| `.pi/agents/<id>.md` | the seven assembled Pi agents | managed: refreshed by `--update` if unchanged since install |
| `.pi/skills/` | installed skills for all seven roles | managed |
| `docs/agentcraft/**` | agent contracts, machine gate definitions, workflow definitions and reference READMEs | managed |
| `openspec/config.yaml`, `openspec/schemas/agentcraft/**` | OpenSpec integration (config + `agentcraft` schema) | only if absent |
| `AGENTS.md` | a neutral template stating that AgentCraft is installed and how to invoke agents | only if absent |
| `.pi/agentcraft-manifest`, `.pi/agentcraft-version` | SHA-256 manifest of managed files and a version stamp (commit or `unknown`, plus install timestamp) | installer metadata |

`setup.sh` never deletes user files or writes through symlinks on install paths, refuses to
install into its own source directory, and is safe to run repeatedly. A successful rerun
can refresh the version stamp even when installed assets are unchanged. Run one installer
at a time and do not modify target paths during installation. A failure can leave completed
copies installed. With `pi-subagents` enabled, Pi loads `.pi/agents/*.md`; ask your session
to run the `architect` (or any other role) on a task.

## How it works

```
agents/<id>.md                          platforms/pi/agents/<id>.md
contract: id, title, summary, access     Pi frontmatter only: name, description,
+ ten mandatory sections                 tools, acceptanceRole, thinking, ...
        │                                          │
        └──────────────► setup.sh ◄────────────────┘
                            │  Pi frontmatter + newline + contract body
                            ▼
              <target>/.pi/agents/<id>.md
```

- **Assembly is concatenation**, not generation. The contract body reaches the agent
  verbatim; the Pi adapter sets `systemPromptMode: replace`, so the contract *is* the
  system prompt.
- **Permissions are abstract in the core.** A contract declares `access` as `read-only`,
  `write-docs` or `write-code`; the platform maps it to its own tools. On Pi:

  | `access` | Pi `tools` | Pi `acceptanceRole` |
  |---|---|---|
  | `read-only` | `read, grep, find, ls, bash` | `read-only` |
  | `write-docs` | `read, grep, find, ls, bash, write` | `writer` |
  | `write-code` | `read, grep, find, ls, bash, edit, write` | `writer` |

- **Skills are assigned by name**, only in the platform adapter, with inheritance disabled —
  an agent gets exactly the skills listed for it and nothing from the target repository.
  `developer` has core, Java/Spring Boot and domain-driven design skills; `product-owner`
  has product discovery, markets, MVP scoping and measurement skills; `analyst` has
  current-behaviour, clarification, corner-case and traceability skills; `architect` has
  design, dependency and implementation-breakdown skills. `qa-planner` has risk-based
  planning, observable scenarios, test-level selection and traceability skills.
  `code-reviewer` has change analysis, Java maintainability, Spring and domain boundary
  review, and actionable findings skills. `qa-tester` has scenario execution, test data,
  visual evidence and defect reporting skills.
- **Escalation is neutral in the core** ("escalate to the sponsor through the platform's
  channel"); the platform README says how the channel is provided.

## Components

| Component | Responsibility | Where | Status in this release |
|---|---|---|---|
| **Agents** | the platform-independent contract of each role | [`agents/`](agents/README.md) | **ready** — 7 contracts |
| **Skills** | reusable instruction packages attached to roles by name | [`skills/`](skills/README.md) | **seven profiles** — all roles have assigned skills |
| **Quality Gates** | machine checks of an artifact or candidate revision | [`quality-gates/`](quality-gates/README.md) | **ready as definitions** — implementation checks and structure checks for the brief, requirements, design, test plan and QA report |
| **Workflows** | written scenarios: which roles, in which order, with which gates and human checkpoints | [`workflows/`](workflows/README.md) | **four manual scenarios** — feature, bug fix, documentation only and market research |
| **Integrations** | optional hooks into the tools that keep a project's change artifacts, using those tools' native mechanisms | [`integrations/openspec/`](integrations/openspec/README.md) | config + custom `agentcraft` schema with `test-plan`; manually checked with OpenSpec CLI 2.4.2 |
| **Platforms** | the adapter and installer for a specific agent platform | [`platforms/`](platforms/README.md) · [`platforms/pi/`](platforms/pi/README.md) | **Pi ready** — 7 adapters, per-role model settings, and per-run metrics source |

## The agent team

Taken from the contracts in [`agents/`](agents/README.md); each role's full `Responsibility`
and `Forbidden Actions` are in its file.

| Role | Responsible for | Does not | `access` |
|---|---|---|---|
| [`analyst`](agents/analyst.md) | direct intake of bounded tasks, detailed requirements, corner cases and yes/no acceptance criteria | design the solution, touch code, write the test plan, invent requirements, resolve scope questions by assumption | `write-docs` |
| [`architect`](agents/architect.md) | implementable technical design traced to requirements, selected patterns and dependencies, ordered implementation breakdown | change approved requirements, touch code, write the test plan, approve its own design, leave architectural choices to the developer | `write-docs` |
| [`product-owner`](agents/product-owner.md) | a concise product brief, alternatives, MVP scope, priorities, and a business acceptance recommendation | make technical decisions, touch code, write technical requirements, change agreed goals silently, accept on the sponsor's behalf | `write-docs` |
| [`qa-planner`](agents/qa-planner.md) | risk and testability assessment, scenario design, coverage and ownership of `test-plan.md` | design the solution, write code or test code, approve on the sponsor's behalf, change an approved plan in place, weaken coverage | `write-docs` |
| [`developer`](agents/developer.md) | implementation per the approved design, automated tests from `test-plan.md`, green build, truthful implementation report | change requirements or design silently, modify `test-plan.md`, weaken or skip tests, declare ready while checks fail, expand scope | `write-code` |
| [`code-reviewer`](agents/code-reviewer.md) | static review of maintainability, scope and design, located findings and a review verdict | edit files, run builds or tests, judge coverage or acceptance, redesign | `read-only` |
| [`qa-tester`](agents/qa-tester.md) | independent execution of the approved plan, concrete input data and visible evidence, reproducible defects, and acceptance closure | modify production or test code, modify `test-plan.md`, skip scenarios, reinterpret expected results, decide a failure is acceptable | `read-only` |

`test-plan.md` is a mandatory artifact: the QA planner writes it before implementation, the
sponsor approves it, and after approval it changes only through a new approved version. Its
structure is defined in the [`qa-planner`](agents/qa-planner.md) contract.

## Quality gates and workflows

Quality Gates are machine checks, not agent or human assessments. A project's build tools,
local commands or existing CI evaluate them against a specific candidate. Evaluate
implementation checks before independent review and QA; check the product brief,
requirements, design and test plan before submitting the respective artifact to the sponsor. The installer prepares the definitions for the platform.

The first gate set covers build, tests, configured style checks, and an implementation diff
budget of 300 added plus deleted lines by default. A separate non-blocking check flags
changes to existing test files for Developer to inspect. Neither the size check nor the
warning decides whether a test edit is relevant. The [example code review](skills/review/actionable-review-findings/examples/lesson-reentry-review.md)
shows why a second definition of an active lesson blocks a hypothetical Java change,
while a brittle test assertion merits a suggestion. The review is not another gate.

[`QG-PRODUCT-BRIEF-STRUCTURE`](quality-gates/QG-PRODUCT-BRIEF-STRUCTURE.md) checks
required sections, explicit MVP boundaries and the measurement table. It does not judge
product value or substitute for sponsor approval. See the
[hypothetical English Tutor brief](skills/product/business-outcomes/examples/product-brief.md).
[`QG-REQUIREMENTS-STRUCTURE`](quality-gates/QG-REQUIREMENTS-STRUCTURE.md) checks scope,
section presence and references between requirements and acceptance criteria. The
[example requirements](skills/analysis/observable-requirements/examples/requirements.md)
show a bounded bug that needs neither a product brief nor a test plan at Analyst handoff.
[`QG-DESIGN-STRUCTURE`](quality-gates/QG-DESIGN-STRUCTURE.md) checks coverage from
approved requirements and acceptance criteria to design and implementation steps. The
[example design](skills/architecture/design-to-implementation/examples/design.md) shows
the handoff for that same task without a test plan. The
[`QG-TEST-PLAN-STRUCTURE`](quality-gates/QG-TEST-PLAN-STRUCTURE.md) checks scenario IDs and
coverage against approved criteria, not whether the tests have been executed. See the
[matching test-plan example](skills/qa-planning/test-plan-traceability/examples/test-plan.md).
After QA execution, [`QG-TEST-REPORT-STRUCTURE`](quality-gates/QG-TEST-REPORT-STRUCTURE.md)
checks the report's scenario rows against the approved plan and resolves local evidence
and finding IDs. A structural pass is not a QA verdict. The
[example QA report](skills/qa-execution/qa-test-data-and-evidence/examples/lesson-reentry-report.md)
and [before/after diagram](skills/qa-execution/qa-test-data-and-evidence/examples/lesson-reentry-quality-data.svg)
show how a correct exercise number can hide duplicate progress. Both are illustrative,
not evidence of a real run.

Principles:

- **Gates block.** A workflow step is complete only when every mandatory gate attached to it
  is satisfied or has an explicit human waiver. `PASSED` and a permitted, justified
  `NOT_APPLICABLE` satisfy a gate. Producing the output is necessary, not sufficient.
- **Four statuses**: `PASSED`, `FAILED`, `BLOCKED`, `NOT_APPLICABLE` — the last only where
  the gate explicitly allows it and the reason is recorded. Absence of a check is not
  success; a verdict without evidence is `FAILED`.
- **Machine evidence.** The status comes from actual machine results for the same candidate.
  A statement from the author or another agent is not a substitute for evidence.
- **Only a human can waive.** A failing mandatory gate is overridden only by an explicit,
  recorded `WAIVED-BY-HUMAN` decision; the gate status stays `FAILED`.
- **A gate is attached to a workflow step**, not to an agent. Agents, gates and workflows
  stay independent: adding a gate or a scenario never changes a contract.
- **Scenarios fit the work.** The workflow library is open-ended — a new project, a change
  in an existing project, a bug fix, work outside code — rather than one sequence for
  everything. Every scenario ends with a `Completion report` whose metrics table shows, per
  step, the agent, model, duration, tokens, cost, tool calls and turns.

Choose a scenario from [`workflows/README.md`](workflows/README.md). The installer copies
its Markdown under `docs/agentcraft/workflows/`; the caller reads it, invokes each required
role, evaluates project checks and obtains human decisions. Nothing runs automatically.

## Integrations

Integrations are optional and live outside the core; the role contracts never name such a
tool and work with or without one.

**OpenSpec** ([`integrations/openspec/`](integrations/openspec/README.md)) ships a
`config.yaml` selecting a custom schema, and the schema itself: `agentcraft`, a fork of
OpenSpec's `spec-driven` schema that adds a `test-plan` artifact between `design` and
`tasks`. The Architect prepares the proposal, approved-requirements projection and design,
then assembles the final tasks after the sponsor approves the plan authored by QA Planner.
The schema only requires that the plan artifact exist; it does not verify sponsor approval.
`setup.sh` installs the config and schema files only where absent. To install the CLI,
initialize `openspec/changes/` and validate changes, follow the
[first-use instructions](integrations/openspec/README.md#first-use-in-a-target-repository).

## Platforms

A platform implementation is the thin layer between the core and a specific agent platform.
**Pi** (with `pi-subagents`) is the first and reference implementation:
[`platforms/pi/`](platforms/pi/README.md).

Every implementation is bound by the [platform contract](platforms/README.md): the agent
receives its full contract text; it receives exactly its assigned skills; permissions match
`access` as closely as the platform allows, with the remainder a contractual prohibition;
gates and workflows are available as files; there is a documented way to start a scenario;
installation never destroys user files; and **every agent run yields metrics** — duration,
tokens, estimated LLM cost, turns, tool calls, model — for the workflow's `Completion report`.
The role contracts do not pin a model. Choose one in the
[platform's per-role settings](platforms/pi/README.md#choosing-an-llm-per-role) and record
[the resolved model and reported cost per attempt](platforms/pi/README.md#metrics-where-the-completion-report-numbers-come-from).
The documented Pi entry point is [manual](platforms/pi/README.md#starting-a-workflow).

To add a platform, create `platforms/<name>/` with a README covering the `access` mapping
and the metrics source, add one adapter per agent, extend `setup.sh` and the validator — the
core is never touched. Steps: [`platforms/README.md`](platforms/README.md#how-to-add-a-new-platform).

## Repository layout

```
agents/                  core: 7 role contracts + contract format (README)
skills/                  skill format, assignment model and role profiles
quality-gates/           implementation and document checks, including independent QA report structure
workflows/               scenario model, four manual scenarios and Completion report with metrics
integrations/openspec/   README, config.yaml, schemas/agentcraft/ (schema + 5 templates)
platforms/
  README.md              platform implementation contract (7 responsibilities)
  pi/                    Pi README (install, access mapping, assembly, metrics) + 7 adapters
templates/AGENTS.md      neutral AGENTS.md installed into target repositories when absent
docs/                    maintainer documentation (not installed into targets)
setup.sh                 assembles agents and installs assets into a target (offline)
install.sh               one-command bootstrap: download, run setup.sh, clean up
tests/                   test entry point, asset validation, installer regressions
AGENTS.md                instructions for working on this repository
```

## Verify / develop

```bash
bash tests/run.sh      # validator + setup.sh/install.sh regression; exit 0 and "failed: 0" required
```

No external dependencies: Node.js (built-in modules only) and bash. Missing optional
entity types in isolated fixtures may be reported as `N/A`, never as failures.

- [`docs/tests.md`](docs/tests.md) — what the tests check and how they are organised.
- [`docs/maintainers-guide.md`](docs/maintainers-guide.md) — how to add an agent, a
  platform, a skill or a gate; how to update the OpenSpec schema.
- [`docs/architecture.md`](docs/architecture.md) — entities, boundaries and principles.
- [`docs/decisions/`](docs/decisions/) — architecture decision records.

## Status and roadmap

**Already shipped:**

- 7 role contracts with the mandatory `test-plan.md` artifact;
- Pi implementation: adapters, assembly, `access` mapping, metrics source, upgrade notes;
- Developer skills for core implementation, [Java/Spring Boot](docs/decisions/ADR-0014-developer-java-spring-profile.md)
  and [DDD](docs/decisions/ADR-0015-developer-ddd-practices.md);
- Product Owner skills and the [brief definition](docs/decisions/ADR-0017-product-owner-brief.md);
- Analyst skills and the [requirements definition](docs/decisions/ADR-0018-analyst-requirements.md);
- Architect skills and the [design profile](docs/decisions/ADR-0019-architect-design-profile.md);
- QA Planner skills and the [test-plan profile](docs/decisions/ADR-0020-qa-planner-test-plan.md);
- QA Tester skills and the [QA evidence profile](docs/decisions/ADR-0021-qa-tester-evidence.md);
- Code Reviewer skills and the [maintainability profile](docs/decisions/ADR-0022-code-reviewer-maintainability.md);
- ten machine gate definitions and [four manual scenarios](docs/decisions/ADR-0023-manual-workflow-library.md);
- OpenSpec integration with the `agentcraft` schema;
- `setup.sh`, `install.sh`, validator and regression tests.

**Next, in order of dependency:**

1. **Review the skills catalogue** — assess the seven profiles and remaining prior skills
   before migrating any others.
2. **Pilot the manual scenarios** — evaluate the existing workflows in a target project
   before deciding on additional scenarios or prompt templates.
3. Possibly a `market-analyst` role, a `LICENSE`, CI, a `--stack` option for `setup.sh`
   and clean-up of obsolete files on `--update`.

## Design principles

- **Explicit configuration.** An agent's capabilities — permissions, skills, checks — are
  readable from its definition, never discovered at run time or inherited by accident.
- **Platform independence.** The core carries no platform fields; the validator rejects
  them. Platforms adapt to the core, not the other way round.
- **Verifiability.** `tests/run.sh` checks asset consistency and installer behaviour;
  the models require evidence for gate verdicts and per-run metrics in workflow reports.
- **Minimalism.** Markdown and flat YAML frontmatter; deterministic concatenation instead of
  generators; no external dependencies; no scaffolding for features that do not exist yet.
- **Separation of concerns.** Who does the work (agent), what proves it acceptable (gate),
  in which order and under which human checkpoints (workflow), how it runs (platform), and
  where artifacts live (integration) are separate things that change independently.
