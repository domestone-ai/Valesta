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
const test = require('node:test');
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

const SLOW = process.env.VALESTA_ENGINE ? 5 : 1; // the engine of Safari on Windows (e2e/webkit.js)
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

test('the chapters that share a page fit on it, in every language and with every look', { timeout: 120000 * SLOW }, async (t) => {
  let browser = null;
  for (const channel of ['chrome', 'msedge']) { try { browser = await chromium.launch({ channel, headless: true, ignoreDefaultArgs: ['--hide-scrollbars'] }); break; } catch { /* try the next browser */ } }
  assert.ok(browser, 'Chrome or Edge not found');
  t.after(() => browser.close());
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
  let browser = null;
  for (const channel of ['chrome', 'msedge']) { try { browser = await chromium.launch({ channel, headless: true, ignoreDefaultArgs: ['--hide-scrollbars'] }); break; } catch { /* try the next browser */ } }
  assert.ok(browser, 'Chrome or Edge not found');
  t.after(() => browser.close());
  const st = JSON.parse(JSON.stringify(DEFAULT_STATE));
  const html = Report.documentHtml(Report.render(st, MCA.compute(st)), `${css}\n${Report.brandCss(st)}`, 'Report', 'en', { autoFit: true });
  const look = async (o) => {
    const page = await (await browser.newContext(o)).newPage();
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
