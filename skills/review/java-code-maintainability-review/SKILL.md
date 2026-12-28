---
name: java-code-maintainability-review
description: Assesses Java names, control flow, cohesion, encapsulation and test seams. Use for changed Java production or test code in the target's language version and idioms.
---

# Java maintainability review

Read the changed API at a call site before reading its body. Check the target's Java
release and neighbouring implementation and test conventions. Use these questions to
find specific costs, not to score classes or enforce a preferred syntax.

- **Can the caller tell what it buys?** Compare domain names, parameter order, units,
  nullability and side effects with actual use. A method named `findLesson` that now
  persists a missing lesson conceals a write from existing read callers. Point to a
  caller affected by that promise, not just a name you like better.
- **Can a reader follow the branches?** Trace guard clauses, fallback evaluation,
  exception translation and mutation in execution order. In `active.orElse(saveNew())`,
  Java evaluates the argument even when `active` is present. If `saveNew` persists,
  the apparent fallback writes on both paths. If it returns a cheap constant there is
  no such defect. Do not prescribe streams over loops or vice versa.
- **What belongs together?** Identify which decisions must change together and which
  have different owners. Look for transport details inside a reusable calculation,
  mutable collections escaping a guard, or an extra public setter used only for setup.
  Explain which caller now needs internal knowledge or can bypass a rule.
- **Is the extension point earning its cost?** Trace actual variants and dependencies.
  A single implementation may still isolate a clock or remote service. A factory and
  registry that only repeat the same fixed choice add places to update. Compare with
  the smallest alternative that preserves the required boundary, not hypothetical reuse.
- **What does changed test code reveal?** Read setup, action and assertions together.
  Does a new global time source force sleeps or shared resets despite an existing clock
  seam? Does a test name describe the rule, or does the test mirror private call order?
  Identify which harmless refactor would break it. Interaction order can itself be the
  contract; distinguish that case before suggesting a narrower assertion.

See the [Java invocation rules](https://docs.oracle.com/javase/specs/jls/se21/html/jls-15.html#jls-15.12.4.2)
and [Optional API](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/Optional.html)
for the Java 21 example, and [Mockito's interaction guidance](https://javadoc.io/static/org.mockito/mockito-core/5.14.2/org/mockito/Mockito.html)
when that library is already in use.
