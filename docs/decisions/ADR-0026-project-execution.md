# ADR-0026 — Project execution in AgentCraft Team

Accepted scope, 2026-12-31. Extends [ADR-0025](ADR-0025-team-management.md).
Implementation evidence is tracked separately in the [verification report](../phase-2-verification.md).

## Decision

| Owner ID | Requirement |
|---|---|
| D-37 | One persistent execution owner per trusted project across sessions and devices. |
| D-38 | The main Roam agent plans, delegates and interprets results. Team validates transitions and permissions. |
| D-39 | Freeze SUPERVISED (default) or AUTONOMOUS before starting a task or batch. |
| D-40 | Only authenticated, versioned decisions within the grant may advance work. Messages and timeouts convey no authority. |
| D-41 | Register new conversations for each task. |
| D-42 | Retain them through retries and recovery within a task. Replace on identity loss, role change or narrower grants. |
| D-43 | Share one task folder and serialize conflicting writes. |
| D-44 | Reserve Git and GitHub operations for the orchestrator under explicit repository and action grants. Merge needs a separate grant. |
| D-45 | Prepare a restricted input per step and role. |
| D-46 | Persist questions and decisions with author, grounds, outcome and input revision. |
| Q-47 | Open. Compare provisioning the scenario set at start with adding roles on demand. |

## Consequences

Keep [the four scenarios](ADR-0023-manual-workflow-library.md) portable.
Only the add-on may execute them. Preserve manual sessions. Never adopt a team by
display name. Record intent before effects and reconcile unknown results before retry.
Block unsupported operations. Publication, acceptance and issue closure are distinct.
The scope excludes a service, separate database, dashboards and notifications.
