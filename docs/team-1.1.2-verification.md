# AgentCraft Team 1.1.2 verification

Base 698fbf2de49d2ec11d02a5bc05f0ebdc0e395abb. See the [earlier report](phase-2-verification.md)
for 1.1.0 and [ADR-0027](decisions/ADR-0027-background-execution.md) for the new boundary.
The 1.1.1 development worktree already included worker execution and multi-question delegation.
No existing tag was moved. The tag 1.1.2 identifies the new pilot.

## Reproduction

Use macOS arm64, Node 26.15.1 and SDK 1.12.0. Run bash tests/run.sh from the root.
In plugins/pi-roam run npm ci, npm run check and node package-team.ts with a
vacant destination. Check that destination with the pinned pi-roam plugin check.
Set ROAM_SDK_DIR to the installed package under node_modules and run
[the disposable script](../scripts/run-roam-integration.sh) normally and with --ui.
The rollback fixture requires the Git object for the 1.0.0 source. The browser
uses Chrome, the real SDK and scripted model replies. The service tests use
private homes and local bare Git remotes. No live GitHub access is required.

| Case | Executable evidence | Observed boundary |
|---|---|---|
| R01 | [Unit](../plugins/pi-roam/test/team.execution.test.ts) R01 and P03 | Literal Stop and Rework failed before the patch. Approve remained data. Controls now require a gate and matching person, question and revision. |
| R02 | Unit R02, [worker](../plugins/pi-roam/test/team.integration.ts) P05 | Three ambiguous reviews originally advanced. Verdict, machine counts, plan, evidence digest and SHA are separate. A contradictory old QA fixture also failed and was corrected. A changed SHA is simulated at QA intake. |
| R03 | Unit R03, worker P05 | Invalid input attempted one archive before the fix. Validation now precedes retirement and the previous members survive. |
| R04 | [Child](../plugins/pi-roam/test/team.crash.ts), unit R04, worker AC-24 | SIGKILL of the executor process at four boundaries. Native registration and sending use a file-backed double. Real Git commits recover by tree, operation ID and parent. The SDK test restarts a worker on a prepared state. |
| R05 | Unit R05 and P06 P07 | Mixed routing, dependencies, denied replay, ambiguity and page two. Lost replies remain pending until confirmed. The network is simulated. |
| R06 | Worker P05 and unit P06 P07 | A standalone package reads a private policy. node check.cjs initially fails the equality assertion, then passes after a scripted Developer write. No operator credentials. |
| R07 | [Chrome](../plugins/pi-roam/test/team.ui.ts) and [restart](../plugins/pi-roam/test/team.rollback.ts) | Client page unloaded. Worker exhausted the rework budget. Two clients race one start and a real server restart preserves owner and task. No guarantee while the server is down. |
| R08 | Worker P02–P04, unit AC-25 | Advice leaves SUPERVISED waiting. Two main answers, a blocked third question and revocation survive the tested flows. Scope is structural. Free-text rules still depend on model judgment. |
| R09 | Worker and unit P06 P07 | Single draft to local completion. The ten-task adapter drives execute with simulated sessions, role outputs, sponsor actions and GitHub. Native UI batch dispatch and external writes remain disabled. |
| R10 | Unit R10 | Stale design decisions originally entered a requirements packet. Superseded questions stay in history. |
| R11 | Unit R11, worker P05 | An interrupted attempt originally inherited the next finish. Unique attempt IDs now link bounded per-input usage. Unknown amounts stay null. |
| R12 | Chrome | Two editor configurations, viewer, header count after status, focus and three widths. Physical phone not tested. |
| R13 | Unit R13 and P01 | 10,001 audit entries restored from 19 digest-addressed chunks and two compressed generations. Stale writes and duplicate tasks rejected. Audit and artifacts still grow. |
| R14 | Restart fixture | Cold 1.0.0 profile, real member, upgraded second role, schema 2, restart, restoration of stopped server data, plugin and private directory. Original IDs and readiness verified through the old RPC. |

## Interpretation

Personal gates require sponsor action even under AUTONOMOUS. The ten-task test
uses synthetic sponsor replies through the command handler. It cannot certify
an unattended batch. Issue plans in this test are supplied by the harness.
Q-47 remains open. On-demand provisioning is the current pilot choice.
A physical Radius client, two physical devices, live CI, paid calls, actual
GitHub publication and a production worker process crash were not tested.
Use the [operator instructions](../plugins/pi-roam/team/README.md) with a
disposable profile and a restricted trusted verifier only.
