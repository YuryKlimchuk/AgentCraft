# ADR-0009: Dependency-free tests

- Status: Accepted
- Date: 2026-12-27

## Context

The repository should stay dependency-free so it can be cloned and validated
without installing tooling.

## Decision

Tests use Node (the built-in `node --test` or a standalone script) plus bash. The
flat frontmatter mini-parser is written in-house.

## Consequences

- No npm packages, `yq`, or Python libraries.
- The repository remains runnable with only Node and bash.
- Trade-off: the in-house parser supports only the flat YAML subset.
