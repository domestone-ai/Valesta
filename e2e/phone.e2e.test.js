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
// The app on a phone, in Chrome with the screen and the touch of a phone: Back, the first start, the site visit.
// Run: node --test e2e/   (after a build: python -I build.py)
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright-core');
const ANDROID = require('./android.js');

const DIST = path.join(__dirname, '..', 'dist');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };
const PHONE = { locale: 'it-IT', viewport: { width: 384, height: 752 }, deviceScaleFactor: 2.5, isMobile: true, hasTouch: true, ...ANDROID };
let server = null;
let browser = null;
let base = '';

before(async () => {
  assert.ok(fs.existsSync(path.join(DIST, 'Web', 'index.html')), 'build first: python -I build.py');
  server = http.createServer((req, res) => {
    const rel = decodeURIComponent(new URL(req.url, 'http://local').pathname).replace(/^\/+/, '') || 'index.html';
    const file = path.resolve(DIST, 'Web', rel);
    if (!file.startsWith(path.join(DIST, 'Web') + path.sep) || !fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}/`;
  for (const channel of ['chrome', 'msedge']) {
    try { browser = await chromium.launch({ channel, headless: true, ignoreDefaultArgs: ['--hide-scrollbars'] }); break; } catch (e) { /* try the next browser */ }
  }
  assert.ok(browser, 'Chrome or Edge not found');
});
after(async () => { if (browser) await browser.close(); if (server) server.close(); });

// A phone at the first start (every service off), with outside requests stopped and recorded.
async function phone(t, o) {
  const context = await browser.newContext(Object.assign({}, PHONE, o));
  t.after(() => context.close());
  const outside = [];
  await context.route((u) => /^https?:$/.test(u.protocol) && !u.href.startsWith(base), (r) => { outside.push(r.request().url()); return r.abort(); });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(base);
  await page.waitForFunction(() => !!window.__valesta);
  t.after(() => { assert.deepEqual(errors, [], 'no errors in the page'); assert.deepEqual(outside, [], 'nothing leaves the phone'); });
  return page;
}
const at = (page) => page.evaluate(() => (window.__valesta.screen === 'step' ? window.__valesta.step : window.__valesta.screen));
const settled = (page) => page.evaluate(() => new Promise((r) => setTimeout(() => requestAnimationFrame(r), 60)));

test('phone: Back closes what is open, then returns to the screens seen before', async (t) => {
  const page = await phone(t);
  const back = async () => { await page.goBack({ waitUntil: 'commit' }).catch(() => null); await settled(page); };
  await page.evaluate(() => window.__valesta.goHome());
  await page.evaluate(() => window.__valesta.goStep('photos'));
  await page.evaluate(() => window.__valesta.goStep('result'));
  await page.tap('#menu-btn');
  assert.equal(await page.locator('#menu.open').count(), 1);
  await back();
  assert.equal(await page.locator('#menu.open').count(), 0, 'the menu closes');
  assert.equal(await at(page), 'result', 'the step stays');
  await back();
  assert.equal(await at(page), 'photos');
  await back();
  assert.equal(await at(page), 'home');
});

test('phone: Back in the Android app (ValestaBack) leaves only from the list of valuations', async (t) => {
  const page = await phone(t);
  await page.evaluate(() => window.__valesta.goStep('photos'));
  await page.tap('#ctx-toggle');
  assert.equal(await page.evaluate(() => window.ValestaBack()), true);
  await settled(page);
  assert.equal(await page.locator('#ctx.open').count(), 0, 'the panel closes');
  for (let i = 0; i < 6 && await at(page) !== 'home'; i++) { assert.equal(await page.evaluate(() => window.ValestaBack()), true); await settled(page); }
  assert.equal(await at(page), 'home');
  assert.equal(await page.evaluate(() => window.ValestaBack()), false);
});

test('phone: the bar of the browser has the colour of the header, light and dark', async (t) => {
  const page = await phone(t);
  const colours = () => page.evaluate(() => [document.querySelector('meta[name="theme-color"]').content, getComputedStyle(document.documentElement).getPropertyValue('--ui-panel').trim()]);
  const [light, header] = await colours();
  assert.equal(light, header);
  await page.emulateMedia({ colorScheme: 'dark' });
  for (let i = 0; i < 60 && (await colours())[0] === light; i++) await page.waitForTimeout(50); // the browser tells the page a little later
  const [dark, header2] = await colours();
  assert.equal(dark, header2);
  assert.notEqual(dark, light);
});

test('phone: the closed panel is not there for the keyboard, for a reading voice and for the browser that draws', async (t) => {
  const page = await phone(t);
  await page.evaluate(() => window.__valesta.goStep('photos'));
  const enters = () => page.evaluate(() => { const b = document.querySelector('#ctx .ctx-close'); b.focus(); return document.activeElement === b; });
  assert.equal(await enters(), false, 'closed');
  await page.tap('#ctx-toggle');
  assert.equal(await enters(), true, 'open');
  const closed = async (how) => {
    await page.waitForFunction(() => getComputedStyle(document.querySelector('#ctx')).visibility === 'hidden');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'ctx-toggle', `${how}: the focus goes back to the button that opens it`);
    assert.equal(await enters(), false, how);
  };
  await page.keyboard.press('Escape');
  await closed('closed with Escape');
  await page.tap('#ctx-toggle');
  await page.focus('#ctx .ctx-close');
  await page.keyboard.press('Enter'); // with a finger, in Safari, the focus is on no button
  await closed('closed with its button');
  await page.emulateMedia({ media: 'print' });
  const sheets = await page.evaluate(() => [...document.querySelectorAll('#report .page')].map((x) => x.checkVisibility({ visibilityProperty: true }) && x.offsetHeight > 1000));
  assert.ok(sheets.length > 5 && sheets.every(Boolean), 'the report is printed all the same');
});

// Safari on an iPhone has no «Save as PDF» in its print window, and the window covers the whole page: what to touch is said before.
// Safari, and Chrome on Android, lay the keyboard over the page: only visualViewport tells how much of the page is left.
test('tablet: the commands that are found end above the keyboard, also when it comes over the page', async (t) => {
  const page = await phone(t, { viewport: { width: 1180, height: 746 }, deviceScaleFactor: 1 });
  await page.evaluate(() => window.__valesta.goStep('identity'));
  const keyboard = (height) => page.evaluate((h) => {
    Object.defineProperty(VisualViewport.prototype, 'height', { // on the prototype: WebKit does not keep what is written on the object
      get: () => innerHeight - h, configurable: true });
    window.visualViewport.dispatchEvent(new Event('resize'));
  }, height);
  const list = () => page.evaluate(async () => {
    await Promise.all(document.getAnimations().map((x) => x.finished.catch(() => {})));
    const l = document.querySelector('#pal-list');
    return { foot: Math.round(l.getBoundingClientRect().bottom), height: l.offsetHeight, goesOn: l.scrollHeight > l.clientHeight };
  });
  await page.click('#cmd-btn');
  const whole = await list();
  await keyboard(400);
  const low = await list();
  assert.ok(low.foot <= 746 - 400, `the list ends at ${low.foot}, the keyboard begins at ${746 - 400}`);
  assert.ok(low.height >= 120 && low.goesOn, 'there is room for some commands, and the others come with the finger');
  await keyboard(0);
  assert.deepEqual(await list(), whole, 'without the keyboard the list is long again');
  // The window opens when the keyboard is already there.
  await page.keyboard.press('Escape');
  await keyboard(400);
  await page.click('#cmd-btn');
  assert.ok((await list()).foot <= 746 - 400);
});

test('on an iPhone the web version says before the print window how the PDF is saved', async (t) => {
  const page = await phone(t, { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1' });
  await page.evaluate(() => { window.__prints = 0; window.print = () => { window.__prints += 1; window.dispatchEvent(new Event('afterprint')); }; window.__valesta.goStep('deliver'); });
  await page.tap('#main [data-action="print"]');
  await page.waitForSelector('#dlg[open] .dlg-text');
  assert.match(await page.innerText('#dlg'), /Condividi.*Salva su File/s);
  assert.equal(await page.evaluate(() => window.__prints), 0, 'the print window waits');
  assert.equal(await page.locator('#toast.show').count(), 0, 'and nothing speaks of «Salva come PDF»');
  await page.tap('#dlg [data-action="dlg-close"]');
  await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => window.__prints), 0, 'who closes the window prints nothing');
  await page.tap('#main [data-action="print"]');
  await page.tap('#dlg [data-action="dlg-pick"][data-v="go"]');
  await page.waitForFunction(() => window.__prints === 1);
});
