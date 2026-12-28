---
name: spring-boot-test-slices
description: Selects focused Java Spring Boot tests that preserve the approved verification level. Use when adding unit, MVC, JPA, module, or application integration tests.
---

# Spring Boot test slices

Check the target's Java and Boot versions, build wrapper, test dependencies, and nearest
tests first. Use the annotations and imports supported by that project rather than
assuming a particular Boot release.

| Behaviour to verify | Prefer when the approved plan permits it |
|---|---|
| Domain rule or use-case decision | Plain JUnit; use real value objects and mock only a collaborator whose behaviour needs controlling. |
| HTTP binding, validation, serialization, or status mapping | For Spring MVC, `@WebMvcTest` and `MockMvc` with the required collaborators. Keep the project's security policy and advice in the test as appropriate to the scenario. |
| JPA mappings, repository queries, or database constraints | `@DataJpaTest`; use the production database engine in a disposable container when dialect, SQL, constraints, or migrations matter. |
| Interaction within a Spring Modulith feature | Follow existing module tests, such as `@ApplicationModuleTest`, if Modulith is already in use. |
| Cross-module wiring, real configuration, or application flow | The project's integration-test setup, often `@SpringBootTest`; don't load the full application for a rule that can be tested without it. |

- Keep setup, action, and assertion easy to scan. Use the local naming style and test
  helpers. Control time, network responses, and other nondeterministic inputs when the
  scenario needs it; use isolated data and assert the resulting behaviour.
- Use Testcontainers and `@ServiceConnection` where the project already supports them;
  otherwise follow its existing test configuration. Do not add a dependency to make
  an example compile without approval.
- In a transactional JPA test, flush when verifying database-enforced behaviour and
  clear or reload to prove the result came from storage. To verify commit-time
  effects, use a test that actually commits an isolated transaction.
- Preserve the required test level and the approved scenario mapping. Report unavailable
  checks rather than counting a lighter substitute as equivalent.

References: [Spring Boot application testing](https://docs.spring.io/spring-boot/reference/testing/spring-boot-applications.html)
and [Spring Boot with Testcontainers](https://docs.spring.io/spring-boot/reference/testing/testcontainers.html).
