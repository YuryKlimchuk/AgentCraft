---
name: test-plan-traceability
description: Links approved criteria and named risks to test scenarios in both directions. Use to prepare a plan for approval or assess coverage after an input changes.
---

# Test plan traceability

1. Identify the exact approved requirements and design. Take `AC` IDs from the Analyst's
   acceptance criteria, not requirement numbers or implementation tasks. Note each
   condition and outcome, including what should remain unchanged. Use the design to
   locate failure paths and observation points, not to replace the expected behaviour.
2. If the change has an agreed brief, take `B` IDs and phases from its success criteria.
   Map every `pre-release` measure. Preserve the population, denominator, threshold,
   observation window and evidence source. For example, “8 of 10 learners finish unaided
   within five minutes” needs a timed observation of those learners. An automated happy
   path cannot establish this. Keep `post-release` measures out of the mapping and exit
   criteria: later adoption needs actual follow-up evidence, not a QA prediction.
3. Give each distinct check a stable `S` ID. For an additional failure mode not covered
   by a criterion, define a unique risk under **Risks & assumptions**, for example
   `- RISK-01: A retry could issue a second receipt.` Do not promote that risk to a new
   acceptance criterion or use it to bypass a missing decision about expected behaviour.
4. Under **Acceptance mapping**, write one line per source ID. For example, if the
   brief includes a pre-release pilot and a separate receipt risk is defined:

   ```markdown
   - AC-01 -> S-01, S-02
   - B-01 -> S-03
   - RISK-01 -> S-04
   ```

   Read forwards: would the linked results together catch a violation of every part of
   the criterion? Read backwards: what evidence does each scenario contribute to each
   linked criterion or risk? Remove unsupported links and resolve orphan cases. Never
   assign the same ID to different scenarios or repeat a link to inflate coverage.
5. For a revision, compare the pinned inputs, not just their IDs. Reconsider affected
   fixtures, expected results, exclusions and exit conditions even if an ID survived.
   Highlight changes, retain stable references for unchanged cases and check the new
   plan before renewed approval. A complete mapping shows intended coverage, not results.

See the [hypothetical English Tutor plan](examples/test-plan.md) for a bounded fix
without a product brief. The lookup failure serves a design risk rather than an invented
fourth acceptance criterion.
