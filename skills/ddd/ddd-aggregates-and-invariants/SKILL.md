---
name: ddd-aggregates-and-invariants
description: Implements approved domain invariants through behaviour on aggregates, entities, and value objects. Use for domain commands, lifecycle transitions, or creation rules.
---

# DDD aggregates and invariants

1. Write down what must be true before and after the command, and what must remain
   unchanged on rejection. Identify the aggregate root that owns the consistency
   boundary. Follow the approved boundary; do not make a single large aggregate just
   because objects are related. For a stateful command, a compact table of current state,
   guard, next state, changed facts, and repeat behaviour can make the rule testable.
2. Use domain verbs that describe intent, such as closing a thread or recording a
   review. Put a rule where the required state lives. Check state-dependent rules before
   mutating anything; an invalid command must not partially change the aggregate.
   Keep transport validation and loading of other aggregates outside the domain operation.
3. Use identity for entities and value equality for value objects. Use a typed ID when
   it prevents mixing unrelated identities. Put normalization and validation for a value
   in one clear construction path. Use a factory or reusable rule object when creation
   has genuine complexity, not just to wrap a constructor. When an invariant always
   applies, make sure alternate construction paths cannot silently bypass it.
4. Use named creation when it expresses a business operation. Keep reconstitution
   distinct: a restored root or child keeps its stored identity and state and does not
   create a new business fact. Keep mutable collections behind the aggregate API;
   return a snapshot or a read-only view as the caller's contract requires.
5. Test the model directly, without starting the application or a database. Verify the valid transition,
   rejected transitions and unchanged fields, and repeat behaviour if the requirement
   calls for idempotence. Supply explicit dates or time when rules depend on them.

**English Tutor examples:** `SupportThread` owns the decision to accept or reject a message,
and closing an already closed thread must not change its messages. `WordInfo` has explicit
operations for correct and incorrect reviews instead of asking the caller to set counters.
Do not infer that every accessor in either model is a recommended public mutation point.
