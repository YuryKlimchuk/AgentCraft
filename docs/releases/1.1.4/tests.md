# Team 1.1.4 · Verification

2027-01-01 · [Local build](changes.md) · macOS arm64 · Node 26.15.1 ·
Pi Roam 1.12.0. The SDK and Chrome tests used scripted responses.

| Check | Result | Evidence |
|---|---|---|
| Repository | Pass | 132 asset checks, 241 validator tests and 252 setup checks |
| Plugin | Pass | Type checking, plugin validation, 57 unit tests and 4 package tests |
| Disposable SDK | 55/55 | Package and Team checks overlap with plugin tests |
| Disposable server | 15/15 | Packaged brief instruction, three automatic returns, pass on attempt 4, owner revision on attempt 5, stale approval rejection, restart and Analyst receipt of copying and draft requirements |
| Chrome | 5/5 | Three dialog configurations, EstBot handoff and a separate group of three questions. Mouse selection, two polling cycles, unsent input, three recorded answers, desktop and narrow viewport, wrapping of check output |
| Legacy recovery | Pass offline | The command handler recognized a private copy of the blocked pilot journal, preserved feedback and past versions, rejected a different owner, stale digest and replay. No model dispatch |
| Installation | Pass | Switched folder sources on a disposable server, then backed up the stopped local profile and installed 1.1.4. Server, worker and web reloaded. One enabled Team source. The project journal matched the backup byte for byte |

Sandboxed package tests logged EMFILE watcher warnings. The separate
package retest outside the sandbox passed without those warnings.
During test development, resizing during a click invalidated the target
and the scripted Analyst received an earlier question group. The final
browser tests open the intended viewport before interacting and isolate
the group fixture from the existing handoff test.

## Pending

The [owner retest](next.md) covers the live session and real model.
The isolated checks do not verify physical phone behavior or guarantee
that a model follows the new brief instructions. The active task was
left blocked for the owner to resume explicitly.
