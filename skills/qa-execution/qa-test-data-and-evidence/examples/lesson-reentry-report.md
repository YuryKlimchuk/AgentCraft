# English Tutor: lesson re-entry (illustrative QA report, no application run)

## Candidate and plan

Candidate: Student snapshot demo-r17, including its automated checks.
Plan: English Tutor “repeat Start on an active lesson”, test-plan.md v1, assumed sponsor approval demo-A1.
Environment: Isolated Linux test host, Java 21, Spring Boot 3.5, disposable PostgreSQL 16 with Student schema r17.

## Entry criteria

**Hypothetical only.** All revisions, approvals, fixtures, readouts, evidence references
and findings below are illustrative. No application was run or screenshot taken.

- Plan approval: met, demo-A1 for v1.
- Candidate builds: met, demo-r17 implementation report, build exit 0. Automated checks available: met, three integration cases and one unit case in the Student test bundle.
- Isolated fixtures and independent reads: met, separate synthetic learners with access to their own two-exercise lessons. Local test credentials only.

Assume an independent run of `java -jar student-checks-demo-r17.jar`: four cases ran,
none skipped, exit 0. The S-02 assertion checks only the returned exercise. The separate
row readout below contradicts the plan despite the green command.

Each case calls `StartLesson.handle` once with its learner and lesson IDs. For S-01
through S-03 the bundle commits each fixture separately and reads **all** active rows
for that pair in fresh transactions before Start and after it commits, independently
of the application lookup. It discards the database after the run. S-04 uses only the
reset repository double.

## Scenario results

| Scenario | Status | Fixture | Expected | Actual | Evidence | Finding |
| --- | --- | --- | --- | --- | --- | --- |
| S-01 | PASS | FX-01: U1, L1, no progress | Return exercise 1, one active row at 1 without answers | Returned 1, P1 only at 1, no answers | E-01 | none |
| S-02 | FAIL | FX-02: U2, L2, P2 at 1 without answers | Return exercise 1, P2 only at 1, no answers | Returned 1, P2 and P9 at 1, both unanswered | E-02 | F-01 |
| S-03 | PASS | FX-03: U3, L3, P3 at 2, answer 1 = “apple” | Return exercise 2, P3 only at 2, retain just “apple” | Returned 2, P3 only at 2, only answer 1 = “apple” | E-03 | none |
| S-04 | PASS | FX-04: U4, L4, lookup throws LookupError | Propagate lookup error, no view or save | LookupError reached caller, no view, 0 saves | E-04 | none |

## Acceptance closure

- AC-01: met at the planned use-case boundary. S-01 PASS, the first Start returns exercise 1 (E-01).
- AC-02: not met. S-02 FAIL, two active copies after the repeat Start before the first answer (E-02).
- AC-03: met at the planned use-case boundary. S-03 PASS, exercise 2 returned, one original copy at 2 with “apple” preserved (E-03).
- RISK-01: S-04 PASS, the simulated lookup failure did not trigger a save request (E-04). This does not establish database availability or actual database behaviour.

**Illustrative readouts** — the returned view and the independent state check:

- E-01: FX-01. Before: no rows. Returned exercise 1. After: one row P1, exercise 1, no answers.
- E-02: FX-02. Before: one row P2, exercise 1, no answers. Returned exercise 1. After: **two rows**, P2 and P9, both exercise 1, no answers.
- E-03: FX-03. Before: one row P3, exercise 2, answer 1 = “apple”. Returned exercise 2. After: **one row**, P3, exercise 2, answer 1 = “apple” only.
- E-04: FX-04. Before: lookup configured to throw LookupError, save count 0. After: one lookup for U4 and L4, caller received LookupError, no view, save count 0.

A screenshot could show the exercise visible to a learner. These integration cases
observe a returned view, not a rendered screen. The **fresh database reads** distinguish
the duplicate in E-02 from the single preserved record in E-03.

## Findings

- F-01: S-02, Student StartLesson.handle, demo-r17 on PostgreSQL 16. Commit FX-02, call Start once for U2 and L2, then read all active copies after commit. Expected P2 alone; found P2 and P9 at exercise 1 without answers (E-02). Progress could diverge. severity: major; category: correctness; blocking: true; userDecisionRequired: false; recommendation: preserve the existing unanswered lesson and assert the committed row count and identity on re-entry; resolution: open.

## Exit criteria

- Automated integration S-01 to S-03: 3 total, 3 executed, 2 passed, 1 failed, 0 blocked, 0 not executed.
- Automated unit S-04: 1 total, 1 executed, 1 passed, 0 failed, 0 blocked, 0 not executed.

**NOT MET.** All four cases executed independently with evidence, including both
re-entry baselines and final states. Only three passed. Two of three acceptance criteria
are met; AC-02 and open blocker F-01 prevent exit. Sponsor acceptance of residual risk
is not established. Simultaneous starts and completed lessons remain outside this plan.
