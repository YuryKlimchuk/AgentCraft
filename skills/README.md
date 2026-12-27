# Skills — model

A **skill** is a reusable, self-contained instruction package that an agent loads on demand:
a technique, a convention, a checklist, or stack-specific know-how. Skills are the second
layer of an agent's behaviour, on top of its [contract](../agents/README.md): the contract
says *what the role is responsible for*, skills say *how to do specific kinds of work well*.

> **Status in iteration 1: model only.** This directory contains no skills. The layout, the
> file format, the installation rule and the assignment rule below are the architecture that
> future skills must follow. Writing skills (including the review of the v1 catalogue) is a
> separate task — see [What is deferred](#what-is-deferred).

## Layout

```
skills/
├── README.md                      # this file
└── <group>/                       # free-form grouping directory (any depth)
    └── <skill-name>/              # one directory per skill; name is the skill id
        ├── SKILL.md               # required: frontmatter + instructions
        ├── examples/              # optional supporting material
        └── templates/             # optional supporting material
```

Rules:

- Every skill is a **directory** that contains exactly one `SKILL.md`. Supporting files
  (examples, templates, reference tables) live next to it, inside the same directory.
- Group directories are **free-form**. They exist to keep the catalogue navigable, not to
  carry meaning. Expected groups are `core/` for stack-independent skills (analysis
  techniques, review checklists, test planning) and per-stack groups such as `java-spring/`,
  but any grouping — by stack, by topic, by role — is allowed, at any depth.
- The **skill name is the directory name**, not the group path. Skill names are therefore
  globally unique across the whole `skills/` tree. Two skills with the same directory name
  in different groups are an error.

## Format

Skills follow the **Agent Skills specification** unchanged. `SKILL.md` starts with a flat
YAML frontmatter and continues with free-form Markdown instructions:

```markdown
---
name: domain-modeling
description: Builds a domain model (entities, value objects, aggregates, invariants) from requirements. Use before designing persistence or APIs for a new bounded context.
---

# Domain modeling

<instructions the agent follows when the skill is active>
```

Frontmatter fields:

| Field | Required | Rule |
|---|---|---|
| `name` | yes | lowercase letters, digits and hyphens (`kebab-case`); **must equal the directory name** |
| `description` | yes | one or two sentences: **what the skill does** and **when to apply it**; this is the text the agent platform shows when deciding whether to load the skill, so it must be specific |

No other fields are required. Keep the frontmatter flat (scalars and lists only — see the
storage rule in [ADR-0008](../docs/decisions/ADR-0008-markdown-flat-yaml-frontmatter.md));
nested YAML is not supported by the validator or by the Pi frontmatter parser.

The body is written for the agent, in English, and should be actionable: steps, rules,
examples, anti-patterns. A skill must not redefine a role's responsibilities or boundaries —
those belong to the agent contract. A skill must not reference platform-specific tools,
escalation mechanisms or install paths; it has to stay valid on any platform that can run
the contract.

## Installation

`setup.sh` copies skill directories from `skills/**` into the target repository's skills
location for the chosen platform, preserving the directory structure. Pi discovers `SKILL.md`
files recursively at any depth, so the free-form grouping is transparent to it; the exact
destination path and discovery behaviour are documented in
[`platforms/pi/README.md`](../platforms/pi/README.md).

While `skills/` holds no skills, `setup.sh` installs nothing for this component.

## Assignment to agents

A skill is assigned to an agent **by name only**, and only in the **platform adapter** layer
(for Pi: the skill list in the agent's frontmatter in `platforms/pi/agents/<id>.md`). The
core contract in `agents/<id>.md` does not list skills in its frontmatter in iteration 1;
its `Assigned Skills` section states that no skills are assigned yet and points here.

Assignment is **explicit and exclusive**: every platform adapter disables inheritance of the
host project's skills, so an agent receives *exactly* the skills listed for it — nothing from
the target repository, nothing from other agents, nothing by accident. If a skill is not
named, the agent does not have it. This is deliberate: an agent's capabilities must be
readable from its definition, not discovered at run time.

Consequences:

- Adding a skill to an agent is a one-line change in the platform adapter, plus a review of
  whether the contract's `Assigned Skills` section still describes the intent.
- Removing or renaming a skill directory requires updating every adapter that names it; the
  validator catches dangling references (see below).
- The same skill may be assigned to several agents (e.g. a review checklist shared by
  `code-reviewer` and `qa-tester`).

How assignment is expressed per platform is the platform's concern — see
[`platforms/README.md`](../platforms/README.md), responsibility (2).

## What the validator checks

`tests/validate.mjs` reports the skills checks as **N/A** while no `SKILL.md` exists. As soon
as the first skill is added, the following checks become mandatory and must pass:

1. Every `skills/**/SKILL.md` has a parseable flat frontmatter with `name` and `description`.
2. `name` equals the directory that contains `SKILL.md`, and is `kebab-case`.
3. `description` is non-empty.
4. No two skills share the same `name` anywhere in the tree.
5. Every skill named in an agent's skill list — in a core contract or in a platform adapter —
   resolves to an existing skill directory, and no agent lists the same skill twice.

Run the checks with `bash tests/run.sh`.

## How to add a skill (when the catalogue opens)

1. Choose or create a group directory under `skills/`.
2. Create `skills/<group>/<skill-name>/SKILL.md` with `name: <skill-name>` and a specific
   `description`.
3. Write the instructions; add `examples/` or `templates/` next to `SKILL.md` if useful.
4. Assign the skill by name in the platform adapter of each agent that should use it.
5. Run `bash tests/run.sh`; fix any `FAIL` lines.

## What is deferred

- **All skills.** The 16 skills of AgentCraft v1 (Java/Spring and general-purpose) were
  intentionally not carried over. They are the input for a separate "Skills review" task:
  clean-up, de-duplication, regrouping under this layout, and assignment to the seven roles.
- New skills identified by the role contracts (for example test planning for `qa-planner`,
  product and market analysis for `product-owner`) are part of the same task.
- Enabling the per-agent skill lists in the platform adapters happens together with the
  skills, never before — an adapter must never name a skill that does not exist.
