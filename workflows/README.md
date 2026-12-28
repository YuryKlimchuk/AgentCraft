# Workflows — model

A **workflow** is a written scenario: which agents work on a type of task, in which order,
what each hands to the next, which machine [quality gates](../quality-gates/README.md)
apply, and where a human must decide. A workflow is a **description, not an executable
process**. AgentCraft does not run it; the person (or the platform session) driving the work
reads the scenario and invokes agents accordingly.

> **Status in iteration 1: model only.** No scenario files exist yet. This document defines
> the scenario contract and the mandatory `Completion report` so that scenarios can be added
> later without changing the model or the agent contracts.

## An extensible library

Different kinds of work need different scenarios. A single universal process either forces
ceremony on small tasks or starves large ones. The library is therefore open-ended; the
directions planned for the first scenarios are:

| Direction | Typical shape |
|---|---|
| **New project from scratch** | product framing → requirements → architecture → test plan → implementation → review → testing |
| **Task or change in an existing project** | requirements → design delta → test plan → implementation → review → testing |
| **Bug fix** | reproduce & scope → root-cause analysis → test plan (regression first) → fix → review → verification |
| **Work outside code** (product or market research, positioning, documentation) | product framing → analysis → review of the artifact against its goals; no developer, no code review |

A bounded bug or small feature can begin with the Analyst and the sponsor's task; a
Product Owner brief is needed only if product framing is part of the work.

Any new scenario is added as a file under `workflows/` that follows the contract below. The
agents it references already exist; the gates it references come from the gate library.
Adding a scenario **never** requires modifying an agent contract, a gate, or the platform
adapters.

## Scenario contract (future `workflows/<id>.md`)

### Frontmatter (flat YAML)

| Field | Meaning |
|---|---|
| `id` | kebab-case identifier, equals the file name without `.md` |
| `title` | human-readable name |
| `agents` | list of agent ids used by the scenario, in order of first appearance |
| `gates` | list of gate ids referenced by any step; may be empty when no step has a gate |
| `human-checkpoints` | list of step numbers (or short labels) where a human decision is required before continuing; may be empty when no checkpoint exists |
| `integrations` | list of optional methodology integrations the scenario assumes, or empty |

### Body sections

In this order, all required and non-empty:

| Section | Content |
|---|---|
| `Purpose` | what kind of work this scenario is for and what it guarantees at the end |
| `When to use / When not to use` | the inclusion and exclusion criteria, so a reader can pick the right scenario (or decide that no scenario is needed) |
| `Inputs` | what must exist before step 1: task statement, repository, approved documents, access |
| `Steps` | the step table (see below) |
| `Human decision points` | each checkpoint: what is decided, what information the human receives, what the possible outcomes are |
| `Required artifacts` | the files the scenario must leave behind (e.g. requirements, design, `test-plan.md`), and where they live; outputs of read-only roles (review findings, test report) are final messages, not files |
| `Completion criteria` | the yes/no conditions under which the scenario is finished — at minimum: all mandatory gates satisfied or explicitly waived by an authorised human, and all required artifacts present |
| `Blockers and escalation` | what stops the scenario, who is informed, and how a `BLOCKED` gate or an unresolved `userDecisionRequired` finding is surfaced to the sponsor |
| `Completion report` | the report produced at the end — format below |

### The `Steps` table

| Column | Content |
|---|---|
| `#` | step number |
| `Agent` | the agent id executing the step (exactly one) |
| `Inputs` | artifacts the agent receives — outputs of earlier steps or scenario inputs |
| `Outputs` | artifacts the agent must produce |
| `Gate(s)` | machine gate ids evaluated for this step, or empty when none apply; mandatory gates block progression unless satisfied or explicitly waived, non-mandatory verdicts are recorded but do not block |
| `Handoff condition` | the statement that must be true for the next step to start (including the condition on mandatory gates and any separate human approval) |
| `On failure → ` | where the work goes when a gate fails: back to this step, back to an earlier step, or to a human decision point |

Gates are evaluated per step; the semantics of statuses and the rules that cannot be
overridden are defined in the [gate model](../quality-gates/README.md). `PASSED` and a
permitted, justified `NOT_APPLICABLE` satisfy a gate. An authorised human can explicitly
waive a failure; the gate remains `FAILED`. A step may have no machine gate, including
analysis, design, or independent review that produces an artifact judged on its merits.
For an implementation step, check its candidate with project tools before independent
review and QA. Re-run affected checks after the candidate changes. Use the existing tool
or CI; do not schedule an agent to produce the gate verdict. A scenario that requires
an approved test plan checks its structure against the approved criteria, then obtains
sponsor approval separately; a structural pass says nothing about test execution.

## Gate verdict and evidence record

A gate verdict (`PASSED` / `FAILED` / `BLOCKED` / `NOT_APPLICABLE`) and the evidence that
supports it are recorded in the **step result**, not in a separate tracking file. The session
(or the human) driving the scenario records them; when a scenario assigns a role with
`write-docs` access to maintain the record, that role may write them instead.

Read-only roles (`code-reviewer`, `qa-tester`) do not create report files: their **final
message** carries the verdict and evidence. Disposable verification outputs and isolated test
data may be written only as permitted by the role's contract. The `Required
artifacts` section must not require a read-only agent to write a file; where the scenario
needs their report kept, the session copies it into the step result or the `Completion
report`. For the QA report structure check, the caller may check a temporary copy of the
final message against the approved plan; this does not add a tracked report artifact.
A complete report may record failed tests. The structure check does not change scenario
verdicts or count a visual capture as proof of non-visual behaviour.

The `Completion report` summarises each machine gate's verdict and its evidence for the
candidate. It records review and QA conclusions separately. An existing-test change warning
is forwarded to the Developer for inspection and recorded with the response; a warning by
itself is not a block. Passing every gate does not imply review, QA, or sponsor acceptance.

## `Completion report` — mandatory section

Every scenario ends with a completion report. Its purpose is accountability: anyone reading
it must see what was done, the measured time and reported LLM cost, and whether the result
is acceptable. The scenario's `Completion report` section defines the report's exact layout;
the following is the minimum every scenario must include.

### 1. Outcome

- Scenario id and title, task reference, start and end timestamps.
- Final state: `COMPLETED` (completion criteria met with all mandatory gates satisfied),
  `COMPLETED-WITH-WAIVER` (completion criteria met with one or more failed mandatory gates
  explicitly waived), or `STOPPED` (not complete, with the reason).
- Machine gate summary: each referenced gate's final status (or absence of a verdict),
  evidence, the reason for `NOT_APPLICABLE`, and any `WAIVED-BY-HUMAN: <who> — <why>` line.
- Independent review and QA conclusions, recorded separately from machine verdicts.
- Required artifacts: path of each, present or missing.
- Open findings with `userDecisionRequired: true`, if any.

### 2. Metrics table

One row per agent run attempt, including failures and stopped attempts when the platform
reports them. For a retry, keep both attempts, with distinct run references. Include a
total row and subtotal the known cost by agent (and by resolved model when comparing models):

| Step | Agent | Run reference | Model | Duration | Tokens | LLM cost | Tool calls | Turns |
|---|---|---|---|---|---|---|---|---|
| 1 | analyst | *run id* | *model id* | *mm:ss* | *input + output* | *amount, currency* | *count* | *count* |
| 1-r2 | analyst | *run id* | … | … | … | … | … | … |
| … | … | … | … | … | … | … | … | … |
| **Total** | — | — | — | *sum of run times* | *sum* | *sum by currency* | *sum* | *sum* |

Column meaning:

| Column | Meaning |
|---|---|
| `Step` | the row number from the `Steps` table (suffix `-r2`, `-r3` for re-runs) |
| `Agent` | the agent id |
| `Run reference` | platform run identity or another reference to the single-run record |
| `Model` | the model the platform actually used for that run |
| `Duration` | wall-clock time of the agent run |
| `Tokens` | total tokens consumed by the run (input and output; cache reads shown separately if the platform reports them) |
| `LLM cost` | platform-reported monetary estimate per run, with currency; do not present it as a billed charge |
| `Tool calls` | number of tool invocations the agent made |
| `Turns` | number of assistant turns in the run |

The values come from the agent platform: every platform implementation is required to
provide these six measurements for each agent run (see
[`platforms/README.md`](../platforms/README.md), responsibility (7)). The core defines the
requirement and this table; the field names and the way to read them are platform-specific
and documented in the platform's README. If a platform cannot provide a value, the cell says
`n/a` and the report explains why — an empty cell is not acceptable. Count each run once,
exclude overlapping parent aggregates, and mark totals based on incomplete measurements as
partial. Do not mix currencies or estimated and billed amounts. Summed run durations are
not elapsed scenario time when runs overlap; elapsed time comes from the outcome timestamps.
Actual billing, if available and attributable, belongs in Notes with its source and scope.

### 3. Notes

Free text: deviations from the scenario, re-runs and their reasons, human decisions taken,
recommendations for the next run.

## What a workflow is not

To keep scenarios portable and honest about what AgentCraft does:

- A workflow has **no state file** and no status banner. Progress is visible from the
  artifacts and gate verdicts, not from a tracking file the scenario maintains.
- A workflow contains **no telemetry instructions**. The metrics in the completion report
  are read from the platform's run results after the fact, not collected by the agents.
- A workflow contains **no platform call syntax** — no instructions on how to spawn or
  address an agent on a particular platform. It names agent ids; how to invoke them is the
  platform's documentation.
- A workflow does not replace a methodology tool. If the project uses one (see
  `integrations/`), the scenario names it in `integrations` and refers to its artifacts;
  it does not duplicate its rules.

## What the validator checks

`tests/validate.mjs` reports workflow checks as **N/A** while `workflows/` contains only this
file. When scenario files appear, it verifies the frontmatter fields listed above, `id` ==
file name, kebab-case, and the absence of platform-specific tokens.

## What is deferred

- The scenario files for the four directions above.
- Prompt templates for entering a scenario from a platform session.
- Validator checks that every agent id in `agents` exists, every gate id in `gates` exists,
  and the `Steps` table references only those.
