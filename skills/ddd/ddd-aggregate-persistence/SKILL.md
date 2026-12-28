---
name: ddd-aggregate-persistence
description: Preserves aggregate identity, child state, and business consistency through repository adapters. Use when changing a DDD write path, reconstitution mapping, or read projection.
---

# DDD aggregate persistence

1. Trace the write: load the root through its repository port, invoke the domain
   behaviour, then persist the result through the existing adapter and transaction
   boundary. Keep persistence mechanics in infrastructure where the project separates
   domain and storage. Do not expose a child repository to callers so they can bypass
   the root's write rules.
2. Treat reconstitution as restoring a snapshot, not executing a creation command.
   Preserve identifiers, business timestamps, status, child identity and any meaningful
   collection order. A restore should not generate fresh IDs, substitute the current
   time, publish a creation event, or discard a stored value without an approved
   compatibility rule. Map new and removed children according to the aggregate's
   ownership and the approved storage contract.
3. For a read-only result, allow a query or projection that loads just the required
   data. A partial projection is not a writable aggregate and must not be passed to
   the root's save path. Do not add a separate storage model or query infrastructure
   just to label the design as CQRS.
4. When a change updates only a child, verify that the intended concurrency guarantee
   still covers the update. If concurrent writes matter, check that the root version
   or other approved mechanism actually detects a conflicting write. Retry only when
   specified: reload in a fresh transaction, rerun the domain rules, and make sure
   the retry cannot repeat a non-transactional side effect. For a rule spanning multiple
   roots, a preflight query alone does not enforce uniqueness under concurrency; verify the
   approved atomic enforcement and test two competing requests.
5. Test save → independent reload → next domain operation. Assert the stable values
   and any business-significant ordering. For a write with concurrency guarantees,
   use an integration test that commits through separate transactions, not just a
   mock assertion that the repository was called.

**English Tutor example:** Dictionary tests verify that translations keep their order
after reload. A child-only update needs explicit attention to root versioning in the
current mapping. Treat that as a reason to test your mapping, not a rule to copy its
locking implementation into every aggregate. Student's one-active-lesson rule also has a
separate integration check for racing starts and for the database rejecting a duplicate.
