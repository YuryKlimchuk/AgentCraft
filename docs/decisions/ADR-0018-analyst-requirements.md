# ADR-0018: Observable requirements for bounded tasks and product work

- Status: Accepted

## Context

A report such as “starting my lesson again loses my place” can justify a small correction
without reopening product discovery. It still leaves questions: when does a lesson become
active, and what must remain unchanged? Conversely, an agreed business outcome in a
[product brief](ADR-0017-product-owner-brief.md) does not specify how the system behaves
in each situation. Both kinds of work need checkable expectations before design.

## Decision

The [Analyst](../../agents/analyst.md) can start directly from a bounded bug or small
feature request. No Product Owner or brief is required for that entry point. When there
is a sponsor-approved brief, translate its agreed scope into detailed system behaviour.
Keep business outcomes distinct from technical acceptance criteria. Take conflicts and
choices affecting scope, behaviour or acceptance to the sponsor rather than silently
changing the product decision.

Assign four techniques to the Analyst:

- `current-behaviour-analysis`: distinguish reports, evidence from the project and the
  proposed change. Inspect relevant code and documentation before asking the sponsor to
  resolve a gap. See [Matt Pocock’s research skill](https://github.com/mattpocock/skills/blob/main/skills/engineering/research/SKILL.md)
  on tracing claims to sources.
- `requirements-clarification`: ask about material alternatives and record decisions;
  reserve assumptions for minor points with a reason.
- `observable-requirements`: state one verifiable behaviour at a time, not an implementation.
  Include the observable results of negative and boundary cases, including what must not
  change. See [NASA’s requirements checklist](https://www.nasa.gov/reference/system-engineering-handbook-appendix/)
  (Appendix C)
  and [Cucumber’s guidance on observable outcomes](https://cucumber.io/docs/gherkin/reference/#then).
  Given/When/Then is useful for context, stimulus and outcome, not a required test script.
- `requirement-traceability`: give requirements and criteria stable, distinct IDs. Link
  each criterion to its requirement and make gaps visible when a decision changes.

Use one requirements artifact with a task summary, explicit scope and exclusions,
requirements, acceptance criteria, corner cases, assumptions, open questions and optional
notes for design. The Analyst owns the expected behaviour at the edges, the Architect
owns implementation design and the QA Planner independently plans how to verify the
approved behaviour. A corner-case explanation does not replace a criterion or a test plan.

## Consequences

Whenever requirements are expected, apply the mandatory
[requirements structure gate](../../quality-gates/QG-REQUIREMENTS-STRUCTURE.md) before
sponsor approval. It checks the artifact alone, including unique IDs, valid references
and at least one criterion per requirement. As in [ADR-0016](ADR-0016-machine-quality-gates.md),
only machine evidence establishes the result. A pass cannot establish completeness,
resolve an open question or substitute for sponsor approval.

The [English Tutor example](../../skills/analysis/observable-requirements/examples/requirements.md)
uses fixed English labels with free-form prose. A native format needs a checker that
proves the same structure and links. In particular, the optional
[OpenSpec integration](../../integrations/openspec/README.md) uses a
[requirement and scenario format](../../integrations/openspec/schemas/agentcraft/templates/spec.md)
that does not require these IDs and links. An `openspec validate` success alone is not
evidence for this gate. This decision adds no schema change, runner or workflow.
