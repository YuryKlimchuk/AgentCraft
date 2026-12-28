# ADR-0019: Implementation-ready design for the Architect

- Status: Accepted

## Context

The [Analyst](ADR-0018-analyst-requirements.md) specifies observable behaviour, including
edge cases. Naming a component that will deliver it is not enough. For example, “resume
an active lesson” leaves open how to find it before the first answer, how to preserve
progress and whether a lookup error can lead to creating a duplicate. Leaving those
choices to implementation makes independent test planning depend on guesses.

## Decision

The [Architect](../../agents/architect.md) owns the technical solution to sponsor-approved
requirements, not the behaviour, code or test plan. Align design with the Developer's
[Java and Spring Boot](ADR-0014-developer-java-spring-profile.md) and
[DDD](ADR-0015-developer-ddd-practices.md) profiles. Respect the target's actual build,
module boundaries and approved libraries; the profile does not select a universal stack
version, mandate a pattern or authorise a migration.

Assign five techniques:

- `architecture-baseline` — distinguish existing code and constraints from proposed changes.
- `domain-boundary-design` — locate invariants and name the modules, classes and contracts
  that own them.
- `architecture-decisions` — select and justify an approach, including the simpler option,
  dependency compatibility and consequences.
- `spring-runtime-design` — trace calls, validation, failures, persistence, concurrency
  and deployment where they affect the outcome.
- `design-to-implementation` — link approved criteria to mechanisms and order the concrete
  changes by dependency, with checkable done-conditions.

Keep the seven design sections. Require traceable elements and an ordered breakdown in
**the design itself**, so it can be approved and used for independent QA planning without
waiting for a test plan. Scale the detail to the risk. The [hypothetical lesson design](../../skills/architecture/design-to-implementation/examples/design.md)
covers all three criteria in the [Analyst example](../../skills/analysis/observable-requirements/examples/requirements.md)
with one element and one task. It does not assert a defect in an existing application.

### Optional OpenSpec mapping

Keep [OpenSpec optional](ADR-0007-openspec-optional-integration.md). In the
[integration](../../integrations/openspec/README.md), the Architect writes the proposal,
specs and design. Specs project the approved Analyst requirements and criteria, preserving
IDs and meaning; they are not a second authority for behaviour. The QA Planner alone
writes and revises `test-plan.md`. The sponsor approves requirements, design and plan.
Only after plan approval does the Architect finalise `tasks.md` from the approved design
breakdown, reading the plan as needed to reference automated scenarios. Disagreements go
to the QA Planner and sponsor, not into silent edits to the plan or design. Artifact
dependencies express presence, not human approval. This mapping belongs to the integration,
not the core contract or skills.

## Consequences

Before design approval the mandatory [design structure gate](../../quality-gates/QG-DESIGN-STRUCTURE.md)
checks the exact requirements and design snapshots. It needs no approval artifact, test
plan or separate checklist. Every requirement/criterion pair must link to a defined
element, and every element must have both coverage and implementation work. Machine
evidence cannot prove that the linked mechanism works or that a decision is sound.
A native format needs equivalent evidence; ordinary schema validation is insufficient.
Recheck a revised design and obtain renewed sponsor approval. If the revision affects
the test plan, the QA Planner submits a revised plan for sponsor approval. No runner or
task management is added.

## Sources

- The arc42 [building block view](https://docs.arc42.org/section-5/),
  [runtime view](https://docs.arc42.org/section-6/) and [architecture decisions](https://docs.arc42.org/section-9/)
  distinguish responsibility, interaction and rationale. Use those distinctions without
  requiring a full architecture template for every fix.
- Spring Boot's [system requirements](https://docs.spring.io/spring-boot/system-requirements.html)
  and [managed dependency coordinates](https://docs.spring.io/spring-boot/appendix/dependency-versions/coordinates.html)
  illustrate why compatibility evidence must match the target release.
- OpenSpec's [upstream schema](https://github.com/Fission-AI/OpenSpec/blob/main/schemas/spec-driven/schema.yaml)
  defines the native artifacts and dependencies. Authorship, sponsor approval and the
  separate test plan are AgentCraft decisions.
