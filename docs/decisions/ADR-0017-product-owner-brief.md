# ADR-0017: A compact Product Owner brief before sponsor approval

- Status: Accepted

## Context

A feature request can hide uncertainty about the audience, alternatives and desired
outcome. Splitting those decisions across separate documents makes it easy to miss an
exclusion or lose the reason for a priority. The sponsor needs a proposal small enough
to review as a whole; the Analyst needs a clear boundary once it is agreed.

## Decision

Use one [Product Owner](../../agents/product-owner.md) brief with eight sections: problem
and goal, users and evidence, alternatives, MVP scope, priorities, success criteria,
risks and assumptions, and decisions. Separate inclusions from exclusions. Keep unresolved
choices and proposed changes visible until the sponsor decides.

Assign four techniques to the Product Owner:

- `product-discovery-interview`: ask about concrete situations before settling on a
  solution. See [GOV.UK discovery](https://www.gov.uk/service-manual/agile-delivery/how-the-discovery-phase-works)
  and [Matt Pocock’s grilling skill](https://github.com/mattpocock/skills/blob/main/skills/productivity/grilling/SKILL.md).
- `market-evidence`: compare credible alternatives, including the current workaround,
  and distinguish dated evidence from assumptions.
- `mvp-tradeoffs`: order useful slices and explain what is excluded. Use a comparison
  such as [Intercom’s RICE](https://www.intercom.com/blog/rice-simple-prioritization-for-product-managers/)
  only when its inputs are credible.
- `business-outcomes`: give each criterion a stable ID, measurement context, threshold
  and evidence source. Distinguish what can be assessed before release from what requires
  actual use. See [GOV.UK performance metrics](https://www.gov.uk/service-manual/measuring-success/how-to-set-performance-metrics-for-your-service)
  and the [GitHub Spec Kit feature template](https://github.com/github/spec-kit/blob/main/templates/spec-template.md).

Apply one mandatory [brief structure gate](../../quality-gates/QG-PRODUCT-BRIEF-STRUCTURE.md)
when a brief is required, before sponsor approval. As in
[ADR-0016](ADR-0016-machine-quality-gates.md), only machine evidence establishes the
result. Check the brief alone, not a later test plan or a mapping across artifacts.

## Consequences

Authors use a small Markdown subset; the [English Tutor example](../../skills/product/business-outcomes/examples/product-brief.md)
illustrates a proposal without claiming observed results. A structurally complete brief
can still rest on poor evidence. Reviewers can challenge assumptions and trade-offs;
only the sponsor agrees the framing. After delivery, the Product Owner interprets the
available evidence and recommends a verdict without substituting pre-release results
for missing post-release observations. The sponsor decides acceptance.
