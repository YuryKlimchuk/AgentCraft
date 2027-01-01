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

## Installing 1.1.4 in a disposable profile

1. Stop outstanding work. Save the previous bundle and a consistent offline
   copy of the disposable server and worker data, including the private
   .agentcraft-team directory in the worker account's home. Keep these private.
2. Place the complete generated folder as agentcraft-team directly in the
   disposable server's user plugin root. Keep previous versions outside that
   root. Do not copy the repository, development dependencies or demo there.
3. In Plugins apply the change, enable AgentCraft Team and reopen the test
   session. Check 1.1.4 in plugin.json and the dialog. Refresh must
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

GitHub actions, unattended batch execution and merge remain disabled in
Manage team. A PR cannot substitute for personal approval. Review begins
with a single verdict on line one. QA ends with the Exit criteria heading
and one verdict line. Contradictions require rework.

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
