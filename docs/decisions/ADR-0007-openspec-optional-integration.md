# ADR-0007: OpenSpec as an optional integration

- Status: Accepted
- Date: 2026-12-27

## Context

The core must not depend on any particular methodology tool, so that other
methodologies remain possible.

## Decision

OpenSpec is an optional integration separated from the core under
`integrations/openspec/`. The core never references OpenSpec by name. The
integration uses OpenSpec's standard mechanisms (`config.yaml`, custom schemas)
and does not duplicate OpenSpec functionality.

## Consequences

- The core is independent of the tool.
- Alternative methodologies can be integrated the same way.
- Trade-off: OpenSpec-specific behaviour lives only in the integration layer.
