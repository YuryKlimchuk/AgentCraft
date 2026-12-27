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

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const KEBAB_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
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

// Platform-specific fields that must never appear in the platform-independent
// core (agents/README.md). `thinking:` keeps the token precise enough not to
// flag the ordinary English word "thinking".
const PLATFORM_TOKENS = [
  'tools:',
  'acceptanceRole',
  'thinking:',
  'systemPromptMode',
  'inheritSkills',
  'inheritProjectContext',
  'contact_supervisor',
  'subagent(',
  'pi-subagents',
  '.pi/',
  'durationMs',
  'totalTokens',
];

// Directories that form the platform-independent core (docs/architecture.md).
const CORE_DIRS = ['agents', 'skills', 'quality-gates', 'workflows', 'integrations'];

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

function rel(p) {
  return path.relative(ROOT, p) || '.';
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

function findDupes(arr) {
  const seen = new Set();
  const dupes = new Set();
  for (const v of arr) {
    if (seen.has(v)) dupes.add(v);
    seen.add(v);
  }
  return [...dupes];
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
// Flat YAML frontmatter mini-parser (docs/tests.md / ADR-0008).
//
// Supports scalars, comma-separated lists, `- item` lists, `[]` (empty list),
// quoted values, and tolerates block scalars (| / >). Nested structures are out
// of scope by design. Returns { data, body } or null when there is no
// (well-formed) frontmatter.
// ---------------------------------------------------------------------------

// Frontmatter keys whose values are lists (comma-separated or `- item`).
// All other keys are plain scalars, so commas inside them are literal.
const LIST_KEYS = new Set([
  'tools', 'skills', 'gates', 'agents', 'human-checkpoints', 'integrations',
]);

function parseScalarValue(raw, key) {
  const v = raw.trim();
  if (v === '') return '';
  if (v === '[]') return [];
  if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
    return v.slice(1, -1);
  }
  if (LIST_KEYS.has(key) && v.includes(',')) {
    return v.split(',').map((s) => s.trim()).filter((s) => s !== '');
  }
  if (v === 'true') return true;
  if (v === 'false') return false;
  if (v === 'null' || v === '~') return null;
  return v;
}

function parseFrontmatter(content) {
  if (typeof content !== 'string') return null;
  const text = content.replace(/^\uFEFF/, '');
  const lines = text.split(/\r?\n/);
  if (lines.length === 0 || lines[0].trim() !== '---') return null;

  let close = -1;
  for (let i = 1; i < lines.length; i++) {
    if (lines[i].trim() === '---') { close = i; break; }
  }
  if (close === -1) return null;

  const body = lines.slice(close + 1).join('\n');
  const data = {};
  let i = 1;
  let lastKey = null;

  while (i < close) {
    const raw = lines[i];
    const trimmed = raw.trim();

    if (trimmed === '' || trimmed.startsWith('#')) { i++; continue; }

    // `- item` list line, belonging to the most recently seen key.
    if (/^-\s+/.test(trimmed)) {
      const item = trimmed.replace(/^-\s+/, '').trim();
      if (lastKey !== null) {
        if (!Array.isArray(data[lastKey])) data[lastKey] = [];
        data[lastKey].push(item);
      }
      i++;
      continue;
    }

    const m = raw.match(/^([^:#][^:]*?)\s*:\s*(.*)$/);
    if (!m) { i++; continue; }

    const key = m[1].trim();
    const rawValue = m[2].trim();
    lastKey = key;

    // Block scalar (| / >) — tolerated, not required.
    if (rawValue === '|' || rawValue === '>' || rawValue === '|-' || rawValue === '>-') {
      const baseIndent = (raw.match(/^\s*/) || [''])[0].length;
      const parts = [];
      i++;
      while (i < close) {
        const l = lines[i];
        const indent = (l.match(/^\s*/) || [''])[0].length;
        if (l.trim() === '' || indent > baseIndent) {
          parts.push(l.trim());
          i++;
        } else {
          break;
        }
      }
      data[key] = parts.join('\n');
      continue;
    }

    // Empty value: either a genuinely empty scalar or the start of an indented
    // `- item` list under this key.
    if (rawValue === '') {
      let j = i + 1;
      const items = [];
      while (j < close) {
        const lj = lines[j].trim();
        if (/^-\s+/.test(lj)) {
          items.push(lj.replace(/^-\s+/, '').trim());
          j++;
        } else if (lj === '' || lj.startsWith('#')) {
          j++;
        } else {
          break;
        }
      }
      if (items.length > 0) {
        data[key] = items;
        i = j;
      } else {
        data[key] = '';
        i++;
      }
      continue;
    }

    data[key] = parseScalarValue(rawValue, key);
    i++;
  }

  return { data, body };
}

// ---------------------------------------------------------------------------
// Shared entity inventories
// ---------------------------------------------------------------------------

const mdFilesIn = (dir) => listFiles(dir).filter((p) => p.endsWith('.md'));
const nonReadme = (p) => path.basename(p) !== 'README.md';

const coreAgents = mdFilesIn('agents').filter(nonReadme);
const piAgents = mdFilesIn('platforms/pi/agents').filter(nonReadme);
const qgFiles = mdFilesIn('quality-gates').filter(nonReadme);
const workflowFiles = mdFilesIn('workflows').filter(nonReadme);
const skillFiles = listFiles('skills').filter((p) => path.basename(p) === 'SKILL.md');

// Canonical skill names: the directory holding each SKILL.md (name == dir).
const skillNames = new Set(skillFiles.map((f) => path.basename(path.dirname(f))));

function expectedId(file, isSkill) {
  if (isSkill) return path.basename(path.dirname(file));
  return path.basename(file).replace(/\.md$/, '');
}

// ---------------------------------------------------------------------------
// 1. Frontmatter: parses, required fields, id == filename, kebab-case.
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
    { label: 'quality-gates', files: qgFiles, idField: 'id', skill: false, required: ['id', 'title', 'category', 'scope', 'verification', 'verifier', 'independent', 'not-applicable-allowed', 'mandatory'] },
    { label: 'workflows', files: workflowFiles, idField: 'id', skill: false, required: ['id', 'title', 'agents', 'gates', 'human-checkpoints', 'integrations'], emptyOk: ['gates', 'human-checkpoints', 'integrations'], listFields: ['agents'] },
    { label: 'pi-agents', files: piAgents, idField: 'name', skill: false, required: ['name', 'description', 'tools', 'acceptanceRole', 'systemPromptMode', 'inheritProjectContext', 'inheritSkills'] },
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
      } else if (!KEBAB_RE.test(idVal)) {
        errors.push(`'${def.idField}' '${idVal}' is not kebab-case`);
      }
      if (errors.length) {
        for (const e of errors) fail(`frontmatter: ${file}: ${e}`);
      } else {
        ok(`frontmatter: ${file}: valid`);
      }
    }
  }
}

// ---------------------------------------------------------------------------
// 1b. Quality-gate category/owner consistency.
// ---------------------------------------------------------------------------

const GATE_CATEGORIES = ['agent-specific', 'shared'];

function checkGateCategoryOwner() {
  if (qgFiles.length === 0) {
    napp('quality-gates category/owner: no gate entities');
    return;
  }
  for (const file of qgFiles) {
    const parsed = parseFrontmatter(readFile(path.join(ROOT, file)));
    if (!parsed) continue; // reported by checkFrontmatter
    const { category, owner } = parsed.data;
    const errors = [];
    if (!GATE_CATEGORIES.includes(category)) {
      errors.push(`'category' must be one of ${GATE_CATEGORIES.join(' | ')} (got ${fmt(category)})`);
    } else if (category === 'agent-specific') {
      if (!isPresent(owner)) errors.push(`'owner' is required when category is 'agent-specific' (got ${fmt(owner)})`);
    } else if (category === 'shared') {
      if (!isEmptyValue(owner)) errors.push(`'owner' must be absent/empty when category is 'shared' (got ${fmt(owner)})`);
    }
    if (errors.length) {
      for (const e of errors) fail(`quality-gate ${file}: ${e}`);
    } else {
      ok(`quality-gate ${file}: category/owner consistent`);
    }
  }
}

// ---------------------------------------------------------------------------
// 2. Core agents: 10 non-empty sections in the exact order and no other `##`
//    headings (fenced code blocks ignored), access enum, empty skills/gates in
//    iteration 1, no platform tokens.
// ---------------------------------------------------------------------------

function sectionContent(body, name) {
  const re = new RegExp(`^##\\s+${escapeRegex(name)}\\s*$`, 'm');
  const m = re.exec(body);
  if (!m) return null;
  const rest = body.slice(m.index + m[0].length);
  const next = rest.search(/^#{1,2}\s+/m);
  const end = next === -1 ? rest.length : next;
  return rest.slice(0, end);
}

// All `##` headings in the body, in order, ignoring any `##` line inside a
// fenced code block (``` or ~~~).
function h2Headings(body) {
  const out = [];
  let inFence = false;
  for (const line of body.split(/\r?\n/)) {
    if (/^```/.test(line) || /^~~~/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const m = line.match(/^##\s+(.+?)\s*$/);
    if (m) out.push(m[1]);
  }
  return out;
}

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

    const sections = new Map();
    for (const s of AGENT_SECTIONS) sections.set(s, sectionContent(body, s));
    const missing = AGENT_SECTIONS.filter((s) => sections.get(s) === null);
    const empty = AGENT_SECTIONS.filter((s) => {
      const c = sections.get(s);
      return c !== null && c.trim() === '';
    });
    if (missing.length) errors.push(`missing sections: ${missing.join(', ')}`);
    if (empty.length) errors.push(`empty sections: ${empty.join(', ')}`);

    const headings = h2Headings(body);
    const headingsOk = headings.length === AGENT_SECTIONS.length &&
      headings.every((h, i) => h === AGENT_SECTIONS[i]);
    if (!headingsOk) {
      errors.push(
        `## headings must be exactly ${AGENT_SECTIONS.join(', ')} in this order ` +
        `(got: ${headings.length ? headings.join(', ') : 'none'})`
      );
    }

    if (!ACCESS_VALUES.includes(data.access)) {
      errors.push(`invalid access '${fmt(data.access)}'`);
    }
    for (const f of ['skills', 'gates']) {
      if (!isEmptyValue(data[f])) {
        errors.push(`'${f}' must be absent/empty in iteration 1 (got ${fmt(data[f])})`);
      }
    }
    const tokens = PLATFORM_TOKENS.filter((t) => content.includes(t));
    if (tokens.length) errors.push(`platform token(s): ${tokens.join(', ')}`);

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

function collectReferencedSkills() {
  const set = new Set();
  for (const file of [...coreAgents, ...piAgents]) {
    const parsed = parseFrontmatter(readFile(path.join(ROOT, file)));
    if (parsed && Array.isArray(parsed.data.skills)) {
      for (const s of parsed.data.skills) set.add(s);
    }
  }
  return [...set];
}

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

  for (const s of collectReferencedSkills()) {
    if (!byName.has(s)) fail(`skill referenced but missing: '${s}'`);
    else ok(`skill '${s}': referenced and exists`);
  }
}

// ---------------------------------------------------------------------------
// 4. Pi layer: one adapter per core agent, no orphaned adapters, matching
//    name/description/tools/acceptanceRole and fixed fields. N/A while there
//    are no core agents.
// ---------------------------------------------------------------------------

function checkPiLayer() {
  if (coreAgents.length === 0) {
    napp('pi-layer: no core agents');
    return;
  }

  const coreById = new Map();
  for (const file of coreAgents) {
    const parsed = parseFrontmatter(readFile(path.join(ROOT, file)));
    if (parsed && typeof parsed.data.id === 'string') coreById.set(parsed.data.id, parsed.data);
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

    if (d.systemPromptMode !== 'replace') errors.push(`systemPromptMode must be 'replace'`);
    if (d.inheritProjectContext !== true) errors.push(`inheritProjectContext must be true`);
    if (d.inheritSkills !== false) errors.push(`inheritSkills must be false`);
    if (d.advertise !== undefined) errors.push(`'advertise' must not be present`);

    if (!isEmptyValue(d.skills)) {
      if (!Array.isArray(d.skills)) {
        errors.push(`skills must be a list`);
      } else {
        const dupes = findDupes(d.skills);
        if (dupes.length) errors.push(`duplicate skills: ${dupes.join(', ')}`);
        const unresolved = d.skills.filter((s) => !skillNames.has(s));
        if (unresolved.length) errors.push(`unresolved skills: ${unresolved.join(', ')}`);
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
// 5. Relative markdown links resolve to existing files.
// ---------------------------------------------------------------------------

const LINK_RE = /!?\[[^\]]*\]\(([^)\s]+)\)/g;

function resolveLinkTarget(baseDir, target) {
  if (/^[a-z][a-z0-9+.-]*:/i.test(target)) return null; // http:, https:, mailto:, ...
  if (target.startsWith('#')) return null;
  if (target.startsWith('/')) return null;
  if (target.startsWith('<')) return null;
  const clean = target.split('#')[0];
  if (!clean) return null;
  return path.resolve(baseDir, clean);
}

function checkLinks() {
  const mdFiles = listFiles('.').filter((p) => p.endsWith('.md'));
  let links = 0;
  let broken = 0;
  for (const file of mdFiles) {
    const content = readFile(path.join(ROOT, file));
    const baseDir = path.dirname(path.join(ROOT, file));
    LINK_RE.lastIndex = 0;
    let m;
    while ((m = LINK_RE.exec(content)) !== null) {
      const resolved = resolveLinkTarget(baseDir, m[1]);
      if (resolved === null) continue;
      links++;
      if (!fs.existsSync(resolved)) {
        broken++;
        fail(`link: ${file}: dead link -> ${m[1]}`);
      }
    }
  }
  if (broken === 0) {
    if (links === 0) ok(`links: no relative links found (${mdFiles.length} md files scanned)`);
    else ok(`links: ${links} relative link(s) resolve`);
  }
}

// ---------------------------------------------------------------------------
// 6. Forbidden terms — two scopes (docs/architecture.md).
// ---------------------------------------------------------------------------

function isCoreDir(p) {
  return CORE_DIRS.some((d) => isPathUnder(p, d));
}

function isV1Allowed(p) {
  return p === 'docs/architecture.md' || isPathUnder(p, 'docs/decisions');
}

function checkForbiddenTerms() {
  // Exclude tests/ — the test harness itself may legitimately mention a
  // forbidden term to assert its absence.
  const files = listFiles('.').filter((p) => !isPathUnder(p, 'tests'));

  // Scope A: platform tokens in the core directories only.
  const coreFiles = files.filter(isCoreDir);
  if (coreFiles.length === 0) {
    napp('platform tokens in core: core dirs absent');
  } else {
    let found = false;
    for (const f of coreFiles) {
      const content = readFile(path.join(ROOT, f));
      for (const t of PLATFORM_TOKENS) {
        if (content.includes(t)) { fail(`platform token '${t}' in ${f}`); found = true; }
      }
    }
    if (!found) ok('platform tokens in core: clean');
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

function schemaTasksRequireTestPlan(text) {
  const m = /\b(?:id|name):\s*['"]?tasks['"]?/.exec(text);
  if (!m) return false;
  const after = text.slice(m.index);
  const next = after.search(/\n\s*(?:id|name):\s*['"]?\w/);
  const block = next === -1 ? after : after.slice(0, next);
  return /require/.test(block) && /test-plan/.test(block);
}

function checkOpenspec() {
  const dir = path.join(ROOT, 'integrations', 'openspec');
  if (!fs.existsSync(dir)) {
    napp('openspec: integrations/openspec/ absent');
    return;
  }
  const schema = path.join(dir, 'schemas', 'agentcraft', 'schema.yaml');
  if (!fs.existsSync(schema)) {
    fail(`openspec: schema missing: ${rel(schema)}`);
    return;
  }
  const text = readFile(schema);
  const errors = [];
  if (!/id:\s*['"]?test-plan['"]?/.test(text)) errors.push("missing 'id: test-plan'");
  if (!/generates:\s*['"]?test-plan\.md['"]?/.test(text)) errors.push("missing 'generates: test-plan.md'");
  if (!schemaTasksRequireTestPlan(text)) errors.push("'tasks' does not require 'test-plan'");
  if (errors.length) {
    for (const e of errors) fail(`openspec schema: ${e}`);
  } else {
    ok('openspec schema: id/generates/tasks-requires validated');
  }
}

// ---------------------------------------------------------------------------
// Run
// ---------------------------------------------------------------------------

function main() {
  section('1. Frontmatter & required fields');
  checkFrontmatter();
  section('1b. Quality-gate category/owner');
  checkGateCategoryOwner();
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
