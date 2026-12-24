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
// The pages of the report in a real browser. Short chapters share a page when a height worked out without a browser says that
// they fit (src/js/sheet.js): here the real height decides, in every language, with the texts, the fonts, the size and the
// room between the lines that a valuer can choose. A shared page may be squeezed by a few per cent, never more.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright-core');
global.MCA = require('../src/js/engine.js');
global.Charts = require('../src/js/charts.js');
global.ASSETS = require('../src/js/assets.js');
global.I18N = require('../src/js/i18n.js');
global.AppCore = require('../src/js/appcore.js');
global.Taxonomy = require('../src/js/taxonomy.js');
const DEFAULT_STATE = require('../src/js/data.js');
const Report = require('../src/js/report.js');

// The limits only stop a test that would never end: a computer that is busy needs seconds for every new page, and the engine of Safari
// on Windows (e2e/webkit.js) is slower.
const SLOW = process.env.VALESTA_ENGINE ? 5 : 3;
const css = ['fonts', 'report'].map((n) => fs.readFileSync(path.join(__dirname, '..', 'src', 'css', `${n}.css`), 'utf8')).join('\n');
const HOME = { zone: 'Crocetta', bedrooms: 2, bathrooms: 1, floor: 2, elevator: true, yearBuilt: 1978, condition: 'buen_estado', energyCert: 'D' };
const PLACE = (i) => ({ address: `Via di prova ${i + 1}`, zone: i % 2 ? 'Buon Pastore' : 'San Faustino' });
// What is known of the property, what of each comparable, the look: the least, more data, then the extremes of the look.
const CASES = [[{}, null], [HOME, null], [HOME, PLACE], [{}, PLACE, { textScale: 1.15, density: 'airy' }], [HOME, PLACE, { textScale: 0.85, density: 'compact' }], [HOME, null, { fontHead: 'Montserrat', fontBody: 'Montserrat' }]];

function few(lang, subject, more, design) {
  const st = AppCore.newValuation(DEFAULT_STATE, JSON.parse(JSON.stringify(DEFAULT_STATE)), { country: 'IT', reportLang: lang, purposeCode: 'sale', propertyType: { code: 'RES.APARTMENT' },
    typeLabel: Taxonomy.typeByCode('RES.APARTMENT').label, address: 'Via dei Tigli 4' });
  Object.assign(st.subject, { municipality: 'Modena', areaBuilt: 92 }, subject);
  Object.assign(st.meta, { valuationDate: '2026-12-23', reportDate: '2026-12-23' });
  st.comparables = [[205000, 88], [231000, 97], [189000, 84], [219000, 90], [242000, 101], [198000, 86]].map(([price, areaBuilt], i) => Object.assign(AppCore.newComparable(st), { id: `T${i + 1}`, price, areaBuilt }, more ? more(i) : {}));
  st.design = Object.assign({}, st.design, design);
  AppCore.followData(st);
  return AppCore.validateState(st, DEFAULT_STATE).state;
}

let browser = null; // one for all these tests: to start it takes many seconds on a computer that is busy
before(async () => {
  for (const channel of ['chrome', 'msedge']) { try { browser = await chromium.launch({ channel, headless: true, ignoreDefaultArgs: ['--hide-scrollbars'] }); break; } catch { /* try the next browser */ } }
  assert.ok(browser, 'Chrome or Edge not found');
});
after(async () => { if (browser) await browser.close(); });

test('the chapters that share a page fit on it, in every language and with every look', { timeout: 120000 * SLOW }, async () => {
  const seen = await Promise.all(I18N.LANGS.map(async (lang) => {
    const page = await browser.newPage({ viewport: { width: 1000, height: 1300 } });
    const list = [];
    await page.setContent(Report.documentHtml('', css, 'Report', lang));
    for (const [subject, more, look] of CASES) {
      const st = few(lang, subject, more, look);
      list.push(...await page.evaluate(async ([html, brand, fit]) => {
        document.getElementById('brand')?.remove();
        document.head.appendChild(Object.assign(document.createElement('style'), { id: 'brand', textContent: brand }));
        const report = document.querySelector('main.report');
        report.innerHTML = html;
        for (const p of report.querySelectorAll('.page')) if (!/ /.test(p.dataset.sections)) p.remove();
        report.getBoundingClientRect();   // the layout asks for the fonts of these pages
        await document.fonts.ready;
        // The function that the app and the PDF use to squeeze a page that is a little too long.
        const how = new Function(`return ${fit}`)()(document, { min: 0.8 });
        return [...document.querySelectorAll('.page')].map((p) => { const b = p.querySelector('.pg-body'); return { page: p.dataset.sections, fit: how[p.dataset.page] || 1, over: b.scrollHeight - b.clientHeight }; });
      }, [Report.render(st, MCA.compute(st)), Report.brandCss(st), Report.fitPages.toString()]));
    }
    await page.close();
    return list.map((x) => Object.assign(x, { lang }));
  }));
  I18N.setCurrency('EUR');
  const shared = seen.flat();
  assert.ok(shared.length > I18N.LANGS.length * CASES.length, `${shared.length} shared pages`);
  assert.ok(new Set(shared.map((x) => x.page)).size >= 3, 'of more than one kind');
  assert.deepEqual(shared.filter((x) => x.fit < 0.95 || x.over > 1), [], 'squeezed or cut');
});

test('the exported file breaks its lines on a phone as on paper, with no empty room after the last page', { timeout: 60000 * SLOW }, async (t) => {
  const st = JSON.parse(JSON.stringify(DEFAULT_STATE));
  const html = Report.documentHtml(Report.render(st, MCA.compute(st)), `${css}\n${Report.brandCss(st)}`, 'Report', 'en', { autoFit: true });
  const look = async (o) => {
    const context = await browser.newContext(o);
    t.after(() => context.close());
    const page = await context.newPage();
    await page.setContent(html);
    await page.waitForFunction(() => document.fonts.status === 'loaded' && [...document.querySelectorAll('.pg-body')].some((b) => b.style.getPropertyValue('--fit')));
    return page.evaluate(() => {
      const pages = [...document.querySelectorAll('.page')];
      return { texts: pages.map((p) => [...p.querySelectorAll('p, li, td')].map((x) => x.offsetHeight)), fit: pages.map((p) => { const b = p.querySelector('.pg-body'); return b ? b.style.getPropertyValue('--fit') : ''; }),
        wide: document.documentElement.scrollWidth - document.documentElement.clientWidth, after: Math.round(document.documentElement.scrollHeight - scrollY - pages.at(-1).getBoundingClientRect().bottom), page: Math.round(pages[0].getBoundingClientRect().width) };
    });
  };
  // The same density of the screen for both: WebKit on Linux gives the letters another width on a screen with double density.
  const [paper, phone] = [await look({ viewport: { width: 1200, height: 900 }, deviceScaleFactor: 2 }), await look({ viewport: { width: 384, height: 752 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })];
  assert.equal(paper.page, 794);
  assert.ok(phone.page > 340 && phone.page <= 384, `a page is as wide as the phone: ${phone.page}`);
  // One more line is 10 px or more. On a screen with another density a box can round to the next pixel.
  assert.deepEqual(phone.texts.map((l) => l.length), paper.texts.map((l) => l.length));
  assert.deepEqual(paper.texts.flatMap((l, i) => l.map((h, j) => [`page ${i + 1}`, h, phone.texts[i][j]]).filter(([, a, b]) => Math.abs(a - b) > 2)), []);
  assert.deepEqual(phone.fit, paper.fit);
  for (const x of [paper, phone]) { assert.equal(x.wide, 0); assert.ok(x.after >= 0 && x.after < 80, `after the last page: ${x.after}`); }
});

// A report in the browser, with its pages squeezed as the app and the PDF do; in a page of its own, or in one that is already open.
async function pagesOf(t, st, lang, open) {
  const page = open || await browser.newPage({ viewport: { width: 1000, height: 1300 } });
  if (!open) t.after(() => page.close());
  await page.setContent(Report.documentHtml(Report.render(st, MCA.compute(st)), css + Report.brandCss(st), 'Report', lang));
  await page.evaluate(async (fit) => {
    document.querySelector('.report').getBoundingClientRect();
    await document.fonts.ready;
    new Function(`return ${fit}`)()(document, { min: 0.8 });
  }, Report.fitPages.toString());
  return page;
}
test('with the largest letters no page cuts its words, in every language', { timeout: 180000 * SLOW }, async (t) => {
  const page = await pagesOf(t, DEFAULT_STATE, 'es');
  const listing = 'Trilocale al primo piano senza ascensore, in buono stato, con balcone e cantina, in una palazzina di sei unità del 1972. '.repeat(9);
  const cut = [];
  for (const lang of I18N.LANGS) for (const [name, base] of [['Castelldefels', DEFAULT_STATE], ['Modena', require('../src/js/data_it.js')]]) for (const look of [{ textScale: 1.15 }, { textScale: 1.15, density: 'airy', fontBody: 'Montserrat' }]) {
    const st = JSON.parse(JSON.stringify(base));
    st.meta.reportLang = lang;
    st.design = Object.assign({}, st.design, look);
    if (look.fontBody) st.comparables.forEach((c) => { c.description = { [lang]: listing }; });   // a whole listing in each card
    const wrong = await page.evaluate(async ([html, brand, fit]) => {
      document.getElementById('brand')?.remove();
      document.head.appendChild(Object.assign(document.createElement('style'), { id: 'brand', textContent: brand }));
      const report = document.querySelector('main.report');
      report.innerHTML = html;
      report.getBoundingClientRect();
      await document.fonts.ready;
      new Function(`return ${fit}`)()(document, { min: 0.8 });
      return [...document.querySelectorAll('.pg-body')].filter((b) => b.scrollHeight > b.clientHeight + 1).map((b) => `page ${b.parentNode.dataset.page} (${b.parentNode.dataset.sections}): ${b.scrollHeight - b.clientHeight}px`);
    }, [Report.render(st, MCA.compute(st)), Report.brandCss(st), Report.fitPages.toString()]);
    wrong.forEach((w) => cut.push(`${lang} ${name} ${Object.values(look).join(' ')} ${w}`));
  }
  I18N.setCurrency('EUR');
  assert.deepEqual(cut, []);
});
// Safari and Firefox go to a new line after the slash of "€/m²", Chrome only before a Russian letter. What holds the price is an element inside
// boxes that have rules for their own: a span took the small letters of the box of the value, and a line of its own.
test('a price per square metre stays on one line, with the look of the words around it', { timeout: 120000 * SLOW }, async (t) => {
  let page = null;
  let all = 0;
  const wrong = [];
  for (const lang of ['en', 'it', 'hu', 'zh', 'ru']) for (const [base, country] of [[DEFAULT_STATE, 'ES'], [require('../src/js/data_it.js'), 'HU']]) {
    const st = AppCore.validateState(JSON.parse(JSON.stringify(base)), DEFAULT_STATE).state;
    AppCore.setCountry(st, country);
    st.meta.reportLang = lang;
    page = await pagesOf(t, st, lang, page);
    const seen = await page.evaluate(() => {
      const out = { all: 0, wrong: [] };
      const r = document.createRange();
      const top = (text, i) => { r.setStart(text, i); r.setEnd(text, i + 1); return r.getBoundingClientRect().top; };
      const say = (e, what) => out.wrong.push(`page ${e.closest('.page').dataset.page}, ${e.parentElement.className || e.parentElement.localName}: ${what} «${e.textContent.slice(0, 40)}»`);
      const texts = document.createTreeWalker(document.querySelector('.report'), NodeFilter.SHOW_TEXT);
      while (texts.nextNode()) {
        const x = texts.currentNode;
        if (x.parentElement.closest('svg')) continue;
        for (const m of x.data.matchAll(/\/[mм]²/g)) { out.all++; if (Math.abs(top(x, m.index) - top(x, m.index + 1)) > 3) say(x.parentElement, 'divided'); }
      }
      document.querySelectorAll('.nw').forEach((e) => { const [a, b] = [getComputedStyle(e), getComputedStyle(e.parentElement)]; if (a.display !== 'inline' || a.fontSize !== b.fontSize || a.color !== b.color) say(e, 'another look'); });
      return out;
    });
    all += seen.all;
    wrong.push(...seen.wrong.map((x) => `${lang} ${country} ${x}`));
  }
  I18N.setCurrency('EUR');
  assert.ok(all > 400, `${all} prices`);
  assert.deepEqual(wrong.slice(0, 8), [], `${wrong.length} of ${all}`);
});
test('long data at the head and at the foot of the pages: room between the groups, the number of the page on one line', { timeout: 60000 * SLOW }, async (t) => {
  for (const headerLogo of ['S', 'L']) {
    const st = few('it', Object.assign({}, HOME, { address: 'Strada Statale 12 dell’Abetone e del Brennero 1248/B', floorDoor: 'scala B, piano 3, interno 12', municipality: 'San Giovanni in Persiceto' }), PLACE,
      { headerLogo, footerNote: 'Documento riservato: vietata la riproduzione anche parziale senza autorizzazione scritta della società' });
    st.meta.reportNo = 'VAL-2026-0002/REV-03-BIS';
    const page = await pagesOf(t, st, 'it');
    const wrong = await page.evaluate(() => {
      const mm = document.querySelector('.page').getBoundingClientRect().width / 210;
      const words = (e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); };
      const lines = (e) => { const r = document.createRange(); r.selectNodeContents(e); return new Set([...r.getClientRects()].map((q) => Math.round(q.top))).size; };
      return [...document.querySelectorAll('.page:not(.page--cover)')].flatMap((p) => {
        const out = [], say = (what) => out.push(`page ${p.dataset.page}: ${what}`), box = p.getBoundingClientRect();
        const [logo, title] = [p.querySelector('.pg-head').firstElementChild.getBoundingClientRect(), words(p.querySelector('.pg-head-txt'))];
        if (title.left - logo.right < 5 * mm) say(`the title is ${((title.left - logo.right) / mm).toFixed(1)} mm from the logo`);
        if (Math.abs(box.right - 16 * mm - title.right) > 1.5 * mm) say(`the title ends ${((box.right - title.right) / mm).toFixed(1)} mm from the edge`);
        const foot = [...p.querySelectorAll('.pg-foot > span')], [ref, note, number] = foot.map(words);
        if (note.left - ref.right < 3 * mm || number.left - note.right < 3 * mm) say(`at the foot ${((note.left - ref.right) / mm).toFixed(1)} and ${((number.left - note.right) / mm).toFixed(1)} mm between the groups`);
        if (lines(foot[0]) > 1 || lines(foot[2]) > 1) say('the reference or the number of the page on two lines');
        const strip = p.querySelector('.pg-foot').getBoundingClientRect();
        if (note.top < strip.top || note.bottom > box.bottom - 3 * mm) say('the note leaves its strip');
        return out;
      });
    });
    assert.deepEqual(wrong.slice(0, 5), [], `logo of size ${headerLogo}`);
  }
});
test('the cards of the comparables have the whole description; the words of a whole listing end with an ellipsis', { timeout: 60000 * SLOW }, async (t) => {
  const FIVE = 'Trilocale al primo piano senza ascensore, in buono stato, con balcone e cantina, in una palazzina di sei unità del 1972. Cucina abitabile, doppia esposizione, infissi in legno con doppio vetro, riscaldamento autonomo. Da rivedere il bagno e gli impianti. Libero da subito, spese condominiali di 60 euro al mese.';
  const st = few('it', HOME, (i) => ({ address: 'Via Circonvallazione Vittorio Emanuele II 1248/B, angolo via Papa Giovanni XXIII', zone: 'San Faustino', bedrooms: 2, bathrooms: 1, floor: 1, elevator: false, yearBuilt: 1972, condition: 'buen_estado',
    terraceM2: 5, parking: false, storage: true, pool: false, garden: false, energyCert: 'F',
    description: { it: i === 5 ? `${FIVE} `.repeat(5) : FIVE } }));
  const page = await pagesOf(t, st, 'it');
  const cards = await page.evaluate(() => [...document.querySelectorAll('.comp-card')].map((c) => {
    const r = document.createRange();
    r.selectNodeContents(c.querySelector('.cc-desc'));
    const words = r.getBoundingClientRect(), next = c.querySelector('.cc-desc').nextElementSibling.getBoundingClientRect(), b = c.closest('.pg-body');
    const cut = [...c.querySelectorAll('.cc-desc, .cc-desc *')].find((e) => e.scrollHeight > e.clientHeight + 1);
    return { under: Math.round(next.top - words.bottom), cut: !!cut, ellipsis: !!cut && getComputedStyle(cut).webkitLineClamp !== 'none', over: b.scrollHeight - b.clientHeight };
  }));
  assert.equal(cards.length, 6);
  cards.forEach((c, i) => {
    assert.equal(c.cut, i === 5, `card ${i + 1}: ${c.cut ? 'words are missing' : 'the whole listing'}`);
    assert.ok(c.over <= 1, `card ${i + 1}: its page is too full (${c.over}px)`);
    if (!c.cut) assert.ok(c.under >= 0, `card ${i + 1}: the description goes ${-c.under}px under the next line`);
  });
  assert.ok(cards[5].ellipsis, 'a longer text ends with an ellipsis');
});

// The summary: the drawing of the comparables stands beside the cards of the market and of the quality. With few comparables it
// was a low drawing in a high box, half empty.
test('on the summary the drawing of the comparables fills its box, with few comparables and with many', { timeout: 180000 * SLOW }, async (t) => {
  const MARKET = { full: { cityAvg: 2372, month: 'novembre 2026', source: 'Statistiche di mercato di esempio', yoy: 3.5, qoq: 0.9, series: [2200, 2250, 2290, 2330, 2372].map((v, i) => ({ m: `2026-${i + 7}`, v })) }, average: { cityAvg: 2372 }, none: {} };
  let page = null;
  for (const [kind, n] of [['full', 3], ['full', 5], ['full', 6], ['average', 3], ['average', 6], ['none', 3], ['none', 6]]) {
    const st = few('it', HOME, PLACE);
    st.comparables = st.comparables.slice(0, n);
    st.market = Object.assign({}, st.market, { cityAvg: null, yoy: null, qoq: null, source: '', month: '', series: [] }, MARKET[kind]);
    page = await pagesOf(t, st, 'it', page);
    const seen = await page.evaluate(() => {
      const [card, stack] = document.querySelector('.sum-grid').children, box = (e) => e.getBoundingClientRect(), at = (sel) => box(card.querySelector(sel)), last = box(stack.lastElementChild);
      return { card: Math.round(box(card).height), beside: Math.round(last.bottom - box(stack).top), over: Math.round(at('.chart').top - at('.h3').bottom), under: Math.round(at('.caption').top - at('.chart').bottom), foot: Math.round(box(card).bottom - at('.caption').bottom) };
    });
    const said = `${n} comparables, market ${kind}: ${JSON.stringify(seen)}`;
    assert.ok(seen.over >= 0 && seen.over <= 40 && seen.under >= 0 && seen.under <= 40, `the empty room: ${said}`);
    assert.ok(seen.foot <= 20, `the words at the foot of the card: ${said}`);
    if (kind !== 'none') assert.ok(seen.card - seen.beside <= 8, `the page does not grow for the drawing: ${said}`);
  }
});
