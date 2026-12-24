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
// A phone with larger letters: the interface follows them and stays usable, the pages of the report are those of the computer.
const test = require('node:test');
const assert = require('node:assert/strict');
const { PHONE, COMPUTER, address, serve, visitor, first, ready, is, next, overflow, larger, property, comparables } = require('./page-kit.js');
const { appleLetters } = require('./edges.js');
const I18N = require('../src/js/i18n.js');
// WebKit on Linux and on Windows measures the letters in the dots of the screen: there both screens have the same ones. An iPhone and a Mac do not.
const DESK = process.env.VALESTA_ENGINE === 'Safari' ? { ...COMPUTER, deviceScaleFactor: PHONE.deviceScaleFactor } : COMPUTER;

const short = async (page) => {
  await page.click('.hm-hero [data-action="new"]');
  await property(page);
  await next(page);
  await comparables(page);
  await next(page);
  await is(page, 'quick 3');
  await page.waitForFunction(() => window.__valesta.result && window.__valesta.result.total > 0);
};
// The pages as they are printed: how much each one is made smaller to fit, and the size of its first words.
const paper = (page) => page.evaluate(() => {
  window.__valesta.buildReportHtml();
  const size = (p) => { const x = p.querySelector('.pg-body p, .pg-body td, .cv-title, h1'); return x ? Math.round(parseFloat(getComputedStyle(x).fontSize) * 100) / 100 : 0; };
  return { fit: window.__valesta.fit, sizes: [...document.querySelectorAll('#report .page')].map(size) };
});

const same = (got, wanted) => {
  assert.deepEqual(Object.keys(got.fit), Object.keys(wanted.fit));
  Object.keys(wanted.fit).forEach((k) => assert.ok(Math.abs(got.fit[k] - wanted.fit[k]) < 0.01, `page ${k}: ${got.fit[k]} for ${wanted.fit[k]}`));
  got.sizes.forEach((x, i) => assert.ok(Math.abs(x - wanted.sizes[i]) < 0.1, `page ${i + 1}: ${x} px for ${wanted.sizes[i]}`));
};

test('letters: on a phone with larger letters the report has the same pages, with the same sizes, as on a computer', async (t) => {
  const computer = await first(t, DESK);
  await short(computer);
  const wanted = await paper(computer);
  assert.ok(wanted.sizes.length > 8 && wanted.sizes.every((x) => x > 5), JSON.stringify(wanted));
  serve(t, 'index.html', larger(1.5));
  const phone = await first(t, PHONE);
  assert.equal(await phone.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--letters').trim()), '1.5');
  assert.equal(await phone.evaluate(() => getComputedStyle(document.body).fontSize), '21px', 'the interface has the letters of the phone');
  await short(phone);
  same(await paper(phone), wanted);
});

test('letters: an iPhone tells how large they are, and the page follows, also while it is open; the pages of the report do not', async (t) => {
  const computer = await first(t, DESK);
  await short(computer);
  const wanted = await paper(computer);
  const phone = await visitor(t, PHONE);
  await phone.context().addInitScript(appleLetters, 23); // the largest of the usual sizes
  await phone.goto(address());
  await ready(phone);
  const now = () => phone.evaluate(() => [getComputedStyle(document.body).fontSize, document.documentElement.style.getPropertyValue('--letters'), document.documentElement.dataset.letters || '']);
  assert.deepEqual(await now(), ['18.9px', '1.35', 'large']);
  await short(phone);
  same(await paper(phone), wanted);
  // The person changes them, and comes back to Valesta.
  const line = () => phone.innerText('.vp-axis');
  const before = await line();
  await phone.evaluate(() => window.__body(53));
  await phone.waitForFunction(() => document.documentElement.dataset.letters === 'largest');
  assert.deepEqual(await now(), ['28px', '2', 'largest'], 'no more than 200 %');
  assert.notEqual(await line(), before, 'the line of the prices is drawn again, with the numbers that have room');
  same(await paper(phone), wanted);
  await phone.evaluate(() => window.__body(14));
  await phone.waitForFunction(() => !document.documentElement.dataset.letters);
  assert.deepEqual(await now(), ['14px', '', ''], 'never smaller than the usual size');
  same(await paper(phone), wanted);
});

// The words of the bars that are cut, broken in the middle or out of the window.
const broken = () => {
  const out = [];
  const range = document.createRange();
  // A name that is only for a reading voice is in a box of one pixel.
  const unseen = (el) => { for (let x = el; x; x = x.parentElement) if (x.getBoundingClientRect().width < 2 && getComputedStyle(x).overflow === 'hidden') return true; return false; };
  for (const box of document.querySelectorAll('.top, .q-bar, .bottomnav, .step-nav, .q-nav, .vp-axis')) {
    if (!box.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
    const walk = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const p = n.parentElement;
      if (!n.data.trim() || p.closest('svg, [hidden]') || !p.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) || unseen(p)) continue;
      const frame = p.closest('button, .brandmark, .tb-doc, .q-n, .top') || box;
      const f = frame.getBoundingClientRect();
      for (const m of n.data.matchAll(/\S+/g)) {
        range.setStart(n, m.index);
        range.setEnd(n, m.index + m[0].length);
        const rects = [...range.getClientRects()];
        const say = (why) => out.push(`${box.className.split(' ')[0]} «${m[0]}» ${why}`);
        if (new Set(rects.map((r) => Math.round(r.top))).size > 1) say('broken');
        else if (rects.some((r) => r.left < -1 || r.right > innerWidth + 1)) say('out of the window');
        else if (rects.some((r) => r.top < f.top - 3 || r.bottom > f.bottom + 3)) say(`out of its box: ${Math.round(rects[0].top)}–${Math.round(rects[0].bottom)} in ${Math.round(f.top)}–${Math.round(f.bottom)}`);
      }
    }
  }
  const go = document.querySelector('.q-bar');
  if (go && go.getBoundingClientRect().height > innerHeight * 0.27) out.push(`the bar takes ${Math.round(go.getBoundingClientRect().height)} px of ${innerHeight}`);
  return out;
};
const NARROW = { ...PHONE, viewport: { width: 320, height: 640 } };
for (const [k, size] of [[1.3, PHONE], [1.7, PHONE], [2, PHONE], [1, NARROW], [1.3, NARROW]]) {
  test(`letters: with letters at ${Math.round(k * 100)} % on a phone of ${size.viewport.width} px the bars have their words whole and nothing goes out of the screen`, async (t) => {
    serve(t, 'index.html', larger(k));
    const page = await first(t, size);
    // What counts is how many letters a line has: 130 % on 320 px is as 146 % on 360 px.
    const need = k * Math.max(1, 360 / size.viewport.width);
    assert.equal(await page.evaluate(() => document.documentElement.dataset.letters || ''), need < 1.2 ? '' : need < 1.45 ? 'large' : 'largest');
    const look = async (where) => {
      await page.waitForTimeout(120);
      assert.deepEqual(await page.evaluate(broken), [], where);
      assert.ok(await overflow(page) <= 1, `${where}: the page goes sideways`);
    };
    await look('home');
    await short(page);
    await look('value');
    for (const n of [1, 2]) { await page.evaluate((x) => window.__valesta.goQuick(x), n); await look(`part ${n}`); }
    await page.evaluate(() => window.__valesta.goVisit());
    await look('visit');
    for (const step of ['features', 'comps', 'result', 'deliver']) { await page.evaluate((s) => window.__valesta.goStep(s), step); await look(step); }
    await page.evaluate(() => window.__valesta.goHome());
    await look('home with a valuation');
  });
}

// A browser that has the dictionary of the language (an iPhone, an Android phone, Firefox) also divides the words that have room in the next
// line. With large letters a short word is read better whole: only a long one is divided, and with a hyphen. Chrome on a computer may have no
// dictionary: there the rules are looked at.
const divided = (limit) => {
  const out = new Set();
  const range = document.createRange();
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const p = n.parentElement;
    if (!n.data.trim() || p.closest('script, style, svg, select, .report, .bottomnav, [hidden]') || !p.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
    const c = getComputedStyle(p);
    const auto = c.hyphens === 'auto';
    const name = `${p.tagName.toLowerCase()}.${p.className || p.parentElement.className}`;
    if (auto && !(parseInt(c.hyphenateLimitChars, 10) >= limit)) out.add(`${name}: divides any word`);
    const article = n === p.firstChild && /’$/.test((p.previousSibling || {}).textContent || '') ? '’’' : '';
    for (const m of n.data.matchAll(/[\p{L}\p{M}\u00ad’]{4,}/gu)) {
      if (/[\u2e80-\u9fff\u00ad]/.test(m[0])) continue;
      // For a browser a word is all that has no usual space in it: also its article, its full stop, what a no-break space joins.
      const whole = (article + n.data.slice(0, m.index)).match(/[^ \n]*$/)[0] + n.data.slice(m.index).match(/^[^ \n]*/)[0];
      if (auto && whole.length >= limit) continue;
      range.setStart(n, m.index);
      range.setEnd(n, m.index + m[0].length);
      if (new Set([...range.getClientRects()].filter((r) => r.width > 0.5).map((r) => Math.round(r.top))).size > 1) out.add(`${name}: «${m[0]}»${auto ? '' : ' without a hyphen'}`);
    }
  }
  return [...out];
};
const LANGS = process.env.VALESTA_LANGS ? I18N.LANGS : ['it', 'de'];
for (const lang of LANGS) {
  for (const [size, limit] of [[PHONE, 12], [NARROW, 9]]) {
    test(`letters: ${lang}, at 200 % on a phone of ${size.viewport.width} px only a word of ${limit} letters or more is divided, with a hyphen`, async (t) => {
      serve(t, 'index.html', larger(2));
      const page = await first(t, { ...size, locale: lang });
      const look = async (where) => { await page.waitForTimeout(100); assert.deepEqual(await page.evaluate(divided, limit), [], where); };
      await look('home');
      await page.locator('[data-action="home-demo"]').filter({ visible: true }).first().click();
      await is(page, 'quick 3');
      await look('value');
      for (const n of [1, 2]) { await page.evaluate((x) => window.__valesta.goQuick(x), n); await look(`part ${n}`); }
      await page.evaluate(() => window.__valesta.goVisit());
      await look('visit');
      for (const step of ['identity', 'features', 'areas', 'comps', 'marketdata', 'adjust', 'methods', 'result', 'checks', 'content', 'deliver']) { await page.evaluate((x) => window.__valesta.goStep(x), step); await look(step); }
    });
  }
}
