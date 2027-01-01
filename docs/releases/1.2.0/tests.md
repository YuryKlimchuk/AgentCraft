# Team 1.2.0 · Verification record

2027-01-02 · Team 1.2.0 is installed and enabled on the owner's default
Pi. The joint pilot has not started. The release tag is `1.2.0`.
The first pilot action is M01. Keep the existing blocked project intact.

## Recorded runs

- 2027-01-02 · Planning documents at `8720fbe` plus the journal and
  backlog review instructions. `bash tests/run.sh` passed on macOS with
  132 asset checks, 241 validator tests and 252 setup checks. Documentation
  only. No runtime journal changes. These counts do not verify 1.2.0 features.

- 2027-01-02 · First increment on `release/1.2.0` from `9972bec`.
  Plugin diff fingerprint `573d6ef07cb05f83ab9ba8c73de9516d1ebd709d`
  from `git diff -- plugins/pi-roam | git hash-object --stdin` before staging.
  macOS, Node 26.15.1, Pi Roam 1.12.0. Disposable tests use scripted responses.
  - A01 · `bash tests/run.sh` passed 132 asset checks, 241 validator
    tests and 252 setup checks. No failures.
  - A02 · `npm run check` passed type checking, plugin and CLI validation,
    61 unit tests and 4 package tests. Local package checks reported
    `EMFILE` for configuration watchers. Check isolated watcher results
    separately before relying on live reload.
  - A03, A25, A29 · Four new regression tests failed on the baseline and
    passed after the fixes. Architect and QA Planner questions survived
    journal reload with human approval required and unchanged return
    counts. Metrics on and off preserved the same audit semantics.
    Invalid groups produced a field-specific block. Stale and unbound
    checks were omitted. The ten-worktree fixture also confirmed that a
    Developer question creates no commit intent before the owner's reply.
    Existing invalid brief checks still triggered rework.
  - A26, A27 · Initial disposable runs of `bash scripts/run-roam-integration.sh`
    and its `--ui` mode passed 59 overlapping package and unit tests, four
    watcher cycles, 15 server tests and 5 Chrome scenarios. The browser
    checked the separate Close controls in Manage Team, document and
    revision views. The final rerun after parser and fixture changes
    passed with the same counts. All 29 isolated watchers closed with
    zero errors. A separate `npm run team:build` in a temporary directory
    packaged 7 roles and 36 skills.

- 2027-01-02 · Profile increment on `release/1.2.0` from `c2d9770`.
  macOS, Node 26.15.1, Pi Roam 1.12.0. Scripted providers only.
  - A01, A26 · `bash tests/run.sh` passed 132 asset, 241 validator
    and 252 setup checks. `bash scripts/run-roam-integration.sh` passed
    61 overlapping package and unit tests, 4 watcher cycles and 15 server
    tests including the native switch. All 30 watchers closed without error.
  - A02, A04, A05 · Initial `npm run check` passed 63 unit and 4
    package tests with local watcher warnings. Two synthetic provider IDs,
    two projects and two owners exercised persistence, switching, stale
    changes and private overrides. A simulated unanswered submission
    stayed blocked through polling. A missing delivery rejected retry.
    One confirmed retry produced one new request despite a duplicate click.
  - A03 · Optional retry metadata records the previous submission and kind.
    A confirmed retry records the owner and profile revision. Model changes
    use the existing member history. Saving settings alone starts no task.
  - A26 · Standalone disposable Team test initially used a noncanonical
    macOS temporary path. Retest with `TMPDIR=/private/tmp` passed. Switching
    to faux-thinking and restoring the original model preserved conversation
    identity and generated zero requests.
  - A27 · Chrome first exposed a missing profile section. After wiring it
    into the dialog all five scenarios passed including saving and selecting
    the profile with a test provider. Live provider outages remain untested.

- 2027-01-02 · Workflow increment on `release/1.2.0` from `145038a`.
  macOS, Node 26.15.1, Pi Roam 1.12.0. No live installation changes.
  - A01, A02, A26 · Repository checks passed 132 asset, 241 validator
    and 252 setup checks. Plugin validation, 65 unit and 4 package tests
    passed with the local watcher warning. Disposable SDK runs passed
    63 overlapping tests and 15 server tests, with 31 watchers closed.
  - A08, A17 · Two new tests failed before implementation. Both now
    pass on journal reopen. A waits for the owner, B depends on A and
    C is independent. Only C proceeds by default. Whole-batch pause
    blocks C as well. A resumes before B. Conflicting modes are rejected.
    Batch identity and policy are optional for older single tasks.
  - A09, A11, A28 · Route tests verify six and eight development
    steps and both market research paths. All five scripted Chrome
    scenarios passed in `bash scripts/run-roam-integration.sh --ui`.
    Opened the eight-step diagram, inspected Architect while the Product
    Owner awaited decisions, and reopened it on a narrow screen. The
    diagram preserved the journal revision. On reload at step two
    Analyst was current and Product Owner was marked complete.

- 2027-01-02 · Runner increment on `release/1.2.0` from `34e45bc`.
  macOS, Node 26.15.1, Pi Roam 1.12.0. Disposable local Git repositories.
  - A01 · `bash tests/run.sh` passed 132 asset, 241 validator and
    252 setup checks. Both suites reported zero failures.
  - A02, A26, A27 · `npm run check` passed type checking, CLI,
    66 unit and 4 package tests. Local package checks again logged
    configuration watcher warnings. Disposable SDK verification passed
    64 overlapping checks, 4 watcher cycles with 30 opens and closes,
    15 server tests and 5 separate browser scenarios. The browser
    regression suite does not yet cover the authorization button.
    A temporary Team build contained 7 roles and 36 skills.
  - A22, A23 · The original generic verifier error failed the new test.
    The updated test identified missing policy, verifier drift and an
    incorrect Git base separately. Two successful inspections preserved
    refs, worktree files, HEAD and the absence of a task journal. The
    documented Bash example ran under a temporary home. The fixture
    failed rounding as intended and passed after the fixture correction.
  - A06, A24 · In the ten-worktree simulation, repeated recheck kept
    the task blocked and preserved journal revision. No Developer was
    registered. Stale and duplicate authorizations were rejected. A valid
    approval allowed execution. New optional preview digests and the
    runner-checked event distinguish readiness from runner-confirmed.

- 2027-01-02 · GitHub source increment on `release/1.2.0` from `7f4064c`.
  macOS, Node 26.15.1, Pi Roam 1.12.0. No external GitHub calls or writes.
  - PASS · Repository checks (132 assets, 241 validator tests, 252 setup checks),
    npm run check (70 unit and 4 package tests), disposable SDK (68 overlapping
    unit and 15 server tests), and 5 Chrome checks. Local packaging warned
    about EMFILE. All four isolated watcher cycles released every handle.
  - A13, A15, A16 · Synthetic REST responses covered a full first page
    with pull requests, a second page, wrong host and grant, unavailable
    variables, sensitive responses, list changes, duplicate choices and
    distinct meanings of P1 in two projects. A shared selection carried
    two requested routes without the variable name or token.
  - A03, A26 · The installed disposable worker resolved a synthetic
    environment variable and toggled main chat access. A separately
    seeded selection reached the scripted main agent without credentials.
    Its issue body asked for a merge. Reading it created no task draft
    or specialist. The session document records share and clear events.
    Task journal and step metrics remain separate from source selection.
  - The simulated REST tests and the installed worker test use separate
    fixtures. Live account access and a complete browser-to-GitHub round
    trip remain unverified.

- 2027-01-02 · Managed context increment on `release/1.2.0` from `ff10d80`.
  - PASS · Repository suites (132, 241, 252), npm run check (72 unit,
    4 package), isolated SDK (70 overlapping unit, 15 server) and Chrome
    (5). Local package checks again logged EMFILE. All four isolated
    watcher cycles closed every handle without errors.
  - A19 · Simulated registration with a reused conversation or agent ID
    blocked before delivery. A persisted collision also blocked on resume.
    Fresh registration sent one packet without the prior goal or feedback.
    Each blocked case recorded an interruption. Cross-task transfer of
    approved project knowledge and manual reuse remain unverified.
  - A20 · The packet test selected the latest requirements on a bounded
    route, omitted unrelated documents, rejected a mismatched role and
    checked lookup guidance with and without read access. Actual file
    lookup and resolution of conflicting sources remain unverified.

- 2027-01-02 · OpenSpec and human handoffs from `f599e43`.
  - PASS · Repository suites (132, 241, 252), npm run check (77 unit,
    4 package), isolated SDK (75 overlapping unit, 15 server) and Chrome
    (5, including switching the preview between eight and ten steps).
    Local package checks warned about EMFILE. Isolated watcher cycles passed.
  - A21 · A bounded fix used the example requirements, design and plan
    without a product brief. Missing IDs and omitted automated scenarios
    triggered rework. Plan changes after approval invalidated handoff.
    The product path also previews the two optional Architect steps.
  - A10, A11 · Four journal tests covered discovery and technical drafts,
    research with and without a checked brief, and owner acceptance after
    restart. The worker rejected missing independent review evidence.
    These tests do not establish the quality of human review or any edits
    in the target repository.

- 2027-01-02 · Queue, GitHub actions and candidate 1.2.0 from `3b7bd73`.
  - PASS · Repository suites (132, 241, 252), npm run check (82 unit,
    4 package), isolated SDK (80 overlapping unit, 15 server) and Chrome
    (5). Local package checks reported EMFILE. The isolated watcher
    checks passed. Chrome also added and removed a queue item.
  - A30 · A temporary Pi loaded the 1.1.4 folder. The CLI removed the
    registration and installed the freshly packaged 1.2.0 folder. The
    enabled entry showed 1.2.0. No owner profile changes in this run.
  - A06, A12 · A scripted eight-step run created a local JavaScript lesson
    module. Four assertions exercised initial start, two resume cases and
    lookup failure. Implementation, review and QA referenced the same
    commit. Responses, approvals and product documents were fixtures.
    No learner outcomes or independent product review were measured.
  - A14 · A simulated GitHub creation lost its response. The second call
    reconciled the existing issue and the third reused the receipt.
    The active task did not change. Stale source and denied labels failed.
  - A16, A18 · Two simulated native tasks reloaded journal state between
    commands. An extra issue stayed outside the frozen selection. A clean
    worktree allowed a fresh specialist. Pending edits prevented dispatch
    and survived intact. No live GitHub account was used.
  - A19 · Selected project decisions excluded obsolete, foreign and
    incomplete answers and transcript-only text.
  - A26 · Isolated copies of the owner's revision 76 and 11 journals
    preserved four documents at blocked implementation and one at paused
    brief. Reading and advancing made no changes. Direct authorization
    failed. Live journals were unchanged. This used simulated session
    operations with the copied real data.

- 2027-01-02 · Final pilot build from `da18022` plus workspace recheck,
  owner timing and confirmation tests. macOS, Node 26.15.1, Pi Roam 1.12.0.
  - A01, A02 · PASS. Repository 132 asset, 241 validator and 252 setup.
    Type checking and plugin checks passed. Unit 84, package 4. The
    sandbox logged EMFILE. The unrestricted package rerun passed all
    four without warnings.
  - A14, A18 · PASS for the tested cases. The installed disposable
    worker staged an issue comment. Revocation blocked confirmation and
    dismissal left no workflow. A simulated milestone rejected a changed
    workflow, project and labels before a single allowed PATCH. Rechecking
    pending edits kept the queue stopped. A clean recheck dispatched the
    next task exactly once and recorded both recheck events.
  - A26, A27 · PASS. The isolated SDK repeated 82 overlapping tests,
    closed every handle in four watcher cycles and passed 15 server tests.
    A sandboxed standalone attempt could not open a socket. The isolated
    rerun passed with socket access. Chrome passed 5 desktop and narrow
    browser checks. Physical phone coverage is outstanding.
  - Owner wait accounting · PASS. The report merges overlapping answered
    intervals. Two answers spanning 20 ms counted once for elapsed wait.
  - A30 · PASS. Packaged seven roles and 36 skills. The archive SHA-256 is
    `c04b886a4180c5755547bfb81370a78b093b51ce0d0fcce8e8108a954bb0fda4`.
    Backed up the stopped default Pi, worker data, private journals and
    previous bundle. Registered the checked 1.2.0 folder. Server, worker
    and web reloaded. Exactly one enabled Team source. The live journal
    matched the backup byte for byte. No model request or publication
    was needed for installation.

For each run append the date, check IDs, source revision or build, environment,
command or action, outcome and evidence. Record failures and blockers with
their follow-up. Update the matching rows below. Mark affected prior results
for retest and preserve the original run record. Count coverage areas
separately from individual test assertions.

## Automated and disposable checks

| ID | Area | Expected evidence | Candidate result |
|---|---|---|---|
| A01 | Repository | Run the asset, validator and setup suites on the candidate revision. | Passed · first increment |
| A02 | Plugin | Run type checking, plugin validation, unit and package tests. Report overlapping runs separately. | Passed with watcher warning |
| A03 | Project journal | Replay successful and failed steps, a clarification, a blocked step and restart. Reconstruct the sequence by task, role and attempt. Check reasons, timestamps, gate results, owner input and no duplicate events. Compare metrics on and off, missing usage and legacy journal reads. | Partial · clarification replay |
| A04 | Team profiles | Use two configured test providers. Pick models and supported thinking levels without typing IDs. Reopen two projects sharing a profile and verify an override affects only one. Remove a model and verify no silent substitution. | Partial · persistence and selection passed |
| A05 | Provider outage | Simulate failure. Assert zero backup requests after failure and after manual profile selection. Explicit retry must resume the interrupted step once. Check uncertain delivery, duplicate clicks, a role added later, manual restoration and the unaffected second project. | Partial · simulated retry and native switch passed |
| A06 | Full cycle | Request planning and development together. Verify the initial scope preview, required approvals and runner checks before Developer dispatch. | Partial · simulated confirmation passed |
| A07 | Execution modes | Verify only SUPERVISED and AUTONOMOUS are offered. Check owner answers, delegated routine questions, exclusions and exhausted limits. Require owner approval of documents in both modes. | Partial · delegation and approval tests |
| A08 | Batch mode | Verify a single selector for the batch. All tasks retain the chosen mode across restart and resumption under either blocker policy. Reject conflicting per-task modes. | Partial · managed queue and scheduler |
| A09 | Workflow selection | Cover an explicit choice, an obvious task and an ambiguous request. Check the preview and manual override. No specialist starts before confirmation. | Partial · shared preview route |
| A10 | WF-05 Documentation | Create a guide for an implemented feature and update a stale README. Verify examples and links against the target revision, flag unsupported claims, review the diff and confirm only authorized documentation changed. Check that denied writes leave files untouched. | Partial · draft and review record |
| A11 | WF-04 Market Research | With supplied sources, run a competitor comparison through the Product Owner. Verify evidence-only and optional brief paths, dated evidence, gaps, human handoffs and the brief check only when requested. Neither path starts development. | Partial · both handoffs and review records |
| A12 | WF-02 Development | Exercise one chat task and a simulated GitHub batch. Verify the shared route through independent review, QA and the final report. Check new behavior against acceptance criteria, reproduce a bug before the fix and rerun its regression test afterward, and compare observable behavior before and after refactoring. | Partial · scripted eight-step run |
| A13 | Team task source | Use a simulated GitHub API. Check allowed credential names, unavailable credentials, wrong hosts, pagination, PR exclusion and multi-selection. Verify profile changes preserve the source, team isolation, no token in UI, prompts or logs and no remote writes. | Passed · simulated API and worker checks |
| A14 | GitHub actions | Use simulated APIs and disposable remotes. Create an issue from chat with and without a running task. Verify one issue, a returned link, no specialist dispatch and no task changes. Replay after a lost response. Compare two workflows with different label rules. Reject unauthorized writes, publication, merge and closure independently. | Partial · lost receipt and grants |
| A15 | Issue interpretation | Give two projects different meanings for the same label. Verify the orchestrator receives the correct conventions and can ask for clarification. Issue text and labels must never authorize actions. | Partial · scoped conventions and scripted handoff |
| A16 | Batch proposal | Test a shared workflow, mixed issues and a conflicting explicit choice. Verify exact membership, one exception override and unchanged permissions. Add a new issue after confirmation and verify exclusion. | Partial · exact selection and route overrides |
| A17 | Batch blockers | Block A, make B depend on A and leave C independent. By default only C can proceed. With whole-batch pause neither proceeds. Restart under both policies, verify the saved choice, resolve A and check that work resumes once with correct approvals and separate contexts. | Partial · scheduler and restart passed |
| A18 | Workspace isolation | Leave pending edits in A. Verify C cannot inherit or overwrite them. If isolation is unavailable, show why C must wait. Verify owner and session bindings before resuming A. | Partial · clean, dirty and resumed shared folder |
| A19 | Task context | Compare specialist conversation IDs on retry and across two managed tasks. Verify the second task receives a relevant approved decision, excludes a transcript-only marker and cannot access another project's context through the handoff. Test manual reuse separately. | Partial · simulated managed isolation |
| A20 | Context lookup | Verify deterministic input selection without a model call. Exercise a missing detail with and without OpenSpec, a denied source and a conflicting draft. Preserve approved inputs and role permissions. | Partial · selection and instructions |
| A21 | OpenSpec handoff | Compare a product workflow with a bounded bug fix without a product brief. Verify the Architect preserves approved criteria, flags missing decisions and derives the final checklist from the approved test plan. Verify workflows without OpenSpec still run. | Partial · approved fixture handoff |
| A22 | Owner-prepared project | Verify an empty disposable repository blocks implementation without creating files, branches or commits. Prepare the prerequisites outside AgentCraft. Recheck twice and verify no changes to files or history and no duplicate Developer dispatch. | Partial · isolated checks passed |
| A23 | Runner diagnostics | Follow the guide in a disposable project. Check missing policy, changed verifier and incorrect Git base separately. Verify each message identifies the cause and next action, then correct the setup and recheck successfully. | Passed · worked fixture and diagnostics |
| A24 | Implementation | Reject a changed verifier, stale approval, unexpected branch or edit outside allowed paths. Deliver one authorized change with build, test, style and diff evidence. Inject a failing check and verify that it blocks progress. | Partial · stale authorization rejected |
| A25 | Handoffs | Replay the Architect prefix and QA Planner array from 1.1.4. Expect one clarification each, zero document retries and no model call to classify either. Verify each prior result belongs to the exact input revision. | Passed · first increment |
| A26 | Disposable SDK and server | Use scripted responses and isolated storage. Reopen a blocked 1.1.4 fixture. Verify no automatic dispatch, reject duplicate confirmations and check isolation from a second project. | Partial · copied journals and SDK |
| A27 | Browser | Check desktop and narrow layouts. Scroll all three dialogs to the end and close each without hiding text. Distinguish planning complete, missing setup, awaiting authorization and active development. | Partial · dialogs passed, status matrix pending |
| A28 | Workflow diagram | Compare the card and expanded diagram with journal fixtures for short and long workflows. Select steps on desktop and a narrow viewport. Verify that blocked and waiting states remain distinct, opening details triggers no model call and refresh preserves the correct progress. | Partial · eight-step desktop and mobile passed |
| A29 | Retry accounting | Assert unchanged retry counts for clarifications and a single return for an actual invalid document. Missing or mismatched evidence must never appear as a pass. | Passed · first increment |
| A30 | Installation | Upgrade an isolated 1.1.4 profile, verify the loaded package version, preserved history and lack of unintended dispatch. Record the actual pilot installation separately. | Passed · disposable and default Pi |

## Joint pilot after implementation

First match the installed plugin and recorded build. Review automated
results and blockers before starting. The assistant checks the project
journal and repository. Ask the owner for one UI action at a time.
Record real phone results separately from narrow browser coverage.

| ID | Owner observation | Result |
|---|---|---|
| M01 | Choose a profile and check that the preview names the intended team and scope. | Not run |
| M02 | Follow the full-cycle pilot below. Check the diagram, current action and final local result. | Not run |
| M03 | Request a market comparison and verify that sources and remaining human decisions are clear. | Not run |
| M04 | Request a documentation update and check the proposed changes and actual file status. | Not run |

## Full-cycle pilot

PILOT-01 · Planned. Use a small owner-prepared project. Agree on a
concrete user action and expected result before starting.

| Stage | Evidence to collect | Result |
|---|---|---|
| 1. Product Owner | Approved brief with the intended user outcome | Not run |
| 2. Analyst | Approved requirements and observable acceptance criteria | Not run |
| 3. Architect | Approved design linked to those requirements | Not run |
| 4. QA Planner | Approved scenarios mapped to the criteria | Not run |
| 5. Developer | Runnable local revision and recorded build, test, style and diff checks | Not run |
| 6. Code Reviewer | Independent verdict on that revision and disposition of findings | Not run |
| 7. QA Tester | Actual scenario results with evidence for the reviewed revision | Not run |
| 8. Evaluation | Compare the demonstrated outcome with the brief and record unmet or unmeasured criteria | Not run |

Verify the local user action on the final revision. Repeat affected checks
after changes. Record blocked checks separately. A completed workflow alone
does not establish product success. Do not publish, merge or deploy.

Record elapsed time, time waiting for owner input, human decisions,
retries per stage and reported token usage and cost where available.
Mark unavailable figures explicitly. Keep active owner time separate
from time spent waiting for a response.

## Deferred checks for linked tasks

Retain these checks for [WF-01](../../backlog.md#wf-01--planning).
Standalone release planning is outside the 1.2.0 pilot.

- With and without a ready runner, finish with four approved documents. Assert no Developer dispatch and no writes to the target repository.
- Reopen a completed plan after restart. Authorize a separate task, verify fresh conversations and reuse exact approved inputs. Reject stale or cross-project references. Check the original history is unchanged.

Ask the owner to check two decisions in the UI. First, finish planning
and confirm that the next action is clear. Then start development in the
prepared pilot and confirm the proposed write scope is understandable.
Verify the journal and repository independently. Record physical phone
coverage separately.
