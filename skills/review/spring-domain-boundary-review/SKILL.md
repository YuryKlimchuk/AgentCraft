---
name: spring-domain-boundary-review
description: Traces Spring call paths and the ownership of domain rules and state. Use the applicable parts when a change touches Spring wiring, persistence or an established domain boundary.
---

# Spring and domain boundary review

1. Identify the target's real boundaries from the approved design, public APIs,
   package conventions and configuration. Sketch the changed call from its entry point
   to the decision and the write. Use only the layers that exist. A controller calling
   a repository is not by itself a finding.
2. **Follow responsibility.** Which component interprets input, coordinates the operation
   and enforces the rule? If a controller now decides which transitions are legal, check
   whether another caller goes through the same guard. Point to the duplicated predicate
   or bypass. Do not move transport validation into a domain object by default.
3. **Check encapsulation.** Where the model has an aggregate, follow identity and state
   changes through its public operations. Can a new reference mutate a child or collection
   without the owner's invariant? Across modules, compare a new import with the actual
   exposed contract. Name the internal type or storage detail that now leaks and which
   consumers would have to change with it.
4. **Read the wiring behind the annotations.** For a changed Spring path, inspect bean
   selection, the calling object, transaction configuration and existing outer boundary.
   In proxy mode a call through `this` bypasses transactional advice on the called method.
   An outer transaction may still exist. Identify the specific lost guarantee, such as
   an intended independent commit, before raising a defect. Do not infer this from an
   annotation alone or assume proxy mode in a woven application.
5. **Follow failure and persistence.** Distinguish an empty result from an exception,
   mapping from mutation and an event publication from a committed change. Show which
   newly coupled operation can escape a rollback or require a live persistence context.
   If configuration is unknown, name the missing fact instead of claiming a runtime result.

[Spring transaction advice](https://docs.spring.io/spring-framework/reference/data-access/transaction/declarative/annotations.html)
explains the proxy distinction. In a [Spring PetClinic change](https://github.com/spring-projects/spring-petclinic/commit/472575378c7b377862cc01b713cab38eaa8f9c64),
`Owner.addVisit` lets the controller request a transition without navigating the owner's
pets. Ask what knowledge the caller loses in return for the extra method. Do not make
that example a rule for projects with different ownership.
