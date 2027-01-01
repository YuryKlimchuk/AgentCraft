# Working on AgentCraft

Instructions for people and agents who change **this repository**. They are not the
instructions a target repository receives — that file is [`templates/AGENTS.md`](templates/AGENTS.md).

## What this repository is

AgentCraft combines portable team definitions with a Pi Roam add-on. Read the
[product plan](docs/agentcraft-2.0.md) and [ADR-0025](docs/decisions/ADR-0025-team-management.md)
before working on the add-on. Keep the Worker PoC as a regression fixture. Team Management
implementation is approved for ADR-0025 and [ADR-0026](docs/decisions/ADR-0026-project-execution.md). Keep the shared definitions independent
of Roam and derive packaged resources from the repository.

## Product direction and pilot work

The owner's goal is to finish more tasks each day and ship personal
products to production while managing several projects from anywhere.
Evaluate usability by whether the owner can understand what needs attention,
act on it and see the outcome without reconstructing the workflow.
Verify each capability before describing it as available.

- **Parallel projects.** The owner should be able to switch projects,
  see which ones need attention and let the others keep working.
  Keep each project's context, decisions and permissions separate.
- **Mobile access.** The owner should be able to leave the desk, open a
  project on a phone, review a change, answer a question and continue
  later on another device. Test the actual handoff when possible.
  A narrow browser viewport covers layout only.
- **Model and runtime independence.** Keep AgentCraft's roles, skills,
  workflows and quality rules portable across models, providers and
  runtimes. Isolate platform behavior in adapters. Switching models
  should preserve project rules and require an explicit choice.
- **Deterministic quality gates.** Use code and machine evidence for
  every check that can be expressed as a rule. A gate must be able to
  return its verdict without an LLM call. Keep judgment about meaning
  or value in a separate review. Never substitute a model's opinion for
  missing evidence. See the [gate definitions](quality-gates/README.md).

### Main conversation within a project

Start with a product idea in ordinary language. The main agent coordinates
specialists and explains progress. Team enforces permissions and records
decisions. At any point the owner should be able to tell who is working,
what changed, what needs a decision and how to redirect the work.

Test whether the main chat and its task card are enough for everyday work.
Keep Manage Team available for manual teams, configuration and diagnosis.
An agent's recommendation does not authorize an action. Preserve explicit
human decisions and delegated limits. See [background execution](docs/decisions/ADR-0027-background-execution.md)
and [chat controls](docs/decisions/ADR-0028-chat-task-control.md).
Automatic team selection, direct conversations with specialists and the
extent of unattended delivery remain product questions. Check the latest
decisions and release evidence before promising a capability.

### Working with the owner

- Design for experienced users who are comfortable with technical controls.
  Keep the scope and consequences of settings clear. Distinguish the
  owner's preference for beginner-friendly TypeScript and macOS explanations
  from the intended experience of using AgentCraft.
- Resume from the latest release notes and open follow-ups. When asked
  where work stopped, check branches, worktrees, tags and local pilot
  builds. Distinguish the checked-out, packaged and installed versions.
- Discuss the smallest useful experiment first. Run technical checks,
  browser automation and diagnostics yourself. Reserve the owner's time
  for real interactions, usability feedback and product decisions.
- During a guided pilot, give one action at a time in Russian, using the
  exact UI label or a message ready to paste. Explain what to observe,
  then wait for the result. Ask for a screenshot only when useful.
- For the 1.1.3 EstBot pilot, try a clean project, describe the idea,
  start the task, request a change to the first brief and approve the
  revision for handoff to the Analyst. Pause at the first significant
  point of confusion. Record the expected and observed behavior before
  discussing a change. Keep the full automated regression checks.
- Explain unfamiliar TypeScript, Node.js and npm concepts in plain
  Russian with a small example from this repository. For commands,
  explain where to run them and what they change. Use Java or Spring
  comparisons when helpful and point out where the analogy breaks down.

## Directory map

| Path | Owns | Rules |
|---|---|---|
| `agents/` | the platform-independent **core**: one contract per role (`<id>.md`) and the contract format (`README.md`) | no platform fields or identifiers; ten mandatory sections; see [`agents/README.md`](agents/README.md) |
| `skills/` | the catalogue and its model: layout, `SKILL.md` format, installation, assignment by name | assigned to [Developer](docs/decisions/ADR-0014-developer-java-spring-profile.md), [Product Owner](docs/decisions/ADR-0017-product-owner-brief.md), [Analyst](docs/decisions/ADR-0018-analyst-requirements.md), [Architect](docs/decisions/ADR-0019-architect-design-profile.md), [QA Planner](docs/decisions/ADR-0020-qa-planner-test-plan.md), [QA Tester](docs/decisions/ADR-0021-qa-tester-evidence.md) and [Code Reviewer](docs/decisions/ADR-0022-code-reviewer-maintainability.md) |
| `quality-gates/` | machine definitions for implementation, product brief, requirements, design, test-plan and QA report checks | no runner; see [`quality-gates/README.md`](quality-gates/README.md) |
| `workflows/` | the scenario model, `Completion report` and the four scenarios approved in [ADR-0023](docs/decisions/ADR-0023-manual-workflow-library.md) | Markdown definitions only; add scenarios only after a recorded decision |
| `integrations/openspec/` | the optional OpenSpec integration: `README.md`, `config.yaml`, `schemas/agentcraft/` | uses OpenSpec's own mechanisms; the core never references it |
| `platforms/README.md` | the contract every platform implementation must satisfy | — |
| `platforms/pi/` | the Pi implementation: `README.md` (install, `access` mapping, assembly, metrics) and `agents/<id>.md` (frontmatter-only adapters) | one adapter per core agent; `description` equals the core `summary` verbatim |
| `plugins/pi-roam/` | Roam worker, package builder and tests | SDK 1.12.0, runtime and team coordination only within this add-on |
| `scripts/run-roam-integration.sh` | macOS disposable verification | scripted provider, isolated home, no active installation changes |
| `templates/AGENTS.md` | the neutral `AGENTS.md` installed into a target repository when it has none | must not prescribe a process |
| `setup.sh` | assembles agents (Pi frontmatter + contract body) and installs assets into a target | offline; additive; manifest-driven `--update`; symlink-safe; never deletes |
| `install.sh` | one-command bootstrap: download (or `AGENTCRAFT_SOURCE`), run `setup.sh`, clean up | the only installer that touches the network |
| `tests/` | `run.sh` (entry point), asset validation and regression checks, `setup/run.sh` (setup and install regression) | no external dependencies |
| `docs/` | maintainer documentation; not installed into targets | [`architecture.md`](docs/architecture.md), [`maintainers-guide.md`](docs/maintainers-guide.md), [`tests.md`](docs/tests.md), [`decisions/`](docs/decisions/) |
| `README.md` | positioning, quick start, components, team, status | every statement must be true for the current commit |

`agents/`, `skills/`, `quality-gates/` and `workflows/` together are the **core**;
`platforms/` adapts it. `integrations/` is separate and optional. Both the core and
integrations are independent of any agent platform.

## Language

All documentation, contracts, scripts and comments are in **English**. Architectural
decisions are recorded as ADRs under [`docs/decisions/`](docs/decisions/).

## Before every commit

```bash
bash tests/run.sh
```

The run must exit `0` with `failed: 0` in both suites. `N/A` lines are expected for entity
types that do not exist in a fixture; `FAIL` lines are not. Do not commit
with a failing run, and do not weaken a check to make it pass — fix the asset or raise the
disagreement.

The validator checks, among other things: frontmatter and required fields; the ten contract
sections; `access` values; consistency of every Pi adapter with its core contract; relative
Markdown links; platform tokens in the core; obsolete v1 identifiers anywhere; the OpenSpec
schema. The setup suite installs into temporary directories and checks assembly,
idempotency, non-destructiveness, symlink handling, `--update` and `install.sh`.

## Roam verification

For local folder installation, upgrades and browser evidence, follow the
[Team pilot procedure](plugins/pi-roam/README.md#local-folder-pilot).
Routine checks run in disposable profiles. Keep the active Pi unchanged
unless the user requests installation or an upgrade there.

For add-on code or resource changes also run the plugin checks documented in
[its README](plugins/pi-roam/README.md) and `bash scripts/run-roam-integration.sh`
from the repository root on macOS. Report blocked checks separately. Keep unit
and disposable SDK evidence distinct. Never use a paid provider for these tests.
Keep data, credentials, generated bundles and dependency directories out of Git.

## Project journal review for every change

For every AgentCraft change, check whether the project execution journal
still describes what happened and why. If behavior changes, update the
affected events, measurements and regression tests in the same change.
For changes with no runtime impact, record that conclusion in the change
summary. Do not generate synthetic activity in live project journals.

- Check that the saved history can link a task, workflow, step, role and
  attempt to its outcome. Preserve timestamps, check results, reasons for
  retries or blocks, owner decisions and resumptions where applicable.
  Distinguish time spent working from time waiting for a decision.
- Keep evidence useful for comparing releases. Prefer stable event names
  and reason codes. Respect the project's metrics setting and distinguish
  unavailable duration, token and cost data from zero. Keep secrets and
  raw conversations out of telemetry.
- Test affected paths in disposable journals. Reload after restart and
  check for missing or duplicate events. Preserve the ability to read old
  journals when the format changes. Summarize journal impact and evidence
  with the change. See [the future usage review](docs/backlog.md#journal-review).

## Team release history

Before drafting **every release plan**, read the latest [release record](docs/releases/README.md)
and revisit the entire [shared backlog](docs/backlog.md). Identify items
worth bringing forward based on real usage, recurring failures, user impact
and dependencies that are now ready. Include a short recommendation with
item IDs and reasons in the planning discussion, even if none qualify.
Keep unselected items in the backlog. Review open follow-ups one
decision at a time with the owner, recommending an option and explaining
the trade-off. When work is deferred, add or update its backlog entry
with a stable ID, source and reason if known. Link it from the release
record. When accepted, move it into the target release notes. Before
closing a release, return unfinished items to the backlog and preserve
the original observations. For each Team release or pilot, update the index
and keep three English Markdown files in `docs/releases/<version>/`.

- `changes.md` records the date, revision or tag, previous version, user-visible
  changes, fixes and upgrade implications.
- `tests.md` records the environment and actual results. Separate automated,
  disposable server, browser and manual evidence. Identify overlapping
  runs, warnings, failures, blocked checks and untested behavior.
- `next.md` records feedback, defects and ideas for the next revision.
  Distinguish observations from proposals and agreed work. Track each
  decision and link the release that resolves it.

Update the active release's `tests.md` alongside each implementation
change. Match checks to delivered behavior, record the tested revision
and actual outcome, and flag affected past results for retest. Preserve
earlier evidence. Keep unrun, blocked, failed and passed checks distinct.
Before the joint pilot, reconcile the record with the installed build,
run the automated checks and prepare a short owner checklist.

Update the record as pilot feedback arrives. Keep earlier observations
dated and preserve unresolved items when moving to the next version.
Keep the index in sync. Store generated evidence outside Git.

Finish each release on local `master` with all related code, tests and
release records committed. Tag that commit with the exact Team version
and check that the tag, master and packaged manifest agree. Keep existing
tags intact. Publishing to a remote is a separate action.

## How to add or change an agent

An agent is two files that must stay consistent. The full procedure, with templates, is in
[`docs/maintainers-guide.md`](docs/maintainers-guide.md); the short version:

1. **Core contract** `agents/<id>.md`: flat frontmatter `id`, `title`, `summary`, `access`;
   the ten `##` sections in the fixed order, each non-empty; no platform-specific tokens;
   escalation worded neutrally. `summary` is one sentence; commas are literal in scalar
   fields (only the list fields `tools`, `skills`, `gates`, `agents`,
   `human-checkpoints`, `integrations` are split on commas).
2. **Pi adapter** `platforms/pi/agents/<id>.md`: frontmatter only. `name` = `id`;
   `description` = `summary` character for character; `tools` and `acceptanceRole` from the
   `access` mapping table in [`platforms/pi/README.md`](platforms/pi/README.md);
   `thinking: high`, `systemPromptMode: replace`, `inheritProjectContext: true`,
   `inheritSkills: false`; no `advertise`; omit `skills` unless there are explicit, valid
   assignments.
3. Update the team tables: [`agents/README.md`](agents/README.md), the *Current assignment*
   table in [`platforms/pi/README.md`](platforms/pi/README.md), and the *The agent team*
   section of [`README.md`](README.md).
4. If the role's outputs are inputs of other roles, update their `Inputs` sections.
5. Run `bash tests/run.sh`.

Changing an existing contract follows the same rules; if `summary` changes, the adapter's
`description` changes with it.

## Rules

- **The core and integrations are platform-independent.** Nothing under `agents/`, `skills/`,
  `quality-gates/`, `workflows/` or `integrations/` may name a platform's tools, fields,
  escalation mechanism, package, install path or metric fields. The enforced tokens and frontmatter keys
  are defined in `tests/validate.mjs`. Platform specifics go into `platforms/<name>/`.
- **Runtime boundary.** Place team orchestration in `plugins/pi-roam/`. Use native
  Roam services and isolate SDK imports in adapter and facet code. Keep lifecycle
  code out of the declarative core and installers. Keep Phase 2 execution inside Team. Exercise publishing only against disposable remotes and simulated APIs.
- **Identity.** The current PoC is trusted-parent only. Phase 1 must bind profiles
  by runtime session and conversation before dispatch. Never infer permissions
  from names, model arguments or a conversation copied from another session.
- **Dependencies.** Core validation and installers remain dependency-free. The
  add-on may use its pinned SDK and local build and testing dependencies.
- **Storage.** Keep core Markdown and flat frontmatter. The add-on may validate
  JSON with versioned schemas and store bindings through native session storage.
- **No obsolete identifiers from v1** (its state file, process documents, stage-numbered gate
  ids, old role names). The validator fails on them everywhere except the historical
  documents it lists.
- **Deferred stays deferred** until a recorded decision changes it: skills beyond the
  seven current profiles, gates beyond the existing checks,
  additional scenarios, prompt templates, a `market-analyst` role, `LICENSE`, CI, a `--stack`
  option, pruning on `--update`. Do not add empty directories or scaffolding "for later".
- **Installers stay safe.** `setup.sh` must remain additive by default, update only
  unchanged managed files via the manifest, refuse symlinks in the user's tree, refuse
  self-install, and never delete. New install paths need setup regression tests.
- **Every statement in documentation is true for the current commit.** Future work
  belongs in explicitly labelled plans, decisions, status or roadmap sections.
- **Use relative links for local targets** and keep them resolvable. The validator checks
  the documented Markdown subset. Verbatim role bodies can use the logical references
  defined in [`agents/README.md`](agents/README.md).

Design reasoning lives in [`docs/architecture.md`](docs/architecture.md) and the decision
records in [`docs/decisions/`](docs/decisions/). Procedures live in
[`docs/maintainers-guide.md`](docs/maintainers-guide.md).

## Commits

One logical change per commit, message in the repository's style:

```
feat: add qa-planner contract and Pi adapter
fix: treat commas as literal in scalar frontmatter fields
docs: describe metrics source in platforms/pi/README.md
test: cover install.sh with a local AGENTCRAFT_SOURCE
refactor: split install_docs out of setup.sh main flow
chore: untrack .idea files
```

Prefixes: `feat:`, `fix:`, `docs:`, `test:`, `refactor:`, `chore:`; an optional scope in
parentheses (`fix(test): …`) is fine. Run `bash tests/run.sh` before committing.
