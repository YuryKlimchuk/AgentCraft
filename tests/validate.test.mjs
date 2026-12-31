import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const CORE = 'agents/fixture.md';
const ADAPTER = 'platforms/pi/agents/fixture.md';
const GATE = 'quality-gates/QG-REQUIREMENTS-2.md';
const CONFIG = 'integrations/openspec/config.yaml';
const SCHEMA = 'integrations/openspec/schemas/agentcraft/schema.yaml';
const TEMPLATES = path.join(path.dirname(SCHEMA), 'templates');
const CORE_HEADER = `---
id: fixture
title: Fixture
summary: Tests a contract, including a literal comma.
access: read-only
---`;
const CORE_BODY = [
  'Identity', 'Responsibility', 'Allowed Actions', 'Forbidden Actions', 'Inputs',
  'Outputs', 'Assigned Skills', 'Quality Gates', 'Handoff Conditions', 'Failure Handling',
].map((heading) => `## ${heading}\n\nExample text.\n`).join('\n');
const CORE_TEXT = `${CORE_HEADER}\n\n${CORE_BODY}`;
const GATE_TEXT = `---
id: QG-REQUIREMENTS-2
title: Fixture
category: shared
scope: fixture
verification: executable
verifier: executable-command
independent: true
not-applicable-allowed: false
mandatory: true
---

${['Purpose', 'Applies to', 'Conditions', 'Pass criteria', 'Verification method', 'Required evidence', 'On failure']
    .map((heading) => `## ${heading}\n\nExample text.\n`).join('\n')}`;
const NOT_APPLICABLE_SECTION = '\n## When NOT_APPLICABLE\n\nExample reason.\n';
const PI_TEXT = `---
name: fixture
description: Tests a contract, including a literal comma.
tools: read, grep, find, ls, bash
acceptanceRole: read-only
thinking: high
systemPromptMode: replace
inheritProjectContext: true
inheritSkills: false
---\n`;

function tempDir(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'agentcraft-validator-'));
  t.after(() => fs.rmSync(dir, { force: true, recursive: true }));
  return dir;
}

function write(dir, file, content) {
  const destination = path.join(dir, file);
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.writeFileSync(destination, content);
}

function fixture(t) {
  const dir = tempDir(t);
  fs.mkdirSync(path.join(dir, 'tests'));
  for (const script of ['frontmatter.mjs', 'validate.mjs', 'check-links.mjs', 'openspec-validation.mjs']) {
    fs.copyFileSync(path.join(ROOT, 'tests', script), path.join(dir, 'tests', script));
  }
  write(dir, CORE, CORE_TEXT);
  write(dir, ADAPTER, PI_TEXT);
  return dir;
}

function command(script, ...args) {
  const result = spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' });
  assert.ifError(result.error);
  return { status: result.status, output: result.stdout + result.stderr };
}

function validate(dir, expectedError) {
  const { status, output } = command(path.join(dir, 'tests', 'validate.mjs'));
  assert.equal(status, expectedError ? 1 : 0, output);
  if (expectedError) assert.match(output, expectedError);
  return output;
}

test('frontmatter accepts CRLF, trailing delimiter whitespace, quoted scalars and flat item lists', (t) => {
  const dir = fixture(t);
  write(dir, CORE, `${CORE_HEADER}\n\n${CORE_BODY}\n---\nBody text after a thematic break.\n`
    .replaceAll(/^---$/gm, '--- \t').replaceAll('\n', '\r\n'));
  write(dir, ADAPTER, PI_TEXT
    .replace('description: Tests a contract, including a literal comma.', `description: 'Tests a contract, including a literal comma.' # comment`)
    .replace('tools: read, grep, find, ls, bash', 'tools:\n  - read\n  - grep\n  - "find"\n  - ls\n  - bash'));
  validate(dir);
});

const malformed = [
  ['BOM', `\uFEFF${CORE_TEXT}`],
  ['preamble', `\n${CORE_TEXT}`],
  ['missing closing delimiter', CORE_TEXT.replace('\n---\n\n', '\n\n')],
  ['indented opening delimiter', ` ${CORE_TEXT}`],
  ['indented closing delimiter', CORE_TEXT.replace('\n---\n\n', '\n  ---\n\n')],
  ['non-exact delimiter', CORE_TEXT.replace(/^---/, '----')],
  ['duplicate key', CORE_TEXT.replace('id: fixture', 'id: wrong\nid: fixture')],
  ['unrecognized line', CORE_TEXT.replace('id: fixture', 'id: fixture\n-stray text')],
  ['nested mapping', CORE_TEXT.replace('title: Fixture', 'title:\n  nested: Fixture')],
  ['nested list mapping', CORE_TEXT.replace('title: Fixture', 'title: Fixture\nskills:\n  - name: test')],
  ['orphaned list item', CORE_TEXT.replace('id: fixture', 'id: fixture\n  - fixture')],
  ['list item after an inline value', CORE_TEXT.replace('title: Fixture', 'title: Fixture\nskills: []\n  - test')],
  ['inconsistent list nesting', CORE_TEXT.replace('title: Fixture', 'title: Fixture\nskills:\n  - one\n    - two')],
  ['unsupported flow map', CORE_TEXT.replace('title: Fixture', 'title: {nested: Fixture}')],
];
for (const [label, text] of malformed) {
  test(`frontmatter rejects ${label}`, (t) => {
    const dir = fixture(t);
    write(dir, CORE, text);
    validate(dir, /FAIL - frontmatter: agents\/fixture\.md: missing or malformed/);
  });
}

test('core contract rejects a whitespace-only body', (t) => {
  const dir = fixture(t);
  write(dir, CORE, `${CORE_HEADER}\n \t\n`);
  validate(dir, /core body must not be empty/);
});

for (const [label, text, error] of [
  ['missing thinking', PI_TEXT.replace('thinking: high\n', ''), /missing required field 'thinking'/],
  ['non-high thinking', PI_TEXT.replace('thinking: high', 'thinking: low'), /thinking must be 'high'/],
  ['a body', `${PI_TEXT}\nExtra prompt text.\n`, /adapter must be frontmatter-only/],
  ['empty skills', PI_TEXT.replace('inheritSkills: false', 'inheritSkills: false\nskills: []'), /'skills' must contain one or more kebab-case names or be omitted/],
  ['advertise', PI_TEXT.replace('inheritSkills: false', 'inheritSkills: false\nadvertise: false'), /'advertise' must not be present/],
  ['unknown field', PI_TEXT.replace('inheritSkills: false', 'inheritSkills: false\nextra: value'), /'extra' must not be present/],
]) {
  test(`Pi adapter rejects ${label}`, (t) => {
    const dir = fixture(t);
    write(dir, ADAPTER, text);
    validate(dir, error);
  });
}

test('Pi skill assignments must be explicit, known, and unique', (t) => {
  const dir = fixture(t);
  for (const name of ['first-skill', 'second-skill']) {
    write(dir, `skills/core/${name}/SKILL.md`, `---\nname: ${name}\ndescription: Tests explicit assignment.\n---\n\n# Skill\n`);
  }
  const assign = (names) => write(dir, ADAPTER, PI_TEXT.replace('inheritSkills: false', `inheritSkills: false\nskills: ${names}`));
  assign('first-skill');
  validate(dir);
  assign('first-skill, second-skill');
  validate(dir);
  assign('first-skill, first-skill');
  validate(dir, /duplicate skill assignment 'first-skill'/);
  assign('missing-skill');
  validate(dir, /unknown skill 'missing-skill'/);
});

test('Pi skill assignments cannot resolve against inherited skills when the catalogue is empty', (t) => {
  const dir = fixture(t);
  write(dir, ADAPTER, PI_TEXT.replace('inheritSkills: false', 'inheritSkills: false\nskills: missing-skill'));
  validate(dir, /unknown skill 'missing-skill'/);
});

test('quality-gate IDs use the uppercase QG- format rather than lowercase kebab-case', (t) => {
  const dir = fixture(t);
  write(dir, GATE, GATE_TEXT);
  assert.match(validate(dir), /quality-gate quality-gates\/QG-REQUIREMENTS-2\.md: definition valid/);
  write(dir, 'quality-gates/qg-requirements.md', GATE_TEXT.replace('id: QG-REQUIREMENTS-2', 'id: qg-requirements'));
  validate(dir, /'qg-requirements' must use QG-<UPPER-CASE-NAME>/);
});

test('quality-gate files must be direct children of quality-gates/', (t) => {
  const dir = fixture(t);
  write(dir, 'quality-gates/nested/QG-REQUIREMENTS-2.md', GATE_TEXT);
  validate(dir, /quality-gate layout: quality-gates\/nested\/QG-REQUIREMENTS-2\.md must be a direct child of quality-gates\//);
});

test('shared quality gates still accept an empty owner field', (t) => {
  const dir = fixture(t);
  write(dir, GATE, GATE_TEXT.replace('category: shared', 'category: shared\nowner:'));
  validate(dir);
});

test('quality gates accept an automated tool and a last When NOT_APPLICABLE section when allowed', (t) => {
  const dir = fixture(t);
  write(dir, GATE, GATE_TEXT
    .replace('category: shared', 'category: agent-specific\nowner: fixture')
    .replace('verification: executable', 'verification: automated')
    .replace('verifier: executable-command', 'verifier: tool:fixture-tool_2.v1')
    .replace('not-applicable-allowed: false', 'not-applicable-allowed: true')
    .replace('mandatory: true', 'mandatory: false') + NOT_APPLICABLE_SECTION);
  validate(dir);
});

for (const [label, before, after, error] of [
  ['descriptive verification', 'verification: executable', 'verification: descriptive', /'verification' must be one of automated \| executable/],
  ['checklist verification', 'verification: executable', 'verification: checklist', /'verification' must be one of automated \| executable/],
  ['agent verification', 'verification: executable', 'verification: agent', /'verification' must be one of automated \| executable/],
  ['a human verifier', 'verifier: executable-command', 'verifier: human', /'verifier' must be 'executable-command' or 'tool:<name>'/],
  ['an agent verifier', 'verifier: executable-command', 'verifier: agent:fixture', /'verifier' must be 'executable-command' or 'tool:<name>'/],
  ['an empty tool name', 'verifier: executable-command', 'verifier: "tool:"', /with a plain tool name/],
  ['a tool name with arguments', 'verifier: executable-command', 'verifier: tool:fixture --flag', /with a plain tool name/],
  ['a nested tool name', 'verifier: executable-command', 'verifier: tool:agent:fixture', /with a plain tool name/],
  ['an executable gate with a tool verifier', 'verifier: executable-command', 'verifier: tool:fixture', /must be 'executable-command' when 'verification' is 'executable'/],
  ['an automated gate with a command verifier', 'verification: executable', 'verification: automated', /must be 'tool:<name>' when 'verification' is 'automated'/],
  ['a category outside the model', 'category: shared', 'category: other', /'category' must be one of agent-specific \| shared/],
  ['an agent-specific gate without an owner', 'category: shared', 'category: agent-specific', /'owner' is required when category is 'agent-specific'/],
  ['an agent-specific gate with an unknown owner', 'category: shared', 'category: agent-specific\nowner: missing-agent', /'owner' must name an existing core agent id/],
  ['an agent-specific gate with an invalid owner id', 'category: shared', 'category: agent-specific\nowner: Fixture', /'owner' must name an existing core agent id/],
  ['a shared gate with an owner', 'category: shared', 'category: shared\nowner: fixture', /'owner' must be absent\/empty when category is 'shared'/],
  ['an omitted required scope', 'scope: fixture\n', '', /missing required field 'scope'/],
  ['a quoted independence flag', 'independent: true', 'independent: "true"', /'independent' must be a boolean/],
  ['a quoted applicability flag', 'not-applicable-allowed: false', 'not-applicable-allowed: "false"', /'not-applicable-allowed' must be a boolean/],
  ['a numeric mandatory flag', 'mandatory: true', 'mandatory: 1', /'mandatory' must be a boolean/],
]) {
  test(`quality gates reject ${label}`, (t) => {
    const dir = fixture(t);
    write(dir, GATE, GATE_TEXT.replace(before, after));
    validate(dir, error);
  });
}

test('quality-gate section checks ignore fence-contained headings and do not run command examples', (t) => {
  const dir = fixture(t);
  write(dir, GATE, GATE_TEXT.replace('## Verification method\n\nExample text.',
    '## Verification method\n\n  ````sh\nexit 99\n```\n## Fake heading\n~~~\n## When NOT_APPLICABLE\n  ````'));
  validate(dir);
});

const ALLOWS_NOT_APPLICABLE = GATE_TEXT.replace('not-applicable-allowed: false', 'not-applicable-allowed: true');
for (const [label, text, error] of [
  ['a missing section', GATE_TEXT.replace('## Applies to\n\nExample text.\n', ''), /missing sections: Applies to/],
  ['an empty section before a heading in a fence', GATE_TEXT
    .replace('## Purpose\n\nExample text.\n', '## Purpose\n')
    .replace('## Conditions\n', '## Conditions\n\n~~~md\n## Purpose\nThis is not the Purpose section.\n~~~\n'), /empty sections: Purpose/],
  ['a section only in a fence', GATE_TEXT.replace('## Purpose\n\nExample text.', '~~~md\n## Purpose\n\nExample text.\n~~~'), /missing sections: Purpose/],
  ['an extra section', `${GATE_TEXT}\n## Other\n\nExample text.`, /## headings must be exactly.*got: .*Other/],
  ['a duplicate section', `${GATE_TEXT}\n## Purpose\n\nDuplicate.`, /## headings must be exactly/],
  ['out-of-order sections', GATE_TEXT.replace('## Purpose', '## TEMP').replace('## Applies to', '## Purpose').replace('## TEMP', '## Applies to'), /## headings must be exactly/],
  ['no When NOT_APPLICABLE section when allowed', ALLOWS_NOT_APPLICABLE, /missing sections: When NOT_APPLICABLE/],
  ['an empty When NOT_APPLICABLE section', `${ALLOWS_NOT_APPLICABLE}\n## When NOT_APPLICABLE\n   \n`, /empty sections: When NOT_APPLICABLE/],
  ['a non-final When NOT_APPLICABLE section', ALLOWS_NOT_APPLICABLE.replace('## On failure', `${NOT_APPLICABLE_SECTION}\n## On failure`), /## headings must be exactly/],
  ['a When NOT_APPLICABLE section when disallowed', GATE_TEXT + NOT_APPLICABLE_SECTION, /## headings must be exactly.*got: .*When NOT_APPLICABLE/],
]) {
  test(`quality gates reject ${label}`, (t) => {
    const dir = fixture(t);
    write(dir, GATE, text);
    validate(dir, error);
  });
}

test('core contracts and Pi adapters must be direct children of their agent directories', (t) => {
  const dir = fixture(t);
  write(dir, 'agents/nested/fixture.md', CORE_TEXT);
  write(dir, 'platforms/pi/agents/nested/fixture.md', PI_TEXT);
  const output = validate(dir, /agent layout: agents\/nested\/fixture\.md must be a direct child of agents\//);
  assert.match(output, /agent layout: platforms\/pi\/agents\/nested\/fixture\.md must be a direct child of platforms\/pi\/agents\//);
});

const WORKFLOW = 'workflows/fixture.md';
const WORKFLOW_STEP_HEADER = '| # | Agent | Inputs | Outputs | Gate(s) | Handoff condition | On failure → |';
const WORKFLOW_STEP_SEPARATOR = '| ---: | --- | --- | --- | --- | --- | --- |';
const WORKFLOW_STEP = '| 1 | fixture | Reader task | Document notes | | Independent reader checks the notes | Return to author |';
const WORKFLOW_TABLE = `${WORKFLOW_STEP_HEADER}\n${WORKFLOW_STEP_SEPARATOR}\n${WORKFLOW_STEP}`;
const WORKFLOW_TEXT = `---
id: fixture
title: Documentation fixture
agents:
  - fixture
gates: []
human-checkpoints: []
integrations: []
---

# Documentation fixture

## Purpose

Check notes about existing behaviour.

## When to use / When not to use

Use for existing behaviour, not new functionality.

## Inputs

Reader task.

## Steps

${WORKFLOW_TABLE}

## Human decision points

None.

## Required artifacts

Document notes.

## Completion criteria

Notes checked.

## Blockers and escalation

Return unresolved claims to the author.

## Completion report

Report document changes and outcomes.
`;

const REPORT_GATE_ID = 'QG-TEST-REPORT-STRUCTURE';
const SHARED_GATE_ID = 'QG-REQUIREMENTS-2';
const WORKFLOW_WITH_GATES = WORKFLOW_TEXT
  .replace('agents:\n  - fixture', 'agents: fixture, qa-tester')
  .replace('gates: []', `gates: ${REPORT_GATE_ID}, ${SHARED_GATE_ID}`)
  .replace(WORKFLOW_STEP, [
    `| 1 | fixture | Task | Candidate | ${SHARED_GATE_ID} | Candidate ready | Return to fixture |`,
    `| 2 | qa-tester | Candidate and plan | Final message | ${SHARED_GATE_ID}, ${REPORT_GATE_ID} | Caller checks unchanged report copy | Return to qa-tester |`,
    '| 3 | fixture | Final message | Document notes | | Notes checked | Return to fixture |',
  ].join('\n'));

function workflowGateFixture(t) {
  const dir = fixture(t);
  write(dir, 'agents/qa-tester.md', CORE_TEXT.replace('id: fixture', 'id: qa-tester'));
  write(dir, 'platforms/pi/agents/qa-tester.md', PI_TEXT.replace('name: fixture', 'name: qa-tester'));
  write(dir, GATE, GATE_TEXT);
  write(dir, `quality-gates/${REPORT_GATE_ID}.md`, GATE_TEXT
    .replace(`id: ${SHARED_GATE_ID}`, `id: ${REPORT_GATE_ID}`)
    .replace('category: shared', 'category: agent-specific\nowner: qa-tester'));
  return dir;
}

test('documentation workflow accepts empty lists, surrounding narrative and CRLF', (t) => {
  const dir = fixture(t);
  write(dir, WORKFLOW, WORKFLOW_TEXT.replace(WORKFLOW_TABLE,
    `The reader works independently.\n\n~~~md\n${WORKFLOW_TABLE}\n~~~\n\n${WORKFLOW_TABLE}\n\nRecord the outcome.`)
    .replaceAll('\n', '\r\n'));
  assert.match(validate(dir), /workflow workflows\/fixture\.md: scenario valid/);
});

test('workflow agents follow first appearance and gate lists are sets with reusable IDs', (t) => {
  const dir = workflowGateFixture(t);
  write(dir, WORKFLOW, WORKFLOW_WITH_GATES
    .replace('human-checkpoints: []', 'human-checkpoints:\n  - 2')
    .replace('integrations: []', 'integrations:\n  - optional-method'));
  validate(dir);
});

for (const [label, before, after, error] of [
  ['a scalar agent', 'agents:\n  - fixture', 'agents: fixture', /'agents' must be a non-empty list/],
  ['no agents', 'agents:\n  - fixture', 'agents: []', /'agents' must be a non-empty list/],
  ['a scalar gate', 'gates: []', `gates: ${SHARED_GATE_ID}`, /'gates' must be a list/],
  ['an absent gates field', 'gates: []\n', '', /missing required field 'gates'/],
  ['a scalar human checkpoint', 'human-checkpoints: []', 'human-checkpoints: Sponsor review', /'human-checkpoints' must be a list/],
  ['a blank integrations value', 'integrations: []', 'integrations:', /'integrations' must be a list/],
  ['a blank list item', 'integrations: []', 'integrations:\n  - " "', /'integrations' must be a list/],
  ['missing contrast', '## When to use / When not to use', '## When to use', /missing sections: When to use \/ When not to use/],
  ['empty contrast', 'Use for existing behaviour, not new functionality.', '', /empty sections: When to use \/ When not to use/],
  ['a misordered heading', '## Inputs', '## Completion report', /## headings must be exactly/],
  ['a Steps table only in a fence', WORKFLOW_TABLE, `\`\`\`md\n${WORKFLOW_TABLE}\n\`\`\``, /exactly one Markdown table \(found 0\)/],
  ['an extra Steps table without outer pipes', WORKFLOW_TABLE, `${WORKFLOW_TABLE}\n\nOther | Columns\n--- | ---\nOne | Two`, /exactly one Markdown table \(found 2\)/],
  ['a wrong header', 'Handoff condition |', 'Handoff |', /Steps table header must be/],
  ['a header without its closing pipe', WORKFLOW_STEP_HEADER, WORKFLOW_STEP_HEADER.slice(0, -1), /Steps table header must be/],
  ['a short separator', WORKFLOW_STEP_SEPARATOR, '| --- | --- |', /Steps table separator must have 7 columns/],
  ['no step rows', `${WORKFLOW_STEP_SEPARATOR}\n${WORKFLOW_STEP}`, WORKFLOW_STEP_SEPARATOR, /Steps table must have at least one row/],
  ['a row without outer pipes', WORKFLOW_STEP, WORKFLOW_STEP.slice(1, -1), /Steps row 1 must have 7 cells and surrounding pipes/],
  ['a malformed second row', WORKFLOW_STEP, `${WORKFLOW_STEP}\n| 2 | fixture | Too few cells |`, /Steps row 2 must have 7 cells/],
  ['a nonsequential step', '| 1 | fixture |', '| 2 | fixture |', /Steps row 1: expected step number 1/],
  ['a marked-up agent ID', '| 1 | fixture |', '| 1 | `fixture` |', /Agent must be a bare core agent ID/],
  ['a marked-up gate ID', '| Document notes | |', `| Document notes | \`${SHARED_GATE_ID}\` |`, /bare gate IDs/],
  ['an empty output cell', '| Document notes | |', '| | |', /Inputs, Outputs, Handoff condition and On failure → must be nonempty/],
]) {
  test(`workflow rejects ${label}`, (t) => {
    const dir = fixture(t);
    write(dir, WORKFLOW, WORKFLOW_TEXT.replace(before, after));
    validate(dir, error);
  });
}

for (const [label, before, after, errors] of [
  ['unknown agents and gates', WORKFLOW_WITH_GATES, WORKFLOW_WITH_GATES.replaceAll('qa-tester', 'missing-role')
    .replaceAll(SHARED_GATE_ID, 'QG-UNKNOWN'), [/unknown ID 'missing-role' in 'agents'/, /unknown ID 'QG-UNKNOWN' in 'gates'/,
    /unknown core agent 'missing-role'/, /unknown gate 'QG-UNKNOWN'/]],
  ['agents listed in the wrong order', 'agents: fixture, qa-tester', 'agents: qa-tester, fixture', [/order of first appearance/]],
  ['a step agent omitted from frontmatter', 'agents: fixture, qa-tester', 'agents:\n  - fixture', [/order of first appearance/]],
  ['a repeated frontmatter agent', 'agents: fixture, qa-tester', 'agents: fixture, qa-tester, fixture', [/duplicate ID 'fixture' in 'agents'/]],
  ['a step gate omitted from frontmatter', `gates: ${REPORT_GATE_ID}, ${SHARED_GATE_ID}`, `gates:\n  - ${SHARED_GATE_ID}`,
    [/'gates' must list exactly the gate IDs used in Steps/]],
  ['an unused frontmatter gate', `${SHARED_GATE_ID}, ${REPORT_GATE_ID} | Caller`, `${SHARED_GATE_ID} | Caller`,
    [/'gates' must list exactly the gate IDs used in Steps/]],
  ['a repeated frontmatter gate', `gates: ${REPORT_GATE_ID}, ${SHARED_GATE_ID}`,
    `gates: ${REPORT_GATE_ID}, ${SHARED_GATE_ID}, ${SHARED_GATE_ID}`, [/duplicate ID 'QG-REQUIREMENTS-2' in 'gates'/]],
  ['a repeated gate in one row', `| ${SHARED_GATE_ID} | Candidate ready`, `| ${SHARED_GATE_ID}, ${SHARED_GATE_ID} | Candidate ready`,
    [/Steps row 1: duplicate ID in Gate\(s\)/]],
  ['a QA report gate on the wrong role', `| ${SHARED_GATE_ID} | Candidate ready`, `| ${SHARED_GATE_ID}, ${REPORT_GATE_ID} | Candidate ready`,
    [/Steps row 1: gate 'QG-TEST-REPORT-STRUCTURE' must be used on a step for its owner 'qa-tester'/]],
]) {
  test(`workflow rejects ${label}`, (t) => {
    const dir = workflowGateFixture(t);
    write(dir, WORKFLOW, WORKFLOW_WITH_GATES.replace(before, after));
    const output = validate(dir, errors[0]);
    for (const error of errors.slice(1)) assert.match(output, error);
  });
}

test('platform-token scan accepts generic prose and larger identifiers', (t) => {
  const dir = fixture(t);
  write(dir, CORE, `${CORE_TEXT}\nTools and tools: ordinary words.\nthinking: ordinary prose.\nUse the model: express results as totalCostEstimate.\n`);
  validate(dir);
});

test('platform-token scan rejects generic YAML keys and distinct platform identifiers', (t) => {
  const dir = fixture(t);
  write(dir, CORE, CORE_TEXT.replace('title: Fixture', 'title: Fixture\ntools: read\nthinking: high'));
  write(dir, 'integrations/fixture.yaml', 'test:\n  "model": test\n');
  const metrics = ['totalCost', 'costUsd', 'totalTokens', 'tokens.total', 'tokens.input', 'tokens.output', 'cacheRead', 'cacheWrite', 'toolCount', 'turnCount'];
  write(dir, 'workflows/README.md', `Use .pi/agents/, intercomBridge, ${metrics.join(', ')}, asyncDir, requestedModel and subagent (test).\n`);
  const output = validate(dir, /platform token 'tools:' in agents\/fixture\.md/);
  for (const token of ['thinking:', 'model:', '.pi/', 'intercomBridge', ...metrics, 'asyncDir', 'requestedModel', 'subagent (']) {
    assert.ok(output.includes(`platform token '${token}'`), output);
  }
});

function openSpecFixture(t) {
  const dir = fixture(t);
  for (const file of [CONFIG, SCHEMA]) write(dir, file, fs.readFileSync(path.join(ROOT, file)));
  fs.cpSync(path.join(ROOT, TEMPLATES), path.join(dir, TEMPLATES), { recursive: true });
  return dir;
}

function replace(dir, file, oldText, newText) {
  const text = fs.readFileSync(path.join(dir, file), 'utf8');
  assert.ok(text.includes(oldText), `fixture text not found in ${file}: ${oldText}`);
  write(dir, file, text.replace(oldText, newText));
}

test('OpenSpec accepts the shipped config/schema and quoted or commented dependency entries', (t) => {
  const dir = openSpecFixture(t);
  replace(dir, CONFIG, 'schema: agentcraft', `schema: 'agentcraft' # selection`);
  replace(dir, SCHEMA, 'requires: [specs, design, test-plan]', `requires: ['test-plan', design, "specs"] # comment`);
  assert.match(validate(dir), /openspec config\/schema: selection, artifacts, dependencies, templates and apply validated/);
});

for (const [label, file, before, after, error] of [
  ['a wrong schema selection', CONFIG, 'schema: agentcraft', 'schema: other\n# schema: agentcraft', /schema must select 'agentcraft'/],
  ['a missing config file', CONFIG, null, null, /openspec: config\.yaml:.*ENOENT/],
  ['a missing local schema', SCHEMA, null, null, /openspec: schema\.yaml:.*ENOENT/],
  ['a schema name mismatch', SCHEMA, 'name: agentcraft', 'name: other', /name must be 'agentcraft'/],
  ['a dependency mentioned only in a comment', SCHEMA, 'requires: [specs, design, test-plan]', 'requires: [specs, design] # test-plan', /artifact 'tasks': requires must be \[specs, design, test-plan\]/],
  ['a dependency mentioned only in instructions', SCHEMA, 'requires: [specs, design, test-plan]', 'requires: [specs, design]\n    extra: "requires test-plan"', /artifact 'tasks': requires must be \[specs, design, test-plan\]/],
  ['a dependency only in a neighboring artifact', SCHEMA, 'requires: [specs, design, test-plan]', 'requires: [specs, design]\n  - id: extra\n    requires: [test-plan]', /artifact 'tasks': requires must be \[specs, design, test-plan\]/],
  ['a duplicate artifact ID', SCHEMA, '- id: tasks', '- id: test-plan', /duplicate artifact 'test-plan'/],
  ['test-plan without design', SCHEMA, 'requires: [specs, design]', 'requires: [specs]', /artifact 'test-plan': requires must be \[specs, design\]/],
  ['an output declared for the wrong artifact', SCHEMA, 'generates: test-plan.md', 'generates: tasks.md', /artifact 'test-plan': generates must be 'test-plan\.md'/],
  ['a missing referenced template', SCHEMA, 'template: test-plan.md', 'template: absent.md', /missing or invalid template 'absent\.md'/],
  ['an escaping template reference', SCHEMA, 'template: test-plan.md', `template: '../schema.yaml'`, /missing or invalid template '\.\.\/schema\.yaml'/],
  ['missing apply requirements', SCHEMA, 'requires: [tasks]', 'requires: [test-plan]', /apply: requires must be \[tasks\]/],
  ['an apply block tracking the wrong output', SCHEMA, 'tracks: tasks.md', 'tracks: design.md', /apply: tracks must be 'tasks\.md'/],
]) {
  test(`OpenSpec rejects ${label}`, (t) => {
    const dir = openSpecFixture(t);
    if (before === null) fs.unlinkSync(path.join(dir, file));
    else replace(dir, file, before, after);
    validate(dir, error);
  });
}

test('Markdown link checker CLI resolves links throughout the tree and validates supported anchors', (t) => {
  const dir = tempDir(t);
  write(dir, 'README.md', `# Top heading\n[Same page](#top-heading)\n[Root directory](.)\n[Remote](https://example.com/remote.md#unknown)\n\n\`[Code](missing.md)\`\n\n~~~md\n[Example](missing.md)\n\`\`\`\n[Still an example](missing.md)\n~~~\n\n<!-- [Comment](missing.md) -->\n`);
  write(dir, 'docs/Space (file).md', '# Résumé!\n## Repeated\n## Repeated\n');
  write(dir, '.pi/agents/fixture.md', '![Image](../../image.png "image title")\n');
  write(dir, 'image.png', 'image placeholder');
  write(dir, 'openspec/schemas/agentcraft/templates/test-plan.md', `---\nsummary: "[not a link](missing.md)"\n---\n[\`Plan file\`](<../../../../docs/Space (file).md#r%C3%A9sum%C3%A9> "with title")\n[Reference][plan]\n[plan]: <../../../../docs/Space (file).md#repeated-1> (reference title)\n`);
  write(dir, 'docs/parentheses(test).md', '# File');
  fs.appendFileSync(path.join(dir, 'README.md'), '[Escaped](docs/parentheses\\(test\\).md)\n[Unescaped](docs/parentheses(test).md)\n');
  const result = command(path.join(ROOT, 'tests/check-links.mjs'), dir);
  assert.equal(result.status, 0, result.output);
  assert.match(result.output, /7 local link\(s\) resolve \(5 Markdown files scanned\)/);
});

test('Markdown link checker CLI rejects dead destinations, bad anchors and root escapes', (t) => {
  const outer = tempDir(t);
  const dir = path.join(outer, 'target');
  write(outer, 'outside/secret.md', '# Not in target');
  write(dir, 'README.md', '---\n# Existing\n[bad anchor](#missing)\n---\n[escaped](%2e%2e/outside/secret.md)\n[absolute](/etc/passwd)\n[file URI](file:///etc/passwd)\n[bad encoding](invalid%xx)\n');
  write(dir, 'openspec/schemas/agentcraft/templates/test-plan.md', '[angle](<missing file.md> "title")\n[reference]: missing-ref.md\n[bad anchor](../../../../README.md#nonexistent)\n[symlink](../../../../external/secret.md)\n');
  fs.symlinkSync(path.join(outer, 'outside'), path.join(dir, 'external'));
  const { status, output } = command(path.join(ROOT, 'tests/check-links.mjs'), dir);
  assert.equal(status, 1, output);
  for (const diagnostic of [
    'missing heading anchor -> #missing', 'path escapes root or is not relative -> %2e%2e/outside/secret.md',
    'path escapes root or is not relative -> /etc/passwd', 'path escapes root or is not relative -> file:///etc/passwd',
    'invalid percent encoding -> invalid%xx', 'dead link -> missing file.md', 'dead link -> missing-ref.md',
    'missing heading anchor -> ../../../../README.md#nonexistent', 'symlink target escapes root -> ../../../../external/secret.md',
  ]) assert.ok(output.includes(diagnostic), output);
});

test('Markdown link checker CLI runs when invoked through a symlinked checkout path', (t) => {
  const dir = tempDir(t);
  write(dir, 'README.md', '[Dead](missing.md)\n');
  const checkout = path.join(dir, 'checkout');
  fs.symlinkSync(ROOT, checkout, 'dir');
  const result = command(path.join(checkout, 'tests/check-links.mjs'), dir);
  assert.equal(result.status, 1, result.output);
  assert.match(result.output, /dead link -> missing\.md/);
});

test('validator uses the shared Markdown link check', (t) => {
  const dir = fixture(t);
  write(dir, 'README.md', '# Existing\n[bad anchor](#missing)\n');
  validate(dir, /FAIL - link: README\.md:2: missing heading anchor -> #missing/);
});

test('QG-PRODUCT-BRIEF-STRUCTURE documented Bash command', async (t) => {
  const dir = tempDir(t);
  const gate = fs.readFileSync(path.join(ROOT, 'quality-gates/QG-PRODUCT-BRIEF-STRUCTURE.md'), 'utf8');
  const fences = [...gate.matchAll(/^```bash[ \t]*\r?\n([\s\S]*?)^```[ \t]*\r?$/gm)];
  assert.equal(fences.length, 1, 'expected exactly one Bash code fence');
  const [[, bashExample]] = fences;
  const brief = fs.readFileSync(path.join(ROOT, 'skills/product/business-outcomes/examples/product-brief.md'), 'utf8');
  const briefFile = 'product brief.md';

  function verify(input, status, verdict) {
    const result = spawnSync('bash', ['--noprofile', '--norc', '-c', bashExample, '--', input], {
      cwd: dir,
      env: { PATH: process.env.PATH, LC_ALL: 'C' },
      encoding: 'utf8',
      timeout: 5000,
    });
    assert.ifError(result.error);
    const output = result.stdout + result.stderr;
    assert.equal(result.status, status, output);
    assert.match(output, verdict);
  }

  await t.test('passes the shipped product brief', () => {
    write(dir, briefFile, brief);
    verify(briefFile, 0, /^PASSED: sections=8 criteria=2$/m);
  });

  await t.test('accepts UTF-8 prose with fixed gate labels', () => {
    const translated = brief.replace('Learners may save words during a lesson but never practise recalling them. Give them\none short review they can finish unaided and see whether they come back for another.',
      'Ученики сохраняют слова после урока, но не всегда возвращаются к ним.')
      .replace('Unknown: no prior exercise; request a comparable pilot from the sponsor',
        'Unknown — сопоставимых данных пока нет.');
    assert.notEqual(translated, brief);
    write(dir, briefFile, translated);
    verify(briefFile, 0, /^PASSED: sections=8 criteria=2$/m);
  });

  const problem = /^(## Problem and goal\n)[\s\S]*?(?=^## )/m;
  const outOfScope = /^(### Out of scope\n)[\s\S]*?(?=^## )/m;
  const criterionRows = /^(?:\| B-\d+ \|[^\n]*\n)+/m;
  for (const [label, before, after, diagnostic] of [
    ['a blank mandatory section', problem, '$1\n \t\n', 'empty ## Problem and goal'],
    ['a decorative placeholder instead of text', problem, '$1\n— …\n\n', 'empty text'],
    ['a scope list with no exclusions', outOfScope, '$1\n', 'empty ### Out of scope'],
    ['duplicate criterion IDs', '| B-02 |', '| B-01 |', 'invalid or duplicate ID'],
    ['a malformed criterion ID', '| B-01 |', '| B-X1 |', 'invalid or duplicate ID'],
    ['an invalid criterion phase', '| pre-release |', '| during-release |', 'invalid phase'],
    ['a blank criterion measure', '| Number completing all five words unaided |', '|  |', 'empty Measure'],
    ['a mandatory heading only in a fenced example', problem, '~~~markdown\n$&~~~\n\n', 'unsupported Markdown'],
    ['fenced code as the only body of a mandatory section', problem, '$1\n```text\nThis does not count.\n```\n\n', 'unsupported Markdown'],
    ['criterion rows only in a fenced example', criterionRows, '```markdown\n$&```\n', 'unsupported Markdown'],
  ]) {
    await t.test(`fails on ${label}`, () => {
      const invalid = brief.replace(before, after);
      assert.notEqual(invalid, brief, `mutation did not match: ${before}`);
      write(dir, briefFile, invalid);
      verify(briefFile, 1, new RegExp(`^FAILED: line \\d+: ${diagnostic}$`, 'm'));
    });
  }

  await t.test('blocks when the brief path is missing or is not a file', () => {
    verify('missing.md', 2, /^BLOCKED\b/m);
    verify('.', 2, /^BLOCKED\b/m);
  });
});

test('QG-REQUIREMENTS-STRUCTURE documented Bash command', async (t) => {
  const dir = tempDir(t);
  const gate = fs.readFileSync(path.join(ROOT, 'quality-gates/QG-REQUIREMENTS-STRUCTURE.md'), 'utf8');
  const fences = [...gate.matchAll(/^```bash[ \t]*\r?\n([\s\S]*?)^```[ \t]*\r?$/gm)];
  assert.equal(fences.length, 1, 'expected exactly one Bash code fence');
  const [[, bashExample]] = fences;
  const requirements = fs.readFileSync(path.join(ROOT, 'skills/analysis/observable-requirements/examples/requirements.md'), 'utf8');
  const requirementsFile = 'task requirements.md';

  function verify(input, status, verdict) {
    const result = spawnSync('bash', ['--noprofile', '--norc', '-c', bashExample, '--', input], {
      cwd: dir,
      env: { PATH: process.env.PATH, LC_ALL: 'C' },
      encoding: 'utf8',
      timeout: 5000,
    });
    assert.ifError(result.error);
    const output = result.stdout + result.stderr;
    assert.equal(result.status, status, output);
    assert.match(output, verdict);
  }

  await t.test('passes the shipped requirements without a product brief or test plan', () => {
    write(dir, requirementsFile, requirements);
    verify(requirementsFile, 0, /^PASSED\b/m);
  });

  const cornerCases = /^(## Corner cases\r?\n)[\s\S]*?(?=^## )/m;
  await t.test('accepts UTF-8 prose with fixed gate labels', () => {
    const translated = requirements.replace(cornerCases, '$1\nПри пустом вводе покажите подсказку.\n\n');
    assert.notEqual(translated, requirements, 'fixture needs a Corner cases section');
    write(dir, requirementsFile, translated);
    verify(requirementsFile, 0, /^PASSED\b/m);
  });

  await t.test('accepts CRLF line endings', () => {
    write(dir, requirementsFile, requirements.replace(/\r?\n/g, '\r\n'));
    verify(requirementsFile, 0, /^PASSED\b/m);
  });

  const requirementRow = /^(- R-\d{2,}: )[^\r\n]+/m;
  const criterionRow = /^(- AC-\d{2,} \[R-\d{2,}\]: )[^\r\n]+/m;
  assert.doesNotMatch(requirements, /\b(?:R|AC)-99\b/, 'fixture must leave the added row IDs unused');
  for (const [label, before, after] of [
    ['an empty Corner cases section', cornerCases, '$1\n'],
    ['duplicate requirement IDs', requirementRow, '$&\n$1Show a secondary hint after a retry.'],
    ['duplicate acceptance criterion IDs', criterionRow, '$&\n$1On retry, a secondary hint is visible.'],
    ['a dangling requirement reference', criterionRow, '$&\n- AC-99 [R-99]: Show a hint.'],
    ['a requirement with no mapped acceptance criterion', requirementRow, '$&\n- R-99: Show a hint.'],
    ['a required heading only in a fenced example', cornerCases, '~~~markdown\n$&~~~\n\n'],
  ]) {
    await t.test(`fails on ${label}`, () => {
      const invalid = requirements.replace(before, after);
      assert.notEqual(invalid, requirements, `mutation did not match: ${before}`);
      write(dir, requirementsFile, invalid);
      verify(requirementsFile, 1, /^FAILED\b/m);
    });
  }

  await t.test('blocks when the requirements file is missing', () => {
    verify('missing.md', 2, /^BLOCKED\b/m);
  });
});

test('QG-DESIGN-STRUCTURE documented Bash command', async (t) => {
  const dir = tempDir(t);
  const gate = fs.readFileSync(path.join(ROOT, 'quality-gates/QG-DESIGN-STRUCTURE.md'), 'utf8');
  const fences = [...gate.matchAll(/^```bash[ \t]*\r?\n([\s\S]*?)^```[ \t]*\r?$/gm)];
  assert.equal(fences.length, 1, 'expected exactly one Bash code fence');
  const [[, bashExample]] = fences;
  const requirements = fs.readFileSync(path.join(ROOT, 'skills/analysis/observable-requirements/examples/requirements.md'), 'utf8');
  const design = fs.readFileSync(path.join(ROOT, 'skills/architecture/design-to-implementation/examples/design.md'), 'utf8');
  const requirementsFile = 'task requirements.md';
  const designFile = '-design=snapshot.md';
  const inputs = [requirementsFile, designFile];
  const passed = /^PASSED: sections=7 requirements=2 criteria=3 design-elements=1 coverage-records=3 breakdown-items=1$/m;

  function verify(args, status, verdict, prelude = '') {
    const result = spawnSync('bash', ['--noprofile', '--norc', '-c', prelude + bashExample, '--', ...args], {
      cwd: dir,
      env: { PATH: process.env.PATH, LC_ALL: 'C' },
      encoding: 'utf8',
      timeout: 5000,
    });
    assert.ifError(result.error);
    const output = result.stdout + result.stderr;
    assert.equal(result.status, status, output);
    assert.match(output, verdict);
  }

  function verifyFiles(status, verdict, designText = design, requirementsText = requirements) {
    write(dir, requirementsFile, requirementsText);
    write(dir, designFile, designText);
    verify(inputs, status, verdict);
  }

  function mutate(text, before, after) {
    const next = text.replace(before, after);
    assert.notEqual(next, text, `mutation did not match: ${before}`);
    return next;
  }

  await t.test('passes the shipped examples without a product brief or test plan', () => {
    verifyFiles(0, passed);
  });

  await t.test('accepts UTF-8 titles and record bodies with CRLF line endings', () => {
    const translatedRequirements = mutate(requirements, /^(- AC-01 \[R-01\]: ).+$/m, '$1Открывается первое упражнение.');
    const translatedTitle = mutate(design, /^### D-01: .+$/m, '### D-01: 初回の開始と再開');
    const translatedDesign = mutate(translatedTitle, /^(Done: ).+$/m, '$1Урок открывается или продолжается.');
    const crlf = (text) => text.replace(/\r?\n/g, '\r\n');
    verifyFiles(0, passed, crlf(translatedDesign), crlf(translatedRequirements));
  });

  const firstCoverage = /^- R-01 \[AC-01\] -> D-01: .+$/m;
  const withSecondElement = mutate(design, '## Requirement coverage',
    '### D-02: Retain the lesson view\n\nReuse the current view type.\n\n## Requirement coverage');
  const withSecondCoverage = mutate(withSecondElement, firstCoverage, '$&\n- R-01 [AC-01] -> D-02: Use the existing view.');
  const extraTasks = [
    '### T-02 [D-02]: Check the consumer', '', 'Target: Lesson screen.', 'Depends on: T-01', 'Done: The current view is shown.', '',
    '### T-03 [D-01, D-02]: Check integration', '', 'Target: Lesson entry point.', 'Depends on: T-01, T-02', 'Done: The view matches saved progress.', '',
  ].join('\n');
  await t.test('allows a pair to link to multiple elements and tasks to link to multiple earlier items', () => {
    const expanded = mutate(withSecondCoverage, '## Risks and constraints for testing', `${extraTasks}\n## Risks and constraints for testing`);
    verifyFiles(0, /^PASSED: sections=7 requirements=2 criteria=3 design-elements=2 coverage-records=4 breakdown-items=3$/m, expanded);
  });

  for (const [label, invalid, diagnostic] of [
    ['a missing approved pair', mutate(design, firstCoverage, ''), /uncovered approved pair R-01 \[AC-01\]/],
    ['a known criterion paired with the wrong known requirement', mutate(design, 'R-02 [AC-02]', 'R-01 [AC-02]'), /mismatched approved pair R-01 \[AC-02\]/],
    ['an unknown coverage element', mutate(design, '-> D-01:', '-> D-99:'), /unknown design element D-99/],
    ['a duplicate coverage tuple', mutate(design, firstCoverage, '$&\n$&'), /duplicate coverage tuple/],
    ['an uncovered design element', withSecondElement, /uncovered design element D-02/],
    ['a covered design element missing from breakdown', withSecondCoverage, /design element missing from breakdown: D-02/],
    ['an empty design element body', mutate(design, /^(### D-01: .+\n)[\s\S]+?(?=^## Requirement coverage)/m, '$1\n'), /empty body for D-01/],
    ['an unknown breakdown design reference', mutate(design, 'T-01 [D-01]', 'T-01 [D-99]'), /unknown design reference D-99/],
    ['a malformed breakdown design list', mutate(design, 'T-01 [D-01]', 'T-01 [D-01,D-02]'), /unexpected or malformed heading/],
    ['a task depending on itself', mutate(design, 'Depends on: none', 'Depends on: T-01'), /dependency must name an earlier task: T-01/],
    ['a task depending on a later task', mutate(design, '## Risks and constraints for testing', `${extraTasks}\n## Risks and constraints for testing`)
      .replace('Depends on: none', 'Depends on: T-02'), /dependency must name an earlier task: T-02/],
    ['an empty Done field', mutate(design, /^Done: .+$/m, 'Done: '), /expected non-empty Done: for T-01/],
    ['a required heading only in a fenced example', mutate(design, /^## Open points[\s\S]*$/m, '~~~markdown\n$&\n~~~\n'), /unsupported Markdown/],
    ['a coverage record only in a comment', mutate(design, firstCoverage, '<!--\n$&\n-->'), /unsupported Markdown/],
  ]) {
    await t.test(`fails on ${label}`, () => {
      verifyFiles(1, diagnostic, invalid);
    });
  }

  await t.test('does not take requirements or criteria from prose outside their authoritative sections', () => {
    const prose = mutate(requirements, '## Corner cases',
      '## Corner cases\n\n- R-99: An illustrative requirement only.\n- AC-99 [R-99]: An illustrative criterion only.');
    verifyFiles(1, /unknown or mismatched approved pair R-99 \[AC-99\]/,
      mutate(design, 'R-01 [AC-01]', 'R-99 [AC-99]'), prose);
  });

  await t.test('fails on malformed or fenced authoritative acceptance records', () => {
    const firstCriterion = /^- AC-01 \[R-01\]: .+$/m;
    verifyFiles(1, /requirements line \d+: invalid acceptance criterion record/,
      design, mutate(requirements, firstCriterion, '- AC-01: No requirement reference.'));
    verifyFiles(1, /requirements line \d+: unsupported Markdown/,
      design, mutate(requirements, firstCriterion, '~~~markdown\n$&\n~~~'));
  });

  await t.test('blocks when arguments are missing or an input is missing, a directory or a symlink', () => {
    verifyFiles(0, passed);
    fs.symlinkSync(designFile, path.join(dir, 'linked-design.md'));
    fs.mkdirSync(path.join(dir, 'real'));
    write(dir, 'real/design.md', design);
    fs.symlinkSync('real', path.join(dir, 'linked-directory'), 'dir');
    for (const args of [[], [requirementsFile], [...inputs, 'test-plan.md'], ['missing.md', designFile],
      [requirementsFile, 'missing.md'], [requirementsFile, '.'], [requirementsFile, 'linked-design.md'],
      [requirementsFile, 'linked-directory/design.md']]) {
      verify(args, 2, /^BLOCKED:/m);
    }
  });

  await t.test('blocks when permissions make an input unreadable', (subtest) => {
    write(dir, requirementsFile, requirements);
    write(dir, designFile, design);
    const absolute = path.join(dir, designFile);
    fs.chmodSync(absolute, 0o000);
    try {
      try {
        fs.accessSync(absolute, fs.constants.R_OK);
        subtest.skip('effective user can read a mode-000 file');
        return;
      } catch (error) {
        assert.equal(error.code, 'EACCES');
      }
      verify(inputs, 2, /^BLOCKED:/m);
    } finally {
      fs.chmodSync(absolute, 0o600);
    }
  });

  await t.test('blocks on non-UTF-8 or binary inputs and when AWK is unavailable', () => {
    verifyFiles(2, /BLOCKED: design line \d+: invalid UTF-8/, Buffer.from([0xff]));
    verifyFiles(2, /BLOCKED: binary input/, design, Buffer.from([0]));
    verifyFiles(0, passed);
    verify(inputs, 2, /BLOCKED: unable to read or check requirements and design/, 'PATH=/nonexistent\n');
  });
});

test('QG-TEST-PLAN-STRUCTURE documented Bash command', async (t) => {
  const dir = tempDir(t);
  const gate = fs.readFileSync(path.join(ROOT, 'quality-gates/QG-TEST-PLAN-STRUCTURE.md'), 'utf8');
  const fences = [...gate.matchAll(/^```bash[ \t]*\r?\n([\s\S]*?)^```[ \t]*\r?$/gm)];
  assert.equal(fences.length, 1, 'expected exactly one Bash code fence');
  const [[, bashExample]] = fences;
  const [requirementsFile, planFile, briefFile] = ['task requirements.md', '-plan=snapshot.md', 'brief=approved.md'];
  const inputs = [requirementsFile, planFile];
  const requirements = `## Task summary
Save a learner preference.
## Scope
### In scope
Saving a preference.
### Out of scope
Syncing preferences between devices.
## Requirements
- R-01: The preference is saved.
## Acceptance criteria
- AC-01 [R-01]: The chosen preference remains selected on reload.
- AC-02 [R-01]: An unsupported preference cannot be selected.
## Corner cases
A retired preference may already have been saved.
## Assumptions
The test uses a newly created account.
## Open questions
None for this example.
`;
  const plan = `# Preference verification
## Scope & goals
Verify preference persistence without checking device synchronisation.
## Test levels
Check persistence in integration and defaults in a component.
## Test scenarios
### S-01: Save a preference
Kind: positive
Level: integration
Mode: automated
Precondition: The learner account is new.
Stimulus: Choose large text and reload the page.
Expected result: Large text is still selected.

### S-02: Reject a retired preference
Kind: negative
Level: component
Mode: automated
Precondition: The available preferences exclude small text.
Stimulus: Open the preference picker.
Expected result: Small text does not appear.

### S-03: Recover from a stale preference
Kind: boundary
Level: exploratory
Mode: manual
Precondition: A retired preference is stored in the account.
Stimulus: Open the preferences screen.
Expected result: The default is selected.

## Acceptance mapping
- AC-01 -> S-01
- AC-02 -> S-02
- RISK-01 -> S-02, S-03
## Environment & data
Use a disposable local account for each scenario.
## Risks & assumptions
- RISK-01: A retired preference can outlive a deployment.
- Local storage matches the supported schema.
## Entry / exit criteria
### Entry
The candidate is available locally.
### Exit
All listed scenarios have been executed with results recorded.
`;
  const brief = `## Problem and goal
Learners need text they can read comfortably.
## Users and evidence
Pilot participants requested larger text.
## Alternatives
Browser zoom could serve part of the need.
## MVP scope
### In scope
Preference persistence in the learner view.
### Out of scope
Cross-device synchronisation.
## Priorities
Make the default readable before adding more sizes.
## Success criteria
| ID | Phase | Population | Measure | Baseline | Threshold | Window | Evidence source |
| --- | --- | --- | --- | --- | --- | --- | --- |
| B-01 | pre-release | Pilot learners | Find large text | First pilot | Four of five | One session | Session notes |
| B-02 | post-release | All learners | Return visits | Prior month | No decrease | First month | Usage reports |
| B-03 | pre-release | Pilot learners | Find the default | First pilot | Four of five | One session | Session notes |
## Risks and assumptions
Pilot learners represent this use case.
## Decisions
Use an in-person pilot before release.
`;
  const withBusiness = plan.replace('## Environment & data', '- B-01 -> S-01\n- B-03 -> S-03\n## Environment & data');
  const passed = /^PASSED: sections=7 criteria=2 pre-release=0 post-release=0 scenarios=3 risks=1 mappings=3$/m;
  const passedWithBusiness = /^PASSED: sections=7 criteria=2 pre-release=2 post-release=1 scenarios=3 risks=1 mappings=5$/m;

  function verify(args, status, verdict, prelude = '') {
    const result = spawnSync('bash', ['--noprofile', '--norc', '-c', prelude + bashExample, '--', ...args], {
      cwd: dir,
      env: { PATH: process.env.PATH, LC_ALL: 'C' },
      encoding: 'utf8',
      timeout: 5000,
    });
    assert.ifError(result.error);
    const output = result.stdout + result.stderr;
    assert.equal(result.status, status, output);
    assert.match(output, verdict);
  }

  function verifyFiles(status, verdict, planText = plan, requirementsText = requirements, briefText) {
    write(dir, requirementsFile, requirementsText);
    write(dir, planFile, planText);
    if (briefText !== undefined) write(dir, briefFile, briefText);
    verify(briefText === undefined ? inputs : [...inputs, briefFile], status, verdict);
  }

  await t.test('passes the shipped plan against the shipped requirements without design or business inputs', () => {
    const shippedRequirements = 'skills/analysis/observable-requirements/examples/requirements.md';
    const shippedPlan = 'skills/qa-planning/test-plan-traceability/examples/test-plan.md';
    verify([shippedRequirements, shippedPlan].map((file) => path.join(ROOT, file)), 0,
      /^PASSED: sections=7 criteria=3 pre-release=0 post-release=0 scenarios=4 risks=1 mappings=4$/m);
  });

  await t.test('passes without a product brief and allows a scenario mapped only to a risk', () => {
    verifyFiles(0, passed);
  });

  await t.test('accepts UTF-8 prose, CRLF and omission of the H1', () => {
    const crlf = (text) => text.replaceAll('\n', '\r\n');
    const translated = plan.replace(/^# .*\n/, '')
      .replace('Save a preference', 'Préférence enregistrée')
      .replace(/^Expected result: .*$/m, 'Expected result: 選択した文字サイズが保持される。');
    verifyFiles(0, passed, crlf(translated), crlf(requirements));
    const translatedBrief = brief.replace('Find large text', 'Найти крупный текст');
    verifyFiles(0, passedWithBusiness, crlf(withBusiness), crlf(requirements), crlf(translatedBrief));
  });

  await t.test('requires only the pre-release business criteria when a brief is supplied', () => {
    verifyFiles(0, passedWithBusiness, withBusiness, requirements, brief);
    verifyFiles(0, /^PASSED: sections=7 criteria=2 pre-release=0 post-release=3 scenarios=3 risks=1 mappings=3$/m,
      plan, requirements, brief.replaceAll('pre-release', 'post-release'));
    verifyFiles(1, /unmapped pre-release business criterion B-03/,
      withBusiness.replace('- B-03 -> S-03\n', ''), requirements, brief);
    const outOfTable = brief.replace('## Decisions', '## Decisions\n\n- B-99: An illustrative criterion.');
    for (const id of ['B-02', 'B-99']) {
      verifyFiles(1, new RegExp(`business criterion is not approved pre-release: ${id}`),
        withBusiness.replace('## Environment & data', `- ${id} -> S-01\n## Environment & data`), requirements, outOfTable);
    }
    verifyFiles(1, /business criterion is not approved pre-release: B-01/, withBusiness);
  });

  const firstScenario = /^### S-01:[\s\S]*?(?=^### S-02:)/m;
  const firstMapping = '- AC-01 -> S-01';
  for (const [label, before, replacement, diagnostic] of [
    ['a missing technical mapping', `${firstMapping}\n`, '', /unmapped acceptance criterion AC-01/],
    ['an orphan scenario', 'S-02, S-03', 'S-02', /unmapped scenario S-03/],
    ['a dangling scenario reference', 'S-02, S-03', 'S-02, S-99', /unknown scenario S-99/],
    ['a dangling risk reference', '- RISK-01 ->', '- RISK-99 ->', /unknown risk RISK-99/],
    ['a duplicate scenario ID', '### S-02:', '### S-01:', /duplicate scenario ID S-01/],
    ['a duplicate risk ID', '- Local storage', '- RISK-01: Local storage', /duplicate risk ID RISK-01/],
    ['a duplicate mapping key', firstMapping, '$&\n$&', /duplicate mapping key AC-01/],
    ['a repeated scenario in one mapping', firstMapping, '$&, S-01', /duplicate scenario S-01/],
    ['an unsupported test kind', 'Kind: positive', 'Kind: exploratory', /invalid or missing Kind/],
    ['a missing level', 'Level: integration\n', '', /invalid or missing Level/],
    ['an unsupported execution mode', 'Mode: automated', 'Mode: optional', /invalid or missing Mode/],
    ['a missing precondition', /^Precondition: .*\n/m, '', /invalid or missing Precondition/],
    ['a stimulus with only a list marker', /^Stimulus: .*$/m, 'Stimulus: - [ ]', /invalid or missing Stimulus/],
    ['an absent expected result', /^Expected result: .*\n/m, '', /missing Expected result/],
    ['an extra scenario field', /^Expected result: .*$/m, '$&\nOwner: QA', /unexpected text after Expected result/],
    ['a missing section', '## Environment & data\nUse a disposable local account for each scenario.\n', '', /unexpected heading/],
    ['a section with only decorative content', 'Use a disposable local account for each scenario.', '— …', /empty text/],
    ['an absent Entry heading', '### Entry\n', '', /expected a heading/],
    ['an empty Exit subsection', 'All listed scenarios have been executed with results recorded.', '', /empty ### Exit/],
    ['a link definition under a list marker', 'All listed scenarios have been executed with results recorded.', '- [ref]: https://example.org', /unsupported Markdown after a list marker/],
    ['a link definition with an escaped bracket under a list marker', 'All listed scenarios have been executed with results recorded.', '- [a\\]b]: https://example.org', /unsupported Markdown after a list marker/],
    ['indented code under a list marker', 'All listed scenarios have been executed with results recorded.', '-     Looks like exit criteria.', /unsupported Markdown after a list marker/],
    ['an unexpected heading under nested list markers', 'All listed scenarios have been executed with results recorded.', '1. - ### Unexpected', /unsupported Markdown after a list marker/],
    ['an expected result with only a link definition', /^Expected result: .*$/m, 'Expected result: - [ref]: https://example.org', /invalid or missing Expected result/],
    ['a scenario only in a fenced example', firstScenario, '~~~markdown\n$&~~~\n', /unsupported Markdown/],
    ['a mapping only in a comment', firstMapping, '<!--\n$&\n-->', /unsupported Markdown/],
  ]) {
    await t.test(`fails on ${label}`, () => {
      const invalid = plan.replace(before, replacement);
      assert.notEqual(invalid, plan, `mutation did not match: ${before}`);
      verifyFiles(1, diagnostic, invalid);
    });
  }

  await t.test('does not recognise criteria or risk declarations outside their authoritative sections', () => {
    verifyFiles(1, /unknown acceptance criterion AC-99/, plan.replace('AC-01 ->', 'AC-99 ->'),
      requirements.replace('## Corner cases', '## Corner cases\n- AC-99 [R-01]: An illustrative criterion.'));
    verifyFiles(1, /unknown risk RISK-01/, plan.replace(/^- RISK-01: .*\n/m, '')
      .replace('## Environment & data', '## Environment & data\n- RISK-01: An illustrative risk.'));
  });

  await t.test('blocks invalid sources and the unavailable verifier rather than failing the plan', () => {
    verifyFiles(2, /invalid acceptance criterion record/, plan, requirements.replace('[R-01]:', ':'));
    verifyFiles(2, /unsupported Markdown/, plan, requirements.replace(/^(- AC-01 .*\n)/m, '<!--\n$1-->\n'));
    verifyFiles(2, /duplicate acceptance criterion AC-01/, plan, requirements.replace('AC-02 [', 'AC-01 ['));
    verifyFiles(2, /invalid or duplicate business ID/, withBusiness, requirements, brief.replace('| B-02 |', '| B-01 |'));
    verifyFiles(2, /missing Success criteria table/, withBusiness, requirements, '');
    verifyFiles(2, /plan line 1: invalid UTF-8/, Buffer.from([0xff]));
    verifyFiles(2, /binary input/, plan, Buffer.from([0]));
    verifyFiles(1, /incomplete plan sections/, '');
    verifyFiles(0, passed);
    verify(inputs, 2, /BLOCKED: unable to read or check inputs/, 'PATH=/nonexistent\n');
  });

  await t.test('blocks missing arguments and missing, non-regular or symlinked paths', () => {
    verifyFiles(0, passed);
    fs.symlinkSync(planFile, path.join(dir, 'linked-plan.md'));
    for (const args of [[], [requirementsFile], ['missing.md', planFile], [requirementsFile, 'missing.md'],
      [requirementsFile, '.'], [requirementsFile, 'linked-plan.md'], [...inputs, 'missing.md'], [...inputs, '']]) {
      verify(args, 2, /^BLOCKED:/m);
    }
  });
});

test('QG-TEST-REPORT-STRUCTURE documented Bash command', async (t) => {
  const dir = tempDir(t);
  const gate = fs.readFileSync(path.join(ROOT, 'quality-gates/QG-TEST-REPORT-STRUCTURE.md'), 'utf8');
  const fences = [...gate.matchAll(/^```bash[ \t]*\r?\n([\s\S]*?)^```[ \t]*\r?$/gm)];
  assert.equal(fences.length, 1, 'expected exactly one Bash code fence');
  const [[, bashExample]] = fences;
  const planPath = path.join(ROOT, 'skills/qa-planning/test-plan-traceability/examples/test-plan.md');
  const reportPath = path.join(ROOT, 'skills/qa-execution/qa-test-data-and-evidence/examples/lesson-reentry-report.md');
  const plan = fs.readFileSync(planPath, 'utf8');
  const report = fs.readFileSync(reportPath, 'utf8');
  const inputs = ['-plan=approved.md', 'QA report.md'];
  const passed = /^PASSED: report structure only; total=4 passed=3 failed=1 blocked=0 not-executed=0\n$/;
  const row = (id) => new RegExp(`^\\| ${id} \\|[^\\n]*\\n`, 'm');
  const evidence = /^- E-01: .*\n/m;
  const finding = /^- F-01: .*\n/m;
  const tableColumns = ['Scenario', 'Status', 'Fixture', 'Expected', 'Actual', 'Evidence', 'Finding'];

  function withCell(text, id, column, value) {
    assert.match(text, row(id));
    const index = tableColumns.indexOf(column);
    assert.notEqual(index, -1);
    return text.replace(row(id), (line) => {
      const cells = line.split('|');
      cells[index + 1] = ` ${value} `;
      return cells.join('|');
    });
  }

  function verify(args, status, verdict, prelude = '') {
    const result = spawnSync('bash', ['--noprofile', '--norc', '-c', prelude + bashExample, '--', ...args], {
      cwd: dir,
      env: { PATH: process.env.PATH, LC_ALL: 'C' },
      encoding: 'utf8',
      timeout: 5000,
    });
    assert.ifError(result.error);
    const output = result.stdout + result.stderr;
    assert.equal(result.status, status, output);
    assert.match(output, verdict);
  }

  function verifyFiles(status, verdict, reportText = report, planText = plan) {
    write(dir, inputs[0], planText);
    write(dir, inputs[1], reportText);
    verify(inputs, status, verdict);
  }

  await t.test('checks only structure even though the illustrative report records a failure and NOT MET', () => {
    assert.match(report, /No application was run or screenshot taken/);
    assert.match(report, /^\| S-02 \| FAIL \|.*\| E-02 \| F-01 \|$/m);
    assert.match(report, /^\*\*NOT MET\./m);
    verify([planPath, reportPath], 0, passed);
    // Pinning the candidate, checking approval and assessing the verdict are external.
    verifyFiles(0, passed, report.replace(/^Plan: .*$/m, 'Plan: v1').replace('NOT MET.', 'EXIT CRITERIA MET.'));
  });

  await t.test('the synthetic fixtures, readouts and diagram match the planned execution boundaries', () => {
    const diagram = fs.readFileSync(path.join(path.dirname(reportPath), 'lesson-reentry-quality-data.svg'), 'utf8');
    assert.match(diagram, /not a screenshot or real run/);
    const fixtures = [...plan.matchAll(/^### (S-\d+): [^#]*?^Precondition: .*?(U\d+).*?(L\d+)/gm)];
    assert.equal(fixtures.length, 4);
    for (const [, id, learner, lesson] of fixtures) {
      const digits = id.slice(2);
      const result = report.match(row(id))[0];
      assert.match(result, new RegExp(`FX-${digits}: ${learner}, ${lesson}.*\\| E-${digits} `));
      const mapping = plan.match(new RegExp(`^- ((?:AC|RISK)-\\d+) -> ${id}$`, 'm'))[1];
      const status = result.split('|')[2].trim();
      assert.match(report, new RegExp(`^- ${mapping}: .*${id} ${status}`, 'm'));
      assert.match(report, new RegExp(`^- E-${digits}: FX-${digits}\\. Before: .* After: .+`, 'm'));
    }
    assert.match(report, /^- E-02: .*P2, exercise 1, no answers.*After: .*P2 and P9, both exercise 1, no answers/m);
    assert.match(report, /^- E-03: .*P3, exercise 2, answer 1 = “apple”.*After: .*P3, exercise 2, answer 1 = “apple” only/m);
    assert.match(report, /^- E-04: .*save count 0.*After: .*LookupError, no view, save count 0/m);
    assert.match(report, /returned view, not a rendered screen/);
    assert.match(diagram, /After: P2 \+ P9 \(2 active rows\)/);
    assert.match(diagram, /After: P3 \(1 active row\)/);
  });

  await t.test('accepts inline observations and external references without requiring local records', () => {
    for (const value of ['After commit: P1 at exercise 1', '[Case 1 readout](https://example.org/run/1)',
      '[**E\\-99**](https://example.org/run/1)']) {
      verifyFiles(0, passed, withCell(report.replace(evidence, ''), 'S-01', 'Evidence', value));
    }
  });

  await t.test('counts each outcome and permits explicit absence of evidence only for non-execution', () => {
    let mixed = report;
    for (const [id, status, fixture, actual] of [
      ['S-03', 'BLOCKED', 'The database fixture was unavailable', 'No observation because the database was unavailable'],
      ['S-04', 'NOT EXECUTED', 'The repository double was unavailable', 'Not attempted because the harness was withdrawn'],
    ]) {
      for (const [column, value] of [['Status', status], ['Fixture', fixture], ['Actual', actual], ['Evidence', 'none']]) {
        mixed = withCell(mixed, id, column, value);
      }
    }
    verifyFiles(0, /^PASSED: report structure only; total=4 passed=1 failed=1 blocked=1 not-executed=1\n$/, mixed);
  });

  await t.test('accepts UTF-8 CRLF input, no H1, and ignores fenced examples and logs', () => {
    const crlf = (text) => text.replaceAll('\n', '\r\n');
    const withLog = report.replace(/^# .*\n/, '')
      .replace('## Entry criteria', '## Entry criteria\n\n````text\n## Fake heading\n```\n| S-99 | PASS |\n````')
      .replace(/^Environment: .*$/m, 'Environment: 環境 de test isolé.');
    verifyFiles(0, passed, crlf(withLog), crlf(plan));
    verifyFiles(0, passed, withCell(report, 'S-01', 'Actual', 'Observed `x<y`'));
  });

  await t.test('rejects nested blocks, hidden links and encoded placeholders as narrative or observations', () => {
    for (const value of ['1. - [a\\]b]: https://example.org', '-     Looks like exit criteria.', '-\tIndented',
      '1) * > Quote', '- ### Unexpected', '- ~~~md', '- [ ] - [x]', '[TODO](https://example.org)',
      '[**T**BD](https://example.org/run/1)', '<br />', '<!-- hidden -->', '<span class="note">x</span>',
      '[](/logs)', '[readout]()', '&nbsp;', '&#160;', '&#x200B;', '&ZeroWidthSpace;', '&#84;BD', '\u2003\u2060']) {
      verifyFiles(1, /unsupported Markdown/, report.replace(/## Exit criteria[\s\S]*/, `## Exit criteria\n\n${value}\n`));
      const diagnostic = value.startsWith('<') ? /unsupported Markdown/ : /invalid Evidence/;
      verifyFiles(1, diagnostic, withCell(report, 'S-01', 'Evidence', value));
    }
  });

  for (const [label, invalid, diagnostic] of [
    ['a missing scenario', report.replace(row('S-01'), ''), /missing scenario S-01/],
    ['a duplicate scenario', report.replace(row('S-01'), '$&$&'), /duplicate scenario S-01/],
    ['an unknown scenario', withCell(report, 'S-01', 'Scenario', 'S-99'), /unknown scenario S-99/],
    ['an invalid status', withCell(report, 'S-01', 'Status', 'SKIP'), /invalid status for S-01/],
    ['a row outside the table', report + report.match(row('S-01'))[0], /unsupported Markdown/],
    ['a malformed table', report.replace('| Expected | Actual |', '| Actual | Expected |'), /expected column Expected/],
    ['an embedded pipe', withCell(report, 'S-01', 'Expected', 'one \\| two'), /contiguous seven-column/],
    ['no fixture', withCell(report, 'S-01', 'Fixture', ''), /missing or placeholder Fixture for S-01/],
    ['no expected result', withCell(report, 'S-01', 'Expected', '- [ref]: https://example.org'), /missing or placeholder Expected/],
    ['no actual result', withCell(report, 'S-01', 'Actual', '- [ ]'), /missing or placeholder Actual for S-01/],
    ['no evidence', withCell(report, 'S-01', 'Evidence', ''), /missing or invalid Evidence for S-01/],
    ['none as evidence for PASS', withCell(report, 'S-01', 'Evidence', 'none'), /missing or invalid Evidence for S-01/],
    ['none as evidence for FAIL', withCell(report, 'S-02', 'Evidence', 'none'), /missing or invalid Evidence for S-02/],
    ['none hidden in a link', withCell(report, 'S-01', 'Evidence', '[none](https://example.org)'), /invalid Evidence/],
    ['a short evidence ID', withCell(report, 'S-01', 'Evidence', 'E-1'), /invalid evidence ID/],
    ['a formatted evidence ID', withCell(report, 'S-01', 'Evidence', '`E-99`'), /invalid evidence ID/],
    ['an escaped evidence ID', withCell(report, 'S-01', 'Evidence', '**E\\-99**'), /invalid evidence ID/],
    ['an invisible mark in an evidence ID', withCell(report, 'S-01', 'Evidence', 'E-\u200b99'), /invalid evidence ID/],
    ['a dangling evidence ID', withCell(report, 'S-01', 'Evidence', 'E-99'), /unknown evidence E-99 for S-01/],
    ['a duplicate evidence record', report.replace(evidence, '$&$&'), /duplicate evidence E-01/],
    ['evidence declared only in a fence', report.replace(evidence, '~~~md\n$&~~~\n'), /unknown evidence E-01/],
    ['evidence in Findings', report.replace(evidence, '').replace('## Findings', '## Findings\n- E-01: Sample'), /invalid evidence/],
    ['an empty evidence record', report.replace(evidence, '- E-01: - [x] &#160;\n'), /invalid evidence/],
    ['no finding for FAIL', withCell(report, 'S-02', 'Finding', 'none'), /missing or invalid Finding for S-02/],
    ['an unresolved optional finding', withCell(report, 'S-01', 'Finding', 'F-02'), /unknown finding F-02 for S-01/],
    ['a finding with no body', report.replace(finding, '- F-01: none\n'), /invalid evidence or finding/],
    ['a nested link definition as a finding', report.replace(finding, '- F-01: - [a\\]b]: /ref\n'), /invalid evidence or finding/],
    ['a dangling finding', withCell(report, 'S-02', 'Finding', 'F-99'), /unknown finding F-99 for S-02/],
    ['a duplicate finding', report.replace(finding, '$&$&'), /duplicate finding F-01/],
    ['a finding declared only inside a fence', report.replace(finding, 'Illustrative log only.\n~~~md\n$&~~~\n'), /unknown finding F-01/],
    ['metadata in the wrong order', report.replace(/^Candidate: /m, 'Plan: '), /invalid or missing Candidate:/],
    ['placeholder environment metadata', report.replace(/^Environment: .*$/m, 'Environment: TBD'), /invalid or missing Environment:/],
    ['narrative interleaved with metadata', report.replace(/^Plan: /m, 'Notes about this plan.\nPlan: '), /invalid or missing Plan:/],
    ['an empty narrative section', report.replace(/^## Acceptance closure\n[\s\S]*?(?=^## Findings)/m,
      '## Acceptance closure\n\n~~~md\nThis log does not count as closure.\n~~~\n\n'), /empty ## Acceptance closure/],
    ['a fence nested under a list', report + '\n- Example log:\n  ~~~\n  log\n  ~~~\n', /unsupported Markdown/],
    ['an indented closing fence', report + '\n~~~\nlog\n  ~~~\n', /unclosed code fence/],
    ['an interstitial table fence', report.replace(row('S-01'), '$&~~~\nA log splits the table.\n~~~\n'), /contiguous seven-column/],
  ]) {
    await t.test(`fails on ${label}`, () => {
      assert.notEqual(invalid, report, 'mutation did not match');
      verifyFiles(1, diagnostic, invalid);
    });
  }

  await t.test('reads IDs only from unfenced headings inside the official scenario section', () => {
    const unknownScenario = withCell(report, 'S-01', 'Scenario', 'S-99');
    const elsewhere = plan.replace('## Acceptance mapping', '## Acceptance mapping\n\n### S-99: Example outside scenarios');
    const fencedScenario = plan.replace('## Acceptance mapping', '~~~md\n### S-99: Example in a fence\n~~~\n\n## Acceptance mapping');
    for (const invalid of [elsewhere, fencedScenario]) {
      verifyFiles(1, /unknown scenario S-99/, unknownScenario, invalid);
    }
  });

  await t.test('blocks bad source records, invalid input bytes and missing arguments, inputs or AWK', () => {
    verifyFiles(2, /duplicate scenario ID S-01/, report, plan.replace('### S-02:', '### S-01:'));
    verifyFiles(2, /invalid scenario heading/, report, plan.replace('### S-02:', '### S-2:'));
    verifyFiles(2, /duplicate Test scenarios/, report, plan.replace('## Test scenarios', '$&\n$&'));
    verifyFiles(2, /missing Test scenarios records/, report, '');
    verifyFiles(1, /incomplete report sections/, '');
    verifyFiles(2, /missing Test scenarios records/, report, plan.replace('## Test scenarios', '## Examples'));
    verifyFiles(2, /report line 1: invalid UTF-8/, Buffer.from([0xff]));
    verifyFiles(2, /binary input/, report, Buffer.from([0]));
    verifyFiles(0, passed);
    fs.symlinkSync(inputs[1], path.join(dir, 'linked-report.md'));
    for (const args of [[], [inputs[0]], ['missing.md', inputs[1]], [inputs[0], 'missing.md'],
      [inputs[0], '.'], [inputs[0], 'linked-report.md'], [...inputs, 'extra.md']]) {
      verify(args, 2, /^BLOCKED:/m);
    }
    verify(inputs, 2, /BLOCKED: unable to read or check inputs/, 'PATH=/nonexistent\n');
  });
});
