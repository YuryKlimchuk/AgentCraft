---
name: spring-module-boundaries
description: Implements Java Spring Boot changes within existing feature modules and adapter boundaries. Use when adding a use case, endpoint, or dependency between modules.
---

# Spring module boundaries

1. Read the build and locate the package that owns the feature. Trace an existing
   operation through its caller, use case, domain logic, and infrastructure. Follow
   the target's package structure rather than copying layers from another project.
2. Keep the web, bot, and messaging adapters thin. Translate input, delegate to the
   use case, and map results to the transport contract. Keep HTTP status, validation
   responses, and the project's error format stable unless a change is approved.
   Do not expose persistence entities as response objects.
3. Put application coordination in the use case and business invariants in the domain
   when those layers exist. Depend on a port when the module already uses one. Keep
   framework and storage details out of the domain if that is its current boundary.
   Prefer feature-local code to a shared helper that has no second consumer.
4. Use the owning module's public API or its agreed event contract. Do not reach into
   another module's internal classes or repository. If the project uses Spring Modulith,
   preserve `package-info.java`, named interfaces, and declared dependencies; run the
   existing architecture check. `ApplicationModules.of(App.class).verify()` is the
   standard structural check when the project chooses to use it.
5. Where a module already wires implementations in configuration with `@Bean`, keep
   that boundary. In a project using component scanning, match its stereotypes and
   constructor injection instead. Do not introduce Modulith, ports, new event
   infrastructure, or a new package hierarchy to deliver an unrelated small change.

**Example:** For an approved query in a feature that already has an API and persistence
adapter, extend that feature's query use case and map the response at its boundary. Don't
inject the storage adapter into a neighbouring module or put the query in a common package.

Reference: [Spring Modulith module verification](https://docs.spring.io/spring-modulith/reference/verification.html).
