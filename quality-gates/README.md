# Quality Gates — model

A **Quality Gate (QG)** is a named, verifiable check with an explicit pass criterion and an
explicit statement of what counts as evidence. Gates are how a workflow decides that a piece
of work is *done* rather than merely *produced*.

> **Status in iteration 1: model only.** No gate entities (`QG-*.md` files) exist yet. This
> document fixes the contract they will follow: how a gate is attached to work, its fields
> and sections, its statuses, the system rules that no gate may override, and the findings
> format agents use to report results. Gate entities are the next step after this release.

## Where a gate lives: attached to a workflow step

The central binding is **Quality Gate → workflow step**.

- A [workflow](../workflows/README.md) is a sequence of steps; each step has an executing
  agent, inputs, outputs and a `Gate(s)` column.
- A step can complete only when every mandatory gate is satisfied or has an explicit human
  waiver. A gate is **satisfied** by `PASSED` or by a permitted, justified `NOT_APPLICABLE`
  verdict. A waiver is separate and leaves the gate `FAILED` (see rule 6). Producing the
  step's output is necessary but not sufficient.
- The gate library is a set of standalone entities. Workflow steps *reference* gates by id;
  they do not define them. The same gate may be referenced by many workflows.
- Each [agent contract](../agents/README.md) has a `Quality Gates` section that describes,
  in prose, which checks apply to that role's result. Once gate entities exist, that section
  names the gate ids that verify the role's output. The agent does not own the gate; the
  workflow step does.

This separation keeps three things independent: *who does the work* (agent), *what proves it
is acceptable* (gate), *in which order and under which human checkpoints it happens*
(workflow). Adding a gate or a workflow never requires changing an agent contract.

## Categories

| `category` | Meaning | `owner` field |
|---|---|---|
| `agent-specific` | Verifies the result of **one role**; attached to the step executed by that role. Example: "requirements are atomic and every Acceptance Criterion is yes/no checkable" for `analyst`. | the producing role (mandatory), verified by someone else |
| `shared` | Applies to any step or to the change as a whole regardless of who produced it. Example: "no secrets committed", "every artifact referenced by the workflow exists". | absent — the workflow step that references it has no single producer |

## Fields of a gate entity (future `quality-gates/QG-<NAME>.md`)

Flat YAML frontmatter, scalars and lists only:

| Field | Values | Meaning |
|---|---|---|
| `id` | `QG-<NAME>`, with uppercase letters, digits and hyphen-separated segments, equals the file name without `.md` | stable identifier referenced by workflow steps and agent contracts |
| `title` | text | human-readable name |
| `category` | `agent-specific` \| `shared` | whether the gate checks one role's result (`agent-specific`) or the change as a whole (`shared`); drives whether `owner` is present |
| `scope` | text | what object the gate inspects (requirements document, design, diff, test run, …) |
| `owner` | agent id | the id of the **role whose result the gate checks**; mandatory for `category: agent-specific`, absent for `category: shared` |
| `verification` | `descriptive` \| `checklist` \| `agent` \| `automated` \| `executable` | how the check is performed: a written judgement; a fixed checklist; another agent's review; a tool with a machine-readable result; a command with an exit code |
| `verifier` | `executable-command` \| `tool:<name>` \| `agent:<id>` \| `human` | who or what produces the verdict |
| `independent` | `true` \| `false` | whether the verifier must be different from the producer of the checked result; `true` is the default expectation for anything beyond self-checklists |
| `not-applicable-allowed` | `true` \| `false` | whether `NOT_APPLICABLE` is a permitted status for this gate |
| `mandatory` | `true` \| `false` | whether the gate must be satisfied or explicitly waived before the step can complete |

> **Terminology.** `owner` is a frontmatter field naming the role whose result a gate checks;
it is **not** a person. The human decision-maker who approves requirements and accepts results
is **the sponsor** — see the role contracts and the system rules below. The two are unrelated:
a gate's `owner` can be any agent role, and the sponsor is always a human outside the team.

## Body sections of a gate entity

In this order, all required and non-empty:

| Section | Content |
|---|---|
| `Purpose` | why this gate exists; what defect class it prevents |
| `Applies to` | which steps / artifacts / change types the gate inspects; which workflows reference it |
| `Conditions` | preconditions that must hold before the gate can be evaluated (e.g. "test plan is approved", "build is green") |
| `Pass criteria` | the exact, yes/no checkable statements that must all be true for `PASSED` |
| `Verification method` | step-by-step how the verifier checks the criteria; for `executable`/`automated` — the command or tool and how its output is read |
| `Required evidence` | what must be attached to a verdict for it to count: command output, file paths, line references, screenshots, a reviewer's checklist with marks |
| `On failure` | what happens on `FAILED` / `BLOCKED`: who receives the findings, what is reworked, whether the step is re-executed or escalated |
| `When NOT_APPLICABLE` | *required only if `not-applicable-allowed: true`*: the exhaustive list of situations in which the gate may receive a `NOT_APPLICABLE` verdict, and the reason that must be recorded |

## Statuses

| Status | Meaning | Allowed when |
|---|---|---|
| `PASSED` | all pass criteria verified true, evidence attached | always |
| `FAILED` | at least one pass criterion verified false, or evidence missing | always |
| `BLOCKED` | the gate could not be evaluated: conditions not met, verifier unavailable, input missing | always |
| `NOT_APPLICABLE` | the gate does not apply to this specific change | only if the gate has `not-applicable-allowed: true` **and** the situation matches its `When NOT_APPLICABLE` section **and** the reason is recorded with the verdict |

A gate verdict is always one of these four values. "Not yet checked", "partially passed" or
"passed with remarks" are not statuses; the first is `BLOCKED` or simply absent (see rule 1
below). Report `FAILED` if any pass criterion fails; non-blocking findings can accompany
`PASSED` when every pass criterion is met.

## System rules

These rules apply to every gate and cannot be relaxed by an individual gate, a workflow, or
an agent:

1. **Absence of a check is not success.** A gate that has not been evaluated has no status;
   a step whose mandatory gates have no status is not complete. Nobody may infer `PASSED`
   from silence, from elapsed time, or from "it looked fine".
2. **`BLOCKED` on a mandatory gate is an escalation to a human.** The executing agent reports
   why evaluation is impossible and stops; it does not work around the gate.
3. **A mandatory gate cannot be skipped.** Neither the producer, verifier nor workflow may
   omit its evaluation. A justified and permitted `NOT_APPLICABLE` is an evaluated verdict,
   not a skipped gate.
4. **A failed mandatory gate blocks progression** unless an authorised human explicitly
   waives the failure (see rule 6).
5. **A gate cannot be declared `PASSED` without evidence.** The `Required evidence` of the
   gate entity is part of the verdict. A verdict without evidence is `FAILED`.
6. **The only exception is an explicit human waiver.** An authorised human may decide to
   proceed despite a failing mandatory gate. The decision is recorded in the workflow's
   artifact (the completion report or the change's decision log) as
   `WAIVED-BY-HUMAN: <who> — <why>`. The gate status **remains `FAILED`**; the waiver is a
   recorded decision to accept the failure, not a change of the verdict.
7. **Independence is enforced where declared.** If a gate has `independent: true`, the
   verifier must not be the agent (or human) that produced the checked result. A
   self-verdict on such a gate is invalid and counts as "not evaluated" (rule 1).

## Findings — the report format

Agents report gate results and review observations as **findings**. The format is the
agent's output; it carries no routing or process instructions — what happens next is defined
by the workflow step's `On failure` column and by the gate's `On failure` section.

Each finding has:

| Field | Values | Meaning |
|---|---|---|
| `severity` | `critical` \| `major` \| `minor` \| `info` | impact if left unresolved |
| `category` | free text, e.g. `requirements`, `design`, `correctness`, `security`, `tests`, `documentation` | what kind of problem it is |
| `blocking` | `true` \| `false` | whether the finding alone makes the gate `FAILED` |
| `userDecisionRequired` | `true` \| `false` | whether resolving it needs a human decision (as opposed to rework an agent can do) |
| `recommendation` | text | the concrete action that would resolve the finding |
| `resolution` | `open` \| `fixed` \| `accepted` \| `rejected` | current state; `accepted` and `rejected` require a human and a reason |

Conventions:

- A gate verdict lists its findings; `PASSED` may still carry non-blocking findings
  (`severity: minor | info`, `blocking: false`).
- A `blocking: true` finding on a mandatory gate means the gate is `FAILED`. A fix requires
  re-evaluation; accepting the failure requires a waiver and leaves the verdict `FAILED`.
- Findings reference locations precisely: file and line, artifact section, scenario id.
- Agents never downgrade a finding's severity to avoid a `FAILED` verdict; if severity is
  disputed, the finding is marked `userDecisionRequired: true`.

## What the validator checks

`tests/validate.mjs` reports the gate checks as **N/A** while `quality-gates/` contains only
this file. When gate entities appear, it verifies frontmatter presence and the required
fields listed above (`id`, `title`, `category`, `scope`, `verification`, `verifier`,
`independent`, `not-applicable-allowed`, `mandatory`), `id` == file name, `category` is one
of `agent-specific | shared`, `owner` is present for `agent-specific` and absent for
`shared`, and the absence of platform-specific tokens (gates are part of the
platform-independent core).

## What is deferred

- Gate entities themselves: identifiers, pass criteria, checklists, verifiers.
- Attaching gate ids to workflow steps and naming them in the `Quality Gates` section of
  agent contracts.
- Validator checks for the body sections and for `When NOT_APPLICABLE` consistency with
  `not-applicable-allowed`.
