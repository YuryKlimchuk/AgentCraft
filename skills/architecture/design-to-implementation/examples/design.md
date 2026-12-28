# English Tutor: repeat Start on an active lesson (hypothetical design)

## Context

Use the Analyst example “starting an active lesson again” (R-01 and R-02, AC-01 through
AC-03) as the hypothetical approved baseline. Assume the Student module already has a
transactional `student.application.StartLesson` use case, a repository lookup by learner
and lesson, and a view of saved progress. These are illustrative names, not findings about
a real project or evidence of a reproduced defect. Completed lessons and simultaneous
starts on two devices are outside this change.

## Design

### D-01: Resume or initialise a lesson

Keep the existing input validation and access checks. In `StartLesson.handle`, before
creating progress, call `LessonRepository.findActive` with the authenticated learner ID
and requested lesson ID. Match on active status, not on the presence of answers.
If found, return `LessonView.from(activeLesson)` without resetting or saving the lesson.
Otherwise retain the existing creation path for a first Start: initialise exercise 1,
save once and return the same view type. A lookup error goes through the existing error
handler, never down the creation path. Keep the transaction, schema and public API intact.

## Requirement coverage

- R-01 [AC-01] -> D-01: With no prior lesson, creation sets the current exercise to 1.
- R-02 [AC-02] -> D-01: The active lookup finds the unanswered lesson and returns it at exercise 1 without inserting a copy.
- R-02 [AC-03] -> D-01: Reading the same lesson without a write preserves exercise 2 and the submitted answer “apple”.

## Decisions

Use one early return in the existing use case. A Strategy per lesson state would add a
selection step for a single lookup with two outcomes. The repository already supports the
lookup, so no additional library or adapter is needed. A first Start costs one extra read.

## Implementation breakdown

### T-01 [D-01]: Return active progress before creating a lesson

Target: Student module, `StartLesson.handle` and its call to `LessonRepository.findActive`.
Depends on: none
Done: A first Start saves one lesson at exercise 1; repeat Start returns that same lesson with its current exercise and answers intact, even before the first answer.

## Risks and constraints for testing

A fresh copy can look identical to an unanswered lesson. Lesson identity and the persisted
answer history distinguish a resume from a reset. The lookup alone is not a concurrency
guarantee.

## Open points

None for this hypothetical scope.
