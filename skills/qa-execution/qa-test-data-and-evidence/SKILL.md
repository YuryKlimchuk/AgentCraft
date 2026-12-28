---
name: qa-test-data-and-evidence
description: Pairs isolated synthetic inputs with reproducible before and after observations. Use to substantiate scenario outcomes with compact, sanitised evidence from the tested boundary.
---

# QA test data and evidence

Make each result answerable without guessing which records, run or environment it used.

- **Identify the run.** Give the candidate revision, approved plan version, actual runtime,
  dependency and schema versions where relevant. Identify each fixture separately from
  the scenario and evidence, for example `S-02`, `FX-02` and `E-02`. A label is useful
  only if the reader can find the data or observation it names.
- **Isolate the input.** Use disposable, synthetic data with known permissions. Name the
  actor, target, request values, relevant clock or seed, and how the fixture is reset.
  Verify the starting state rather than assuming setup succeeded. Do not depend on the
  previous case's side effects. If blocked, identify the unavailable fixture or condition.
- **Read both sides.** Apply the stimulus exactly as planned, then observe at the agreed
  completion point. Compare the same keys, counts, values and units before and after.
  For a negative case, capture both the rejection and evidence that prohibited effects
  did not occur. A missing log line alone rarely establishes a missing write.
- **Choose evidence that can distinguish the failure.** For HTTP, quote the method,
  sanitised target and input, response status and relevant fields. For committed data,
  use an independent fresh read after commit, scoped to the fixture. Count all matching
  rows, not just the first one returned by the operation under test. For a log, quote
  the bounded event with its test correlation ID. For a double, show the configured
  response and recorded calls; do not describe them as database observations.
- **Leave a usable reference.** Quote a short result in Evidence or use a bare ID, e.g.
  `E-02`, and define it once in Acceptance closure: `- E-02: FX-02. Before: ... After: ...`.
  Alternatively cite an authorised observation the recipient can inspect, with a precise
  case, step or time. Do not point to a discarded file. Exclude real user data, tokens,
  cookies, connection strings and unrelated records. Verify that a redaction has not
  removed the distinction being tested. Dispose of temporary fixtures even on failure;
  report cleanup problems.

The [illustrative lesson re-entry report](examples/lesson-reentry-report.md) and its
[before/after diagram](examples/lesson-reentry-quality-data.svg) show why a correct returned
exercise and a duplicate database row can coexist. Neither is evidence of a real run.

See [Spring test-managed transactions](https://docs.spring.io/spring-framework/reference/testing/testcontext-framework/tx.html)
on rollback and false positives. A flush is not proof of a commit visible to a new reader.
