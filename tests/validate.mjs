// AgentCraft repository validator (dependency-free, Node ESM).
//
// Validates the repository's own assets against the rules in docs/tests.md and
// the model READMEs (agents/README.md, quality-gates/README.md,
// workflows/README.md, platforms/pi/README.md). Missing entities
// (directories/files that do not exist yet) are reported as N/A, never as a
// failure, so the run stays green while entities are added in later steps.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { scanMarkdownLinks } from './check-links.mjs';
import { checkOpenSpecAssets } from './openspec-validation.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const KEBAB_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const QUALITY_GATE_ID_RE = /^QG-[A-Z0-9]+(?:-[A-Z0-9]+)*$/;
const ACCESS_VALUES = ['read-only', 'write-docs', 'write-code'];

// Required `##` sections of a core agent contract, in this exact order, per
// agents/README.md.
const AGENT_SECTIONS = [
  'Identity',
  'Responsibility',
  'Allowed Actions',
  'Forbidden Actions',
  'Inputs',
  'Outputs',
  'Assigned Skills',
  'Quality Gates',
  'Handoff Conditions',
  'Failure Handling',
];

const GATE_SECTIONS = [
  'Purpose',
  'Applies to',
  'Conditions',
  'Pass criteria',
  'Verification method',
  'Required evidence',
  'On failure',
];
const GATE_NOT_APPLICABLE_SECTION = 'When NOT_APPLICABLE';
const GATE_CATEGORIES = ['agent-specific', 'shared'];
const GATE_VERIFICATION_VALUES = ['automated', 'executable'];
const GATE_TOOL_VERIFIER_RE = /^tool:[A-Za-z0-9][A-Za-z0-9._-]*$/;

const PI_ADAPTER_REQUIRED_FIELDS = [
  'name', 'description', 'tools', 'acceptanceRole', 'thinking', 'systemPromptMode',
  'inheritProjectContext', 'inheritSkills',
];

// Generic words are only suspicious as YAML keys, not as prose. The other
// tokens are platform-specific identifiers even when named in a Markdown body.
const PLATFORM_FIELDS = new Set(['tools', 'thinking', 'advertise', 'model']);
const PLATFORM_TOKENS = [
  'acceptanceRole',
  'systemPromptMode',
  'inheritSkills',
  'inheritProjectContext',
  'intercomBridge',
  'contact_supervisor',
  'pi-subagents',
  'durationMs',
  'totalTokens',
  'totalCost',
  'costUsd',
  'tokens.total',
  'tokens.input',
  'tokens.output',
  'cacheRead',
  'cacheWrite',
  'toolCount',
  'turnCount',
  'asyncDir',
  'requestedModel',
];
const PLATFORM_IDENTIFIERS = new RegExp(
  `(?<!\\w)(?:${PLATFORM_TOKENS.map(escapeRegex).join('|')})(?!\\w)|(?<!\\w)subagent[ \\t]*\\(|\\.pi/`, 'g',
);

// Integrations are separate from the core but are also platform-independent.
const PLATFORM_INDEPENDENT_DIRS = ['agents', 'skills', 'quality-gates', 'workflows', 'integrations'];

// Terms from AgentCraft v1 that must be gone everywhere except the allowed
// historical docs (docs/architecture.md).
const V1_TERMS = [
  'agentcraft-state',
  'telemetry.md',
  'orchestrator.md',
  'dev-implementer',
  'dev-reviewer',
];
const GATE_ID_RE = /\bG[1-8]\b/;

// access -> Pi adapter mapping (platforms/pi/README.md).
const ACCESS_TO_PI = {
  'read-only': { tools: ['read', 'grep', 'find', 'ls', 'bash'], acceptanceRole: 'read-only' },
  'write-docs': { tools: ['read', 'grep', 'find', 'ls', 'bash', 'write'], acceptanceRole: 'writer' },
  'write-code': { tools: ['read', 'grep', 'find', 'ls', 'bash', 'edit', 'write'], acceptanceRole: 'writer' },
};

// ---------------------------------------------------------------------------
// Counting / output helpers
// ---------------------------------------------------------------------------

let passed = 0;
let failed = 0;
let na = 0;

function ok(msg) { passed++; console.log(`ok   - ${msg}`); }
function fail(msg) { failed++; console.log(`FAIL - ${msg}`); }
function napp(msg) { na++; console.log(`N/A  - ${msg}`); }
function section(title) { console.log(`\n# ${title}`); }

// ---------------------------------------------------------------------------
// Small utilities
// ---------------------------------------------------------------------------

function readFile(p) {
  return fs.readFileSync(p, 'utf8');
}

function isPresent(v) {
  return v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && v.length === 0);
}

function isEmptyValue(v) {
  return v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0);
}

function fmt(v) {
  if (Array.isArray(v)) return `[${v.join(', ')}]`;
  return String(v);
}

function arrayEquals(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b)) return false;
  if (a.length !== b.length) return false;
  const sa = [...a].sort();
  const sb = [...b].sort();
  return sa.every((x, i) => x === sb[i]);
}

function escapeRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function isPathUnder(p, dir) {
  return p === dir || p.startsWith(dir + '/');
}

// Recursively list regular files under `dir` (relative to ROOT) as repo-relative
// paths. Skips VCS/IDE/dependency directories. Returns [] when `dir` is absent.
function listFiles(dir) {
  const abs = path.join(ROOT, dir);
  if (!fs.existsSync(abs) || !fs.statSync(abs).isDirectory()) return [];
  const SKIP = new Set(['.git', '.idea', 'node_modules']);
  const out = [];
  const walk = (d) => {
    let entries;
    try { entries = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      if (e.isDirectory()) {
        if (SKIP.has(e.name)) continue;
        walk(path.join(d, e.name));
      } else if (e.isFile()) {
        out.push(path.relative(ROOT, path.join(d, e.name)));
      }
    }
  };
  walk(abs);
  return out.sort();
}

// ---------------------------------------------------------------------------
// Flat YAML frontmatter subset (docs/tests.md / ADR-0008).
// ---------------------------------------------------------------------------

const LIST_KEYS = new Set([
  'tools', 'skills', 'gates', 'agents', 'human-checkpoints', 'integrations',
]);
const DELIMITER = /^---[ \t]*$/;
const FRONTMATTER_FIELD = /^([a-zA-Z][\w-]*):(?:[ \t]+(.*)|$)/;

function splitFrontmatter(content) {
  const lines = content.split(/\r?\n/);
  if (!DELIMITER.test(lines[0])) return null;
  const close = lines.findIndex((line, i) => i > 0 && DELIMITER.test(line));
  if (close < 0) return null;
  return { fields: lines.slice(1, close), body: lines.slice(close + 1).join('\n') };
}

function parseScalarValue(raw, list = false) {
  if (raw.startsWith('"') || raw.startsWith("'")) {
    const quoted = /^("(?:\\.|[^"\\])*"|'(?:''|[^'])*')(?:[ \t]+#.*)?$/.exec(raw)?.[1];
    if (!quoted) throw new Error('invalid quoted value');
    return quoted.startsWith('"') ? JSON.parse(quoted) : quoted.slice(1, -1).replace(/''/g, "'");
  }
  const value = raw.replace(/(?:^|[ \t]+)#.*$/, '').trim();
  if (list && value === '[]') return [];
  if (/^[\[\]{}|>&*!@`%]|^(?:-|\?|:)(?:\s|$)|:(?:\s|$)/.test(value)) {
    throw new Error('unsupported scalar');
  }
  if (list && value.includes(',')) {
    const items = value.split(',').map((item) => parseScalarValue(item.trim()));
    if (items.some((item) => typeof item !== 'string' || item === '')) throw new Error('invalid list item');
    return items;
  }
  if (value === 'true') return true;
  if (value === 'false') return false;
  if (value === 'null' || value === '~') return null;
  return value;
}

function parseFrontmatter(content) {
  const parts = splitFrontmatter(content);
  if (!parts) return null;
  const data = Object.create(null);
  let list;
  try {
    for (const line of parts.fields) {
      if (/^[ \t]*(?:#.*)?$/.test(line)) continue;
      const item = /^( *)-[ \t]+(.+)$/.exec(line);
      if (item) {
        if (!list || (list.indent !== undefined && list.indent !== item[1])) return null;
        const value = parseScalarValue(item[2].trim());
        if (typeof value !== 'string' || value === '') return null;
        if (list.indent === undefined) data[list.key] = [];
        list.indent = item[1];
        data[list.key].push(value);
        continue;
      }
      const field = FRONTMATTER_FIELD.exec(line);
      if (!field || Object.hasOwn(data, field[1])) return null;
      const [, key, raw = ''] = field;
      const value = parseScalarValue(raw.trim(), LIST_KEYS.has(key));
      data[key] = value;
      list = LIST_KEYS.has(key) && (raw.trim() === '' || raw.trim().startsWith('#')) ? { key } : undefined;
    }
  } catch {
    return null;
  }
  return { data, body: parts.body };
}

// ---------------------------------------------------------------------------
// Shared entity inventories
// ---------------------------------------------------------------------------

const mdFilesIn = (dir) => listFiles(dir).filter((p) => p.endsWith('.md'));
const nonReadme = (p) => path.basename(p) !== 'README.md';

function directMarkdownEntities(dir, kind) {
  return mdFilesIn(dir).filter(nonReadme).filter((file) => {
    if (path.dirname(file) === dir) return true;
    fail(`${kind} layout: ${file} must be a direct child of ${dir}/`);
    return false;
  });
}

let coreAgents;
let piAgents;
let qgFiles;
const workflowFiles = mdFilesIn('workflows').filter(nonReadme);
const skillFiles = listFiles('skills').filter((p) => path.basename(p) === 'SKILL.md');

function expectedId(file, isSkill) {
  if (isSkill) return path.basename(path.dirname(file));
  return path.basename(file).replace(/\.md$/, '');
}

// ---------------------------------------------------------------------------
// 1. Frontmatter: parses, required fields, id == filename and type format.
// ---------------------------------------------------------------------------

// Per-definition field rules:
//   required  — every key must be present; by default a present value must be
//               non-empty (isPresent).
//   emptyOk    — keys that only need to be *present* (an empty list or empty
//                string is allowed). Used for workflow `gates`/
//                `human-checkpoints`/`integrations`.
//   listFields — keys whose present value must be a non-empty array.
function checkFrontmatter() {
  const defs = [
    { label: 'agents', files: coreAgents, idField: 'id', skill: false, required: ['id', 'title', 'summary', 'access'] },
    { label: 'quality-gates', files: qgFiles, idField: 'id', skill: false, idPattern: QUALITY_GATE_ID_RE, idFormat: 'QG-<UPPER-CASE-NAME>', required: ['id', 'title', 'category', 'scope', 'verification', 'verifier', 'independent', 'not-applicable-allowed', 'mandatory'] },
    { label: 'workflows', files: workflowFiles, idField: 'id', skill: false, required: ['id', 'title', 'agents', 'gates', 'human-checkpoints', 'integrations'], emptyOk: ['gates', 'human-checkpoints', 'integrations'], listFields: ['agents'] },
    { label: 'pi-agents', files: piAgents, idField: 'name', skill: false, required: PI_ADAPTER_REQUIRED_FIELDS },
    { label: 'skills', files: skillFiles, idField: 'name', skill: true, required: ['name', 'description'] },
  ];

  for (const def of defs) {
    if (def.files.length === 0) {
      napp(`frontmatter: ${def.label} (no entity files)`);
      continue;
    }
    const emptyOk = new Set(def.emptyOk || []);
    const listFields = new Set(def.listFields || []);
    for (const file of def.files) {
      const errors = [];
      const parsed = parseFrontmatter(readFile(path.join(ROOT, file)));
      if (!parsed) {
        fail(`frontmatter: ${file}: missing or malformed`);
        continue;
      }
      const data = parsed.data;
      for (const k of def.required) {
        const v = data[k];
        const present = emptyOk.has(k)
          ? (v !== undefined && v !== null)
          : isPresent(v);
        if (!present) errors.push(`missing required field '${k}'`);
      }
      for (const k of listFields) {
        if (!Array.isArray(data[k]) || data[k].length === 0) {
          errors.push(`'${k}' must be a non-empty list (got ${fmt(data[k])})`);
        }
      }
      const idVal = data[def.idField];
      const expected = expectedId(file, def.skill);
      if (typeof idVal !== 'string') {
        errors.push(`'${def.idField}' must be a scalar string (got ${fmt(idVal)})`);
      } else if (idVal !== expected) {
        errors.push(`'${def.idField}' '${idVal}' != expected '${expected}'`);
      } else if (!(def.idPattern ?? KEBAB_RE).test(idVal)) {
        errors.push(`'${def.idField}' '${idVal}' must use ${def.idFormat ?? 'lower-case kebab-case'}`);
      }
      if (errors.length) {
        for (const e of errors) fail(`frontmatter: ${file}: ${e}`);
      } else {
        ok(`frontmatter: ${file}: valid`);
      }
    }
  }
}

// An H1 ends a section; only H2s define the required sections. Code can fill
// a section but its headings cannot start or end one.
function bodySectionErrors(body, expected) {
  const sections = [];
  let current;
  let fence;
  for (const line of body.split(/\r?\n/)) {
    if (fence) {
      const marker = /^ {0,3}(`{3,}|~{3,})[ \t]*$/.exec(line)?.[1];
      if (marker?.[0] === fence[0] && marker.length >= fence.length) {
        fence = undefined;
      } else if (current && line.trim()) {
        current.hasContent = true;
      }
      continue;
    }
    fence = /^ {0,3}(`{3,}|~{3,})/.exec(line)?.[1];
    if (fence) continue;
    const heading = /^ {0,3}(#{1,2})(?:[ \t]+(.*)|$)/.exec(line);
    if (heading) {
      current = undefined;
      if (heading[1] === '##') {
        current = { name: (heading[2] ?? '').trim(), hasContent: false };
        sections.push(current);
      }
    } else if (current && line.trim()) {
      current.hasContent = true;
    }
  }
  const errors = [];
  const headings = sections.map(({ name }) => name);
  const missing = expected.filter((name) => !headings.includes(name));
  const empty = sections.filter(({ hasContent }) => !hasContent).map(({ name }) => name);
  if (missing.length) errors.push(`missing sections: ${missing.join(', ')}`);
  if (empty.length) errors.push(`empty sections: ${empty.join(', ')}`);
  if (headings.length !== expected.length || headings.some((name, i) => name !== expected[i])) {
    errors.push(`## headings must be exactly ${expected.join(', ')} in this order ` +
      `(got: ${headings.length ? headings.join(', ') : 'none'})`);
  }
  return errors;
}

// ---------------------------------------------------------------------------
// 1b. Quality-gate metadata and body. Never run the declared verifier.
// ---------------------------------------------------------------------------

function checkQualityGates() {
  if (qgFiles.length === 0) {
    napp('quality-gates: no gate entities');
    return;
  }
  const coreAgentIds = new Set(coreAgents.map((file) => expectedId(file, false)));
  for (const file of qgFiles) {
    const parsed = parseFrontmatter(readFile(path.join(ROOT, file)));
    if (!parsed) continue; // reported by checkFrontmatter
    const { data, body } = parsed;
    const { category, owner, verification, verifier } = data;
    const errors = [];
    if (!GATE_CATEGORIES.includes(category)) {
      errors.push(`'category' must be one of ${GATE_CATEGORIES.join(' | ')} (got ${fmt(category)})`);
    } else if (category === 'agent-specific') {
      if (!isPresent(owner)) {
        errors.push(`'owner' is required when category is 'agent-specific' (got ${fmt(owner)})`);
      } else if (typeof owner !== 'string' || !KEBAB_RE.test(owner) || !coreAgentIds.has(owner)) {
        errors.push(`'owner' must name an existing core agent id (got ${fmt(owner)})`);
      }
    } else if (!isEmptyValue(owner)) {
      errors.push(`'owner' must be absent/empty when category is 'shared' (got ${fmt(owner)})`);
    }

    const toolVerifier = typeof verifier === 'string' && GATE_TOOL_VERIFIER_RE.test(verifier);
    if (!GATE_VERIFICATION_VALUES.includes(verification)) {
      errors.push(`'verification' must be one of ${GATE_VERIFICATION_VALUES.join(' | ')} (got ${fmt(verification)})`);
    }
    if (verifier !== 'executable-command' && !toolVerifier) {
      errors.push(`'verifier' must be 'executable-command' or 'tool:<name>' with a plain tool name (got ${fmt(verifier)})`);
    } else if (verification === 'executable' && toolVerifier) {
      errors.push("'verifier' must be 'executable-command' when 'verification' is 'executable'");
    } else if (verification === 'automated' && !toolVerifier) {
      errors.push("'verifier' must be 'tool:<name>' when 'verification' is 'automated'");
    }

    for (const field of ['independent', 'not-applicable-allowed', 'mandatory']) {
      if (typeof data[field] !== 'boolean') errors.push(`'${field}' must be a boolean`);
    }
    const expected = data['not-applicable-allowed'] === true
      ? [...GATE_SECTIONS, GATE_NOT_APPLICABLE_SECTION]
      : GATE_SECTIONS;
    errors.push(...bodySectionErrors(body, expected));

    if (errors.length) {
      for (const e of errors) fail(`quality-gate ${file}: ${e}`);
    } else {
      ok(`quality-gate ${file}: definition valid`);
    }
  }
}

// ---------------------------------------------------------------------------
// 2. Core agents: 10 non-empty sections in the exact order and no other `##`
//    headings (fenced code blocks ignored), access enum, empty skills/gates in
//    frontmatter.
// ---------------------------------------------------------------------------

function checkAgents() {
  if (coreAgents.length === 0) {
    napp('agents: no core agent contracts');
    return;
  }
  for (const file of coreAgents) {
    const content = readFile(path.join(ROOT, file));
    const parsed = parseFrontmatter(content);
    if (!parsed) {
      fail(`agent: ${file}: frontmatter missing or malformed`);
      continue;
    }
    const { data, body } = parsed;
    const id = typeof data.id === 'string' ? data.id : file;
    const errors = [];

    if (body.trim() === '') errors.push('core body must not be empty');
    errors.push(...bodySectionErrors(body, AGENT_SECTIONS));

    if (!ACCESS_VALUES.includes(data.access)) {
      errors.push(`invalid access '${fmt(data.access)}'`);
    }
    for (const f of ['skills', 'gates']) {
      if (!isEmptyValue(data[f])) {
        errors.push(`'${f}' must be absent/empty in core frontmatter (got ${fmt(data[f])})`);
      }
    }
    if (errors.length) {
      for (const e of errors) fail(`agent ${id}: ${e}`);
    } else {
      ok(`agent ${id}: contract valid`);
    }
  }
}

// ---------------------------------------------------------------------------
// 3. Skills: name == directory, non-empty description, no duplicate names,
//    every referenced skill exists. N/A while there are no SKILL.md.
// ---------------------------------------------------------------------------

function checkSkills() {
  if (skillFiles.length === 0) {
    napp('skills: no SKILL.md files');
    return;
  }

  const byName = new Map();
  for (const file of skillFiles) {
    const parsed = parseFrontmatter(readFile(path.join(ROOT, file)));
    if (!parsed) {
      fail(`skill: ${file}: frontmatter missing or malformed`);
      continue;
    }
    const dirName = path.basename(path.dirname(file));
    const name = parsed.data.name;
    const errors = [];
    if (name !== dirName) errors.push(`name '${fmt(name)}' != directory '${dirName}'`);
    if (typeof parsed.data.description !== 'string' || parsed.data.description.trim() === '') {
      errors.push(`description missing or empty`);
    }
    if (errors.length) {
      for (const e of errors) fail(`skill ${dirName}: ${e}`);
    } else {
      ok(`skill ${dirName}: valid`);
    }
    if (typeof name === 'string') {
      if (!byName.has(name)) byName.set(name, []);
      byName.get(name).push(file);
    }
  }

  for (const [name, files] of byName) {
    if (files.length > 1) fail(`skill name duplicated: '${name}' (${files.join(', ')})`);
  }

}

// ---------------------------------------------------------------------------
// 4. Pi layer: one adapter per core agent, no orphaned adapters, matching
//    name/description/tools/acceptanceRole and fixed fields. N/A when there
//    are no core agents or adapters.
// ---------------------------------------------------------------------------

function checkPiLayer() {
  if (coreAgents.length === 0 && piAgents.length === 0) {
    napp('pi-layer: no core agents or adapters');
    return;
  }

  const skillsByName = new Set(skillFiles.map((file) => path.basename(path.dirname(file))));
  const coreById = new Map();
  for (const file of coreAgents) {
    const parsed = parseFrontmatter(readFile(path.join(ROOT, file)));
    if (parsed?.data.id === expectedId(file, false)) coreById.set(parsed.data.id, parsed.data);
  }

  for (const [id, core] of coreById) {
    const piFile = path.join('platforms', 'pi', 'agents', `${id}.md`);
    const abs = path.join(ROOT, piFile);
    if (!fs.existsSync(abs)) {
      fail(`pi-agent ${id}: missing ${piFile}`);
      continue;
    }
    const parsed = parseFrontmatter(readFile(abs));
    if (!parsed) {
      fail(`pi-agent ${id}: frontmatter missing or malformed`);
      continue;
    }
    const d = parsed.data;
    const errors = [];

    if (d.name !== id) errors.push(`name '${fmt(d.name)}' != id '${id}'`);
    if (d.description !== core.summary) errors.push(`description != core summary`);

    const expected = ACCESS_TO_PI[core.access];
    if (!expected) {
      errors.push(`core access '${fmt(core.access)}' has no Pi mapping`);
    } else {
      if (!arrayEquals(d.tools, expected.tools)) {
        errors.push(`tools mismatch (got ${fmt(d.tools)}, expected ${fmt(expected.tools)})`);
      }
      if (d.acceptanceRole !== expected.acceptanceRole) {
        errors.push(`acceptanceRole mismatch (got '${fmt(d.acceptanceRole)}', expected '${expected.acceptanceRole}')`);
      }
    }

    if (d.thinking !== 'high') errors.push(`thinking must be 'high'`);
    if (d.systemPromptMode !== 'replace') errors.push(`systemPromptMode must be 'replace'`);
    if (d.inheritProjectContext !== true) errors.push(`inheritProjectContext must be true`);
    if (d.inheritSkills !== false) errors.push(`inheritSkills must be false`);
    if (parsed.body.trim() !== '') errors.push('adapter must be frontmatter-only');
    for (const key of Object.keys(d)) {
      if (key !== 'skills' && !PI_ADAPTER_REQUIRED_FIELDS.includes(key)) {
        errors.push(`'${key}' must not be present`);
      }
    }
    if (Object.hasOwn(d, 'skills')) {
      const names = typeof d.skills === 'string' ? [d.skills] : d.skills;
      if (!Array.isArray(names) || names.length === 0 || !names.every((name) => KEBAB_RE.test(name))) {
        errors.push(`'skills' must contain one or more kebab-case names or be omitted`);
      } else {
        const seen = new Set();
        for (const name of names) {
          if (seen.has(name)) errors.push(`duplicate skill assignment '${name}'`);
          if (!skillsByName.has(name)) errors.push(`unknown skill '${name}'`);
          seen.add(name);
        }
      }
    }

    if (errors.length) {
      for (const e of errors) fail(`pi-agent ${id}: ${e}`);
    } else {
      ok(`pi-agent ${id}: consistent with core agent`);
    }
  }

  // Every adapter must correspond to an existing core contract; an orphaned
  // adapter would be installed as an agent with no contract behind it.
  for (const file of piAgents) {
    const pid = path.basename(file).replace(/\.md$/, '');
    if (!coreById.has(pid)) {
      fail(`pi-agent ${pid}: orphaned adapter (no core contract agents/${pid}.md)`);
    }
  }
}

// ---------------------------------------------------------------------------
// 5. Markdown links (shared with the setup regression suite).
// ---------------------------------------------------------------------------

function checkLinks() {
  const { errors, files, links } = scanMarkdownLinks(ROOT);
  for (const error of errors) fail(error);
  if (errors.length === 0) ok(`links: ${links} local link(s) resolve (${files} Markdown files scanned)`);
}

// ---------------------------------------------------------------------------
// 6. Forbidden terms — two scopes (docs/architecture.md).
// ---------------------------------------------------------------------------

function isPlatformIndependent(p) {
  return PLATFORM_INDEPENDENT_DIRS.some((d) => isPathUnder(p, d));
}

function isV1Allowed(p) {
  return p === 'docs/architecture.md' || isPathUnder(p, 'docs/decisions');
}

function platformTokens(file, content) {
  const found = new Set(content.match(PLATFORM_IDENTIFIERS));
  const yaml = /\.ya?ml$/i.test(file);
  const fields = yaml ? content.split(/\r?\n/) : splitFrontmatter(content)?.fields ?? [];
  for (const line of fields) {
    const field = /^ *(?:- +)?(?:([a-zA-Z][\w-]*)|'([a-zA-Z][\w-]*)'|"([a-zA-Z][\w-]*)")[ \t]*:/.exec(line);
    const key = field && (field[1] ?? field[2] ?? field[3]);
    if (PLATFORM_FIELDS.has(key)) found.add(`${key}:`);
  }
  return found;
}

function checkForbiddenTerms() {
  // Exclude tests/ — the test harness itself may legitimately mention a
  // forbidden term to assert its absence.
  const files = listFiles('.').filter((p) => !isPathUnder(p, 'tests'));

  // Scope A: platform tokens in the core and integrations.
  const independentFiles = files.filter(isPlatformIndependent);
  if (independentFiles.length === 0) {
    napp('platform tokens: no core or integration files');
  } else {
    let found = false;
    for (const f of independentFiles) {
      const content = readFile(path.join(ROOT, f));
      for (const t of platformTokens(f, content)) {
        fail(`platform token '${t}' in ${f}`);
        found = true;
      }
    }
    if (!found) ok('platform tokens in core and integrations: clean');
  }

  // Scope B: v1 terms everywhere except the allowed historical docs.
  const v1Files = files.filter((p) => !isV1Allowed(p));
  if (v1Files.length === 0) {
    napp('v1 terms: no scannable files');
  } else {
    let found = false;
    for (const f of v1Files) {
      const content = readFile(path.join(ROOT, f));
      for (const t of V1_TERMS) {
        if (content.includes(t)) { fail(`v1 term '${t}' in ${f}`); found = true; }
      }
      const g = content.match(GATE_ID_RE);
      if (g) { fail(`v1 gate id '${g[0]}' in ${f}`); found = true; }
    }
    if (!found) ok('v1 terms: clean');
  }
}

// ---------------------------------------------------------------------------
// 7. OpenSpec integration.
// ---------------------------------------------------------------------------

function checkOpenspec() {
  const dir = path.join(ROOT, 'integrations', 'openspec');
  if (!fs.existsSync(dir)) {
    napp('openspec: integrations/openspec/ absent');
    return;
  }
  const errors = checkOpenSpecAssets(dir);
  for (const error of errors) fail(`openspec: ${error}`);
  if (errors.length === 0) ok('openspec config/schema: selection, artifacts, dependencies, templates and apply validated');
}

// ---------------------------------------------------------------------------
// Run
// ---------------------------------------------------------------------------

function main() {
  section('1. Frontmatter & required fields');
  coreAgents = directMarkdownEntities('agents', 'agent');
  piAgents = directMarkdownEntities('platforms/pi/agents', 'agent');
  qgFiles = directMarkdownEntities('quality-gates', 'quality-gate');
  checkFrontmatter();
  section('1b. Quality-gate definitions');
  checkQualityGates();
  section('2. Core agents');
  checkAgents();
  section('3. Skills');
  checkSkills();
  section('4. Pi layer');
  checkPiLayer();
  section('5. Markdown links');
  checkLinks();
  section('6. Forbidden terms');
  checkForbiddenTerms();
  section('7. OpenSpec integration');
  checkOpenspec();

  console.log('');
  console.log(`passed: ${passed}, failed: ${failed}, na: ${na}`);
  process.exitCode = failed > 0 ? 1 : 0;
}

main();
