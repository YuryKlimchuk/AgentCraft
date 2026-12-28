# ADR-0013: Open the skills catalogue with a Developer pilot

- Status: Accepted

## Context

[ADR-0005](ADR-0005-skills-architecture-without-content.md) kept the foundation
release free of skill content. The next step is to try the existing skill model on
one role before expanding the catalogue.

## Decision

- Ship three stack-independent techniques: `implementation-slices`,
  `plan-driven-tests`, and `change-verification`. Assign them only to the
  existing `developer` role.
- Keep the role's permissions, approval boundaries, and output contract in
  the role definition. Skills describe techniques, not an execution sequence
  or additional permissions.
- Keep assignment explicit by name in platform adapters. Do not enable skill
  inheritance. Reject empty, duplicate, or unresolved adapter assignments.
- Do not migrate legacy skills or add stack-specific skills, gates, or scenarios
  as part of this pilot.

## Consequences

The catalogue is no longer model-only. The first three skills install as
managed assets using the existing installer. Other roles remain unassigned
until their skills are reviewed.
