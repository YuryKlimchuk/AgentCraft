# Agent instructions

AgentCraft is installed in this repository: a portable set of AI agent role definitions
that your agent platform runs.

## Where AgentCraft lives

- `.pi/agents/` — the installed agent definitions (one file per role).
- `.pi/skills/` — installed skills; Developer, Product Owner, Analyst, Architect, QA Planner and QA Tester have assigned skills.
- `docs/agentcraft/` — reference copies of the role contracts and of the quality-gate,
  workflow, skills and OpenSpec integration documentation, including the machine gate
  definitions under `docs/agentcraft/quality-gates/`.

## Invoking an agent

Invoke an agent by its role name: `analyst`, `architect`, `product-owner`, `qa-planner`,
`developer`, `code-reviewer`, `qa-tester`. The platform exposes them under those names; ask
the session to run the role you need on a task.

## Contracts

The full text of each role's contract is in `docs/agentcraft/agents/<id>.md`. Read the
contract before delegating work to an agent so you know what the role is responsible for,
what it may not do, what it produces, and how its result is checked.

## Project instructions

Add project-specific instructions below this line.
