# English Tutor: repeat Start on an active lesson (hypothetical test plan)

## Scope & goals

Assume the Analyst example “starting an active lesson again” and the Architect example
“repeat Start on an active lesson” (D-01) are the approved inputs for a bounded fix.
Verify first Start and sequential re-entry before and after the first answer. Distinguish
resuming the same lesson from opening a new copy that looks identical. Completed lessons
and simultaneous starts on two devices are out of scope. No product brief applies.
This example describes planned checks, not a reproduced defect or test results.

## Test levels

Use integration checks across the Student use case and real test repository for the
returned view and committed progress. Use a unit check to force a lookup failure without
interrupting a database. All four checks are deterministic and suitable for automation.

## Test scenarios

### S-01: Start a lesson for the first time

Kind: positive
Level: integration
Mode: automated
Precondition: Synthetic learner U1 has access to lesson L1 and a fresh read finds no progress for that pair.
Stimulus: Choose Start for that lesson once through the Student use case.
Expected result: The returned view opens exercise 1 and a fresh read finds one active lesson at exercise 1 with no submitted answers.

### S-02: Re-enter before submitting any answer

Kind: boundary
Level: integration
Mode: automated
Precondition: For synthetic learner U2 and lesson L2, exactly one active copy P2 is committed at exercise 1 with no submitted answers.
Stimulus: Choose Start again for the same learner and lesson.
Expected result: The view still opens exercise 1. A fresh read finds exactly one active copy with identity P2, still at exercise 1 with no answers.

### S-03: Re-enter after advancing to exercise 2

Kind: positive
Level: integration
Mode: automated
Precondition: For synthetic learner U3 and lesson L3, exactly one active copy P3 is committed at exercise 2, with answer 1 equal to “apple”.
Stimulus: Choose Start again for the same learner and lesson.
Expected result: The view opens exercise 2. A fresh read finds exactly one active copy with identity P3 at exercise 2 and the same history, just “apple” for exercise 1.

### S-04: A failed lookup is not an absent lesson

Kind: negative
Level: unit
Mode: automated
Precondition: For valid synthetic learner U4 and lesson L4, the repository double raises a known lookup error and starts with zero recorded saves.
Stimulus: Request Start once through StartLesson.handle.
Expected result: The caller observes a lookup failure under the existing use-case error contract, no lesson view is returned and the repository records zero save requests.

## Acceptance mapping

- AC-01 -> S-01
- AC-02 -> S-02
- AC-03 -> S-03
- RISK-01 -> S-04

## Environment & data

Use a disposable Student test database with the project schema. For each integration
case, create a distinct synthetic learner and a two-exercise lesson accessible to that
learner. Commit the stated starting progress separately. After Start commits, read all
active copies for that learner and lesson in a new transaction, not through the lookup
under test. Compare identity, current exercise and saved answers. Discard the database
after the checks, including on failure. Use only local test credentials. For the unit
case, reset the double before use; no database or external service is needed.

## Risks & assumptions

- RISK-01: Treating a lookup failure as no active lesson could create duplicate progress despite the error path in D-01.

Assume the test environment allows independent reads of persisted progress. The view
alone cannot rule out a duplicate. The unit check does not verify database availability.

## Entry / exit criteria

### Entry

The sponsor has approved this plan. The candidate builds, the four automated checks
are available, and the isolated fixtures and independent reads are available to QA.

### Exit

The QA Tester has independently executed all four scenarios on the candidate and reported
a pass with evidence for each, including the before and after state for both re-entry
cases. All three acceptance criteria are satisfied, no blocking finding remains and the
sponsor has accepted any residual risk.
