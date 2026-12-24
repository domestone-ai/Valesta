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
// What the tests of the first screen, of the short path, of the copy and paste, of the web app, of the installation page and of the privacy policy share:
// the web app served from dist/Web, as somebody finds it the first time, on a computer or on a phone. Nothing may leave the device
// and no error may be in the page.
const { before, after } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright-core');
const ANDROID = require('./android.js');

const DIST = path.join(__dirname, '..', 'dist', 'Web');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const COMPUTER = { viewport: { width: 1360, height: 860 } };
const PHONE = { viewport: { width: 384, height: 752 }, deviceScaleFactor: 2.5, isMobile: true, hasTouch: true, ...ANDROID };
// How long a test waits for the page, in milliseconds: a good answer comes at once. The limit is for a computer that is busy with other work,
// and for the engine of Safari, that is slower there.
const WAIT = process.env.VALESTA_ENGINE ? 40000 : 20000;
let server = null;
let browser = null;
let base = '';
let gone = false; // the network
// What Chrome, Firefox and WebKit write by themselves when a request does not arrive or is refused.
const REFUSED = /Failed to load resource|blocked by CORS policy|Cross-Origin Request Blocked|not allowed by Access-Control-Allow-Origin|due to access control checks|^Not allowed to request resource$/;
const REFUSED_IN_WEBKIT = /^(Fetch API cannot load|Not allowed to request resource$)/; // there it is an error of the page, also when the page expects it
const fresh = new Map(); // the files of a new version, on the server in the place of the built ones

before(async () => {
  assert.ok(fs.existsSync(path.join(DIST, 'index.html')), 'build first: python -I build.py');
  server = http.createServer((req, res) => {
    if (gone) { req.socket.destroy(); return; }
    const rel = decodeURIComponent(new URL(req.url, 'http://local').pathname).replace(/^\/+/, '').replace(/(^|\/)$/, '$1index.html'); // a folder: its page, as on GitHub Pages
    const file = path.resolve(DIST, rel);
    if (!file.startsWith(DIST + path.sep) || !fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
    // As GitHub Pages does: a copy is good for ten minutes, then the browser asks whether the file has changed.
    const body = fresh.has(rel) ? Buffer.from(fresh.get(rel)) : fs.readFileSync(file);
    const tag = `"${crypto.createHash('sha1').update(body).digest('hex')}"`;
    const same = req.headers['if-none-match'] === tag;
    res.writeHead(same ? 304 : 200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'max-age=600', ETag: tag });
    res.end(same ? undefined : body);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}/`;
  // With the scrollbars of a computer, that take their room beside the page: by itself Chrome without a window hides them.
  for (const channel of ['chrome', 'msedge']) {
    try { browser = await chromium.launch({ channel, headless: true, ignoreDefaultArgs: ['--hide-scrollbars'] }); break; } catch (e) { /* try the next browser */ }
  }
  assert.ok(browser, 'Chrome or Edge not found');
});
after(async () => { if (browser) await browser.close(); if (server) server.close(); });

// A browser with nothing stored, in Italian, that stops and records what would leave the device, and the errors of the page.
async function visitor(t, o) {
  const context = await browser.newContext(Object.assign({ locale: 'it-IT' }, COMPUTER, o));
  t.after(() => context.close());
  const outside = [];
  await context.route((u) => /^https?:$/.test(u.protocol) && !u.href.startsWith(base), (r) => { outside.push(r.request().url()); return r.abort(); });
  const page = await context.newPage();
  page.setDefaultTimeout(WAIT);
  const errors = [];
  page.on('pageerror', (e) => { if (!REFUSED_IN_WEBKIT.test(e)) errors.push(String(e)); });
  page.on('console', (m) => { if (m.type() === 'error' && !REFUSED.test(m.text())) errors.push(m.text()); });
  t.after(() => { assert.deepEqual(errors, [], 'no errors in the page'); assert.deepEqual(outside, [], 'nothing leaves the device'); });
  return page;
}
// The app as somebody finds it the first time.
async function first(t, o) {
  const page = await visitor(t, o);
  await page.context().addInitScript(() => { window.print = () => { window.__printed = document.getElementById('report').textContent; window.dispatchEvent(new Event('afterprint')); }; });
  await page.goto(base);
  await ready(page);
  return page;
}
const ready = (page) => page.waitForFunction(() => !!window.__valesta);
const at = (page) => page.evaluate(() => { const v = window.__valesta; return [v.screen, v.screen === 'step' ? v.step : v.screen === 'quick' ? v.part : ''].filter(Boolean).join(' '); });
// The screen that a click opens: the valuation that leaves is saved first.
const is = async (page, where, why) => { for (const end = Date.now() + WAIT / 2; await at(page) !== where && Date.now() < end;) await page.waitForTimeout(50); assert.equal(await at(page), where, why || `the screen ${where}`); };
const state = (page) => page.evaluate(() => window.__valesta.state);
const kept = (page) => page.evaluate(() => window.ValestaStore.list().then((l) => l.map((r) => r.title)));
const soon = async (page, f, arg) => { for (const end = Date.now() + WAIT / 2; Date.now() < end;) { if (await page.evaluate(f, arg)) return; await page.waitForTimeout(50); } assert.fail(`not in time: ${f}`); };
const next = (page) => page.click('.q-next');
const put = (page, bind, value) => page.fill(`[data-bind="${bind}"]`, String(value));
// A new version on the server, for the rest of this test.
const serve = (t, name, change) => { t.after(() => fresh.delete(name)); fresh.set(name, change(fs.readFileSync(path.join(DIST, name), 'utf8'))); };
// The network goes away, and comes back. In a test, the "offline" of Firefox stops a page before its service worker can answer: there only
// the server goes.
const network = async (page, on) => { gone = !on; if (process.env.VALESTA_ENGINE !== 'Firefox') await page.context().setOffline(!on); };
const overflow = (page) => page.evaluate(async () => {
  // A step comes in from the side, and until then it is a little wider (the style hides it): on a computer that is busy this takes longer.
  const comes = document.querySelector('.main-in');
  if (comes) await Promise.all(comes.getAnimations().map((x) => x.finished.catch(() => {})));
  return Math.max(...[document.documentElement, document.querySelector('.main')].filter(Boolean).map((x) => x.scrollWidth - x.clientWidth));
});

// What the Android app does on a phone with larger letters (Settings, Display, Font size): every letter and every height of a line
// is k times as large, the boxes are not. For serve(): the page with its sizes multiplied.
const larger = (k) => (html) => html.replace(/(<style id="css-(?:report|app)">)([\s\S]*?)(<\/style>)/g, (all, open, css, close) => open
  + css.replace(/\b(font|font-size|line-height):([^;{}]*)/g, (rule, name, v) => `${name}:${v.replace(/([\d.]+)(px|pt|vw|cqw|cqi)\b/g, (x, n, unit) => `${n * k}${unit}`)}`) + close);

// The nine data of a value: address, type, area, and price and area of three comparables.
const COMPS = [[205000, 88], [231000, 97], [189000, 84]];
async function property(page) {
  await put(page, 'subject.address', 'Via dei Tigli 4');
  await page.click('[data-action="q-type"][data-key="RES.APARTMENT"]');
  await put(page, 'subject.areaBuilt', 92);
}
async function comparables(page) {
  for (const [i, [price, area]] of COMPS.entries()) {
    await put(page, `comparables.${i}.price`, price);
    await put(page, `comparables.${i}.areaBuilt`, area);
  }
}

module.exports = { DIST, COMPUTER, PHONE, COMPS, address: () => base, serve, network, visitor, first, ready, at, is, state, kept, soon, next, put, overflow, larger, property, comparables };
