# Team 1.1.4 · Deferred work

## Open architecture decision · Starting a new project

In the [EstBot retest](tests.md#owner-retest), the owner requested
planning only. Approving the test plan advanced the task to implementation.
The missing trusted runner stopped it before Developer dispatch. The
pilot did not establish whether the same request would stop with a
configured runner.

The empty Git repository also had no base commit. The current runner
expects a pinned base commit, a prepared worktree, allowed paths and a
trusted verifier installed outside the project. The first handoff needs
a way to establish these prerequisites before the Developer can start.

Decide how to finish a planning-only request, who prepares the initial
repository and verifier, and how the owner authorizes implementation.
Keep the approved documents available across that transition. Explain
what is missing before asking the owner to recheck the runner.

Verify both cases in disposable repositories. A planning-only task must
stop without writes even with a ready runner. For a new implementation,
verify that missing prerequisites prevent dispatch and that approved
setup allows the same task to resume without repeating planning.

## Later product decisions

These items combine [1.1.3 follow-ups](../1.1.3/next.md) and 1.1.4
pilot findings. No later release is assigned.

- UX-01 and UX-02 remain product goals. Revisit the main chat as the
  single conversation surface and a grouped answer experience after
  validating the existing controls.
- Optional ideas include inline document links and compact header actions.
  Discuss placement before committing.
- Keep workflow selection manual. Shorter routes, changes to role
  provisioning (Q-47) and cost optimization are outside this patch.

### UX-03 · Make document revisions easy to review

The [EstBot retest](tests.md#owner-retest) exposed two reading problems.
Raw Markdown obscures structure. Listing every removal before every
addition separates related edits and buries the requested MVP changes.

Candidate design for discussion, with no release assigned

- Render headings, lists, emphasis and tables in the full document.
  Keep the Markdown source available on demand.
- In **Изменения**, show the version pair and a compact list of changed
  sections. Group **Было** and **Стало** by section, highlight edits
  within paragraphs and collapse unchanged context. Keep all edits
  accessible. Compute the comparison locally without another model call.

Replay the comparison of versions 4 and 5 on desktop and phone. Verify
that a reviewer can jump directly to MVP, find both copying and drafts,
and inspect other edits without scrolling through all removed lines.

### UX-04 · Keep Close visible while scrolling

The owner reported that **Close** scrolls out of view in **Manage Team**.
In the document viewer, the sticky **Закрыть** button overlaps text.

Give Manage Team, the document viewer and the changes viewer a header
with a close button anchored to the top right of the dialog. Scroll only
the content below the header.

On desktop and phone, check the top, middle and end of each long dialog.
The button must stay visible, cover no content and close the dialog
with one click or tap without scrolling back up.

### UX-05 · Use the native Subagents panel as a design reference

The owner endorsed its compact layout, status groups and visible timing.
Reuse native controls where possible. In the AgentCraft card, explain
why an attempt restarted and who needs to act. For example, show that
the Analyst retried after a missing heading and now has seven questions.
Keep the full technical check history available on demand.

Preserve numbered navigation and the visible recommendation. Explore
a compact row showing the role and pending count that opens the questions
on demand, like Subagents. Show the custom input only when selected.
Keep required fields visible before submission. Check the seven-question
case on desktop and phone with long options.

### UX-06 · Keep the full question group visible and editable

The card numbers only unanswered questions. After answering question 1,
the owner sees question 1 again with different text. Keep original
numbers within the group and show progress separately. In the EstBot
case, mark 1 as answered, select 2 (numeric rules), show 1 of 7 answered
and keep 3 (PDF requirements) numbered 3 even after out-of-order replies.

Keep all seven controls visible and selectable in their original order.
Use a checkmark, distinct color and accessible label for answered items.
Mark the current question independently so a selected answered question
still shows its status. Reopen any answer with its saved text or selection.
Allow edits before submission. Changing an answer must leave the count
and other answers intact.

The owner agreed to save each response as an editable draft and enable
**Отправить ответы** once every question in the group has an answer.
Resume the Analyst only after explicit submission so the owner can review
even the last answer. This change has no assigned release. Version 1.1.4
rejects edits and automatically queues work after the last answer.

### UX-07 · Remove the separate rationale field from routine decisions

The owner agreed to remove **Основание или замечание** from question
responses and document approval. Apply this to both the UI and decision
validation. No release is assigned yet.

- Select a suggested answer in one click or enter a custom answer.
  Include any optional explanation in the answer itself. For groups,
  keep the explicit submission described in UX-06.
- Approve a document in one click. Ask for confirmation to stop work.
- Require a description of the requested changes when returning a
  document for rework. Pass those instructions to the responsible agent.
- Record the question, answer, author and time automatically. Preserve
  existing rationales in history without requiring placeholder text for
  new answers.

### UX-08 · Show the recommended answer first and highlight it

During the EstBot pilot the owner missed the Analyst's recommendation
above the input fields. When the agent recommends one specific option,
always display it first, regardless of its original position. Keep the
recommendation label and visual cue on the option itself. Show the reason
nearby and update any references to option numbers to match the displayed
order. If the advice is conditional or ambiguous, show the guidance
without marking a single option.

The recommendation must remain distinct from the owner's selection and
the answered status in UX-06. Discuss the icon and styling during design
review, including whether a checkmark would be confusing.

### Architect and QA Planner handoffs · Preserve questions and pass verification results

- QA Planner returned a single JSON question with a list of consequences.
  Specify field types and test this case. Handle malformed clarification
  fields explicitly before document validation. Include upstream check
  evidence and explain that Team runs the test plan check.

- The pilot returned a JSON question group preceded by [PERSONAL].
  Cover this response in a regression test. Route valid clarifications
  to the owner without running a document check or consuming a retry.
- Include recorded gate results tied to each input revision and digest
  in the handoff. Tell the Architect that Team runs the design check.
  Verify that the owner only needs to supply unresolved project decisions.

### Explain why implementation is blocked

The EstBot card showed a running task, a paused Developer and an English
runner diagnostic together. Explain in the interface language that planning
is complete and the Developer has not started. Show what the runner checks
and when to use the recheck button.
