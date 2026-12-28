# ADR-0023: Publish four manually followed workflows

- Status: Accepted

## Context

The [workflow model](../../workflows/README.md) already separates role contracts, machine
checks, human decisions and the completion report. A pilot in an existing project needs
concrete handoffs and failure routes without restoring a universal process or adding an
agent runtime. Documentation and research are distinct from delivery of application code.

## Decision

Publish four scenarios as descriptive Markdown:

| Scenario | Boundary |
|---|---|
| [Feature](../../workflows/feature.md) | Deliver new or intentionally changed behaviour. Use product framing only when required. |
| [Bug fix](../../workflows/bug-fix.md) | Restore an authoritative expectation. Keep design and regression planning proportionate without skipping approval. |
| [Documentation only](../../workflows/documentation-only.md) | Use Analyst discovery for existing behaviour; a named human authors the standalone document and an independent human checks it. Existing role contracts do not gain general authoring authority. |
| [Market research](../../workflows/market-research.md) | Product Owner researches alternatives using the existing skill. A human compiles an evidence-only note; use the existing formal Product Owner brief and its gate when proposing product direction. No separate Market Analyst. |

Only coding workflows use Developer, Code Reviewer and QA Tester. The [approved test plan
requirement](ADR-0006-mandatory-test-plan-artifact.md) applies before code or tests are written;
independent review and execution use the same pinned candidate. The two non-code scenarios
have no build, test or implementation gates. Their acceptance is an explicit human decision.

A failed mandatory gate returns to the responsible producer or upstream approval owner,
not mechanically to the last row. A blocked gate stops for missing evidence or prerequisites.
An advisory failure is not a stop by itself. A waiver does not turn a failure into a pass,
satisfy downstream prerequisites, or change the Code Reviewer's verdict rules. A waiver
at the implementation-to-review handoff must be recorded by the sponsor. When QA exit
requires acceptance of pending residual risks, the sponsor sees the QA evidence before
the final QA verdict. The caller checks the exact final report, including any revision.
The person or parent session checks evidence and records decisions; the scenario is not
program logic.

## Consequences

Install scenario Markdown as managed reference material beside the workflow model. Asset
validation checks its structure and agent and gate references; the installation tests cover
fresh installation and manifest ownership on update. Neither runs the workflow or evaluates
a sponsor decision. The [platform documentation](../../platforms/pi/README.md#starting-a-workflow)
explains how to follow a scenario manually. OpenSpec remains optional, and model choice and
per-run measurements remain platform concerns. No runner, state tracking, prompt templates
or remote operations are introduced.

Investigation-only and verification-only remain candidates for a later decision, not installed
scenarios. Consider them after the pilot shows an actual need.
