# ADR-0028 — Task control in the main conversation

Accepted for the EstBot pilot, 2027-01-01. Extends [background execution](ADR-0027-background-execution.md).

## Decision

Use the public Pi Roam 1.12.0 composerPart slot below the main composer.
The entryRenderer and toolCard APIs render existing entries or calls.
They give this worker no documented way to append an interactive transcript
entry after a turn. A mounted card reads the current projection every 1.2 s.
Reopening the conversation reconstructs the pending action without a model
turn. The server worker progresses independently while running. The card
does not provide push notifications, offline execution or a chat transcript
of state changes.

The main agent can propose a task, inspect status and suggest a response.
A suggestion is untrusted text. It carries no authority even when it quotes
the user. The person with configure access confirms the typed action.
Both surfaces share the worker handlers and project journal. Check the
owning session and person, project revision, task and current question.
Bind document decisions to the step, exact artifact revision and digest.
Re-read after errors. Concurrent responses can consume a question only once.
Retain delegation limits and personal decisions from ADR-0027. Publication
and merge remain outside this interface. On-demand role registration is
the pilot implementation. Q-47 remains open.

## Evidence and recovery

Keep conversational text in an optional message field separate from the
artifact string. Validate raw Markdown unchanged when there is no envelope.
Keep retry feedback and historical failures separate from current blockers.
Recompute mandatory evidence identity before enabling and accepting approval.
An older approval without this binding cannot be carried across an upgrade.
Finish pending work before changing versions. Keep server state, worker data,
the private execution directory and matching package together for rollback.

Run test/team.execution.test.ts for BUG-01, test/team.integration.ts for
restart, suggestions and handoff, and test/team.ui.ts for the disconnected
browser, narrow layouts and competing clients. Scripted responses check
transport and policy. Natural language accuracy requires a separate pilot.
