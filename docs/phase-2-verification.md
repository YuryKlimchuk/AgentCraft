# Phase 2 verification · 2026-12-31

**Preview, partial acceptance.** [ADR-0026](decisions/ADR-0026-project-execution.md)
defines the target. The current [operator guide](../plugins/pi-roam/team/README.md)
describes the smaller surface that can be used today.

## Evidence supplied before this change

These are historical observations from the owner, separate from the reruns below.
The Mac pilot used a real model on the default server in a fresh personal test project.
The UI showed team 67dfc232, Analyst 33bc9550 and Developer 101c0efa. The short
IDs, cost display and model self-reports do not establish identity or billing.

| ID | Owner observation | Original result |
|---|---|---|
| M01 | Entry in active session header was difficult to find from settings | PASS |
| M02 | Two registered members ready and idle. No manual request count | PASS |
| M03 | Reopening checked all seven. Only two registrations confirmed | FAIL |
| M04 | PERSONAL and ALPHA-731 preserved. Analyst four skills and Developer eleven, with required bodies | PASS for visibility |
| M05 | Analyst requested requirements-clarification once, reported 9 ms and raised eight question groups about the estimates bot | PASS |
| M06 | Traceability loaded. Java, persistence and nonexistent requests returned the same content-free denial | PASS |
| M07 | Analyst showed read without direct write, edit or bash. No attempted write | PASS visibility, write NOT RUN |
| M08 | Developer wrote both files, one directly and one via Code Mode. Neither was an Analyst write | PASS |
| M09 | History and edit survived reopening. Full IDs and abrupt termination unverified | PASS in pilot |
| M10 | Two running and ready/idle had ambiguous meanings. Cost unknown | NOT RUN for billing |
| M11 | No full document approval, machine gate, role handoff, new task, queue or PR | NOT RUN |
| M12 | Radius delivered ordinary work to Mac. Team management and mobile decisions untested | NOT RUN for Team |

A separate fresh-context probe retained workspace rules. A read grant added Code Mode and
messaging. Empty tools gave none. The [Phase 1 report](phase-1-verification.md) on
bde23aa8 recorded 19 unit, 4 package, 13 server and 3 browser tests on Mac. Its
20 observations overlap those tests. A Linux 3e19f89e run on Node 24.24
reported 23 unit/package passes and 132 asset passes. Earlier Worker 56e1716e
had five passes, R6 failed, R1–5, R7 and R10 were blocked and R8–9 were not run.
The early environment had EPERM, EMFILE and ENOTFOUND. Historical Mac setup
was 249/250 with the Git launcher and 250/250 with Command Line Tools.

## Reproduction and run key

All reruns used macOS arm64, Node 26.15.1, Pi Roam 1.12.0 and base
3e19f89e5f44cace657b0a550e16a91f3cbbfe84. Local master and remote master
matched. B denotes that snapshot, W the feature/phase-2 working tree
tested before committing the 1.1.0 release on that base. All SDK tests
used the scripted provider. No credentials, paid models, active profile changes
or real GitHub writes were required. Paths below are local temporary evidence.

| Key | Environment and invocation | Observation | Status |
|---|---|---|---|
| B1 | B, bash tests/run.sh | Assets 132, fixtures 241, setup 249/250. A separate TMPDIR probe with /usr/bin/git created xcrun_db | FAIL |
| B2 | B, PATH prefixed with dirname of xcrun --find git, same command | 132, 241, 250 | PASS |
| B3 | B, plugins/pi-roam, npm ci and npm run check | Both CLI checks, TypeScript, 19 unit and 4 package | PASS |
| B4 | B, disposable server | 13/13, /private/tmp/ac-base-int | PASS |
| B5 | B plus new assertion, disposable Chrome | Editor local and inherited both saw 7 checked instead of 0 on reopen. /private/tmp/ac-red2 and ac-before.png. Earlier malformed selector excluded | FAIL |
| W1 | W, bash tests/run.sh and separate CLT PATH run | 132 assets, 241 validator fixtures, 252 setup. Both runs keep the empty staging assertion. SHA fixture selects the actual Git executable on macOS | PASS |
| W2 | W, npm ci and npm run check in plugins/pi-roam | TypeScript, both CLI checks, 32 unit and 4 package. Sandbox watchers warned EMFILE. Package assertions passed | PASS |
| W3 | W, node package-team.ts with a vacant directory, pi-roam plugin check on the output, node tests/validate.mjs | 7 roles, 36 skills, no findings, 132 assets | PASS |
| W4 | W, bash scripts/run-roam-integration.sh | Private home, local sockets, 30 overlapping package/unit tests and 13 server tests including Team | PASS |
| W5 | W, same script with --ui | Three headless Chrome cases, two Editors and one Viewer | PASS |

For W4/W5 set ROAM_SDK_DIR to the absolute plugins/pi-roam/node_modules/@earendil-works/pi-roam directory.
The [runner](../scripts/run-roam-integration.sh) copies the shared parser and gate inputs.
Use [U](../plugins/pi-roam/test/team.test.ts), [E](../plugins/pi-roam/test/team.execution.test.ts),
[S](../plugins/pi-roam/test/team.integration.ts), [C](../plugins/pi-roam/test/team.ui.ts)
and [K](../plugins/pi-roam/test/team.check.ts) as executable evidence.
W2, W4 and W5 overlap. The S fixture uses an explicitly provisioned worktree and
a verifier checking the presence and contents of one file and Git whitespace.
Its example documents and QA replies are synthetic. It does not implement a bot.

## Acceptance matrix

PASS applies to the observation stated. BLOCKED identifies missing product paths
or unverified prerequisites. NOT RUN identifies unattempted checks.

| ID | Environment | Run | Expectation | Observation | Status | Evidence |
|---|---|---|---|---|---|---|
| M01 | Chrome | W5 | Header entry | Opened from session | PASS | C |
| M02 | SDK | W4 | Two idle members | Two IDs, zero registration calls | PASS | S |
| M03 | Chrome | B5/W5 | Empty intent | Seven before, zero after reopening | PASS | C |
| M04 | SDK | W4 | Workspace and role context | Marker, mandatory text and permitted metadata inspected in provider input | PASS | S |
| M05 | Mac real model | None | Repeat free-form question generation | No paid calls | NOT RUN | Historical only |
| M06 | SDK | W2/W4 | Allowed and denied loads | Uniform denial, no foreign body | PASS | U/S |
| M07 | SDK | W4 | Analyst denied writes | Direct and Code Mode attempts denied | PASS | S |
| M08 | SDK | W4 | Developer writes | Files observed for both paths | PASS | S |
| M09 | SDK | W4 | Recover history | IDs and result restored after worker restart | PASS | S |
| M10 | Chrome | W5 | Distinguish readiness from activity | Separate card fields. Native label and billing unaffected | PASS | C |
| M11 | SDK | W4 | Bounded handoff | Six scripted roles through local acceptance, no live publication | PASS | S |
| M12 | Radius | None | Mobile management | Needs owner device | NOT RUN | No physical device |
| AC-01–08 | Mac | W2/W4 | Retain checks | Grant narrowing, uncertain sends, controls, ownership, switches, tool drift, corruption and interrupted archives | PASS | U/S |
| AC-09–11 | SDK | W4/W5 | Retain Phase 1 boundaries | Native pending message reached provider, strict refused, Viewer lacked controls. No independent numbered specification found | PASS | S/C |
| AC-12–14 | Mac | W1/W2 | Parser, status, archive and diff behavior | Shared parser, stable status history, offline successful tarball, 300/301 lines, binary blocker and old test rename | PASS | U/E and setup |
| AC-15 | Mac | W2 | Read removed archive | Synthetic v1 backup, inert removed profile, repeated writes and copy restoration | PASS | U |
| AC-16 | Mac | W2 | Bound long-lived state | 64 recent deliveries, 32 member events, two full project snapshots. Markers and cumulative task audit still grow | BLOCKED | U/E |
| AC-17 | Installed SDK | W3/W4 | Standalone version | Source removed before load, manifest and CLI checked. Full server downgrade untested | PASS | K/S |
| AC-18 | Chrome | W5 | Preserve two, add one | 2/5 after worker exit, stable IDs and result at 3/4, full and archived states. Duplicate RPC also covered | PASS | C/S |
| AC-19 | Chrome | W5 | Explicit intent | Separate counts, confirmed bulk action, stop and archive | PASS | C |
| AC-20 | Mac | W2/W5 | Scoped overrides | Forms and Advanced validation. Missing skill rejected before switch edits | PASS | U/C |
| AC-21 | Chrome | W5 | Member summary | Dialog counts, IDs, activity, last action and skills. Native title bar button has no live count | BLOCKED | C |
| AC-22 | Chrome | W5 | Mobile layout | Widths 360/390 and desktop, dialog CSS zoom 2, restored focus. No physical touch or screen-reader review | PASS | C |
| AC-23 | SDK | W4/W5 | Explain session impact | Local and inherited recovery paths, recheck before mutation. SDK setter lacks atomic compare-and-set | PASS | C/S |
| D-37 / P01 | Mac | W2 | Persistent owner | Two journal handles, different IDs, stale commit rejected. Concurrent live clients on separate devices unverified | BLOCKED | E |
| D-38 | SDK | W4 | Main orchestrates | Main drafted intake and resolved delegated question. Handoffs use worker routing and owner controls | BLOCKED | S |
| D-39–40 | SDK | W2/W4 | Two enforced modes | Frozen mode, owner and main identities separated, replay rejected | PASS | E/S |
| D-41–42 / P02 | SDK | W4 | Fresh B, reuse A | New Analyst ID and no A marker, workspace retained, on-demand bodies checked separately | PASS | S |
| D-43 | SDK | W4 | One task folder | Six roles on a local worktree, sequential execution. Shared files remain visible | PASS | S |
| D-44 | Mac | W2 | Controlled publication | Local Git and injected GitHub transport only. No native unattended publication | BLOCKED | E |
| D-45 | SDK | W4 | Restricted packets | Selected artifacts, per-role grants and workspace instructions. Common credential patterns rejected, arbitrary secret exclusion unproven | BLOCKED | S/E |
| D-46 | SDK | W4 | Decision provenance | Actor, step, revision, answer, timestamp and grounds persisted | PASS | S |
| P03 | SDK | W4 | Wait for owner | Rounding question survived restart, owner answered once and stale reply failed | PASS | S |
| P04 | SDK | W4 | Main within scope | One exact delegated choice recorded as main. Next unrelated question blocked | PASS | S |
| P05 | SDK | W4 | Return bad input | Missing requirements sections returned. Corrected example passed, six roles, real local candidate and verifier. Candidate swap during active QA untested | BLOCKED | S |
| P06 | Mac | W2 | Skip blocked work | Ten local worktrees and simulated Issues. Nine simulated PRs before answer, tenth afterward. Roles and sponsor approvals injected, dependency checked separately | BLOCKED | E |
| P07 | Mac | W2 | Reconcile effects | Repeated local push, lost API responses, reopened journal, one simulated PR per task, separate issue state and Status operations | PASS | E |
| P08 | Mac | W2/W4 | Interruption | Prepared pending states, stale reply and cancel tests, actual orderly restart. No process kill at dispatch boundary | BLOCKED | E/U/S |
| P09 | Mac | W2 | Migrate and roll back | Restored copied JSON with current decoder, corrupt input preserved. No old binary downgrade | BLOCKED | U |
| P10 | Chrome | W2/W5 | Pilot and privacy | Screenshots and disabled metrics checks. No real model, Radius or live GitHub checks | BLOCKED | E/C |

## Release boundaries

- A manual session, native messages and shared files are outside execution
  authorization. Strict communication remains refused. Session Skills changes
  include the main agent and require manual recovery.
- Default bundles have no verifier, GitHub credentials or automatic publication.
  Unattended multi-session scheduling needs a verified way to provision task
  sessions and retain paused conversations. The batch adapter alone cannot do it.
  The SDK 1.12.0 README section on session workers describes worker reachability.
- A configured local runner must be independent of untrusted project changes.
  The reviewer and tester use synthetic responses in S. No real build quality,
  rate limit, live Projects schema, protected merge, CI or production cost was verified.
  Live checks require separate authorization. Unknown token and cost data remain unknown.
- Evaluate a full downgrade on a cloned server, process loss, stale-worker
  takeover, native title count, complete retention, polling after disconnection,
  mobile decisions and authenticated human non-code handoffs before release.

## Q-47 and demonstration

In W4 the same six-role feature set registered up front gave one first
scripted answer after 24 ms with six conversations. Registering Analyst
alone gave one after 9 ms with one conversation. Both registrations used
zero model calls. Each probe made one provider request, restored its IDs
after restart and had unknown price. These are single warm-server samples
in fixed order, without paid inference. They measure first answer delivery,
not answer quality or whole-task savings. Upfront registration exposes
configuration errors sooner. On-demand creation leaves fewer idle rows.
Prefer on-demand for further trials. Q-47 remains open.

1. For the estimate task 12, use the main agent draft or enter the goal in
   Project execution, select feature and SUPERVISED, then start. The S fixture
   asks whether to round lines or the total. The owner picks total for this
   fixture. The original conversation receives the answer. Open Decisions
   and evidence to inspect authorship. Pause, reopen, Load project and Resume
   use the same project state. The installed default stops before implementation.
2. Run the E test named P06 P07 ten local worktrees from plugins/pi-roam
   with the command below. It selects synthetic Issues 21 through 30. Issue
   21 waits and 22 through 30 publish to the local remote and PR simulator.
   The first PR response is lost. Reopening the ledger reconciles it.
   An injected owner answer releases 21. The ten resulting links use the
   reserved example.invalid host. They do not refer to published changes.

```bash
node --test --test-name-pattern 'ten local worktrees' test/team.execution.test.ts
```

Local images in the evidence directory next to the versioned bundle are
ac-before.png, ac-after-360.png, ac-after-390.png, ac-after-1280.png and
ac-after-zoom.png. The last uses CSS zoom on the dialog. W4 and W5 output
is in ac-last-server and ac-last-ui. These files are outside source control.

## Local delivery

Team 1.1.0 retains RPC version 3 and bindings schema 2. Package and browser checks assert the displayed release.
The standalone folder is /private/tmp/AgentCraft-1.1.0/agentcraft-team.
The sibling agentcraft-team-1.1.0.tar.gz has SHA-256
89869f62f120e6dac839566e3b081d88b5b4eb88becb7c938ef2dcadb6123d3d.
Keep binaries outside the checkout. An intermediate asset scan after adding
the compressed archive and screenshots inside the ignored build directory
failed on six incidental byte sequences in those binaries. Moving the generated
delivery outside the worktree restored 132/132 without excluding any files.
