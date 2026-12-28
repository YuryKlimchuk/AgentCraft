# OpenSpec integration

AgentCraft optionally integrates with [OpenSpec](https://github.com/Fission-AI/OpenSpec),
the change-management tool, using OpenSpec's own mechanisms: a config file and a custom
schema. AgentCraft does **not** duplicate OpenSpec — it only ships a fork of OpenSpec's
`spec-driven` schema that adds a mandatory `test-plan` artifact.

## When to apply OpenSpec

Use the OpenSpec integration in a repository that already uses (or wants to use) OpenSpec to
keep its change artifacts — proposals, specs, design, tasks. The integration is **optional**:
AgentCraft's role contracts, skills, quality gates and workflows work with or without it.

Even without OpenSpec, the `test-plan.md` format is still defined by the
[`qa-planner`](../../agents/qa-planner.md) contract: scope & goals, test levels, scenarios,
acceptance mapping, environment & data, risks & assumptions, entry/exit criteria. The custom
schema below simply makes that artifact a first-class OpenSpec artifact.

## Prerequisites

- The `openspec` CLI is installed.
- The target's `openspec/config.yaml` selects `schema: agentcraft`. The installer creates
  `openspec/` if needed but does not change an existing config.

Without these prerequisites, the integration is unused; the role contracts still work.

## What this integration installs

`setup.sh` copies these files into the target repository, never overwriting existing files:

| Source | Target | Overwrite policy |
|---|---|---|
| `integrations/openspec/config.yaml` | `openspec/config.yaml` | only if absent |
| `integrations/openspec/schemas/agentcraft/schema.yaml` | `openspec/schemas/agentcraft/schema.yaml` | only if absent |
| `integrations/openspec/schemas/agentcraft/templates/*.md` | `openspec/schemas/agentcraft/templates/*.md` | only if absent |

## The custom `agentcraft` schema

The schema in `schemas/agentcraft/schema.yaml` is a fork of OpenSpec's `spec-driven` schema
with one addition: a `test-plan` artifact that sits between `design` and `tasks`.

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

Templates follow the upstream `spec-driven` structure (`proposal`, `spec`, `design`, `tasks`)
plus the `test-plan` template matching the `qa-planner` contract.

## How to update

This schema is a fork of OpenSpec's `spec-driven` schema. When OpenSpec releases a new
version, reconcile `schemas/agentcraft/schema.yaml` and its templates with the upstream
`spec-driven` files, and keep the `test-plan` artifact in place (it is the only AgentCraft
addition). Re-run `setup.sh` in a fresh target and check the result; existing target files
are never overwritten, so a changed schema must be applied manually to already-installed
repositories.

## Status

**Implemented, not runtime-verified.** The config format and schema were written against the
upstream OpenSpec documentation, but the `openspec` CLI is not available in this environment,
so the schema has not been run through `openspec` itself.
