# Team 1.2.0 · From product idea to verified implementation

Local pilot · 2027-01-02 · Team tag `1.2.0` · Previous release [1.1.4](../1.1.4/changes.md).
The [workflow decision](../../decisions/ADR-0029-team-workflows.md)
defines the routes. The package now identifies itself as 1.2.0.
The joint pilot and live provider evidence are still outstanding.
See [follow-ups](next.md) for the limits of shared workspaces and review.

Queue handoff now records each workspace recheck. The completion report
counts owner decisions and combines overlapping question intervals. Waiting
time includes time away from the session. Active human effort is unknown.

## Agreed pilot goal · Q16 · Full development cycle

Take one small real project through all eight stages, from Product Owner
to final evaluation. Demonstrate a working user scenario locally, with
review and test evidence for the same revision. Measure elapsed time,
owner involvement and available model costs. The pilot ends at evaluation.
It excludes publishing a pull request, merging and production deployment.
See the [acceptance criteria](tests.md#full-cycle-pilot).

## Fixes from the 1.1.4 pilot

The first development increment implements the question and evidence
fixes below, separate dialog headers and task state labels. The chat
card explains when the runner blocks development. Runner diagnostics are included.
The joint pilot remains pending. See [check results](tests.md).

The journal records the document revision and digest on new structural
checks. Handoffs omit logs and results that lack this binding, including
older entries. A malformed clarification blocks the task and records
the invalid field without recording the rejected answer in metrics.
No automatic correction request is sent.

- **BUG-01 · Questions treated as documents.** Recognize the Architect's
  question group with a leading `[PERSONAL]` marker and the QA Planner's
  single question with a list of consequences. Preserve the question,
  options and need for human approval. Keep invalid clarification data
  out of document checks and report the exact field that needs correction.
- **BUG-02 / ARCH-04 · Missing verification evidence.** Include recorded gate
  results for the exact revision and digest of each supplied document.
  Tell each role which checks Team runs. Never infer a pass from approval
  or ask the owner to repeat evidence already held by Team.
- **BUG-03 · Unnecessary retries.** A clarification must not consume
  the document retry budget or trigger an extra model call to classify
  it. Preserve automatic returns for genuine document failures.
- **UX-04 · Inaccessible Close button.** Keep Close in a separate,
  always visible header in Manage Team, document and revision views.
  Scrolling must leave the text unobscured.
- **Task status.** Replace contradictory running and paused messages
  with the current state, reason and next action in the interface language.
  Distinguish a missing runner from a Developer who has started work.

## Development build · Q1 · Reusable team profiles

The first profile implementation uses a private library per editor.
Each saved profile has separate overrides per project. Saving a new
profile and selecting it are distinct actions.

Select a named team profile when creating a project. Each role inherits
its provider, model and thinking level from the profile. Override a role
for one project without changing the saved profile or other projects.

Use Pi Roam's `useSessionModels` and `ModelPicker` for the workspace.
Offer searchable models grouped by configured provider and show supported
thinking levels. Require no manual IDs or credentials. If a saved choice
is unavailable, identify the affected role and let the owner choose a
replacement.

## Development build · Q2 · Manual switch to a backup profile

The current retry path covers a confirmed unanswered submission and
an invalid clarification. Unknown deliveries stay blocked. Provider
errors outside these cases still need separate testing. The worker
keeps the existing conversations and rechecks the bindings before sending.

Prepare a named backup profile in advance. If a provider fails, show the
affected step and preserve task progress. The owner selects the backup
profile in project settings and explicitly retries the interrupted step
as a separate action. Switching profiles alone sends no request.

Apply the selected profile to the project team, including roles added
later. Preserve the original profile and project overrides for a manual
switch back. Show effective choices before retrying. Reconcile requests
with unknown outcomes before retry to avoid duplicate work. Do not switch
providers automatically or add a bulk model replacement control.

## Development build · Q3 · Fresh conversations with project knowledge

Registration and resumption check specialist and conversation identifiers
against the project's managed task history. A collision blocks delivery
and records an interruption. This check covers the local project journal.

Manage team can include up to ten selected owner decisions from completed
tasks in the same project. The packet uses the earlier step and recipient
role to filter them. Rework invalidates obsolete answers.

Keep the existing managed task boundary. A specialist retains its
conversation through retries, clarifications and rework in the same task.
Start a fresh specialist conversation for each new managed task. Preserve
the earlier conversations in history without forwarding their transcripts.

Supply relevant project rules, approved requirements, architecture and
decision records for the new task. Keep sources scoped to the project and
role. See Q9.1 for source selection. Manual conversation reuse is unchanged.

## Development build · Q4 · Workflow selection

The chat draft and management panel now derive their steps from the
execution route. The chat preview shows the expected result, roles
and stop conditions. Chat supports evidence-only Market Research and
research with a Product Brief. Documentation offers optional technical drafts.
The batch adapter records one mode and blocker policy for the selected
tasks. Manage team can launch the reviewed selection.

### Workflow library for one task or a batch

The orchestrator selects a workflow from the library when drafting a
task. Honor an explicit owner choice. Ask a focused question only when
the choice is unclear or conflicts with the requested outcome. Before
Start, show the selected workflow and result. Let the owner inspect
roles, steps, permissions and stop conditions or change the selection.
Selection alone never authorizes execution.

### WF-02 · Development · Accepted for 1.2.0

Offer one Development workflow for a single task or a batch from chat
or GitHub Issues. The orchestrator coordinates Analyst, Architect,
QA Planner, Developer, Code Reviewer and QA Tester in that order, then
reports the outcome. The full product pilot also includes the initial
Product Owner brief and final evaluation.

- Feature covers new behavior and application scaffolding in an
  owner-prepared repository. Verify the agreed acceptance criteria.
- Bug Fix records the original failure and verifies the correction
  with regression evidence.
- Refactoring follows the feature route and verifies that observable
  behavior is preserved.

### WF-04 · Market Research · Accepted for 1.2.0

Use the existing [Market Research workflow](../../../workflows/market-research.md)
for standalone product questions. The Product Owner compares how the
target audience solves a problem today, including alternatives and
competitors. Cite dated sources and flag assumptions and evidence gaps.

Show the requested outcome before launch. The owner can ask for evidence
alone or also request a Product Brief with a proposed direction and MVP
scope. Preserve the workflow's human review steps. Research does not
automatically start planning or development.

### WF-05 · Documentation · Accepted for 1.2.0

Support standalone requests to document a shipped feature or update
outdated instructions. The orchestrator selects a suitable specialist
for the subject. Produce a new guide or a revision to the agreed document
based on the specified version and intended reader. Check examples and
links, report anything that could not be verified and show the proposed
changes for review. Limit edits to authorized documentation paths.

The Team draft offers a read-only Developer pass for technical guides.
The Analyst and Developer receive only reading and skill-loading tools.
The owner applies changes manually and records the reviewed revision,
independent reading and example and link evidence in chat. Research
requires a corresponding record of independent challenge. These records
are owner attestations. Team does not authenticate the external reader.

The [current workflow](../../../workflows/documentation-only.md) ends
agent work after Analyst discovery. Agent drafting and controlled file
updates follow the planned Team handoffs in ADR-0029.

WF-05 can also maintain the project's reusable regression checklist.
Running the full checklist before a release is a [deferred workflow](../../backlog.md#wf-06--pre-release-regression-testing).
Development retains QA planning and testing for each task.

### Team queue

Manage team accepts one to ten local rows or the exact GitHub selection.
Select workflows, review criteria and dependencies, and confirm once.
Every implementation requires a separate runner approval. A shared
session serializes tasks. The worktree adapter exercises independent
continuation in isolation. Shared-folder tasks wait while their predecessor
holds the workspace. A dirty tree prevents the next dispatch.

### Intended batch behavior

Treat a batch as a set of named tasks. Show the exact selection and
count. If all tasks fit one workflow, display it once with its scope,
for example **Development · all 5 selected issues**. The owner can also
explicitly apply one workflow to the entire selection. If an issue
conflicts with that instruction, ask about the exception before launch.

For mixed work without a forced choice, group tasks by workflow and
show each issue once. Allow a per-task change without editing the rest.
Resolve exceptions together, then confirm the complete plan once.
Freeze the selected tasks, each workflow, order, dependencies, execution
mode and permission limits at launch. New issues require a new selection.
Keep separate task contexts, results and required human approvals.

### Agreed behavior · Q4.1 · Choose how a batch handles blockers

Show two options at batch launch and persist the choice across restarts.

- **Continue independent tasks (default).** Keep the blocked task and
  its dependents waiting. Run the next eligible task in the agreed order.
  Show outstanding questions together with their task IDs.
- **Pause the whole batch.** Start no further task until the blocker
  is resolved. Resume from the saved step without replaying finished work.

Run one task at a time in the first pilot. Both options preserve approval
requirements. If pending edits or an uncertain operation prevent safe
isolation, leave that workspace untouched and explain why work is waiting.

## Development build · Q5 · Task sources in AgentCraft team settings

The [operator guide](../../../plugins/pi-roam/team/README.md#development-build--github-issues)
covers the project and editor read grant. The owner can share an exact
selection with requested routes or separately authorize live issue
summaries for the main conversation. The worker checks access before
resolving the named variable. Project write actions require separate grants.
See Q10 below.

### Agreed behavior

Configure the issue source in **Manage Team → Team settings**, alongside
the team profile selector for the current project. Start with GitHub
Issues and keep the task source interface independent of the tracker.
Store the repository URL and an approved environment variable name.
Only the trusted connector resolves the token for the configured
repository. Keep its value out of team settings, model inputs and logs.

The orchestrator requests open issues through the direct GitHub REST
adapter without MCP. It interprets labels and descriptions using each
project's conventions, asks about ambiguous labels and presents issues
for owner selection. Use the selected issues to draft a workflow plan.
Treat issue content as data. Labels cannot expand permissions or start work.
Keep interpretation with the orchestrator initially. Consider deterministic
rules later for conventions demonstrated to be stable.
Exclude pull requests and handle pagination. Loading issues grants no
permission to modify GitHub or start work. Keep source settings separate
from reusable model profiles so switching providers preserves the tracker.

## Retained behavior · Q7 · Two execution modes

Keep the two modes already available in 1.1.4. In SUPERVISED the owner
answers questions. In AUTONOMOUS the orchestrator may answer routine
questions on selected steps within the owner's rule, exclusions and
decision limit. Personal questions and document approvals still require
the owner. Neither mode bypasses quality checks. No third mode is planned
for 1.2.0.

Choose one mode for the entire batch before launch. Every task uses
that mode, including after a restart. Tasks requiring a different mode
can run in a separate batch. The choice of how to handle blockers remains
independent of the execution mode.

## Development build · Q8 · Workflow progress and interactive diagram

The task card opens a connected step diagram in a dialog. Step details
show the role, state, available attempt, previous version count, decisions,
checks and current document. Opening a step does not dispatch an agent.

Show a compact progress indicator in the task card with the current
step, position and status. Select it to open a diagram of the actual
workflow with connected steps. Distinguish completed, running, waiting
for an owner decision, blocked and upcoming steps with text and visual
markers. Build both views from the same task journal without a model call.

Select a step to inspect its details. The owner favors a rich detail
view. The precise fields remain [open for discussion](next.md).

## Development build · Q9.1 · Required inputs and optional lookup

Team selects the latest active document for each required earlier step
on the current route. It checks the bound role before preparing the packet.
Read-enabled roles receive guidance on local sources and conflicts. Roles
without read access receive instructions to request missing information.
These instructions do not grant access or enforce filesystem permissions.

Keep that selection
deterministic and role-specific. Include the goal, constraints, applicable
decisions and exact approved inputs without a separate model call.

Plan a shared lookup skill for missing details in project documentation,
ADRs, source files and optional OpenSpec artifacts. Respect the current
role's read permissions. If a source conflicts with an approved input,
surface the discrepancy before relying on it. Record the skill decision
before adding it to the shared catalog.

## Development build · Q9.2 · The Architect assembles OpenSpec changes

Enable OpenSpec in the editable chat draft or Manage team. The Architect
submits proposal and specs as one reviewable document before design.
The worker checks the requirement and acceptance ID sets. The checklist
must reference all automated test scenarios. Reviewers assess the meaning
of the content. The package stays in the journal for manual application.

Keep OpenSpec optional. When a workflow uses it, the Architect assembles
the package from approved inputs available in that workflow. A separate
Product Owner brief is not required merely to create a proposal. If a
required decision is missing, request it before drafting the affected
section. Preserve agreed scope, requirement IDs and acceptance criteria.

Under the [existing ownership rules](../../../integrations/openspec/README.md#artifact-ownership-and-handoff),
the Architect prepares the proposal, specs and design. QA Planner authors
and updates `test-plan.md`. The Architect reads the approved plan to
complete `tasks.md` without rewriting the plan. Package
ownership alone grants no permission to write repository files.

## Pilot · Q10 · GitHub actions in workflows and chat

The [operator guide](../../../plugins/pi-roam/team/README.md#task-queue-and-optional-actions)
covers separate write grants, owner confirmation, labels, assignments,
comments and issue creation. A session ledger tracks receipt status and
action history separately from execution. The live interface excludes
publication, closure and merge. The adapter exercises publication with
disposable remotes only.

Use the same project connection and repository permissions for both
entry points. The orchestrator interprets intent and AgentCraft checks
the requested operation against the owner's grants.

- **Workflow.** Configure actions per project, workflow and milestone.
  Show the applicable actions before launch. Examples include assigning
  an issue and applying a project label at start, creating a branch before
  edits and opening a linked pull request after required checks. Keep
  publication, merge and issue closure separate. Merge is off by default
  and requires its own grant.
- **Standalone chat.** A request to create an issue, change a label or
  post a comment performs only the requested action. Return the result
  and a link. Do not start a workflow, register specialists, create a
  branch or advance an existing task. Ask when the target or intended
  action is unclear. Starting work on an issue is a separate intent.

Record each action against its repository and target. Reconcile uncertain
results before retrying to avoid duplicate issues and comments.

## Q13 · Full-cycle delivery

Keep the full cycle available from one request with a scope preview
and the required permissions and approvals at each transition.
[Standalone release planning](../../backlog.md#wf-01--planning) is deferred.
Planning steps inside the full cycle remain part of the pilot.

## Agreed scope · Q14 · Owner-prepared projects

The owner prepares the repository, initial commit, working tree, build
and test commands and trusted runner. AgentCraft checks readiness before
dispatching the Developer and reports missing prerequisites. A recheck
must leave project files and Git history untouched. Planning remains
available without this setup. Automatic Bootstrap is [deferred](../../backlog.md).

## Development build · Q15 · Runner diagnostics and setup guide

The [worked example](../../../plugins/pi-roam/team/README.md#worked-example-for-a-disposable-rounding-project)
uses a local remote and an isolated worktree. When implementation
is blocked for setup, a successful recheck previews the branch, base
and allowed files. An explicit owner action authorizes the checked
policy. The worker verifies the policy digest and worktree again.
For a project ready at launch, Start still authorizes the displayed
scope. No automatic setup is performed.

Retain the existing JSON policy and trusted external verifier. Provide
step-by-step setup instructions with a worked example. When a readiness
check fails, identify the missing or invalid prerequisite, explain how
to correct it and show how to recheck. Configuration editing in Manage
Team is deferred.

## Upgrade expectations

Opening a 1.1.4 session must not grant write access or start a role.
Preserve decisions and history. For the blocked EstBot session, show
the approved plan and require an explicit choice. Test recovery on an
isolated copy before changing the live installation.

See [open decisions](next.md) and the [verification plan](tests.md).
