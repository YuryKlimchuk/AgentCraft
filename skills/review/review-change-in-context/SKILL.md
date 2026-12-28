---
name: review-change-in-context
description: Traces an implementation diff through its callers, local conventions and approved scope. Use at the start of a static review or when a fix changes the candidate.
---

# Review the change in context

1. Match the report and supplied evidence to the exact candidate, fixed base for diff
   checks and accepted policy. Read the full comparison, not just the tip commit. Account
   for new files, moves, deletions, configuration and changed tests. Separate missing or
   mismatched inputs from defects in code.
2. Describe each changed decision in the project's vocabulary. Locate the requirement,
   design element and existing owner. Read a comparable path in the same module. Use
   documented rules first, then consistent local practice; one neighbour is not a rule.
   If two choices fit equally well, leave the author's choice alone.
3. Follow a caller into the edited path and out to its observable effects. Compare before
   and after: which inputs are accepted, where do branches diverge, who can write state,
   what happens on failure? Include callers of a changed contract and look for guards or
   translation elsewhere that might invalidate an apparent problem.
4. Ask how a maintainer would change **one current rule**. Would they have to know about
   a second copy, edit an unrelated adapter or understand a new indirection that hides
   the only implementation? Conversely, do similar expressions actually represent rules
   with different owners? Show the concrete maintenance cost of merging or separating them.
5. Check the Developer's explanations against those paths, including edits flagged in the
   existing-test record. A path match merits inspection, not an automatic finding. Use
   unchanged code to explain consequences, not to commission an unrelated refactor.

For example, an existing date conversion may be correct for display but newly reused to
choose a billing day. Locate the new call and the conversion's time zone before claiming
a dependency on display preferences. If billing and display always use the same fixed
zone by contract, drop the concern.

See Google's [review standard](https://google.github.io/eng-practices/review/reviewer/standard.html)
on technical evidence, trade-offs and equally valid choices.
