---
name: spring-test-level-selection
description: Chooses a verification level and execution mode for Java and Spring Boot behaviour. Use when deciding which boundaries, dependencies and data a scenario must exercise.
---

# Spring test level selection

Inspect the target's Java and Spring Boot versions, available test facilities, project
conventions and approved design. Ask which defect would still escape if a collaborator
were replaced by a double. Pick the narrowest boundary that retains the relevant failure
mechanism. Describe the evidence needed, not test code or new dependencies.

| Level | Use when | What would not suffice |
|---|---|---|
| `unit` | A domain rule or use-case decision can be observed with ordinary Java objects and controlled collaborator responses. | A simulated repository cannot show that the real query selects the right rows. |
| `component` | One Spring slice or module must exercise actual behaviour such as request binding, validation, security or error translation. | Calling a controller directly bypasses the relevant framework behaviour. |
| `integration` | Wiring across boundaries, migrations, queries, transactions or committed effects matter. | A cached object or a test that always rolls back cannot prove a committed change. |
| `end-to-end` | The risk depends on the assembled user journey across deployed interfaces. | A successful backend response does not establish what the user sees. |
| `exploratory` | Investigation of a specific risk needs human judgement or adaptive actions. | “Try the feature” lacks a starting state, bounded charter and observable success conditions. |
| `non-functional` | An agreed property such as response time under a stated load has a measurement method and threshold. | A single fast local call cannot demonstrate a percentile under load. |

Choose mode separately. Prefer `automated` for repeatable checks with deterministic
inputs and observations. Use `manual` when human perception or interaction is essential,
for example observing whether pilot participants finish unaided. State who observes,
what to record and how to compare it to the agreed criterion. Split cases when different
levels or modes are needed. Do not relabel an unavailable integration check as manual
without preserving the required boundary and evidence.

For persistence, specify the relevant engine, schema and isolation. Use the project's
existing disposable database or supported Testcontainers setup when dialect or commit
behaviour matters. For a committed-state assertion, plan a fresh read outside the write
transaction. Distinguish that from a test of a repository error where a controlled failure
is enough. Name the fixtures, reset or disposal procedure, credentials source and any
clock or network controls. If the required facility is absent, record the gap rather
than changing the design or assuming a new library.

References: [Spring Boot application testing](https://docs.spring.io/spring-boot/reference/testing/spring-boot-applications.html),
[Spring Boot with Testcontainers](https://docs.spring.io/spring-boot/reference/testing/testcontainers.html)
and [The Practical Test Pyramid](https://martinfowler.com/articles/practical-test-pyramid.html).
