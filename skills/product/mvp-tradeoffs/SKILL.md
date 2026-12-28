---
name: mvp-tradeoffs
description: Chooses and explains the smallest useful product increment and its exclusions. Use when comparing scope or ordering candidate product work.
---

# MVP trade-offs

1. Name the user outcome and choose one complete path that can deliver or test it.
   A useful slice has value on its own; several partially finished capabilities
   generally do not. Include constraints necessary for that path to be usable.
2. Compare candidate slices by expected value, evidence, uncertainty, and known cost.
   Use effort supplied by the responsible technical role; do not invent an estimate.
   If estimates are comparable, optional RICE can help: use the same time window,
   impact scale, and effort unit. Without credible inputs, rank qualitatively and say
   what would change the order.
3. Write explicit **in scope** and **out of scope** lists with reasons. Separate
   deliberate exclusions from unresolved decisions. For each important deferred item,
   name a trigger that would bring it back into scope.
4. Recommend an order and explain the trade-off for the top choice. If an already
   approved boundary changes, record the previous and proposed scope, why, consequences,
   and the sponsor's decision. Stop short of designing the implementation or creating
   tasks in a tracker.

**Output:** One independently useful MVP path, prioritised inclusions, and explicit
non-goals with reasons.

References: [GitHub Spec Kit's feature template](https://github.com/github/spec-kit/blob/main/templates/spec-template.md)
and [Intercom's RICE method](https://www.intercom.com/blog/rice-simple-prioritization-for-product-managers/).
