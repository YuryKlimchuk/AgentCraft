# AgentCraft 2.0 — Team Management

**Conditional GO · Implementation under verification · 2026-12-31**

[ADR-0025](decisions/ADR-0025-team-management.md) records accepted decisions 18–36.
See [Phase 1 verification](phase-1-verification.md) for implementation status. The historical [Worker PoC](../plugins/pi-roam/POC.md)
at `1b4b9a1` provides two profiles, a name-based trusted-parent demonstration
and disposable SDK experiments. Its 12 server tests and 3 package checks passed.
Those results do not certify a production implementation.

## Product and scope

Install one Pi Roam 1.12.0 add-on. In an existing project session, a person selects
roles and requests a team. AgentCraft registers them without a model decision.
The person can inspect the resulting team before sending any task. Roam provides
the model runtime, session store, history, tools and interface. AgentCraft owns
role selection, binding, policy and the lifecycle of the team it created.

MVP cardinality is one active team per managed session and one active
instance per selected role. Adding roles is additive. A new task may reuse the
team. A user who needs separate histories can archive it and request a new
generation. All roles use the session's project machine and folder. Installation,
opening a session and reading the catalog create no agents.

## Verified inventory

The feature tree contains **7 contracts, 7 corresponding Pi adapters and 36
distinct SKILL.md files**. All 36 names resolve, each assigned once. This
inventory is a review snapshot. Build from the original files each time.

| Stable ID | Count | Assigned skill IDs |
|---|---:|---|
| [analyst](../agents/analyst.md) | 4 | current-behaviour-analysis, requirements-clarification, observable-requirements, requirement-traceability |
| [architect](../agents/architect.md) | 5 | architecture-baseline, domain-boundary-design, architecture-decisions, spring-runtime-design, design-to-implementation |
| [code-reviewer](../agents/code-reviewer.md) | 4 | review-change-in-context, java-code-maintainability-review, spring-domain-boundary-review, actionable-review-findings |
| [developer](../agents/developer.md) | 11 | implementation-slices, plan-driven-tests, change-verification, java-readable-code, spring-module-boundaries, spring-data-persistence, spring-boot-test-slices, ddd-context-contracts, ddd-aggregates-and-invariants, ddd-domain-events, ddd-aggregate-persistence |
| [product-owner](../agents/product-owner.md) | 4 | product-discovery-interview, market-evidence, mvp-tradeoffs, business-outcomes |
| [qa-planner](../agents/qa-planner.md) | 4 | risk-based-test-planning, observable-test-scenarios, spring-test-level-selection, test-plan-traceability |
| [qa-tester](../agents/qa-tester.md) | 4 | qa-scenario-execution, qa-test-data-and-evidence, qa-visual-verification, qa-defect-reporting |

Read the ID, summary, title, access and contract body from the core. Read assignment
names from Pi adapters, and name, description and body from skill Markdown. Use
the description as the initial applicability guidance where it already describes
when to use the skill. Allow explicit per-skill guidance and display labels in the
add-on. Reject missing applicability text, malformed frontmatter, duplicate IDs,
unknown references, unsafe paths and unsupported schema versions at build time.
Never modify core assets to satisfy an SDK field.

All seven existing adapters request high thinking. Their tool names include
platform-specific commands such as grep, find and ls. Validate against Roam's
actual capabilities. Mapping an unavailable read operation to shell execution
would expand authority and requires explicit review.

## Product layout and configuration

The product lives in `plugins/pi-roam/`. The original top-level facet remains
a two-role regression fixture. Only install the output of `package-team.ts`.

- `build.ts` reads portable assets and Pi assignments.
- `team/config.json`, `team/schema.ts` and `team/instructions.md` define the shipped team.
- `team/domain.ts` validates grants, resolves instance settings and renders prompts.
- `team/roam.ts` isolates native state, registration, submissions and recovery.
- `team/plugin.ts` declares the management contract. `team/worker.ts` serves it
  and contributes the loader, owner task and prompt. `team/web.tsx` hosts the dialog.
- `test/team.*.ts` cover policies, packaging and installed session management.
- `dist-team/` is generated and contains an embedded catalog and two JSON schemas.

The [shipped definitions](../plugins/pi-roam/team/config.json) inherit the
selected session provider, model and thinking. Add-on defaults are merged
before per-role policy. Instance overrides apply last. Lists replace lists.
A session editor can narrow assignments and tools and choose mandatory skills
within that subset. Deploy a new definition to expand the upper bound.
Example instance overrides in the management dialog follow.

```json
{
  "analyst": {"mandatorySkills":["observable-requirements"],"thinking":"high"},
  "developer": {"mandatorySkills":["change-verification"],"tools":["read","write","edit","agentcraft_load_skill"]}
}
```

Adding a role requires a contract, a Pi assignment file, referenced skill
Markdown and a versioned JSON entry. A role can select a custom instructions
file by basename. Rebuild the package. Changes to resolved resources change
the revision. Archive and create again to change a profile or reduce access.
No history is copied. Existing transcripts remain subject to Roam permissions.

## Registration, authority and restart

### State and invariants

| Record | Key | Minimal data |
|---|---|---|
| Definition | role ID and version | immutable resolved policy and resource references |
| Team | runtime session ID and generation | team ID, project location and members |
| Instance | runtime session ID and conversation ID | team generation, role ID, revision, owner task ID where present, state and active submission ID |
| Submission | native submission ID | native status and result reference, retry-safe request ID |

Use a versioned session document using the worker SDK's Durable document
facilities. Use an atomic session transaction to reserve a role and create its
conversation and pending binding where supported. Verify transaction and
migration semantics first. If atomic creation is unavailable, persist the
reservation before creation and reconcile by durable ID. Never recover by
matching a display name. No external database, state file or duplicate transcript.

### Create and bind

1. Authenticate a human session command or a trusted internal AgentCraft call.
   Resolve the current worker session, applicable permissions, selected definitions,
   shared folder and capabilities before mutation. Reject unauthorized or stale
   requests. An unmanaged session gets no policy changes.
2. On explicit opt-in, apply a session-only native skill override and verify its
   effective state. Warn that switches persist until manually changed.
   Stop if the session lacks authority. Do not edit global or project defaults.
3. Reserve each role once for this team generation. Serialize competing requests
   by durable key. Return a compatible active instance on retry. For a partial
   failure, preserve existing agents and report per-role errors. Retry only
   incomplete roles. Never take over an unrelated agent with a matching name.
4. Use the tested task-owned path by default. Create a background
   owner task under the main conversation, then its Durable conversation. Store
   the trusted ID pair and pinned revision before publishing the native row.
   Record a pending binding that cannot authorize a load or a task.
5. With the session agent's spawn permission call addAgent with a unique label,
   resolved model choice and explicit tools. Await the settings row and harness
   readiness, compare effective location, settings and grants, then activate
   the binding. Block AgentCraft dispatch before readiness. Native submissions during provisioning can reach the provider. The generation hook can
   replace request messages but has no explicit veto result.
6. Only a separate send operation submits work. Zero provider requests are
   permitted through registration. A model selects neither role nor recipient.

### Authorize and recover

For every request and tool call derive session identity from the worker and
conversation identity from the runtime API. Resolve only an active binding for
that pair and current generation. Verify the live row, archive state, session,
effective loader grant and pinned revision. Accept only the skill ID as input.
Missing, revoked, forged and foreign requests return the same content-free
denial. Keep ordinary unmanaged conversations untouched. Copies and forks
receive no binding automatically. No fallback to the PoC name lookup.

After worker restart, load and validate the session document before admitting
managed work. Reconcile native ownership, rows, settings, folder, archive
status and active submissions. Rebuild transient indexes and reattach to native
submissions by ID. Never resubmit blindly. Missing versions, ambiguous pending
records and conflicting changes become blocked with a repair reason. Do not
adopt orphaned rows. Release or retire only verified add-on-owned resources.
On archive revoke access first, stop runs, observe settlement, archive the row
and retain the minimal tombstone needed to prevent accidental reuse. Leave restoration of the session switches to the editor.

## Operations and user surface

| Operation | Behaviour |
|---|---|
| Catalog, list, status | Return available definitions separately from instances. Include generation, location, effective policy, native status and blocking reasons. |
| Create team, add role | Accept selected role IDs. Return existing compatible instances or register missing ones. Never dispatch implicitly. |
| Send, result | Submit to a ready instance with a stable request ID. Return submission ID and read the native answer or termination reason. Reject a second active request for the same instance in this iteration. |
| Stop instance or team | Abort only owned active work. Await settlement, preserve the binding for reuse and report per-agent outcomes. |
| Reuse | Submit to the same eligible conversation with retained history. Revalidate before dispatch. |
| Archive instance or team | Revoke, stop, archive and mark the generation closed. Repeating the operation is safe. Leave unrelated agents alone. |

Binding states are pending, ready, closing and archived. Native submission status and verification problems are reported separately. Results belong to submissions. Cancellation and errors remain
visible even when the instance returns to ready. Future lifecycle event points
are registration requested, bound, ready, submitted, completed, failed, stopped,
recovered and archived. Associate events with instance and submission references,
never full prompts or secrets. No telemetry service or exporter in Phase 1.

Use Roam's command menu for **AgentCraft: Manage team** with a role picker,
create/add, status, send, result, stop and archive actions. Reuse the native
Subagents bar and conversation tabs. The installed SDK exposes command and
useCommand through the web facet. Its built-in subagent command illustrates the
pattern. The Coding title bar also exposes the same dialog. Only an authorized person may manage the team.

## SDK boundary and release risks

Evidence comes from the installed 1.12.0 package and the PoC tests. Exported
paths below are relative to @earendil-works/pi-roam. A public export does not
guarantee equivalent behaviour on a later release.

| Area | Evidence and proposed boundary | Failure or verification gate |
|---|---|---|
| Identity and persistence | /v1/worker WorkerRuntime.session, defineDoc and Durable transactions. /v1/harness conversationKey. Test the session document independently. | Prove restart recovery, no inherited binding on fork, and isolation across sessions with identical numeric keys. |
| Registration | /v1/worker/harness SessionHarness, SessionSettings, ready and session objects. /v1 withTicks grants access to addAgent. R1 tested these through the official harness. | Raw creation alone did not register a row. A custom owner task is distinct from Roam's internal anchor, carrier and orphan cleanup. Do not import private sources. Test interrupted creation and native UI visibility. |
| Settings | R8 demonstrated model and thinking reverting after setTools. Apply via native agent settings and read back effective values. | Detect drift after every update and restart. Treat an unsupported explicit requirement as blocked pending decision 11. |
| Native skills | /v1/prompt SkillsKind and authorized session override. R4 used an owner in a disposable workspace. | Verify real command authority, settings restoration, active sessions and that a second session is unchanged. |
| Tools and messaging | R5 and R9 showed retained Code Mode, list and sibling send. Investigate the exported tool hook beforeTool and its block result for direct and nested calls. | Test send, answer, list, spawn, update and stop plus nested routes. Tool names and hook coverage are version-sensitive. No claim of enforcement until tested. |
| UI and configuration | /v1/web commands, native session views and settings. The PoC observed backing rows only. | Verify the command scope, caller authorization and visual result in a disposable instance. Block unsupported operations explicitly. |

The default orchestrated policy routes agent communication through AgentCraft.
Roam 1.12.0 keeps send, answer and list through Code Mode when any tools
are granted. Orchestrated routing is advisory. Direct permits messaging and
strict registration is refused. Show
requested and effective tools separately. Never silently broaden a grant.
Shared files remain a separate channel, including shell commands and readable
package resources. Strict filesystem isolation is outside this MVP.

## Delivery sequence

Each slice ends with a reviewable test. Stop at a failed capability gate.

1. Establish a disposable session command and authenticated worker call. Probe
   request gating, durable document transactions and nested messaging controls.
2. Validate and package all seven definitions and 36 skills. Check broken IDs,
   invalid overrides, independent versions and operation without the checkout.
3. Implement scoped settings, grants and native skill management. Prove a second
   unmanaged session retains its settings and prior behaviour.
4. Register selected roles with durable reservations and trusted bindings.
   Test simultaneous initialization, partial failures and zero model requests.
5. Render scoped prompts and enforce the loader. Verify mandatory text, lazy
   loading, cross-role denial, impersonation, archive and revocation.
6. Add submission, results, cancellation, reuse and team archive. Exercise
   restart at every transition and ensure no duplicate work or orphan adoption.
7. Connect the native menu and status view. Verify a person can create and
   inspect a team and see its conversations without SDK calls.
8. Run the full gate on the installed bundle. Update evidence and limitations
   before declaring completion. Preserve PoC tests as isolated historical
   fixtures where their name-based expectations conflict with trusted binding.

## Acceptance matrix

The [verification matrix](phase-1-verification.md) distinguishes worker and browser evidence.
The table below records the original test targets and historical baselines. Use testServer, testHarness, a scripted provider,
actual request inspection and filesystem effects. Keep unit tests separate.

| Required scenarios | Evidence needed | PoC baseline |
|---|---|---|
| 1–2 | Install, apply, restart and enumerate all seven definitions and 36 packaged skills without source access. | R10 verified two roles. |
| 3–4 | Create analyst and developer through the authorized product command. Count zero provider calls before submit. | R1 verified lower-level creation. |
| 5–7 | Inspect both first requests for role-specific contracts, metadata and mandatory text with distinct markers. | R2 and R3 covered on-demand profiles only. |
| 8–10 | Load own skill, deny foreign access and forged IDs, rename or duplicate native labels, check missing and archived bindings. | R6 used a trusted parent. |
| 11–12 | Test direct and nested grants, forbidden messages, simultaneous callbacks and identical effective working folders. | R5, R7 and R9 demonstrate controls and exposure. |
| 13–14 | Reuse existing keys and repeat concurrent initialization with no duplicate active instance. | R7 verified reuse only. |
| 15–16 | Stop and archive at both scopes, restart mid-operation and recover bindings and submissions without replay. | R1 tested cancellation and archive. |
| 17–18 | Apply settings, change tools, restart, compare effective values and preserve shared workspace instructions. | R8 and R3 establish baseline behaviour. |
| 19–20 | Run managed and unmanaged sessions side by side, remove permissions or facilities and verify safe failure without unrelated mutations. | No full product evidence. |

## Review decisions and exclusions

Decisions 29–36 are approved. Decisions 10–17 remain open as recorded in ADR-0025.

Future consumers may use typed lifecycle operations and result references.
Workflow Engine, gate execution, GitHub Issues and PRs, Telegram, OpenSpec
orchestration, observability infrastructure, standalone databases, separate
web applications and other platforms are outside this phase. Keep the existing
manual workflows and integrations independent.

## Phase 2 scope

[ADR-0026](decisions/ADR-0026-project-execution.md) extends the Phase 1 exclusions above for Team only. Delivery proceeds from team selection through durable task identity, decisions and gates, sequential publishing and versioned distribution. See [verification](phase-2-verification.md) for implemented scope.

### Execution preview

AgentCraft Team retains one active team per session. A main-conversation tool
can propose a draft. An authenticated editor starts the task. The first
claim binds the immediate parent workspace ID to a person and session.
The worker publishes a new immutable revision with a no-replace filesystem
link. Two compressed snapshots reference shared audit segments. Checks of the
highest generation fence stale writers before and after the link. These files are
local to a single server account. Roam still stores the conversation ownership
and native submissions.

| From | Initiator and guard | Action and result |
|---|---|---|
| QUEUED or REWORK | Worker advances the current revision, dependencies done | PREPARING reserves a fresh role or a verified binding starts RUNNING |
| RUNNING | Worker observes the pinned submission | Ask a question or enter VERIFYING with the exact artifact |
| WAITING_FOR_HUMAN | Owner answers the open revision or main answers within a matching predeclared grant | Resume that conversation, return for REWORK, advance an approved revision or cancel |
| VERIFYING | Worker runs applicable gates | REWORK on a mandatory failure, BLOCKED on missing prerequisites, proceed on success or advisory warnings |
| BLOCKED | Owner answers a personal question | Resume only that task. Other blockers need investigation |
| PAUSED | Owner resumes the matching revision | Restore previous status and update the open request revision |
| Any nonterminal | Owner pauses or cancels | Record the change and stop the managed team. CANCELLED is terminal |
| Final approval | Owner accepts the current artifact | DONE. Publishing and closing an issue remain separate |

Feature and bug fix use requirements, design, test plan, implementation,
review and QA. A separate checklist adds Architect after planning. Product
features add the brief and evaluation. Documentation stops for human
authorship and independent reading after Analyst discovery. Market research
uses Product Owner discovery and an optional brief, then hands off to humans.
See [ADR-0023](decisions/ADR-0023-manual-workflow-library.md) for all remaining
manual obligations. A local adapter can run the packaged gate examples and
an explicitly provisioned verifier. The generic bundle includes no project commands.

See [ADR-0027](decisions/ADR-0027-background-execution.md) for Team 1.1.2 worker recovery and delegation limits.

See [ADR-0028](decisions/ADR-0028-chat-task-control.md) for Team 1.1.3 composer controls and revision-bound decisions.
