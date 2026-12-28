---
name: design-to-implementation
description: Links approved criteria to design mechanisms and ordered implementation tasks. Use to prepare a design for review or to finalise a separate task list from an approved breakdown.
---

# Design to implementation

1. Use the approved requirement and criterion IDs, not inferred pairs based on numbering.
   Group related behaviour by mechanism. Give each element a stable heading such as
   `### D-01: Resolve a booking conflict` and explain the actual control or data flow.
2. In Requirement coverage, use one line per link. For example,
   `- R-02 [AC-03] -> D-01: The version check rejects the stale write before commit.`
   Explain why the mechanism yields the expected outcome, including what stays unchanged.
   Cover every approved pair. If an element serves no pair, remove it or resolve the scope
   gap instead of inventing a requirement.
3. Order changes so each task has the contracts or data it needs. Split at independently
   verifiable results, not mechanically by layer. Name the affected module, class,
   operation or migration. A task like “choose locking” or “design API” leaves the design
   unfinished. For a local fix, one task can cover the entire change.
4. Use a unique task heading with the relevant design IDs, followed by exactly these
   three fields in order, each on one line. For example, after a prerequisite `T-01`
   that adds the version field:

   ```markdown
   ### T-02 [D-01, D-02]: Reject stale bookings and translate the conflict
   Target: Booking module, BookingRepository.save and BookingErrorHandler.
   Depends on: T-01
   Done: A stale write leaves the committed booking intact and the caller receives the agreed conflict code.
   ```

   Write `Depends on: none` for an independent task. Otherwise list only earlier task
   IDs, separated by comma and space. Reference every design element from at least one
   task. Read the links backwards too: each task must implement its cited mechanism,
   not merely share a keyword with it.
5. Make the breakdown usable before test planning. A done-condition states the result,
   not a test procedure. If a separate final list is required, retain the approved
   order, scope and decisions. After plan approval, reference relevant automated scenario
   IDs from the approved plan without redefining coverage. Flag conflicts to the QA
   Planner and sponsor rather than changing the plan or design through the list.

See the [hypothetical English Tutor design](examples/design.md) for a one-task example.
