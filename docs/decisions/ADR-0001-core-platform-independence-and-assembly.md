# ADR-0001: Core platform independence and agent assembly

- Status: Accepted
- Date: 2026-12-27

## Context

AgentCraft is a platform-independent repository of AI agent definitions. Agent
contracts must have a single source of truth and must not carry fields specific to
any one agent platform. In the previous version, a role and its Pi frontmatter
lived in one file, coupling the contract to Pi.

## Decision

The core stays platform-independent and platform adaptation is part of the
architecture:

- `agents/<id>.md` is a pure contract with no Pi fields.
- The Pi adapter is `platforms/pi/agents/<id>.md`, containing only the Pi
  frontmatter.
- `setup.sh` assembles the installed agent as Pi frontmatter + the core body (a
  deterministic concatenation, not a generator).
- Pi is the first platform implementation. Adapting the core to another platform
  means adding a new `platforms/<name>/` (its own frontmatter layer plus an
  `access` mapping) without changing the core or the contracts.

## Consequences

- One source of truth and no platform fields in the core.
- Assembly is simple, deterministic concatenation.
- A second platform requires no edits to the core or contracts.
- Trade-off: each new platform needs its own adapter layer to maintain.
