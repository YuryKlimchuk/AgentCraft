# ADR-0016: Machine Quality Gates before independent review and QA

- Status: Accepted

## Context

The Developer needs fast, reproducible feedback before handing over a candidate. A green
build, a small diff and unchanged tests do not establish that the implementation is correct.
Treating every review question as a gate would mix machine evidence with judgement and
duplicate the work of the Code Reviewer and QA Tester.

## Decision

Open the [gate library](../../quality-gates/README.md) for deterministic, LLM-free checks.
A command or tool produces the evidence. The Developer may run it locally or reuse an
approved project or CI run for the same revision and configuration. Independence here is
from the author's discretion, not a requirement for a second operator. Keep independent
review and QA separate: they assess design, scope, test adequacy and actual behaviour.

Use five shared gates before that handoff:

- Require the project's build, full automated tests and configured style checks. Only style
  can be `NOT_APPLICABLE`, when accepted project policy defines no such check. Pin the
  required checks independently of the candidate so it cannot make itself green by
  disabling them.
- Pilot a blocking budget of **300 added plus deleted lines** across the entire candidate
  against a pinned base. Report file count for context only. This is a review-size limit,
  not a measure of correctness or a per-commit allowance.
- Warn on modifications, renames or deletions of existing test files, not additions. Send
  the paths to the Developer to reconsider or justify the changes. A path match cannot
  establish relevance or weakening; leaving the change in place does not require a waiver.

Retain the four statuses and mandatory failure waiver in
[ADR-0010](ADR-0010-quality-gate-statuses.md). `WARN` is diagnostic output on a `FAILED`
non-mandatory gate, not a status. This decision opens gate definitions only, not workflow
scenarios or execution machinery.

## Consequences

Projects supply the approved commands, scope and evidence. Missing prerequisites can block
handoff; a candidate change invalidates stale results. A single native run may substantiate
several gates if it proves each criterion separately. The definitions and command examples
neither run checks at installation nor add a runner, hooks, CI jobs, dependencies or state.
