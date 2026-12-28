# ADR-0008: Markdown with flat YAML frontmatter

- Status: Accepted
- Date: 2026-12-27

## Context

Agent definitions must stay simple to read and simple to parse; `pi-subagents`
parses frontmatter in a simplified way.

## Decision

Storage format is Markdown with flat YAML frontmatter: scalars and lists only. No
DSL, no JSON schemas, no generators, and no nested frontmatter structures.

## Consequences

- Simple, human-readable files.
- Frontmatter parses with a small in-house parser (the flat subset).
- Trade-off: no nested structures are available in frontmatter by design.
