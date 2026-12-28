---
name: architecture-baseline
description: Traces an approved change to the current implementation and its constraints. Use before selecting a design or revising one against a changed codebase.
---

# Architecture baseline

1. Identify the approved requirements version. Pick the entry point for an affected
   criterion and trace a real path from the caller to the result, including where state
   is read or written. Follow rejection paths if they could already have side effects.
   Cite specific files, symbols or contracts, not just a list of modules.
2. Compare that path with a neighbouring operation and its tests. Which behaviour is a
   public promise, which is an implementation convention and which is only reported?
   For a defect, identify where actual behaviour diverges from the criterion. Label a
   suspected cause as such when the evidence cannot establish it.
3. Check decisions, module visibility and the build for constraints on the affected
   code. For a runtime change, identify the deployed Java and Spring Boot versions,
   managed dependencies, enabled configuration and relevant external systems. Distinguish
   declared defaults from values known to be deployed. Do not infer production behaviour
   solely from a test profile.
4. Name the smallest change location and the contracts that must stay stable. Widen the
   inspection only when the change crosses a boundary, affects stored data or introduces
   a new failure mode. If an unknown could change the choice, state what would settle it.

**Output:** A short Context section grounded in the target revision. Keep proposed classes
and dependencies in Design, not in the account of what exists. For a local guard, the
entry method, current branch and affected caller may be the whole baseline.
