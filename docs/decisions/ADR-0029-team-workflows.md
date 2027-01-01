# ADR-0029 — Team workflows for the 1.2.0 pilot

2027-01-02 · Design for implementation. The owner selected the three
workflows and delegated the details. This record describes the target.
[Release verification](../releases/1.2.0/tests.md) tracks actual results.

## Context

The [EstBot pilot](../releases/1.1.4/tests.md) reached the implementation
boundary. Two clarification responses consumed document retries. The
owner also had to supply evidence already held in the project journal.
The [1.1.4 router](../../plugins/pi-roam/team/execution.ts) already has
the same development steps for a bounded feature and a fix. Research
and documentation end in human handoffs in the [current result
handler](../../plugins/pi-roam/team/gates.ts).

## Shared decisions

Keep the four [portable definitions](../../workflows/README.md) and
existing identifiers. Offer three choices in Team. Display the proposed
route, expected result and permissions before Start. An explicit owner
choice takes precedence. Ask only when the intended outcome is unclear.
Reopening a saved task preserves its original route and approvals.

Continue [project execution](ADR-0026-project-execution.md),
[worker recovery](ADR-0027-background-execution.md) and
[revision-bound decisions](ADR-0028-chat-task-control.md). Keep a fresh
conversation per specialist per task and retain it across retries. Pass
the exact applicable documents, recorded check results and decisions
by role. Never infer a successful check from a human approval.

Classify clarifications before document validation. Preserve question
options and human-only flags. Accept the observed personal prefix and
list of consequences without changing raw Markdown documents. Surface
invalid fields separately. Only an actual failed document check spends
a document retry. A missing mandatory check blocks progress.

## Development

Use the existing feature and bug-fix routes. Treat refactoring as Feature
with unchanged observable behavior as a criterion. A defect needs a
reproduction and regression evidence. Creating an application skeleton
is a feature in an owner-prepared repository.

| Stage | Responsibility and exit |
|---|---|
| Product Owner, full cycle only | Define the user outcome and MVP. Check the brief structure and obtain owner approval. |
| Analyst | Turn the issue or request into observable criteria. Check requirements structure and obtain approval. |
| Architect | Map requirements to design decisions. Check design coverage and obtain approval. |
| QA Planner | Map scenarios to acceptance criteria, risks and applicable brief goals. Check plan structure and obtain approval. |
| Developer | Use the approved inputs. Verify the candidate against the pinned base using build, tests, style and both diff checks. Preserve each check's mandatory or advisory status. |
| Code Reviewer | Review that revision independently. Return required corrections to implementation. Escalate unresolved personal decisions. |
| QA Tester | Report actual outcomes against the approved plan on that revision. Require a valid report, a positive exit verdict and all planned checks passed. |
| Product Owner, full cycle only | Compare observed results with the brief. Identify unmeasured outcomes. |

Keep the optional Architect checklist after plan approval when required
by the [OpenSpec handoff](../../integrations/openspec/README.md#artifact-ownership-and-handoff).
The eight-stage pilot uses the standard route without the extra checklist.
Request final owner acceptance after QA or evaluation as applicable.
Invalidate affected downstream evidence when an input or candidate changes.
The orchestrator reports the outcome and remaining risks.

Keep the owner-provided runner. Explain missing prerequisites before
Developer dispatch. No automatic repository setup. The pilot ends locally
without publication, merge or deployment.

## Market Research

Keep the [existing two paths](../../workflows/market-research.md).
Confirm the audience, decision, sources and research limits. Product
Owner compares alternatives with dated evidence and uncertainty.
For evidence only, hand off to a human compiler. For a requested brief,
check its structure. In both paths identify the independent human review
and sponsor decision still needed. Show the pending action and preserve
the handoff across restart. Close only after recording these decisions
against the reviewed revision. No implicit development or issue creation.

## Documentation

Preserve [Analyst discovery](../../workflows/documentation-only.md) and
the manual author path. For Team-assisted authoring, identify the reader,
task, target version and allowed paths. The Analyst collects evidence.
Use Developer for a README or code-adjacent guide. For other guides,
the orchestrator prepares a proposed draft from the evidence for the
human author. Keep the draft in the task until an authorized write.

Show the diff and verify target paths and base revision before applying
the approved changes. If scoped writes cannot be enforced, return a draft
for manual application. Report the pending handoff. Do not mark the file
updated. Verify links, examples and applicable documentation checks.
Retain independent human reading and owner acceptance of the exact result.
Any required product change becomes a separate Development request.

## Batches and external actions

Freeze one mode and blocker policy for the selected tasks. Process one
eligible task at a time. Continue independent work by default only after
workspace isolation and ownership checks. Otherwise explain the pause.
Never reuse a blocked task's pending changes. Require an end-to-end
resumption test before enabling this handoff.

Show project-specific GitHub actions in the launch preview. Default to
reading selected issues. Publication, closure and merge have separate
grants. Standalone chat operations do not start a workflow. Exercise
writes only against simulated APIs and disposable remotes in the pilot.

## Consequences

Keep standalone release planning, scheduled review and release regression
in the [backlog](../backlog.md). Existing planning steps, review and QA
remain in Development. Start implementation with the observed handoff
failures, then exercise the complete local route. Revisit design choices
using pilot evidence recorded in the [release notes](../releases/1.2.0/changes.md).
