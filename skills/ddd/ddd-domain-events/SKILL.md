---
name: ddd-domain-events
description: Distinguishes business facts from commands, audit records, and notifications and preserves their consistency with state changes. Use when a domain transition is recorded or published.
---

# DDD domain events

1. Determine who owns the fact, what completed change it represents, and who needs it.
   Use past-tense domain language for facts. A command requests work; a fact reports what
   happened. A log message is neither a contract nor evidence of committed state.
2. Separate durable business history from delivery to a consumer. An append-only history
   can be useful with no event bus. When history is part of the same business outcome,
   persist the state change and history atomically using the project's existing boundary.
   Include stable identifiers, the relevant outcome, and occurrence time. Do not emit a
   transition when the state did not change. An audit entry may instead record an action
   or intent; its repeat and failure semantics are a separate contract.
3. If another component reacts, make ownership and delivery semantics explicit. For
   best-effort work after commit, use the project's supported mechanism. If reliable
   delivery or replay is required, use the approved durable mechanism; an in-process
   after-commit listener alone does not provide either. Preserve the committed outcome
   if a best-effort consumer fails. Do not quietly add an event bus or event sourcing.
4. Check the meaningful failure cases: rejected or rolled-back changes must not appear
   as committed facts; no-op updates must not add transition history; if delivery can
   repeat, test consumer idempotence as the contract requires.

**English Tutor examples:** Word status changes are stored in append-only history when a
review changes the status; they are not a message stream or the aggregate's source of
truth. Teacher registration publishes a separate event for best-effort demo provisioning
after commit. Support's administrative audit is a synchronous durable record, not another
notification. Repeat behaviour of the audit is not inferred from an idempotent close.
