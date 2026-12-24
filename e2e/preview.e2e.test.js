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
// The report on the screen has the lines of the report on paper, at every size: in the preview of the app and in the HTML file that a
// client opens on a telephone. (WebKit draws no text smaller than 9 px that is laid out with zoom.)
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright-core');

const APP = path.join(__dirname, '..', 'dist', 'Valesta.html');
let browser = null;
before(async () => {
  assert.ok(fs.existsSync(APP), 'build first: python -I build.py');
  for (const channel of ['chrome', 'msedge']) {
    try { browser = await chromium.launch({ channel, headless: true, ignoreDefaultArgs: ['--hide-scrollbars'] }); break; } catch (e) { /* try the next browser */ }
  }
  assert.ok(browser, 'Chrome or Edge not found');
});
after(async () => { if (browser) await browser.close(); });

async function open(t, o) {
  const context = await browser.newContext(Object.assign({ locale: 'it-IT', acceptDownloads: true }, o));
  t.after(() => context.close());
  const page = await context.newPage();
  await page.goto(pathToFileURL(APP).href);
  await page.waitForFunction(() => !!window.__valesta);
  await page.evaluate(() => window.__valesta.goStep('identity')); // the pages are drawn beside the steps
  await page.waitForFunction(() => document.querySelectorAll('#report .page').length > 5);
  await page.evaluate(() => document.fonts.ready);
  return page;
}
// Every page as a list of its lines: where each piece of text begins, in dots of a page of 794.
const lines = () => {
  const out = [];
  document.querySelectorAll('.report .page').forEach((page) => {
    const p = page.getBoundingClientRect();
    const k = 794 / p.width;
    const all = document.createTreeWalker(page, NodeFilter.SHOW_TEXT);
    const mine = [];
    while (all.nextNode()) {
      if (!all.currentNode.data.trim()) continue;
      const r = document.createRange();
      r.selectNodeContents(all.currentNode);
      for (const x of r.getClientRects()) mine.push([Math.round((x.left - p.left) * k), Math.round((x.top - p.top) * k), Math.round(x.height * k)]);
    }
    out.push(mine);
  });
  return out;
};
const same = (a, b, what, room) => { // room: how many dots of the page a line can be away; Safari gives the measures of a drawing in whole dots of the screen
  assert.equal(a.length, b.length, `${what}: the pages`);
  a.forEach((x, i) => {
    assert.equal(x.length, b[i].length, `${what}: the lines of page ${i + 1}`);
    const off = x.find((l, j) => l.some((v, k) => Math.abs(v - b[i][j][k]) > (room || 2)));
    assert.ok(!off, `${what}: page ${i + 1}, a line is at ${off} and not at ${off && b[i][x.indexOf(off)]}`);
  });
};
const screen = { width: 390, height: 844 };

test('preview: on a small screen and at every size the pages have the lines of the paper', async (t) => {
  const page = await open(t, { viewport: { width: 1500, height: 900 } });
  const at = (z) => page.evaluate((x) => { document.querySelector('#report').classList.remove('spread'); document.querySelector('#report').style.setProperty('--zoom', x); }, z);
  await at(1);
  const paper = await page.evaluate(lines);
  for (const z of [0.25, 0.45, 0.8, 1.6]) { await at(z); same(await page.evaluate(lines), paper, `at ${z}`, Math.max(2, 1 / z)); }
  await page.setViewportSize(screen);
  await page.waitForFunction(() => parseFloat(getComputedStyle(document.querySelector('#report')).getPropertyValue('--zoom')) < 0.6);
  await page.evaluate(() => document.querySelector('[data-action="ctx-toggle"]').click());
  await page.waitForFunction(() => document.querySelector('.page--cover').getBoundingClientRect().left >= 0 && !document.querySelector('#ctx').getAnimations().length); // the panel has come up
  same(await page.evaluate(lines), paper, 'on a telephone');
  assert.equal(await page.innerText('#pv-ovf'), '', 'no text is too long');
  const [cover, second, box] = await page.evaluate(() => [...[...document.querySelectorAll('#report .page')].slice(0, 2), document.querySelector('#pv-scroll')].map((x) => { const r = x.getBoundingClientRect(); return [r.left, r.right, r.top, r.bottom].map(Math.round); }));
  assert.ok(cover[0] >= box[0] && cover[1] <= box[1], `the page is inside: ${cover} in ${box}`);
  assert.ok(second[2] - cover[3] > 0 && second[2] - cover[3] < 24, `the next page follows: ${cover[3]}, ${second[2]}`);
  assert.equal(await page.evaluate(() => { const s = document.querySelector('#pv-scroll'); return s.scrollWidth - s.clientWidth; }), 0, 'nothing to scroll to the side');
});

test('preview: two pages side by side on a wide screen', async (t) => {
  const page = await open(t, { viewport: { width: 1900, height: 1000 } });
  await page.evaluate(() => document.querySelector('[data-action="preview-full"]').click());
  await page.waitForSelector('#report.spread');
  const [a, b, c] = await page.evaluate(() => [...document.querySelectorAll('#report .page')].slice(0, 3).map((x) => { const r = x.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom }; }));
  assert.ok(Math.abs(b.t - c.t) < 1 && c.l - b.r > 10 && c.l - b.r < 40, 'the second and the third');
  assert.ok(Math.abs(a.l - c.l) < 1 && b.t - a.b > 10 && b.t - a.b < 40, 'the cover above, on the right');
});

test('the HTML report on a telephone: the pages take the width of the screen and have the lines of the paper', async (t) => {
  const page = await open(t, { viewport: { width: 1500, height: 900 } });
  const [file] = await Promise.all([page.waitForEvent('download'), page.evaluate(() => document.querySelector('[data-action="export-html"]').click())]);
  const at = await file.path();
  const show = async (viewport) => {
    const context = await browser.newContext({ viewport, isMobile: viewport.width < 800, hasTouch: viewport.width < 800 });
    t.after(() => context.close());
    const p = await context.newPage();
    await p.route('**/report.html', (r) => r.fulfill({ contentType: 'text/html', body: fs.readFileSync(at) }));
    await p.goto('http://localhost/report.html');
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(200);
    return p;
  };
  const wide = await show({ width: 1200, height: 900 });
  const paper = await wide.evaluate(lines);
  const small = await show(screen);
  same(await small.evaluate(lines), paper, 'on a telephone');
  const seen = await small.evaluate(() => ({ all: document.scrollingElement.scrollWidth, pages: [...document.querySelectorAll('.page')].slice(0, 2).map((x) => { const r = x.getBoundingClientRect(); return [r.left, r.right, r.top, r.bottom].map(Math.round); }) }));
  assert.equal(seen.all, screen.width, 'nothing to scroll to the side');
  const [[l, r, , b], [, , top]] = seen.pages;
  assert.ok(l >= 4 && l <= 16 && screen.width - r >= 4 && screen.width - r <= 16, `the page takes the width: ${l} to ${r}`);
  assert.ok(top - b > 0 && top - b < 24, `the next page follows: ${b}, ${top}`);
});
