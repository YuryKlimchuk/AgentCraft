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

The management RPC is version 3. Install matching web and worker facets.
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

## Installing 1.1.0 in a disposable profile

1. Stop outstanding work. Save the previous bundle and a consistent offline
   copy of the disposable server and worker data, including the private
   .agentcraft-team directory in the worker account's home. Keep these private.
2. Place the complete generated folder as agentcraft-team directly in the
   disposable server's user plugin root. Keep previous versions outside that
   root. Do not copy the repository, development dependencies or demo there.
3. In Plugins apply the change, enable AgentCraft Team and reopen the test
   session. Check 1.1.0 in plugin.json and the dialog. Refresh must
   succeed with the matching worker. Never load both versions at once.
4. For rollback stop the disposable server and restore the old bundle and
   matching pre-upgrade data together. Restart and check IDs before sending.
   An older worker cannot read v2. The internal bindings backup alone does
   not roll back conversations or the project journal. Preserve newer data
   separately for reconciliation. No in-place downgrade is provided.

## Project execution preview

Use one trusted local test project and one session. Set Home and Project
Skills off locally. Archive any manual team first. In the session header open
Manage team, then Project execution and Load project. The first editor who
starts work claims the project. Its ID is the immediate parent workspace.
Another session sees the owning session ID for that person. Open that session
to continue. Only its owner can inspect or change the execution record.
The worker uses a private directory on one server with atomic hard links.
It stores task content, answers and artifacts. Protect this account and keep
credentials out of prompts and documents. Common credential patterns are
rejected. This does not detect every secret or isolate native file access.

Ask the main agent to use agentcraft_propose_task to draft a goal, criteria
and workflow. Refresh, load the project and choose Use main agent draft.
Review the fields, choose the mode, then Start task. A draft grants no
authority. SUPERVISED waits for your answer and grounds. AUTONOMOUS can
delegate one exact requirements question with ordered options and an owner
rule. The main conversation selects an option and records its reasoning.
Other questions block for the owner. Sponsor approvals stay personal.

Use Check result / advance to collect an answer and start each following
step. Continue while open polls until the next question or blocker. Closing
the dialog ends polling. Keep this session dedicated to the task. Native messages do not record
decisions. Use Pause to interrupt work, Resume to restore the previous
state or Cancel task to stop permanently. After restart use Load project.
A stopped submission may require reconciliation. Do not resend an unknown
operation. Inspect Decisions and evidence and Completion report. The next
task retires a completed managed generation. It cannot adopt a manual one.

The default build stops coding flows before implementation because it has
no trusted verifier or worktree policy. Documentation and research hand
off to humans. GitHub publishing, unattended batch execution and merge are
unavailable in the dialog. The test build supplies an isolated local
repository and synthetic verifier. Never use that fixture as a project
verification policy. A green document check covers structure only.
