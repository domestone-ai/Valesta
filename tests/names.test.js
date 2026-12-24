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
// A model that uses a name the app does not know must hear it, with the right name: otherwise it believes that the datum is saved.
// Found on 23 December 2026 with a local model through MCP: "areaCommercial", "energyClass" and "city" were answered with "applied".
const test = require('node:test');
const assert = require('node:assert/strict');
const MCA = require('../src/js/engine.js');
global.MCA = MCA;
global.I18N = require('../src/js/i18n.js');
global.AppCore = require('../src/js/appcore.js');
global.Review = require('../src/js/review.js');
const DEFAULT_STATE = require('../src/js/data.js');
const AITools = require('../src/js/aitools.js');

const blank = () => AppCore.blankState(DEFAULT_STATE, JSON.parse(JSON.stringify(DEFAULT_STATE)));
const env = (state) => ({ state, lang: 'it', uiLang: 'it' });
const run = (name, args, e) => AITools.execute(name, args, e);

test('update_fields refuses a name the app does not know and gives the right one', async () => {
  const st = blank();
  const r = await run('update_fields', { updates: [
    { path: 'subject.city', value: 'Modena' }, { path: 'subject.energyClass', value: 'D' }, { path: 'subject.hasElevator', value: true },
    { path: 'subject.balconyArea', value: 8 }, { path: 'subject.areaBuilt', value: 92 }, { path: 'market.averagePrice', value: 2300 }, { path: 'subject.colour', value: 'red' },
  ] }, env(st));
  assert.equal(r.ok, false);
  assert.deepEqual(r.result.applied, ['subject.areaBuilt']);
  const use = Object.fromEntries(r.result.rejected.map((x) => [x.path, x.use]));
  assert.equal(use['subject.city'], 'subject.municipality');
  assert.equal(use['subject.energyClass'], 'subject.energyCert');
  assert.equal(use['subject.hasElevator'], 'subject.elevator');
  assert.equal(use['subject.balconyArea'], 'subject.terraceM2');
  assert.equal(use['market.averagePrice'], 'market.cityAvg');
  const none = r.result.rejected.find((x) => x.path === 'subject.colour');
  assert.equal(none.use, undefined);
  assert.match(none.error, /unknown field/);
  assert.ok(r.result.known.subject.includes('municipality'), 'the list of the right names comes with the refusal');
  assert.equal(st.subject.city, undefined, 'nothing is saved under an unknown name');
  // A name that every JavaScript object has is unknown too.
  for (const name of ['constructor', 'toString', 'valueOf']) {
    const odd = await run('update_fields', { updates: [{ path: `subject.${name}`, value: 1 }] }, env(st));
    assert.equal(odd.ok, false, name);
    assert.equal(typeof odd.result.rejected[0].error, 'string', name);
    const listing = await run('add_comparable', { comparable: { price: 1, areaBuilt: 1, [name]: 1 } }, env(blank()));
    assert.equal(typeof listing.result.ignored[0].error, 'string', name);
  }
});

test('update_fields accepts every field of the property, the market, the settings and the design', async () => {
  const st = blank();
  const skip = new Set(['rooms', 'pois', 'propertyType']);
  for (const k of Object.keys(AppCore.BLANK_SUBJECT).filter((x) => !skip.has(x)).concat(['locationDesc', 'environmentDesc', 'buildingDesc', 'annexDesc', 'newBuild', 'gardenM2', 'areaUseful'])) {
    const r = await run('update_fields', { updates: [{ path: 'subject.' + k, value: k === 'condition' ? 'reformado' : null }] }, env(st));
    assert.ok(!r.result.rejected.some((x) => /unknown field/.test(x.error)), 'subject.' + k);
  }
  for (const part of ['market', 'settings', 'design']) for (const k of Object.keys(DEFAULT_STATE[part])) {
    const r = await run('update_fields', { updates: [{ path: `${part}.${k}`, value: null }] }, env(blank()));
    assert.ok(!r.result.rejected.some((x) => /unknown field/.test(x.error)), `${part}.${k}`);
  }
});

test('add_comparable takes the names that models invent, and says what it did not use and what is missing for the calculation', async () => {
  const st = blank();
  const r = await run('add_comparable', { comparable: { address: 'Via Campione 3', price: 238000, areaCommercial: 95, energyClass: 'D', hasGarage: true, yearRenovated: 2017 } }, env(st));
  assert.equal(r.result.valid, true);
  assert.deepEqual([st.comparables[0].areaBuilt, st.comparables[0].energyCert, st.comparables[0].parking], [95, 'D', true]);
  assert.deepEqual(r.result.ignored.map((x) => x.field), ['yearRenovated']);
  assert.match(r.result.ignored[0].error, /condition/);
  const half = await run('add_comparable', { comparable: { address: 'Via Prova 5', price: 210000 } }, env(st));
  assert.equal(half.result.valid, false);
  assert.deepEqual(half.result.missing, ['areaBuilt']);
  assert.match(half.result.note, new RegExp(half.result.id));
  const fix = await run('update_comparable', { id: half.result.id, fields: { areaCommercial: 95 } }, env(st));
  assert.equal(fix.result.rejected[0].use, 'areaBuilt');
  const good = await run('add_comparable', { comparable: { address: 'Via Modello 18', price: 199000, areaBuilt: 90 } }, env(st));
  assert.equal(good.result.valid, true);
  assert.equal(good.result.ignored, undefined);
  assert.equal(good.result.missing, undefined);
});

test('compute_valuation without a value tells the model not to state one', async () => {
  const st = blank();
  const r = await run('compute_valuation', {}, env(st));
  assert.equal(r.result.value, null);
  assert.match(r.result.note, /no value/i);
  assert.match(r.result.note, /do not state/i);
  // The usable area alone: the model hears which area the value needs, and that it is a choice of the person.
  const net = blank();
  await run('update_fields', { updates: [{ path: 'subject.areaUseful', value: 91 }] }, env(net));
  for (const [price, areaBuilt] of [[238000, 95], [199000, 90], [255000, 98]]) await run('add_comparable', { comparable: { price, areaBuilt } }, env(net));
  const asked = await run('compute_valuation', {}, env(net));
  assert.match(asked.result.missing, /subject\.areaBuilt.*settings\.areaBasis.*ask/);
  await run('update_fields', { updates: [{ path: 'settings.areaBasis', value: 'useful' }] }, env(net));
  const usable = await run('compute_valuation', {}, env(net));
  assert.ok(usable.result.value > 0);
  assert.equal(usable.result.missing, undefined);
  await run('update_fields', { updates: [{ path: 'subject.areaBuilt', value: 92 }] }, env(st));
  for (const [price, areaBuilt] of [[238000, 95], [199000, 90], [255000, 98]]) await run('add_comparable', { comparable: { price, areaBuilt } }, env(st));
  const v = await run('compute_valuation', {}, env(st));
  assert.ok(v.result.value > 0);
  assert.equal(v.result.note, undefined);
});

test('add_comparable: the same listing sent again is updated, not counted twice', async () => {
  // A model that reads "ignored" often sends the whole listing again: in a trial one flat was saved four times and counted three.
  const st = blank();
  const add = (c) => run('add_comparable', { comparable: c }, env(st));
  await add({ id: 'ANN1', price: 238000, subject: { areaBuilt: 95 } });
  const again = await add({ id: 'ANN1', price: 238000, areaBuilt: 95, propertyTypeCode: 'RES.APARTMENT' });
  assert.equal(st.comparables.length, 1);
  assert.equal(again.result.id, 'ANN1');
  assert.equal(again.result.updated, true);
  assert.equal(again.result.valid, true);
  await add({ price: 238000, areaBuilt: 95, floor: 3 });
  assert.equal(st.comparables.length, 1, 'same price, same area, no other address');
  assert.equal(st.comparables[0].floor, 3);
  await add({ url: 'https://annunci.example/2', price: 199000, areaBuilt: 90 });
  await add({ url: 'https://annunci.example/2', price: 195000, areaBuilt: 90 });
  assert.equal(st.comparables.length, 2, 'the same address on the web is the same listing');
  assert.equal(st.comparables[1].price, 195000);
  const other = await add({ id: 'ANN1', address: 'Via Saggio 7', price: 255000, areaBuilt: 98 });
  assert.equal(st.comparables.length, 3, 'an id in use with another price is another listing');
  assert.notEqual(other.result.id, 'ANN1');
  await add({ address: 'Via Bozza 24', price: 255000, areaBuilt: 98 });
  assert.equal(st.comparables.length, 4, 'same price and area at another address: two listings');
});

test('a date is kept in one form, whatever the way it is written; what is not a date is refused', async () => {
  const st = blank();
  for (const [given, kept] of [['2026-12-22', '2026-12-22'], ['22/12/2026', '2026-12-22'], ['5.1.2026', '2026-01-05'], ['12/22/2026', '2026-12-22'], ['2026-12-22T10:30:00Z', '2026-12-22'], ['', '']]) {
    const r = await run('update_fields', { updates: [{ path: 'meta.visitDate', value: given }] }, env(st));
    assert.equal(r.ok, true, given);
    assert.equal(st.meta.visitDate, kept, given);
  }
  st.meta.visitDate = '2026-12-01';
  for (const given of ['22 dicembre', '31/02/2026', '2026-13-01']) {
    const r = await run('update_fields', { updates: [{ path: 'meta.visitDate', value: given }] }, env(st));
    assert.equal(r.ok, false, given);
    assert.match(r.result.rejected[0].error, /YYYY-MM-DD/);
  }
  assert.equal(st.meta.visitDate, '2026-12-01', 'the date that was there stays');
  const good = await run('add_comparable', { comparable: { price: 200000, areaBuilt: 80, date: '2/12/2026' } }, env(st));
  assert.equal(st.comparables.find((c) => c.id === good.result.id).date, '2026-12-02');
  const odd = await run('add_comparable', { comparable: { price: 210000, areaBuilt: 81, date: 'ieri' } }, env(st));
  assert.deepEqual(odd.result.ignored.map((x) => x.field), ['date']);
  assert.match(st.comparables.find((c) => c.id === odd.result.id).date, /^\d{4}-\d{2}-\d{2}$/);
});
