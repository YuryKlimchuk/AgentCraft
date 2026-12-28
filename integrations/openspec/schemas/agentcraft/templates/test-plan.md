# Test Plan

## Scope & goals

<What is verified against the approved requirements and design, and why. Identify what
is outside scope. Use the design's breakdown and risks as inputs; the final implementation
checklist does not need to exist yet.>

## Test levels

<Which levels apply (unit, component/slice, integration, end-to-end, manual exploratory,
non-functional) and what each level is responsible for in this change.>

## Test scenarios

<Numbered scenarios grouped as positive / negative / boundary. Each scenario: id,
precondition, steps or stimulus, expected result, level, automated or manual.>

## Acceptance mapping

<Table: criterion -> scenario ids. Distinguish technical Acceptance Criteria from
pre-release business acceptance criteria. Map each criterion to at least one scenario,
and each scenario to a criterion or named risk. Mark post-release business criteria as
outside this verification scope.>

## Environment & data

<Environments, external dependencies and how they are provided (real, stub, recorded); test
data and how it is created and cleaned up; secrets handling.>

## Risks & assumptions

<What could invalidate the plan, what is assumed about the environment or the design, and
the residual risk the sponsor is asked to accept.>

## Entry / exit criteria

<Entry: what must be true before test execution starts (build green, environment available,
data loaded, scope frozen). Exit: what must be true for testing to be complete (all
scenarios executed, no open blocking findings, coverage of all criteria, residual risk
accepted by the sponsor).>
