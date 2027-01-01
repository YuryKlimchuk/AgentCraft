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

## Owner retest

**Outcome on 2027-01-02.** The original 1.1.3 session recovered. All
four planning documents passed structural checks and received owner
approval. The Analyst retained seven answers. Two clarification requests
were incorrectly checked as documents, triggering avoidable retries.
The missing runner stopped the task before any implementation work.
See [follow-ups](next.md) for the open design decisions.

2027-01-01 23:15 · Reopening the original EstBot session showed the
blocked brief, both requested edits, the four-check history count and
the recovery button. The worker had not resumed automatically.

2027-01-01 23:17 · After the owner resumed rework, the task card
and the local AgentCraft journal both showed the original Product Owner
task running on attempt 5. The four previous checks remained visible.

2027-01-01 23:25 · The journal showed WAITING_FOR_HUMAN and a PASS
on attempt 5. The revised brief includes copying an estimate for a new
client and saving unfinished estimates as drafts for later editing.

2027-01-01 23:25–23:26 · Three desktop screenshots confirmed that
**Изменения** opens and scrolls. Raw Markdown and a long block of
removals precede the additions. The sticky close button overlaps text
when scrolling. See UX-03 and UX-04 in [deferred work](next.md).

The owner also reported that **Close** disappears when scrolling down
in **Manage Team**. Source inspection confirmed that the button is
inside the scrolling dialog without a fixed header.

2027-01-01 23:29 · The journal recorded the owner's approval and
grounds. The task card showed Product Brief v5 handed to the Analyst
at step 2/8, preparing requirements on attempt 1 (RUNNING). The last
chat message still asked for confirmation of the earlier rework.

2027-01-01 23:30–23:31 · The first Analyst response failed
QG-REQUIREMENTS-STRUCTURE because line 1 lacked the expected heading.
Team automatically retried the same step. On attempt 2 the Analyst
raised seven questions and the task entered WAITING_FOR_HUMAN.

2027-01-01 23:34–23:35 · Desktop screenshots showed all seven numbered
controls. Switching from question 1 (drafts) to 3 (PDF requirements)
changed the selection, prompt, recommendation and options. Seven answers
remained pending. The owner liked the navigation. The card occupied
nearly half the window and required scrolling to see all options.

2027-01-01 23:38 · The journal recorded the draft autosave choice and
its rationale once. The count dropped from seven to six. The card moved
to numeric input rules but labeled the original second question as
**Вопрос 1**. See UX-06 in [deferred work](next.md).

2027-01-01 23:57 · PASS. The journal recorded all seven Analyst answers
once each. The final answer at 23:57:33 triggered start and delivery
in the same second. The desktop card confirmed saved answers and resumed
work at step 2/8, still on attempt 2. At 23:58 the journal showed RUNNING.

2027-01-02 00:01 · Attempt 2 failed the requirements structure check
at 23:59 on January 1 (expected a heading on line 3). Team retried
automatically. Attempt 3 passed at 00:01:17. The saved requirements
include all seven decisions (D-01 through D-07). The screenshot and
journal agree that the task is waiting for owner approval at step 2/8.

2027-01-02 00:04 · PASS. The journal recorded approval of requirements
v3 with “Согласен” as the rationale. At 00:04:19 Team registered the
Architect and delivered the task. The desktop card showed step 3/8,
design in progress on attempt 1.

2027-01-02 00:05 · Architect attempt 1 returned a [PERSONAL] prefix
before a JSON question group. Team treated it as a design document and
failed the heading check on line 1. Attempt 2 paused for clarification
about the requirements check and project baseline. The journal confirms
QG-REQUIREMENTS-STRUCTURE passed for revision 71. The pilot repository
had no commits or source files. See [deferred work](next.md).

2027-01-02 00:07 · PASS. The journal recorded the full custom answer
and its rationale at 00:07:41. Team resumed the Architect on attempt 2
and recorded delivery at 00:07:42. The task was RUNNING at 00:08.

2027-01-02 00:14 · Design attempt 2 failed at line 172 because the
coverage section contained an extra paragraph. Team retried automatically.
Attempt 3 passed QG-DESIGN-STRUCTURE at 00:14:21. The desktop card
showed three checks and requested owner approval at step 3/8.

2027-01-02 00:17–00:18 · PASS for the handoff to QA Planner at step
4/8. Attempt 1 asked for verification evidence. Its JSON contained an
array in `consequences` where the parser expects a string. Team treated
the question as a plan, failed the heading check and started attempt 2.

2027-01-02 00:23 · QA Planner attempt 2 passed QG-TEST-PLAN-STRUCTURE.
The plan contains 38 scenarios. The desktop card and journal showed
step 4/8 awaiting approval. No EstBot scenarios were executed.

2027-01-02 00:26 · PASS. Plan approval moved the task to step 5/8.
The missing trusted runner blocked implementation before Developer
registration or dispatch. Only the four planning roles were bound.
The pilot folder still contained only .git and had no commits.
This verifies the runner check. It does not establish whether the
planning-only wording alone would prevent implementation.

## Limits

The [owner retest](next.md) covers the live session and real model.
The isolated checks do not verify physical phone behavior or guarantee
that a model follows the new brief instructions. The live pilot ended
at the implementation boundary. Steps 5–8 were not executed.
