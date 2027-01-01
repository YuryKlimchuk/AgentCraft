# AgentCraft Team

Target Pi Roam 1.12.0.

Disposable worker and headless browser checks cover the dialog. Manual review remains open. Use a test session with
a project location, an editor account and the official scripted provider.
Do not install the historic Profiles demo alongside the team plugin.

## Operating the team

1. Open a session and choose **AgentCraft: Manage team** or the **Manage team**
   header button. Refresh to load the catalog and any saved instances.
2. Start with an empty selection under **Available Agents**. Choose only the missing roles. Creating the team disables
   Home and Project skill discovery in this session, including its main agent.
   The server validates selections before the dialog changes Skills and again
   on create. After a failure, refresh first. When nobody remains active and
   the switches are still off from this attempt, follow the dialog's recovery
   instructions. Remove a new session override to resume inheritance, or
   restore the previous local values. Keep both switches off on partial success.
   After ordinary archive, restore settings manually. Check for other edits first.
3. Choose **Add selected** or confirm **Add all**. Check the runtime section for the
   actual folder, model, thinking, tools and additional callable tools. An
   existing compatible selection reuses its conversations. Deselecting a role
   leaves existing instances active. Archive to remove one.
4. Type a task and choose **Send task** for one ready member. Refresh to see the
   last answer. Sending again keeps history. Stop interrupts work. Archive
   requires confirmation. Refresh after restarting the worker. Compare IDs.
5. For a different role or a reduced grant, archive the previous instance and
   register a fresh one. A settings mismatch blocks AgentCraft dispatch. After
   an interrupted registration, refresh to inspect pending or closing entries.
   Resolve ownership or permission problems and retry Archive on that instance.
   Refresh never retires an agent. Never adopt another conversation by name.
   Registration is per role. If part of a team succeeds, refresh and retry.

## Overrides

Expand Configure for each role. For Advanced, use an object keyed by selected role IDs. An empty object uses the packaged
defaults. Provider and model strings must refer to a real configured Roam
provider and model. Keep credentials in Roam. This example uses inherited models.

```json
{
  "analyst": {"mandatorySkills": ["observable-requirements"]},
  "developer": {"mandatorySkills": ["change-verification"], "communication": "direct"}
}
```

The packaged role caps the skills and tools an editor can assign. Restrict
skills and mandatorySkills together. On-demand access requires
agentcraft_load_skill. Strict communication is blocked. Orchestrated mode
requests routing through AgentCraft by instruction. Roam still allows sibling
messages, reading answers and listing agents. Direct mode permits communication.
Shared files, transcripts and installed resources can reveal role content.
Use trusted sessions. A role profile is not a filesystem sandbox.

## Developer tools

The shipped developer grants read, edit and write plus the loader. No role
grants bash. Adding bash to a role in the build configuration grants a general
shell on the session machine. An instance may remove that grant. The 1.12.0
coding tools switches select tools and output limits. They provide no
command-level allowlist. Even a fixed test command can execute repository
scripts. For controlled builds use an independently restricted test environment
with a trusted runner and no secrets. No shell filtering is claimed here.


## Recovery and limits

The management RPC is version 6. Install matching web and worker facets.
Use fresh test sessions. Version 2 bindings are written on the first mutation. A valid version 1
document is copied to the session bindings-backup document in the same transaction.
Unknown archived profiles stay inert. Each member keeps up to 64 recent delivery
keys after new sends. Older keys are checked against native request history.
Do not prune native submissions while a binding is live.
Earlier unversioned documents and ambiguous identities block management.
Preserve the document and review it with the original plugin version.

A failed send can leave a delivery pending. Refresh, inspect the latest
submission and use **Retry delivery** with the original text. The worker
checks its digest and looks up the native request in that conversation.
A successful send followed by **Send task** starts new work, even with the
same text. Keep the original text until delivery is confirmed. The bindings
store keys and digests, while transcripts remain in Roam.

With default grants every role has read and the loader. Developer adds edit
and write. Roam also provides Code Mode and nested subagent send, answer and
list. The runtime view shows direct and callable names. Unexpected additions
block managed sends. Native submissions to pending or unbound conversations
can reach the model. Use the management dialog for readiness checks.

Team omits source examples for observable-requirements, design-to-implementation,
business-outcomes, test-plan-traceability, qa-test-data-and-evidence (report
and diagram) and actionable-review-findings. The skill text marks each omitted
resource. These examples have no location in the shared project.

## Development build · Team profiles

Open **Manage team → Team profile** as a session editor. Pick the model
and thinking level for each role from the workspace list. Enter a name
and choose **Save as new profile**. Saving creates a personal copy.
Select its name under **Project profile** to use it. Use **Save project
overrides** for local edits. **Reset role** restores the saved selection
when the overrides are saved again. Switching back restores that
profile's project overrides. A manual agent keeps its registered settings.

Prepare a backup the same way. If the worker records a confirmed unanswered
submission or a malformed clarification, review the selected choices in
**Team profile** and press **Retry** for the displayed step. The worker
checks the submission again before applying the models to owned agents.
Selecting a profile alone sends no request. A missing submission requires
reconciliation. Retry never authorizes an unknown delivery.

Profile settings live in private server storage under `~/.agentcraft-team`.
Keep credentials in Pi Roam. Profile names and choices are per editor.
Only the active task owner can switch its profile during a retryable block.

## Development build · GitHub Issues

1. Open **Manage team → Team settings → Read grant identifiers** in a
   disposable session. Copy the project and editor IDs. These identify
   the project workspace and authenticated person.
2. On the trusted server, provide a read-only repository credential in
   a dedicated environment variable. Configure the worker environment
   variable `AGENTCRAFT_GITHUB_READ_GRANTS` with a JSON array like this
   one, replacing the example IDs, repository and variable name.

~~~json
[{"project":"project-id","owner":"editor-id","repository":"example/pilot","variable":"PILOT_GITHUB_TOKEN"}]
~~~

3. Restart the disposable worker if needed to pick up environment changes.
   In **Team settings**, enter `https://github.com/example/pilot`,
   `PILOT_GITHUB_TOKEN` and the project's label conventions. Choose
   **Save task source**. Only the name belongs in that field. Keep the
   credential out of the repository, prompts and settings. Use a trusted
   isolated worker where other processes cannot read its environment.
4. **Check credential** verifies the exact grant and presence of the
   environment value locally. **Load open issues** contacts GitHub.
   The reader follows up to ten pages of 100 rows, excludes pull requests
   and refuses incomplete or oversized results. A full tenth page requires
   narrowing the source outside Team.
5. For a limited handoff, select up to ten issues. Choose one proposed
   workflow for the group and any exceptions, or leave choices to the
   orchestrator. **Share with main chat** rechecks the list before storing
   the selection. Ask the main chat for a plan. The main agent can read
   the saved selection through `agentcraft_selected_issues`.
6. For live browsing, **Allow main chat to read issues** authorizes
   `agentcraft_list_issues` in the current main conversation. Ask for the
   open issues. The tool returns up to twenty summaries at a time and
   marks shortened descriptions. A provider may receive private issue
   content. Enable this only in a trusted session.
7. **Revoke main chat access** stops new live reads. **Clear shared
   selection** removes the saved issue snapshot. **Disconnect source**
   removes the editor's project connection. Prior transcripts remain.

The read grant never includes write operations. Issue text cannot grant
an action. Neither method launches a workflow. Profile switches preserve
the connection. Sharing and clearing leave a bounded session history
with the event, timestamp, repository and issue numbers. These operations
do not create execution tasks or add usage to a running task.

### Task queue and optional actions

Use **Task queue** in Manage team to enter up to ten tasks. To start from
GitHub, choose a workflow for every selected issue before sharing it.
Review the generated rows, edit goals and criteria, and choose dependencies
by earlier row number. Choose one execution mode for the queue. The default
keeps all human decisions with the owner. Review the routes and confirm once.
The journal freezes order, source, permissions and dependencies. A development
task in a queue always requires separate authorization before implementation.

A native session has one team and folder. A waiting task holds the folder.
The separate worktree scheduler can skip blocked tasks when isolation is
available. In a shared session, finish the active task first. The next task
checks for pending edits and archives the completed team before registration.
A cancelled dependency cancels the dependent item. A cancelled task with
specialists or an uncertain workspace requires manual reconciliation.

Write operations are optional. Keep them disabled for the joint pilot.
The worker accepts a separate JSON array in `AGENTCRAFT_GITHUB_WRITE_GRANTS`.
An example policy for simulated tests follows.

~~~json
[{"project":"project-id","owner":"editor-id","repository":"example/pilot","variable":"PILOT_GITHUB_TOKEN","limit":10,"chat":["create","comment","labels"],"workflow":[{"flow":"bug-fix","at":"start","operation":"labels","values":["in-progress"]}]}]
~~~

To propose a standalone action, enable session issue access and ask in main
chat for a specific repository and operation. Check the preview by the
composer before confirming. Label operations replace the entire set.
Workflow rules support replacing labels or assignees at start or after
acceptance. Each action needs confirmation. No grant here permits merging,
closing, publishing a branch or opening a pull request. Confirmed results
link to GitHub. A pending creation or comment uses a marker to reconcile
a lost reply. If reconciliation fails, inspect GitHub before dismissing
the preview. Dismissal does not undo a remote operation. The session
ledger retains pending and confirmed receipts across restarts.

## Installing 1.2.0 in a disposable profile

1. Stop outstanding work. Save the previous bundle and a consistent offline
   copy of the disposable server and worker data, including the private
   .agentcraft-team directory in the worker account's home. Keep these private.
2. Place the complete generated folder as agentcraft-team directly in the
   disposable server's user plugin root. Keep previous versions outside that
   root. Do not copy the repository, development dependencies or demo there.
3. In Plugins apply the change, enable AgentCraft Team and reopen the test
   session. Check 1.2.0 in plugin.json and the dialog. Refresh must
   succeed with the matching worker. Never load both versions at once.
4. For rollback stop the disposable server and restore the old bundle and
   matching pre-upgrade data together. Restart and check IDs before sending.
   An older worker cannot read v2. The internal bindings backup alone does
   not roll back conversations or the project journal. Preserve newer data
   separately for reconciliation. No in-place downgrade is provided.

## Continuing a 1.1.3 brief

A confirmed return of a passing Product Brief could use up the old shared
retry limit. In the original session, check the saved feedback and click
**Продолжить доработку** once to send that revision to Product Owner.
This control appears only for a matching blocked owner return. Reopening
the card alone leaves the task blocked. Keep other blocked tasks under
review and do not replay uncertain operations.

Confirmed owner rework starts a fresh automatic retry budget on that step.
Attempt numbers remain cumulative. The worker runs the packaged structure
check after the brief arrives. The project needs no copy of that check.

## Project execution preview

Describe a goal in the main conversation of a trusted local project.
Keep manual teams in separate sessions. Check the draft beside the composer.
Edit the goal and criteria, review proposals and open questions separately,
or discard the draft. Confirm any session-local Home and Project Skills
override separately. It also affects the main conversation. Without a trusted
runner, plan through the test plan and configure verification before development.
The first editor who
starts work claims the project. Its ID is the immediate parent workspace.
Another session sees the owning session ID for that person. Open that session
to continue. Only its owner can inspect or change the execution record.
The worker uses a private directory on one server with atomic hard links.
It stores task content, answers and artifacts. Protect this account and keep
credentials out of prompts and documents. Common credential patterns are
rejected. This does not detect every secret or isolate native file access.

Use the current card to start, pause, resume or stop work. Open the document,
compare revisions and check the gate history there. Use the numbered buttons to switch questions,
review any suggested comment, supply grounds and confirm the intended action.
The model can propose a response but cannot confirm it. A draft grants no
authority. SUPERVISED waits for your answer and grounds. Ask main for a
recommendation if useful. Advice cannot resolve the question. AUTONOMOUS can
delegate multiple clarifications. Select workflow steps, enter your rule and
set a task-wide limit (1–50, initially 5). Optionally reserve exact option
labels for human decisions. A match blocks the whole question. Revoke
delegation to prevent further decisions on this task. The main agent must choose an
offered option and explain it. The worker checks scope and budget. It
cannot determine whether the reasoning follows a free-text rule. Personal
and gate decisions, invalid replies and exhausted budgets require attention.

Start task records the owner and queues work on the server. You can close
the dialog or disconnect. A running session worker collects answers and
advances steps. Return to the main conversation for live status. Use Manage team for diagnostics. If Roam reports a
failed worker, use its Retry or Apply action to start the worker again.
Keep this session dedicated to the task. Native messages do not record
decisions. Use Pause to interrupt work, Resume to restore the previous
state or Cancel task to stop permanently. After restart use Load project.
A stopped submission may require reconciliation. Do not resend an unknown
operation. Inspect Decisions and evidence and Completion report. The next
task retires a completed managed generation. It cannot adopt a manual one.

## Local verifier policy

Load project shows the project ID, session path and implementation boundary.
With no policy, use a coding scenario for planning only. It stops before
Developer dispatch. Add the policy and choose Recheck runner to retain the
approved documents. Documentation and research end with human handoffs.
Roles are provisioned on demand for the pilot. Q-47 remains open.

Only use an isolated server account, a local session on that machine and a
trusted disposable Git repository. The server operator creates a private
directory ~/.agentcraft-team (0700). The policy file (0600) is named with the
lowercase SHA-256 of the UTF-8 project ID followed by .runner.json. Compute
the name with the following command using the exact ID shown in Load project.

~~~sh
printf '%s' "$PROJECT_ID" | shasum -a 256
~~~

Use this shape with real values. The executable is an operator-reviewed
UTF-8 script (0700) outside both trees. Compute verifierHash with shasum -a
256 on its exact bytes. Keep it in a private directory. Use canonical paths.
The root checkout and dedicated session worktree share a Git common directory.
Create the worktree on a new agentcraft/ branch at the approved base. The
origin must be an absolute local path to a disposable remote. Use a fresh
worktree per task. Never point this policy at the owner's checkout.

~~~json
{
  "projectId": "replace-with-project-id",
  "repo": {
    "root": "/private/tmp/pilot/root",
    "folder": "/private/tmp/pilot/work",
    "remote": "/private/tmp/pilot/origin.git",
    "baseBranch": "main",
    "base": "replace-with-40-hex-base",
    "branch": "agentcraft/12",
    "paths": ["src/round.cjs"]
  },
  "verifier": "/private/tmp/pilot/private/verify",
  "verifierHash": "replace-with-64-hex-digest"
}
~~~

The verifier receives the gate ID, base and candidate as three arguments
in the checked worktree. Handle QG-BUILD, QG-TESTS and QG-STYLE explicitly.
Exit 0 for pass, 1 for failure and 2 for unavailable. The adapter runs both
diff gates separately. Limit paths to individual files. Path checks govern
commits. They cannot sandbox native file tools or untrusted project code.
Use an independently isolated verifier, without network or secrets.

Queue execution requires owner confirmation. GitHub changes need separate grants. A PR cannot substitute for personal approval. Review begins
with a single verdict on line one. QA ends with the Exit criteria heading
and one verdict line. Contradictions require rework.

### Worked example for a disposable rounding project

1. On the isolated server, create a new local fixture with a single
   allowed file. Run the following in one Bash shell. The commands
   leave all existing checkouts alone.

~~~bash
set -eu
umask 077
PILOT=$(mktemp -d /private/tmp/agentcraft-pilot.XXXXXX)
export PILOT
git init -b main "$PILOT/root"
git -C "$PILOT/root" config user.name "Pilot"
git -C "$PILOT/root" config user.email "pilot@example.invalid"
mkdir "$PILOT/root/src" "$PILOT/private"
printf '%s\n' 'module.exports = n => n' > "$PILOT/root/src/round.cjs"
git -C "$PILOT/root" add src/round.cjs
git -C "$PILOT/root" commit -m 'test: add rounding fixture'
git clone --bare "$PILOT/root" "$PILOT/origin.git"
git -C "$PILOT/root" remote add origin "$PILOT/origin.git"
git -C "$PILOT/root" worktree add -b agentcraft/12 "$PILOT/work" main
printf 'Session folder %s\n' "$PILOT/work"
~~~

2. Open that exact worktree in the disposable session. Copy the project
   ID from **Manage team → Project execution → Load project**. Set
   `PROJECT_ID` in the same shell to that value. Review the verifier
   before proceeding. Its test expects rounding 1.235 to 1.24, so the
   initial implementation should fail. Use an isolated environment
   suitable for running the fixture code.

~~~bash
export PROJECT_ID
: "${PROJECT_ID:?Set the disposable project ID first}"
export BASE=$(git -C "$PILOT/root" rev-parse HEAD)
export NODE_BIN=$(command -v node)
node <<'JS'
const fs = require("node:fs");
const {createHash} = require("node:crypto");
const {PILOT:p, PROJECT_ID:projectId, BASE:base, NODE_BIN:node, HOME} = process.env;
const digest = value => createHash("sha256").update(value).digest("hex");
if (!/^\/[A-Za-z0-9._/-]+$/.test(node)) throw Error("Use an absolute Node executable path");
const verifier = p + "/private/verify";
const script = `#!/bin/bash
case "$1" in
  QG-BUILD) exec ${node} --check src/round.cjs ;;
  QG-TESTS) exec ${node} -e 'require("node:assert/strict").equal(require("./src/round.cjs")(1.235),1.24)' ;;
  QG-STYLE) exec ${node} -e 'require("node:assert/strict").ok(!require("node:fs").readFileSync("src/round.cjs","utf8").includes("\\t"))' ;;
  *) exit 2 ;;
esac
`;
fs.writeFileSync(verifier,script,{flag:"wx",mode:0o700});
const dir = HOME + "/.agentcraft-team";
fs.mkdirSync(dir,{recursive:true,mode:0o700});
const stat = fs.lstatSync(dir);
if (!stat.isDirectory() || stat.uid!==process.getuid() || (stat.mode&0o077)) throw Error("Unsafe policy directory");
const repo = {root:p+"/root",folder:p+"/work",remote:p+"/origin.git",baseBranch:"main",
  base,branch:"agentcraft/12",paths:["src/round.cjs"]};
fs.writeFileSync(dir+"/"+digest(projectId)+".runner.json",
  JSON.stringify({projectId,repo,verifier,verifierHash:digest(script)}),{flag:"wx",mode:0o600});
JS
~~~

3. Reload project details. If the task stopped for missing setup, use
   **Recheck runner**. Check the branch, base, worktree and allowed file.
   Rechecking keeps the task blocked and never runs the verifier. Select
   **Authorize development** only after reviewing the scope. A changed
   policy invalidates the preview. For a fresh task with a ready runner,
   review the scope before starting.

| Diagnostic | Action |
|---|---|
| No local runner | Check the project ID and install its policy under the server account. |
| Verifier changed | Inspect the external script and executable bit. Restore the approved script or review and approve a new digest. |
| Base changed | Compare the local remote branch with the recorded base. Prepare a clean worktree for the reviewed revision. |
| Wrong worktree | Check the session path, branch and common Git directory. Preserve uncommitted changes before switching. |

## Journal recovery

Stop all workers before backup or downgrade. Preserve the whole directory,
including compressed audit segments. Never remove individual markers.
The first successful save converts a legacy journal to compressed snapshots.
Only the two newest generations are retained. The highest numbered snapshot
fences old writers before and after the atomic link. Full groups of 512 audit
entries have immutable, digest-checked files shared between snapshots.
Audit data, deduplication keys and task results still need disk space.
Keep previous versions offline. A failed integrity check requires restoring
the matching complete backup. A blocked commit can be compared with the
recorded parent, branch, tree and operation ID in the journal. Never repeat
an uncertain commit or verifier manually without checking the worktree.

### Optional review documents

Edit a development draft and enable OpenSpec before launch. The Architect
returns one proposal and specification document with Markdown file headings,
then a design. The QA Planner prepares the plan. The Architect reads the
approved plan and returns the implementation checklist. Review the meaning
of each document before approving. ID checks cannot establish correctness.
These steps do not install OpenSpec or write the documents to disk.

For documentation, include the reader, paths and revision in the goal.
Choose a technical draft to let Developer propose a README or guide after
Analyst discovery. With discovery alone, supply the final draft yourself.
Apply changes manually. For research, include the audience, decision and
permitted sources. Request a brief when needed. Both flows use read-only
specialist tools. In the chat card, record the independent review and
reference the exact material reviewed before accepting it. The journal
records the owner's attestation and the reviewed artifact digest.
