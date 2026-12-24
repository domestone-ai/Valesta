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
// The Italian documents say the same as the English ones: the same parts, tables, numbers, sources and names of the code. English comes
// first: when it changes, the Italian version changes in the same commit, and this test says where they differ.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r\n/g, '\n');
const SKIP = new Set(['node_modules', 'dist', 'build', 'www', 'public']);
const walk = (dir) => fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((e) => {
  const f = path.posix.join(dir, e.name);
  return e.isDirectory() ? (SKIP.has(e.name) || e.name.startsWith('.') ? [] : walk(f)) : [f];
});
const FILES = walk('.').filter((f) => f.endsWith('.md'));
const ITALIAN = FILES.filter((f) => f.endsWith('.it.md'));
const englishOf = (f) => [f.replace(/\.it\.md$/, '.md'), f.replace(/\.it\.md$/, '.en.md')].find((x) => FILES.includes(x));

// The parts of a document: each heading with the text below it.
function parts(md) {
  const out = [{ level: 0, title: '', text: '' }];
  let code = false;
  for (const line of md.split('\n')) {
    if (/^\s*>?\s*```/.test(line)) code = !code;
    const m = !code && /^(#{1,6})\s+(.+)$/.exec(line);
    if (m) out.push({ level: m[1].length, title: m[2], text: '' });
    else out[out.length - 1].text += `${line}\n`;
  }
  return out;
}
const sorted = (list) => list.sort().join('\n');
const count = (text, re) => (text.match(re) || []).length;
const target = (s) => s.replace(/\.(?:it|en)\.(md|html|svg|webp)/g, '.$1').replace(/#.*$/, '');
// What a part contains, without its words. Only the English documents give the line of the code.
const names = (text) => sorted(Array.from(text.replace(/```[\s\S]*?```/g, '').matchAll(/`([^`\n]+)`/g), (m) => target(m[1].replace(/^((?:src|mcp|desktop)\/[\w./-]+\.\w+):\d+(?:[-–]\d+)?$/, '$1'))));
const sources = (text) => sorted(Array.from(text.matchAll(/\[([A-Z][A-Z0-9]*-[A-Z0-9-]+)\]/g), (m) => m[1]));
const links = (text) => sorted(Array.from(text.matchAll(/\]\(([^)\s]+)\)/g), (m) => target(m[1])));
const rows = (text) => count(text, /^\s*\|.*\|\s*$/gm);
const items = (text) => count(text, /^\s*(?:[-*]|\d{1,2}\.)\s/gm);
const blocks = (text) => count(text, /^\s*>?\s*```/gm) / 2;
// Numbers with a decimal sign or a sign of the thousands, and percentages: 1,234.5 in English is 1.234,5 in Italian. An article, a section
// or a version keeps its point in both.
const REFERENCE = /(?:\barts?\.|\bartt\.|\bsections?|\bsezion[ei]|\bversions?|\bversion[ei]|\bdraft|\bbozza|\bLibrary|\bAndroid|\bValorem|\bOFL|\bAgreement|\bpolicy|\bmarchio|\bWCAG|\bPython|\bNode\.js|\bSafari)[*]*\s+\d+(?:\.\w+)*/gi;
function numbers(text, it) {
  const plain = text.replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]+`/g, '').replace(/\]\([^)]*\)/g, ']').replace(/<[^>]+>/g, '').replace(REFERENCE, '');
  const [thousand, decimal] = it ? ['\\.', ','] : [',', '\\.'];
  const re = new RegExp(`(?<![\\w.,/§-])(?:\\d{1,3}(?:${thousand}\\d{3})+(?:${decimal}\\d+)?|\\d+${decimal}\\d+|\\d+(?=\\s?%))(?![\\w/]|[.,]\\d)`, 'g');
  return sorted((plain.match(re) || []).map((x) => (it ? x.replace(/\./g, '').replace(',', '.') : x.replace(/,/g, ''))));
}

test('documents in Italian: each one has its English document, and each language leads to the other', () => {
  assert.ok(ITALIAN.length >= 8, `Italian documents: ${ITALIAN.length}`);
  for (const f of ITALIAN) {
    const en = englishOf(f);
    assert.ok(en, `${f} has no English document`);
    const top = (file, to) => read(file).split('\n').slice(0, 24).join('\n').includes(`](${path.posix.basename(to)})`);
    assert.ok(top(f, en), `${f} does not lead to ${en}`);
    assert.ok(top(en, f), `${en} does not lead to ${f}`);
  }
});

for (const f of ITALIAN) {
  test(`documents in Italian: ${f} has the parts, the tables, the lists, the numbers, the sources and the names of the English one`, () => {
    const [en, it] = [parts(read(englishOf(f))), parts(read(f))];
    assert.deepEqual(it.map((p) => p.level), en.map((p) => p.level), 'the headings');
    en.forEach((e, i) => {
      const at = `«${it[i].title}»`;
      const no = (t) => (/^(?:\w+ )?([\d.]+)(?=\s)/.exec(t) || [])[1];
      assert.equal(no(it[i].title), no(e.title), `${at}: the number of the heading`);
      assert.equal(rows(it[i].text), rows(e.text), `${at}: rows of the tables`);
      assert.equal(items(it[i].text), items(e.text), `${at}: items of the lists`);
      assert.equal(blocks(it[i].text), blocks(e.text), `${at}: blocks of code`);
      assert.equal(names(it[i].text), names(e.text), `${at}: names of the code`);
      assert.equal(sources(it[i].text), sources(e.text), `${at}: sources`);
      assert.equal(links(it[i].text), links(e.text), `${at}: links`);
      assert.equal(numbers(it[i].text, true), numbers(e.text, false), `${at}: numbers`);
    });
  });
}

test('documents in Italian: they lead to Italian documents, where these exist', () => {
  for (const f of ITALIAN) {
    const to = Array.from(read(f).matchAll(/\]\(([^)\s#]+\.md)(?:#[^)]*)?\)/g), (m) => m[1]).filter((x) => !/^https?:/.test(x)).map((x) => path.posix.join(path.posix.dirname(f), x));
    for (const x of to.filter((y) => !y.endsWith('.it.md') && y !== englishOf(f))) {
      const italian = x.replace(/(?:\.en)?\.md$/, '.it.md');
      assert.ok(!ITALIAN.includes(italian) || to.includes(italian), `${f} leads to ${x}, and ${italian} is there`);
    }
  }
});
