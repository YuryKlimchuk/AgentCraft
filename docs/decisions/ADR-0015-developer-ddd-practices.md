# ADR-0015: Domain-driven design in the Developer profile

- Status: Accepted

## Context

[ADR-0014](ADR-0014-developer-java-spring-profile.md) defines the Java and Spring Boot
profile. The maintainer chose Domain-Driven Design (DDD) and supplied English Tutor as
an example of the modelling style to teach. DDD here means a domain vocabulary,
explicit ownership and behaviour that preserves invariants, not a mandatory directory
layout or annotation set.

## Decision

- Add four skills under `skills/ddd/`: `ddd-context-contracts`,
  `ddd-aggregates-and-invariants`, `ddd-domain-events`, and `ddd-aggregate-persistence`.
  Assign them to the existing Developer role in addition to its core and Spring skills.
- Teach how to implement an approved model from the code examples. The skills do not
  authorise changes to a context boundary, consistency guarantee or approved design.
  Use matching abstractions where the domain needs them; do not make DDD a requirement
  to turn every query or CRUD record into a rich aggregate.
- Keep the skills independent of Spring, JPA, jMolecules and any event transport. The
  Java/Spring skills cover the mechanisms used when the target project has chosen them.
  Do not add a dependency or a new role assignment as part of this decision.

## Source review

Examples are derived from the [English Tutor snapshot](https://github.com/ex-senla/english-tutor-ai-agent/tree/1e808af0a59a45b81afffd5ae63930cf6661e7c2),
using the matching local checkout. Paths below are relative to its
`src/{main,test}/java/com/hydroyura/eta/` directories:

| Skill | Observed patterns |
|---|---|
| Context contracts | `exercise/package-info.java` declares named dependencies on Dictionary; `exercise/application/usecase/GenerateExerciseUseCase.java` calls the `FindWords` API; `ModuleVerificationTest.java` checks module structure. |
| Aggregates and invariants | `support/domain/thread/SupportThread.java` owns message validation and close behaviour; `SupportThreadTest.java` exercises rejected and repeated transitions and preserved message IDs. `dictionary/domain/word/WordInfo.java` names review operations; `WordFactory.java` normalises input and checks creation rules. |
| Domain events | `dictionary/application/usecase/RecordWordReviewAttempt.java` stores status transitions via `WordStatusEventRepository`; `WordStatusEventAppendOnlyGuardTest.java` checks the append-only port. `teacher/application/usecase/RegisterTeacherUseCase.java` publishes registration, and `teacher/application/event/TeacherRegisteredEventListener.java` reacts after commit for demo provisioning. |
| Aggregate persistence | `dictionary/infrastructure/persistence/JpaDictionaryRepository.java` maps the aggregate and accounts for child-only changes in root locking. `DictionaryPersistenceRoundTripTest.java` and `DictionaryOptimisticLockingIntegrationTest.java` verify ordered values and committed conflicts. `student/application/usecase/StartLessonActiveLessonInvariantIntegrationTest.java` separately checks a cross-root uniqueness rule. |

These are evidence and teaching examples, not transplanted implementation. In particular,
a mutable aggregate accessor is not a pattern to copy, a type called `Aggregate` can be a
read summary, and an append-only history is not automatically event sourcing.
