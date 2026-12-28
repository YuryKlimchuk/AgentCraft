---
name: observable-requirements
description: Writes atomic system requirements and observable acceptance criteria, including negative and boundary behaviour. Use to prepare a task for architectural design without prescribing the solution.
---

# Observable requirements

1. Give each requirement a stable ID and describe one obligation: actor or subject,
   condition, action, and expected outcome. Keep rationale separate. Replace
   ambiguous terms such as fast or easy with an agreed measurable outcome or open
   question. Use the project's normative vocabulary for mandatory behaviour.
2. Write acceptance criteria that a reader could decide yes or no from visible
   behaviour. Give the relevant starting state, stimulus and expected result.
   Given/When/Then is useful when it clarifies the rule, but you are describing
   behaviour, not writing QA scripts or selecting test levels.
3. Cover relevant variations where the result differs: rejection or lack of permission,
   zero or maximum values, exact thresholds, state transitions, repetition, concurrent
   requests, and failure or recovery. Describe which state must stay unchanged when
   that matters. Don't manufacture edge cases; record why none beyond the normal
   path apply if that is the conclusion.
4. Hand the Architect explicit boundaries: what must change, what must stay compatible,
   known constraints, and questions still needing a decision. A constraint accepted
   by the sponsor is an input. An API shape, schema, lock or implementation order is
   not an Analyst deliverable.

**Example:** If the learner already has an active lesson, starting another lesson
must not create a second active lesson or replace the first. Whether to enforce
that with a lock, a database constraint, or something else is a design question.
See the [example requirements](examples/requirements.md).

References: [NASA's checklist for good requirements](https://www.nasa.gov/reference/system-engineering-handbook-appendix/)
and [Cucumber's Gherkin reference](https://cucumber.io/docs/gherkin/reference/).
