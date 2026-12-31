# AgentCraft Team

Target Pi Roam 1.12.0.

The worker passed disposable server checks. Manual web verification remains open. Use a test session with
a project location, an editor account and the official scripted provider.
Do not install the historic Profiles demo alongside the team plugin.

## Operating the team

1. Open a session and choose **AgentCraft: Manage team** or the **Manage team**
   header button. Refresh to load the catalog and any saved instances.
2. Keep all seven roles selected or choose a subset. Creating the team disables
   Home and Project skill discovery in this session, including its main agent.
   This change can survive a failed registration and persists after archive.
   To undo it, review this session's Skills settings and restore the prior switches.
3. Choose **Create or add selected roles**. Check the runtime section for the
   actual folder, model, thinking, tools and additional callable tools. An
   existing compatible selection reuses its conversations. Deselecting a role
   leaves existing instances active. Archive to remove one.
4. Type a task and choose **Send task** for one ready member. Refresh to see the
   last answer. Sending again keeps history. Stop interrupts work. Archive
   requires confirmation. Refresh after restarting the worker. Compare IDs.
5. For a different role or a reduced grant, archive the previous instance and
   register a fresh one. A settings mismatch blocks AgentCraft dispatch. After
   an interrupted registration, open the panel to reconcile pending entries.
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
