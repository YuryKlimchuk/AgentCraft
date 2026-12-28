---
name: qa-scenario-execution
description: Executes approved automated and manual scenarios independently on a pinned candidate. Use to check readiness, classify observations and reconcile the run with the plan.
---

# QA scenario execution

1. Match the candidate to the implementation report and its machine checks. Identify the
   exact approved plan, entry conditions and exclusions. Compare the available test cases
   and manual procedures with **every** scenario ID, level, mode and expected observation.
   A suite name or a prior green result does not establish that a case will run.
2. Check the actual environment before acting. Verify isolation, dependency versions,
   fixture reset and observation access. Run existing checks only if tool-generated build
   and test outputs and caches stay in a caller-authorised disposable location outside the
   target working tree. If a command would write to the project, change shared state or
   contact live services, report the blocker instead of altering the project or coverage.
3. For each automated case, run the prescribed project check and inspect case names,
   execution counts, skips, errors and assertion output. Match the exercised boundary:
   for example, a Spring test with a mock web environment does not establish behaviour
   across a live network connection. Record the command, exit result and decisive output.
   A successful invocation with no matching tests is not a pass.
4. For a manual case, verify the baseline, perform the specified actions in order and
   record what changed and what stayed fixed. For an exploratory case, stay within the
   approved question and record the path taken. Keep a failure visible even if a retry
   succeeds: record each attempt, what changed and any uncertainty.
5. Compare the observations with **all** expected clauses. State what was actually
   exercised: a returned view is not a rendered screen, and a mock call is not a commit.
   If an assertion is missing, use the planned independent observation or report the gap;
   never infer a pass from the command exit. A demonstrated contradiction is `FAIL`,
   even if the primary response looks right. If the test harness fails before
   the behaviour can be observed, report `BLOCKED` with the diagnostic, not a product
   failure. A case left unrun after a stop decision is `NOT EXECUTED`; name the decision.
   Reserve `PASS` for complete supporting observations.
6. Reconcile against the approved IDs, not the number of test methods. At each level,
   executed equals passed plus failed; total adds blocked and not executed. One method
   may cover several cases only if the corresponding stimuli and results are visible
   separately. On a new revision repeat the plan, including the original reproduction,
   and distinguish that evidence from the earlier run.

See [Spring Boot application testing](https://docs.spring.io/spring-boot/reference/testing/spring-boot-applications.html)
on mock and running-server environments, and the
[ISTQB Foundation Level syllabus](https://istqb.org/certifications/certified-tester-foundation-level-ctfl-v4-0/),
sections 1.4 and 2.2, on test activities, confirmation and regression testing.
