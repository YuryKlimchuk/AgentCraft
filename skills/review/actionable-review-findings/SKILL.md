---
name: actionable-review-findings
description: Turns code evidence into prioritised findings and a defensible review verdict. Use to report a static review or reassess findings after a fix.
---

# Actionable review findings

1. Read the strongest counterexample to your concern. Could an upstream guard, library
   contract, caller or project convention explain the choice? If a necessary fact is
   unknown, ask for that fact. Drop personal preferences and speculative redesigns.
2. Anchor the issue to a changed `file:line` and symbol, identifying the base for a
   deletion. Cite supporting callers or rules. Explain the mechanism and consequence:
   “Changing the retry limit now requires synchronising two defaults; the scheduled path
   still reads the old one” rather than “violates DRY”. For a defect, show a reachable
   input and path. Say what follows from reading it, not what allegedly happened in a run.
3. Give one finding per cause. Recommend the smallest outcome that removes the problem
   and say how the next reader can tell it is resolved. Leave implementation choices to
   the author. Do not demand a new abstraction when the existing operation suffices.
4. Set `severity` by impact and `blocking` by whether the change can stand as written.
   A concrete invariant bypass, contradictory rule owners or a material design violation
   may block even with green checks. A local clarity improvement with a demonstrated
   benefit but no material hazard need not. Name the `category`, give the
   `recommendation`, set `userDecisionRequired` for a decision or dispute, and start
   `resolution` at `open`. Use the shared values in `quality-gates/README.md`.
5. Put blockers first. Explain the review verdict from unresolved findings and any
   review prerequisites, separate from machine results. If there are no findings, say so;
   don't manufacture nits. On re-review, follow the original path and the fix's other
   callers on the new candidate. Mark `fixed` only when the cause is removed; `accepted`
   and `rejected` require a human decision and reason. Keep any remaining risk explicit.

## Example: correct today, two places to change tomorrow

**Duplicate response mapping** (hypothetical) — `student/http/ResumeController.java:42`
now builds `new LessonResponse(view.id(), view.exerciseIndex() + 1)`, duplicating the
one-based conversion in `LessonResponse.from(view)` used by Start. Both agree today,
but changing the numbering rule now requires two coordinated edits. **severity:** minor;
**category:** maintainability; **blocking:** false; **userDecisionRequired:** false;
**recommendation:** reuse the existing response factory so both paths share one mapping.
**resolution:** open.

See the [worked English Tutor review](examples/lesson-reentry-review.md) and Google's
[review comment guidance](https://google.github.io/eng-practices/review/reviewer/comments.html)
on explaining why and distinguishing required changes from suggestions.
