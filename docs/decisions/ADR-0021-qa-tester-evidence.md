# ADR-0021: Independent QA execution with visible evidence

- Status: Accepted

## Context

The [approved test plan](ADR-0020-qa-planner-test-plan.md) says what to verify, not what
happened. The [implementation gates](ADR-0016-machine-quality-gates.md) establish facts
such as whether the required automated suites passed **before independent review and QA**.
They do not show what a manual check revealed or whether the assertions distinguished a
correct result from a convincing failure. A learner can see the right exercise while two
copies of the lesson are active.

## Decision

The [QA Tester](../../agents/qa-tester.md) independently executes the **entire** approved
plan on the identified candidate at the agreed levels and modes. The QA Planner owns the
plan, the Developer owns tests and fixes, and the sponsor owns approval and acceptance.
The tester remains read-only. Outside the target working tree, permit isolated temporary
fixtures, authorised evidence attachments and tool-generated build and test outputs and
caches in caller-authorised disposable locations. Never permit project changes, QA report
files, tracking state or changes to shared or production data.

Assign four techniques:

- `qa-scenario-execution` — check entry conditions and actual case execution. Account for
  every approved ID, including blocked cases and cases not run.
- `qa-test-data-and-evidence` — name the synthetic input, baseline, reset and readout.
  Link the exact observation to the scenario, candidate and environment.
- `qa-visual-verification` — reproduce the screen state and capture what the user sees
  only when useful, safe and permitted. Use direct response, database or log evidence
  for other claims. Never expose personal data or secrets.
- `qa-defect-reporting` — reproduce discrepancies, close the acceptance mapping from
  evidence and distinguish the exit verdict from a sponsor decision.

Use the contract's six-section Markdown report as the **final message**. Show expected
and actual results together. The [hypothetical English Tutor report](../../skills/qa-execution/qa-test-data-and-evidence/examples/lesson-reentry-report.md)
continues the [Analyst](../../skills/analysis/observable-requirements/examples/requirements.md),
[Architect](../../skills/architecture/design-to-implementation/examples/design.md) and
[QA Planner](../../skills/qa-planning/test-plan-traceability/examples/test-plan.md)
examples. It contrasts two re-entry cases: identical exercise numbers can conceal a new
row, while a fresh read of identity, count and answers can substantiate preservation.
It is illustrative data, not evidence that an application ran.

## Consequences

After QA, the caller can export an unchanged copy of the message for mandatory
[QG-TEST-REPORT-STRUCTURE](../../quality-gates/QG-TEST-REPORT-STRUCTURE.md) against the
exact approved plan. Record the machine result separately with the handoff so the checked
message does not change. This is a report check, not another pre-review implementation
gate. It checks structure, scenario accounting and local evidence and finding references,
not execution, evidence authenticity, criterion outcomes, correctness or approval. A
complete report with a blocking defect can pass the check while the exit verdict remains
`NOT MET`.

The Product Owner can use the report for pre-release criteria, not as post-release
measurement. No dashboard, runner, storage convention or new project dependency is needed.

## Sources

- [ISTQB Foundation Level syllabus](https://istqb.org/certifications/certified-tester-foundation-level-ctfl-v4-0/),
  sections 1.4, 5.3 and 5.5: traceability, test reports and defect information.
- [Spring Boot application testing](https://docs.spring.io/spring-boot/reference/testing/spring-boot-applications.html)
  and [Spring test transactions](https://docs.spring.io/spring-framework/reference/testing/testcontext-framework/tx.html):
  distinguish mocked interfaces, transaction boundaries and committed observations.
- [Playwright visual comparisons](https://playwright.dev/docs/test-snapshots): an optional
  example of how the rendering environment affects comparisons.
