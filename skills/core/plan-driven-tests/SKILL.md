---
name: plan-driven-tests
description: Converts approved automated test scenarios into deterministic tests with traceable assertions. Use when implementing new behaviour or adding regression coverage for an approved fix.
---

# Plan-driven tests

## Method

1. For each automated scenario in scope, capture its ID, precondition, stimulus, expected
   result, and required test level. Reuse an existing test only when its setup and
   assertions actually cover the scenario.
2. Follow the repository's test conventions. Set up only the necessary data, exercise
   the public behaviour at the stated level, and assert the observable result. Use
   isolated data and deterministic fixtures; avoid timing sleeps, shared state, and
   assertions on incidental internals.
3. For an approved change to behaviour, where practical, check that the new assertion
   fails for the intended reason before the fix and passes afterwards. A failure from
   a broken fixture, missing dependency, or compile error is not evidence that the
   assertion detects the behaviour.
4. Add the negative or boundary cases required by the plan. Do not downgrade the test
   level, rewrite the expected result, or remove existing assertions to get a pass.
   When a scenario cannot be automated as written, record the reason and rely on the
   role contract for escalation rather than silently substituting another check.
5. Leave a mapping from scenario IDs to test files or cases and record any coverage not
   executed. An automated test result does not replace independent QA verification.

## Example

For a scenario that expects an empty collection to produce an explicit empty state,
assert the returned state for empty input. A test that only asserts that the call does
not throw will not catch a generic default response.
