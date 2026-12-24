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
// The letters that travel with the report: a word is drawn with one font, on every computer and in every language.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Report = require('../src/js/report.js');

const SRC = path.join(__dirname, '..', 'src');
const css = fs.readFileSync(path.join(SRC, 'css', 'fonts.css'), 'utf8');
const faces = [...css.matchAll(/@font-face \{([\s\S]*?)\n\}/g)].map(([, b]) => {
  const get = (what) => new RegExp(`${what}:\\s*([^;]+);`).exec(b)[1].replace(/'/g, '');
  const ranges = get('unicode-range').split(',').map((r) => r.trim().slice(2).split('-').map((h) => parseInt(h, 16)));
  return { family: get('font-family'), style: get('font-style'), data: /base64,([^)]+)\)/.exec(b)[1], has: (c) => ranges.some(([a, z = a]) => c >= a && c <= z) };
});

// Every letter that the texts of the 17 languages use, Chinese apart (it has a font of its own).
const letters = (() => {
  const files = ['js/ui_i18n.js', 'js/report_i18n.js', 'js/data_langs.js', 'js/taxonomy.js', 'js/numwords.js', 'js/i18n.js']
    .concat(...['js/lang', 'js/lang-ui'].map((d) => fs.readdirSync(path.join(SRC, d)).map((f) => `${d}/${f}`)));
  const all = new Set(files.flatMap((f) => fs.readFileSync(path.join(SRC, f), 'utf8').match(/\p{L}/gu)));
  return [...all].filter((l) => !/\p{Script=Han}/u.test(l)).sort();
})();

test('the fonts have the letters of the 17 languages, and of the names of Europe', () => {
  assert.ok(letters.includes('ł') && letters.includes('ж'), 'the letters come from the texts');
  const names = [...'ĄąĆćČčĎďĐđĒēĖėĘęĚěĞğĢģĪīİıĶķĹĺĽľŁłŃńŇňŐőŒœŔŕŘřŚśŞşŠšŢţŤťŪūŮůŰűŲųŹźŻżŽžȘșȚțẞ', ...'ІіЇїЄєҐґЈјЉљЊњЋћЂђЏџ'];
  for (const family of Report.EMBEDDED_FONTS) {
    for (const style of new Set(faces.filter((f) => f.family === family).map((f) => f.style))) {
      const mine = faces.filter((f) => f.family === family && f.style === style);
      const missing = [...letters, ...names].filter((l) => !mine.some((f) => f.has(l.codePointAt(0))) && !/\p{Script=Greek}/u.test(l) && !(family === 'Figtree' && /[\p{Script=Cyrillic}Ţţ]/u.test(l)));
      assert.deepEqual(missing, [], `${family} ${style}: run tools/fetch_fonts.py again`);
    }
  }
});

test('a font without Cyrillic letters, or without the old Romanian ţ, goes on in one that has them, and the formulas have their signs', () => {
  const stack = (name) => Report.FONT_STACKS[name].split(',').map((f) => f.trim().replace(/'/g, ''));
  assert.ok(stack('Figtree').indexOf('Inter') > 0 && stack('Figtree').indexOf('Inter') < stack('Figtree').indexOf('Segoe UI'), String(stack('Figtree')));
  for (const family of ['Inter', 'Literata', 'Open Sans']) for (const sign of 'ΔΣδ') assert.ok(faces.some((f) => f.family === family && f.has(sign.codePointAt(0))), `${family} ${sign}`);
});

test('no font file is in the page twice', () => {
  assert.equal(new Set(faces.map((f) => f.data)).size, faces.length);
});
