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
// "Prepare with your AI": the instruction to copy in any chat, the answer that comes back, the data that enter the valuation.
// The five answers in fixtures/ are real ones, of different services and of two local models, about an invented apartment; the last two
// answer the instruction as it is now.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
global.MCA = require('../src/js/engine.js');
global.I18N = require('../src/js/i18n.js');
global.Taxonomy = require('../src/js/taxonomy.js');
global.AppCore = require('../src/js/appcore.js');
global.Review = require('../src/js/review.js');
global.AITools = require('../src/js/aitools.js');
global.UI_I18N = require('../src/js/ui_i18n.js');
const DEFAULT_STATE = require('../src/js/data.js');
const AIPaste = require('../src/js/aipaste.js');

const answer = (n) => fs.readFileSync(path.join(__dirname, 'fixtures', `chat-answer-${n}.txt`), 'utf8');
const blank = (o) => AppCore.newValuation(DEFAULT_STATE, null, Object.assign({ country: 'IT', purposeCode: 'sale', reportLang: 'it' }, o));
const words = (lang) => (k) => { const v = (UI_I18N[lang] || UI_I18N.en)[k]; return v === undefined ? UI_I18N.en[k] : v; };
const prompt = (st, lang) => AIPaste.prompt({ state: st, t: words(lang || 'it'), lang: lang || 'it', today: '2026-12-23' });
const ok = (text) => { const r = AIPaste.read(text); assert.equal(r.error, undefined, JSON.stringify(r).slice(0, 300)); return r; };
const put = async (st, text) => AIPaste.apply(ok(text), { state: st, lang: 'it' });

// ---------- reading ----------
test('the real answers are read: the property, the rooms, the listings, what is missing', () => {
  for (const [n, rooms] of [[1, 6], [2, 7], [3, 6], [4, 6], [5, 6]]) {
    const r = ok(answer(n));
    assert.equal(r.fields['subject.address'].toLowerCase(), 'via delle magnolie 12');
    assert.equal(Number(r.fields['subject.areaBuilt']), 92);
    assert.equal(r.rooms.length, rooms);
    assert.deepEqual(r.comparables.map((c) => Number(c.price)), [238000, 199000, 255000, 215000, 229000, 262000]);
    assert.ok(r.missing.length >= 3);
    assert.equal(r.cut, false);
  }
});

test('the answer is found with words around it, in more than one block, without a block', () => {
  const a = '{"valesta":1,"fields":{"subject.areaBuilt":80}}';
  const b = '{"comparables":[{"price":100000,"areaBuilt":70}]}';
  for (const text of [a, `Ecco i dati {come richiesto}:\n\n${a}\n\nSe vuoi {altro}, chiedi.`, `\`\`\`json\n${a}\n\`\`\``, `\ufeff${a}\u200b`]) assert.equal(ok(text).fields['subject.areaBuilt'], 80, text);
  const two = ok(`Prima parte:\n\`\`\`json\n${a}\n\`\`\`\nSeconda parte:\n\`\`\`json\n${b}\n\`\`\``);
  assert.deepEqual([two.fields['subject.areaBuilt'], two.comparables.length], [80, 1]);
  assert.equal(ok('Gli annunci: [{"price":100000,"areaBuilt":70},{"price":120000,"areaBuilt":75}]').comparables.length, 2);
  assert.equal(ok(`{"data":${a}}`).fields['subject.areaBuilt'], 80);
});

test('JSON as chats write it: other quotes, commas too many, comments, new lines in a text, words of other languages', () => {
  const r = ok(`{ “valesta”: 1, // la versione
    “fields”: { “subject.address”: “Via Roma 1”, 'subject.municipality': 'Modena', subject.elevator: True, "subject.parking": None,
      "subject.buildingDesc": "Palazzina detta "Il Faro",
di quattro piani", },
    "comparables": [ { "price": 200000, "areaBuilt": 80, "url": "https://annunci.example/1", }, ], /* fine */ }`);
  assert.equal(r.fields['subject.address'], 'Via Roma 1');
  assert.equal(r.fields['subject.municipality'], 'Modena');
  assert.equal(r.fields['subject.elevator'], true);
  assert.ok(!('subject.parking' in r.fields), 'nobody said it');
  assert.equal(r.comparables[0].url, 'https://annunci.example/1');
});

test('numbers with a separator of the thousands are whole amounts, coordinates are not', () => {
  const r = ok('{"valesta":1,"fields":{"subject.lat":44.647,"subject.areaBuilt":92.5},"comparables":[{"price":238.000,"areaBuilt":95},{"price":1.250.000,"areaBuilt":300},{"price":255,000,"areaBuilt":98}]}');
  assert.deepEqual(r.comparables.map((c) => AppCore.parseNum(c.price, true)), [238000, 1250000, 255000]);
  assert.deepEqual([r.fields['subject.lat'], r.fields['subject.areaBuilt']], [44.647, 92.5]);
});

test('what is not an answer is said: nothing, words only, the instruction itself, too much', () => {
  assert.equal(AIPaste.read('  ').error, 'empty');
  assert.equal(AIPaste.read('Certo! Mandami la descrizione dell’immobile.').error, 'none');
  assert.equal(AIPaste.read('{"ciao":1}').error, 'none');
  assert.equal(AIPaste.read('{"valesta":1,"fields":{},"comparables":[]}').error, 'none');
  assert.equal(AIPaste.read(`${answer(1)}${' '.repeat(10)}${'x'.repeat(400000)}`).error, 'long');
  for (const lang of I18N.LANGS) assert.equal(AIPaste.read(prompt(blank(), lang)).error, 'prompt', lang);
});

test('an answer cut in the middle says so and keeps what is complete', () => {
  const whole = answer(1);
  const r = ok(whole.slice(0, whole.indexOf('via Betulla') + 40));
  assert.equal(r.cut, true);
  assert.equal(r.comparables.length, 4, 'the fifth is not complete');
  assert.equal(r.fields['subject.areaBuilt'], 92);
  for (let n = 1; n < whole.length; n += 97) assert.doesNotThrow(() => AIPaste.read(whole.slice(0, n)));
});

test('plain JSON is read as JSON.parse reads it', () => {
  let seed = 7;
  const rnd = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
  const text = () => Array.from({ length: rnd(12) }, () => ['a', 'è', '"', '\\', '\n', ' ', ',', ':', '{', '}', '[', ']', '/', '“', '’', '😀', '\u2028', '0'][rnd(18)]).join('');
  const make = (d) => [() => rnd(100000), () => -rnd(90) / 4, () => rnd(2) === 1, () => null, text, text,
    () => Array.from({ length: rnd(4) }, () => make(d + 1)), () => Object.fromEntries(Array.from({ length: rnd(5) }, (_, i) => [`k${i}${text()}`, make(d + 1)]))][rnd(d > 3 ? 6 : 8)]();
  for (let i = 0; i < 3000; i++) {
    const v = { valesta: 1, x: make(0) };
    const s = JSON.stringify(v, null, rnd(3));
    assert.deepEqual(AIPaste.loose(s, 0).value, JSON.parse(s), s);
  }
});

// ---------- the instruction ----------
test('the instruction asks only for fields that the app takes, with the codes of the app, in every language', () => {
  for (const lang of I18N.LANGS) {
    const p = prompt(blank(), lang);
    assert.doesNotMatch(p, /undefined|null|NaN|\[object|¤/, lang);
    const paths = Array.from(p.matchAll(/"((?:subject|meta|market)\.[\w.]+)"/g), (m) => m[1]);
    assert.ok(paths.length > 20, lang);
    paths.forEach((x) => assert.match(x, AITools.ALLOWED));
    for (const c of Object.keys(MCA.CONDITIONS)) assert.ok(p.includes(c), `${lang} ${c}`);
    for (const c of Object.keys(MCA.SOURCES)) assert.ok(p.includes(c), `${lang} ${c}`);
    assert.ok(p.includes('RES.APARTMENT') && p.includes('2026-12-23') && p.includes('EUR'));
    assert.doesNotMatch(p, /client/i, 'the name of the client is not asked');
  }
  assert.match(prompt(blank({ country: 'PL', reportLang: 'pl' })), /PLN/);
  assert.match(prompt(blank()), /"date": "<giorno in cui l’annuncio è stato visto, o della vendita, YYYY-MM-DD>"/, 'the same day that the report says');
  assert.match(prompt(blank()), /"subject\.buildingDesc": "<solo l’edificio: tipo, piani, parti comuni; non ripetere anno e ascensore>"/, 'the report writes them itself');
});

// ---------- the data that enter ----------
test('the real answers enter a new valuation: nothing refused, six listings that count, a value', async () => {
  for (const n of [1, 2, 3, 4, 5]) {
    const st = blank();
    st.subject.propertyType = { code: 'RES.APARTMENT' };
    const out = await put(st, answer(n));
    assert.deepEqual(out.refused, [], `answer ${n}`);
    assert.equal(out.added.length, 6);
    assert.deepEqual(out.incomplete, []);
    assert.equal(st.subject.condition, 'reformado');
    assert.equal(I18N.loc(st.subject.rooms[1].name, 'it'), 'Cucina abitabile');
    assert.equal(st.meta.visitDate, '2026-12-22');
    const res = MCA.compute(st);
    assert.equal(res.comps.filter((c) => c.include && c.valid).length, 6);
    assert.ok(res.total >= 205000 && res.total <= 235000, `answer ${n}: ${res.total}`);
  }
});

test('names that the app does not have are put right, wrong codes are refused and named', async () => {
  const st = blank();
  const out = await put(st, `{"valesta":1,"fields":{"address":"Via Roma 1","subject.city":"Modena","subject":{"area":88,"year_built":1970},"visitDate":"22/12/2026",
    "subject.condition":"discreto","subject.energyCert":"d","type":"trilocale in condominio","meta":{"client":{"name":"Rossi"}},"subject.colour":"red"},
    "comparables":[{"price":"€ 210.000","area":"85 m²","lift":"sì","condition":"così così","date":"5.12.2026","url":"javascript:alert(1)"}]}`);
  assert.deepEqual([st.subject.address, st.subject.municipality, st.subject.areaBuilt, st.subject.yearBuilt, st.subject.energyCert], ['Via Roma 1', 'Modena', 88, 1970, 'D']);
  assert.equal(st.meta.visitDate, '2026-12-22');
  assert.equal(st.meta.client.name, 'Rossi');
  assert.equal(st.subject.propertyType.code, 'RES.APARTMENT');
  assert.deepEqual(out.refused.map((x) => [x.path, x.value]), [['subject.condition', 'discreto'], ['subject.colour', 'red'], ['comparables.0.condition', 'così così']]);
  const c = st.comparables[0];
  assert.deepEqual([c.price, c.areaBuilt, c.elevator, c.date, c.url], [210000, 85, true, '2026-12-05', '']);
});

test('what is empty, zero or «not stated» is not a datum; the ground floor is', async () => {
  const st = blank();
  await put(st, `{"valesta":1,"fields":{"subject.address":"Via Roma 1","subject.zone":"non indicata","subject.floor":0,"subject.yearBuilt":0,"subject.energyKwh":"","subject.communityFee":0,"subject.terraceM2":0,"subject.orientation":"n/d","subject.garden":null},
    "comparables":[{"price":200000,"areaBuilt":80,"terraceM2":0,"bathrooms":0,"zone":"N/A","floor":0}]}`);
  const s = st.subject;
  assert.deepEqual([s.zone, s.floor, s.yearBuilt, s.energyKwh, s.communityFee, s.terraceM2, s.orientation, s.garden], ['', 0, null, null, null, null, '', null]);
  const c = st.comparables[0];
  assert.deepEqual([c.terraceM2, c.bathrooms, c.zone, c.floor], [null, null, '', 0]);
});

test('rooms that are already there stay: the answer adds and corrects, it does not remove', async () => {
  const st = blank();
  st.subject.rooms = [{ id: 'r1', name: { it: 'Soggiorno' }, m2: 20, l: 5, w: 4 }, { id: 'r2', name: { it: 'Studio' }, m2: 9 }];
  await put(st, '{"valesta":1,"rooms":[{"name":"Bagno","m2":6},{"name":"soggiorno","m2":26},{"name":"Terrazzo"}]}');
  assert.deepEqual(st.subject.rooms.map((r) => [r.id, I18N.loc(r.name, 'it'), r.m2]).slice(0, 2), [['r1', 'Soggiorno', 26], ['r2', 'Studio', 9]]);
  assert.deepEqual(st.subject.rooms.slice(2).map((r) => [I18N.loc(r.name, 'it'), r.m2]), [['Bagno', 6], ['Terrazzo', null]]);
});

test('a listing without price or area enters as incomplete; the same answer twice counts once', async () => {
  const st = blank();
  const text = '{"valesta":1,"comparables":[{"price":200000,"areaBuilt":80,"url":"https://annunci.example/1"},{"address":"Via Verdi 2","areaBuilt":70},{"price":190000,"url":"https://annunci.example/3"},{}]}';
  const out = await put(st, text);
  assert.deepEqual([out.added.length, out.incomplete.length, st.comparables.length], [3, 2, 3]);
  const again = await put(st, text);
  assert.equal(st.comparables.length, 3);
  assert.deepEqual([again.added.length, again.updated.length], [0, 3]);
});

test('an answer writes only the data of the property and of the listings', async () => {
  const st = blank();
  const before = JSON.stringify([st.meta.id, st.aiLog, st.photos, st.brand, st.settings, st.design, st.texts]);
  const out = await put(st, '{"valesta":1,"fields":{"aiLog":[],"meta.id":"x","photos":[1],"brand.name":"Altri","settings.negotiationDefault":0.5,"design.theme":"x","texts.letter":"x","__proto__":{"bad":1},"constructor.prototype.bad":1,"subject.areaBuilt":80},"comparables":[{"price":1,"areaBuilt":1,"kOverride":{"loc":2},"ratings":{"loc":2},"include":false,"__proto__":{"bad":1}}]}');
  assert.equal(JSON.stringify([st.meta.id, st.aiLog, st.photos, st.brand, st.settings, st.design, st.texts]), before);
  assert.equal({}.bad, undefined);
  assert.equal(st.subject.areaBuilt, 80);
  assert.equal(out.refused.length >= 8, true, JSON.stringify(out.refused.map((x) => x.path)));
  assert.deepEqual([st.comparables[0].kOverride, st.comparables[0].ratings.loc, st.comparables[0].include], [undefined, 0, true]);
});

test('the country of the answer decides the currency and the rules', async () => {
  const st = blank();
  await put(st, '{"valesta":1,"fields":{"meta.country":"PL","subject.municipality":"Kraków","subject.areaBuilt":60}}');
  assert.equal(st.meta.country, 'PL');
  assert.equal(Taxonomy.currencyOf(st), 'PLN');
});
