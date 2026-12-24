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
// "Create the PDF" on a phone. In the Android app the page becomes a PDF without the print window of Android: on a phone that never printed
// that window starts with "Select a printer" and no way to save. The app runs in Chrome with its native side replaced (link-kit.js).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { address, visitor, ready, is, soon } = require('./page-kit.js');
const { app } = require('./link-kit.js');
const ANDROID = require('./android.js');

const skip = (process.env.VALESTA_ENGINE || process.env.VALESTA_IOS) && 'on Android the page runs in Chrome';
const PDF = '.q-bar [data-action="print"]';
const said = (page) => page.evaluate(() => { const x = document.querySelector('#toast.show'); return x ? x.innerText.trim() : ''; });
const asked = (page) => page.evaluate(() => { const x = document.querySelector('#dlg'); return x.open ? x.innerText.replace(/\s+/g, ' ').trim() : ''; });
const counted = (page) => page.evaluate(() => (JSON.parse(localStorage.getItem('valesta-support')) || { exports: 0 }).exports);
const plain = (page) => page.evaluate(() => !document.body.classList.contains('printing'));
// The app with the example on its value.
async function phone(t, o) {
  const p = await app(t, o);
  await p.page.click('.hm-hero [data-action="home-demo"]');
  await is(p.page, 'quick 3');
  await p.page.evaluate(() => { const x = document.getElementById('toast'); if (x) x.classList.remove('show'); });
  return p;
}

test('app: the PDF is made without the print window, and then the person says where it goes', { skip }, async (t) => {
  const p = await phone(t);
  const title = await p.page.title();
  await p.page.click(PDF);
  await p.page.waitForSelector('#dlg [data-v="save"]');
  const [made, ...more] = await p.calls('pdf');
  assert.match(made.name, /^Rapporto_.+Magnolie.+[^.]...$/, 'a name that says what it is, without its end');
  assert.deepEqual([made.title, made.printing, more], [made.name, true, []]);
  assert.match(await asked(p.page), /Il PDF è pronto.+Condividi Salva$/);
  assert.deepEqual([await p.page.title(), await plain(p.page), await said(p.page)], [title, true, '']);
  assert.equal(await counted(p.page), 0, 'not before it is somewhere');
  await p.page.click('#dlg [data-v="save"]');
  await soon(p.page, () => /\.pdf/.test(document.getElementById('toast').innerText));
  assert.deepEqual(await p.calls('saveAs'), [{ path: `file:///cache/report/${made.name}.pdf`, name: `${made.name}.pdf`, type: 'application/pdf' }]);
  assert.equal(await counted(p.page), 1);
  await p.page.click('#toast button');
  await soon(p.page, () => window.__calls.some((x) => x[0] === 'share'));
  assert.deepEqual((await p.calls('share'))[0].files, [`file:///cache/report/${made.name}.pdf`], 'saved, and also sent');
  assert.deepEqual(await p.calls('print'), []);
});

test('app: the PDF is sent without saving it', { skip }, async (t) => {
  const p = await phone(t);
  await p.page.click(PDF);
  await p.page.click('#dlg [data-v="share"]');
  await soon(p.page, () => window.__calls.some((x) => x[0] === 'share'));
  const [sent] = await p.calls('share');
  assert.match(sent.files[0], /^file:\/\/\/cache\/report\/Rapporto_.+\.pdf$/);
  assert.match(sent.title, /Valutazione|Rapporto|Valore/);
  await soon(p.page, () => (JSON.parse(localStorage.getItem('valesta-support')) || {}).exports === 1);
  assert.equal(await asked(p.page), '');
  assert.deepEqual(await p.calls('saveAs'), []);
});

test('app: who goes back from the window of Android finds the question again, and can close it', { skip }, async (t) => {
  const p = await phone(t);
  await p.page.evaluate(() => { window.__back = true; });
  await p.page.click(PDF);
  for (const [button, window] of [['save', 'saveAs'], ['share', 'share']]) {
    await p.page.click(`#dlg [data-v="${button}"]`);
    await soon(p.page, (x) => window.__calls.some((c) => c[0] === x), window);
    await p.page.waitForSelector('#dlg [data-v="save"]');
  }
  await p.page.click('#dlg [data-action="dlg-close"]');
  await p.page.waitForTimeout(300);
  assert.deepEqual([await asked(p.page), await said(p.page), await counted(p.page)], ['', '', 0]);
  assert.equal((await p.calls('pdf')).length, 1, 'made once');
});

test('app: while the PDF is made the app says so, and another touch makes no other', { skip }, async (t) => {
  const p = await phone(t);
  await p.page.evaluate(() => { window.__slow = true; });
  await p.page.click(PDF);
  await soon(p.page, () => !!window.__answer);
  assert.equal(await said(p.page), 'Preparo il PDF…');
  await p.page.click(PDF);
  await p.page.waitForTimeout(300);
  assert.equal((await p.calls('pdf')).length, 1);
  assert.equal(await said(p.page), 'Preparo il PDF…');
  await p.page.evaluate(() => window.__answer());
  await p.page.waitForSelector('#dlg [data-v="save"]');
  assert.equal(await said(p.page), '');
});

test('app: the touch has its answer at once, also when the pages need time', { skip }, async (t) => {
  const p = await phone(t);
  // The answer is there before anything else: also when the text of a page does not fit and the person is asked first.
  assert.equal(await p.page.evaluate((sel) => { document.querySelector(sel).click(); const x = document.querySelector('#toast.show'); return x ? x.innerText.trim() : ''; }, PDF), 'Preparo il PDF…');
  await p.page.waitForSelector('#dlg [data-v="save"]');
  assert.equal(await said(p.page), '');
});

test('app: where Android does not make the PDF, the app says first what to choose in the print window', { skip }, async (t) => {
  const p = await phone(t);
  await p.page.evaluate(() => { window.__noPdf = true; });
  await p.page.click(PDF);
  await p.page.waitForSelector('#dlg [data-v="go"]');
  assert.match(await asked(p.page), /«Salva in PDF»/);
  assert.deepEqual([await p.calls('print'), await plain(p.page)], [[], true]);
  await p.page.click('#dlg [data-v="go"]');
  await soon(p.page, () => window.__calls.some((x) => x[0] === 'print'));
  const [print] = await p.calls('print');
  assert.deepEqual([print.title, print.printing], [print.name, true]);
  await soon(p.page, () => !document.body.classList.contains('printing'));
  // the next time, closed: nothing opens
  await p.page.click(PDF);
  await p.page.click('#dlg [data-action="dlg-close"]');
  await p.page.waitForTimeout(300);
  assert.equal((await p.calls('print')).length, 1);
});

test('app: on an iPhone the window of iOS comes at once, as before', { skip }, async (t) => {
  const p = await phone(t, { platform: 'ios' });
  await p.page.click(PDF);
  await soon(p.page, () => window.__calls.some((x) => x[0] === 'print'));
  assert.equal(await asked(p.page), '');
});

// In a browser the print window of Android is the only way: the page says what to choose before it covers everything.
test('a browser on an Android phone: the page says what to choose before the print window opens', { skip }, async (t) => {
  const page = await visitor(t, { viewport: { width: 384, height: 752 }, isMobile: true, hasTouch: true, ...ANDROID });
  await page.addInitScript(() => { window.__did = []; window.print = () => window.__did.push(document.title); });
  await page.goto(address());
  await ready(page);
  await page.click('.hm-hero [data-action="home-demo"]');
  await is(page, 'quick 3');
  await page.click(PDF);
  await page.waitForSelector('#dlg [data-v="go"]');
  assert.match(await asked(page), /«Salva in PDF»/);
  assert.deepEqual(await page.evaluate(() => window.__did), []);
  await page.click('#dlg [data-v="go"]');
  await soon(page, () => window.__did.length === 1);
  assert.match((await page.evaluate(() => window.__did))[0], /^Rapporto_/);
});
