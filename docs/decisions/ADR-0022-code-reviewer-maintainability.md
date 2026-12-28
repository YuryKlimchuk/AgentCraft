# ADR-0022: Independent code review for maintainability

- Status: Accepted

## Context

The [implementation checks](ADR-0016-machine-quality-gates.md) can establish that a
change builds, passes configured checks and fits a size budget. They cannot tell whether
an apparently small edit splits ownership of one rule across two classes. Conversely,
reading a save call does not establish what a database committed. That distinction matters
for the last of the [seven role profiles](ADR-0003-seven-agent-roles.md).

## Decision

Make the [Code Reviewer](../../agents/code-reviewer.md) an independent, **static** reader
of the complete change. Judge how a maintainer can understand, modify and test it against
the target's conventions, approved scope and design. Require a changed location, concrete
mechanism, consequence and proportionate recommendation. Include correctness and
reliability defects visible in code; omit personal style and hypothetical future needs.

Assign four techniques:

- `review-change-in-context` — compare the pinned snapshots and trace decisions through
  callers and neighbouring code, distinguishing regressions from existing debt.
- `java-code-maintainability-review` — read names, control flow, responsibility, coupling,
  exposed state and test seams in the target's Java idioms.
- `spring-domain-boundary-review` — check actual Spring invocation paths and established
  domain ownership, not adherence to a preferred layering scheme.
- `actionable-review-findings` — distinguish blockers from suggestions and re-evaluate
  each cause after a fix.

Apply stack guidance only where present. Review changed tests as maintainable code and
as evidence of dependencies, not to decide coverage. Unlike the earlier contract, this
role runs no builds or tests and prepares no environment. The Developer owns implementation,
verification and fixes; the [QA Tester](ADR-0021-qa-tester-evidence.md) owns independent
execution, observations and acceptance mapping. Approved documents are inputs, not review
outputs. Keep the verdict in the final message, separate from acceptance.

## Evidence and trade-offs

- Google's [review standard](https://google.github.io/eng-practices/review/reviewer/standard.html),
  [review criteria](https://google.github.io/eng-practices/review/reviewer/looking-for.html)
  and [comment guidance](https://google.github.io/eng-practices/review/reviewer/comments.html)
  favour code health over perfection, reading the wider context, and explaining the
  reason and priority of a comment. Adopt those principles, not optional reviewer
  execution: static review avoids duplicating QA but must label unobserved risks.
- In [Spring PetClinic commit 4725753](https://github.com/spring-projects/spring-petclinic/commit/472575378c7b377862cc01b713cab38eaa8f9c64),
  `VisitController.processNewVisitForm` changes from navigating `owner.getPet(petId)`
  and adding a visit on the pet to calling `owner.addVisit(petId, visit)`. `Owner`
  checks arguments and membership and delegates to the pet; the controller still saves
  the owner. The extra method buys a specific reduction in caller knowledge. A wrapper
  with no decision or hidden detail might not. This is a comparable change, not a
  mandate for a service layer, an aggregate per entity or a verdict on that repository.
- [Spring's transaction reference](https://docs.spring.io/spring-framework/reference/data-access/transaction/declarative/annotations.html)
  distinguishes proxy interception from weaving. Self-invocation bypasses the former;
  it does not prove that the caller has no transaction. Consult the actual configuration
  before claiming a missing guarantee. [Spring Modulith's module model](https://docs.spring.io/spring-modulith/reference/fundamentals.html)
  likewise distinguishes exposed interfaces from internals and allows open modules.
  Neither library is required by this profile.
- The [hypothetical English Tutor review](../../skills/review/actionable-review-findings/examples/lesson-reentry-review.md)
  applies the [approved example design](../../skills/architecture/design-to-implementation/examples/design.md)
  to an original Java diff. [Java's Optional contract](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/Optional.html)
  explains why a second predicate can turn a present value into absence.
  [Mockito's interaction guidance](https://javadoc.io/static/org.mockito/mockito-core/5.14.2/org/mockito/Mockito.html)
  explains why forbidding extra calls can over-specify a test. Here the former contradicts
  the no-write decision; the latter is a non-blocking maintenance cost. Neither finding
  is evidence from a running application.

## Consequences

**No new gate.** [QG-STYLE](../../quality-gates/QG-STYLE.md) already checks configured
style; [QG-EXISTING-TEST-CHANGES](../../quality-gates/QG-EXISTING-TEST-CHANGES.md) flags
paths, not the merit of an edit. Consume all five implementation records unchanged for
the pinned candidate. A report-shape check could count fields but not establish whether
a finding is justified; a subjective maintainability score would violate the
[machine gate model](../../quality-gates/README.md). A green candidate can still receive
`REQUEST CHANGES`, and a reasoned advisory test edit can coexist with review approval.
