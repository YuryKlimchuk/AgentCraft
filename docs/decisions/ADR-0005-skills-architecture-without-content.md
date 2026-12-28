# ADR-0005: Skills architecture without content in iteration 1

- Status: Accepted
- Date: 2026-12-27

## Context

The existing sixteen skills from the previous version need a dedicated review, and
laying down skill content now would block the foundation work.

## Decision

Iteration 1 creates no skills and migrates none. It lays down only the
architecture:

- A `skills/` folder with free subfolders (future grouping by stack/topic).
- Each skill is a directory with a `SKILL.md` following the Agent Skills spec.
- `setup.sh` installs skills into `.pi/skills/` (Pi finds `SKILL.md` recursively).
- Skills are assigned to an agent only by name in the `skills:` frontmatter when
  `inheritSkills: false`.

The sixteen existing skills remain the source for a separate "Skills review" task.

## Consequences

- The skills architecture is fixed now, the content is not.
- Validator skills checks report N/A until `SKILL.md` files appear.
- Trade-off: no skills are usable in this release.
