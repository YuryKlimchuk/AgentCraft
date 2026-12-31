# Team Management verification

On 2026-12-31 the macOS Terminal run of `scripts/run-roam-integration.sh`
with Node 26.15.1 and Pi Roam 1.12.0 exited 0. The local report
`/private/tmp/agentcraft-roam-report.dSsXTp` records 7 package and policy
tests, then 13 disposable server tests. Lines 67–74 record all product
checkpoints in one end-to-end test. The other 12 server tests are regressions.
Only the official scripted provider ran. The product test uses the same
authenticated management contract as the web command. It sets session
switches through the fixture rather than clicking the dialog.

| # | Worker result | Observed evidence |
|---|---|---|
| 1 | Pass | Installed in disposable userRoot, removed build copy, applied plugins, restarted server and used worker |
| 2 | Pass | Seven IDs and 36 assignments returned. Package check counts 36 distinct IDs |
| 3 | Pass | Scripted provider counter stayed zero until dispatch |
| 4 | Pass | Analyst and developer ready with distinct conversations |
| 5 | Pass | Both first provider callbacks received the expected contract |
| 6 | Pass | Assigned descriptions present and foreign descriptions absent |
| 7 | Pass | Mandatory bodies present and other bodies absent at first request |
| 8 | Pass | Each role loaded an on-demand body matching the source |
| 9 | Pass | Both cross-role loads denied without returning the foreign body |
| 10 | Pass | Unbound child with analyst display name received no profile or skill body |
| 11 | Pass | Direct and Code Mode write calls failed for analyst without a file, succeeded with verified content for developer |
| 12 | Pass | Concurrent provider callbacks synchronized on a barrier. Same session and folder |
| 13 | Pass | Additional tasks ran on the same instances |
| 14 | Pass | Two concurrent create calls returned the same two members |
| 15 | Pass | Team stop interrupted a pending submission. Team archive retired members |
| 16 | Pass | Restart preserved IDs. A deliberately persisted pending reservation was retired on restart and replaced with a fresh conversation |
| 17 | Pass | Changing grants blocked dispatch. Restoring grants and restarting preserved model and thinking |
| 18 | Pass | Workspace instruction marker reached both first requests |
| 19 | Pass | Second session had no members, no shared marker and accepted ordinary work |
| 20 | Pass | Strict mode and missing local Skills switches prevented creation |

The separate local run passed 13 unit and package tests including the seven
above. The TypeScript compiler API 6.0.3 used the installed SDK and the plugin
tsconfig in an isolated copy. Both plugin checks reported no findings.
Repository checks passed in groups of 132, 241 and 250. Codex alone could
not bind the test socket. The terminal passed both socket probes, both file
watchers and DNS with a lower descriptor limit.

## Remaining checks

- The unavailable-model negative test was added after the recorded run.
- Inspect the web command in a disposable UI, including editor permissions,
  session switch changes, restart and agent controls. See the [guide](../plugins/pi-roam/team/README.md).
- Recovery covered a durable pending record after native registration. A process
  kill before addAgent and a crash between native submit and recording its ID
  are separate windows. Recovery runs on management access. Do not retry
  uncertain submissions automatically.
- Tool evidence covers writes. Code Mode, sibling messaging, shared files,
  existing transcripts and native submissions outside the management command
  are separate channels. A generation hook has no explicit veto result.
  The loader is contributed to the harness. Unbound calls are denied, but
  complete absence of discoverable tool metadata remains unverified.
- The team defaults to seven roles. Actual provider requests covered the two
  priority roles. Thinking readback observes the effective agent settings,
  not a remote provider's reasoning budget. No production model was called.
