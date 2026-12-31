# OpenSpec integration

AgentCraft optionally integrates with [OpenSpec](https://github.com/Fission-AI/OpenSpec),
the change-management tool, using OpenSpec's own mechanisms: a config file and a custom
schema. AgentCraft does **not** duplicate OpenSpec — it only ships a fork of OpenSpec's
`spec-driven` schema that adds a mandatory `test-plan` artifact.

## When to apply OpenSpec

Use the OpenSpec integration in a repository that already uses (or wants to use) OpenSpec to
keep its change artifacts — proposals, specs, design, test plans and tasks. The integration is **optional**:
AgentCraft's role contracts, skills, quality gates and workflows work with or without it.

Even without OpenSpec, the `test-plan.md` format is still defined by the
[`qa-planner`](../../agents/qa-planner.md) contract: scope & goals, test levels, test scenarios,
acceptance mapping, environment & data, risks & assumptions, entry/exit criteria. The custom
schema below simply makes that artifact a first-class OpenSpec artifact.

## First use in a target repository

AgentCraft's `setup.sh` installs the config and schema only. It does not install the
`openspec` CLI, run OpenSpec initialization, or create change directories. The role
contracts still work without OpenSpec.

Install the [OpenSpec CLI](https://openspec.dev/docs/installation) separately. For example,
`npm install -g @fission-ai/openspec@2.4.2` installs the version tested here (Node.js
22.20.0 or later). After running AgentCraft setup, run these from the target repository root:

```bash
openspec init --tools none
openspec schema validate agentcraft
openspec list
```

`init --tools none` creates `openspec/specs/` and `openspec/changes/` without installing
AI-tool commands or skills. It preserves the existing `openspec/config.yaml`; check that
it selects `schema: agentcraft` if the project already had a config. An empty change list
is expected until you start a change.

For a real change, replace `my-change` with the change ID:

```bash
openspec new change my-change --schema agentcraft
openspec status --change my-change
# After adding the proposal and spec deltas:
openspec validate my-change --type change --strict
```

`new change` creates `openspec/changes/my-change/`; it does not write the planning
artifacts. Use `status` to check artifact dependencies and `validate` to check OpenSpec
content. A passing `validate` does not mean all artifacts exist or that the sponsor has
approved them. If Git ignores the entire `openspec/` tree, changes remain local until the
project adjusts its ignore rules.

## What this integration installs

`setup.sh` copies these files into the target repository, never overwriting existing files:

| Source | Target | Overwrite policy |
|---|---|---|
| `integrations/openspec/config.yaml` | `openspec/config.yaml` | only if absent |
| `integrations/openspec/schemas/agentcraft/schema.yaml` | `openspec/schemas/agentcraft/schema.yaml` | only if absent |
| `integrations/openspec/schemas/agentcraft/templates/*.md` | `openspec/schemas/agentcraft/templates/*.md` | only if absent |

## The custom `agentcraft` schema

The schema in `schemas/agentcraft/schema.yaml` is a fork of OpenSpec's `spec-driven` schema
with one added artifact, `test-plan`, and templates that describe the team handoffs.

Artifacts, in order of the dependency chain `proposal → {specs, design} → test-plan → tasks`:

| Artifact | Generates | Requires |
|---|---|---|
| `proposal` | `proposal.md` | — |
| `specs` | `specs/**/*.md` | `proposal` |
| `design` | `design.md` | `proposal` |
| `test-plan` | `test-plan.md` | `specs`, `design` |
| `tasks` | `tasks.md` | `specs`, `design`, `test-plan` |

Both `specs` and `design` require `proposal`; `test-plan` requires both `specs` and `design`.
The `apply` block requires `tasks` and tracks `tasks.md`. In the schema's artifact graph,
`tasks` depends on the presence of `test-plan.md`. This is a dependency between artifacts,
not proof of sponsor approval or a restriction on files created outside that graph.
Before implementation, obtain explicit sponsor approval of the plan under the
[`qa-planner`](../../agents/qa-planner.md) contract. The config rule reminds participants
of that requirement; OpenSpec does not verify the decision.

Templates adapt the upstream `spec-driven` artifacts to the team contracts, including
an explicit design breakdown and a separate `test-plan` template.

## Artifact ownership and handoff

The Analyst defines the expected behaviour. The Architect turns the approved inputs into
an OpenSpec change package, but does not own its test plan. The sponsor approves the
requirements, design and plan; the artifact graph above records file dependencies only.

| OpenSpec artifact | Author | What it contains |
|---|---|---|
| `proposal.md` | Architect | The agreed problem, scope and impact of the change, without inventing goals. |
| `specs/**/*.md` | Architect | A faithful representation of the approved Analyst requirements and observable acceptance cases. Preserve requirement and criterion IDs without inventing or changing behaviour. |
| `design.md` | Architect | The selected design, concrete contracts, dependencies, failure handling and the draft implementation breakdown. Include the breakdown before QA plans tests. |
| `test-plan.md` | QA Planner | Test scenarios, execution mode and coverage for the approved requirements and design. It does not depend on `tasks.md`. |
| `tasks.md` | Architect | The final implementation checklist, derived from the agreed design breakdown and the scenarios marked automated in the approved test plan. |

The Architect prepares `proposal`, `specs` and `design` before QA planning. After the
sponsor approves the plan, the Architect may **read it** to reference the agreed automated
scenarios in `tasks.md`. Do not edit the plan or use the checklist to introduce new design
choices. If QA finds a design gap, the Architect proposes a new design version and the
sponsor approves it; the QA Planner updates the affected plan for approval. Developer starts
from the approved design and test plan and the final checklist.

The structural [design gate](../../quality-gates/QG-DESIGN-STRUCTURE.md) checks the design
against the exact approved requirements, not against `test-plan.md` or `tasks.md`. In an
OpenSpec project, retain the approved requirements as the reference if the rendered specs
use a different layout. Use a project-native machine check in place of the reference command
only if it proves the same sections and links; a generic artifact validation is not enough.

The [test-plan gate](../../quality-gates/QG-TEST-PLAN-STRUCTURE.md) checks scenario records
and their links to the approved Analyst criteria, declared risks and any applicable
pre-release criteria from an approved product brief. The gate does not run tests, approve
the plan, or require `tasks.md`. Supply the approved requirements and, when applicable,
the approved product brief; native spec files can only substitute with equivalent machine
evidence on the same agreed inputs. Product Owner does not author or consume the test plan.

The QA Tester reports scenario outcomes and evidence separately from the OpenSpec package.
The [QA report check](../../quality-gates/QG-TEST-REPORT-STRUCTURE.md) can check a copy of
that report against the approved plan after execution. It does not add a schema artifact,
modify the plan, or turn a failing scenario into a passing one.

## How to update

This schema is a fork of OpenSpec's `spec-driven` schema. When OpenSpec releases a new
version, reconcile `schemas/agentcraft/schema.yaml` and its templates with the upstream
`spec-driven` files, preserve the role handoff guidance, and keep `test-plan` as the
additional artifact. Re-run `setup.sh` in a fresh target and check the result; existing target files
are never overwritten, so a changed schema must be applied manually to already-installed
repositories.

## Status

Manually verified with OpenSpec CLI 2.4.2 in a fresh target: initialization preserved the
installed config, schema validation passed, and a sample change passed strict validation.
`status` showed `tasks` blocked until `test-plan.md` was added. The automated AgentCraft
suite does not require the OpenSpec CLI.
