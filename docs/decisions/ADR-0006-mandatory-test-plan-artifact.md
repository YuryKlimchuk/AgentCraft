# ADR-0006: Mandatory `test-plan.md` artifact

- Status: Accepted
- Date: 2026-12-27

## Context

It must be known before implementation what will be verified, so the testing
approach has to be fixed up front rather than discovered afterwards.

## Decision

`test-plan.md` is a mandatory artifact:

- Created by `qa-planner` before implementation and approved by the sponsor.
- Immutable after approval; any change requires re-approval.
- Its structure and traceability rules are defined in the `qa-planner` contract and
  [ADR-0020](ADR-0020-qa-planner-test-plan.md). A structural pass is not approval.
- In OpenSpec projects it is an artifact of the custom `agentcraft` schema, using
  the standard OpenSpec mechanism: `openspec schema fork` plus a `test-plan`
  artifact, where `tasks` requires `test-plan`. This dependency checks for the artifact,
  not the sponsor's decision. Approval is an independent contract requirement.

## Consequences

- What is tested is known before code is written.
- Uses standard OpenSpec mechanisms rather than a custom one.
- Trade-off: the approval gate adds process overhead, and changes force
  re-approval.
