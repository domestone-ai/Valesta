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
// The page in the Windows app: what the app gives it (desktop/preload.js) is made here. The app writes the PDF by itself, in the place
// that the person chooses, and says when a file that the page saves is there. The app's own side is in tests/desktop.test.js.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { address, visitor, ready, is, soon } = require('./page-kit.js');

const windows = (name, run) => test(name, { skip: !!process.env.VALESTA_ENGINE && 'the Windows app is Chrome' }, run);

// The example on its value, in the Windows app. In the page: __did (what it asked), __place (the window that asks where is confirmed),
// __file (the name written, '' when the file cannot be written) and __end (the end of a "Save as"). With __slow the window that asks where
// the PDF goes waits for __answer(), as when Windows takes long to open it.
async function windowsApp(t) {
  const page = await visitor(t, { viewport: { width: 1440, height: 860 } });
  await page.addInitScript(() => {
    Object.assign(window, { __did: [], __place: true, __slow: false, __file: 'Mio report.pdf' });
    const did = (...what) => { window.__did.push(what); };
    window.print = () => did('print');
    window.ValestaDesktop = { files: {
      choose: async (name) => { did('choose', name, document.body.classList.contains('printing')); if (window.__slow) await new Promise((resolve) => { window.__answer = resolve; }); return window.__place; },
      write: async () => { did('write', document.title, document.body.classList.contains('printing')); return window.__file; },
      open: async () => { did('open'); return true; },
      saved: () => { did('saved'); return new Promise((resolve) => { window.__end = resolve; }); },
    } };
  });
  await page.goto(address());
  await ready(page);
  await page.click('.hm-hero [data-action="home-demo"]');
  await is(page, 'quick 3');
  await quiet(page);
  return page;
}
const did = (page) => page.evaluate(() => window.__did.splice(0));
const said = (page) => page.evaluate(() => { const x = document.querySelector('#toast.show'); return x ? x.innerText.trim() : ''; });
const quiet = (page) => page.evaluate(() => { const x = document.getElementById('toast'); if (x) x.classList.remove('show'); });
const counted = (page) => page.evaluate(() => (JSON.parse(localStorage.getItem('valesta-support')) || { exports: 0 }).exports);

windows('windows: the PDF asks only where to put it, and opens with one click', async (t) => {
  const page = await windowsApp(t);
  const title = await page.title();
  await page.click('.q-bar [data-action="print"]');
  await soon(page, () => /Mio report\.pdf/.test(document.getElementById('toast').innerText));
  const [choose, write, ...more] = await did(page);
  assert.match(choose[1], /^Rapporto_.+Magnolie.+\.pdf$/, 'a name that says what it is');
  assert.equal(choose[2], false, 'the page is as it was while the window asks where');
  assert.deepEqual(write, ['write', choose[1].replace(/\.pdf$/, ''), true]);
  assert.deepEqual(more, [], 'no print window');
  assert.equal(await page.title(), title);
  assert.equal(await page.evaluate(() => document.body.classList.contains('printing')), false);
  assert.equal(await counted(page), 1, 'here the app knows that the report was made');
  await page.click('#toast button');
  assert.deepEqual(await did(page), [['open']]);
});

windows('windows: who closes the window that asks where finds the page as it was', async (t) => {
  const page = await windowsApp(t);
  await page.evaluate(() => { window.__place = false; });
  await page.click('.q-bar [data-action="print"]');
  await soon(page, () => window.__did.length === 1);
  await page.waitForTimeout(400);
  assert.equal((await did(page)).length, 1);
  assert.equal(await said(page), '');
  assert.equal(await counted(page), 0);
});

const WHERE = 'Si apre la finestra di Windows: scegli dove salvare il file.';
windows('windows: while its window opens the app says so, and another touch opens no other window', async (t) => {
  const page = await windowsApp(t);
  await page.evaluate(() => { window.__slow = true; });
  const pdf = page.locator('.q-bar [data-action="print"]');
  await pdf.click();
  await soon(page, () => !!window.__answer);
  assert.equal(await said(page), WHERE);
  await pdf.click();
  await page.waitForTimeout(300);
  assert.equal((await did(page)).length, 1, 'one window');
  await page.evaluate(() => window.__answer());
  await soon(page, () => /Mio report\.pdf/.test(document.getElementById('toast').innerText));
  assert.equal((await did(page)).length, 1, 'one PDF');
  // closed without a place: the message goes, and the button works again
  await page.evaluate(() => { window.__place = false; });
  await pdf.click();
  await soon(page, () => window.__did.length === 1);
  await page.evaluate(() => window.__answer());
  await soon(page, () => !document.querySelector('#toast.show'));
  await pdf.click();
  await soon(page, () => window.__did.length === 2);
});

windows('windows: when the file cannot be written, the app says why and what to do', async (t) => {
  const page = await windowsApp(t);
  await page.evaluate(() => { window.__file = ''; });
  await page.click('.q-bar [data-action="print"]');
  await soon(page, () => /aperto in un altro programma/.test(document.getElementById('toast').innerText));
  assert.equal(await counted(page), 0);
  assert.equal(await page.evaluate(() => document.body.classList.contains('printing')), false);
});

windows('windows: Ctrl+P is for paper', async (t) => {
  const page = await windowsApp(t);
  await page.keyboard.press('Control+p');
  await soon(page, () => window.__did.length > 0);
  assert.deepEqual(await did(page), [['print']]);
});

windows('windows: a valuation, a report and a digital file are said to be there only when they are', async (t) => {
  const page = await windowsApp(t);
  await page.evaluate(() => window.__valesta.goStep('deliver'));
  for (const [action, words] of [['save', 'Valutazione salvata'], ['export-html', 'Report scaricato'], ['export-dossier', 'Fascicolo pronto']]) {
    for (const ok of [false, true]) {
      await quiet(page);
      await page.evaluate(() => { window.__end = null; });
      await page.locator(`#tab-body [data-action="${action}"]`).first().click();
      await soon(page, () => !!window.__end);
      await page.waitForTimeout(150);
      assert.equal(await said(page), WHERE, `${action}: while the window asks where`);
      await page.locator(`#tab-body [data-action="${action}"]`).first().click();
      await page.waitForTimeout(150);
      assert.deepEqual(await did(page), [['saved']], `${action}: one window`);
      await page.evaluate((x) => window.__end(x), ok);
      await page.waitForTimeout(150);
      assert.ok(ok ? (await said(page)).startsWith(words) : await said(page) === '', `${action}, ${ok ? 'saved' : 'closed'}: ${await said(page)}`);
    }
  }
  assert.equal(await counted(page), 2, 'the two reports');
});
