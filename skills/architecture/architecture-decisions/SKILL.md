---
name: architecture-decisions
description: Compares concrete design alternatives and justifies patterns and dependencies. Use when a choice affects structure, contracts, compatibility or operational cost.
---

# Architecture decisions

Start with the requirement and constraint that make a choice necessary. Compare the
smallest change in the current design with a credible alternative. Select one, name the
affected design element and state the benefit, cost and failure or migration implications.
Do not send a menu of alternatives to implementation. One sentence can explain a local
choice; reserve a separate decision record for changes that warrant it in this project.

## When a pattern earns its place

- **Strategy:** identify the algorithms that already vary, their common contract and who
  selects one. Specify the selection key and what happens for missing or duplicate matches.
  A simple guard or a single policy is not a family of strategies.
- **Wrapper:** to add behaviour around the same contract, name the delegate, insertion
  point and order. Explain which results and errors pass through. For example, putting
  a retry wrapper inside a failed transaction can repeat work in an unusable transaction.
  Do not add a pass-through layer that owns no behaviour.
- **Adapter:** when two contracts differ, name both sides and specify the mapping of
  values, units, identities and failures. Reuse an existing adapter if it owns this
  translation. A second interface mirroring the first is not a translation.

## Library decisions

Identify the exact library, artifact coordinates and API needed, not “use a parser”.
Compare the JDK, existing dependencies and a new library against the required behaviour.
For example, if the application already uses Jackson 2, check whether its configured
`ObjectMapper` from `com.fasterxml.jackson.core:jackson-databind` handles the required
input and failure semantics before proposing another codec.

Use the project's approved version or dependency management. Cite the effective version
and its source, check the Java and Spring Boot compatibility range, transitive conflicts,
licence and operational constraints as relevant. A release appearing in documentation is
not evidence that the target supports it. If a new dependency or override is necessary,
record the exact proposal, alternatives and impact for sponsor approval. Mark unresolved
compatibility as a blocker, not a choice left to the Developer.
