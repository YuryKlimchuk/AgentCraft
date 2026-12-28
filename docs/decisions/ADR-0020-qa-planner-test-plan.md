# ADR-0020: Independent, traceable test planning before implementation

- Status: Accepted

## Context

[ADR-0006](ADR-0006-mandatory-test-plan-artifact.md) requires an approved test plan.
Neither an [Analyst criterion](ADR-0018-analyst-requirements.md) nor an
[Architect task](ADR-0019-architect-design-profile.md) explains how to distinguish a
correct result from a plausible failure. For example, a learner who sees exercise 1
again may have resumed an unanswered lesson or opened a duplicate. The distinction
matters both to the Developer writing automated tests and to the QA Tester assessing
what the implementation actually does.

## Decision

The [QA Planner](../../agents/qa-planner.md) independently assesses the sponsor-approved
requirements and design and owns `test-plan.md`. The approved design breakdown suffices;
a final task list is not a prerequisite. Raise contradictions or missing observations
with the responsible author and sponsor rather than changing the design or inventing
behaviour. The sponsor approves and freezes the plan **before implementation**. Only a
new version with explicit differences, renewed checks and sponsor approval can replace it.

Assign four techniques:

- `risk-based-test-planning` — add depth where failure is likely or costly without
  dropping required coverage. Distinguish risks to the product from obstacles to testing.
- `observable-test-scenarios` — select positive, negative and boundary cases with a
  reproducible starting state, stimulus and observable result, including preserved state.
- `spring-test-level-selection` — choose the narrowest boundary that can expose the
  failure using the target's actual Java and Spring Boot facilities. Choose automated
  or manual execution separately. No dependency or infrastructure change is implied.
- `test-plan-traceability` — link approved criteria and named risks to scenarios and
  check every link in reverse.

Use the seven sections and scenario records in the contract. Map every approved technical
criterion and, when there is a relevant [agreed brief](ADR-0017-product-owner-brief.md),
every pre-release business criterion. A scenario needs a criterion or a defined risk.
Post-release measures are not QA scenarios or exit conditions. A bounded fix needs no
brief. The [hypothetical English Tutor plan](../../skills/qa-planning/test-plan-traceability/examples/test-plan.md)
covers all three [criteria](../../skills/analysis/observable-requirements/examples/requirements.md)
and a lookup failure from the [design](../../skills/architecture/design-to-implementation/examples/design.md).
It makes no claim about concurrent starts or actual product behaviour.

## Consequences

Before sponsor approval, the QA Planner reports the mandatory
[test plan structure gate](../../quality-gates/QG-TEST-PLAN-STRUCTURE.md) for the exact
approved requirements, candidate plan and applicable agreed brief. Design approval is a
role prerequisite, not another file for the checker. The gate checks structure and links,
not the meaning of an assertion, adequacy of the chosen level, execution or approval.
A complete mapping can still miss a duplicate if the scenario checks only the screen.

The Developer implements the automated cases; the QA Tester independently executes the
whole plan and reports results. The Product Owner uses the QA report for pre-release
evidence and sponsor-supplied observations for post-release measures. A plan supplies
neither kind of evidence. The sponsor decides acceptance.

The [optional OpenSpec integration](../../integrations/openspec/README.md) represents the
plan as a separate artifact after design and before final `tasks.md`. Artifact presence
proves neither structural coverage nor sponsor approval. No runner or workflow is added.

## Sources

- [ISTQB Foundation Level syllabus](https://istqb.org/certifications/certified-tester-foundation-level-ctfl-v4-0/),
  sections 1.4, 4.2 and 5.2: traceability, black-box techniques and product risk.
- [Cucumber reference](https://cucumber.io/docs/gherkin/reference/#then): distinguish
  context, event and observable outcome without requiring a test language.
- [Spring Boot testing](https://docs.spring.io/spring-boot/reference/testing/spring-boot-applications.html),
  [Testcontainers](https://docs.spring.io/spring-boot/reference/testing/testcontainers.html)
  and [The Practical Test Pyramid](https://martinfowler.com/articles/practical-test-pyramid.html):
  match the test boundary and dependency fidelity to the evidence required.
