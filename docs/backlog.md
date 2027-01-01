# AgentCraft Team backlog

Review this list before choosing each release scope. Keep one row per
open item and reuse its ID. A candidate has no assigned release. When
an item is deferred, record the date, reason if known and what would
make it worth revisiting. When accepted, move its row to the release
record and link that record from the original discussion. If it slips,
return it here with the same ID. Preserve historical pilot evidence.

## Deferred during [1.2.0 planning](releases/1.2.0/next.md)

2027-01-02 · No release is assigned to these items.
The sequence is for discussion and does not imply priority.

| ID | Topic | Decision or evidence needed |
|---|---|---|
| Q6 | Restricted work projects | Deferred from 1.2.0. Revisit the [environment presets](#environment-presets) when the owner can show the existing rules. |
| Q7a | Semi-autonomous mode | Deferred from 1.2.0 on 2027-01-02. Revisit when the owner can define which decisions to delegate and how this differs from the existing limited autonomy. See [Q7](releases/1.2.0/next.md). |
| Q7b | Per-task mode selector | Deferred from [1.2.0](releases/1.2.0/next.md) on 2027-01-02 to simplify launch. Revisit the [mixed batch example](#mixed-batch-example) if separate batches become inconvenient. |
| Q11 | Scheduled tasks | Deferred in full from [1.2.0](releases/1.2.0/next.md) on 2027-01-02 at the owner's request. Revisit after the core development workflow stabilizes. Research existing schedulers before considering a custom one. Evaluate daily work in a selected folder, permissions, overlapping runs, missed runs and history. |
| Q12 | Journal export | Deferred in full from [1.2.0](releases/1.2.0/next.md) on 2027-01-02. Revisit when centralized analytics is needed. Define events, privacy boundaries and delivery needs before evaluating direct database export, ClickHouse or a broker such as Kafka. |

## Journal review

**JOURNAL-01 · Scheduled review of AgentCraft usage across projects.**
Proposed 2027-01-02 for the AgentCraft repository. Revisit with Q11.
No release assigned. This can use local journals independently of Q12.

- Read the execution history of all authorized projects on a schedule.
  Preserve the source journals. Aggregate by release, workflow, role and
  step, accounting for repeat snapshots and retries only once per event.
- Compare failure rates, recurring gate errors, unnecessary retries,
  blocked time, human interventions and available usage costs. Report
  sample sizes and missing measurements. Separate observations from
  hypotheses about their causes.
- Suggest improvements to AgentCraft with supporting counts, expected
  benefit and a way to verify the result in later runs. Link existing
  backlog entries to avoid duplicates. Keep project content, credentials
  and identifying details out of shared reports.

## Unscheduled pilot follow-ups

2027-01-02 · Sources include the [1.1.3 pilot](releases/1.1.3/next.md)
and [1.1.4 retest](releases/1.1.4/next.md). UX-04 is already in the
[1.2.0 fix list](releases/1.2.0/changes.md).

| ID | Status | Outcome or next decision |
|---|---|---|
| UX-01 | Agreed direction | Keep the main chat as the single place for the conversation and avoid competing prompts. |
| UX-02 | Agreed direction | Present all questions together with clear actions, recommendations and progress. |
| UX-03 | Proposal | Render Markdown and compare document revisions by section. |
| UX-05 | Agreed direction | Use the native Subagents panel as a reference for compact task controls. |
| UX-06 | Agreed direction | Keep stable numbers, editable drafts and one explicit group submission. |
| UX-07 | Agreed direction | Remove routine rationale fields and retain rework instructions. Reconcile with D-46. |
| UX-08 | Agreed direction | Put a clear recommendation first and distinguish it from the owner's selection. |
| UX-09 | Explore | Compare document links in chat with compact header actions under [ADR-0028](decisions/ADR-0028-chat-task-control.md). |
| Q-47 | Open | Evaluate on-demand role registration against creating the full team at launch under [ADR-0026](decisions/ADR-0026-project-execution.md). |
| COST-01 | Explore | Revisit broader model cost optimization after measuring avoidable retries. |

## Deferred workflows

### WF-01 · Planning

Deferred from [1.2.0](releases/1.2.0/next.md) on 2027-01-02. Revisit
when preparing a release from a set of ideas. The owner describes the
product and desired changes. The Product Owner clarifies scope with the
owner. The Architect splits the work into individual tasks with
dependencies. QA flags requirements that cannot yet be verified and
records missing prerequisites. A detailed test plan belongs to delivery.

The result is a reviewable set of issues with one release label, expected
outcomes, dependencies and blockers. Keep unresolved items visible.
Create issues only with the applicable GitHub permission. Planning alone
never starts implementation. Preserve approved inputs for linked work
under Q13 (ARCH-01 and ARCH-05).

### WF-03 · Standalone Code Review

Deferred from [1.2.0](releases/1.2.0/next.md) on 2027-01-02. Independent
review remains part of Development. Revisit standalone review alongside
the scheduler (Q11).

The owner wants a daily or weekly review of a selected project, even
when no development task is active. Review recent changes, check installed
dependency versions against available releases and published security
advisories, and propose maintenance work. Keep routine updates distinct
from known security issues. Include the affected dependency or file,
evidence, priority and a suggested action in each backlog proposal.

Open decision: return proposals for review or create issues under an
explicit project grant. Check existing issues to avoid duplicates across
runs. Reviewing a project does not authorize edits or upgrades.

### WF-06 · Pre-release regression testing

Deferred from [1.2.0](releases/1.2.0/next.md) on 2027-01-02. Revisit
when the team needs a repeatable regression run across an entire release
candidate. Testing each change remains part of Development.

Use the shared regression checklist maintained in project documentation
through [WF-05 Documentation](releases/1.2.0/changes.md). Cover previously
working features and interactions across changes. Record the candidate
revision and checklist version so later releases can repeat the run.

Proposed handoff: QA Planner reviews coverage and flags gaps. QA Tester
runs the checklist and reports passed, failed, blocked and unrun checks
with evidence. Summarize release risks and suggest issues for defects.
Keep checklist preparation separate from execution and release approval.

## Architecture candidates from [1.2.0 planning](releases/1.2.0/next.md)

| ID | Status | Outcome or next decision |
|---|---|---|
| ARCH-02 | Deferred | Q14, 2027-01-02. The owner chose manual setup for [1.2.0](releases/1.2.0/next.md). Revisit automatic Bootstrap when repeated setup warrants it. After planning and explicit permission, coordinate initial files, build and test configuration, Git base, worktree and runner setup. Verify readiness, preserve existing setup and avoid duplicate changes on retry. |
| ARCH-03 | Deferred | Q15, 2027-01-02. Revisit Runner configuration in Manage Team after the [1.2.0 manual setup pilot](releases/1.2.0/next.md). Let the owner configure build, test and style commands, select the base branch and check readiness. Define how to preserve trusted execution before allowing command edits. |

## Mixed batch example

Q7b · Future UI idea. Each row inherits the batch mode unless the owner
chooses a different mode before launch. Allow restoring inheritance.

```text
Batch mode                       [Autonomous ▼]
#12 Fix authentication           [Supervised ▼]
#15 Update documentation         [Autonomous ▼]
#18 Add PDF export               [Autonomous ▼]
#21 Change tax calculation       [Supervised ▼]
```

## Environment presets

2027-01-02 · Q6 deferred from [1.2.0](releases/1.2.0/next.md) at the
owner's request. The current configuration is on another computer.
Review the owner's examples of permitted and prohibited operations
before finalizing the presets. No release is assigned.

### Agreed direction

In AgentCraft team settings, choose a project preset and adjust its
permissions. Offer read-only analysis, editing without execution and
full access within existing grants. Show the effective permissions for
file reads and edits, shell commands, builds, tests, application startup,
dependency installation, Git commits, pushes and pull requests.

Tasks may further restrict project permissions. No preset expands
underlying tool or repository grants. Enforce restrictions in code
before dispatch and execution. If a combination cannot be enforced,
explain the conflict and keep the affected capability disabled.

In restricted projects, report which changes were prepared, which checks
ran and which still require the work environment. Never count an unavailable
check as passed or mark an unverified result ready for release.

Define how to hand off unverified edits when the runner is unavailable.
Pi Roam 1.12.0 has no command-level shell allowlist. Keep general shell
access disabled when it would bypass restrictions.

### Verification to retain

Check all three presets and individual overrides. Reject writes in read-only mode. In edit-only mode verify no command, runner, commit or publication executes. Check that unavailable tests stay unverified. Reject attempts to widen permissions through task settings, prompts or a general shell.

## Pilot follow-ups

2027-01-02 · [Team 1.2.0](releases/1.2.0/next.md) leaves these checks
open. No subsequent release is assigned.

| ID | Topic | Condition to revisit |
|---|---|---|
| QUEUE-01 | Native isolated workspace handoff | Demonstrate resuming a blocked conversation in its original worktree after another native task completes. Keep the shared-folder fallback until then. |
| LOOKUP-01 | Shared project lookup skill | Record the catalog decision and exercise conflicts, missing evidence and permission denial on a real role. |
| GH-01 | Publication, closure and merge | Review separate authorization and recovery for each action beyond the disposable adapter. Keep live publication outside the full-cycle pilot. |
| DOC-01 | Direct documentation updates | Establish path enforcement, revision checks and independent reading before enabling writes. Until then use the reviewed draft. |
