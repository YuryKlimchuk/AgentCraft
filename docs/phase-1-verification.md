# Team Management verification

On 2026-12-31 the working tree based on bde23aa8 was tested on macOS arm64
with Node 26.15.1 and Pi Roam 1.12.0. All model calls used the SDK test
provider. The active installation was left unchanged.

## Automated evidence

- `npm ci` installed the locked dependencies. `npm run check` passed TypeScript,
  the Profiles and freshly packaged Team CLI checks, 19 unit tests and four
  package checks. Both builds used new directories. Asset validation passed
  132 checks before building, after Profiles and after Team.
- [Disposable runner](../scripts/run-roam-integration.sh) with the pinned npm
  SDK passed 13 server tests including the [Team lifecycle](../plugins/pi-roam/test/team.integration.ts).
  The remaining 12 are historical regression tests.
- A separate run with `--ui` passed three [Chrome cases](../plugins/pi-roam/test/team.ui.ts).
  It used the real Coding title bar and dialog with an Editor (inherited
  and local Skills) and a Viewer. The fixture created the session. A
  server-managed worker handled the browser requests.
- [Unit tests](../plugins/pi-roam/test/team.test.ts) inject ownership, storage,
  malformed document and archive failures. The restart tests seed interrupted
  states in real Durable storage. They do not kill a process during a commit.

| # | Passing layer | Observed evidence |
|---|---|---|
| 1 | Package, worker | Installed a fresh bundle, removed the build copy, applied and restarted the server. Separate package test removed the asset copy. |
| 2 | Package, worker | Seven definitions and 36 unique assignments. All seven profiles reached the provider. |
| 3 | Worker | Concurrent registration left the provider counter at zero. |
| 4 | Worker, UI | Analyst and developer ready with distinct conversations. Editor created all seven. |
| 5 | Worker | Both first requests contained the contract sections around the adapted assignments. |
| 6 | Unit, worker | Seven full, partial and empty profiles. Both narrowed first requests omitted excluded IDs, descriptions and assignment notes. |
| 7 | Unit, worker | Only mandatory bodies appeared initially. |
| 8 | Worker | Both priority profiles loaded their own on-demand text. |
| 9 | Unit, worker | Excluded and cross-role loads denied without a body. |
| 10 | Worker | An unbound conversation with the analyst display name received no profile or skill text. |
| 11 | Unit, worker | Direct and nested writes failed for analyst and succeeded for developer. Runtime tool removal prevented a nested write. Unknown callable rejected in unit tests. |
| 12 | Worker | Provider callbacks synchronized on a barrier in one session with a shared folder. |
| 13 | Worker, UI | Subsequent work reused the existing instances. Browser showed the scripted answer. |
| 14 | Worker, UI | Concurrent initialization reused both members. Six of seven survived a middle failure and were reused on retry. |
| 15 | Unit, worker, UI | Instance and team controls exercised. Team stop interrupted live work. A stale archive failed. |
| 16 | Unit, worker, UI | Restart retained IDs and recovered a missing submission pointer. Explicit archive retired reservations interrupted before and after addAgent. Browser reopened after worker exit and showed the result. |
| 17 | Worker | Grant drift blocked dispatch. Restored settings retained model and thinking after restart. Unavailable model returned errors. |
| 18 | Worker | Workspace instruction marker reached both first requests. |
| 19 | Worker | Neighbor session remained unmanaged and accepted ordinary work without the marker. |
| 20 | Unit, worker, UI | Viewer lacked controls. Invalid skill failed preflight. Both switch origins produced distinct recovery instructions on model failure. Strict mode and missing local switches prevented registration. |

## Boundaries and manual review

- The browser suite opens the title bar button. Manual command-menu navigation,
  layout and accessibility review remain open. No paid provider was used.
- Native submissions reached the provider for both pending and unbound
  conversations. Readiness applies to AgentCraft dispatch. The SDK retains
  messaging, answers and lists through Code Mode. Shared files and history
  remain channels. Strict mode is refused.
- The dialog checks the local row and observed values before setting switches.
  The SDK setter provides no atomic compare-and-set. Recovery is manual to
  avoid rolling back concurrent edits. A transport cancellation may prevent
  receipt of per-role outcomes. Refresh before retrying.
- See the [operator guide](../plugins/pi-roam/team/README.md) for version,
  retry, archive and example-resource limits.
