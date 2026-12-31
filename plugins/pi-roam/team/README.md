# AgentCraft Team

Target Pi Roam 1.12.0.

Disposable worker and headless browser checks cover the dialog. Manual review remains open. Use a test session with
a project location, an editor account and the official scripted provider.
Do not install the historic Profiles demo alongside the team plugin.

## Operating the team

1. Open a session and choose **AgentCraft: Manage team** or the **Manage team**
   header button. Refresh to load the catalog and any saved instances.
2. Keep all seven roles selected or choose a subset. Creating the team disables
   Home and Project skill discovery in this session, including its main agent.
   The server validates selections before the dialog changes Skills and again
   on create. After a failure, refresh first. When nobody remains active and
   the switches are still off from this attempt, follow the dialog's recovery
   instructions. Remove a new session override to resume inheritance, or
   restore the previous local values. Keep both switches off on partial success.
   After ordinary archive, restore settings manually. Check for other edits first.
3. Choose **Create or add selected roles**. Check the runtime section for the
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

Use an object keyed by selected role IDs. An empty object uses the packaged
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

The management RPC is version 2. Install matching web and worker facets.
Use fresh test sessions. The bindings document requires JSON schema version 1.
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
