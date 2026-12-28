// Reads the block mappings, artifact sequence and inline dependency lists used
// by the shipped OpenSpec assets. This is not a general YAML parser.
import fs from 'node:fs';
import path from 'node:path';

const SCHEMA_NAME = 'agentcraft';
const ARTIFACTS = new Map([
  ['proposal', { generates: 'proposal.md', requires: [] }],
  ['specs', { generates: 'specs/**/*.md', requires: ['proposal'] }],
  ['design', { generates: 'design.md', requires: ['proposal'] }],
  ['test-plan', { generates: 'test-plan.md', requires: ['specs', 'design'] }],
  ['tasks', { generates: 'tasks.md', requires: ['specs', 'design', 'test-plan'] }],
]);

function yamlLines(text) {
  return text.split(/\r?\n/).flatMap((raw, index) => {
    if (/^[ \t]*(?:#.*)?$/.test(raw)) return [];
    const indent = /^ */.exec(raw)[0].length;
    if (raw[indent] === '\t') throw new Error(`line ${index + 1}: tab indentation is unsupported`);
    return [{ indent, text: raw.slice(indent), number: index + 1 }];
  });
}

function mapping(lines, indent) {
  const fields = new Map();
  for (let i = 0; i < lines.length;) {
    const line = lines[i++];
    const field = /^([\w-]+):(?:[ \t]+(.*)|$)/.exec(line.text);
    if (!field || line.indent !== indent) throw new Error(`line ${line.number}: expected a mapping field`);
    const [, key, raw = ''] = field;
    if (fields.has(key)) throw new Error(`line ${line.number}: duplicate field '${key}'`);
    const children = [];
    while (i < lines.length && lines[i].indent > indent) children.push(lines[i++]);
    fields.set(key, { raw: raw.trim(), children });
  }
  return fields;
}

function inline(field, name) {
  if (!field || field.children.length) throw new Error(`expected inline '${name}'`);
  return field.raw;
}

function block(field, name) {
  if (!field || !/^(?:#.*)?$/.test(field.raw) || field.children.length === 0) {
    throw new Error(`expected block '${name}'`);
  }
  return field.children;
}

const SCALAR = /^("(?:\\.|[^"\\])*"|'(?:''|[^'])*'|[A-Za-z0-9][A-Za-z0-9.*_/-]*)(?:[ \t]+#.*)?$/;

function scalar(raw, name) {
  const text = SCALAR.exec(raw)?.[1];
  if (text === undefined) throw new Error(`unsupported scalar for '${name}'`);
  if (text.startsWith('"')) return JSON.parse(text);
  if (text.startsWith("'")) return text.slice(1, -1).replace(/''/g, "'");
  return text;
}

function fieldScalar(fields, name) {
  return scalar(inline(fields.get(name), name), name);
}

function requires(fields) {
  const list = /^\[([^\[\]]*)\](?:[ \t]+#.*)?$/.exec(inline(fields.get('requires'), 'requires'));
  if (!list) throw new Error("expected inline list for 'requires'");
  return list[1].trim() === '' ? [] : list[1].split(',').map((item) => scalar(item.trim(), 'requires'));
}

function artifacts(field) {
  const lines = block(field, 'artifacts');
  const entries = new Map();
  for (let i = 0; i < lines.length;) {
    const first = lines[i++];
    if (first.indent !== 2 || !first.text.startsWith('- id:')) {
      throw new Error(`line ${first.number}: expected an artifact '- id:'`);
    }
    const item = [{ ...first, indent: 4, text: first.text.slice(2) }];
    while (i < lines.length && lines[i].indent > 2) item.push(lines[i++]);
    const fields = mapping(item, 4);
    const id = fieldScalar(fields, 'id');
    if (entries.has(id)) throw new Error(`duplicate artifact '${id}'`);
    entries.set(id, fields);
  }
  return entries;
}

function sameDependencies(actual, expected) {
  return actual.length === expected.length && expected.every((id) => actual.includes(id));
}

function templateExists(templates, template) {
  // Template destinations use source file names, not glob/absolute paths.
  if (!/^[\w-]+\.md$/.test(template)) return false;
  try {
    return fs.lstatSync(templates).isDirectory() && fs.lstatSync(path.join(templates, template)).isFile();
  } catch {
    return false;
  }
}

export function checkOpenSpecAssets(directory) {
  const errors = [];
  const validate = (name, check) => {
    try { check(); }
    catch (error) { errors.push(`${name}: ${error.message}`); }
  };
  const config = path.join(directory, 'config.yaml');
  validate('config.yaml', () => {
    const fields = mapping(yamlLines(fs.readFileSync(config, 'utf8')), 0);
    if (fieldScalar(fields, 'schema') !== SCHEMA_NAME) errors.push(`config.yaml: schema must select '${SCHEMA_NAME}'`);
  });

  const schemaDir = path.join(directory, 'schemas', SCHEMA_NAME);
  validate('schema.yaml', () => {
    const fields = mapping(yamlLines(fs.readFileSync(path.join(schemaDir, 'schema.yaml'), 'utf8')), 0);
    if (fieldScalar(fields, 'name') !== SCHEMA_NAME) errors.push(`schema.yaml: name must be '${SCHEMA_NAME}'`);
    validate('schema.yaml apply', () => {
      const apply = mapping(block(fields.get('apply'), 'apply'), 2);
      if (!sameDependencies(requires(apply), ['tasks'])) errors.push("schema.yaml apply: requires must be [tasks]");
      if (fieldScalar(apply, 'tracks') !== ARTIFACTS.get('tasks').generates) errors.push("schema.yaml apply: tracks must be 'tasks.md'");
    });

    const entries = artifacts(fields.get('artifacts'));
    for (const id of entries.keys()) {
      if (!ARTIFACTS.has(id)) errors.push(`schema.yaml: unexpected artifact '${id}'`);
    }
    for (const [id, expected] of ARTIFACTS) {
      const artifact = entries.get(id);
      if (!artifact) { errors.push(`schema.yaml: missing artifact '${id}'`); continue; }
      validate(`schema.yaml artifact '${id}'`, () => {
        if (fieldScalar(artifact, 'generates') !== expected.generates) {
          errors.push(`schema.yaml artifact '${id}': generates must be '${expected.generates}'`);
        }
        if (!sameDependencies(requires(artifact), expected.requires)) {
          errors.push(`schema.yaml artifact '${id}': requires must be [${expected.requires.join(', ')}]`);
        }
        const template = fieldScalar(artifact, 'template');
        if (!templateExists(path.join(schemaDir, 'templates'), template)) {
          errors.push(`schema.yaml artifact '${id}': missing or invalid template '${template}'`);
        }
      });
    }
  });
  return errors;
}
