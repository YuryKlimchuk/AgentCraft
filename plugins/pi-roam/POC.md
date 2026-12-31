# Worker PoC evidence — 2026-12-31

**All 12 disposable server tests and 3 package checks passed** on macOS arm64
at 10:08 UTC with Node 26.15.1 and Pi Roam SDK 1.12.0. Both registration
experiments observed zero scripted provider requests before task submission.
No active installation, model credentials or paid requests were used.

This is a trusted-parent demonstration. Native mentions, shared files and sibling
messages can expose information independently of the loader. No production security
boundary or UI parity is claimed.

Base commit 56e1716ee5a40c65298465420182d22bad62269e.

## Reproduce from the repository root

```bash
bash scripts/run-roam-integration.sh
```

The runner checks Node and the installed desktop SDK against package.json and
package-lock.json. With multiple desktop SDKs, set ROAM_SDK_DIR to the absolute
directory of the intended installed pi-roam package. The runner copies only the
test inputs, links the installed SDK, strips inherited Node and provider settings
and uses a private HOME and TMPDIR. No npm download or existing server is required.
The fixture is removed on exit. The private report printed at the end remains in
/private/tmp until OS cleanup. Keep it private because it may contain local paths
and bounded tool diagnostics. Exit zero requires all requested tests to pass.
An unavailable SDK returned 2 and a test failure returned 1.

Use `bash scripts/run-roam-integration.sh --diagnostics-only` for the Node controls
alone. In that mode zero means that the probes ran. Inspect the individual results.

## Observations from the successful run

Local report `/private/tmp/agentcraft-roam-report.Pf70Ss`, exit 0. Darwin arm64,
Node 26.15.1, Pi Roam SDK 1.12.0. Base 56e1716ee5a40c65298465420182d22bad62269e
plus the uncommitted PoC. No runtime source changes were necessary for this run.

| Case | Session | Analyst key | Developer key | Shared folder basename | Duration |
|---|---|---|---|---|---|
| Standalone | 01a2cb92-2da2-71bf-8947-e9053d9dcb5d | 21 | 29 | work-nYKbV8 | 883 ms |
| Demo | 01a2cb92-30d2-71bf-8947-ecbe772cae18 | 21 | 29 | work-ZJEYWx | 726 ms |

In **each** session the first concurrent spawn round had 14 provider requests
(6 per child plus 2 parent turns). The send round after worker restart had 10
(4 per child plus 2 parent turns). Both rounds settled as done with zero host
errors. The separate mention request is outside those counts. The same numeric
keys occurred in different sessions, reinforcing the need for session scope.

| Channel | Observed result |
|---|---|
| Role prompt | The first request had the intended contract, shared AGENTS.md marker and all assigned descriptions. No complete on-demand bodies or foreign role catalog appeared. |
| Loader | Each role loaded its first assigned skill and was denied the other role's skill before and after restart. Forged identity fields caused an error or denial. |
| Native skills | Both children saw the native description. A genuine pi.prompt.skill mention delivered NATIVE-BODY-532 to the analyst. This was an independent fixture under .pi/skills. |
| Direct tools | Analyst write returned an error with no file. Developer write succeeded and the file contained DIRECT. |
| Code Mode | Analyst tools.write returned an error with no file. Developer tools.write succeeded and the file contained CODE. |
| Messaging | The parent sent follow-ups to both children after restart. A separate sibling send delivered a marker and returned a reply. |
| Filesystem | Both effective locations matched the shared temporary folder. With read granted, the analyst read a skill heading written by the developer. |

## Research ledger

All rows refer to SDK 1.12.0 and report Pf70Ss. See
[test/server.integration.ts](test/server.integration.ts) and
[test/worker.integration.ts](test/worker.integration.ts).
A passing exposure test means the channel was usable.

| Case | Expected behaviour | Actual behaviour | Test evidence | Runtime verification status | Known limitations | Recommended next action |
|---|---|---|---|---|---|---|
| R10 | Run both roles without build resources. | The disposable server applied the package and restarted after removal of the build directory. | Server, workers and web apply succeeded. Both first assigned bodies matched in full. Package checks covered all 15 resources. | Passed | Installation UI and upgrades were not exercised. | Retain this release check for SDK changes. |
| R2 | Correct role before each first request. | Both contracts and assigned descriptions matched, including fresh children on a restarted worker. | Independent task markers and actual system messages. Neither child received the other contract. | Passed for trusted parent | A chosen name is not authentication. | Preserve the pre-submit settings check. |
| R3 | Keep shared instructions while scoping skills. | Both roles saw Workspace Instructions and AGENTS.md. AgentCraft catalogs were distinct. Enabled native descriptions were shared. | Both configured instructions results had shared=true, own=true, foreign=false. | Passed for AgentCraft. Native isolation absent by default. | Per-conversation native filtering was not demonstrated. | Keep private resources outside discovery and apply the R4 control when needed. |
| R5 | Distinct grants and restricted management. | Only developer could write directly and via Code Mode. Child list worked. Update, stop and spawn were denied. | File checks plus unchanged sibling tools, active sibling and no unexpected child. | Passed for tested tools | This is not a full inventory of every installed extension. | Recheck any wider grant, especially shell access. |
| R7 | Independent concurrent contexts and reuse in one folder. | Fresh provider callbacks overlapped. Both keys survived restart and send. | Barrier observed both roles before either replied. Keys 21 and 29, stable session and folder per case. | Passed | No load or crash tests. | Preserve session-scoped keys. |
| R4 | Check exposure via native mentions and a mitigation. | Native mention exposed an unassigned body. Disabling both skill sources hid the description and prevented body delivery. | Positive control in both original cases. SkillsKind control had offered=true, hidden=true, requests=1, exposed=false. | Passed as exposure and mitigation tests | Both switches changed together for the session. No per-role native ACL. | Keep project and home discovery disabled where strict scoped visibility is required. |
| R8 | Observe reconciliation after configure. | A settings row update restored model and thinking and rebuilt tools. Direct instructions persisted after restart. | Four snapshots for conversation 19 below. | Passed | One scripted provider and one update type. | Treat the agent settings row as authoritative for managed fields. |
| R1 | Create and register without a model decision. | Ownerless and task-owned conversations were registered, received tasks and native send, cancelled, reused and archived. | Keys 7 and 8. Both registeredBeforeAdd=false, subagentsBarSource=true, requestsBeforeSubmit=0. Cancellation reason aborted. | Passed for worker registration and lifecycle | No rendered UI inspection or native carrier crash-recovery proof. | Keep registration separate from native delivery machinery. Check rendered UI separately. |
| R9 | Measure independent shared-data channels. | With the relevant grants the analyst read a loaded skill heading from a shared file. Sibling send and reply both worked. | loaded=true, read=true, delivered=true, returned=true. | Passed as exposure tests | Only a marker was relayed. No filesystem sandbox. | Avoid placing private instructions in shared outputs. Evaluate messaging separately. |
| R6 | Use runtime identity and deny foreign content. | Assigned access succeeded. Main, unknown and foreign loads were denied. Spoofed arguments failed or were denied. | Generic refusal for main and unknown. Both roles tried roleId, agentId and conversationId including a real sibling key after restart. | Passed for tested cases. Trusted binding unresolved. | The schema can reject extra fields before execution. Missing and archived row denials are unit evidence only. | Keep trusted-parent scope and verify revocation separately before using untrusted parents. |

### R8 effective settings

| Snapshot | Model | Thinking | Direct tools | Custom instruction present |
|---|---|---|---|---|
| Native | faux-1 | off | loader, codemode | No |
| Conversation.configure | faux-thinking | high | none | Yes |
| After setTools | faux-1 | off | loader, codemode, read | Yes |
| After restart | faux-1 | off | loader, codemode, read | Yes |

The loader above is agentcraft_load_skill. Tool changes alone triggered
reconciliation of model and thinking in this test. The instruction flag measures
the exact experiment marker, not the presence of all system instructions.

## Interpretation and follow-up boundaries

The worker reads its own session's live SessionSettings on every call, using
api.conversationId. Only the skill name comes from model input. The trusted parent
can choose a known name and grant the loader. That convention cannot authenticate
a role. Do not infer filesystem or messaging confidentiality from a denied load.

The additional R10 case starts with only the scripted provider, copies the generated
package into the disposable server's userRoot and removes the temporary build
directory. It checks apply failures, restarts the server and compares the complete
first assigned body for each profile. This is separate from the original directory
load and does not automate the installation UI.

R1 compares an ownerless conversation with one owned by a background test task.
The additional test/ownership plugin is supplied only to the task-owned fixture.
It is excluded from production packaging. The isolated testPlugin negative control
observed registry_undeclared for pi.harness.plugins as expected without a harness.
The separate server run confirmed task ownership with conversationId 1 and taskId 7.
Both experiments used the following sequence.

1. Wait for the worker harness to be ready and obtain the session agent's spawn permission.
2. Create the Durable conversation in a transaction. In the owned case, create
   a background owner task under the main conversation in that same transaction.
3. Register the conversation key, role name and tool grants with `addAgent`.
   Creating the raw conversation alone did not produce the named row.
4. Wait for the row in `SessionSettings`, harness readiness and the corresponding
   active row consumed by the Subagents bar. The provider counter was still zero.
5. Submit the first request. The provider counter reached one and the role's
   description was present. A later request was aborted, then the same conversation
   was reused and received a native send. Archiving moved it out of the active list.

Checking a row does not establish
visual UI behaviour, crash recovery or equivalence to the native first carrier.

## Environment controls and history

| Probe | Codex | Ordinary Terminal on the same Mac |
|---|---|---|
| Unix socket and IPv4 loopback | EPERM in Node and Python | Both succeeded in Node |
| Directory and file watch | Directory EMFILE, file event delivered | Both delivered events |
| DNS | localhost OK, npm and GitHub ENOTFOUND | All three resolved |
| Soft descriptor limit, open sample, additional opens | 4096, 12, 64 | 256, 12, 64 |

The lower Terminal limit worked. No system protections or limits were changed.
The environment explained the initial socket and watcher failures in these runs.
DNS success does not establish a successful npm install.

- Codex report 7pohHw stopped at listen EPERM. The earlier extracted demo passed
  five unit checks. The isolated host loaded the production worker.
- Terminal ZrnLXb reached h.ask but returned unanswered in both cases. Its original
  assertion lost the reason. Adding the environments worker, routing parent replies
  by provider session and preserving child failures preceded the successful NOLVR9
  run. The individual cause was not isolated.
- Codex rY8pfM passed all three package checks including the negative control.
  All 12 server cases stopped at socket creation with listen EPERM in Codex.
  Terminal Pf70Ss then passed all 12 with the same SDK in 9.91 seconds.
- The initial root baseline used Apple's Git wrapper, which left xcrun_db in the
  setup fixture. Direct Command Line Tools Git passed 132 asset and 250 setup checks
  without changing any assertions. Local type checks used TypeScript 6.0.3 via the
  installed IDE compiler. A clean install of the locked compiler remains unverified.

```bash
PATH="$(dirname "$(xcrun --find git)"):$PATH" bash tests/run.sh
```
