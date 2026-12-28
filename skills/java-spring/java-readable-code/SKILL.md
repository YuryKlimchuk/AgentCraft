---
name: java-readable-code
description: Writes Java in a style consistent with the maintainer's Spring Boot projects. Use for Java implementation and when choosing names, DTOs, value types, or dependency wiring.
---

# Readable Java

## Start with the target

Read the project instructions, Maven POM or other build configuration, formatter rules,
and two nearby examples (implementation and test). Match that project's Java and Spring
Boot versions and existing conventions. Prefer its build wrapper where present. These
preferences fill gaps; they do not justify rewriting surrounding code.

## Preferences

- **Name the business concept.** Prefer `lessonId`, `dueDate`, and `recordReview` over
  `id2`, `data`, and `process` when the specific names make the code easier to read.
  Use the project's established suffixes for use cases, DTOs, and adapters instead of
  normalizing them across repositories.
- **Use records for value-shaped types** such as requests, read views, and typed IDs
  where the target already follows that pattern. Keep a domain aggregate as a type with
  behaviour and invariants, not a bag of public setters. Do not convert an existing
  public type, JPA entity, or JSON contract merely to make types look alike.
- **Make dependencies visible.** Use constructor injection and final dependencies.
  Match explicit constructors or the project's existing Lombok style. Use an injected
  `Clock` for business rules that depend on the current time when that fits the design.
- **Be explicit about null semantics.** Use `Objects.requireNonNull` at a construction or
  method boundary where null is invalid and a named guard clarifies the contract. Treat
  null, blank input, and empty collections as equivalent only if the contract says so.
  Prefer familiar JDK methods; reuse Spring or Commons utilities if the target already
  uses them and their semantics match. Do not add a dependency just to shorten a check.
- **Choose the clearer form.** Use `var` when the type is evident from the expression;
  keep an explicit type when it clarifies a boundary. Use streams for a short transform
  or filter, and ordinary control flow for branches, state changes, or multi-step logic.
  Keep mappers at the boundary, using the target's handwritten or generated style.
- **Comment the reason, not the syntax.** Explain a non-obvious invariant, compatibility
  choice, or trade-off in the target project's language. Don't leave comments that merely
  paraphrase the next line, or reformat unrelated code.

**Example:** For a new operation in a feature whose other methods take a `LessonId`,
accept that same value type rather than adding a second convention based on raw UUIDs.
At a transport boundary where the existing contract uses a string, map to the value type
without changing the public representation.
