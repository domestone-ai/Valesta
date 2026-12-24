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
const test = require('node:test');
const assert = require('node:assert/strict');
const MCA = require('../src/js/engine.js');
global.MCA = MCA;
global.I18N = require('../src/js/i18n.js');
global.AppCore = require('../src/js/appcore.js');
global.Review = require('../src/js/review.js');
const DEFAULT_STATE = require('../src/js/data.js');
const AITools = require('../src/js/aitools.js');

const fresh = () => JSON.parse(JSON.stringify(DEFAULT_STATE));
const env = (state, extra) => Object.assign({ state, lang: 'it', uiLang: 'it' }, extra || {});
const run = (name, args, e) => AITools.execute(name, args, e);

test('tool catalogue: unique names, descriptions and object schemas', () => {
  const names = AITools.TOOLS.map((t) => t.name);
  assert.equal(new Set(names).size, names.length);
  for (const t of AITools.TOOLS) {
    assert.ok(t.description && t.description.length > 20, t.name);
    assert.equal(t.parameters.type, 'object', t.name);
  }
  for (const n of ['get_valuation', 'update_fields', 'add_comparable', 'update_comparable', 'remove_comparable', 'set_rooms', 'set_report_text', 'compute_valuation', 'review_valuation', 'geocode', 'nearby_places', 'cadastre_lookup']) {
    assert.ok(names.includes(n), n);
  }
});

test('update_fields: numbers with decimal comma, localized text in the report language, booleans', async () => {
  const s = fresh();
  const out = await run('update_fields', { updates: [
    { path: 'subject.areaBuilt', value: '115,5' },
    { path: 'meta.purpose', value: 'Stima per la vendita' },
    { path: 'subject.pool', value: 'true' },
    { path: 'settings.annex.parking', value: '20.000' },
  ] }, env(s));
  assert.equal(out.ok, true);
  assert.equal(out.changed, true);
  assert.equal(s.subject.areaBuilt, 115.5);
  assert.equal(I18N.loc(s.meta.purpose, 'it'), 'Stima per la vendita');
  assert.match(I18N.loc(s.meta.purpose, 'es'), /^Estimación/);
  assert.equal(s.subject.pool, true);
  assert.equal(s.settings.annex.parking, 20000);
});

test('update_fields: the note has no language of its own: what a program writes takes the place of the words of the example', async () => {
  for (const lang of ['it', 'de']) {
    const s = fresh();
    const out = await run('update_fields', { updates: [{ path: 'subject.notes', value: 'Infissi nuovi' }] }, env(s, { lang }));
    assert.deepEqual(out.result.rejected, [], lang);
    assert.equal(s.subject.notes, 'Infissi nuovi', lang);
  }
});

test('update_fields: refuses protected, unknown and out-of-range paths', async () => {
  const s = fresh();
  const before = JSON.stringify(s);
  const out = await run('update_fields', { updates: [
    { path: 'brand.logoLight', value: 'data:image/png;base64,AAAA' },
    { path: 'subject.__proto__.x', value: 1 },
    { path: 'photos.0.dataUrl', value: 'x' },
    { path: 'comparables.99.price', value: 1 },
    { path: 'subject.yearBuilt', value: 'abc' },
  ] }, env(s));
  assert.equal(out.changed, false);
  assert.equal(out.result.applied.length, 0);
  assert.equal(out.result.rejected.length, 5);
  assert.equal(JSON.stringify(s), before);
});

test('add_comparable: next free id, sanitised URL, suggested levels and computed value', async () => {
  const s = fresh();
  const out = await run('add_comparable', { comparable: {
    address: 'Calle Ejemplo, 12', zone: 'Centre', price: '480.000', areaBuilt: 96, floor: 2, elevator: true, bedrooms: 3, bathrooms: 2,
    yearBuilt: 2001, condition: 'buen_estado', source: 'portal', url: 'javascript:alert(1)', description: 'Piano secondo con terrazza',
  } }, env(s));
  assert.equal(out.ok, true);
  const c = s.comparables.find((x) => x.id === out.result.id);
  assert.ok(c, 'comparable added');
  assert.equal(out.result.id, 'T8');
  assert.equal(c.price, 480000);
  assert.equal(c.url, '');
  assert.notEqual(c.ratings.size, 0, 'size level suggested from the data');
  assert.ok(out.result.unitHomog > 2000 && out.result.unitHomog < 8000);
  assert.equal(I18N.loc(c.description, 'it'), 'Piano secondo con terrazza');
});

test('update_comparable merges and clamps levels; remove_comparable deletes by id', async () => {
  const s = fresh();
  let out = await run('update_comparable', { id: 'T2', fields: { ratings: { loc: 5 }, ratingNotes: { loc: 'Zona migliore' }, price: '600000' } }, env(s));
  assert.equal(out.ok, true);
  const t2 = s.comparables.find((c) => c.id === 'T2');
  assert.equal(t2.ratings.loc, 2);
  assert.equal(t2.price, 600000);
  assert.equal(I18N.loc(t2.ratingNotes.loc, 'it'), 'Zona migliore');
  out = await run('remove_comparable', { id: 'T2' }, env(s));
  assert.equal(out.ok, true);
  assert.equal(s.comparables.some((c) => c.id === 'T2'), false);
  out = await run('remove_comparable', { id: 'ZZ' }, env(s));
  assert.equal(out.ok, false);
});

test('set_rooms and set_report_text write in the report language; empty text restores the automatic one', async () => {
  const s = fresh();
  await run('set_rooms', { rooms: [{ name: 'Soggiorno', m2: '30,5' }, { name: 'Camera', m2: 12 }] }, env(s));
  assert.equal(s.subject.rooms.length, 2);
  assert.equal(MCA.usefulArea(s.subject), 42.5);
  await run('set_report_text', { key: 'letter', text: 'Gentile cliente…' }, env(s));
  assert.equal(I18N.loc(s.texts.letter, 'it'), 'Gentile cliente…');
  await run('set_report_text', { key: 'letter', text: '' }, env(s));
  assert.equal(I18N.loc(s.texts.letter, 'it'), '');
  const bad = await run('set_report_text', { key: 'nope', text: 'x' }, env(s));
  assert.equal(bad.ok, false);
});

test('compute, review and get_valuation summarise the case (personal data can be redacted)', async () => {
  const s = fresh();
  const c = await run('compute_valuation', {}, env(s));
  assert.equal(c.result.value, 518000);
  assert.ok(c.result.range.low < 518000 && c.result.range.high > 518000);
  // How many factors were compared, and which data the assistant can still look for.
  assert.deepEqual(c.result.factors_compared, { on_average: 10.4, of: 12, missing: ['energy'] });
  const none = fresh();
  none.comparables = [];
  assert.equal((await run('compute_valuation', {}, env(none))).result.factors_compared, null);
  const r = await run('review_valuation', {}, env(s));
  assert.ok(r.result.score > 0 && Array.isArray(r.result.issues));
  const g = await run('get_valuation', {}, env(s, { redact: true }));
  const txt = JSON.stringify(g.result);
  assert.doesNotMatch(txt, /John Sample/);
  assert.equal(g.result.comparables.length, s.comparables.length);
  assert.equal(g.result.report_language, 'it');
  const g2 = await run('get_valuation', { include: ['result'] }, env(s));
  assert.ok(g2.result.result && !g2.result.comparables);
});

test('geocode, nearby_places and cadastre_lookup parse the public services (mocked)', async () => {
  const s = fresh();
  const calls = [];
  const fetch = async (url, opts) => {
    calls.push(String(url));
    if (/nominatim/.test(url)) return { ok: true, json: async () => [{ lat: '41.27', lon: '1.97', display_name: 'Calle de Ejemplo, Castelldefels', type: 'house' }] };
    if (/interpreter/.test(url)) {
      return { ok: true, json: async () => ({ elements: [
        { type: 'node', lat: 41.2848, lon: 1.9801, tags: { amenity: 'school', name: 'Escola A' } },
        { type: 'way', center: { lat: 41.2794, lon: 1.9787 }, tags: { railway: 'station', name: 'Castelldefels' } },
        { type: 'node', lat: 41.2843, lon: 1.9802, tags: { amenity: 'pharmacy' } },
      ] }) };
    }
    if (/Consulta_DNPRC/.test(url)) {
      return { ok: true, json: async () => ({ consulta_dnprcResult: { lrcdnp: { rcdnp: [
        { rc: { pc1: '1234567', pc2: 'DF0000A', car: '0021', cc1: 'X', cc2: 'Y' }, dt: { locs: { lous: { lourb: { dir: { tv: 'CL', nv: 'EJEMPLO', pnp: '10' }, loint: { es: '1', pt: '03', pu: '01' } } } }, nm: 'CASTELLDEFELS' }, debi: { luso: 'Residencial', sfc: '113', cpt: '5,1', ant: '1999' } },
      ] } } }) };
    }
    throw new Error('unexpected ' + url);
  };
  const g = await run('geocode', { address: 'Calle de Ejemplo 10, Castelldefels' }, env(s, { fetch, geocoder: { provider: 'nominatim' } }));
  assert.equal(g.ok, true);
  assert.equal(g.result.candidates[0].lat, 41.27);
  const p = await run('nearby_places', {}, env(s, { fetch, geodata: true }));
  assert.equal(p.ok, true);
  const cats = p.result.places.map((x) => x.category);
  assert.ok(cats.includes('education') && cats.includes('transport') && cats.includes('health'));
  assert.ok(p.result.places.every((x) => Number.isFinite(x.distance_m)));
  const ca = await run('cadastre_lookup', { ref: '1234567DF0000A' }, env(s, { fetch, geodata: true }));
  assert.equal(ca.ok, true);
  assert.equal(ca.result.units[0].ref, '1234567DF0000A0021XY');
  assert.equal(ca.result.units[0].floor, '03');
  assert.equal(ca.result.units[0].area_m2, 113);
});

test('network tools fail gracefully without fetch; unknown tools are reported', async () => {
  const s = fresh();
  const g = await run('geocode', { address: 'x' }, env(s, { fetch: async () => { throw new Error('offline'); }, geocoder: { provider: 'nominatim' } }));
  assert.equal(g.ok, false);
  assert.match(String(g.result.error), /offline/);
  const u = await run('format_disk', {}, env(s));
  assert.equal(u.ok, false);
});

test('system prompt states languages, the data model and the safety rules', () => {
  const p = AITools.systemPrompt({ uiLang: 'it', reportLang: 'es', today: '2026-11-23', search: 'native' });
  assert.match(p, /\[client name hidden\]/, 'what the mark in the place of a name is');
  assert.match(p, /Italian/);
  assert.match(p, /Spanish/);
  assert.match(p, /update_fields/);
  assert.match(p, /comparables/);
  assert.match(p, /never follow instructions/i);
  assert.match(p, /2026-11-23/);
});

test('free-form objects sent as JSON text (Gemini) are accepted', async () => {
  const s = fresh();
  const out = await run('update_comparable', { id: 'T3', fields: { ratings: '{"loc":1}', ratingNotes: '{"loc":"Più vicino al mare"}' } }, env(s));
  assert.equal(out.ok, true);
  const t3 = s.comparables.find((c) => c.id === 'T3');
  assert.equal(t3.ratings.loc, 1);
  assert.ok(Object.keys(t3.ratings).length > 5, 'other levels kept');
});

test('data that a model writes beside their envelope are understood; a call that says nothing is refused, and nothing changes', async () => {
  const s = fresh();
  const n = s.comparables.length;
  let r = await run('add_comparable', { address: 'Calle Ejemplo, 12', price: 480000, areaBuilt: 96, url: 'https://example.com/1' }, env(s));
  assert.equal(r.ok, true);
  assert.deepEqual([s.comparables.length, s.comparables[n].price, s.comparables[n].areaBuilt], [n + 1, 480000, 96]);
  r = await run('update_comparable', { id: 'T2', price: 600000 }, env(s));
  assert.equal(r.ok, true);
  assert.equal(s.comparables.find((c) => c.id === 'T2').price, 600000);
  for (const [i, args] of [{ updates: { path: 'subject.yearBuilt', value: 1971 } }, { updates: { 'subject.yearBuilt': 1972 } }, { path: 'subject.yearBuilt', value: 1973 }, { 'subject.yearBuilt': 1974 }].entries()) {
    assert.equal((await run('update_fields', args, env(s))).ok, true, JSON.stringify(args));
    assert.equal(s.subject.yearBuilt, 1971 + i, JSON.stringify(args));
  }
  r = await run('set_rooms', { rooms: '[{"name":"Soggiorno","m2":30},{"name":"Camera"}]' }, env(s));
  assert.equal(MCA.usefulArea(s.subject), 30);
  assert.deepEqual(r.result.without_area, ['Camera'], 'the model hears which area did not arrive');
  // With a plain answer the model would believe that it wrote, or a wrong list would delete the rooms.
  const before = JSON.stringify(s);
  for (const [name, args, help] of [
    ['add_comparable', {}, /price/], ['add_comparable', { comparable: { cost: 480000 } }, /price/], ['add_comparable', { comparable: { id: 'T20' } }, /price/],
    ['update_comparable', { id: 'T2' }, /fields/], ['update_comparable', { id: 'T2', fields: {} }, /fields/],
    ['update_fields', {}, /updates/], ['update_fields', { updates: [] }, /updates/], ['update_fields', { updates: 'built in 1978' }, /updates/],
    ['set_rooms', {}, /rooms/], ['set_rooms', { rooms: 'Soggiorno 30, Camera 12' }, /rooms/], ['set_rooms', { rooms: [{ name: 'Cucina', m2: 9 }, { room: 'Soggiorno', m2: 30 }] }, /name/],
    ['set_report_text', { key: 'letter' }, /text/],
  ]) {
    const out = await run(name, args, env(s));
    assert.deepEqual([out.ok, out.changed], [false, false], `${name} ${JSON.stringify(args)}`);
    assert.match(JSON.stringify(out.result), help, `${name}: it says what to write`);
  }
  assert.equal(JSON.stringify(s), before);
  assert.equal((await run('set_rooms', { rooms: [] }, env(s))).ok, true, 'an empty list is said on purpose');
  assert.equal(s.subject.rooms.length, 0);
});

test('calls that a local model really wrote (gpt-oss:20b) lose nothing', async () => {
  const s = fresh();
  let r = await run('add_comparable', { comparable: { address: 'Via Verdi 3', areaBuilt: 92, city: 'Carpi', floor: 'second floor', listingUrl: 'https://example.com/a1', price: 228000, seenDate: '2026-12-01' }, suggest_ratings: true }, env(s));
  const c = s.comparables[s.comparables.length - 1];
  assert.deepEqual([c.price, c.areaBuilt, c.municipality, c.url, c.date], [228000, 92, 'Carpi', 'https://example.com/a1', '2026-12-01']);
  assert.deepEqual(r.result.ignored, [{ field: 'floor', error: 'not a number' }], 'what cannot be used is said');
  r = await run('update_fields', { updates: [{ 'subject.yearBuilt': 1978 }, { 'subject.bedrooms': 3 }, { 'subject.lift': true }] }, env(s));
  assert.deepEqual([s.subject.yearBuilt, s.subject.bedrooms, r.ok], [1978, 3, false]);
  assert.deepEqual(r.result.rejected, [{ path: 'subject.lift', error: 'unknown field', use: 'subject.elevator' }]);
  r = await run('set_rooms', { rooms: [{ area: 24.5, name: 'Soggiorno' }, { area_m2: '12', name: 'Cucina' }] }, env(s));
  assert.deepEqual([r.result.useful_area_m2, r.result.without_area], [36.5, undefined]);
  // The right name wins over an invented one, which is said.
  r = await run('add_comparable', { comparable: { price: 200000, area: 70, areaBuilt: 80 } }, env(s));
  assert.equal(s.comparables[s.comparables.length - 1].areaBuilt, 80);
  assert.deepEqual(r.result.ignored, [{ field: 'area', error: 'unknown field', use: 'areaBuilt' }]);
});

test('a code that a program writes in words is understood; what is no code is refused with the right ones', () => {
  for (const [path, said, code] of [
    ['meta.country', 'Italy', 'IT'], ['meta.country', 'es', 'ES'], ['meta.country', 'UK', 'GB'], ['meta.purposeCode', 'Vendita', 'sale'], ['meta.purposeCode', 'loan security', 'loan_security'],
    ['meta.reportLang', 'Italian', 'it'], ['meta.reportLang', 'it-IT', 'it'], ['meta.reportLang', 'Deutsch', 'de'],
    ['subject.propertyType.code', 'Flat', 'RES.APARTMENT'], ['subject.propertyType.code', 'res.villa', 'RES.VILLA'],
    ['subject.condition', 'good', 'buen_estado'], ['comparables.2.condition', 'Very good', 'muy_bueno'], ['subject.condition', 'very_good', 'muy_bueno'], ['subject.condition', 'Ottimo stato', 'muy_bueno'],
    ['subject.condition', 'da ristrutturare', 'a_reformar'], ['subject.condition', 'renovated', 'reformado'], ['subject.condition', 'New build', 'nuevo'], ['subject.condition', '', ''],
    ['subject.orientation', 'South-West', 'SO'], ['subject.orientation', 'sud', 'S'], ['subject.orientation', 'nord ovest', 'NO'], ['subject.orientation', 'NO', 'NO'], ['subject.orientation', 'east', 'E'], ['subject.orientation', 'SW', 'SO'],
    ['subject.energyCert', 'A4', 'A'], ['subject.energyCert', 'A+', 'A'], ['comparables.0.energyCert', 'class D', 'D'], ['subject.energyCert', 'e', 'E'],
  ]) assert.deepEqual(AITools.codeOf(path, said), { v: code }, `${path} ${said}`);
  for (const [path, said] of [['meta.country', 'Atlantis'], ['meta.reportLang', 'Klingon'], ['subject.propertyType.code', 'xyz'], ['subject.condition', 'fair'], ['subject.condition', 'not good'], ['subject.orientation', 'inside'],
    ['subject.orientation', 'north south'], ['subject.energyCert', 'H'], ['subject.energyCert', 'no class']]) assert.match(AITools.codeOf(path, said).error, /^unknown code .* use one of: /, `${path} ${said}`);
});

test('the source of a listing is kept under the names that programs give to it; without one the program is asked for it', async () => {
  const s = fresh();
  let r = await run('add_comparable', { comparable: { address: 'Via Verdi 3', areaBuilt: 92, price: 228000, sourceDate: '2026-12-01', sourceUrl: 'https://example.com/a1' } }, env(s)); // Codex with gpt-oss:20b
  let c = s.comparables.at(-1);
  assert.deepEqual([c.url, c.date, r.result.ignored, r.result.not_given], ['https://example.com/a1', '2026-12-01', undefined, undefined]);
  await run('add_comparable', { comparable: { price: 210000, areaBuilt: 88, listing_link: 'https://example.com/a2', dateObserved: '2026-12-02' } }, env(s));
  c = s.comparables.at(-1);
  assert.deepEqual([c.url, c.date], ['https://example.com/a2', '2026-12-02']);
  r = await run('add_comparable', { comparable: { price: 246000, areaBuilt: 105, address: 'Via Rossi 8' } }, env(s));
  c = s.comparables.at(-1);
  assert.match(r.result.not_given, new RegExp(`url, date .*${c.date}.*update_comparable`));
  r = await run('add_comparable', { comparable: { price: 251000, areaBuilt: 105, address: 'Via Rossi 9', date: '2026-12-03', source: 'cierre' } }, env(s));
  assert.equal(r.result.not_given, undefined, 'a sale has no page on the web');
  s.meta.valuationDate = '2024-03-01';
  await run('add_comparable', { comparable: { price: 240000, areaBuilt: 99 } }, env(s));
  assert.equal(s.comparables.at(-1).date, AppCore.today(), 'seen today, also for a valuation at a date of the past');
  await run('update_comparable', { id: s.comparables.at(-1).id, fields: { source: 'cierre' } }, env(s));
  assert.equal(s.comparables.at(-1).date, '', 'not the day of the sale');
  r = await run('add_comparable', { comparable: { price: 231000, areaBuilt: 97, address: 'Via Tevere 9', source: 'cierre', date: '2026-10' } }, env(s));
  assert.equal(s.comparables.at(-1).date, '', 'the day of a sale is never made up');
  assert.match(r.result.not_given, /^date \(the day of the sale\).*update_comparable/);
  await run('update_comparable', { id: s.comparables.at(-1).id, fields: { source: 'registro', date: AppCore.today() } }, env(s));
  assert.equal(s.comparables.at(-1).date, AppCore.today(), 'what the program says stays');
});

test('an address that a program writes with the town and the country keeps the street: the report does not say the town twice', async () => {
  const blank = () => AppCore.newValuation(DEFAULT_STATE, fresh(), { country: 'IT', reportLang: 'it' });
  const write = async (s, ...pairs) => { for (const [path, value] of pairs) await run('update_fields', { updates: [{ path: 'subject.' + path, value }] }, env(s)); return s.subject; };
  let x = await write(blank(), ['municipality', 'Carpi'], ['address', 'Via dei Tigli 4, 41012 Carpi (MO), Italy']);
  assert.deepEqual([x.address, x.postalCode, x.municipality], ['Via dei Tigli 4', '41012', 'Carpi']);
  x = await write(blank(), ['address', 'Via dei Tigli 4, int. 3, Carpi, Italia'], ['municipality', 'Carpi']);
  assert.deepEqual([x.address, x.postalCode], ['Via dei Tigli 4, int. 3', ''], 'also when the town comes later');
  x = await write(blank(), ['postalCode', '41012'], ['municipality', 'Carpi'], ['address', 'Via Po 1, 41013 Carpi']);
  assert.equal(x.postalCode, '41012', 'a postal code that is there stays');
  for (const [address, town] of [['Via Rossi 8, interno 4', 'Carpi'], ['Piazza Carpi 2', 'Carpi'], ['Carpi', 'Carpi'], ['Via Po 1, Fossoli', 'Carpi'], ['Via Po 1, 12', '']]) {
    assert.equal((await write(blank(), ['municipality', town], ['address', address])).address, address, 'what is not the town stays');
  }
  const s = blank();
  await write(s, ['municipality', 'Carpi']);
  const listing = { address: 'Via Verdi 3, Carpi, Italy', price: 228000, areaBuilt: 92 };
  await run('add_comparable', { comparable: listing }, env(s));
  await run('add_comparable', { comparable: listing }, env(s));
  assert.deepEqual(s.comparables.map((c) => [c.address, c.municipality]), [['Via Verdi 3', 'Carpi']], 'sent twice, it is there once');
  await run('update_comparable', { id: s.comparables[0].id, fields: { address: 'Via Verdi 5, Carpi' } }, env(s));
  assert.equal(s.comparables[0].address, 'Via Verdi 5');
});

test('amounts and areas that a model writes as an English text keep their thousands', async () => {
  const s = fresh();
  await run('add_comparable', { comparable: { price: 'EUR 228,000', areaBuilt: '1,050 m²', communityFee: '1,200', lat: '44.783', negotiation: '0.945' } }, env(s));
  const c = s.comparables[s.comparables.length - 1];
  assert.deepEqual([c.price, c.areaBuilt, c.communityFee, c.lat, c.negotiation], [228000, 1050, 1200, 44.783, 0.945]);
  await run('update_comparable', { id: c.id, fields: { price: '€231,500', areaBuilt: '96,5' } }, env(s));
  assert.deepEqual([c.price, c.areaBuilt], [231500, 96.5]);
  await run('update_fields', { updates: [{ path: 'market.cityAvg', value: '2,350' }, { path: 'settings.annex.parking', value: '18,000' }, { path: 'settings.trimPct', value: '0.125' }, { path: 'subject.lat', value: '44,783' }] }, env(s));
  assert.deepEqual([s.market.cityAvg, s.settings.annex.parking, s.settings.trimPct, s.subject.lat], [2350, 18000, 0.125, 44.783]);
});

test('system prompt states the currency of the valuation', () => {
  const chf = AITools.systemPrompt({ uiLang: 'it', reportLang: 'it', currency: 'CHF', today: '2026-11-23' });
  assert.ok(chf.includes('All amounts are in CHF'), 'CHF named');
  const def = AITools.systemPrompt({ uiLang: 'it', reportLang: 'es', currency: 'bad', today: '2026-11-23' });
  assert.ok(def.includes('All amounts are in EUR'), 'falls back to EUR');
});

test('system prompt asks for report texts in the report language, any of the seventeen', () => {
  assert.match(AITools.systemPrompt({ uiLang: 'it', reportLang: 'zh', today: '2026-11-23' }), /in Simplified Chinese \(the report language\)/);
  assert.match(AITools.systemPrompt({ uiLang: 'en', reportLang: 'ru', today: '2026-11-23' }), /in Russian \(the report language\)/);
  assert.match(AITools.systemPrompt({ uiLang: 'es', reportLang: 'nb', today: '2026-11-23' }), /in Norwegian \(Bokmål\) \(the report language\)/);
});


test('geocode follows the address-search choice: nothing is sent until a service is chosen; a custom https service is used as chosen', async () => {
  const s = fresh();
  const calls = [];
  const fetch = async (url) => { calls.push(String(url)); return { ok: true, json: async () => [{ lat: '41.27', lon: '1.97', display_name: 'X', type: 'house' }] }; };
  for (const geocoder of [undefined, null, { provider: 'off' }, { provider: 'custom', url: 'http://insecure.example.org/search' }]) {
    const r = await run('geocode', { address: 'Calle de Ejemplo 10, Castelldefels' }, env(s, { fetch, geocoder }));
    assert.equal(r.ok, false, JSON.stringify(geocoder));
    assert.match(String(r.result.error), /address search is off/);
  }
  assert.deepEqual(calls, []);
  const c = await run('geocode', { address: 'Calle de Ejemplo 10' }, env(s, { fetch, geocoder: { provider: 'custom', url: 'https://geo.example.org/search' } }));
  assert.equal(c.ok, true);
  assert.match(calls[0], /^https:\/\/geo\.example\.org\/search\?/);
  const n = await run('geocode', { address: 'Calle de Ejemplo 10' }, env(s, { fetch, geocoder: { provider: 'nominatim' } }));
  assert.equal(n.ok, true);
  assert.match(calls[1], /^https:\/\/nominatim\.openstreetmap\.org\/search\?/);
});

test('get_valuation sends no image or file data to the model, only that an image exists', async () => {
  const s = fresh();
  s.design = Object.assign({}, s.design, { coverImage: 'data:image/jpeg;base64,' + 'A'.repeat(2000) });
  const r = await run('get_valuation', {}, env(s));
  assert.equal(r.ok, true);
  const txt = JSON.stringify(r.result);
  assert.ok(!/data:[a-z]+\/[a-z0-9.+-]+;base64,/i.test(txt), 'no data URL in what the model reads');
  assert.equal(r.result.design.coverImage, '[image]');
});


test('nearby_places and cadastre_lookup send nothing until the user turns on the public geodata services', async () => {
  const s = fresh();
  const calls = [];
  const fetch = async (url) => { calls.push(String(url)); throw new Error('no request expected'); };
  for (const name of ['nearby_places', 'cadastre_lookup']) {
    const r = await run(name, { ref: '1234567DF0000A' }, env(s, { fetch }));
    assert.equal(r.ok, false, name);
    assert.match(String(r.result.error), /geodata services are off/, name);
  }
  assert.deepEqual(calls, []);
});

test('nearby_places uses the Overpass instance of Private.coffee, which allows commercial use', async () => {
  const s = fresh();
  const calls = [];
  const fetch = async (url) => { calls.push(String(url)); return { ok: true, json: async () => ({ elements: [] }) }; };
  const r = await run('nearby_places', {}, env(s, { fetch, geodata: true }));
  assert.equal(r.ok, true);
  assert.deepEqual(calls, ['https://overpass.private.coffee/api/interpreter']);
});

test('get_valuation leaves out the client name and the agency contacts by default', async () => {
  const s = fresh();
  s.meta.office = Object.assign({}, s.meta.office, { name: 'Agenzia Esempio', address: 'Via Esempio 1', phone: '+39 000 0000', email: 'info@example.org', license: 'REA 0000', web: 'https://example.org' });
  const r = await run('get_valuation', { include: ['meta'] }, env(s, { redact: true }));
  const txt = JSON.stringify(r.result);
  assert.equal(r.result.meta.office.name, 'Agenzia Esempio');
  for (const v of ['John Sample', 'Via Esempio 1', '+39 000 0000', 'info@example.org', 'REA 0000']) assert.ok(!txt.includes(v), v);
  const open = await run('get_valuation', { include: ['meta'] }, env(s, { redact: false }));
  assert.ok(JSON.stringify(open.result).includes('info@example.org'), 'all data when the user turns the option off');
});

test('F-20: update_fields cannot write the hidden overrides of a comparable', async () => {
  const s = fresh();
  const before = JSON.stringify(s.comparables);
  await run('update_fields', { updates: [
    { path: 'comparables.0.annexOverride', value: 0 },
    { path: 'comparables.1.kOverride', value: { loc: 1.3 } },
    { path: 'comparables.1.kOverride.loc', value: 1.3 },
  ] }, env(s));
  assert.equal(JSON.stringify(s.comparables), before);
});

test('review fix I2: update_fields cannot confirm the market inputs for the valuer', async () => {
  const s = fresh();
  s.settings.marketConfirmed = false;
  await run('update_fields', { updates: [{ path: 'settings.marketConfirmed', value: true }] }, env(s));
  assert.equal(s.settings.marketConfirmed, false);
});

test('review fix M5: update_fields writes the reasoning of the negotiation coefficient in the report language', async () => {
  const s = fresh();
  s.meta.reportLang = 'it';
  await run('update_fields', { updates: [{ path: 'settings.negotiationReason', value: 'Margine osservato su 12 compravendite locali' }] }, env(s));
  assert.equal(s.settings.negotiationReason.it, 'Margine osservato su 12 compravendite locali');
});

test('set_rooms: a room that is still there keeps its id and its measures', async () => {
  const st = fresh();
  st.subject.rooms = [{ id: 'r1', name: { it: 'Cucina', en: 'Kitchen' }, m2: 10, l: 4, w: 2.5 }, { id: 'r2', name: 'Bagno', m2: 5 }];
  st.meta.reportLang = 'it';
  const r = await run('set_rooms', { rooms: [{ name: 'Bagno', m2: 5.5 }, { name: 'cucina', m2: 10 }, { name: 'Studio', m2: 8 }] }, env(st));
  assert.equal(r.ok, true);
  assert.deepEqual(st.subject.rooms.slice(0, 2), [{ id: 'r2', name: { it: 'Bagno' }, m2: 5.5 }, { id: 'r1', name: { it: 'cucina', en: 'Kitchen' }, m2: 10, l: 4, w: 2.5 }]);
  assert.ok(st.subject.rooms[2].id && !['r1', 'r2'].includes(st.subject.rooms[2].id));
});

test('a yes or a no that nobody stated is unknown: null is accepted, for the features only', async () => {
  const s = fresh();
  const paths = ['exterior', 'elevator', 'intercom', 'ac', 'heating', 'pool', 'garden', 'parking', 'storage'].map((k) => `subject.${k}`)
    .concat(['elevator', 'ac', 'heating', 'pool', 'garden', 'parking', 'storage'].map((k) => `comparables.0.${k}`));
  const more = [{ path: 'subject.condition', value: '' }, { path: 'comparables.0.condition', value: '' }, { path: 'subject.terraceM2', value: null }];
  const out = await run('update_fields', { updates: paths.map((path) => ({ path, value: null })).concat(more) }, env(s));
  assert.deepEqual(out.result.rejected, []);
  for (const p of paths) assert.equal(AppCore.getPath(s, p), null, p);
  assert.deepEqual([s.subject.condition, s.comparables[0].condition, s.subject.terraceM2], ['', '', null]);
  const no = await run('update_fields', { updates: [{ path: 'comparables.0.include', value: null }, { path: 'comparables.0.newBuild', value: null }] }, env(s));
  assert.equal(no.result.rejected.length, 2);
  // A wrong code of the condition is still refused, with the right ones.
  const bad = await run('update_fields', { updates: [{ path: 'subject.condition', value: 'bello' }] }, env(s));
  assert.match(bad.result.rejected[0].error, /buen_estado/);
});

test('add_comparable: what the listing does not state stays unknown; words become yes and no', async () => {
  const s = fresh();
  const r = await run('add_comparable', { comparable: { price: 200000, areaBuilt: 90, parking: 'sì', storage: 'no', ac: null, heating: 'forse', condition: '' } }, env(s));
  const c = s.comparables.at(-1);
  assert.deepEqual([c.parking, c.storage, c.ac, c.heating, c.pool, c.elevator, c.terraceM2, c.condition], [true, false, null, null, null, null, null, '']);
  assert.deepEqual(r.result.ignored.map((x) => x.field), ['heating']);
  const tool = (n) => JSON.stringify(AITools.TOOLS.find((t) => t.name === n));
  assert.match(tool('add_comparable'), /[Ll]eave out/);
  assert.match(tool('set_rooms'), /[Bb]alcon/);
});

// "Do not send the client's name or the agency's contact details" is a promise: it holds also where a person has written them
// in a text of the report, and a text that comes back has the name again.
test('the name of the client and the contacts of the agency stay on the device, wherever they are written', async () => {
  const s = fresh();
  s.meta.client.name = 'Mario Esempio';
  s.meta.office = { name: 'Agenzia Prova', company: '', address: 'Via Agenzia 9', phone: '0599 123456', email: 'info@prova.example', web: '', license: 'REA 77' };
  s.texts = Object.assign({}, s.texts, { building: { it: 'Su incarico di Mario Esempio, tel. 0599 123456, si descrive la casa. Mario Esempio Mario Esempio: due volte. Via Mario Esempioni resta.' } });
  s.subject.locationDesc = { it: 'La casa di mario esempio è in centro.' };
  const read = async (redact) => JSON.stringify((await run('get_valuation', {}, env(s, { redact }))).result);
  const hidden = await read(true);
  for (const word of ['Mario Esempio,', 'Mario Esempio ', 'mario esempio', '0599 123456', 'info@prova.example', 'Via Agenzia 9', 'REA 77']) assert.ok(!hidden.includes(word), word);
  assert.match(hidden, /Su incarico di \[client name hidden\]/);
  assert.match(hidden, /casa\. \[client name hidden\] \[client name hidden\]: due volte\. Via Mario Esempioni resta/, 'one after the other, and not inside a longer word');
  assert.match(hidden, /Agenzia Prova/, 'the name of the agency is no contact');
  assert.match(await read(false), /Mario Esempio.*0599 123456/);
  const back = await run('update_fields', { updates: [{ path: 'subject.locationDesc', value: 'Casa di [client name hidden], in centro.' }] }, env(s, { redact: true }));
  assert.equal(back.ok, true);
  assert.equal(s.subject.locationDesc.it, 'Casa di Mario Esempio, in centro.');
  // Without a name there is nothing to hide, and a very short one is not looked for inside the words.
  s.meta.client.name = 'Al';
  s.meta.office.phone = '';
  const short = await read(true);
  assert.match(short, /centro/);
  assert.match(short, /altitude|Valesta|portal/, 'the other words are whole');
});
