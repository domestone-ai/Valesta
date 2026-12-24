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
// Every screen and every window of the app in other languages, on phones and tablets, with letters from the usual size to 200 %, and with the
// amounts of other currencies: long words and long numbers together. Some walks each time; before a release VALESTA_LANGS=1 does all of them.
// VALESTA_JOBS: how many at once.
const os = require('node:os');
const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { walk, room, openExample } = require('./edges.js');
const { app } = require('./link-kit.js');
const { LANGS } = require('../src/js/i18n.js');

const ALL = !!process.env.VALESTA_LANGS;
const skip = process.env.VALESTA_IOS ? 'in the simulator the native side is the real one' : false;
const concurrency = Number(process.env.VALESTA_JOBS) || Math.max(1, Math.floor(os.availableParallelism() / 8));

// The width of each screen: its height, and the room of the system at its top and at its foot. 320: a small iPhone with the display enlarged,
// as who has large letters often keeps it; 360: many Android phones; 430: a large iPhone; 600: a phone that opens; 744 and 820: an iPad.
const SCREEN = { 320: [568, 20, 0], 360: [740, 24, 0], 375: [667, 20, 0], 430: [932, 59, 34], 600: [900, 24, 0], 744: [1133, 24, 20], 820: [1180, 24, 20], 1100: [1000, 0, 0] };
// Walks: the width of the screen, the size of the letters (17: 100 %), the languages of each time. All the languages with VALESTA_LANGS.
const each = (walks, langs, what, open) => {
  for (const [width, size, some] of walks) {
    for (const lang of ALL ? langs : some) {
      test(`sizes: ${lang}, ${what}, letters at ${Math.round((size / 17) * 100)} % on a screen of ${width} px`, { skip }, async (t) => {
        const [height, top, foot] = SCREEN[width];
        const p = await app(t, { platform: 'ios', screen: { width, height }, letters: size });
        await room(p, [top, 0, foot, 0]);
        await p.page.waitForSelector('.hm-hero');
        await p.page.evaluate((x) => window.__valesta.setUiLang(x), lang);
        await open(p.page, lang, width);
        await p.page.waitForFunction((x) => document.documentElement.lang === x, lang);
        await p.page.waitForTimeout(300); // the fonts and the movements
        assert.deepEqual(await walk(p.page, [top, 0, foot, 0]), []);
      });
    }
  }
};

describe('sizes: other languages', { concurrency }, () => {
  each([[375, 34, ['ru']], [360, 22, ['ru']], [320, 21, ['da']], [375, 17, []], [320, 34, []], [360, 19.5, []], [375, 23, []], [430, 22, []], [600, 22, []], [744, 23, []], [820, 34, []]], LANGS, 'the example', async (page) => {
    await page.evaluate(openExample);
    await page.waitForFunction(() => window.__valesta.screen === 'quick' && window.__valesta.part === 3);
  });
  // It has other words: what is still missing.
  each([[320, 34, ['da']], [360, 22, []]], LANGS, 'a new valuation', async (page) => {
    await page.evaluate(() => window.__valesta.goNew());
    await page.waitForFunction(() => window.__valesta.screen === 'quick' && window.__valesta.part === 1);
  });
});

// The example is in euros, which have a sign and few digits, and it leaves some fields empty. Here it is in the country of the language: a
// currency that often has only its code, all the methods, and a number in every field, as long as they come. On a phone its prices are those of
// a whole building: ten digits in forints.
const COUNTRY = { it: ['IT', 1], hu: ['HU', 400], cs: ['CZ', 25], sv: ['SE', 11.3], nb: ['NO', 11.7], pl: ['PL', 4.3], da: ['DK', 7.5], ro: ['RO', 5], de: ['CH', 0.95] }; // how much of its currency makes a euro
const full = (country, rate, times) => {
  const s = JSON.parse(JSON.stringify(require('../src/js/data.js')));
  const x = (euros) => { const v = euros * rate; const step = 10 ** Math.max(0, Math.floor(Math.log10(v)) - 2); return Math.round(v / step) * step; }; // as 1 250 000
  Object.assign(s.meta, { country, reportNo: country });
  Object.assign(s.subject, { areaBuilt: 1245.5, areaBuiltCommon: 1355.75, terraceM2: 125.5, galleryM2: 18.75, energyKwh: 245.85, communityFee: x(1250), neighbours: 124, lat: 41.283112, lon: 11.981423,
    cadastralShare: 12.345, cadastralPrivate: 1245.5, cadastralCommon: 110.25, rooms: s.subject.rooms.map((r) => ({ ...r, l: 12.35, w: 10.45, m2: 129.06 })) });
  s.settings.annex = { parking: x(18000), storage: x(4000) };
  s.comparables.forEach((c) => { Object.assign(c, { price: x(c.price) * times, areaBuilt: 1103.5, areaUseful: 987.25, terraceM2: 125.5, gardenM2: 1250.5, negotiation: 0.945, energyKwh: 245.85, communityFee: x(1250) }); });
  Object.assign(s.market, { cityAvg: x(s.market.cityAvg), yoy: -12.45, qoq: -10.25, mom: -11.75, series: s.market.series.map((y) => ({ ...y, v: x(y.v) })), districts: s.market.districts.map((y) => ({ ...y, v: x(y.v), yoy: -12.45 })) });
  s.technical = { ...s.technical, seismic: { year: 2018 }, energy: { ep: 245.85 }, deductions: [{ label: 'Impianti e certificati', amount: x(12500) * times }, { label: 'Tetto', amount: x(125000) * times }] };
  s.approaches = {
    income: { on: true, rentMonthly: x(1450) * times, vacancy: 12.5, opex: 18.75, capRate: 12.75 },
    cost: { on: true, landValue: x(185000) * times, unitCost: x(1650), area: 1355.75, fees: 12.5, profit: 15.5, depreciation: 22.5 },
    residual: { on: true, sellArea: 2505.5, unitPrice: x(4600), buildCost: x(385000) * times, fees: 12.5, finance: 14.55, profit: 18.5, saleCosts: 13.5 }, weights: { market: 70, income: 10, cost: 10, residual: 10 },
  };
  return s;
};
describe('sizes: long numbers', { concurrency }, () => {
  each([[320, 17, ['hu']], [360, 17, ['it']], [360, 22, ['pl']], [360, 34, ['hu']], [820, 34, ['it']], [360, 20.3, []], [744, 23, []], [820, 24.5, []], [1100, 17, []]], Object.keys(COUNTRY), 'a number in every field', async (page, lang, width) => {
    const [country, rate] = COUNTRY[lang];
    await page.setInputFiles('#file-open', { name: `${country}.json`, mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(full(country, rate, width < 600 ? 10 : 1))) });
    await page.waitForFunction((x) => !!window.__valesta.state && window.__valesta.state.meta.reportNo === x, country);
  });
});
