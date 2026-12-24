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
// The report states only what is known: with few data its automatic texts have no holes and claim nothing that nobody entered.
const test = require('node:test');
const assert = require('node:assert/strict');
global.MCA = require('../src/js/engine.js');
global.Charts = require('../src/js/charts.js');
global.ASSETS = require('../src/js/assets.js');
global.I18N = require('../src/js/i18n.js');
global.AppCore = require('../src/js/appcore.js');
global.Review = require('../src/js/review.js');
global.Taxonomy = require('../src/js/taxonomy.js');
const RI = require('../src/js/report_i18n.js');
const DEFAULT_STATE = require('../src/js/data.js');
const Report = require('../src/js/report.js');

const fresh = () => JSON.parse(JSON.stringify(DEFAULT_STATE));
const words = (html) => html.replace(/<(script|style|svg)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&#39;/g, '’').replace(/\s+/g, ' ');
// A new valuation in Modena with what is written in subject and meta, and three comparables without a zone.
function make(lang, subject, meta, code) {
  const c = code || 'RES.APARTMENT';
  const st = AppCore.newValuation(DEFAULT_STATE, fresh(), { country: 'IT', reportLang: lang, purposeCode: 'sale', propertyType: { code: c }, typeLabel: Taxonomy.typeByCode(c).label, address: 'Via delle Magnolie, 12' });
  Object.assign(st.subject, { municipality: 'Modena', province: 'MO', areaBuilt: 92 }, subject);
  Object.assign(st.meta, meta);
  st.comparables = [[219000, 90], [235000, 98], [208000, 85]].map(([price, areaBuilt], i) => AppCore.normalizeComp({ id: `T${i + 1}`, address: `Via di prova, ${i + 1}`, municipality: 'Modena', price, areaBuilt, source: 'portal', date: st.meta.valuationDate }, st));
  return AppCore.validateState(st, DEFAULT_STATE).state;
}
const texts = (st) => { const a = Report.autoTexts(st, MCA.compute(st)); I18N.setCurrency('EUR'); return a; };
const report = (st) => { const h = Report.render(st, MCA.compute(st)); I18N.setCurrency('EUR'); return h; };
const VISIT = { visitDate: '2026-12-22' };

const FULL = { floor: 2, elevator: true, intercom: true, neighbours: 12, communityFee: 75, yearBuilt: 1978, bedrooms: 2, bathrooms: 1, terraceM2: 8, orientation: 'SO', ac: true, heating: true, parking: true, zone: 'San Faustino',
  rooms: [{ name: 'Soggiorno', m2: 28 }, { name: 'Cucina', m2: 12.5 }, { name: 'Bagno', m2: 6 }], condition: 'muy_bueno', buildingDesc: 'facciata intonacata' };

test('no hole in the automatic texts, whatever is missing, in every language', () => {
  const HOLES = [/undefined|NaN|\bnull\b|\[object/, /—\s*[.,;:)\]、。，]/, /\*\*—|[(（]\s*—/, /\(\s*\)|（\s*）/, /\*\*\s*\*\*/, /\.\.|。。/, /[,;:，；]\s*[,;:.，。；]/, / {2,}/, /\s[,.)]/, /[(（]\s/, /^\s|\s$/, /\n{3,}/, /(^|[^\d.,])0[.,]00\b/];
  const one = Object.keys(FULL).map((k) => ({ [k]: FULL[k] }));
  const less = Object.keys(FULL).map((k) => { const o = Object.assign({}, FULL); delete o[k]; return o; });
  for (const lang of I18N.LANGS) {
    const cases = [[{}, {}], [FULL, VISIT], [{ condition: '' }, {}], [{ floor: 0, bathrooms: 1 }, VISIT]].concat(one.map((s) => [s, {}]), less.map((s) => [s, VISIT]),
      ['RES.VILLA', 'OFF.OFFICE_UNIT', 'LND.BUILDABLE_RESIDENTIAL', 'ACC.GARAGE'].flatMap((c) => [[{}, {}, c], [{ yearBuilt: 1990 }, VISIT, c]]));
    for (const [s, m, code] of cases) {
      const a = texts(make(lang, s, m, code));
      for (const [k, v] of Object.entries(a)) for (const h of HOLES) assert.doesNotMatch(v, h, `${lang} ${k} ${code || ''} ${JSON.stringify(s)}`);
    }
  }
});

test('an inspection, a measurement and the absence of defects are stated only with the date of the visit', () => {
  for (const lang of I18N.LANGS) {
    const [no, yes] = [texts(make(lang, FULL, {})), texts(make(lang, FULL, VISIT))];
    const on = I18N.dateLong('2026-12-22', lang).replace(/\.$/, '');
    for (const k of ['letter', 'scope']) { assert.ok(yes[k].includes(on), `${lang} ${k}`); assert.ok(!no[k].includes(on), `${lang} ${k}`); }
    for (const k of ['letter', 'scope', 'hypotheses', 'declaration', 'condition', 'dwelling']) assert.notEqual(no[k], yes[k], `${lang} ${k}`);
    for (const k of ['scope', 'hypotheses', 'declaration']) assert.equal(no[k].split('\n').length, yes[k].split('\n').length, `${lang} ${k}`);
  }
  const said = (lang, re) => Object.entries(texts(make(lang, FULL, {}))).filter(([, v]) => re.test(v)).map(([k]) => k);
  assert.deepEqual(said('it', /sopralluogo (effettuato|e ispezione)|visitat|durante il sopralluogo|patologie/i), []);
  assert.deepEqual(said('en', /inspected|on inspection|inspection was|apparent defects/i), []);
  assert.deepEqual(said('es', /visitad|visitamos|en la visita|durante la visita|patolog/i), []);
  // The rating is a datum of the property. That somebody has seen its certificate is not.
  const energy = (lang) => texts(make(lang, Object.assign({}, FULL, { energyCert: 'B' }), VISIT)).hypotheses.split('\n')[4];
  assert.equal(energy('it'), 'Efficienza energetica: si assume la classe B, indicata nei dati dell’immobile.');
  assert.equal(energy('en'), 'Energy performance: rating B is assumed, as stated in the data of the property.');
  assert.equal(energy('es'), 'Eficiencia energética: se asume la clase B, indicada en los datos del inmueble.');
});

test('with all the data: the building, the property, its condition and the market in plain words', () => {
  const st = make('it', FULL, VISIT);
  st.market = { source: 'Osservatorio', sourceUrl: '', month: 'novembre 2026', cityAvg: 2150, yoy: 0.031, qoq: null, series: [], districts: [], references: [], zoneNote: '', commentary: '' };
  const it = texts(st);
  assert.equal(it.building, 'Edificio condominiale costruito nel 1978, facciata intonacata. È dotato di ascensore e citofono. Il condominio conta 12 unità. Spese condominiali: 75\u00a0€/mese.');
  assert.equal(it.dwelling, 'Abitazione situata al 2º piano, con orientamento sud-ovest. Dispone di 2 camere e 1 bagno. È distribuita in: soggiorno (28,00 m²), cucina (12,50 m²) e bagno (6,00 m²). Spazi esterni: 8,00 m² di balconi e terrazze.\n\nLa superficie utile interna misurata durante il sopralluogo è di **46,50 m²**, che sale a 54,50 m² includendo gli spazi esterni.');
  assert.equal(it.condition, 'Riscontrato durante il sopralluogo: **ottimo stato**, senza patologie apparenti. Impianti: aria condizionata e riscaldamento. Le finiture sono quelle tipiche dell’epoca di costruzione dell’edificio (1978), correttamente mantenute.');
  assert.match(it.market, /^Il prezzo medio di offerta a Modena si attesta su \*\*2\.150\u00a0€\/m²\*\* a novembre 2026, con una variazione del \+3,1% su base annua\.\n\n/);
  const en = texts(make('en', Object.assign({}, FULL, { rooms: [{ name: 'Living room', m2: 28 }] }), VISIT));
  assert.match(en.dwelling, /^Residence on the 2nd floor, facing south-west\. It has 2 bedrooms and 1 bathroom\. It comprises: living room \(28\.00 m²\)\. Outdoor space: /);
});

test('with few data: only what is known', () => {
  const it = texts(make('it', { yearBuilt: 1978 }, {}));
  assert.equal(it.building, 'Edificio condominiale costruito nel 1978.');
  assert.equal(it.dwelling, '');
  assert.equal(it.condition, '');
  assert.equal(texts(make('it', { condition: 'buen_estado' }, {})).condition, 'Conservazione: **buono stato**.');
  assert.ok(!it.market.includes('prezzo medio'));
  assert.equal(texts(make('it', { communityFee: 75 }, {})).building, 'Edificio condominiale. Spese condominiali: 75\u00a0€/mese.');
  assert.equal(texts(make('it', { elevator: false }, {})).building, 'Edificio condominiale. Non è dotato di ascensore.', 'no lift, when somebody said it');
  assert.equal(texts(make('it', { condition: 'a_reformar' }, VISIT)).condition, 'Riscontrato durante il sopralluogo: **da ristrutturare**.', 'to refurbish: no praise of the finishes');
  assert.equal(texts(make('it', { yearBuilt: 1990, elevator: false }, {}, 'RES.VILLA')).building, 'Edificio costruito nel 1990.', 'a villa is not a block of flats');
  assert.equal(texts(make('it', {}, {}, 'OFF.OFFICE_UNIT')).building, '');
  const office = make('it', { parking: true }, {}, 'OFF.OFFICE_UNIT');
  assert.equal(texts(office).annexes, 'La valutazione comprende un posto auto.', 'no value of its own yet');
  office.settings.annex = { parking: 15000, storage: null };
  assert.match(texts(office).annexes, /pertinenze dell’ufficio/);
  assert.match(texts(make('it', {}, {}, 'OFF.OFFICE_UNIT')).letter, /valutazione dell’ufficio situato in/);
  // One comparable: no words on the difference between mean and median.
  for (const lang of I18N.LANGS) {
    const st = make(lang, {}, {});
    const first = () => texts(st).result.split('\n')[0];
    assert.match(first(), /\d{2}/, lang);
    st.comparables[1].include = st.comparables[2].include = false;
    assert.doesNotMatch(first(), /\d{2}/, lang);
  }
  const reason = make('it', {}, {});
  reason.comparables[2].include = false;
  assert.match(texts(reason).sample, /1 (è|sono) documentat/);
  assert.ok(!texts(reason).sample.includes('usato'), 'the reason of an exclusion is the one of the valuer');
});

test('a house is not called a flat, where a flat has a word of its own', () => {
  const FLAT = { de: /\bWohnung\b/, pl: /\b[Ll]okalu? mieszkaln/, cs: /\bbytu?\b/i, hu: /\blakás\b/i, hr: /\bstana?\b/i, ru: /квартир[аы](?![а-я])/i };
  const facts = { bedrooms: 5, bathrooms: 3, orientation: 'S', parking: true, yearBuilt: 1990 };
  const all = (lang, code) => { const st = make(lang, facts, VISIT, code); st.settings.annex = { parking: 15000, storage: null }; return words(report(st)); };
  for (const lang of Object.keys(FLAT)) {
    for (const code of ['RES.VILLA', 'RES.DETACHED_HOUSE']) assert.doesNotMatch(all(lang, code), FLAT[lang], `${lang} ${code}`);
    assert.match(all(lang, 'RES.PENTHOUSE'), FLAT[lang], lang);
    assert.equal(Report.coverTexts(make(lang, facts, {}, 'RES.VILLA')).titleEm, RI[lang].nouns.house.of, lang);
  }
});

test('strengths and weaknesses come from the data, not from habit', () => {
  const pc = (s, m, code, more) => { const st = make('it', s, m, code); if (more) more(st); const a = texts(st); return `${a.pros}\n${a.cons}`; };
  assert.ok(!/piscina/.test(pc({}, {})), 'no comparable has a pool');
  assert.match(pc({ pool: false }, {}, '', (st) => { st.comparables[0].pool = true; }), /piscina/);
  assert.ok(!/ascensore/.test(pc({ floor: 3 }, {})), 'nobody said whether there is a lift');
  assert.match(pc({ floor: 3, elevator: false }, {}), /senza ascensore/);
  assert.ok(!/domanda/.test(pc({ bedrooms: 3, bathrooms: 1 }, {})), 'no claim on the demand');
  assert.match(pc({ bedrooms: 3, bathrooms: 1 }, {}), /3 camere e 1 bagno\./);
  assert.ok(!/esterni|energetic/.test(pc({}, {}, 'LND.BUILDABLE_RESIDENTIAL')), 'a plot of land');
  for (const lang of I18N.LANGS) assert.ok(texts(make(lang, { condition: 'reformado' }, {})).pros.length > 3, lang);
});

test('the purpose of the report follows the code; the text of the valuer stays', () => {
  for (const lang of I18N.LANGS) {
    const seen = new Set(Taxonomy.PURPOSES.map((p) => texts(make(lang, {}, { purposeCode: p.code })).purpose));
    assert.equal(seen.size, Taxonomy.PURPOSES.length, lang);
    assert.deepEqual(Object.keys(RI[lang].purposes).sort(), Taxonomy.PURPOSES.map((p) => p.code).sort(), lang);
    // Outside a sale nothing speaks of marketing the property.
    const [sale, estate] = ['sale', 'inheritance'].map((purposeCode) => texts(make(lang, {}, Object.assign({ purposeCode }, VISIT))).letter);
    assert.ok(estate.length < sale.length - 20, lang);
  }
  assert.equal(texts(make('it', {}, { purposeCode: 'inheritance' })).purpose, 'Stima del valore di mercato dell’immobile. Finalità: successione.');
  assert.equal(texts(make('it', {}, { purposeCode: 'other' })).purpose, 'Stima del valore di mercato dell’immobile.');
  assert.equal(texts(make('it', {}, { purposeCode: 'sale', purpose: 'Perizia per la divisione.' })).purpose, 'Perizia per la divisione.');
  assert.match(texts(fresh()).purpose, /precio de salida|asking price|prezzo di uscita/, 'the example keeps its own');
});

test('the pages leave out the boxes without data', () => {
  const st = make('it', {}, {});
  const h = report(st);
  const t = words(h);
  const T = RI.it;
  assert.ok(!t.includes(T.sections.market[1]), 'no market chapter without market data');
  const head = (x) => x.replace(/^\d+\.\d+ /, '');   // the sub-headings are numbered when the page is made
  const common = `<td>${T.rBuiltCommon.replace(/ \(.*/, '')}</td>`;
  for (const x of [T.environment, T.distances, head(T.s36), head(T.s38), T.marketContext, T.rUseful]) assert.ok(!t.includes(x), x);
  const equipment = `<h3 class="h3">${T.equipment}</h3>`;
  for (const x of [common, equipment, 'class="mini-kpis"']) assert.ok(!h.includes(x), x);
  assert.doesNotMatch(t, /Fonte: ?(,|\.|<|$)/);
  assert.ok(!new RegExp(`${T.visit}: —`).test(t), 'no empty date of the visit');
  const known = make('it', FULL, VISIT);
  Object.assign(known.market, { source: 'Osservatorio', month: 'novembre 2026', cityAvg: 2150 });
  known.subject.areaBuiltCommon = 101;
  const full = report(known);
  for (const x of [common, equipment, 'class="mini-kpis"']) assert.ok(full.includes(x), x);
  const k = words(full);
  for (const x of [T.sections.market[1], head(T.s36), head(T.s38), T.marketContext, T.rUseful]) assert.ok(k.includes(x), x);
  assert.ok(!k.includes(T.trendTitle('Modena')), 'one figure is not a trend');
  // A text of the valuer brings the chapter back.
  st.texts.market = { it: 'Mercato in crescita, poche case in vendita.' };
  assert.ok(words(report(st)).includes('poche case in vendita'));
});

test('the equipment lists what there is; what there is not, only after a visit or when somebody said it', () => {
  const T = RI.it.feats;
  const feats = (s, m) => [...report(make('it', s, m)).matchAll(/<div class="feat (on|off)"><i><\/i>([^<]*)<\/div>/g)].map((x) => `${x[1]} ${x[2]}`);
  assert.deepEqual(feats({}, {}), []);
  assert.deepEqual(feats({ ac: true, elevator: false }, {}), [`off ${T.lift}`, `on ${T.ac}`]);
  assert.deepEqual(feats({ ac: true }, VISIT), [`on ${T.ac}`], 'after a visit too, nobody said the rest');
  // The files of the earlier versions: a "no" there may be only an empty box, and it counts after a visit.
  assert.deepEqual(feats({ ac: true, heating: false }, {}), [`on ${T.ac}`]);
  assert.deepEqual(feats({ ac: true, heating: false }, VISIT), [`on ${T.ac}`, `off ${T.heating}`]);
});

test('the lift of a comparable is unknown until somebody says it', () => {
  const st = make('it', { floor: 2, elevator: true }, {});
  assert.deepEqual(st.comparables.map((c) => c.elevator), [null, null, null]);
  const lift = (s) => [...report(s).matchAll(new RegExp(`<dt>${RI.it.card.lift}</dt><dd>([^<]*)</dd>`, 'g'))].map((x) => x[1]);
  assert.deepEqual(lift(st), [], 'a card has no row for what no listing says');
  st.comparables[0].elevator = false;
  assert.deepEqual(lift(st), [RI.it.no, '—', '—']);
});

test('a new valuation claims no visit, no lift and no view of the street', () => {
  const b = AppCore.blankState(DEFAULT_STATE);
  assert.deepEqual([b.meta.visitDate, b.meta.purpose, b.subject.elevator, b.subject.exterior], ['', '', null, null]);
  const t = words(report(make('it', { floor: 2 }, {})));
  assert.ok(!/interno (con|senza)|senza ascensore/i.test(t));
  // In Spain a flat is exterior or interior, once somebody said which.
  const es = make('es', { floor: 2, exterior: false, elevator: false }, { country: 'ES' });
  assert.match(words(report(es)), /interior sin ascensor/);
});

test('the purpose is stated by its code or by the words of the valuer', () => {
  const level = (m) => { const st = make('it', {}, m); return Review.run(st, MCA.compute(st)).checks.find((c) => c.id === 'report-purpose').level; };
  assert.deepEqual([{ purposeCode: 'inheritance' }, { purposeCode: 'other' }, { purposeCode: 'other', purpose: 'Donazione al figlio.' }].map(level), ['ok', 'warn', 'ok']);
});

test('the quality check says when the visit or the market data are missing', () => {
  const ids = (st) => Review.run(st, MCA.compute(st)).checks.filter((c) => c.level !== 'ok').map((c) => c.id);
  assert.ok(['visit-date', 'market-data'].every((id) => ids(make('it', {}, {})).includes(id)));
  const st = make('it', {}, VISIT);
  Object.assign(st.market, { source: 'Osservatorio', cityAvg: 2150 });
  assert.ok(!ids(st).some((id) => ['visit-date', 'market-data'].includes(id)));
  // The text of the valuer on the market is enough; an average without its source is not.
  const told = make('it', {}, VISIT);
  told.texts.market = { it: 'Mercato in crescita, poche case in vendita.' };
  assert.ok(!ids(told).includes('market-data'));
  Object.assign(st.market, { source: '' });
  assert.ok(ids(st).includes('market-data'));
});

test('the pictures of the rooms say what they show: no code and no number of another heading', () => {
  for (const lang of I18N.LANGS) {
    const h = report(make(lang, FULL, VISIT));
    const said = (h.match(/<title>[^<]*<\/title>|aria-label="[^"]*"/g) || []).join(' ');
    assert.doesNotMatch(said, /=&gt;|=>|\$\{|function/, lang);
    assert.ok(said.includes(RI[lang].programme(RI[lang].nouns.residential).replace(/&/g, '&amp;').replace(/'/g, '&#39;')), `${lang}: the layout is named`);
    const [, number] = /<h3[^>]*>(3\.\d)[^<]*<\/h3>\s*<svg[^>]*segbar|<h3[^>]*>(3\.\d)/.exec(h) || [];
    assert.ok(number !== '3.8' || !/3\.8/.test(said), lang);
    assert.doesNotMatch(said, /\b3\.[89]\b/, `${lang}: a fixed number`);
  }
});

test('Italian joins two words with «ed» before an «e», and Russian writes the unit in its own letters', () => {
  assert.match(texts(make('it', { bedrooms: 5, yearBuilt: 1990 }, {})).result, /5 camere ed edificio del 1990/);
  const ru = report(make('ru', FULL, VISIT));
  assert.ok(ru.includes('м²'));
  assert.ok(!ru.includes('m²'));
});

test('without a number of the report nothing announces one', () => {
  for (const lang of I18N.LANGS) {
    const T = RI[lang];
    const h = report(make(lang, FULL, VISIT));
    assert.ok(!words(h).includes(T.subjectLine('').trim() + ' ·'), lang);
    assert.doesNotMatch(T.subjectLine(''), /[·:.]\s*$|·/, lang);
    assert.match(T.subjectLine('V-7'), /· .*V-7$/, lang);
    assert.doesNotMatch(h, new RegExp(`<strong>${T.ref}\\s*</strong>`), `${lang} cover`);
    assert.ok(!h.includes(`>${T.reference}</span><strong>—`), `${lang} facts`);
    assert.ok(!words(h).includes(`${T.ref} ·`) && !words(h).includes(`${T.ref}  ·`), `${lang} footer`);
  }
  const numbered = words(report(make('it', FULL, { reportNo: 'V-7' })));
  assert.ok(numbered.includes('Rif. V-7 ·') && numbered.includes('mercato · Rif. V-7'));
});

test('the client: no invented role, no address of the property as theirs, the right salutation', () => {
  assert.deepEqual([AppCore.blankState(DEFAULT_STATE).meta.client.name, AppCore.blankState(DEFAULT_STATE).meta.client.role], ['', '']);
  const letter = (lang, name, role) => {
    const st = make(lang, FULL, VISIT);
    st.meta.client = { name, role: role || '' };
    return /<div class="letter">[\s\S]*?<div class="letter-ref">[\s\S]*?<\/div>\s*<p>([^<]*)<\/p>/.exec(report(st))[1].replace(/&#39;/g, '’');
  };
  const to = (st) => (/<div class="letter-to">([\s\S]*?)<\/div>/.exec(report(st)) || ['', ''])[1];
  const st = make('it', FULL, VISIT);
  st.meta.client = { name: 'Sig. Rossi', role: { it: 'Proprietario' } };
  assert.ok(to(st).includes('Sig. Rossi') && to(st).includes('Proprietario') && !to(st).includes('Magnolie'), to(st));
  st.meta.client = { name: '', role: '' };
  assert.equal(to(st), '', 'no addressee without a client');
  assert.deepEqual(['Sig. Rossi', 'signor Rossi', 'Sig. Mario Rossi', 'Sig.ra Anna De Rossi', 'Sig.ra Maria Teresa Bianchi', 'Dott. Paolo Verdi', 'Mario Rossi', 'Rossi S.r.l.', ''].map((n) => letter('it', n)),
    ['Gentile Sig. Rossi,', 'Gentile Sig. Rossi,', 'Gentile Sig. Rossi,', 'Gentile Sig.ra De Rossi,', 'Gentile Sig.ra Maria Teresa Bianchi,', 'Gentile Dott. Paolo Verdi,', 'Gentile Mario Rossi,', 'Gentili Signori,', 'Gentili Signori,']);
  assert.deepEqual(['Mr John Smith', 'Mrs Ann van Dyke', 'Alex Smith', ''].map((n) => letter('en', n)), ['Dear Mr Smith,', 'Dear Ms van Dyke,', 'Dear Alex Smith,', 'Dear Sir or Madam,']);
  assert.deepEqual(['D. Juan García López', 'Dña. Ana Ruiz', ''].map((n) => letter('es', n)), ['Estimado Sr. García:', 'Estimada Sra. Ruiz:', 'Estimados señores:']);
  assert.deepEqual([letter('de', 'Herr Karl Müller'), letter('de', 'Alex Müller'), letter('de', '')], ['Sehr geehrter Herr Müller,', 'Guten Tag Alex Müller,', 'Sehr geehrte Damen und Herren,']);
  assert.deepEqual([letter('fr', 'M. Paul Dupont'), letter('fr', 'Mme Dupont'), letter('fr', 'Dominique Dupont')], ['Monsieur,', 'Madame,', 'Madame, Monsieur,']);
  assert.deepEqual([letter('pl', 'Pan Jan Kowalski'), letter('cs', 'Paní Jana Nováková')], ['Szanowny Panie,', 'Vážená paní,']);
  for (const lang of I18N.LANGS) for (const n of ['', 'Sig. Rossi', 'Mrs Ann Smith', 'Alex Smith', 'Herr Müller']) assert.doesNotMatch(letter(lang, n), /\{|undefined|\s[,:!：]|\s$|\.,/, `${lang} ${n}`);
});

test('the name of the app is no agency: without one the report speaks only of the advisor', () => {
  for (const lang of I18N.LANGS) {
    const st = make(lang, FULL, VISIT);
    st.meta.advisor = { name: 'Anna Neri', role: '' };
    const T = RI[lang];
    const none = report(st);
    // Without its logo, only the pages on the method name the app: it is the software of the calculation.
    const pages = none.split(/(?=<section )/).filter((p) => /^<section /.test(p) && !/data-sections="(method|hypotheses)"/.test(p));
    assert.ok(pages.length > 8, lang);
    const t = pages.map((p) => words(p.replace(/<span class="(wordmark|brand-logo)[\s\S]*?<\/span>/g, ''))).join(' ');
    assert.ok(!t.includes('Valesta'), `${lang}: ${(/.{40}Valesta.{20}/.exec(t) || [])[0]}`);
    assert.equal((none.match(/<div class="sign">/g) || []).length, 1, lang);
    assert.ok(!none.includes(T.stamp), lang);
    const lines = texts(st).declaration.split('\n').length;
    st.meta.office = { name: 'Studio Aurora', license: '123' };
    const h = report(st);
    assert.equal((h.match(/<div class="sign">/g) || []).length, 2, lang);
    assert.ok(h.includes(T.stamp) && words(h).includes('Studio Aurora'), lang);
    assert.equal(texts(st).declaration.split('\n').length, lines + 1, `${lang}: the agency that may sell is declared`);
    assert.ok(texts(st).declaration.includes('Studio Aurora'), lang);
    // The brand of a network counts, when it is not the one of the app.
    st.meta.office = { name: 'Valesta' };
    st.brand = Object.assign({}, st.brand, { name: 'Rete Alfa' });
    assert.ok(words(report(st)).includes('Rete Alfa'), lang);
  }
});

test('nothing in the report calls its own rules a draft', () => {
  for (const lang of I18N.LANGS) {
    const s = RI[lang].stdNational('XX');
    assert.ok(s.includes('XX'), lang);
    assert.doesNotMatch(s, /draft|bozza|borrador|provisoire|Entwurf|rascunho|concept|robocz|návrhu|tervezet|în lucru|nacrt|udkast|utkast|草稿|черновик/i, lang);
  }
});

test('rows and boxes without a value are left out', () => {
  for (const lang of ['it', 'en', 'hu']) {
    const h = report(make(lang, {}, {}));
    const id = /<div class="desc-top">[\s\S]*?<\/table>/.exec(h)[0];
    assert.doesNotMatch(id, /<td>—<\/td>/, lang);
    const tiles = /<div class="kpis"[^>]*>([\s\S]*?)<\/div><\/div>/.exec(h)[0];
    assert.doesNotMatch(tiles, /—/, lang);
  }
  const full = report(make('it', FULL, VISIT));
  assert.equal((/<div class="kpis"[^>]*>[\s\S]*?<div class="sum-grid">/.exec(full)[0].match(/class="kpi"/g) || []).length, 6);
});

test('the words of the valuer on the building close its description', () => {
  for (const lang of I18N.LANGS) {
    const b = texts(make(lang, Object.assign({}, FULL, { buildingDesc: 'Frase del tecnico, con il suo punto.' }), VISIT)).building;
    assert.match(b, /Frase del tecnico, con il suo punto[.。]$/, lang);
  }
});

test('Italian words of an Italian report', () => {
  const st = make('it', Object.assign({}, FULL, { storage: true, galleryM2: 4, areaBuiltCommon: 101 }), VISIT);
  st.settings.annex = { parking: 15000, storage: 3000 };
  const t = words(report(st));
  assert.doesNotMatch(t, /ripostigli|costruit[ai]\b|galleri/i);
  for (const x of ['cantina', 'Superficie lorda', 'veranda']) assert.ok(t.includes(x), x);
});

test('one bedroom is one bedroom', () => {
  const mini = (lang, s) => [.../<div class="mini-kpis">([\s\S]*?)<\/div><\/div>/.exec(report(make(lang, s, {})))[0].matchAll(/<strong>([^<]*)<\/strong><span>([^<]*)</g)].map((x) => `${x[1]} ${x[2]}`);
  assert.deepEqual(mini('it', { bedrooms: 1, bathrooms: 1 }), ['1 camera', '1 bagno']);
  assert.deepEqual(mini('it', { bedrooms: 2, bathrooms: 2 }), ['2 camere', '2 bagni']);
  assert.deepEqual(mini('en', { bedrooms: 1, bathrooms: 1 }), ['1 bedroom', '1 bathroom']);
  assert.deepEqual(mini('de', { bedrooms: 1, bathrooms: 1 }), ['1 Schlafzimmer', '1 Bad']);
  assert.deepEqual(mini('pl', { bedrooms: 1, bathrooms: 1 }), ['1 sypialnia', '1 łazienka']);
  assert.deepEqual(mini('ru', { bedrooms: 1, bathrooms: 1 }), ['1 спальня', '1 санузел']);
});

test('what a listing does not say is unknown: a dash in the report beside what another one says, no difference in the value', () => {
  const st = make('it', Object.assign({}, FULL, { terraceM2: 20 }), VISIT);
  AppCore.applySuggestions(st);
  for (const c of st.comparables) {
    assert.deepEqual(['ac', 'heating', 'pool', 'garden', 'parking', 'storage', 'terraceM2', 'gardenM2', 'condition'].map((k) => c[k]), [null, null, null, null, null, null, null, null, '']);
    assert.deepEqual(['clim', 'common', 'terr', 'cond', 'dist', 'lift'].map((k) => c.ratings[k]), [0, 0, 0, 0, 0, 0], c.id);
  }
  const T = RI.it.card;
  const of = (label) => [...report(st).matchAll(new RegExp(`<dt>${label.replace(/[/]/g, '\\/')}</dt><dd>([^<]*)</dd>`, 'g'))].map((x) => x[1]);
  assert.deepEqual([T.ps, T.pg, T.outdoor, T.state].map(of), [[], [], [], []], 'no listing says it: no row');
  Object.assign(st.comparables[0], { ac: true, heating: true, parking: true, storage: false, terraceM2: 6 });
  AppCore.applySuggestions(st);
  assert.equal(st.comparables[0].ratings.clim, 0, 'both have them');
  assert.equal(st.comparables[0].ratings.terr, 1, 'the comparable states its balcony');
  assert.deepEqual(of(T.ps), [`${RI.it.yes} / ${RI.it.no}`, '—', '—']);
});

test('the card of a comparable: no loose dots and no dash for a distance nobody knows', () => {
  const st = make('it', FULL, VISIT);
  Object.assign(st.comparables[0], { url: 'https://example.com/annuncio/1', sourceName: '', zone: '' });
  Object.assign(st.comparables[1], { url: 'https://example.com/annuncio/2', sourceName: 'Agenzia Blu', zone: 'Centro' });
  const cards = report(st).split('<article class="comp-card').slice(1);
  const foot = cards.map((c) => (/<footer>([^<]*)<\/footer>/.exec(c) || [])[1]);
  assert.deepEqual(foot, ['example.com/annuncio/1', 'Agenzia Blu · example.com/annuncio/2', undefined], 'no foot without a source');
  const under = cards.map((c) => /<div class="cc-t"><strong>[^<]*<\/strong><span>([^<]*)<\/span>/.exec(c)[1]);
  assert.deepEqual(under.slice(0, 2), ['', 'Centro']);
});

test('the glossary explains only the words that this report uses', () => {
  const terms = (st) => [...(/<dl class="glossary">[\s\S]*?<\/dl>/.exec(report(st)) || [''])[0].matchAll(/<dt>([^<]*)<\/dt>/g)].map((x) => x[1]);
  const G = RI.it.glossary.map((g) => g[0]);
  const st = make('it', { floor: 2 }, {});
  st.settings.estimator = 'median';
  st.settings.showListingPrice = false;
  st.comparables.forEach((c) => { c.source = 'registro'; });
  const few = terms(st);
  for (const i of [3, 5, 9, 10, 11]) assert.ok(!few.includes(G[i]), G[i]);
  for (const i of [0, 1, 2, 8]) assert.ok(few.includes(G[i]), G[i]);
  st.settings.estimator = 'weighted';
  st.settings.showListingPrice = true;
  st.subject.parking = true;
  st.comparables[0].source = 'portal';
  Object.assign(st.comparables[1], { include: false, excludeReason: { it: 'Venduta come NPL.' } });
  assert.deepEqual(terms(st), G);
  assert.deepEqual(terms(Object.assign(fresh(), { meta: Object.assign(fresh().meta, { reportLang: 'it' }) })), G, 'the example uses them all');
});

test('a balcony among the rooms is outdoor space: it is named, and it is not usable area', () => {
  const rooms = [{ name: 'Soggiorno', m2: 28 }, { name: 'Camera', m2: 14 }, { name: 'Balcone', m2: 8 }, { name: 'Cantina', m2: 5 }];
  for (const s of [{ rooms }, { rooms, terraceM2: 8 }]) {
    const st = make('it', s, VISIT);
    const a = texts(st);
    assert.equal(a.dwelling, 'È distribuita in: soggiorno (28,00 m²) e camera (14,00 m²). Spazi esterni: balcone (8,00 m²).\n\nLa superficie utile interna misurata durante il sopralluogo è di **42,00 m²**, che sale a 50,00 m² includendo gli spazi esterni.');
    const t = words(report(st));
    assert.match(t, /Balcone 8,00/);
    assert.ok(!/terrazze/.test(/Spazi esterni[^.]*\./.exec(a.dwelling)[0]));
    assert.match(a.cons, /balcone 8 m²/);
  }
  // The area written in the form, when the rooms say nothing of it: a balcony or a terrace, the report does not choose.
  assert.match(texts(make('it', { terraceM2: 8 }, VISIT)).dwelling, /Spazi esterni: 8,00 m² di balconi e terrazze\./);
  assert.match(texts(make('it', { terraceM2: 8, galleryM2: 4 }, VISIT)).dwelling, /Spazi esterni: una veranda di 4,00 m² e 8,00 m² di balconi e terrazze\./);
  for (const lang of I18N.LANGS) {
    const T = RI[lang];
    assert.ok(T.kpiOutdoor('8 m²').includes('8 m²'), lang);
    assert.ok(!T.kpiOutdoor('8 m²').toLowerCase().includes(T.gallery.toLowerCase()), lang);
  }
});

test('the definition of the usable area names the Spanish amendment only in Spain', () => {
  const defs = (st) => (/<div class="callout callout--muted defs">([\s\S]*?)<\/div>/.exec(report(st)) || [])[1];
  for (const lang of I18N.LANGS) {
    const st = make(lang, FULL, VISIT);
    assert.ok(defs(st).length > 200, lang);
    assert.doesNotMatch(defs(st), /2025/, lang);
    AppCore.setCountry(st, 'ES');
    assert.match(defs(st), /2025/, lang);
  }
});

test('no pool and no communal areas: only when somebody said it', () => {
  const said = (subject) => {
    const st = make('it', Object.assign({}, FULL, subject), VISIT);
    st.comparables[0].pool = true;
    return texts(st).cons.includes(RI.it.auto.cons.pool);
  };
  assert.equal(said({}), false, 'nobody knows');
  assert.equal(said({ pool: false }), true);
  assert.equal(said({ pool: false, garden: true }), false, 'there is a garden of the building');
  assert.equal(said({ pool: true }), false);
});

test('without coordinates the comparables have no column of distances and no words on them', () => {
  for (const lang of I18N.LANGS) {
    const T = RI[lang];
    const page = (st) => report(st).split(/(?=<section )/).find((p) => p.includes('<table class="tbl sample">'));
    const cells = (html) => (/<table class="tbl sample">([\s\S]*?)<\/table>/.exec(html)[1].match(/<tr[\s\S]*?<\/tr>/g) || []).map((r) => (r.match(/<t[hd]/g) || []).length);
    const st = make(lang, FULL, VISIT);
    const note = (html) => /<\/table>\s*<p class="note">([^<]*)<\/p>/.exec(html)[1];
    const none = page(st);
    assert.ok(!none.includes(`>${T.th.dist}<`), lang);
    assert.deepEqual([...new Set(cells(none))], [5], lang);
    assert.match(note(none), /[^;；\s][.。]$/, lang);
    Object.assign(st.subject, { lat: 44.647, lon: 10.925 });
    st.comparables.forEach((c, i) => Object.assign(c, { lat: 44.65 + i / 1000, lon: 10.93 }));
    const far = page(st);
    assert.ok(far.includes(`>${T.th.dist}<`), lang);
    assert.deepEqual([...new Set(cells(far))], [6], lang);
    assert.ok(note(far).length > note(none).length + 15 && note(far).startsWith(note(none).slice(0, -1)), `${lang}: ${note(none)} | ${note(far)}`);
  }
});

test('the name of a double room is written in small letters in a sentence', () => {
  const line = (lang, name) => texts(make(lang, { rooms: [{ name, m2: 26 }] }, VISIT)).dwelling;
  assert.match(line('it', 'Ingresso/Soggiorno'), /ingresso\/soggiorno \(26,00/);
  assert.match(line('it', 'WC / Lavanderia'), /WC \/ lavanderia \(26,00/);
  assert.match(line('de', 'Küche/Esszimmer'), /Küche\/Esszimmer \(26,00/);
});

test('the ready chapters are in the language of the report and name only the rules of the country of the property', () => {
  for (const lang of I18N.LANGS) {
    for (const k of ['about', 'planning', 'legal']) {
      const [it, es, ch] = ['IT', 'ES', 'CH'].map((country) => Report.chapter(k, make(lang, {}, { country })));
      for (const x of [it, es, ch]) {
        assert.ok(x.title && x.body.includes('\n- ') || x.body.startsWith('- '), `${lang} ${k}`);
        assert.doesNotMatch(x.title + x.body, /undefined|null|\[object|\$\{/, `${lang} ${k}`);
      }
      assert.doesNotMatch(it.body, /ECO\/805|c[eé]dula|Catastr/i, `${lang} ${k}`);
      if (k === 'planning') { assert.match(es.body, /cédula/, lang); assert.match(it.body, /Stato legittimo/, lang); }
      if (k === 'legal') { assert.match(es.body, /ECO\/805/, lang); assert.match(it.body, /2016\/679/, lang); assert.doesNotMatch(ch.body, /2016\/679/, lang); }
      if (lang !== 'en') assert.notEqual(it.title, Report.chapter(k, make('en', {}, { country: 'IT' })).title, `${lang} ${k}`);
    }
    // The name of the agency, and never that of the app.
    const st = make(lang, {}, {});
    assert.ok(!Report.chapter('about', st).body.includes('Valesta'), lang);
    st.brand = Object.assign({}, st.brand, { name: 'Casa Chiara' });
    assert.ok(Report.chapter('about', st).body.startsWith('**Casa Chiara**'), lang);
  }
  assert.equal(Report.chapter('nothing', make('it', {}, {})), null);
});
