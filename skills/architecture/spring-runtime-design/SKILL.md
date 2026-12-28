---
name: spring-runtime-design
description: Specifies Java and Spring Boot runtime behaviour, data consistency and compatibility. Use when a design changes requests, wiring, persistence, integrations or deployment.
---

# Spring runtime design

Trace the affected operation in execution order. Select only the issues the change
introduces or relies on. For unchanged behaviour, point to the existing mechanism.

1. **Entry and wiring.** Name the controller, listener or job and its injected use case.
   Identify concrete beans, registration and selection where multiple implementations
   exist. For new configuration give the key, safe default or required value, validation
   and startup behaviour when missing. Check active profiles and the project's actual
   Boot version; do not assume a starter or auto-configuration is present.
2. **Validation and failures.** Locate decoding and input constraints, authorisation,
   business checks and storage constraints. For each relevant failure identify the
   originating condition, responsible handler, public status or error code, and durable
   state after rejection. Preserve the existing error format and avoid exposing internal
   exceptions. A failed lookup is not an empty result.
3. **Transactions and persistence.** Name the transaction entry method, reads, writes,
   commit and rollback rules. In proxy-based Spring transactions check that the call
   crosses the proxy; a self-call does not start a new transaction. Specify repository
   operations, lookup keys, mapping and fetch shape. Preserve identities, order and
   version fields on reload. Address indexes or migration only where the change needs them.
4. **Races and external effects.** Trace two competing operations through commit. Choose
   the mechanism that enforces the invariant, such as a unique constraint for competing
   inserts or a version check for edits. State the loser's result and where a commit-time
   conflict is translated. Specify timeouts and retry limits for remote calls. Retry only
   when repetition is safe; describe duplicate handling and the outcome if a call fails
   after local commit. A database rollback cannot undo a remote side effect.
5. **Compatibility and release.** For a changed API, event, schema or configuration,
   check old readers with new writers and the reverse where versions overlap. Specify
   defaults for existing data, migration order, rollback limits and the signal that
   exposes a partial failure. For example, add and populate a field before making it
   mandatory; account for old writers until they are retired.

**Output:** An execution path and its relevant failure paths in the affected design
elements. Use the target version's [Spring transaction documentation](https://docs.spring.io/spring-framework/reference/data-access/transaction/declarative/annotations.html)
and [Spring Boot dependency versions](https://docs.spring.io/spring-boot/appendix/dependency-versions/coordinates.html)
when checking assumptions.
