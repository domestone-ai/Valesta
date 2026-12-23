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
// The drawings of the documents (tools/drawings → docs/images) and the figures of the paper (tools/paper): the files are the ones that the
// programs make, every text has its place and can be read, and no AI service has a place of its own.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { files, DIR } = require('../tools/drawings/build.js');
const { THEMES, width } = require('../tools/drawings/kit.js');
const { links } = require('../tools/drawings/drawings.js');
const { figures } = require('../tools/paper/figures.js');
const { html } = require('../tools/paper/build.js');

const made = files();
const figs = ['en', 'it'].flatMap((lang) => figures(lang).map((f) => ({ file: f.file, svg: f.own })));
const plain = (s) => s.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const themeOf = (file) => THEMES[/\.dark\.svg$/.test(file) ? 'dark' : 'light'];
const langOf = (file) => /\.(\w\w)\.(?:dark\.)?svg$/.exec(file)[1];
// The texts of a drawing, with the room that each one takes.
const texts = (svg) => Array.from(svg.matchAll(/<text class="(\w+)" x="([-\d.]+)" y="([-\d.]+)" font-size="([\d.]+)" fill="(#\w+)"(?: text-anchor="(\w+)")?>([^<]*)<\/text>/g), ([all, face, x, y, size, fill, anchor, words]) => {
  const s = plain(words);
  const w = width(s, +size, face);
  const left = x - (anchor === 'middle' ? w / 2 : anchor === 'end' ? w : 0);
  return { s, at: svg.indexOf(all), left, right: left + w, top: y - size * 0.74, bottom: +y + size * 0.2, fill };
});
const words = (svg) => texts(svg).map((t) => t.s).concat(plain(/<title id="t">([^<]*)/.exec(svg)[1]), plain(/<desc id="d">([^<]*)/.exec(svg)[1]));

const light = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a, b) => { const [hi, lo] = [light(a), light(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };

test('drawings: the files of the documents are the ones that the program makes', () => {
  for (const { file, svg } of made) assert.ok(fs.existsSync(path.join(DIR, file)) && fs.readFileSync(path.join(DIR, file), 'utf8').replace(/\r\n/g, '\n') === svg, `${file} is old: node tools/drawings/build.js`);
  assert.deepEqual(fs.readdirSync(DIR).filter((f) => /\.\w\w(\.dark)?\.svg$/.test(f)).sort(), made.map((m) => m.file).sort(), 'no file is left from a drawing that is gone');
});

test('drawings: the figures and the page of the paper are the ones that the program makes', () => {
  const dir = path.join(__dirname, '..', 'docs', 'methodology', 'paper');
  const read = (...name) => fs.readFileSync(path.join(dir, ...name), 'utf8').replace(/\r\n/g, '\n');
  for (const lang of fs.readdirSync(dir).map((f) => /^valesta-method\.(\w\w)\.md$/.exec(f)).filter(Boolean).map((m) => m[1])) {
    for (const { file, svg } of figs.filter((f) => langOf(f.file) === lang)) assert.ok(read('figures', file) === svg, `${file} is old: node tools/paper/build.js`);
    assert.ok(read(`valesta-method.${lang}.html`) === html(read(`valesta-method.${lang}.md`), lang), `valesta-method.${lang}.html is old: node tools/paper/build.js`);
  }
});

test('drawings: every text is inside the paper, and none covers another', () => {
  for (const { file, svg } of made.concat(figs)) {
    const [, w, h] = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svg).map(Number);
    const all = texts(svg);
    assert.ok(all.length > 8, file);
    all.forEach((t, i) => {
      assert.ok(t.left >= 14 && t.right <= w - 14 && t.top >= 14 && t.bottom <= h - 10, `${file}: «${t.s}» is out of the paper`);
      const over = all.slice(i + 1).find((o) => o.left < t.right && o.right > t.left && o.top < t.bottom && o.bottom > t.top);
      assert.ok(!over, over && `${file}: «${t.s}» and «${over.s}»`);
    });
  }
});

test('drawings: a text can be read on what is behind it, in the light and in the dark theme', () => {
  for (const { file, svg } of made.concat(figs)) {
    const C = themeOf(file);
    const boxes = Array.from(svg.matchAll(/<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)" rx="[\d.]+" fill="(#\w+)"/g), (m) => ({ at: m.index, x: +m[1], y: +m[2], w: +m[3], h: +m[4], fill: m[5] }))
      // and the disc of a number
      .concat(Array.from(svg.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)" r="(1\d)" fill="(#\w+)"/g), (m) => ({ at: m.index, x: m[1] - m[3], y: m[2] - m[3], w: 2 * m[3], h: 2 * m[3], fill: m[4] })))
      .sort((a, b) => a.at - b.at);
    for (const t of texts(svg)) {
      const [x, y] = [(t.left + t.right) / 2, (t.top + t.bottom) / 2];
      const behind = t.fill === C.onStone ? C.stone : boxes.filter((b) => b.at < t.at && x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h).pop().fill;
      assert.ok(contrast(t.fill, behind) >= 4.5, `${file}: «${t.s}» has ${contrast(t.fill, behind).toFixed(2)}`);
    }
  }
  // Lines, arrows and signs.
  for (const [name, C] of Object.entries(THEMES)) {
    for (const [ink, ...grounds] of [['line', 'ground'], ['accent', 'ground', 'box'], ['ai', 'ground', 'aiSoft'], ['ok', 'ground', 'okSoft', 'box'], ['key', 'ground'], ['keyText', 'ground']]) {
      for (const g of grounds) assert.ok(contrast(C[ink], C[g]) >= 2.9, `${name}: ${ink} on ${g} has ${contrast(C[ink], C[g]).toFixed(2)}`);
    }
  }
});

test('drawings: each one says in words what it shows, in every language and in both themes', () => {
  const names = [...new Set(made.map((m) => m.file.split('.')[0]))];
  for (const name of names) {
    const own = made.filter((m) => m.file.startsWith(`${name}.`));
    for (const { file, svg } of own) {
      assert.match(svg, /role="img" aria-labelledby="t d"/, file);
      assert.ok(/<title id="t">[^<]{8,}/.test(svg) && /<desc id="d">[^<]{120,}/.test(svg), file);
      assert.ok(!/(?:href|src)="|url\((?!data:font\/woff2|#)/.test(svg), `${file} asks nothing of another place`);
    }
    for (const lang of new Set(own.map((m) => langOf(m.file)))) {
      const [a, b] = ['svg', 'dark.svg'].map((end) => own.find((m) => m.file === `${name}.${lang}.${end}`));
      assert.deepEqual(words(a.svg), words(b.svg), `${name} ${lang}: the same words in both themes`);
    }
  }
});

test('drawings: the modules, the ways between them and the times are the ones of the code', () => {
  const root = path.join(__dirname, '..');
  const read = (file) => fs.readFileSync(['src/js', 'mcp', 'desktop', '.'].map((d) => path.join(root, d, file)).find((f) => fs.existsSync(f)) || path.join(root, file), 'utf8');
  for (const { file, svg } of made) for (const s of words(svg)) for (const [name] of s.matchAll(/\b(?!Node\.)[\w-]+\.(?:js|py)\b/g)) assert.ok(read(name), `${file}: ${name}`);
  // A module asks another one by its file, or by the name that it has in the page.
  const known = (to) => { const [, name] = /\b(?:root|window)\.([A-Z]\w+) = (?:mod;|\{)/.exec(read(to)) || []; return [to, name].filter(Boolean); };
  const ways = [...links.modules, ...links.compute, ...links.link];
  assert.ok(ways.length > 8);
  for (const [from, to] of ways) assert.ok(known(to).some((n) => new RegExp(`\\b${n.replace('.', '\\.')}\\b`).test(read(from))), `${from} does not ask ${to}`);
  // The core stays without a page and without a network.
  for (const name of links.core) assert.doesNotMatch(read(name).replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, ''), /\bfetch\(|\bXMLHttpRequest\b|\bdocument\.(?!body\.classList)\w+/, name);
  // Who passes the messages between the phone and the window has nothing to open them with.
  assert.doesNotMatch(read('hub.js'), /require\([^)]*(?:sealed|wire|gcm)|createDecipher/);
  assert.match(read('sealed.js'), /name: 'AES-GCM'/);
  assert.ok(made.some((m) => m.file === 'compute.en.svg' && words(m.svg).some((s) => s.includes('0.26 s'))), 'the pause of the preview');
});

test('drawings: AI services are named only together, in the two groups', () => {
  const GROUPS = ['e.g. Claude, ChatGPT, Gemini', 'es. Claude, ChatGPT, Gemini', 'e.g. Qwen, DeepSeek, Glimmer', 'es. Qwen, DeepSeek, Glimmer'];
  for (const { file, svg } of made) {
    for (const s of words(svg)) {
      if (!GROUPS.includes(s)) assert.doesNotMatch(s, /Claude|ChatGPT|Gemini|Qwen|DeepSeek|Glimmer|Anthropic|OpenAI|Google|Ollama|LM Studio/i, file);
      if (langOf(file) === 'it') assert.doesNotMatch(s, /\bAI\b/, `${file}: in Italian it is «IA»`);
    }
  }
});
