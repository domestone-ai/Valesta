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
// The words of the example, of a new valuation and of the example agencies in the languages that a valuation does not carry.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const MCA = (global.MCA = require('../src/js/engine.js'));
const I18N = (global.I18N = require('../src/js/i18n.js'));
const DEFAULT_STATE = require('../src/js/data.js');
const AppCore = (global.AppCore = require('../src/js/appcore.js'));
global.Charts = require('../src/js/charts.js');
global.ASSETS = require('../src/js/assets.js');
const Profiles = require('../src/js/profiles.js');
const Rooms = require('../src/js/rooms.js');
const Report = require('../src/js/report.js');
const { EN, TEXTS, say } = require('../src/js/data_langs.js');

const OTHERS = I18N.DRAFT;
const clone = (x) => JSON.parse(JSON.stringify(x));
const isText = (o) => o && typeof o === 'object' && !Array.isArray(o) && typeof o.en === 'string' && Object.keys(o).every((k) => k === '_' || I18N.LANGS.includes(k));
// Every localised text of an object, one for each English sentence.
function texts(root) {
  const out = new Map();
  (function walk(o) {
    if (!o || typeof o !== 'object') return;
    if (isText(o)) { if (o.en) out.set(o.en, o); return; }
    Object.values(o).forEach(walk);
  })(root);
  return out;
}
const listed = (v) => OTHERS.every((l) => Rooms.name(v, l) !== I18N.loc(v, 'en')) && !Object.values(EN).includes(v.en);
const plain = (html) => html.replace(/<style[\s\S]*?<\/style>/g, ' ').replace(/data:[a-z]+\/[a-z+.-]+;base64,[A-Za-z0-9+/=]+/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\u00ad/g, '').replace(/\s+/g, ' ');
// The sentences of a text as they stand in the report: without the marks of the bold words.
const pieces = (s) => s.split(/\n+|\*\*/).map((x) => x.replace(/\s+/g, ' ').trim()).filter((x) => x.length > 11);

test('example: every text has its words in every language, and no word is left over', () => {
  const own = [...texts({ DEFAULT_STATE, list: Profiles.LIST })].filter(([, v]) => !listed(v)).map(([en]) => en);
  assert.deepEqual(own.sort(), Object.values(EN).sort());
  assert.deepEqual(Object.keys(TEXTS).sort(), OTHERS.slice().sort());
  for (const l of OTHERS) {
    assert.deepEqual(Object.keys(TEXTS[l]), Object.keys(EN), l);
    // The same in English and in another language: only the name of a town.
    assert.deepEqual(Object.keys(EN).filter((k) => TEXTS[l][k] === EN[k] && k !== 'city'), [], l);
  }
});

test('example: the numbers of the data in every language, with the signs of that language', () => {
  const numbers = (s, point) => (s.match(/\d+(?:[.,]\d+)?/g) || []).map((x) => x.replace(point, '.')).sort();
  const measured = (s, point) => (s.match(/\d+(?:[.,]\d+)?(?=\s?(?:m²|м²|km\b|км|m\b|м\b))/g) || []).map((x) => x.replace(point, '.')).sort();
  for (const l of OTHERS) {
    const point = I18N.point(l);
    for (const [k, en] of Object.entries(EN)) {
      const t = TEXTS[l][k];
      const where = `${l} ${k}: ${t}`;
      if (k === 'garagesV') { assert.ok(t.endsWith(I18N.money(19000, l)), where); continue; }
      if (k === 'month') { assert.match(t, /2026/, where); continue; }
      // Where a floor is told the languages count differently (the 3rd floor is the 4. etasje): there only what is measured.
      if (/\d(?:st|nd|rd|th)\b|floor|storey/i.test(en)) assert.deepEqual(measured(t, point), measured(en, '.'), where);
      else assert.deepEqual(numbers(t, point), numbers(en, '.'), where);
      assert.doesNotMatch(t, point === ',' ? /\d\.\d/ : /\d,\d/, where);
      assert.doesNotMatch(t, /['"]| {2}|\s$|^\s/, where);
      if (l === 'fr') assert.doesNotMatch(t, /[^\u00a0][:;?!»]|«[^\u00a0]/, where);
      assert.equal((t.match(/\*\*/g) || []).length, (en.match(/\*\*/g) || []).length, where);
      assert.equal(t.split('\n').length, en.split('\n').length, where);
      assert.equal(/[.。]$/.test(t), /\.$/.test(en), where);
    }
  }
});

test('example: a text is read in the language of the page; what the person wrote comes first; nothing is written in the valuation', () => {
  const st = clone(DEFAULT_STATE);
  const before = JSON.stringify(st);
  assert.equal(I18N.loc(st.meta.advisor.role, 'de'), 'Immobilienberatung');
  assert.equal(I18N.loc(st.subject.rooms[2].name, 'fr'), TEXTS.fr.living);
  assert.equal(Rooms.name(st.subject.rooms[2].name, 'ru'), TEXTS.ru.living);
  assert.equal(Rooms.name(st.subject.rooms[1].name, 'de'), 'Küche', 'a name of the list');
  assert.equal(I18N.loc(st.meta.advisor.role, 'it'), 'Consulente immobiliare');
  assert.equal(I18N.loc(st.meta.advisor.role, 'en'), 'Real estate advisor');
  assert.equal(JSON.stringify(st), before);
  I18N.setLoc(st, 'meta.advisor.role', 'de', 'Sachverständige');
  assert.equal(I18N.loc(st.meta.advisor.role, 'de'), 'Sachverständige');
  assert.equal(I18N.loc(st.meta.advisor.role, 'fr'), TEXTS.fr.adviser);
  // An English text of the person has no other words: it is read as it is.
  I18N.setLoc(st, 'meta.advisor.role', 'en', 'Chartered surveyor');
  assert.equal(I18N.loc(st.meta.advisor.role, 'fr'), 'Chartered surveyor');
  // A text without a language is the same in all of them.
  assert.equal(I18N.loc({ _: 'x', en: 'Owner' }, 'de'), 'x');
  assert.equal(say('Owner', 'en'), '');
  assert.equal(say('constructor', 'de'), '');
});

test('example: no English sentence is left in the report of the other languages', () => {
  for (const l of OTHERS) {
    const st = clone(DEFAULT_STATE);
    st.meta.reportLang = l;
    const seen = plain(Report.render(st, MCA.compute(st)));
    for (const k of Object.keys(EN)) for (const x of pieces(EN[k])) if (x !== EN.city) assert.ok(!seen.includes(x), `${l} ${k}: ${x}`);
    for (const k of ['tagline', 'purpose', 'adviser', 'living', 'suite', 'place', 'around', 'annexes', 'month', 'newBuild']) {
      for (const x of pieces(TEXTS[l][k].replace(/\u00a0/g, ' ')).slice(0, 1)) assert.ok(seen.includes(x), `${l} ${k}: ${x}`);
    }
  }
});

test('a new valuation has the role of the valuer and the line of the brand in the language of the report', () => {
  for (const l of OTHERS) {
    const st = AppCore.newValuation(DEFAULT_STATE, null, { country: 'DE', lang: l });
    st.meta.reportLang = l;
    assert.equal(I18N.loc(st.meta.advisor.role, l), TEXTS[l].adviser, l);
    assert.equal(I18N.loc(st.brand.tagline, l), TEXTS[l].tagline, l);
    assert.ok(plain(Report.render(st, MCA.compute(st))).includes(TEXTS[l].tagline), l);
  }
});

test('the modules that go with the MCP server find all the modules that they ask for', () => {
  const root = path.join(__dirname, '..');
  const lib = JSON.parse(/^MCP_LIB = (\[.*\])$/m.exec(fs.readFileSync(path.join(root, 'build.py'), 'utf8'))[1]);
  const missing = [];
  for (const f of lib) {
    for (const m of fs.readFileSync(path.join(root, 'src', 'js', f), 'utf8').matchAll(/require\('\.\/([\w-]+\.js)'\)/g)) if (!lib.includes(m[1])) missing.push(`${f} asks for ${m[1]}`);
  }
  assert.deepEqual(missing, []);
});
