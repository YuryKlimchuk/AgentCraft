# Pi implementation

This is the first and reference implementation of the
[platform contract](../README.md) for [Pi](https://github.com/badlogic/pi-mono) with the
`pi-subagents` extension. It consists of:

- `platforms/pi/agents/<id>.md` — one **frontmatter-only** adapter per core agent (7 files);
- this README — install/update, the `access` mapping, assembly, metrics, limitations and the
  manual clean-up after a v1 installation.

The core contracts in [`agents/`](../../agents/README.md) are never edited for Pi. Everything
Pi-specific is here.

## Install and update

From a local clone of AgentCraft, into a target repository:

```bash
./setup.sh /path/to/target-repo            # first install: additive, never overwrites
./setup.sh --update /path/to/target-repo   # update files AgentCraft installed and you did not modify
```

Or in one command without cloning (downloads AgentCraft, runs `setup.sh`, removes its
temporary files):

```bash
curl -fsSL https://raw.githubusercontent.com/YuryKlimchuk/AgentCraft/master/install.sh \
  | bash -s -- [--update] /path/to/target-repo
```

> The one-command download runs a script fetched over HTTPS without verifying a signature;
> treat it as a convenience, not a trust boundary. For a verifiable install, clone the
> repository (or set `AGENTCRAFT_SOURCE` to a local checkout) and run `setup.sh` directly.

What lands in the target repository:

| Target path | Content | Overwrite policy |
|---|---|---|
| `.pi/agents/<id>.md` | assembled Pi agents (see *Assembly*) | managed: updated by `--update` if unchanged since install |
| `.pi/skills/**` | skill directories from `skills/**` — **nothing in iteration 1** | managed |
| `docs/agentcraft/**` | reference copies of the agent contracts, the model READMEs and the platform READMEs | managed |
| `openspec/config.yaml`, `openspec/schemas/agentcraft/**` | OpenSpec integration files | only if absent; never overwritten |
| `AGENTS.md` | neutral template | only if absent; never overwritten |
| `.pi/agentcraft-manifest`, `.pi/agentcraft-version` | sha256 manifest of managed files and the installed version | rewritten on every run |

Mechanics preserved from v1: the manifest records a hash of every managed file; `--update`
replaces a file only if its current hash equals the hash recorded at install (i.e. you did
not touch it) — modified or foreign files are skipped with a warning; `setup.sh` refuses to
write through symlinks in the user's tree and refuses to install into its own source
directory; it never deletes anything. Repeated runs are idempotent **for managed assets**:
`.pi/agentcraft-version` is an exception — it is rewritten on every run so its
`installed-at` timestamp always reflects the most recent install.

Pi picks up `.pi/agents/*.md` automatically; agents appear under their `name` and can be
invoked directly (e.g. by asking the session to run the `architect` agent on a task).

## `access` → Pi mapping

This table is the **only** place where the abstract `access` level of a contract is mapped
to Pi fields. The validator enforces it for every adapter.

| `access` (core) | `tools` (Pi) | `acceptanceRole` (Pi) |
|---|---|---|
| `read-only` | `read, grep, find, ls, bash` | `read-only` |
| `write-docs` | `read, grep, find, ls, bash, write` | `writer` |
| `write-code` | `read, grep, find, ls, bash, edit, write` | `writer` |

Current assignment:

| Agent | `access` | `tools` | `acceptanceRole` |
|---|---|---|---|
| `analyst` | `write-docs` | `read, grep, find, ls, bash, write` | `writer` |
| `architect` | `write-docs` | `read, grep, find, ls, bash, write` | `writer` |
| `product-owner` | `write-docs` | `read, grep, find, ls, bash, write` | `writer` |
| `qa-planner` | `write-docs` | `read, grep, find, ls, bash, write` | `writer` |
| `developer` | `write-code` | `read, grep, find, ls, bash, edit, write` | `writer` |
| `code-reviewer` | `read-only` | `read, grep, find, ls, bash` | `read-only` |
| `qa-tester` | `read-only` | `read, grep, find, ls, bash` | `read-only` |

Notes on the mapping:

- `write-docs` gets `write` but not `edit`: the role creates or rewrites whole documents;
  it has no business making surgical edits to existing source files. The prohibition on
  touching code remains contractual (`Forbidden Actions`), since `write` can technically
  target any path.
- **`read-only` and `bash`.** Pi has no read-only shell. `bash` is granted to read-only
  agents because inspection (running the test suite, `git log`, static analysis) is part
  of their job, and it can technically modify files. The restriction is therefore
  **contractual**: the `Forbidden Actions` section of `code-reviewer` and `qa-tester`
  forbids any mutating command, and `acceptanceRole: read-only` tells `pi-subagents` to
  reject a result that reports file changes. This is the gap described in responsibility
  (3) of the platform contract.

## Adapter file format

`platforms/pi/agents/<id>.md` contains frontmatter and nothing else:

```yaml
---
name: architect
description: <the core contract's summary, verbatim>
tools: read, grep, find, ls, bash, write
acceptanceRole: writer
thinking: high
systemPromptMode: replace
inheritProjectContext: true
inheritSkills: false
---
```

| Field | Rule |
|---|---|
| `name` | equals the core `id` and the file name |
| `description` | equals the core `summary` character for character — this is what the session sees when choosing an agent |
| `tools` | from the mapping table, by the core `access` |
| `acceptanceRole` | from the mapping table |
| `thinking` | `high` for all roles |
| `systemPromptMode` | `replace` — the contract body **is** the system prompt; Pi's default agent prompt is not prepended (responsibility 1) |
| `inheritProjectContext` | `true` — the agent sees the target repository's `AGENTS.md` and project context |
| `inheritSkills` | `false` — the agent gets only skills listed in `skills:` (responsibility 2) |
| `skills` | **absent in iteration 1** (no skills exist). When the catalogue opens, a comma-separated list of skill names, each resolving to a directory under `.pi/skills/` |

Not used: `advertise` (removed from `pi-subagents`); `contact_supervisor` in `tools` (see
*Escalation*).

## Assembly: how `setup.sh` builds an installed agent

For each core contract `agents/<id>.md`, `setup.sh` produces `.pi/agents/<id>.md` as a
deterministic concatenation — no templating, no generation:

```
<contents of platforms/pi/agents/<id>.md>     # the Pi frontmatter block, as is
<newline>
<body of agents/<id>.md>                       # everything after the core frontmatter
```

The core frontmatter (`id`, `title`, `summary`, `access`) is dropped; it has already been
expressed as Pi fields. The body — the ten contract sections — reaches the agent unchanged.
The manifest hash is computed over the assembled file, so `--update` behaves the same for
assembled agents as for copied files.

Because `systemPromptMode: replace` is set, the agent's system prompt is exactly the contract
body plus whatever `pi-subagents` injects at run time (project context, skill instructions,
and the escalation bridge described next).

## Escalation

The contracts say, neutrally, "escalate to the sponsor through the platform's channel". On
Pi this channel is the `contact_supervisor` tool. It is **not listed in `tools`** in the
adapters: `pi-subagents` injects the escalation instructions into the agent's prompt and
adds `contact_supervisor` to the agent's allowlist itself through its runtime bridge
(`intercomBridge`, the default mode). Listing it manually would duplicate the injection and
tie the adapter to a bridge implementation detail. If a future `pi-subagents` version stops
injecting it, add it to `tools` in every adapter and to the validator's mapping.

## Metrics: where the `Completion report` numbers come from

Responsibility (7) of the platform contract requires six measurements per agent run. On
Pi, they are read from the **result object** that `pi-subagents` returns to the calling
session for each subagent run:

| `Completion report` column | `pi-subagents` result field | Unit / note |
|---|---|---|
| Duration | `durationMs` | milliseconds; the report shows it as `mm:ss` |
| Tokens | `totalTokens` | input + output tokens for the run (cache-read tokens are reported separately by the model provider when available) |
| Cost | `totalCost` | monetary cost as computed by Pi from the provider's pricing; currency as configured in Pi (USD by default) |
| Tool calls | `toolCount` | number of tool invocations |
| Turns | `turnCount` | number of assistant turns |
| Model | `model` | the model id actually used |

The calling session (human or main agent) copies these values into the workflow's
`Completion report` table after each step; agents do not collect metrics themselves. When
a run is interrupted and no result object is produced, the row is filled with `n/a` and the
*Notes* section of the report states that the run was interrupted. If a Pi version renames
these fields, update this table — the core requirement does not change.

## Skills on Pi

- `setup.sh` copies `skills/**` to `.pi/skills/**` preserving the group directories. Pi
  discovers `SKILL.md` recursively at any depth, so grouping has no effect on discovery.
- Assignment is by name in the adapter's `skills:` list with `inheritSkills: false`, so an
  agent gets exactly the listed skills and nothing from the target repository's own
  `.pi/skills/`.
- Skill names must be unique across **all** of `.pi/skills/` — including skills the target
  repository already had. A name clash resolves unpredictably; this is why the v1 clean-up
  below matters.
- Iteration 1 ships no skills; the mechanism is documented so that the Skills review task
  can enable it without touching this layer's design.

## Upgrading from v1

`setup.sh` adds and updates; it does not delete. A repository that had AgentCraft v1
installed keeps the v1 files after a v2 `--update`. Remove them manually; each item says
why it matters.

| Remove | Why |
|---|---|
| `.pi/agents/dev-*.md` — the two v1 agent files whose names start with `dev-` (the v1 implementer and reviewer roles) | they are replaced by `developer` and `code-reviewer`; left in place they appear as extra agents with the v1 prompts and v1 process instructions |
| any other `.pi/agents/*.md` installed by v1 that is **not** one of the seven current ids (`analyst`, `architect`, `product-owner`, `qa-planner`, `developer`, `code-reviewer`, `qa-tester`) | same reason; v2 agents with the same id (`analyst`, `architect`, `qa-planner`, `qa-tester`) are overwritten by `--update` only if you never modified them — check the warnings in the `setup.sh` output |
| `.pi/skills/<name>/` for every one of the 16 v1 skills (`code-review`, `codebase-design`, `diagnosing-bugs`, `domain-driven-design`, `domain-modeling`, `grill-me`, `hexagonal-architecture`, `java-code-style`, `openspec`, `rest-api-conventions`, `spring-data-jpa`, `spring-explore`, `spring-modulith-module`, `tdd`, `testing-pyramid`, `transactional-patterns`) — unless your repository uses them independently of AgentCraft | v2 ships no skills; when the reviewed catalogue arrives it will reuse some of these **names** under new group directories, and Pi skill names must be unique across `.pi/skills/`. Leftover v1 copies would clash with the new ones |
| `docs/agentcraft/*.md` files that v2 does not install — v2 installs only `README.md` and the seven `<id>.md` from `agents/`, plus `skills/README.md`, `quality-gates/README.md`, `workflows/README.md`, `integrations/openspec/README.md`, `platforms/README.md` and `platforms/pi/README.md` (under their directory names). Everything else in `docs/agentcraft/` is v1 (the stage workflow, the findings protocol, the stage gates, the old OpenSpec note and the two v1 process notes) | they describe a fixed multi-stage process, a state file and stage-numbered gates that no longer exist; agents with `inheritProjectContext: true` may read them and follow obsolete rules |
| the v1 workflow state file in the repository root, if present | v2 has no state file; a stale one misleads anyone reading it |
| your `AGENTS.md` **if** it is the unmodified v1 template | the v1 template prescribed the stage process and gate table; v2 ships a neutral template that `setup.sh` installs only when `AGENTS.md` is absent. If you customised `AGENTS.md`, keep it and delete the v1 process sections by hand |
| `openspec/config.yaml` **if** it is the unmodified v1 file | the v1 config carried process rules; the v2 integration uses `schema: agentcraft`. `setup.sh` never overwrites this file, so replace it manually, then re-run `setup.sh` to install the schema |

After clean-up, run `./setup.sh --update <target>` once more and check that
`.pi/agentcraft-manifest` lists only current paths.
