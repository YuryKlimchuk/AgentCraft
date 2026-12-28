# Test Plan

## Scope & goals

<State what is verified against the approved requirements and design, why, and what is
outside scope. The final implementation checklist need not exist yet. If applicable,
exclude post-release business criteria explicitly; this plan does not verify them.>

## Test levels

<Explain what each chosen level proves and why it fits the risk. Select the execution
mode separately and use the project's actual environment and testing capabilities.>

## Test scenarios

### S-01: <scenario title>

Kind: <positive, negative or boundary>
Level: <unit, component, integration, end-to-end, exploratory or non-functional>
Mode: <automated or manual>
Precondition: <initial state and necessary data>
Stimulus: <action or condition to exercise>
Expected result: <observable response or state, including what stays unchanged if relevant>

## Acceptance mapping

- AC-01 -> S-01

<Replace the sample mapping. Map all approved technical acceptance criteria and applicable
pre-release business criteria. Use `- B-01 -> S-02` for a pre-release business criterion
from an approved brief, not for a post-release measurement. Use `- RISK-01 -> S-03` for
an explicitly named risk. Every scenario must appear in this mapping.>

## Environment & data

<State the isolated environment, real or simulated dependencies, how test data is created
and removed, and any fixed time or configuration required to reproduce the result.>

## Risks & assumptions

<Describe residual risks and assumptions. Use `- RISK-01: <risk>` for a risk that must
be checked by a scenario even though no acceptance criterion covers it.>

## Entry / exit criteria

### Entry

<What must be true before execution, such as a verified candidate, approved plan and
available environment.>

### Exit

<Require independent execution of every scenario with evidence, demonstrate that all
mapped acceptance criteria are satisfied, resolve all blocking findings, and obtain
sponsor acceptance of any residual risk.>
