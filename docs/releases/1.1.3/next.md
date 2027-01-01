# Team 1.1.3 · Follow-ups

## Pilot disposition

The [pilot](tests.md) stopped at step 1/8. Manage Team was required to
answer questions. The first owner revision blocked further work.
[1.1.4](../1.1.4/changes.md) targets BUG-02 and BUG-03 and small usability
improvements. The broader chat design remains agreed direction with no
scheduled release.

## Agreed direction beyond 1.1.4

### UX-01 · Keep the conversation in the main chat

2027-01-01 · Required by the owner. Implementation pending.

During the EstBot pilot, the chat asked about calculation methods while
the draft card asked about PDF delivery. The owner had to compare two
blocks of text to decide which one to follow.

2027-01-01 17:18 · After replying, the owner wondered whether Start was
required. The draft updated, but only the card asked about unfinished
estimates. Make clear that chat refines the draft and Start begins work.

Show the task description, proposals and clarification questions only in
the main chat. The owner should be able to read and answer everything
there. The card may retain compact status and explicit action controls.
Keep confirmation requirements for starting work and approving decisions.

To verify, repeat the EstBot draft and reply in chat. Verify that
all open questions appear in the conversation and the card contains neither
duplicate prose nor additional questions, including after a draft update.

### UX-02 · Show all pending questions and their answers together

2027-01-01 · Required by the owner. Implementation pending. In the pilot
the owner submitted an answer without knowing what the button did. The
next question appeared above the visible area. Fixing BUG-02 alone would
still hide the other questions.

Use one numbered list in the main conversation, consistent with UX-01.
Show who is waiting, what they are preparing, how many questions remain
and what will happen after the last answer. Keep every question visible
in the list without a selector. Under each question show the suggested
options and the agent's recommendation when available. Let the owner
reply in ordinary language in the main chat. Do not repeat the exchange
in the add-on panel. If structured controls are offered, show a custom
answer field only after the owner selects “Other”. Make any required
reasoning clear beside the answer.

Selecting a suggestion should leave it editable until explicit submission.
The owner accepts either one submit button for the group or one per
question. Try a single button first. Distinguish drafts from recorded
answers, preserve unsent input across refreshes and keep personal approvals
separate. Show what was saved and whether the agent resumed.

Acceptance test: repeat the three-question pilot on desktop and a narrow
screen. Pick one option, accept one recommendation and type one original
answer. Verify each answer is recorded once against the correct question,
including on retry. Confirm that the owner can tell what happens next
without opening Manage Team.

## Confirmed defects

Both fixes shipped in the [local 1.1.4 pilot](../1.1.4/changes.md).
[Automated checks](../1.1.4/tests.md) passed. Owner retesting remains pending.

### BUG-03 · Automatic retries can block the first owner revision

2027-01-01 22:37 · Pilot blocker. Fail the brief structure check three
times, pass on attempt 4, then confirm Rework. The shared per-step limit
blocks the task after the passing brief has moved to history. Attempt 5
is displayed even though work has not started.

Proposed fix for review: separate explicit owner revisions from bounded
automatic retries. Preserve the last passing brief and feedback, and
provide a recovery action for already blocked tasks. Verify that one
confirmed request produces one new submission and automatic failures
still stop at the configured limit.

### BUG-02 · Cannot open the pending question list with the mouse

2027-01-01 · Blocks the supervised chat flow. A parent handler cancels
mousedown. Stopping propagation in a temporary build allowed opening,
but the menu was closed at the next observation. Verify selection across
refreshes or use inline question buttons. Cover actual mouse input with
multiple questions in the browser regression suite.

## Other observations and proposals

2027-01-01 · Optional discussion only. Revisit during release planning.
Compare a document link or button in a chat entry with compact actions
in the session header or beside Send. Try opening the exact brief version
and comparing changes without repeating the discussion. Pi Roam 1.12.0
offers header and composer slots. Verify support for actions inside an
ordinary model reply and for results arriving after the turn ends.
See [ADR-0028](../../decisions/ADR-0028-chat-task-control.md).

2027-01-01 17:38 · Clarify gate ownership in the Product Owner instructions.
In an empty project the agent asked the owner to supply a local gate path.
Verify that it submits the brief for Team's packaged structure check
without asking the owner to locate files or assuming the check passed.

2027-01-01 17:26 · The owner could not infer the scope of Start from
1/8. Consider showing the task, selected route, next approval and current
execution limit before launch. Compare a new MVP with a single ticket
in an existing project. No shorter route has been approved.

| State | Question | How to decide |
|---|---|---|
| Observed | Can the owner request changes in ordinary language? | Both requested changes appeared in the proposal. Confirmation hit BUG-03. |
| Needs observation | Is the handoff clear? | After approval, ask who is working and which brief they received. Compare the answer with the project record. |
| Open decision Q-47 | When should roles join a task? | Keep on-demand registration for this pilot. Revisit if it causes confusion or delays. See [ADR-0026](../../decisions/ADR-0026-project-execution.md). |
