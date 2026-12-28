# ADR-0011: Mandatory metrics and cost reporting

- Status: Accepted
- Date: 2026-12-27

## Context

Every agent run must be visible in terms of money and time, not just success or
failure.

## Decision

Every platform implementation must report, per agent run: duration, tokens, cost
in money, number of turns, number of tool calls, and the model. Each workflow ends
with a `Completion report` containing a summary table
`step → agent → model → duration → tokens → cost → tools → turns` plus a total row.
The core defines the requirement and the report format; the concrete fields/API are
documented per platform in `platforms/<name>/README.md` (for Pi, from the subagent
run result).

## Consequences

- Cost and time are visible on every run.
- Every platform must implement metrics to be compliant.
- The report format is uniform across platforms.
