# Portable core architecture

See [AgentCraft 2.0](agentcraft-2.0.md) for the Roam add-on, its runtime boundary
and the Team Management review. This document covers the shared definitions.

The AgentCraft core is a collection of **portable definitions of an AI agent team**. It defines how
the roles of the team behave; it does not run them. This document names the entities, the
relations between them, the boundaries that keep them independent, the principles behind
those boundaries, and the way a definition travels from this repository into a target
repository. The individual decisions are recorded in [`decisions/`](decisions/).

In one line: **AgentCraft defines the team; your platform runs it; your methodology tools
keep the artifacts.**

## Entities

| Entity | What it is | Where | Current state |
|---|---|---|---|
| **Agent** | the platform-independent contract of one role: identity, responsibility, allowed and forbidden actions, inputs, outputs, assigned skills, quality gates, handoff conditions, failure handling | [`agents/<id>.md`](../agents/README.md) | 7 contracts, complete |
| **Skill** | a reusable instruction package an agent loads on demand (technique, checklist, stack know-how); follows the Agent Skills specification (`SKILL.md`) | [`skills/<group>/<name>/`](../skills/README.md) | skills assigned to all seven roles |
| **Quality Gate** | a named machine check with explicit criteria, revision-bound evidence and one of four statuses; attached to a workflow step | [`quality-gates/QG-<NAME>.md`](../quality-gates/README.md) | five implementation gates and structure gates for the brief, requirements, design, test plan and QA report |
| **Workflow** | a written scenario: ordered steps, each with an executing agent, inputs, outputs, gates, a handoff condition and a failure route; human decision points; a mandatory `Completion report` | [`workflows/<id>.md`](../workflows/README.md) | four manually followed scenarios |
| **Integration** | an optional hook into a tool that keeps a project's change artifacts, implemented with that tool's own mechanisms | [`integrations/<tool>/`](../integrations/openspec/README.md) | OpenSpec: config + custom `agentcraft` schema |
| **Platform** | the thin adapter and installer that make the core usable on a specific agent platform; bound by the platform contract | [`platforms/<name>/`](../platforms/README.md) | Pi, complete |

The first four form the **core** (`agents/`, `skills/`, `quality-gates/`, `workflows/`).
Optional integrations live separately in `integrations/`. Neither layer depends on any
agent platform; adapter fields and platform mechanics belong in the platform layer.

## Relations

```
                 ┌──────────────┐  assigned by name,   ┌───────────┐
                 │    Agent     │◄─────────────────────│   Skill   │
                 │ (contract)   │  in the platform     └───────────┘
                 └──────┬───────┘  adapter only
                        │ executes
                        ▼
  ┌──────────────┐   ┌──────────────┐   closed by    ┌──────────────┐
  │   Workflow   │──►│    Step      │───────────────►│ Quality Gate │
  │ (scenario)   │   │              │  (mandatory    └──────────────┘
  └──────┬───────┘   └──────────────┘   gates block)
         │ names, optionally
         ▼
  ┌──────────────┐
  │ Integration  │  keeps the artifacts (e.g. OpenSpec change directory)
  └──────────────┘

  ┌──────────────┐  reads the core, maps `access`, assembles, installs,
  │   Platform   │  reports metrics per run
  └──────────────┘
```

- **Agent → Skill.** A skill is attached to an agent **by name only**, in the platform
  adapter, with inheritance disabled; the agent receives exactly the listed skills. The core
  contract's `Assigned Skills` section records the intent in prose.
- **Workflow → Step → Agent.** Each step is executed by exactly one agent. The workflow
  owns the order and the handoffs; the contract never describes who comes before or after.
- **Step → Quality Gate.** A gate is attached to a **step**, not to an agent. A step is
  eligible for completion only when every mandatory gate is satisfied (`PASSED` or a
  permitted, justified `NOT_APPLICABLE`) or explicitly waived by an authorised human.
  A waiver leaves the status `FAILED`. The contract's `Quality Gates` section describes
  available machine checks. Tools or existing project CI verify the candidate; neither
  the role nor an independent reviewer decides the machine verdict. Review, QA and human
  decisions remain separate from gate output.
- **Workflow → Integration.** A scenario may name an integration in its `integrations`
  field and refer to its artifacts. Agents never name one; they must work with or without it.
- **Platform → everything.** A platform implementation reads the core, maps the abstract
  `access` level to its own permissions, assembles each agent from the contract and the
  adapter, installs skills, gates and workflows as files, and returns execution metrics for
  every run. It changes nothing in the core.

## Boundaries

Three separations are deliberate and enforced:

| Separation | Why | Enforced by |
|---|---|---|
| **Core vs. platform.** Contracts carry no platform fields; adapters carry nothing but platform fields. | one source of truth per role; a second platform needs no change to the core | validator: platform-specific tokens and frontmatter keys must not appear in the core or integrations; Pi adapter checks (`name` = `id`, `description` = `summary`, `tools`/`acceptanceRole` from `access`) |
| **Agent vs. gate vs. workflow.** Who does the work, what proves it acceptable, and in which order with which human checkpoints are three different documents. | gates and scenarios can be added or changed without touching a contract | the models: a step references a machine gate and records the result separately from substantive review |
| **Core vs. integration.** Contracts never name an artifact-keeping tool; integrations use the tool's own config and schema mechanisms. | the team works in repositories with or without such a tool; other tools can be integrated later | integration files live only under `integrations/`; `setup.sh` installs them only if absent |

## Principles

- **Declarative core.** The core ships text that an agent platform loads.
  There is no process of its own, no state, no scheduler, no background activity.
- **Contracts over prompts.** A role is a set of hard boundaries and verifiable outputs,
  written for the agent in the second person, with every rule checkable. Boundaries between
  roles are explicit.
- **Portable core, pluggable platforms.** Permissions are declared abstractly
  (`access`: `read-only` / `write-docs` / `write-code`); each platform maps them. Where a
  platform cannot enforce a level exactly, the remainder is a contractual prohibition in
  `Forbidden Actions`, and the platform README documents the gap.
- **Explicit configuration.** An agent's capabilities are readable from its definition —
  skills by name, inheritance off, tools derived from `access` — never discovered while
  the agent runs and never inherited by accident.
- **Evidence over assertion.** A gate verdict is one of `PASSED`, `FAILED`, `BLOCKED`,
  `NOT_APPLICABLE`; absence of a check is not success; a verdict without evidence is
  `FAILED`; only a human can waive, and the waiver is recorded while the status stays
  `FAILED`. The test plan is written and approved before implementation.
- **Accountability in time and money.** Every platform implementation must report, per
  agent run, duration, tokens, monetary cost, turns, tool calls and model; every scenario
  ends with a `Completion report` that tabulates them.
- **Minimalism.** Markdown plus flat YAML frontmatter; deterministic concatenation instead
  of generators; no external dependencies in scripts or tests; no scaffolding for entities
  that do not exist yet.
- **Verifiability of the repository itself.** `bash tests/run.sh` checks the definitions
  and installer. Deferred entity checks report `N/A`, not a pass.

## From definition to installed agent

The only transformation AgentCraft performs is **assembly**, done by `setup.sh`:

```
agents/<id>.md                              platforms/pi/agents/<id>.md
┌──────────────────────────┐                ┌──────────────────────────┐
│ ---                      │                │ ---                      │
│ id / title / summary /   │  dropped       │ name / description /     │
│ access                   │ ─────┐         │ tools / acceptanceRole / │
│ ---                      │      │         │ thinking / systemPrompt- │
│ ## Identity …            │      │         │ Mode / inherit* …        │
│ (ten sections)           │      │         │ ---                      │
└────────────┬─────────────┘      │         └────────────┬─────────────┘
             │ body, verbatim     x                      │ as is
             └──────────────┐           ┌────────────────┘
                            ▼           ▼
                  <target>/.pi/agents/<id>.md  =  adapter + "\n" + body
```

1. For each `agents/<id>.md` the matching `platforms/pi/agents/<id>.md` must exist; a missing
   adapter is an error.
2. The installed file is the adapter's frontmatter block, one newline, and the contract body
   with the core frontmatter removed. No templating; the body reaches the agent unchanged.
   `systemPromptMode: replace` in the adapter makes the body the agent's system prompt.
3. Alongside the agents, `setup.sh` installs reference copies of the contracts, the model
   READMEs, gate definitions and platform READMEs into `docs/agentcraft/`, the OpenSpec config and schema
   into `openspec/` (only
   if absent), a neutral `AGENTS.md` (only if absent), and skill
   directories into `.pi/skills/`.
4. A sha256 manifest (`.pi/agentcraft-manifest`) records every managed file, including
   assembled agents; `--update` replaces a file only if its hash still equals the recorded
   one. Identical content alone does not establish ownership. `setup.sh` refuses symlinks
   on install paths and does not delete user files or install into its own source directory.
   Writes are atomic per file, not a transaction for the whole tree. If a run is
   interrupted between publishing a managed asset and recording its new hash, a retry
   preserves the asset without adopting it based solely on a content match. The installer
   assumes no concurrent changes to the target tree; run one install or update at a time.
5. `install.sh` wraps this for a one-command install: it downloads a revision (or uses
   `AGENTCRAFT_SOURCE`), runs `setup.sh`, and removes its temporary directory. It is the only
   script that touches the network.

The exact mapping tables, field rules and the source of run metrics on Pi are in
[`platforms/pi/README.md`](../platforms/pi/README.md).

## Boundaries of the portable core and installer

| Not provided | Meaning | Where the boundary is stated |
|---|---|---|
| **Agent runtime** | The core delegates execution and provider access to the platform | README *Scope of the portable installation*; platform contract |
| **Orchestration** | no chaining, routing or scheduling of agents; a workflow is read by a human or a platform session that invokes agents one at a time | `workflows/README.md` *What a workflow is not*; platform contract *must not* list |
| **State** | no state files, status banners or progress trackers; progress is visible from artifacts and gate verdicts | `workflows/README.md`; validator rejects the v1 state-file identifier |
| **Telemetry** | agents do not collect metrics; the platform reports them per run and the caller copies them into the `Completion report` | `workflows/README.md`; `platforms/pi/README.md` *Metrics* |
| **Task, issue, pull-request and repository management** | AgentCraft does not create or manage branches, PRs, issues or repositories; the installer only copies files | `install.sh` performs no git operations in the target |
| **A replacement for Pi or OpenSpec** | AgentCraft plugs into them through their own mechanisms (`.pi/agents/*.md`, `openspec/config.yaml`, custom schemas) and duplicates neither | `integrations/openspec/README.md`; `platforms/pi/README.md` |

These boundaries apply to the portable layer. The Roam add-on follows
[ADR-0025](decisions/ADR-0025-team-management.md). Earlier versions of this
repository shipped a fixed multi-stage process with a state file, stage-numbered gates and
telemetry instructions; v2 removed them, and the validator rejects their identifiers so they
cannot return by accident.

## Why the core depends on neither Pi nor OpenSpec

- **Pi** is the first platform, not the definition of a platform. If the contracts carried
  Pi fields, every other platform would inherit Pi's assumptions, and a change in Pi's
  frontmatter format would ripple into every contract. Keeping Pi in `platforms/pi/` means a
  Pi change touches adapters and the Pi README only, and the validator proves the adapters
  still match the contracts.
- **OpenSpec** is one way to keep change artifacts. A contract that said "write the proposal
  in `openspec/changes/…`" would be useless in a repository without OpenSpec. The contracts
  therefore describe artifacts by content (requirements, design, `test-plan.md`, findings),
  and the integration maps them to OpenSpec's artifact chain through a custom schema.
  Another tool would get its own `integrations/<tool>/` with no change to the core.

The validator checks for platform tokens in the core and integrations, and checks that
Pi adapters agree with their contracts. Independence from methodology tools also requires
review of contract wording.

## Extensibility

| To add… | Create | Touch the core? |
|---|---|---|
| a **platform** | `platforms/<name>/README.md` (install, `access` mapping, metrics source, limitations) + one adapter per agent + the platform's part of `setup.sh` + validator and setup tests | **no** |
| an **integration** | `integrations/<tool>/` with the tool's native config/schema files and a README; `setup.sh` copies them only if absent | **no** |
| an **agent** | `agents/<id>.md` + one adapter per supported platform + table entries | yes — this *is* a core change, and it never requires changing another contract except `Inputs` of roles that consume the new outputs |
| a **skill** | `skills/<group>/<name>/SKILL.md`; assign by name in adapters | yes — a skill is a core asset; no role rewrite is needed |
| a **quality gate** | `quality-gates/QG-<NAME>.md`; reference it from workflow steps | yes — a gate is a core asset; name it in applicable `Quality Gates` sections |
| a **workflow** | `workflows/<id>.md` following the scenario contract | yes — a scenario is a core asset; contracts need no change |

Step-by-step procedures are in [`maintainers-guide.md`](maintainers-guide.md); the tests
that guard each addition are described in [`tests.md`](tests.md).

## Component documentation

- [`agents/README.md`](../agents/README.md) — the Agent Contract format and the team table
- [`skills/README.md`](../skills/README.md) — the skills model
- [`quality-gates/README.md`](../quality-gates/README.md) — the gate model and machine check definitions
- [`workflows/README.md`](../workflows/README.md) — the workflow model and `Completion report`
- [`integrations/openspec/README.md`](../integrations/openspec/README.md) — the OpenSpec integration
- [`platforms/README.md`](../platforms/README.md) — the platform contract
- [`platforms/pi/README.md`](../platforms/pi/README.md) — the Pi implementation
- [`decisions/`](decisions/) — architecture decision records

[ADR-0026](decisions/ADR-0026-project-execution.md) extends session management to project execution in Team.

See [ADR-0027](decisions/ADR-0027-background-execution.md) for Team 1.1.2 worker recovery and delegation limits.

See [ADR-0028](decisions/ADR-0028-chat-task-control.md) for Team 1.1.3 composer controls and revision-bound decisions.

See [ADR-0029](decisions/ADR-0029-team-workflows.md) for the planned Team 1.2.0 workflows and pilot boundaries.
