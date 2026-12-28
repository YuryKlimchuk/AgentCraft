# ADR-0014: Java and Spring Boot for the Developer profile

- Status: Accepted

## Context

The maintainer chose Java and Spring Boot for application development. The
[Developer pilot](ADR-0013-developer-skills-pilot.md) provided stack-independent techniques;
it did not express the stack or the maintainer's Java conventions.

## Decision

- Keep the existing Developer role and assign four additional skills: `java-readable-code`,
  `spring-module-boundaries`, `spring-data-persistence`, and `spring-boot-test-slices`.
- Treat Java and Spring Boot as the application's stack. Where a target already has
  build and design decisions, use its versions, structure, and dependencies. Neither the
  contract nor the skills select a version, persistence engine, or mapper for every project,
  or turn routine changes into migrations.
- Prefer visible constructor dependencies and domain-oriented names. Reuse typed IDs and
  record DTOs where the target does. In modular projects, prefer feature-based packages,
  a narrow module API, and mapping at the boundary. Do not make Lombok, MapStruct, Spring
  Modulith, PostgreSQL, or a REST response envelope unconditional requirements.
- Keep the skills in the normal catalogue and assign them only to Developer. No external
  skill packs, dependencies, execution machinery, or other role assignments are added.

## Evidence and sources

- [ForgeFlow instructions](https://github.com/YuryKlimchuk/forgeflow/blob/634a6bbca96f180d9a2c9b73192dc08861e58e26/AGENTS.md)
  explicitly favour business-language modules, constructor-friendly Java conventions, and
  existing contracts. Its [catalogue implementation](https://github.com/YuryKlimchuk/forgeflow/tree/634a6bbca96f180d9a2c9b73192dc08861e58e26/src/main/java/com/hydroyura/forgeflow/catalog)
  and module tests provide concrete examples. The maintainer's local English Tutor
  repository (`1e808af`, notably `dictionary` and `audit`) independently shows feature
  boundaries, typed IDs and mapped storage. The two projects differ in Java version,
  constructor generation and mapper choice.
- [Chatgen](https://github.com/YuryKlimchuk/chatgen/blob/9122196b5057425413ee29a9f987eb51189d7395/pom.xml)
  and [Structum Core](https://github.com/YuryKlimchuk/structum-core/blob/a9552d4ab5f43694d43efab062fa5081cfad76a6/pom.xml)
  support the Maven and Boot preference, but are largely scaffolds and did not determine
  architecture rules. The maintainer's [Spring architecture notes](https://github.com/YuryKlimchuk/article-architecture-spring-app/blob/c5ff3ad5326a25e36010e74fb7a6ab7ab927120c/README.md)
  also discuss simpler layered structures as alternatives.
- AgentCraft's prior `java-code-style`, `spring-modulith-module`, `rest-api-conventions`,
  `spring-data-jpa`, `transactional-patterns`, and `testing-pyramid` skills at `be312d1`
  informed the topics. The new skills consolidate and rewrite the applicable guidance;
  they do not copy fixture code or impose the prior implementation's tool choices.
- The [Spring Tools skills guide](https://github.com/spring-projects/spring-tools/wiki/AI-Agent-Support)
  and [Amplicode's public catalogue](https://github.com/Amplicode/spring-skills) were surveyed
  for candidate topics, not vendored. Technical details are grounded in the upstream
  Spring reference guides linked from each Spring skill.
