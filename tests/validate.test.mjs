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
  for (const script of ['validate.mjs', 'check-links.mjs', 'openspec-validation.mjs']) {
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

test('workflow agents use a dash list for a singleton', (t) => {
  const dir = fixture(t);
  const workflow = (agents) => `---\nid: fixture\ntitle: Fixture\n${agents}\ngates: []\nhuman-checkpoints: []\nintegrations: []\n---\n`;
  write(dir, 'workflows/fixture.md', workflow('agents:\n  - fixture'));
  validate(dir);
  write(dir, 'workflows/fixture.md', workflow('agents: fixture'));
  validate(dir, /'agents' must be a non-empty list/);
});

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
