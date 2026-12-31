const LIST_KEYS = new Set([
  'tools', 'skills', 'gates', 'agents', 'human-checkpoints', 'integrations',
]);
const DELIMITER = /^---[ \t]*$/;
const FRONTMATTER_FIELD = /^([a-zA-Z][\w-]*):(?:[ \t]+(.*)|$)/;

export function splitFrontmatter(content) {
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

export function parseFrontmatter(content) {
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
