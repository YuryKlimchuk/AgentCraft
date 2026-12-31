# ADR-0025 — AgentCraft 2.0 and session team management

2026-12-31 · Conditional GO for the product direction. Implementation approved following review
of the [Phase 1 plan](../agentcraft-2.0.md).

## Context and scope

The [worker experiments](../../plugins/pi-roam/POC.md) on Pi Roam 1.12.0 proved
that a session worker can register a conversation before any provider request.
They also demonstrated native skill exposure, settings reconciliation and
independent communication channels. The two-role PoC remains a regression fixture.

This decision extends [ADR-0024](ADR-0024-roam-worker.md) beyond experiments.
The definitions-only positioning of [ADR-0012](ADR-0012-positioning-portable-definitions.md)
continues to govern the portable assets and installer. The product also includes
a Roam add-on. Runtime coordination, SDK dependencies, schemas, packaging and
session state are permitted within the add-on. Roam owns model execution,
transcripts, session persistence, tools and UI. Portable definitions remain
independent. Existing manual scenarios and gate definitions retain their meaning.

## Owner decisions

| ID | Decision |
|---|---|
| 18 | AgentCraft creates agents programmatically. Registration and task execution are distinct operations. |
| 19 | Bind the trusted session and conversation IDs to a versioned profile before the first request. Restore the binding after restart. Names are display metadata. |
| 20 | Resolve provider, model and thinking from AgentCraft defaults and overrides. Apply them through native settings and verify effective values after reconciliation. |
| 21 | Use the AgentCraft catalog. Disable Home and Project skill discovery in managed sessions only. Report unsupported session controls. |
| 22 | Specify an explicit tool allowlist per role. Account for direct calls, Code Mode and automatically granted capabilities. |
| 23 | Route communication through AgentCraft by default. Make direct messaging configurable and test enforcement separately. |
| 24 | Share the task's project folder. Strict filesystem isolation is outside MVP scope. |
| 25 | Use versioned JSON Schema for structured configuration and Markdown for contracts, instructions and skills. |
| 26 | Preserve the reviewed Worker PoC in its own local commit. Completed in 1b4b9a19d5eea47c0933eb9e6046b69c857f6af1. |
| 27 | Keep the extracted prototype intact. |
| 28 | Maintain docs/agentcraft-2.0.md as the product architecture and review entry point. |

Decisions 10–17 remain open. No license, model substitution, cost policy, GitHub
scope, research retention, YAML support, PostgreSQL usage or broader Web UI
roadmap is approved here.

## Consequences

The name-based demonstration in ADR-0024 cannot grant Phase 1 authority. A
managed session needs a trusted creation path, durable identity and explicit
failure behaviour. The first release gate covers Team Management only.
Workflow execution and external integrations require later decisions. Keep
the active Roam instance unchanged during development and verification.

## Phase 1 approval — decisions 29–36

The owner approved implementation after review. These decisions supersede the
pending approval and mediated-mode wording in the original plan.

| ID | Accepted rule |
|---|---|
| 29 | One active team per Roam session. |
| 30 | One active instance per role by default. Keep team, instance, role, session and conversation identifiers distinct. Repeat creation is idempotent. |
| 31 | Use a background owner task. Reconcile interrupted registration and retire incomplete operations. |
| 32 | Default to orchestrated instructions with an explicit warning. Direct permits messaging. Strict requires a verified technical prohibition or refuses startup. |
| 33 | Resolve session defaults, add-on defaults, role configuration and instance override in order. Verify effective settings. No implicit model substitution. |
| 34 | Mandatory skills belong to the role. Authorized overrides must stay inside the assigned catalog. Start with observable-requirements and change-verification for analyst and developer respectively. |
| 35 | Provide AgentCraft: Manage team in the native session interface. |
| 36 | Replace conversations on role change or access revocation. Detect profile revision changes and never transfer history automatically. |

Unrestricted shell access is opt-in. The initial implementation targets the
seven supplied roles while keeping the lifecycle independent of their names.
