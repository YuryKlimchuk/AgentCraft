# ADR-0003: Seven agent roles

- Status: Accepted
- Date: 2026-12-27

## Context

The team needs strict responsibility boundaries, and product/market work extends
beyond code, which the previous six roles did not cover.

## Decision

The team is seven roles: `analyst`, `architect`, `product-owner`, `qa-planner`,
`developer`, `code-reviewer`, `qa-tester`. QA planning (`qa-planner`) and QA
testing (`qa-tester`) are separate agents with distinct responsibilities.

## Consequences

- Strict responsibility boundaries per role.
- `product-owner` adds product/market scope (goals, value, market, MVP, priority,
  business acceptance) without making technical decisions.
- Trade-off: more contracts to author and maintain.
