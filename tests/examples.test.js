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
// The example of each language: the invented flat in Modena for Italian, the invented flat in Castelldefels for the others.
const test = require('node:test');
const assert = require('node:assert/strict');
const MCA = (global.MCA = require('../src/js/engine.js'));
const I18N = (global.I18N = require('../src/js/i18n.js'));
const DEFAULT_STATE = require('../src/js/data.js');
const AppCore = (global.AppCore = require('../src/js/appcore.js'));
global.Charts = require('../src/js/charts.js');
global.ASSETS = require('../src/js/assets.js');
const Report = require('../src/js/report.js');
const Review = require('../src/js/review.js');

const clone = (x) => JSON.parse(JSON.stringify(x));
const all = ['it', 'en'].map((lang) => [lang, AppCore.exampleFor(lang)]);
const text = (html) => html.replace(/<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');

test('example: the Italian one for Italian, the other one for every other language', () => {
  assert.equal(AppCore.exampleFor('it').subject.municipality, 'Modena');
  for (const l of I18N.LANGS.filter((x) => x !== 'it')) assert.equal(AppCore.exampleFor(l).subject.municipality, 'Castelldefels', l);
  const [a, b] = ['it', 'en'].map((l) => AppCore.exampleFor(l));
  assert.notEqual(a.meta.id, b.meta.id);
  assert.ok([a, b].every((x) => /^v[a-z0-9]{8,}$/.test(x.meta.id) && AppCore.isExampleId(x.meta.id)));
  assert.equal(AppCore.isExampleId('vabcdefgh12'), false);
  a.subject.address = 'changed';
  assert.notEqual(AppCore.exampleFor('it').subject.address, 'changed', 'a copy each time');
});

test('example: what is written in it has its words in more than one language; only names are the same in all of them', () => {
  const NAMES = /(?:^|\.)(?:address|zone|municipality|region|name|company|fontHead|fontBody)$/;
  for (const [lang, ex] of all) {
    const alone = [];
    (function walk(o, at) {
      if (typeof o === 'string') { if (/\p{L}{2,}[\s,]+\p{L}{2,}/u.test(o) && !NAMES.test(at) && !/^(?:data|https?):/.test(o)) alone.push(`${at}: ${o}`); return; }
      if (!o || typeof o !== 'object' || (typeof o.en === 'string' && typeof o.it === 'string')) return;
      for (const [k, v] of Object.entries(o)) walk(v, at ? `${at}.${k}` : k);
    })({ meta: ex.meta, subject: ex.subject, comparables: ex.comparables, market: ex.market, texts: ex.texts, photos: ex.photos }, '');
    assert.deepEqual(alone, [], lang);
  }
  // The first example is for sixteen languages: its addresses have no word of explanation in one of them.
  for (const c of AppCore.exampleFor('en').comparables) assert.doesNotMatch(c.address, /[()]/);
});

test('example: both are known as examples, and lend nothing to a new valuation', () => {
  for (const [lang, ex] of all) {
    assert.equal(AppCore.isExample(ex), true, lang);
    const st = AppCore.newValuation(DEFAULT_STATE, clone(ex), { country: ex.meta.country });
    assert.equal(AppCore.isExample(st), false);
    assert.deepEqual([st.meta.advisor.name, st.meta.client.name, st.market.source, st.market.cityAvg, st.comparables.length], ['', '', '', null, 0], lang);
  }
  assert.equal(AppCore.isExample(AppCore.blankState(DEFAULT_STATE)), false);
});

test('the starting settings are the same in every language, whatever example was open; what the person changed there goes on', () => {
  const start = AppCore.newValuation(DEFAULT_STATE, null, { country: 'IT' }).settings;
  assert.equal(start.negotiationDefault, 0.94);
  for (const lang of I18N.LANGS) {
    const st = AppCore.newValuation(DEFAULT_STATE, AppCore.exampleFor(lang), { country: 'IT' });
    assert.deepEqual(st.settings, start, lang);
    assert.deepEqual(st.factors, DEFAULT_STATE.factors, lang);
  }
  const tried = AppCore.exampleFor('it');
  Object.assign(tried.settings, { estimator: 'median', negotiationDefault: 0.97 });
  const own = AppCore.newValuation(DEFAULT_STATE, tried, { country: 'IT' });
  assert.deepEqual(own.settings, Object.assign({}, start, { estimator: 'median', negotiationDefault: 0.97 }));
  // One's own valuation gives its settings to the next one, also a number that an example has too.
  own.settings.negotiationDefault = 0.95;
  assert.equal(AppCore.newValuation(DEFAULT_STATE, own, { country: 'IT' }).settings.negotiationDefault, 0.95);
});

for (const [lang, ex] of all) {
  test(`example ${lang}: complete, with a value that the comparables support`, () => {
    const v = AppCore.validateState(clone(ex), DEFAULT_STATE);
    assert.equal(v.ok, true);
    const st = v.state;
    const r = MCA.compute(st);
    assert.ok(r.total > 0 && r.rangeLow < r.total && r.total < r.rangeHigh);
    assert.ok(r.stats.n >= 6, String(r.stats.n));
    assert.ok(r.comps.some((c) => !c.include), 'one listing that is left out, with the reason');
    assert.notEqual(r.quality, 'baja');
    const review = Review.run(st, r);
    assert.deepEqual(review.checks.filter((c) => c.level === 'error').map((c) => c.id), []);
    assert.ok(st.comparables.every((c) => /\(demo\)/.test(I18N.loc(c.sourceName, 'en')) && !c.url), 'the listings say that they are invented');
    assert.ok(AppCore.isDemo(st.market.source));
    // Every text of the example is written in the three languages of its author.
    const missing = [];
    (function walk(o, path) {
      if (!o || typeof o !== 'object') return;
      const keys = Object.keys(o);
      if (!Array.isArray(o) && keys.length && keys.every((k) => k === '_' || I18N.LANGS.includes(k))) { for (const l of ['it', 'en', 'es']) if (!String(o[l] || '').trim()) missing.push(`${path}.${l}`); return; }
      keys.forEach((k) => walk(o[k], `${path}.${k}`));
    })({ meta: ex.meta, subject: ex.subject, settings: ex.settings, comparables: ex.comparables, market: ex.market, checks: ex.checks }, '');
    assert.deepEqual(missing, []);
  });

  test(`example ${lang}: the report in every language`, () => {
    for (const l of I18N.LANGS) {
      const st = clone(ex);
      st.meta.reportLang = l;
      const html = Report.render(st, MCA.compute(st)).replace(/data:[a-z]+\/[a-z+.-]+;base64,[A-Za-z0-9+/=]+/g, 'DATA');
      assert.doesNotMatch(html, /NaN|undefined|Infinity|\[object Object\]/, l);
      assert.ok((html.match(/class="page/g) || []).length > 10, l);
    }
  });
}

test('example it: Italian from the first to the last page, with nothing of the other example', () => {
  const st = clone(EXAMPLE_IT);
  assert.deepEqual([st.meta.country, st.meta.reportLang], ['IT', 'it']);
  const pages = Report.render(st, MCA.compute(st)).split(/(?=<section class="page)/);
  assert.match(text(pages.join(' ')), /Via delle Magnolie 12/);
  assert.doesNotMatch(text(pages.join(' ')), /Castelldefels|Baix Llobregat|Catastro|Orden ECO|Barcelona|Barcellona/);
  // The titles of the works in the list of the sources stay in their own language.
  const own = pages.filter((p) => !/^<section class="page[^>]*data-sections="hypotheses"/.test(p));
  assert.ok(own.length > 12);
  assert.doesNotMatch(text(own.join(' ')), /\b(the|with|and|of)\b/);
});

test('example it: the levels follow the data, apart from those with a reason', () => {
  const st = AppCore.validateState(clone(EXAMPLE_IT), DEFAULT_STATE).state;
  assert.equal(AppCore.followData(st), 0, 'they are those of its data');
  assert.ok(st.comparables.some((c) => Object.keys(c.ratingNotes).length), 'some are explained');
  st.subject.condition = 'a_reformar';
  assert.ok(AppCore.followData(st) > 3);
});
