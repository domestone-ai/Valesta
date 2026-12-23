/*
 * Copyright (C) 2026 Domestone S.r.l.
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as
 * published by the Free Software Foundation, either version 3 of the
 * License, or (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program. If not, see <https://www.gnu.org/licenses/>.
 */
'use strict';
// The links of the documents: the file is there and the part of the page too. It also holds for the links that the app opens in the
// documents of the repository.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const inside = (dir, re, skip) => fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((e) => {
  const f = `${dir === '.' ? '' : `${dir}/`}${e.name}`;
  if (e.isDirectory()) return skip.includes(e.name) || e.name.startsWith('.') ? [] : inside(f, re, skip);
  return re.test(e.name) ? [f] : [];
});
const SKIP = ['node_modules', 'dist', 'build', 'www', 'app', 'public'];
const DOCS = inside('.', /\.md$/, SKIP);

// The name that GitHub gives to a heading: small letters, no signs, a line for each space; the second with the same words has -1.
const anchors = (md) => {
  const seen = {};
  let code = false;
  return md.split('\n').flatMap((line) => {
    if (/^\s*```/.test(line)) code = !code;
    const m = !code && /^#{1,6}\s+(.*?)\s*#*\s*$/.exec(line);
    if (!m) return [];
    const words = m[1].replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[`*]/g, '').toLowerCase().replace(/[^\p{L}\p{N}\p{M} _-]/gu, '').replace(/ /g, '-');
    seen[words] = (seen[words] || 0) + 1;
    return [seen[words] > 1 ? `${words}-${seen[words] - 1}` : words];
  });
};
const links = (md) => {
  const text = md.replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '');
  return Array.from(text.matchAll(/\]\(<?([^)\s>]+)>?(?:\s+"[^"]*")?\)|(?:src|srcset|href)="([^"\s]+)"/g), (m) => m[1] || m[2]);
};
const wrong = (from, target) => {
  const [file, part] = target.split('#');
  const f = file ? path.posix.normalize(path.posix.join(path.posix.dirname(from), decodeURIComponent(file))) : from;
  if (!fs.existsSync(path.join(ROOT, f))) return `${from}: no file ${target}`;
  if (part && /\.md$/.test(f) && !anchors(read(f)).includes(decodeURIComponent(part))) return `${from}: no part ${target}`;
  return '';
};

test('documents: every link inside the repository leads to a file and to a part of it that exist', () => {
  assert.ok(DOCS.includes('README.md') && DOCS.includes('docs/ai/README.md') && DOCS.includes('mcp/README.md'), String(DOCS));
  const bad = DOCS.flatMap((f) => links(read(f)).filter((l) => !/^[a-z][a-z0-9+.-]*:/i.test(l)).map((l) => wrong(f, l))).filter(Boolean);
  assert.deepEqual(bad, []);
});

test('documents: the app opens documents and parts that exist', () => {
  const pages = [...inside('src', /\.(js|html)$/, []), ...inside('mcp', /\.js$/, ['node_modules'])];
  const found = pages.flatMap((f) => Array.from(read(f).matchAll(/\/blob\/main\/([\w./-]+(?:#[\w-]+)?)/g), (m) => wrong('README.md', m[1]) && `${f}: ${m[1]}`)).filter(Boolean);
  assert.deepEqual(found, []);
  assert.ok(read('src/js/assistant.js').includes('/docs/ai/README.md#6-your-ai-program-connected-to-valesta'), 'the link "How to connect it" leads to the steps, not to the top of the guide');
});
