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
// The privacy policy (dist/Web/privacy/), in a real browser: in the language of the person, whole on every screen, closed to every other
// server, and one touch from the app. What it says against what the code does: tests/privacy.test.js. Needs "npm install" and a build
// (python -I build.py). Run: npm run test:e2e
const { test } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { DIST, COMPUTER, PHONE, address, visitor, first, ready, soon, overflow } = require('./page-kit.js');

const html = () => fs.readFileSync(path.join(DIST, 'privacy', 'index.html'), 'utf8');
const TITLE = { en: 'Privacy policy', it: 'Informativa sulla privacy' };
async function open(t, o, where) {
  const page = await visitor(t, o);
  await page.goto(`${address()}privacy/${where || ''}`);
  return page;
}
// What a person sees: the titles on the screen, the language that is on, the drawings.
const seen = (page) => page.evaluate(() => {
  const shown = (sel) => [...document.querySelectorAll(sel)].filter((x) => x.checkVisibility());
  return { titles: shown('h1').map((x) => x.textContent), lang: document.documentElement.lang, on: [...document.querySelectorAll('[aria-current="true"]')].map((x) => x.lang), art: shown('.pn-art img').map((x) => x.getAttribute('src')) };
});

test('policy: the built page is whole and closed: one script of its own, nothing from another server', () => {
  const page = html();
  assert.doesNotMatch(page, /\/\*@|<!--@|@[A-Z_]+@/, 'every part is in its place');
  assert.ok(page.length < 80 * 1024, `the page weighs ${Math.round(page.length / 1024)} KB`);
  assert.deepEqual(fs.readdirSync(path.join(DIST, 'privacy')).sort(), ['index.html', 'privacy.en.dark.svg', 'privacy.en.svg', 'privacy.it.dark.svg', 'privacy.it.svg']);
  const policy = /http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(page)[1];
  const [script] = Array.from(page.matchAll(/<script>([\s\S]*?)<\/script>/g), (m) => `'sha256-${crypto.createHash('sha256').update(m[1], 'utf8').digest('base64')}'`);
  assert.match(policy, /^default-src 'none'; /);
  assert.ok(policy.includes(`script-src ${script};`), 'the script by its hash');
  assert.doesNotMatch(policy, /https?:|unsafe-eval|\*/, 'no other server');
});

test('policy: it speaks the language of the person, or the one of the link; the other one is one touch away', async (t) => {
  const page = await open(t, PHONE);
  assert.deepEqual(await seen(page), { titles: [TITLE.it], lang: 'it', on: ['it'], art: ['privacy.it.svg'] });
  await page.click('.pn-lang a[lang="en"]');
  await soon(page, () => document.documentElement.lang === 'en');
  assert.deepEqual(await seen(page), { titles: [TITLE.en], lang: 'en', on: ['en'], art: ['privacy.en.svg'] });
  assert.equal(new URL(page.url()).hash, '#en', 'the address to send to somebody');
  const german = await open(t, Object.assign({}, COMPUTER, { locale: 'de-DE', colorScheme: 'dark' }));
  assert.deepEqual(await seen(german), { titles: [TITLE.en], lang: 'en', on: ['en'], art: ['privacy.en.dark.svg'] });
  const link = await open(t, Object.assign({}, COMPUTER, { locale: 'de-DE' }), '#it');
  assert.deepEqual((await seen(link)).titles, [TITLE.it]);
});

test('policy: without scripts both languages are there, one after the other', async (t) => {
  const page = await open(t, Object.assign({}, COMPUTER, { javaScriptEnabled: false }));
  assert.deepEqual(await page.locator('h1').allTextContents(), [TITLE.en, TITLE.it]);
  for (const lang of ['en', 'it']) assert.ok(await page.locator(`.pn[lang="${lang}"] h1`).isVisible(), lang);
});

test('policy: on every screen it is whole, with its drawing and its letters', async (t) => {
  for (const [name, o] of [['a small phone', { ...PHONE, viewport: { width: 320, height: 568 } }], ['a phone', PHONE], ['a tablet', { ...PHONE, viewport: { width: 820, height: 1180 } }], ['a computer', COMPUTER]]) {
    for (const lang of ['en', 'it']) {
      const page = await open(t, o, `#${lang}`);
      assert.ok(await overflow(page) <= 0, `${name}, ${lang}: nothing goes out of the page`);
      const out = await page.evaluate(() => [...document.querySelectorAll('.pn :is(h1, h2, h3, p, li, code, img), .top a')].filter((x) => x.checkVisibility()).map((x) => [x.textContent.slice(0, 40), x.getBoundingClientRect()]).filter(([, r]) => r.left < 0 || r.right > innerWidth + 0.5).map(([s]) => s));
      assert.deepEqual(out, [], `${name}, ${lang}`);
      await soon(page, () => { const img = [...document.querySelectorAll('.pn-art img')].find((x) => x.checkVisibility()); return img.complete && img.naturalWidth === 680 && img.alt.length > 100; });
      await soon(page, () => document.fonts.ready.then((f) => [...f].filter((x) => x.status === 'loaded').map((x) => x.family.replace(/"/g, '')).sort().join() === 'Inter,Literata'));
      const small = await page.evaluate(() => [...document.querySelectorAll('.pn-lang a')].map((x) => x.getBoundingClientRect()).filter((r) => r.height < 44 || r.width < 44).length);
      assert.equal(small, 0, `${name}: the languages are large enough for a finger`);
    }
  }
});

test('policy: the app leads to it from its privacy window, in the language of the app, and says before what is on', async (t) => {
  const page = await first(t, PHONE);
  await page.evaluate(() => document.querySelector('[data-action="privacy"]').click());
  const link = page.locator('#dlg .priv a[target="_blank"]').first();
  assert.equal(await link.innerText(), TITLE.it);
  assert.equal(await link.getAttribute('href'), 'https://domestone-ai.github.io/Valesta/privacy/#it');
  assert.equal(await page.locator('#dlg .priv-st.on').count(), 0, 'every service is off until the person turns it on');
  // The defaults that the policy tells: the name of the client stays out, and the key is not kept.
  await page.evaluate(() => { document.querySelector('#dlg [data-action="dlg-close"]').click(); window.ValestaAI.open(); });
  await page.evaluate(() => { if (!document.querySelector('[data-ai="use"]')) document.querySelector('[data-ai="settings"]').click(); document.querySelector('[data-ai="use"]').click(); });
  assert.deepEqual(await page.$$eval('#ai-settings :is([data-set="redact"], [data-set="remember"])', (l) => l.map((x) => [x.dataset.set, x.checked]).sort()), [['redact', true], ['remember', false]]);
});

test('policy: with the web app installed it still comes from the network, not the app in its place', async (t) => {
  const page = await first(t, PHONE);
  await soon(page, () => navigator.serviceWorker.ready.then(() => true));
  await page.reload();
  await ready(page);
  await soon(page, () => !!navigator.serviceWorker.controller);
  const got = await page.goto(`${address()}privacy/`);
  assert.equal(got.fromServiceWorker(), false, 'a new version is seen at once');
  assert.deepEqual((await seen(page)).titles, [TITLE.it]);
});

test('policy: the installation page leads to it', async (t) => {
  const page = await visitor(t, PHONE);
  await page.goto(`${address()}install/`);
  await page.click('footer a[href^="../privacy/"]');
  await soon(page, () => /privacy/.test(location.pathname));
  assert.deepEqual((await seen(page)).titles, [TITLE.it]);
});
