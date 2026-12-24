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
// A browser that is too old for Valesta says so, in the words of the person, and a browser of today says nothing.
const test = require('node:test');
const assert = require('node:assert/strict');
const { COMPUTER, PHONE, address, first, is, ready, visitor } = require('./page-kit.js');

// What an old browser answers. The engine of the test is a new one: only its answers change.
const old = (what) => `{ const real = CSS.supports.bind(CSS); CSS.supports = (...q) => !q.join(':').includes(${JSON.stringify(what)}) && real(...q); }`;
const WEBVIEW = 'Mozilla/5.0 (Linux; Android 7.0; SM-G920F; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/60.0.3112.116 Mobile Safari/537.36';
const open = async (t, o, what) => { const page = await visitor(t, o); await page.addInitScript(old(what)); await page.goto(address()); await ready(page); return page; };
const said = (page) => page.evaluate(() => { const x = document.getElementById('old-browser'); return x && x.offsetHeight ? x.innerText : ''; });

test('old browser: today nothing is said', async (t) => {
  const page = await first(t, COMPUTER);
  assert.equal(await page.locator('#old-browser').count(), 0);
});

for (const [what, name] of [[':has(', 'no :has()'], ['container-type', 'no container queries'], ['color-mix', 'no color-mix()']]) {
  test(`old browser: with ${name} Valesta says what to do, and the app can be used all the same`, async (t) => {
    const page = await open(t, COMPUTER, what);
    assert.match(await said(page), /Questo browser è troppo vecchio per Valesta[\s\S]*Chrome, Edge, Firefox o Safari/);
    await page.click('#old-browser button');
    assert.equal(await said(page), '');
    await page.click('.hm-hero [data-action="new"]');
    await is(page, 'quick 1');
  });
}

test('old browser: in the Android app the notice names the part of Android to update, and it fits a small phone', async (t) => {
  const page = await open(t, { ...PHONE, viewport: { width: 320, height: 640 }, locale: 'de-DE', userAgent: WEBVIEW }, 'color-mix');
  assert.match(await said(page), /Android System WebView[\s\S]*Play Store/);
  const box = await page.locator('#old-browser').boundingBox();
  assert.ok(box.x >= 0 && box.x + box.width <= 320 && box.height < 640 * 0.6, JSON.stringify(box));
});

test('old browser: in the Android app one touch opens the page of Google Play where the part is updated: Chrome up to Android 9, then the part itself', async (t) => {
  for (const [android, id] of [['7.0', 'com.android.chrome'], ['9', 'com.android.chrome'], ['10', 'com.google.android.webview'], ['16', 'com.google.android.webview']]) {
    const page = await open(t, { ...PHONE, userAgent: WEBVIEW.replace('Android 7.0', `Android ${android}`) }, 'color-mix');
    const link = page.locator('#old-browser a');
    assert.equal(await link.getAttribute('href'), `https://play.google.com/store/apps/details?id=${id}`, android);
    assert.ok((await link.boundingBox()).height >= 40, 'big enough for a finger');
  }
  const page = await open(t, COMPUTER, 'color-mix');
  assert.equal(await page.locator('#old-browser a').count(), 0, 'a browser is updated in its own way');
});
