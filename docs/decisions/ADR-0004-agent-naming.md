# ADR-0004: Agent naming (`code-reviewer`, `developer`)

- Status: Accepted
- Date: 2026-12-27

## Context

Role names must be unambiguous and must not collide with platform-reserved names
or encode a stage order.

## Decision

Use `code-reviewer` (not `reviewer`) and `developer` (not `dev-implementer`).
`reviewer` would shadow the built-in `pi-subagents` agent, and the names must not
be tied to stage numbers.

## Consequences

- No collision with platform-reserved names.
- Names are stable and independent of any pipeline stage ordering.
