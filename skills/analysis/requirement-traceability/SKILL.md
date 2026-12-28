---
name: requirement-traceability
description: Keeps stable links between the approved task, requirements, and acceptance criteria. Use when handing requirements to the Architect or revising them after a sponsor decision.
---

# Requirement traceability

1. Anchor every requirement in the sponsor's task, an agreed part of the product brief,
   or an approved decision. Point to existing obligations that must remain unchanged.
   If the source does not support a requested behaviour, mark the gap; do not make
   it mandatory by wording alone.
2. Give requirements IDs such as `R-01` and acceptance criteria IDs such as `AC-01`.
   Every requirement must have an associated acceptance criterion. Give an edge case
   its own criterion when it changes the expected outcome. Cite the applicable
   requirement from each criterion; do not copy the full requirement into multiple
   sections.
3. Keep the approved baseline visible when a decision changes. Preserve IDs while an
   obligation remains the same. For split, retired, or replaced obligations, record the
   old and new IDs and the sponsor's decision so consumers can tell what must be
   reconsidered. Do not silently revise approved requirements in place.
4. Check for duplicate IDs, missing criteria and broken references before handoff.
   A valid reference only proves the link exists; read the actual criterion to check it
   expresses the requirement. Leave the later mapping from criteria to test scenarios
   to QA planning.

**Output:** A reviewable requirements document with intact references, indication of any
changes since approval, and no duplicated test plan.

Reference: [IREB CPRE resources](https://cpre.ireb.org/en/downloads-and-resources/downloads)
for traceability to origins and downstream work products.
