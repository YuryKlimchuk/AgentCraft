---
name: risk-based-test-planning
description: Prioritises verification by failure likelihood and impact. Use to set the depth of a test plan, identify regression risks or explain gaps to the sponsor.
---

# Risk-based test planning

1. Start with the approved scope and outcomes. For each changed path, ask who could be
   harmed, what could go wrong and what must remain intact. Compare the requirements
   with the design's failure paths and existing coverage. A successful response may
   hide lost data, duplicate work or an effect on the wrong account.
2. Separate **product risk** (a retry charges twice) from **execution risk** (the test
   account cannot expose charges). For each material product risk, describe a specific
   trigger and consequence. Use likelihood and impact separately: frequent edits, past
   failures and shared dependencies can increase likelihood; irreversible loss can
   warrant a strong check even on a rare path. Cite evidence or label uncertainty.
3. Keep at least one check for every required criterion. Spend additional effort where
   it can distinguish serious failures: vary state across a boundary, repeat an action,
   force an approved error path or check a neighbouring invariant. Avoid repeating the
   same assertion at every level. For a narrow fix, one case may cover several concerns
   if its expected result actually detects each failure.
4. Identify what the chosen evidence cannot show. For example, a sequential retry can
   expose duplicate creation but says nothing about two simultaneous requests. Respect
   exclusions. Do not silently add concurrency guarantees, performance targets or new
   requirements to close a risk.
5. Turn execution risks into checkable prerequisites. Specify which build, permissions,
   data, dependency behaviour and observations must be available. State what evidence
   would close each risk and what remains for a sponsor decision. A missing read-back
   cannot be remedied by accepting a success message in place of persisted state.

For the distinction between product risk, project risk and risk-based selection, see
[ISTQB Foundation Level](https://istqb.org/certifications/certified-tester-foundation-level-ctfl-v4-0/),
syllabus sections 5.1 and 5.2.
