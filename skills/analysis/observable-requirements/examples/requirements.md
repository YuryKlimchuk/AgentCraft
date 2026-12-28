# English Tutor: starting an active lesson again (hypothetical bug)

## Task summary

Suppose a learner reports that choosing Start again opens a duplicate copy of a lesson.
The learner should return to the same exercise without losing any answers. This example
describes the requested behaviour, not a reproduced defect or an observed test result.

## Scope

### In scope

- Starting a lesson for the first time and choosing Start again while it is active.
- The learner’s current exercise and previously submitted answers in that lesson.

### Out of scope

- Restarting a completed lesson or starting from two devices at the same time.

## Requirements

- R-01: On the first Start, English Tutor SHALL open the lesson at its first exercise.
- R-02: When the learner chooses Start for an active lesson, English Tutor SHALL resume that lesson at its current exercise with submitted answers unchanged, without opening a second copy.

## Acceptance criteria

- AC-01 [R-01]: Given a lesson the learner has never started, when they choose Start, then exercise 1 opens.
- AC-02 [R-02]: Given exercise 1 is open with no answers submitted, when the learner chooses Start again, then only one copy of the lesson is active, still on exercise 1.
- AC-03 [R-02]: Given the learner submitted “apple” for exercise 1 and reached exercise 2, when they choose Start again, then only one copy is active, exercise 2 is current and the answer to exercise 1 is still “apple”.

## Corner cases

The lesson is active even before the first answer (AC-02). Once the learner advances,
returning to exercise 1 or erasing an earlier answer would also be a failure (AC-03).

## Assumptions

“Start” names the learner’s action for brevity; it does not prescribe a button label.

## Open questions

None for this hypothetical scope.
