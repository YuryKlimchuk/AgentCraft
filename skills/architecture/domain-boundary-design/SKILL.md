---
name: domain-boundary-design
description: Assigns business rules, state and public contracts to named modules and classes. Use when a change affects a domain operation, aggregate or interaction between contexts.
---

# Domain boundary design

1. Use the approved business vocabulary. Identify which bounded context owns the rule,
   its authoritative data and the actors allowed to request the operation. Name the
   target module, package and existing or proposed Java types. Show which dependencies
   point where; honour declared module exports and avoid cycles.
2. Express the invariant as a statement that must hold before and after a named
   operation. Specify the legal transition, the result of a repeat or rejection and
   which values must not change. Put the transition on the aggregate that can enforce
   it. For a rule across aggregates, identify the actual consistency mechanism rather
   than assuming one root can see or lock all others.
3. Trace the interaction. Name the entry adapter, application use case, domain operation
   and repository or other boundary involved. Give each a responsibility and the public
   operation's inputs, result and errors. Keep transport mapping out of business rules.
   For a simple read, use the existing query or projection path; do not invent an
   aggregate solely to serve a view.
4. Across contexts, specify the owner's public API or event and how the consumer
   translates identifiers and terms. Choose a call when the answer is needed now; use a
   committed fact only when delayed visibility is acceptable. For events specify who
   publishes, when a fact becomes visible, and the effect of duplicate or late delivery.
   Do not grant one module access to another's internal repository.

**Example:** For a seat reservation, `BookingService.reserve` coordinates loading and
saving; `Session.reserveSeat` checks capacity and applies the change. A second request
can read the same last seat. If the project already versions `Session`, specify the
versioned write, which caller gets a conflict and what it observes. A count check in
the HTTP controller would not protect a second entry point or competing writes.
