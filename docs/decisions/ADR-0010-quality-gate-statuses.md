# ADR-0010: Quality Gate statuses and semantics

- Status: Accepted; machine-only verification is specified in [ADR-0016](ADR-0016-machine-quality-gates.md)
- Date: 2026-12-27

## Context

Quality Gates need blocking semantics so a gate cannot be silently passed without
evidence or skipped.

## Decision

Statuses are `PASSED`, `FAILED`, `BLOCKED`, and `NOT_APPLICABLE`:

- A mandatory gate is satisfied by `PASSED` or by `NOT_APPLICABLE` when the gate permits
  it, its conditions are met, and the reason is recorded.
- The absence of a check is not `PASSED`. A mandatory gate cannot be omitted or declared
  passed without evidence.
- Only an authorised human can permit progression despite a failed mandatory gate,
  recording `WAIVED-BY-HUMAN: <who> — <why>` (the gate itself stays `FAILED`).

## Consequences

- Gates are blocking and evidence-backed.
- `NOT_APPLICABLE` is deliberately restricted.
- Human overrides are explicit and recorded.
