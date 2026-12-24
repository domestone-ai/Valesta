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
// A report with few data says what is known and nothing more: no town, proximity, layout or judgement that nobody gave, no
// empty column, row, card, heading or page.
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
const ITALIAN = require('../src/js/data_it.js');
const Report = require('../src/js/report.js');

const clone = (x) => JSON.parse(JSON.stringify(x));
const SIX = [[205000, 88], [231000, 97], [189000, 84], [219000, 90], [242000, 101], [198000, 86]];
// The least that gives a value: address, town, area, and comparables with a price and an area.
// o: n (how many comparables), comps (more data of each: an object or a function of its index), subject, meta, settings, code, address.
function few(lang, o) {
  const { n = 6, comps = {}, subject = {}, meta = {}, settings = {}, code = 'RES.APARTMENT', address = 'Via dei Tigli 4' } = o || {};
  const st = AppCore.newValuation(DEFAULT_STATE, clone(DEFAULT_STATE), { country: 'IT', reportLang: lang, purposeCode: 'sale', propertyType: { code }, typeLabel: Taxonomy.typeByCode(code).label, address });
  Object.assign(st.subject, { municipality: 'Modena', areaBuilt: 92 }, subject);
  Object.assign(st.meta, { valuationDate: '2026-12-23', reportDate: '2026-12-23' }, meta);
  Object.assign(st.settings, settings);
  st.comparables = [];
  SIX.slice(0, n).forEach(([price, areaBuilt], i) => {
    const c = AppCore.newComparable(st);
    st.comparables.push(Object.assign(c, { price, areaBuilt, date: '2026-12-23' }, typeof comps === 'function' ? comps(i) : comps));
  });
  AppCore.followData(st);
  return AppCore.validateState(st, DEFAULT_STATE).state;
}
const texts = (st) => { const a = Report.autoTexts(st, MCA.compute(st)); I18N.setCurrency('EUR'); return a; };
const report = (st) => { const h = Report.render(st, MCA.compute(st)); I18N.setCurrency('EUR'); return h; };
const words = (html) => html.replace(/<(script|style|svg)[\s\S]*?<\/\1>/g, ' ').replace(/<span class="nw">([^<]*)<\/span>/g, '$1').replace(/<\/(strong|b|em)>(?=[\s]*[,.;:，。；：])/g, '').replace(/<[^>]+>/g, ' ').replace(/&#39;/g, '’').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const pages = (html) => html.split(/(?=<section )/).filter((p) => p.startsWith('<section '));
const sections = (p) => /data-sections="([^"]*)"/.exec(p)[1].split(' ');
const page = (html, id) => pages(html).filter((p) => sections(p).includes(id)).join('\n');
const cells = (row, tag) => [...row.matchAll(new RegExp(`<${tag}[ >][\\s\\S]*?</${tag}>`, 'g'))].map((m) => words(m[0]));
const table = (html, cls) => (new RegExp(`<table class="tbl[^"]*\\b${cls}\\b[\\s\\S]*?</table>`).exec(html) || [''])[0];
const heads = (tbl) => cells((/<thead>[\s\S]*?<\/thead>/.exec(tbl) || [''])[0], 'th');
const rows = (tbl) => [...tbl.matchAll(/<tr[ >][\s\S]*?<\/tr>/g)].map((m) => cells(m[0], 'td')).filter((r) => r.length);
const ALL = I18N.LANGS;
const HOLES = [/undefined|NaN|\bnull\b|\[object/, /—\s*[.,;:)\]、。，]/, /\*\*—|[(（]\s*—/, /\(\s*\)|（\s*）/, /\*\*\s*\*\*/, /\.\.|。。/, /[,;:，；]\s*[,;:.，。；]/, / {2,}/, /\s[,.)]/, /[(（]\s/, /^\s|\s$/, /\n{3,}/, /(^|[^\d.,])0[.,]00\b/];
const noHole = (text, note) => HOLES.forEach((h) => assert.doesNotMatch(text, h, note));
// More data for each comparable: where it is, its rooms, all that a good listing says.
const PLACE = (i) => ({ address: `Via di prova ${i + 1}`, zone: i % 2 ? 'Buon Pastore' : 'San Faustino' });
const LISTING = (i) => Object.assign(PLACE(i), { bedrooms: 2, bathrooms: 1, floor: i % 4, elevator: i > 1, yearBuilt: 1970 + i, condition: 'buen_estado', parking: i > 2, storage: i === 0 });
const HOME = { zone: 'Crocetta', bedrooms: 2, bathrooms: 1, floor: 2, elevator: true, yearBuilt: 1978, condition: 'buen_estado', energyCert: 'D' };

// A home valued at a date of the past, as for an inheritance, with listings of today.
test('the day on which the listings were seen comes from the listings, never from the date of the valuation', () => {
  const past = (lang, comps) => few(lang, { n: 3, comps: (i) => ({ address: `Via di prova ${i + 1}`, ...comps(i) }), meta: { valuationDate: '2024-03-01' } });
  const it = (comps) => {
    const st = past('it', comps);
    const said = (x) => (/consultazione:? ([^)<]*)/.exec(x) || ['', ''])[1];
    const t = texts(st);
    const h = page(report(st), 'hypotheses');
    return { sample: said(t.sample), survey: said(t.scope), sources: said(h), each: rows(table(h, 'sources')).map((r) => r[0].replace(/^T\d · Via di prova \d ?/, '')) };
  };
  assert.deepEqual(it(() => ({ date: '2026-12-02' })), { sample: 'del 2 dicembre 2026', survey: 'del 2 dicembre 2026', sources: '2 dicembre 2026', each: ['', '', ''] });
  assert.deepEqual(it((i) => ({ date: `2026-12-0${4 - i}` })), { sample: '', survey: '', sources: '', each: ['4 dicembre 2026', '3 dicembre 2026', '2 dicembre 2026'] }, 'more days');
  assert.deepEqual(it((i) => (i ? { sourceName: 'Portale', date: '2026-12-02' } : { source: 'cierre', date: '2024-02-10' })), { sample: '', survey: '', sources: '', each: ['10 febbraio 2024', 'Portale · 2 dicembre 2026', 'Portale · 2 dicembre 2026'] }, 'the date of a sale is that of its deed');
  assert.deepEqual(it(() => ({ source: 'cierre', date: '2024-02-10' })), { sample: '', survey: '', sources: '', each: ['10 febbraio 2024', '10 febbraio 2024', '10 febbraio 2024'] }, 'sales of one day');
  assert.deepEqual(it(() => ({ date: '' })), { sample: '', survey: '', sources: '', each: ['', '', ''] }, 'nobody said it');
  assert.deepEqual(it((i) => ({ sourceName: 'Portale', date: i ? '2026-12-02' : 'ieri' })), { sample: '', survey: '', sources: '', each: ['Portale', 'Portale · 2 dicembre 2026', 'Portale · 2 dicembre 2026'] }, 'not a day');
  assert.deepEqual(it(() => ({ sourceName: 'Portale', date: 'ieri' })), { sample: '', survey: '', sources: '', each: ['Portale', 'Portale', 'Portale'] }, 'not a day, for all');
  for (const lang of ALL) { const t = texts(past(lang, (i) => ({ date: `2026-12-0${i + 1}` }))); [t.sample, t.scope].forEach((x) => { noHole(x, lang); assert.doesNotMatch(x, /2024|2026/, lang); }); }
});

test('the report says why a comparable does not count: its price or its area is missing, or the valuer left it out', () => {
  const why = (lang) => {
    const st = few(lang, { n: 5, comps: (i) => ({ address: `Via di prova ${i + 1}` }) });
    Object.assign(st.comparables[2], { areaBuilt: null, areaUseful: null });
    st.comparables[3].include = false;
    Object.assign(st.comparables[4], { price: null, excludeReason: { [lang]: 'Venduta come NPL.' } });
    return [...page(report(st), 'sample').matchAll(/badge--ref">(T\d)<\/span> <strong>[^<]*<\/strong> ([^<]*)</g)].map((m) => [m[1], m[2]]);
  };
  assert.deepEqual(why('it'), [['T3', 'Manca il prezzo o la superficie.'], ['T4', 'Escluso dal valutatore.'], ['T5', 'Venduta come NPL.']]);
  for (const lang of ALL) { const [a, b] = why(lang).map((x) => x[1]); assert.ok(a && b && a !== b && !/undefined/.test(a + b), `${lang}: ${a} / ${b}`); }
});

test('the sample and the survey name only what the comparables say', () => {
  const [it, en, es] = ['it', 'en', 'es'].map((l) => texts(few(l)));
  assert.equal(it.sample, 'Sono stati analizzati 6 comparabili (consultazione del 23 dicembre 2026), con superficie di 84–101 m² lordi. **Sono tutti utilizzati nel calcolo.**');
  assert.equal(en.sample, '6 comparables were analysed (consulted on 23 December 2026), with built areas of 84–101 m². **All are used in the calculation.**');
  assert.equal(es.sample, 'Se han analizado 6 testigos (consulta del 23 de diciembre de 2026), con superficies de 84–101 m² construidos. **Todos se emplean en el cálculo.**');
  const survey = (a) => a.scope.split('\n')[1];
  assert.equal(survey(it), 'Indagine di mercato: 6 comparabili (consultazione del 23 dicembre 2026), tutti utilizzati nel calcolo.');
  assert.equal(survey(en), 'Market survey: 6 comparables, consulted on 23 December 2026, all used in the calculation.');
  assert.equal(survey(es), 'Estudio de mercado: 6 testigos (consulta del 23 de diciembre de 2026), todos empleados en el cálculo.');
  // The town of the property is not the place of a comparable: nobody said where the comparables are.
  for (const lang of ALL) {
    const a = texts(few(lang));
    for (const k of ['sample', 'scope']) assert.ok(!a[k].includes('Modena'), `${lang} ${k}: ${a[k]}`);
    const b = texts(few(lang, { comps: PLACE }));
    for (const k of ['sample', 'scope']) assert.ok(b[k].includes('Modena'), `${lang} ${k}: ${b[k]}`);
    assert.ok(b.sample.includes('San Faustino, Buon Pastore') || b.sample.includes('San Faustino，Buon Pastore'), `${lang}: ${b.sample}`);
    assert.notEqual(texts(few(lang, { comps: { bedrooms: 2 } })).sample, a.sample, `${lang}: the layout, when it is known`);
  }
  assert.match(texts(few('it', { comps: PLACE })).sample, /^Sono stati analizzati 6 comparabili a Modena \(consultazione del 23 dicembre 2026\), in base a vicinanza \(San Faustino, Buon Pastore\), con superficie di 84–101 m² lordi\. /);
  assert.match(texts(few('it', { comps: LISTING })).sample, /, in base a vicinanza \(San Faustino, Buon Pastore\), tipologia \(appartamenti in condominio\) e distribuzione, con superficie di /);
  assert.match(texts(few('en', { comps: LISTING })).sample, /^6 comparables in Modena were analysed \(consulted on 23 December 2026\), selected by proximity \(San Faustino, Buon Pastore\), type \(apartments in multi-dwelling buildings\) and layout, with built areas of 84–101 m²\. /);
  assert.match(texts(few('es', { comps: LISTING })).sample, /^Se han analizado 6 testigos en Modena \(consulta del 23 de diciembre de 2026\), según proximidad \(San Faustino, Buon Pastore\), tipología \(pisos en edificio plurifamiliar\) y programa, con superficies /);
  // More than half of the comparables have to say it.
  assert.ok(!texts(few('it', { comps: (i) => (i < 3 ? LISTING(i) : {}) })).sample.includes('Modena'));
});

test('the sample: one comparable, all, or some of them out of the calculation', () => {
  const out = (i) => ({ include: i !== 5 });
  assert.equal(texts(few('it', { n: 1 })).sample, 'È stato analizzato 1 comparabile (consultazione del 23 dicembre 2026), con superficie di 88 m² lordi. **È utilizzato nel calcolo.**');
  assert.equal(texts(few('en', { n: 1 })).sample, '1 comparable was analysed (consulted on 23 December 2026), with a built area of 88 m². **It is used in the calculation.**');
  assert.equal(texts(few('es', { n: 1 })).sample, 'Se ha analizado 1 testigo (consulta del 23 de diciembre de 2026), con una superficie de 88 m² construidos. **Se emplea en el cálculo.**');
  assert.match(texts(few('it', { n: 1 })).scope, /: 1 comparabile \(consultazione del 23 dicembre 2026\), utilizzato nel calcolo\./);
  assert.match(texts(few('it', { comps: out })).sample, /\. Di questi, \*\*5 sono utilizzati nel calcolo\*\* e 1 è documentato solo come riferimento\.$/);
  assert.match(texts(few('en', { comps: out })).sample, /\. Of these, \*\*5 are used in the calculation\*\* and 1 is documented for reference only\.$/);
  assert.match(texts(few('it', { comps: out })).scope, /6 comparabili \(consultazione del 23 dicembre 2026\), di cui 5 utilizzati nel calcolo\./);
  for (const lang of ALL) {
    const [all, one, some] = [{}, { n: 1 }, { comps: out }].map((o) => texts(few(lang, o)));
    for (const k of ['sample', 'scope']) {
      for (const a of [all, one, some]) noHole(a[k], `${lang} ${k}: ${a[k]}`);
      assert.ok(/5/.test(some[k]), `${lang} ${k}: ${some[k]}`);
      assert.equal((all[k].match(/(^|[^\d–.])6(?!\d)/g) || []).length, 1, `${lang} ${k}, «6 … of which 6»: ${all[k]}`);
    }
  }
  assert.equal(texts(few('it', { code: 'LND.BUILDABLE_RESIDENTIAL' })).sample.includes('lordi'), false, 'land has no gross area');
});

test('the letter: the known parts of the address, one person or a company, one comparable', () => {
  const start = (lang, o) => texts(few(lang, o)).letter.split('\n')[0];
  const none = { subject: { municipality: '' }, address: '' };
  assert.equal(start('it'), 'in risposta alla Vostra richiesta, abbiamo il piacere di trasmetterVi il rapporto di valutazione dell’abitazione situata in Via dei Tigli 4 a Modena.');
  assert.match(start('it', { subject: { zone: 'Crocetta' } }), / dell’abitazione situata in Via dei Tigli 4, in zona Crocetta a Modena\.$/);
  assert.match(start('it', { subject: { zone: 'Zona stazione' } }), / in Via dei Tigli 4, in zona stazione a Modena\.$/, 'the word is not written twice');
  assert.match(start('it', { subject: { municipality: '' } }), / dell’abitazione situata in Via dei Tigli 4\.$/);
  assert.match(start('it', { address: '' }), / dell’abitazione situata a Modena\.$/);
  assert.match(start('it', none), / dell’abitazione\.$/);
  assert.match(start('en'), / for the residence at Via dei Tigli 4, Modena\.$/);
  assert.match(start('en', { address: '', subject: { zone: 'Crocetta' } }), / for the residence in the Crocetta neighbourhood of Modena\.$/);
  assert.match(start('en', { subject: { municipality: '' } }), / for the residence at Via dei Tigli 4\.$/);
  assert.match(start('en', none), / for the residence\.$/);
  assert.match(start('es', { subject: { municipality: '' } }), / de la vivienda situada en Via dei Tigli 4\.$/);
  assert.match(start('es', none), / de la vivienda\.$/);
  // To a person, to a company, to nobody by name.
  const to = (lang, name) => texts(few(lang, { meta: { client: { name, role: '' } } })).letter;
  assert.match(to('it', 'Anna Bianchi'), /^in risposta alla Sua richiesta, abbiamo il piacere di trasmetterLe [\s\S]*\n\nRestiamo a Sua completa disposizione per illustrarLe /);
  assert.match(to('it', 'Beta S.r.l.'), /^in risposta alla Vostra richiesta, abbiamo il piacere di trasmetterVi [\s\S]*\n\nRestiamo a Vostra completa disposizione per illustrarVi /);
  assert.match(to('es', 'Ana Blanco'), /el placer de remitirle /);
  assert.match(to('es', ''), /el placer de remitirles /);
  // How many comparables and factors, and where they are.
  assert.match(to('it', ''), /, analizzando 6 comparabili e omogeneizzandoli su 1 fattore di valore, /);
  assert.match(texts(few('it', { n: 1 })).letter, /, analizzando 1 comparabile e omogeneizzandolo su 1 fattore di valore, /);
  assert.match(texts(few('it', { comps: PLACE })).letter, /, analizzando 6 comparabili della zona e omogeneizzandoli su 2 fattori di valore, /);
  assert.match(texts(few('en')).letter, /, analysing 6 comparables and adjusting them on 1 value factor, /);
  assert.match(texts(few('en', { comps: PLACE })).letter, /, analysing 6 comparables in the area and adjusting them on 2 value factors, /);
  for (const lang of ALL) {
    for (const address of ['', 'Via dei Tigli 4']) for (const zone of ['', 'Crocetta']) for (const municipality of ['', 'Modena']) for (const comps of [{}, PLACE]) {
      const a = texts(few(lang, { address, subject: { zone, municipality }, comps, n: address ? 6 : 1 })).letter;
      noHole(a, `${lang} [${address}|${zone}|${municipality}]: ${a}`);
      const first = a.split('\n')[0];
      assert.doesNotMatch(first, /—/, lang);
      for (const x of [address, zone, municipality].filter(Boolean)) assert.equal(first.split(x).length, 2, `${lang}, ${x}: ${first}`);
    }
  }
});

test('without a town or an address no page has a dash or an empty piece in their place', () => {
  for (const lang of ALL) {
    const T = RI[lang];
    const st = few(lang, { subject: { municipality: '' } });
    const h = report(st);
    const on = I18N.dateLong('2026-12-23', lang);
    const head = [...h.matchAll(/<span class="pg-head-txt">([^<]*)<\/span>/g)].map((m) => words(m[1]));
    assert.deepEqual([...new Set(head)], [`${T.reportTitle} · Via dei Tigli 4`], lang);
    assert.equal(Report.documentTitle(st), `${T.reportTitle} · Via dei Tigli 4`, lang);
    assert.equal(words(/<div class="letter-meta">([\s\S]*?)<\/div>/.exec(h)[1]), on, lang);
    assert.ok(words(/<div class="sign">([\s\S]*?)<\/div>\s*(<div class="sign">|<\/div>)/.exec(h)[1]).endsWith(on), lang);
    for (const id of ['cover', 'toc', 'scope', 'certification']) assert.doesNotMatch(words(page(h, id)), /—\s*[,.]|[,(（]\s*—|\s,|·\s*·|, ,/, `${lang} ${id}`);
    const bare = Report.documentTitle(few(lang, { address: '', subject: { municipality: '' } }));
    assert.equal(bare, T.reportTitle, lang);
  }
  // The chapter on the market without a town.
  const st = few('it', { subject: { municipality: '' } });
  st.market = { source: 'Osservatorio', sourceUrl: '', month: 'novembre 2026', cityAvg: 2150, yoy: 0.031, qoq: null, series: [{ m: '2026-09', v: 2100 }, { m: '2026-10', v: 2120 }, { m: '2026-11', v: 2150 }], districts: [], references: [], zoneNote: '', commentary: '' };
  const h = report(st);
  assert.match(words(page(h, 'market')), /Andamento del prezzo medio di offerta (?!a )/);
  assert.match(words(page(h, 'market')), /Fonte principale: Osservatorio\. Prezzi di offerta/);
  assert.match(words(page(h, 'summary')), /Prezzo medio di offerta (?!·)/);
  for (const lang of ALL) {
    for (const k of ['avgAsking', 'trendTitle']) { noHole(RI[lang][k](''), `${lang} ${k}`); assert.doesNotMatch(RI[lang][k](''), /[·:–]\s*$|\s(a|in|en|à|em|i)$/, `${lang} ${k}`); assert.ok(RI[lang][k]('Modena').includes('Modena'), lang); }
    noHole(RI[lang].mainSource('Osservatorio', ''), lang);
    assert.ok(RI[lang].mainSource('Osservatorio', 'example.org').includes('example.org'), lang);
    assert.doesNotMatch(texts(Object.assign(clone(st), { meta: Object.assign({}, st.meta, { reportLang: lang }) })).market, /—/, lang);
  }
});

test('the chapter on the place is there when something is known of the place', () => {
  const h = report(few('it', { subject: { municipality: '' } }));
  assert.equal(page(h, 'location'), '');
  assert.ok(!h.includes('data-toc-target="location"'));
  assert.match(page(h, 'description'), /<span class="sec-num">02<\/span>/, 'the chapters are numbered without it');
  const only = { it: 'L’immobile si trova in zona **Crocetta**.', en: 'The property is located in the **Crocetta** neighbourhood.', es: 'El inmueble se sitúa en el barrio de **Crocetta**.' };
  for (const [lang, text] of Object.entries(only)) assert.equal(texts(few(lang, { subject: { municipality: '', zone: 'Crocetta' } })).location, text);
  assert.equal(texts(few('it')).location, 'L’immobile si trova a Modena.');
  for (const lang of ALL) {
    for (const s of [{ municipality: '', zone: 'Crocetta' }, { municipality: 'Modena' }, { municipality: '', locationDesc: 'Lungo il viale.' }, { municipality: '', lat: 44.64, lon: 10.92 }, { municipality: '', environmentDesc: 'Scuole e negozi' }]) {
      const st = few(lang, { subject: s });
      assert.ok(page(report(st), 'location'), `${lang} ${JSON.stringify(s)}`);
      const a = texts(st).location;
      if (a) noHole(a, `${lang}: ${a}`);
    }
    const own = few(lang, { subject: { municipality: '' } });
    own.texts = Object.assign({}, own.texts, { location: 'Parole mie.' });
    assert.match(page(report(own), 'location'), /Parole mie\./, lang);
  }
});

test('one name for the type of the property', () => {
  const h = words(report(few('it', { subject: HOME, comps: LISTING })));
  for (const w of ['Appartamento in condominio', 'Edificio condominiale costruito nel 1978', 'appartamenti in condominio', 'stessa tipologia (appartamento in condominio)']) assert.ok(h.includes(w), w);
  assert.doesNotMatch(h, /plurifamiliar/i);
  const e = words(report(few('en', { subject: HOME, comps: LISTING })));
  for (const w of ['Apartment in a multi-dwelling building', 'Multi-dwelling residential building completed in 1978', 'same property type (apartment in a multi-dwelling building)']) assert.ok(e.includes(w), w);
  assert.doesNotMatch(e, /multi-family|\bflats?\b/i);
  // The word of the valuer goes with the same building.
  const own = few('it', { subject: Object.assign({}, HOME, { type: 'Trilocale' }) });
  assert.match(words(page(report(own), 'description')), /Tipologia Trilocale in condominio/);
  assert.equal(texts(few('it')).building, 'Edificio condominiale.');
});

test('the selection criteria are stated when the comparables show them', () => {
  for (const lang of ALL) {
    const said = /<strong>([^<]*)<\/strong>/.exec(RI[lang].selection('', true))[1];
    assert.ok(!words(page(report(few(lang)), 'sample')).includes(said), lang);
    assert.ok(words(page(report(few(lang, { comps: LISTING })), 'sample')).includes(said), lang);
  }
});

test('the table of the sample has a column for each datum that somebody gave, and the legend explains only those', () => {
  const see = (o) => { const p = page(report(few('it', o)), 'sample'); const t = table(p, 'sample'); return { heads: heads(t), rows: rows(t), note: words(/<p class="note">[\s\S]*?<\/p>/.exec(p)[0]), t }; };
  const least = see();
  assert.deepEqual(least.heads, ['ID', 'Prezzo (€)', 'm²', '€/m²']);
  assert.deepEqual(least.rows[0], ['T1', '205.000', '88', '2.330']);
  assert.equal(least.note, 'Prezzi di offerta pubblicati al 23 dicembre 2026.');
  const floor = see({ comps: (i) => (i ? {} : { floor: 3 }) });
  assert.deepEqual(floor.heads, ['ID', 'Prezzo (€)', 'm²', '€/m²', 'Piano']);
  assert.deepEqual(floor.rows.map((r) => r[4]), ['3º', '—', '—', '—', '—', '—']);
  const all = see({ comps: LISTING });
  assert.deepEqual(all.heads, ['ID', 'Ubicazione', 'Prezzo (€)', 'm²', '€/m²', 'C/B', 'Piano', 'Anno', 'Stato', 'Pertinenze']);
  assert.equal(all.note, 'C/B: camere / bagni · A: con ascensore · P: posto auto · C: cantina · Prezzi di offerta pubblicati al 23 dicembre 2026.');
  assert.equal(see({ comps: (i) => ({ parking: i === 0 }) }).note, 'P: posto auto · Prezzi di offerta pubblicati al 23 dicembre 2026.');
  // The row that opens the comparables out of the calculation is as wide as the table.
  for (const comps of [(i) => ({ include: i !== 5 }), (i) => Object.assign(LISTING(i), { include: i !== 5 }), (i) => Object.assign(LISTING(i), { include: i !== 5, lat: 44.6 + i / 1000, lon: 10.9 })]) {
    const x = see({ comps, subject: { lat: 44.61, lon: 10.91 } });
    assert.equal(+/<tr class="grp"><td colspan="(\d+)">/.exec(x.t)[1], x.heads.length);
  }
  for (const lang of ALL) for (const kind of ['asking', 'mixed', 'closed']) assert.equal(RI[lang].sampleNote('23', true, kind, true).split(' · ').length, 5, `${lang}: bedrooms, lift, parking space, storage room, prices`);
  // The day of the prices is the one on which the listings were seen, never the one of the valuation. A sale has the day of its deed.
  const on = (days, sale) => see({ comps: (i) => ({ date: days[i % days.length], ...(sale > i ? { source: 'registro' } : {}) }) }).note;
  assert.equal(on(['2026-12-20']), 'Prezzi di offerta pubblicati al 20 dicembre 2026.');
  assert.equal(on(['2026-12-20', '2026-12-21']), 'Prezzi di offerta pubblicati.', 'the list of the sources has the day of each one');
  assert.equal(on(['2026-12-20'], 2), 'Prezzi di offerta e di compravendita.');
  assert.equal(on(['2026-12-20'], 6), 'Prezzi di compravendita.');
  for (const lang of ALL) for (const kind of ['asking', 'mixed', 'closed']) for (const far of [true, false]) for (const day of [I18N.dateLong('2026-12-20', lang), '']) {
    const note = RI[lang].sampleNote(day, true, kind, far);
    assert.equal(/\d/.test(note), kind === 'asking' && !!day, `${lang} ${kind}: ${note}`);
    assert.ok(/[^\s.。][.。]$/.test(note) && !/ {2}| [.;,]|undefined/.test(note.replace(/\u00a0/g, '')), `${lang} ${kind}: ${note}`);
  }
});

test('the cards show the data that at least one comparable has, and there is no page of empty cards', () => {
  assert.equal(page(report(few('it')), 'cards'), '');
  const see = (comps) => page(report(few('it', { comps })), 'cards').split(/(?=<article )/).slice(1).map((c) => cells(c, 'dt').map((d, i) => `${d}: ${cells(c, 'dd')[i]}`));
  assert.deepEqual(see((i) => (i ? {} : { floor: 3 })), [['Piano: 3º'], ['Piano: —'], ['Piano: —'], ['Piano: —'], ['Piano: —'], ['Piano: —']]);
  assert.equal(see(LISTING)[0].length, 6);
  assert.ok(page(report(few('it', { comps: (i) => (i ? {} : { description: 'Luminoso' }) })), 'cards').includes('Luminoso'));
  assert.ok(page(report(few('it', { comps: (i) => (i ? {} : { url: 'https://www.example.org/1' }) })), 'cards').includes('example.org/1'));
});

test('the table of the adjustments has the factors that somebody knows; the others are named under it', () => {
  const see = (lang, o) => { const p = page(report(few(lang, o)), 'homog'); const t = table(p, 'matrix'); return { p, t, all: rows(t), factors: rows(t).filter((r) => /^\S* ?[\d.,]+\*?$/.test(r[1] || '') && /\d[.,]\d{3}\*?$/.test(r[1])).map((r) => r[0]) }; };
  const least = see('it');
  assert.ok(least.all.some((r) => r[0].startsWith('Superficie')));
  assert.ok(!least.all.some((r) => /^(Ascensore|Piano|Stato|Ubicazione|Età)/.test(r[0])), JSON.stringify(least.all.map((r) => r[0])));
  assert.match(words(least.p), /Senza dati, quindi senza aggiustamento: ubicazione[^.]*, efficienza energetica\./);
  // One comparable has the floor, the others do not: no «=» for what nobody knows, and no coefficient but 1.
  const some = see('it', { subject: { floor: 2 }, comps: (i) => (i ? {} : { floor: 0 }) });
  const floor = some.all.find((r) => r[0].startsWith('Piano') || r[0].startsWith('Altezza'));
  assert.ok(floor, JSON.stringify(some.all.map((r) => r[0])));
  assert.match(floor[1], /^\+/);
  assert.deepEqual(floor.slice(2), Array(5).fill('· 1,000'));
  assert.match(words(some.p), /· Senza dati, quindi senza aggiustamento: /);
  for (const lang of ALL) {
    noHole(RI[lang].noData('a, b'), lang);
    noHole(RI[lang].noData(''), lang);
    assert.ok(words(see(lang).p).includes(RI[lang].noData('').replace(/[.。]$/, '')), lang);
  }
});

test('the summary says how many factors were compared', () => {
  const row = (lang, o) => { const h = page(report(few(lang, o)), 'summary'); const m = [...h.matchAll(/<div class="qrow"><span>([\s\S]*?)<\/span><strong[^>]*>([\s\S]*?)<\/strong>/g)].map((x) => [words(x[1]), words(x[2])]); return m.find((r) => r[0] === words(RI[lang].factorsCompared)); };
  assert.deepEqual(row('it'), ['Fattori confrontati, in media', '1 di 12']);
  assert.deepEqual(row('en'), ['Factors compared, on average', '1 of 12']);
  assert.deepEqual(row('it', { subject: { floor: 2 }, comps: (i) => (i ? {} : { floor: 0 }) }), ['Fattori confrontati, in media', '1,2 di 12']);
  assert.deepEqual(row('it', { code: 'LND.BUILDABLE_RESIDENTIAL' }), ['Fattori confrontati, in media', '1 di 3']);
  for (const lang of ALL) assert.ok(row(lang), lang);
  // Few factors compared: the reliability is not high, whatever the dispersion.
  assert.match(words(page(report(few('it')), 'summary')), /Affidabilità Media/);
});

test('the origin of the adjustments: the data, the judgement of the valuer, or both', () => {
  const see = (o, after) => { const st = few('it', o); if (after) after(st); return words(page(report(st), 'homog-chart')); };
  assert.match(see(), /Origine degli aggiustamenti\. Dai dati di ogni comparabile: superficie\. /);
  assert.doesNotMatch(see(), /giudizio professionale/);
  const byHand = (st) => { st.comparables[0].ratings.loc = 1; };
  assert.match(see({ comps: PLACE }, byHand), /Dai dati di ogni comparabile: [^.]*superficie\. Dal giudizio professionale del consulente: ubicazione[^.]*\. /);
  // Each factor once, with the judgement as soon as one of its levels is of the valuer.
  const origin = (h) => /Origine degli aggiustamenti\. (.*)/.exec(h)[1];
  assert.equal(origin(see({ comps: PLACE }, byHand)).split('ubicazione').length, 2);
  // No datum gives the level of the location: until somebody judges it, it is named in neither.
  assert.match(origin(see({ comps: PLACE })), /^Dai dati di ogni comparabile: superficie\. /);
  assert.match(origin(see({ comps: PLACE }, byHand)), /^Dai dati di ogni comparabile: superficie\. Dal giudizio/);
  const why = (st) => { byHand(st); st.comparables[0].ratingNotes = { loc: 'Strada più trafficata' }; };
  assert.match(see({ comps: PLACE }, why), /Dal giudizio professionale del consulente, spiegato in questa pagina: ubicazione[^.]*\. /);
  assert.match(see({ comps: PLACE }, why), /Strada più trafficata/);
  // The rationale is what the valuer wrote: without notes there is no heading for it, and nothing said twice.
  for (const [h, there] of [[see(), false], [see({ comps: PLACE }, byHand), false], [see({ comps: PLACE }, why), true]]) assert.equal(h.includes(RI.it.justification), there);
  for (const lang of ALL) for (const a of [['x, y', '', false], ['x', 'z', false], ['', 'z', true]]) noHole(words(RI[lang].objective(...a)), `${lang}: ${RI[lang].objective(...a)}`);
});

test('the range of the sample narrows only when it does', () => {
  for (const lang of ALL) {
    const T = RI[lang];
    const [a, b] = [T.rangeShrink('1', '2', '3', '4'), T.rangeMove('1', '2', '3', '4')];
    noHole(b, lang);
    assert.notEqual(a, b, lang);
    for (const n of ['1', '2', '3', '4']) assert.ok(b.includes(n), lang);
  }
  // The same price for every m²: the correction for the size opens the range.
  const st = few('it', { comps: (i) => ({ price: 2300 * SIX[i][1] }) });
  st.settings.negotiationDefault = 1;
  const s = MCA.compute(st).stats;
  assert.ok(s.max > s.min);
  assert.match(words(page(report(st), 'homog-chart')), /Con l’omogeneizzazione l’intervallo del campione passa da /);
  assert.doesNotMatch(words(page(report(st), 'homog-chart')), /riduce la dispersione/);
});

test('the asking price: the percentage is the one of the two amounts printed', () => {
  const st = few('it');
  const r = MCA.compute(st);
  assert.deepEqual([r.total, r.listingPrice], [203000, 215000]);
  assert.match(texts(st).listing, /di \*\*215\.000\u00a0€\*\*, il 5,9% sopra il valore di mercato, /);
  const same = few('it', { settings: { listingMarginPct: 0 } });
  const q = MCA.compute(same);
  if (q.listingPrice <= q.total) assert.match(texts(same).listing, /\*\*\.$/);
  for (const lang of ALL) for (const settings of [{}, { listingMarginPct: 0 }, { listingMarginPct: 10 }]) { const a = texts(few(lang, { settings })).listing; noHole(a, `${lang}: ${a}`); assert.doesNotMatch(a, /(^|[^\d.,])0 ?%/, lang); }
});

test('the starting margin of negotiation is a value to confirm until somebody confirms it', () => {
  const see = (lang, settings, comps) => { const h = report(few(lang, { settings, comps })); return [words(page(h, 'method')), words(page(h, 'hypotheses'))]; };
  const open = see('it', { marketConfirmed: false });
  assert.match(open[0], /Coefficiente di trattativa 0,94 su 6 prezzi di offerta \(valore di partenza, da confermare\)/);
  assert.match(open[1], /corretti con un coefficiente di trattativa \(0,94: valore di partenza, da confermare\)/);
  for (const w of see('it', { marketConfirmed: true })) assert.doesNotMatch(w, /da confermare/);
  for (const w of see('it', { marketConfirmed: false }, { negotiation: 0.95 })) assert.doesNotMatch(w, /da confermare/, 'every comparable has its own');
  for (const lang of ALL) for (const w of see(lang, { marketConfirmed: false })) assert.ok(w.includes(words(RI[lang].ma.negStart)), lang);
  for (const lang of ALL) { assert.notEqual(RI[lang].ma.negVal('0,94', 1).replace('1', '6'), undefined); noHole(RI[lang].ma.negVal('0,94', 1), lang); }
  // It is the value that a new valuation starts with; a margin that the valuer wrote is theirs, confirmed or not.
  assert.equal(DEFAULT_STATE.settings.negotiationDefault, MCA.NEGOTIATION_START);
  for (const w of see('it', { marketConfirmed: false, negotiationDefault: 0.92 })) assert.doesNotMatch(w, /valore di partenza/);
  assert.deepEqual(['it', 'en', 'es'].map((l) => RI[l].ma.negVal('0.94', 1)), ['0.94 su 1 prezzo di offerta', '0.94 on 1 asking price', '0.94 sobre 1 precio de oferta']);
});

test('the value includes the annexes when there are annexes', () => {
  const see = (lang, subject) => words(page(report(few(lang, { subject })), 'scope'));
  assert.match(see('it', {}), /libero da vincoli e occupanti\. Non include imposte/);
  assert.match(see('it', { parking: true }), /libero da vincoli e occupanti, e comprende le pertinenze indicate\. Non include imposte/);
  for (const lang of ALL) { const [no, yes] = [false, true].map((x) => RI[lang].mvNote('euro', x)); assert.ok(no.length < yes.length, lang); noHole(no, lang); noHole(yes, lang); }
});

test('dates are written in words on every page', () => {
  for (const lang of ALL) {
    const st = few(lang, { subject: HOME, comps: LISTING });
    st.checks = [{ topic: 'title', status: 'verified', source: 'Conservatoria', date: '2026-12-10', note: '' }, { topic: 'energy', status: 'verified', source: '', date: '2026-12-11', note: '' }];
    const h = words(report(st));
    assert.doesNotMatch(h, /(?<![:\w-])\d{4}-\d{2}-\d{2}/, lang);   // «:1993-09-01» is part of an address on the web
    assert.ok(h.includes(`Conservatoria, ${I18N.dateLong('2026-12-10', lang)}`), lang);
  }
});

test('a sentence ends with one full stop, and nothing stands before it', () => {
  // The long date of some languages ends with a full stop; a French colon has a space before it, which a head in bold loses.
  for (const lang of ALL) for (const o of [{}, { subject: HOME, comps: LISTING }]) {
    const h = report(few(lang, o));
    for (const block of h.replace(/<(style|svg)[\s\S]*?<\/\1>/g, ' ').split(/<\/(?:p|td|th|li|div|h\d)>/)) {
      const w = words(block);
      assert.doesNotMatch(w, /(?<!\.)\.\.(?!\.)|。。| \.(?!\w)/, `${lang}: ${w.slice(-90)}`);
    }
  }
});

test('a heading has something under it', () => {
  const see = (o, sec) => words(page(report(few('it', o)), sec));
  assert.doesNotMatch(see({}, 'summary'), /Punti di forza/);
  assert.match(see({}, 'summary'), /Aspetti da considerare/);
  assert.doesNotMatch(see({ subject: { energyCert: 'D' } }, 'summary'), /Punti di forza|Aspetti da considerare/);
  assert.match(see({ subject: { parking: true } }, 'summary'), /Punti di forza/);
  // The sources: a comparable of which nobody said the place, the link or the agency is no source.
  assert.doesNotMatch(see({}, 'hypotheses'), /Fonti e riferimenti consultati/);
  assert.match(see({ comps: PLACE }, 'hypotheses'), /Fonti e riferimenti consultati .*T1 · Via di prova 1/);
  const one = see({ comps: (i) => (i === 2 ? { url: 'https://www.example.org/3' } : {}) }, 'hypotheses');
  assert.match(one, /Fonti e riferimenti consultati .*T3 example\.org\/3/);
  assert.doesNotMatch(one, /\bT1\b/);
});

test('a plot, a garage and a house show the factors that they have', () => {
  const see = (code) => { const h = report(few('it', { code })); return rows(table(page(h, 'method'), 'factors')).length; };
  assert.deepEqual(['LND.BUILDABLE_RESIDENTIAL', 'ACC.GARAGE', 'RES.VILLA', 'OFF.OFFICE_UNIT', 'RES.APARTMENT'].map(see), [3, 6, 10, 10, 12]);
  const land = words(page(report(few('it', { code: 'LND.BUILDABLE_RESIDENTIAL' })), 'homog'));
  assert.match(land, /nei 3 fattori/);
  assert.doesNotMatch(land, /ascensore|bagni/i);
  assert.match(words(page(report(few('it', { code: 'LND.BUILDABLE_RESIDENTIAL' })), 'method')), / Fattori 3; δ da 2,0% a 7,5%/);
});

test('a trend of zero is no correction for the time', () => {
  for (const settings of [{ timeTrendAnnual: 0, timeAdjust: true }, { timeTrendAnnual: 0.03, timeAdjust: false }]) {
    const h = report(few('it', { settings }));
    assert.doesNotMatch(words(page(h, 'method')), /tendenza/);
    assert.doesNotMatch(words(page(h, 'homog')), /tendenza annua/);
  }
  const h = report(few('it', { settings: { timeTrendAnnual: 0.03, timeAdjust: true } }));
  assert.match(words(page(h, 'method')), /tendenza 3,0% annua/);
  assert.match(words(page(h, 'homog')), /tendenza annua del 3,0%/);
});

test('one excluded reference is one', () => {
  const one = { en: '1 reference excluded from the calculation (see section 5).', es: '1 referencia excluida del cálculo (ver apartado 5).', it: '1 riferimento escluso dal calcolo (vedi sezione 5).',
    fr: '1 référence exclue du calcul (voir section 5).', de: '1 Referenz von der Berechnung ausgeschlossen (siehe Abschnitt 5).', pt: '1 referência excluída do cálculo (ver secção 5).', nl: '1 referentie niet meegenomen in de berekening (zie paragraaf 5).' };
  for (const [lang, text] of Object.entries(one)) { assert.equal(RI[lang].excludedRefs(1, 5), text); assert.notEqual(RI[lang].excludedRefs(2, 5).replace('2', '1'), text); }
});

test('short chapters share a page: a report with few data has no page almost empty', () => {
  const list = (st) => pages(report(st)).map((p) => sections(p).join(' '));
  for (const lang of ALL) {
    const l = list(few(lang));
    assert.ok(l.includes('location description surfaces'), `${lang}: ${l.join(' | ')}`);
    assert.ok(l.length <= 14, `${lang}: ${l.length} pages`);
  }
  const h = report(few('it'));
  const at = (id) => pages(h).findIndex((p) => sections(p).includes(id)) + 1;
  // The contents give the page of each chapter; a chapter that goes on in the same page has one heading.
  for (const id of ['location', 'description', 'method', 'sample', 'homog', 'result']) assert.equal(+new RegExp(`data-toc-target="${id}"><span class="toc-n">(\\d+)<`).exec(h)[1], at(id), id);
  const shared = pages(h)[at('location') - 1];
  assert.deepEqual([...shared.matchAll(/id="sec-(\w+)"/g)].map((m) => m[1]), ['location', 'description']);
  assert.doesNotMatch(shared, /sec-head--cont/);
  assert.doesNotMatch(words(shared), /\(continua\)/);
  // The numbers of the sub-headings go on: 3.1, 3.2, 3.3, 3.4 with the areas.
  const nums = [...words(shared).matchAll(/\b3\.(\d)\b/g)].map((m) => +m[1]);
  assert.deepEqual(nums, nums.map((x, i) => i + 1));
  // A chapter of the valuer between two of them keeps its own page.
  const mine = few('it');
  mine.customSections = [{ id: 'cs1', enabled: true, title: 'Nota', body: 'Testo.', after: 'location' }];
  assert.ok(list(mine).includes('custom-cs1') && list(mine).includes('location'));
});

test('the reports of the two examples keep their pages', () => {
  const list = (st) => pages(report(st)).map((p) => sections(p).join(' ')).join(' | ');
  const es = 'cover | summary | toc | scope | location | description | surfaces | market | method | method | sample | cards | cards | homog | homog-chart | result | uncertainty | hypotheses | hypotheses | certification';
  const it = 'cover | summary | toc | scope | location | description | surfaces | market | method | method | sample | cards | cards | homog | homog-chart | result | uncertainty | hypotheses | hypotheses | hypotheses | hypotheses | certification';
  for (const lang of ALL) for (const [D, expected] of [[DEFAULT_STATE, es], [ITALIAN, it]]) {
    const st = clone(D);
    st.meta.reportLang = lang;
    assert.equal(list(AppCore.validateState(st, DEFAULT_STATE).state), expected, lang);
  }
});

test('a sample with a sale in it does not call every price an asking price, and names the comparables in one way', () => {
  const rowsOf = (o) => rows(table(page(report(few('it', o)), 'homog'), 'matrix')).map((r) => r[0]).filter((x) => /^Prezzo/.test(x)).slice(0, 2);
  assert.deepEqual(rowsOf(), ['Prezzo di offerta (€)', 'Prezzo unitario di offerta (€/m²)']);
  assert.deepEqual(rowsOf({ comps: (i) => (i ? {} : { source: 'registro' }) }), ['Prezzo (€)', 'Prezzo unitario (€/m²)']);
  for (const lang of ALL) {
    const [asking, mixed] = [{}, { comps: (i) => (i ? {} : { source: 'registro' }) }].map((o) => cells(table(page(report(few(lang, o)), 'homog'), 'matrix'), 'td').filter((x) => /[(（]€/.test(x)));
    assert.equal(mixed.length, asking.length, lang);
    assert.ok(mixed[0] !== asking[0] && mixed[1] !== asking[1] && /€\/(m²|м²)/.test(mixed[1]), `${lang}: ${mixed}`);
  }
  // The influence of each comparable: all with their address, or all with their zone.
  const named = (comps) => [...page(report(few('it', { comps })), 'uncertainty').matchAll(/>T\d · ([^<:]+)</g)].map((m) => m[1]);
  assert.deepEqual(named((i) => ({ address: `Via Verdi ${i + 1}`, zone: i === 4 ? 'Stazione' : '' })), [1, 2, 3, 4, 5, 6].map((n) => `Via Verdi ${n}`));
  assert.deepEqual(named((i) => ({ address: `Via Verdi ${i + 1}`, zone: `Zona ${i + 1}` })), [1, 2, 3, 4, 5, 6].map((n) => `Zona ${n}`));
});
