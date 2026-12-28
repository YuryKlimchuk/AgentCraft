---
name: spring-data-persistence
description: Changes Spring Data JPA queries, persistence mappings, and transactions with predictable SQL and database behaviour. Use for repository changes, migrations, or write use cases.
---

# Spring Data persistence

1. Trace the write or read from the use case to the existing repository, mapping, and
   transaction boundary. If the project separates domain objects from JPA entities,
   keep Spring Data repositories and mapping in the persistence adapter. Do not split
   an existing model just to apply this skill.
2. Define what the query needs to load. For lists, check that related data will not
   be loaded once per row. Use a projection for read-only views when it fits, or use
   an entity graph or a bounded fetch where the use case needs entities. Avoid
   collection fetch joins with paging; prefer paging stable root IDs or selecting an
   appropriate projection. Include a deterministic tie-breaker in ordered pages.
3. Keep a multi-step database write in its existing transactional use case or approved
   boundary. Verify that calls requiring transactional interception go through the
   Spring proxy; a same-instance call does not start a new transaction in default
   proxy mode. Read-only mode is an optimization hint, not a write guard. If rollback
   behaviour matters, check the project's rollback rules and test them.
4. Keep slow external calls outside database transactions when the design permits. If
   a side effect must reflect only committed state, follow the project's established
   after-commit mechanism. If reliable delivery is required, don't assume an in-process
   callback is durable. Don't add propagation modes, retries, locks, or event delivery
   infrastructure unless the approved design calls for them.
5. Use the project's migration tool when changing the schema. Add a new migration
   instead of editing one already applied. For database-specific queries, constraints,
   rollback, or migration behaviour, verify on the same database engine as production
   in an isolated test environment; flush and reload when testing persisted state.

**Check before handoff:** What gets read or written, in which transaction, and what test
would fail if the SQL, mapping, or constraint were wrong?

References: [Spring transaction annotations](https://docs.spring.io/spring-framework/reference/data-access/transaction/declarative/annotations.html)
and [Spring Data JPA projections](https://docs.spring.io/spring-data/jpa/reference/repositories/projections.html).
