---
name: business-outcomes
description: Defines measurable product success criteria and interprets supplied evidence after delivery. Use when agreeing success thresholds or recommending a business acceptance decision.
---

# Business outcomes

1. Start with the desired change for the audience, then select an observable measure
   that could contradict the hypothesis. An implementation milestone is not itself a
   business outcome. Keep a proxy or guardrail visibly separate from the main outcome.
2. Assign a stable criterion ID such as `B-01`. Specify the population, measure,
   baseline, threshold, observation window and evidence source. For a rate, define
   which cases count in the numerator and denominator. For an unknown baseline,
   state the gap and how it can be resolved; never invent readouts.
3. Mark each criterion `pre-release` or `post-release`. Keep pre-release criteria
   feasible on the delivered increment. A pre-release usability check is not proof
   of post-release adoption or retention. The brief records business criteria, not
   the test procedures QA uses or technical requirements for collecting data.
4. Interpret evidence already supplied by QA or the sponsor. For each criterion,
   record met, not met, or not yet measurable; cite the relevant data or give the
   reason and a date for re-evaluation. State uncertainty and separate correlation
   from causation. Make a recommendation; only the sponsor accepts the increment.

**Output:** Stable business criteria for the brief, and an evidence-backed acceptance
recommendation once results are available. See the [example brief](examples/product-brief.md).

References: [GOV.UK performance metrics](https://www.gov.uk/service-manual/measuring-success/how-to-set-performance-metrics-for-your-service)
and [measurable outcomes in GitHub Spec Kit](https://github.com/github/spec-kit/blob/main/templates/spec-template.md).
