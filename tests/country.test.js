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
// A valuation belongs to its own country and town: nothing of Spain and nothing of the example gets into another one.
const test = require('node:test');
const assert = require('node:assert/strict');
global.MCA = require('../src/js/engine.js');
global.Charts = require('../src/js/charts.js');
global.ASSETS = require('../src/js/assets.js');
global.I18N = require('../src/js/i18n.js');
global.AppCore = require('../src/js/appcore.js');
global.Review = require('../src/js/review.js');
global.Taxonomy = require('../src/js/taxonomy.js');
const DEFAULT_STATE = require('../src/js/data.js');
const Report = require('../src/js/report.js');
const AITools = require('../src/js/aitools.js');

const clone = (o) => JSON.parse(JSON.stringify(o));
const fresh = () => clone(DEFAULT_STATE);
const words = (html) => html.replace(/<(script|style)[\s\S]*?<\/\1>/g, ' ').replace(/data:[a-z]+\/[a-z+.-]+;base64,[A-Za-z0-9+/=]+/g, '').replace(/<[^>]+>/g, ' ').replace(/&#39;/g, '’').replace(/\s+/g, ' ');
const opened = (st) => AppCore.validateState(clone(st), DEFAULT_STATE).state;
const ai = (state, updates) => AITools.execute('update_fields', { updates }, { state, lang: state.meta.reportLang, uiLang: 'it' });

// An apartment in Modena, begun from the example as the start screen does it.
function modena(lang) {
  const st = AppCore.newValuation(DEFAULT_STATE, fresh(), { country: 'IT', reportLang: lang, purposeCode: 'sale', propertyType: { code: 'RES.APARTMENT', description: '' },
    typeLabel: Taxonomy.typeByCode('RES.APARTMENT').label, address: 'Via delle Magnolie, 12' });
  Object.assign(st.subject, { municipality: 'Modena', province: 'MO', zone: 'San Faustino', floor: 2, yearBuilt: 1978, areaBuilt: 92, bedrooms: 2, bathrooms: 1, elevator: true, orientation: 'SO' });
  st.comparables = [[219000, 90], [235000, 98], [208000, 85]].map(([price, areaBuilt], i) => AppCore.normalizeComp({ id: `T${i + 1}`, address: `Via di prova, ${i + 1}`, municipality: 'Modena',
    price, areaBuilt, floor: 2, yearBuilt: 1980, condition: 'buen_estado', source: 'portal', date: st.meta.valuationDate }, st));
  return opened(st);
}

test('a property in Modena: the report has nothing of Spain and nothing of the example, in any language', () => {
  for (const lang of I18N.LANGS) {
    const st = modena(lang);
    const t = words(Report.render(st, MCA.compute(st)));
    // In a Spanish report "Piso" and "Residencial" are the right words; in Portuguese "piso" is a floor.
    const bad = ['ECO/805', 'Banco de Espa', 'Catastro', 'Castelldefels', '(demo)', 'Lluminetes', 'RD 390'].concat(lang === 'es' ? [] : lang === 'pt' ? ['Residencial'] : ['Residencial', 'Piso']);
    for (const w of bad) { const i = t.indexOf(w); assert.ok(i < 0, `${lang}: «${w}» in «${t.slice(Math.max(0, i - 60), i + 60)}»`); }
  }
});

test('the report says where the areas come from: the cadastre only with a cadastral reference', () => {
  for (const lang of I18N.LANGS) {
    const without = modena(lang), known = modena(lang);
    known.subject.cadastralRef = 'Fg. 45 Part. 120 Sub. 7';
    const a = Report.autoTexts(without, MCA.compute(without)), b = Report.autoTexts(known, MCA.compute(known));
    const lines = (x) => x.split('\n').length;
    assert.equal(lines(b.scope) - lines(a.scope), 1, `${lang}: the scope names the cadastre only when it was consulted`);
    assert.notEqual(a.hypotheses.split('\n')[0], b.hypotheses.split('\n')[0], `${lang}: origin of the built area`);
    assert.equal(lines(a.hypotheses), lines(b.hypotheses), lang);
    const T = require('../src/js/report_i18n.js')[lang];
    const row = (st) => words(Report.render(st, MCA.compute(st)));
    assert.ok(row(known).includes(T.rBuilt), `${lang}: ${T.rBuilt}`);
    assert.ok(!row(without).includes(T.rBuilt) && row(without).includes(T.rBuilt.replace(/\s*[(（][^()（）]*[)）]$/, '')), `${lang}: the row without the source`);
  }
});

test('the use of the property follows its type in the language of the report, unless the valuer states it', () => {
  const RI = require('../src/js/report_i18n.js');
  for (const lang of I18N.LANGS) {
    assert.deepEqual(Object.keys(RI[lang].uses).sort(), Taxonomy.CATEGORIES.map((c) => c.id).sort(), lang);
    const st = modena(lang);
    const row = (x) => (Report.render(x, MCA.compute(x)).match(new RegExp(`<th>${RI[lang].idUse}</th><td>([^<]*)</td>`)) || [])[1];
    assert.equal(row(st), RI[lang].uses.residential, lang);
    st.subject.propertyType.code = 'OFF.OFFICE_UNIT';
    assert.equal(row(st), RI[lang].uses.office, lang);
    st.subject.cadastralUse = 'A/2';
    assert.equal(row(st), 'A/2', lang);
  }
  // The type too: the text of the valuer, else the name of the type.
  const type = (x) => (Report.render(x, MCA.compute(x)).match(new RegExp(`<th>${RI[x.meta.reportLang].idType}</th><td>([^<]*)</td>`)) || [])[1];
  const st = modena('it');
  st.subject.type = '';
  assert.equal(type(st), 'Appartamento in condominio');
  st.subject.type = 'Trilocale';
  assert.equal(type(st), RI.it.typeIn('Trilocale'));
  st.subject.type = { en: 'Three-room flat' };
  assert.equal(type(st), 'Appartamento in condominio', 'a text in another language is not mixed in');
  st.subject.propertyType.code = '';
  st.subject.type = '';
  assert.equal(type(st), undefined, 'no row for what nobody stated');
});

test('a new valuation starts without a use and a type of its own', () => {
  const b = AppCore.blankState(DEFAULT_STATE);
  assert.deepEqual([b.subject.cadastralUse, b.subject.type], ['', '']);
});

test('valuations saved with the Spanish words of 1.1 lose them outside Spain; what was written stays', () => {
  const open = (country, use, type) => {
    const s = fresh();
    Object.assign(s.meta, { country });
    Object.assign(s.subject, { cadastralUse: use, type });
    const x = opened(s).subject;
    return [x.cadastralUse, x.type];
  };
  assert.deepEqual(open('IT', 'Residencial', 'Piso'), ['', '']);
  assert.deepEqual(open('IT', { _: 'Residencial', it: 'Abitativo' }, { _: 'Piso', en: 'Apartment' }), [{ it: 'Abitativo' }, { en: 'Apartment' }]);
  assert.deepEqual(open('ES', 'Residencial', 'Piso'), [{ es: 'Residencial' }, { es: 'Piso' }], 'in Spain they are Spanish words');
  assert.deepEqual(open('IT', 'Civile abitazione', 'Trilocale'), ['Civile abitazione', 'Trilocale']);
  assert.deepEqual(opened(DEFAULT_STATE).subject.type, DEFAULT_STATE.subject.type);
});

// ---------- market data ----------
const EMPTY = ['', null, 0, 0, ''];
const seen = (m) => [m.source, m.cityAvg, m.series.length, m.districts.length, m.commentary];
const inModena = () => {
  const st = fresh();
  Object.assign(st.meta, { id: 'vmodena0001', country: 'IT' });
  Object.assign(st.subject, { municipality: 'Modena', address: 'Via Emilia, 3' });
  st.market = { source: 'Osservatorio del mercato', sourceUrl: '', month: 'novembre 2026', cityAvg: 2150, series: [{ m: '2026-11', v: 2150 }], districts: [{ name: 'San Faustino', v: 2300 }], references: [], zoneNote: '', commentary: 'Mercato stabile.' };
  return st;
};

test('the example never lends its market data to a new valuation', () => {
  for (const country of ['ES', 'IT']) assert.deepEqual(seen(AppCore.newValuation(DEFAULT_STATE, fresh(), { country }).market), EMPTY, country);
  assert.deepEqual(seen(AppCore.blankState(DEFAULT_STATE).market), EMPTY);
  assert.deepEqual(seen(AppCore.blankState(DEFAULT_STATE, fresh()).market), EMPTY);
  // Nor does a valuation made with 1.1, which took them from the example.
  const old = fresh();
  Object.assign(old.meta, { id: 'vreal000001' });
  old.subject.address = 'Carrer Major, 3';
  assert.deepEqual(seen(AppCore.newValuation(DEFAULT_STATE, old, { country: 'ES' }).market), EMPTY);
});

test('market data go on loan to the next valuation of the country, and leave when the town is another', () => {
  const next = () => AppCore.newValuation(DEFAULT_STATE, inModena(), { country: 'IT' });
  const same = next();
  assert.equal(same.market.cityAvg, 2150);
  assert.equal(AppCore.settleMarket(same), '', 'no town yet');
  same.subject.municipality = ' MODENA (MO) ';
  assert.equal(AppCore.settleMarket(same), '');
  assert.equal(same.market.cityAvg, 2150);
  const other = opened(next());
  other.subject.municipality = 'Bologna';
  assert.equal(AppCore.settleMarket(other), 'Modena');
  assert.deepEqual(seen(other.market), EMPTY);
  assert.equal(AppCore.settleMarket(other), '', 'said once');
  // The valuer worked on them: they belong to this valuation.
  const mine = next();
  AppCore.ownMarket(mine);
  mine.subject.municipality = 'Bologna';
  assert.equal(AppCore.settleMarket(mine), '');
  assert.equal(mine.market.cityAvg, 2150);
  assert.deepEqual(seen(AppCore.newValuation(DEFAULT_STATE, inModena(), { country: 'CH' }).market), EMPTY, 'another country');
});

test('changing the country: the rounding follows unless it was chosen, data on loan leave, the data of the valuer stay', () => {
  const st = AppCore.newValuation(DEFAULT_STATE, inModena(), { country: 'IT' });
  assert.equal(AppCore.setCountry(st, 'HU'), 'Modena');
  assert.deepEqual([st.meta.country, st.settings.rounding, st.market.cityAvg], ['HU', 100000, null]);
  assert.equal(AppCore.setCountry(st, 'IT'), '');
  assert.equal(st.settings.rounding, 1000);
  st.settings.rounding = 500;
  st.market.cityAvg = 1900;
  AppCore.setCountry(st, 'CZ');
  assert.deepEqual([st.settings.rounding, st.market.cityAvg], [500, 1900]);
  AppCore.setCountry(st, 'Atlantis');
  assert.equal(st.meta.country, 'CZ', 'only a country of the app');
});

test('the quality check says when data of the example are left in a real valuation', () => {
  const check = (st) => Review.run(st, MCA.compute(st)).checks.find((c) => c.id === 'example-data');
  assert.equal(check(fresh()), undefined, 'the example itself');
  const st = fresh();
  st.meta.id = 'vreal000001';
  st.subject.address = 'Carrer Major, 3';
  assert.equal(check(st).level, 'error');
  assert.equal(check(modena('it')), undefined);
});

// ---------- advice ----------
test('the advice on a small sample names the Spanish order only for a property in Spain', () => {
  for (const [country, named] of [['ES', true], ['IT', false]]) {
    const st = modena('it');
    st.meta.country = country;
    const res = MCA.compute(st);
    const w = res.warnings.find((x) => x.code === 'small_sample');
    st.comparables.push(Object.assign(clone(st.comparables[0]), { id: 'T4' }));
    const c = Review.run(st, MCA.compute(st)).checks.find((x) => x.id === 'sample-size');
    for (const o of [w, c.detail]) for (const l of ['it', 'en', 'es', '_tpl']) {
      assert.equal(/ECO\/805/.test(o[l]), named, `${country} ${l}: ${o[l]}`);
      assert.match(o[l], /6/);
    }
  }
});

// ---------- the tools of a connected AI ----------
test('a connected AI sets country, purpose and type by code; a wrong code is refused with the right ones', async () => {
  const st = AppCore.newValuation(DEFAULT_STATE, inModena(), { country: 'ES', reportLang: 'es' });
  let r = await ai(st, [{ path: 'meta.country', value: 'it' }, { path: 'meta.purposeCode', value: 'inheritance' }, { path: 'subject.propertyType.code', value: 'RES.PENTHOUSE' }]);
  assert.equal(r.ok, true, JSON.stringify(r.result));
  assert.deepEqual([st.meta.country, st.meta.purposeCode, st.subject.propertyType.code], ['IT', 'inheritance', 'RES.PENTHOUSE']);
  assert.equal(st.subject.type.it, 'Attico', 'the type of the report follows');
  r = await ai(st, [{ path: 'subject.propertyType', value: { code: 'RES.VILLA', description: 'Villa con giardino' } }]);
  assert.deepEqual([r.ok, st.subject.propertyType, st.subject.type.it], [true, { code: 'RES.VILLA', description: 'Villa con giardino' }, 'Villa']);
  // A text of the valuer stays when the code changes.
  st.subject.type = 'Villa Liberty';
  await ai(st, [{ path: 'subject.propertyType.code', value: 'RES.DETACHED_HOUSE' }]);
  assert.equal(st.subject.type, 'Villa Liberty');
  const before = JSON.stringify(st);
  r = await ai(st, [{ path: 'meta.country', value: 'Atlantide' }, { path: 'meta.purposeCode', value: 'regalo' }, { path: 'subject.propertyType.code', value: 'NOT.A.CODE' }, { path: 'subject.propertyType', value: { code: 'NOT.A.CODE' } },
    { path: 'meta.reportLang', value: 'xx' }, { path: 'subject.condition', value: 'bellissimo' }]);
  assert.equal(JSON.stringify(st), before);
  assert.equal(r.ok, false);
  const why = Object.fromEntries(r.result.rejected.map((x) => [x.path, x.error]));
  assert.match(why['meta.country'], /\bIT\b.*\bPT\b/);
  assert.match(why['meta.purposeCode'], /inheritance/);
  assert.match(why['subject.propertyType.code'], /RES\.APARTMENT.*OFF\.OFFICE_UNIT/);
  assert.match(why['meta.reportLang'], /\bit\b/);
  assert.match(why['subject.condition'], /muy_bueno/);
});

test('in one call the language and the country come first, wherever they are written', async () => {
  const st = AppCore.newValuation(DEFAULT_STATE, fresh(), { country: 'ES', reportLang: 'en' });
  const r = await ai(st, [{ path: 'subject.type', value: 'Appartamento' }, { path: 'market.source', value: 'Osservatorio' }, { path: 'market.cityAvg', value: 2150 }, { path: 'meta.reportLang', value: 'it' }, { path: 'meta.country', value: 'IT' }]);
  assert.equal(r.ok, true);
  assert.deepEqual(r.result.applied, ['meta.reportLang', 'meta.country', 'subject.type', 'market.source', 'market.cityAvg']);
  assert.equal(I18N.loc(st.subject.type, 'it'), 'Appartamento');
  assert.equal(st.market.cityAvg, 2150);
  const two = AppCore.newValuation(DEFAULT_STATE, fresh(), { country: 'IT', reportLang: 'en', propertyType: { code: 'RES.LOFT' }, typeLabel: Taxonomy.typeByCode('RES.LOFT').label });
  await ai(two, [{ path: 'subject.type', value: 'Trilocale' }, { path: 'meta.reportLang', value: 'it' }]);
  assert.equal(two.subject.type.it, 'Trilocale');
  assert.equal(two.subject.type.en, 'Loft');
});

test('market data on loan leave when the AI names another town, and never mix with what it writes', async () => {
  const st = AppCore.newValuation(DEFAULT_STATE, inModena(), { country: 'IT', reportLang: 'it' });
  const r = await ai(st, [{ path: 'subject.municipality', value: 'Bologna' }]);
  assert.match(r.result.note, /Modena/);
  assert.deepEqual(seen(st.market), EMPTY);
  const two = AppCore.newValuation(DEFAULT_STATE, inModena(), { country: 'IT', reportLang: 'it' });
  await ai(two, [{ path: 'market.cityAvg', value: 3100 }]);
  assert.deepEqual(seen(two.market), ['', 3100, 0, 0, ''], 'the town is not known yet: nothing of the other one is left beside the new figure');
  const three = AppCore.newValuation(DEFAULT_STATE, inModena(), { country: 'IT', reportLang: 'it' });
  await ai(three, [{ path: 'market.cityAvg', value: 2200 }, { path: 'subject.municipality', value: 'Modena' }]);
  assert.deepEqual(seen(three.market), ['Osservatorio del mercato', 2200, 1, 1, 'Mercato stabile.'], 'same town: only the figure changes');
});

test('the Spanish cadastre is asked only for a property in Spain', async () => {
  const calls = [];
  const env = (state) => ({ state, lang: 'it', geodata: true, fetch: async (u) => { calls.push(u); throw new Error('offline'); } });
  const st = modena('it');
  Object.assign(st.subject, { lat: 44.65, lon: 10.92 });
  const r = await AITools.execute('cadastre_lookup', {}, env(st));
  assert.equal(r.ok, false);
  assert.match(r.result.error, /Spain/);
  assert.deepEqual(calls, []);
});

test('what the AI reads has the texts in the report language, any of the seventeen, and says when it is the example', async () => {
  const st = fresh();
  st.meta.reportLang = 'fr';
  st.subject.type = { fr: 'Appartement', en: 'Apartment' };
  const r = await AITools.execute('get_valuation', { include: ['subject', 'meta'] }, { state: st, lang: 'fr' });
  assert.equal(r.result.subject.type, 'Appartement');
  assert.match(r.result.example, /project_new|new valuation/);
  assert.equal((await AITools.execute('get_valuation', { include: ['subject'] }, { state: modena('it'), lang: 'it' })).result.example, undefined);
  assert.doesNotMatch(AITools.systemPrompt({ country: 'IT' }), /ECO\/805/);
});
