# ADR-0027 — Session worker execution and scoped decisions

Accepted for Team 1.1.2. Extends [ADR-0026](ADR-0026-project-execution.md).

## Review

In 1.1.0 browser polling owned progress. Losing that client could strand a
settled submission. Matching a single literal question also made delegation
sensitive to wording. A browser timer cannot recover server work, and a
second independent scheduler would compete with the session worker.

## Decision

Use the public Pi Roam 1.12.0 v1 and v1/worker exports. StoreSelf.on owns a
cancellable routine. WorkerBusy holds active work. A durable session document
identifies the task, project and person from the authenticated start.
On activation and management changes the worker reads that assignment,
rechecks configure access through the host and requires the owning session,
person, project and journal revision. UI refresh only inspects state.
Commands share the worker serialization queue. Journal revision conflicts
reject stale progress. No browser heartbeat or private scheduler is required.

Persist request keys before sending. Reuse native submissions by key and
main consultations by question ID. Persist the candidate before verification
and checkpoint VERIFYING before invoking the runner. Interrupted registration,
commit or verification blocks for reconciliation. This trades availability
for safety when the effect is uncertain. No exactly-once guarantee extends
to arbitrary tools or external services.

Freeze the selected steps, decision count and rule at start. The main agent
can explain a choice among supplied options. Decision turns cannot call
tools. Gate approvals, personal questions and workflow control remain
outside delegation. Textual rules guide the model. Only structural limits
are enforced by code. Review the recorded author and grounds.

## Operations and limits

Roam controls worker startup. A failed worker may require Retry or Apply
as described in the SDK README under Session workers. Reopening an older
task without an assignment does not grant background access. Finish active
work before upgrading. Keep matching RPC v5 facets together. The journal
remains local to one server. This change adds no GitHub publishing rights.

## Local effects in 1.1.2

An operator installs a private, project-specific verifier policy outside
the repository. The worker checks the effective folder, policy digest,
local origin, branch and base. It records a commit ID, allowed paths,
parent and expected tree before staging. Recovery requires the exact Git
subject, parent and tree and a clean, matching worktree. An unconfirmed
verifier invocation blocks rather than repeating an external operation.

The journal reads earlier plain JSON generations. New saves publish gzip
snapshots with shared immutable audit segments. Upgrade with all earlier
workers stopped. Retain the complete offline backup for rollback.

Question origin determines whether typed gate controls are legal. Review
and QA require one unambiguous verdict and pinned machine evidence.
Changing a prerequisite supersedes its approvals and downstream decisions.
The batch adapter requires explicit plans and publication grants. The
operator UI has no safe native worktree/session handoff across concurrent
blocked tasks in this implementation. Keep that bridge disabled until a
separate end-to-end test covers ownership, approvals and resumption.
