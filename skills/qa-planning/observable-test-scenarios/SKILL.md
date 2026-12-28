---
name: observable-test-scenarios
description: Turns approved behaviour into reproducible scenarios with observable results. Use to distinguish normal, rejected and boundary cases, especially when state must be preserved.
---

# Observable test scenarios

Start with a plausible wrong result. What could an observer measure that would expose
it? A second lesson can also open at exercise 1. Compare identity and the number of
active lessons, not just the exercise shown.

- **Choose distinct cases.** Group inputs or states with the same expected behaviour.
  Select a typical valid member, relevant invalid or denied cases and the points where
  behaviour changes. For an inclusive integer limit of 10, consider 9, 10 and 11. For a
  lifecycle, compare before and after the transition, including repeat actions and
  recovery where agreed. If the required result at a boundary is unknown, surface the
  decision rather than choosing a convenient answer.
- **Precondition:** specify actor, permissions, initial records and values that matter.
  Capture a baseline for anything that must survive the action. Supply an independent
  fixture per case rather than relying on an earlier scenario to pass.
- **Stimulus:** describe one triggering action or the precise sequence needed to expose
  the failure. Name the point of observation, not incidental button labels, private
  methods or a proposed implementation.
- **Expected result:** give values, counts or an agreed tolerance and observation window.
  Check both the response and important side effects. On failure, identify the error
  visible at the chosen boundary and what must not change. “No crash” does not establish
  that a rejected edit preserved the previous value.

For example, suppose an agreed rule rejects edits at and after a deadline:

```markdown
### S-05: Edit exactly at the deadline
Kind: boundary
Level: component
Mode: automated
Precondition: The owner has a saved entry “red” due at 12:00 UTC on 8 June 2026. The test clock reads that exact instant.
Stimulus: The owner submits “blue” as a replacement.
Expected result: The owner receives the deadline rejection and reopening the entry still shows “red”.
```

Specify how to control time, zone, random values or asynchronous completion using the
available test environment. Do not rely on sleeping until a deadline. For manual checks,
name the observations to record and how to decide the result just as precisely.

See the [Cucumber reference](https://cucumber.io/docs/gherkin/reference/#then) on
observable outcomes. Use the distinction between context, event and outcome without
requiring an executable specification.
