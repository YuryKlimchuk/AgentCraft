# ADR-0002: Abstract `access` field

- Status: Accepted
- Date: 2026-12-27

## Context

An agent contract must express the agent's authority without naming the tools of a
specific platform, so the core remains portable.

## Decision

Authority is an abstract `access` field with three values: `read-only`,
`write-docs`, and `write-code`. Each platform maps `access` to its own tool set.
For Pi, the mapping is `read-only` → `read, grep, find, ls, bash`; `write-docs` →
adds `write`; `write-code` → adds `edit, write`.

## Consequences

- Core contracts never name platform tools.
- The `access` → tools mapping lives in the platform layer.
- Trade-off: where a platform cannot fully enforce authority (e.g. `bash` can
  write), the restriction is contractual via the agent's `Forbidden Actions`.
