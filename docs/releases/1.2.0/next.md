# Team 1.2.0 · Open decisions and follow-ups

2027-01-02 · All twelve initial questions have a recorded disposition.
The [1.1.4 observations](../1.1.4/next.md) remain available. These
decisions describe plans and do not establish implementation status.

## Pilot boundaries

- Q4 · A shared Roam folder cannot provide isolation for unfinished edits.
  A separate scheduler with disposable worktrees exercised independent
  continuation. Retain the shared-folder pause until native workspace
  isolation is available. See [QUEUE-01](../../backlog.md#pilot-follow-ups).
- Q9 · The packet carries selected decisions and instructions for project
  lookup. The shared skill still needs its own catalog decision. See
  [LOOKUP-01](../../backlog.md#pilot-follow-ups).
- Q10 · The live interface excludes publication, merge and closure.
  See [GH-01](../../backlog.md#pilot-follow-ups) for the remaining work.
- WF-05 · Apply documentation manually and record the independent review.
  See [DOC-01](../../backlog.md#pilot-follow-ups).
- Joint pilot · Review the [four owner observations](tests.md#joint-pilot-after-implementation).
  Preserve the blocked EstBot task until the owner selects the next action.

## Implementation follow-ups

- 2027-01-02 · Q4 and Q5 · The queue now accepts a reviewed issue
  selection. Shared-folder sessions wait on the current task. Verify
  the owner can correct conflicting workflow choices in the proposal.
  Keep live list access separate from explicit handoff of a selection.

- 2027-01-02 · BUG-01 · Malformed question fields now block the step
  before verification. The profile increment adds an explicit retry
  through Team profile. Verify the complete recovery in the pilot.
- 2027-01-02 · Q2 · Check the provider failure modes that do not return
  a terminal unanswered submission. Verify recovery after a partial
  model update across several roles. Do not retry unknown deliveries.

## Owner discussion queue · 2027-01-02

Discuss one decision at a time. Present the recommended option first,
explain its trade-off and allow an alternative. Record the owner's choice
here and move agreed 1.2.0 scope to [release notes](changes.md).
This queue includes future research and does not commit it to 1.2.0.

The [shared backlog](../../backlog.md) tracks Q6, Q7a, Q7b, Q11–Q12, architecture
candidates and unresolved pilot feedback. Keep deferred work there and
record the disposition here when a decision is made.

Q1 accepted 2027-01-02. [Reusable team profiles](changes.md) include
project-specific role overrides and native model selection.

Q2 accepted 2027-01-02. [Manual profile switching](changes.md) and
explicit retry are separate actions. The owner rejected automatic
switching and chose to omit bulk model replacement.

Q3 accepted in principle 2027-01-02. [Project knowledge](changes.md)
can carry across managed tasks while specialist conversations start
fresh. Q9 covers source selection and retrieval.

Q4 accepted in principle 2027-01-02. The orchestrator selects from a
[workflow library](changes.md) and asks about ambiguity. Batch scope
must be visible. The grouping rules for mixed batches remain proposed.

Q4.1 accepted 2027-01-02. [Batch handling](changes.md) defaults to
continuing independent tasks. The owner can instead pause the whole
batch on a blocker.

Q5 accepted 2027-01-02. Configure [task sources](changes.md) for each
project in AgentCraft team settings. The orchestrator requests issues and
interprets project-specific labels. The connector uses GitHub REST and
an approved environment variable without MCP. Verify the connector can
resolve the variable in the installed environment. Q10 covers
write actions separately.

Q6 deferred from 1.2.0 on 2027-01-02. The [shared backlog](../../backlog.md#environment-presets)
retains the agreed direction and verification plan pending review of the
owner's existing configuration.

Q7 accepted 2027-01-02. Keep [two execution modes](changes.md).
The [shared backlog](../../backlog.md) retains the semi-autonomous
mode as Q7a. On 2027-01-02 the owner chose one mode per batch for
1.2.0. Per-task selectors (Q7b) are deferred to keep launch simple.

Q8 accepted 2027-01-02. Combine a [compact indicator and interactive
diagram](changes.md). Explore how much useful information the expanded
view can show without crowding the diagram on a phone. Candidate details
include role, output, document versions, check results, attempts, elapsed
time, blockers and next action. The field list is tentative.

Q9.1 accepted 2027-01-02. Combine [required inputs and optional lookup](changes.md).
Q9.2 accepted 2027-01-02. [The Architect assembles the package](changes.md)
across workflows with different participants. The owner confirmed that
QA Planner retains authorship of the test plan. The Architect references
the approved plan when preparing the checklist.

Q10 accepted 2027-01-02. [GitHub actions](changes.md) support both
workflow-specific rules and individual requests in the main chat.
Define the exact milestone actions when reviewing each workflow.

Q11 deferred 2027-01-02. Both scheduler research and implementation
remain in the [shared backlog](../../backlog.md) with no release assigned.

Q12 deferred 2027-01-02. Keep the existing local journal. Research,
export infrastructure and external storage are all outside 1.2.0.
Revisit when centralized analytics is needed.

## Workflow scope review

The owner reviewed all six workflows. Three are in scope for 1.2.0 and
three are deferred as standalone workflows.

| Workflow | Proposed timing | Scope |
|---|---|---|
| Planning | Deferred by owner | [Release issues and feasibility](../../backlog.md#wf-01--planning) |
| Development | Accepted for 1.2.0 | [WF-02](changes.md) covers single tasks and batches, including features, fixes and refactoring. |
| Code Review | Deferred by owner | [WF-03](../../backlog.md#wf-03--standalone-code-review) includes scheduled maintenance reviews with Q11. Independent review remains mandatory in Development. |
| Market Research | Accepted for 1.2.0 | [WF-04](changes.md) uses the existing Product Owner route. General technical research is outside this decision. |
| Documentation | Accepted for 1.2.0 | [WF-05](changes.md) extends discovery to creating and updating documentation for implemented features. |
| Pre-release regression testing | Deferred by owner | [WF-06](../../backlog.md#wf-06--pre-release-regression-testing) runs the shared checklist across a release candidate. Keep per-task QA in Development. |

New Product does not need its own menu entry. The full-cycle pilot can
use Development with product framing and final evaluation. Preserve
defect reproduction and regression evidence for fixes. In 1.1.4 Feature
and Bug Fix use the same steps when Product Brief is off and the checklist
setting matches. The [existing definitions](../../../workflows/README.md)
remain separate.

[ADR-0029](../../decisions/ADR-0029-team-workflows.md) records the
three Team routes and the WF-05 authoring and review handoffs.
Under [ADR-0027](../../decisions/ADR-0027-background-execution.md),
verify workspace ownership, approvals and resumption end to end before
enabling a handoff while another task is blocked.

## Execution decisions

Q13 accepted 2027-01-02. [Linked planning and development tasks](../../backlog.md#wf-01--planning)
cover ARCH-01 and ARCH-05. The later WF-01 decision defers standalone
release planning. Keep separate plan-to-development launches with WF-01.
Keep the full cycle available from one request.
Apply [ADR-0026](../../decisions/ADR-0026-project-execution.md) to each task.

Q14 accepted 2027-01-02. The owner [prepares the project](changes.md)
and runner manually. Automatic Bootstrap (ARCH-02) is deferred to the
[shared backlog](../../backlog.md). No new agent role is needed for setup.

Q15 accepted 2027-01-02. Keep the existing Runner and improve
[diagnostics and setup instructions](changes.md). Configuration through
Manage Team (ARCH-03) remains in the [shared backlog](../../backlog.md).

Q16 accepted 2027-01-02. PILOT-01 covers the [full eight-stage cycle](tests.md#full-cycle-pilot)
on one small project through final evaluation. Keep external publication,
merge and deployment outside this pilot. GitHub actions remain covered
by simulated APIs and disposable remotes.

Keep the existing portable workflow library unchanged.

## Retained product direction

Track UX-01 through UX-08 from the [prior backlog](../1.1.4/next.md).
UX-04 is included in the planned fixes.
Prioritize accurate status and actionable blockers in this draft.
Schedule the larger chat and document redesign separately. Preserve the
agreed question behavior, including editable drafts, stable numbering,
one group submission and a highlighted recommendation first.

Before removing mandatory grounds for routine answers, reconcile UX-07
with decision D-46 in ADR-0026. Preserve historical grounds. Check the
chat integration against [ADR-0028](../../decisions/ADR-0028-chat-task-control.md)
before promising interactive transcript controls.
