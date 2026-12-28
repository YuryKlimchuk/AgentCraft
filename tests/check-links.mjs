// Shared Markdown link checker for the source repository and fresh installs.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const SKIP_DIRS = new Set(['.git', '.idea', 'node_modules']);
const MARKDOWN = /\.md$/i;
const PUNCTUATION = /[!-/:-@\[-`{-~]/;
const ESCAPE = /\\([!-/:-@\[-`{-~])/g;
const TITLE = String.raw`(?:"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\((?:\\.|[^()\\])*\))`;
const INLINE_END = new RegExp(String.raw`^(?:\s+${TITLE})?\s*\)`);
const DEFINITION_END = new RegExp(String.raw`^(?:\s+${TITLE})?\s*$`);

function* markdownFiles(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory() && !SKIP_DIRS.has(entry.name)) yield* markdownFiles(file);
    else if (entry.isFile() && MARKDOWN.test(entry.name)) yield file;
  }
}

function visibleLines(content) {
  const lines = content.split(/\r?\n/);
  const delimiter = /^---[ \t]*$/;
  const close = delimiter.test(lines[0]) ? lines.findIndex((line, i) => i > 0 && delimiter.test(line)) : -1;
  const firstField = close > 0 && lines.slice(1, close).find((line) => !/^[ \t]*(?:#.*)?$/.test(line));
  const end = firstField && /^[a-zA-Z][\w-]*:(?:[ \t]|$)/.test(firstField) ? close : -1;
  let fence;
  let comment = false;
  return lines.map((line, i) => {
    if (i <= end) return '';
    if (fence) {
      const marker = /^ {0,3}(`{3,}|~{3,})[ \t]*$/.exec(line)?.[1];
      if (marker?.[0] === fence[0] && marker.length >= fence.length) fence = undefined;
      return '';
    }
    const parts = line.split(/(<!--|-->)/);
    line = parts.map((part) => {
      if (part === '<!--') { comment = true; return ''; }
      if (part === '-->' && comment) { comment = false; return ''; }
      return comment ? '' : part;
    }).join('');
    fence = /^ {0,3}(`{3,}|~{3,})/.exec(line)?.[1];
    return fence || /^(?: {4}|\t)/.test(line) ? '' : line;
  });
}

function destination(text, inline) {
  text = text.trimStart();
  let target;
  let end;
  if (text.startsWith('<')) {
    const match = /^<((?:\\[<>]|[^<>])*)>/.exec(text);
    if (!match) return null;
    [, target] = match;
    end = match[0].length;
  } else {
    let depth = 0;
    for (end = 0; end < text.length; end++) {
      const ch = text[end];
      if (ch === '\\' && PUNCTUATION.test(text[end + 1] ?? '')) { end++; continue; }
      if (/\s/.test(ch) || (ch === ')' && depth === 0)) break;
      if (ch === '<' || ch === '>') return null;
      if (ch === '(') depth++;
      if (ch === ')') depth--;
    }
    if (depth !== 0) return null;
    target = text.slice(0, end);
  }
  const tail = (inline ? INLINE_END : DEFINITION_END).exec(text.slice(end));
  if (!tail || (!inline && target === '')) return null;
  return { target: target.replace(ESCAPE, '$1'), length: end + tail[0].length };
}

function* linkTargets(lines) {
  for (const [index, raw] of lines.entries()) {
    // Keep the label around an inline code span, but hide any link-like syntax inside it.
    const line = raw.replace(/(?<!`)(`+)(?!`)(.*?)\1(?!`)/g, 'code');
    const definition = /^ {0,3}\[(?:\\.|[^\[\]\\])+\]:[ \t]*/.exec(line);
    const ref = definition && destination(line.slice(definition[0].length), false);
    if (ref) {
      yield { line: index + 1, target: ref.target };
      continue;
    }
    const opener = /(?<!\\)\[(?:\\.|[^\[\]\\]|\[[^\[\]]*\])*\]\(/g;
    for (let match; (match = opener.exec(line));) {
      const rest = line.slice(opener.lastIndex);
      const link = destination(rest, true);
      if (link) {
        yield { line: index + 1, target: link.target };
        opener.lastIndex += rest.length - rest.trimStart().length + link.length;
      }
    }
  }
}

function headingIds(lines) {
  const ids = new Set();
  for (const line of lines) {
    const heading = /^ {0,3}#{1,6}[ \t]+(.+?)\s*$/.exec(line)?.[1];
    if (!heading) continue;
    const slug = heading.replace(/[ \t]+#+$/, '')
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/(\*{1,3}|_{1,3})(\S(?:.*?\S)?)\1/g, '$2')
      .toLowerCase().replace(/[^\p{L}\p{M}\p{N}\p{Extended_Pictographic}_\s-]/gu, '')
      .trim().replace(/\s/g, '-');
    let id = slug;
    for (let suffix = 1; ids.has(id); suffix++) id = `${slug}-${suffix}`;
    ids.add(id);
  }
  return ids;
}

function isInside(root, target) {
  const relative = path.relative(root, target);
  return relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
}

export function scanMarkdownLinks(directory) {
  const root = fs.realpathSync(directory);
  const cache = new Map();
  const linesFor = (file) => {
    if (!cache.has(file)) cache.set(file, visibleLines(fs.readFileSync(file, 'utf8')));
    return cache.get(file);
  };
  const errors = [];
  let files = 0;
  let links = 0;
  for (const file of markdownFiles(root)) {
    files++;
    for (const { line, target } of linkTargets(linesFor(file))) {
      const external = /^[a-z][a-z0-9+.-]*:/i.test(target) && !/^(?:file|[a-z]):/i.test(target);
      if (external || target.startsWith('//')) continue;
      links++;
      const report = (reason) => errors.push(`link: ${path.relative(root, file)}:${line}: ${reason} -> ${target}`);
      const hash = target.indexOf('#');
      const urlPath = (hash < 0 ? target : target.slice(0, hash)).split('?')[0];
      let localPath;
      let anchor;
      try {
        localPath = decodeURIComponent(urlPath);
        anchor = hash < 0 ? '' : decodeURIComponent(target.slice(hash + 1));
      } catch {
        report('invalid percent encoding');
        continue;
      }
      const resolved = localPath ? path.resolve(path.dirname(file), localPath) : file;
      if (path.isAbsolute(localPath) || /^[a-z]:|^file:/i.test(localPath) || /[\\\x00]/.test(localPath) || !isInside(root, resolved)) {
        report('path escapes root or is not relative');
        continue;
      }
      let real;
      let stat;
      try {
        real = fs.realpathSync(resolved);
        if (isInside(root, real)) stat = fs.statSync(real);
      } catch {
        report('dead link');
        continue;
      }
      if (!isInside(root, real)) report('symlink target escapes root');
      else if (!stat.isFile() && !stat.isDirectory()) report('not a regular file or directory');
      else if (anchor && stat.isFile() && (MARKDOWN.test(resolved) || MARKDOWN.test(real)) && !headingIds(linesFor(real)).has(anchor)) {
        report('missing heading anchor');
      }
    }
  }
  return { errors, files, links };
}

function invokedAsScript() {
  if (!process.argv[1]) return false;
  try {
    return import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href;
  } catch {
    return false;
  }
}

if (invokedAsScript()) {
  if (process.argv.length !== 3) {
    console.error('Usage: node tests/check-links.mjs <root>');
    process.exitCode = 1;
  } else {
    try {
      const { errors, files, links } = scanMarkdownLinks(process.argv[2]);
      for (const error of errors) console.error(error);
      if (errors.length) process.exitCode = 1;
      else console.log(`links: ${links} local link(s) resolve (${files} Markdown files scanned)`);
    } catch (error) {
      console.error(`link check: ${error.message}`);
      process.exitCode = 1;
    }
  }
}
