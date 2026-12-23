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
// The real app on a simulated iPhone or iPad, on a Mac (native/ios/try.sh): what only iOS can show — the page in its safe place, the
// screens between the clock and the home bar, the colours around them, files and addresses from other apps, the PDF, the position,
// the app behind another one. The link with the computer has the tests of the Android app (app-link.e2e.test.js).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { app, simctl, results, pause, DEVICE, ID } = require('./ios-kit.js');
const { computer, make, note, phase, soon, until } = require('./link-kit.js');

const skip = process.env.VALESTA_IOS ? false : 'only in a simulator, on a Mac (native/ios/try.sh)';
const show = (p, fn, a) => p.page.evaluate(fn, a);
const act = (p, action) => show(p, (x) => document.querySelector(`[data-action="${x}"]`).click(), action); // also from a menu that is closed
const over = (p, name) => soon(async () => (await p.look()).window === name, `iOS shows ${name}`);
// What is wrong on the screen: a page wider than the screen, controls that stay under the clock, over the home bar or out of the sides.
const wrong = ([top, right, bottom, left]) => {
  const out = [];
  const all = document.scrollingElement;
  if (all.scrollWidth > innerWidth + 1) out.push(`the page is ${all.scrollWidth} wide on a screen of ${innerWidth}`);
  const still = (el) => { for (let e = el; e; e = e.parentElement) if (['fixed', 'sticky'].includes(getComputedStyle(e).position) || e.localName === 'dialog') return true; return false; };
  const dialog = document.querySelector('dialog[open]');
  for (const el of (dialog || document).querySelectorAll('button, a[href], input, select, textarea, h2')) {
    if (!el.checkVisibility({ visibilityProperty: true, opacityProperty: true }) || !still(el)) continue;
    const r = el.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    if (!r.width || !r.height || y < 0 || y > innerHeight || x < 0 || x > innerWidth) continue; // scrolled away
    const name = `${el.localName} ${el.dataset.action || el.id || el.innerText.slice(0, 30)}`;
    if (r.top < top - 1) out.push(`${name}: under the clock (${Math.round(r.top)} < ${top})`);
    if (r.bottom > innerHeight - bottom + 1) out.push(`${name}: on the home bar (${Math.round(r.bottom)} > ${innerHeight - bottom})`);
    if (r.left < left - 1 || r.right > innerWidth - right + 1) out.push(`${name}: out of the side`);
  }
  return out;
};

test('ios: the page is in a safe place and has what it needs', { skip }, async (t) => {
  const p = await app(t);
  const has = await show(p, async () => ({
    platform: window.Capacitor.getPlatform(), address: location.href, safe: isSecureContext, crypto: !!(window.crypto && crypto.subtle), camera: !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia),
    archive: await window.ValestaStore.available(), stays: await navigator.storage.persisted().catch(String), room: await navigator.storage.estimate().catch(String), language: navigator.language, page: document.documentElement.lang,
    screen: [innerWidth, innerHeight, devicePixelRatio], agent: navigator.userAgent,
  }));
  t.diagnostic(JSON.stringify(Object.assign({ name: p.name, start: `${p.started} ms` }, await p.look(), has)));
  assert.deepEqual([has.platform, has.safe, has.crypto, has.camera, has.archive], ['ios', true, true, true, true]);
  assert.match(has.language, /^it/);
  assert.equal(has.page, 'it');
});

test('ios: at the very first start, and on every screen, all is inside the edges', { skip }, async (t) => {
  const p = await app(t, { first: true });
  const { edges } = await p.look();
  const found = [];
  const see = async (name) => { await pause(350); await p.page.screenshot(name); (await show(p, wrong, edges)).forEach((x) => found.push(`${name}: ${x}`)); };
  await see('00-first');
  await show(p, () => localStorage.setItem('valesta-privacy-notice', JSON.stringify({ at: '2026-01-01' })));
  await p.page.reload();
  await see('01-start');
  for (const [name, go] of [['02-home', () => window.__valesta.goHome()], ['03-new', () => window.__valesta.goStart()], ['04-visit', () => window.__valesta.goVisit()], ['05-find', () => window.__valesta.openPalette()]]) {
    await show(p, go);
    await see(name);
    await show(p, () => { const d = document.querySelector('dialog[open]'); if (d) d.close(); });
  }
  const steps = ['identity', 'features', 'areas', 'photos', 'comps', 'marketdata', 'sources', 'adjust', 'methods', 'result', 'checks', 'content', 'style', 'deliver'];
  for (const [i, s] of steps.entries()) {
    await show(p, (x) => window.__valesta.goStep(x), s);
    await see(`${10 + i}-${s}`);
  }
  await show(p, () => window.__valesta.phone.open());
  await see('30-link');
  assert.deepEqual(found, []);
});

test('ios: a field under the finger does not enlarge the page', { skip }, async (t) => {
  const p = await app(t);
  await show(p, () => window.__valesta.goStep('identity'));
  await p.page.click('[data-bind="subject.address"]');
  await pause(900);
  const at = await show(p, () => ({ scale: visualViewport.scale, seen: visualViewport.height, all: innerHeight, field: document.activeElement.getBoundingClientRect().bottom - visualViewport.offsetTop }));
  await p.page.screenshot('40-field');
  t.diagnostic(JSON.stringify(at));
  assert.equal(at.scale, 1);
  assert.ok(at.field > 0 && at.field <= at.seen, 'the field is over the keyboard');
});

test('ios: what is around the page has the colour of the theme, also of the one of iOS', { skip }, async (t) => {
  t.after(() => simctl('ui', DEVICE, 'appearance', 'light'));
  const p = await app(t);
  const as = (dark, what) => soon(async () => {
    const now = await p.look();
    return now.bars === (dark ? 'light' : 'dark') && now.around === await show(p, () => getComputedStyle(document.documentElement).getPropertyValue('--ui-panel').trim().toUpperCase());
  }, what);
  const choose = (x) => show(p, (y) => document.querySelector(`[data-theme-choice="${y}"]`).click(), x);
  await choose('dark');
  await as(true, 'dark, chosen');
  await p.page.screenshot('41-dark');
  await choose('light');
  await as(false, 'light, chosen');
  await choose('auto');
  await simctl('ui', DEVICE, 'appearance', 'dark');
  await as(true, 'dark, as iOS');
});

test('ios: a valuation from another app opens; iOS asks where to save it', { skip }, async (t) => {
  const p = await app(t);
  const x = await p.state((s) => s);
  x.meta.id = 'vfile0001';
  x.subject.address = 'Via Del File 1';
  const file = path.join((await p.look()).home, 'Documents', 'Inbox', 'Casa di prova.json'); // where iOS puts a copy
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(x));
  await p.step('open', { url: pathToFileURL(file).href });
  await until(p, (s) => s.meta.id === 'vfile0001' && s.subject.address === 'Via Del File 1', null, 'the file is open');
  await soon(() => !fs.existsSync(file), 'the copy of iOS does not stay');
  await act(p, 'save');
  await over(p, 'UIDocumentPickerViewController');
  await pause(1500);
  await p.page.screenshot('42-save');
  await p.step('close');
  await over(p, '');
  assert.doesNotMatch(await show(p, () => document.querySelector('#toast').innerText), /\.json/, 'nothing was saved');
});

test('ios: an address valesta:// opens the app, that was behind another one', { skip }, async (t) => {
  const c = await computer(t);
  await make(c, 'vsistema01', 'Via Sistema 5');
  const p = await app(t);
  const [, host, key] = /^http:\/\/([^/]+)\/#(.+)$/.exec(await c.url());
  await simctl('launch', DEVICE, 'com.apple.Preferences');
  await pause(1500);
  await simctl('openurl', DEVICE, `valesta://link/${key}?h=${host}`);
  await pause(1500);
  await p.page.screenshot('43-address');
  await p.page.click('#dlg [data-action="mt-take"]');
  await until(p, (s) => s.meta.id === 'vsistema01', null, 'the valuation of the computer');
  await phase(p.page, 'on');
  // The person looks at something else, the computer goes on.
  await simctl('launch', DEVICE, 'com.apple.Preferences');
  await note(c.page, 'Scritto mentre Valesta era dietro');
  await pause(8000);
  await simctl('launch', DEVICE, ID);
  await until(p, (s) => /era dietro/.test(JSON.stringify(s.subject.notes)), null, 'the work of the computer');
  await p.page.screenshot('44-back');
});

test('ios: the report becomes a PDF of A4 pages, and iOS asks what to do with it', { skip }, async (t) => {
  const p = await app(t);
  await show(p, () => window.__valesta.goStep('deliver'));
  await pause(500);
  const pages = await show(p, () => document.querySelectorAll('#report .page').length);
  assert.ok(pages > 5);
  await act(p, 'print');
  await over(p, 'UIActivityViewController');
  await pause(1500);
  await p.page.screenshot('45-share');
  const folder = path.join((await p.look()).home, 'Library', 'Caches', 'report');
  const names = fs.readdirSync(folder);
  assert.equal(names.length, 1);
  assert.match(names[0], /\.pdf$/);
  const pdf = fs.readFileSync(path.join(folder, names[0]));
  fs.writeFileSync(results('report.pdf'), pdf);
  const all = pdf.toString('latin1');
  t.diagnostic(`${names[0]}: ${pdf.length} bytes`);
  assert.equal((all.match(/\/Type\s*\/Page\b/g) || []).length, pages, 'a page for every page of the report');
  for (const [, w, h] of all.matchAll(/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/g)) assert.deepEqual([Math.round(+w), Math.round(+h)], [595, 842]);
  await p.step('close');
  await over(p, '');
  await soon(() => show(p, () => !document.body.classList.contains('printing')), 'the page is again as before');
  await p.page.screenshot('46-after');
});

test('ios: the position of the device goes on the map', { skip }, async (t) => {
  const p = await app(t, { prepare: async () => { await simctl('privacy', DEVICE, 'grant', 'location', ID); await simctl('location', DEVICE, 'set', '45.4642,9.19'); } });
  await show(p, () => window.__valesta.goStep('features'));
  await p.page.click('[data-mv="locate"]');
  await until(p, (s) => Math.abs(s.subject.lat - 45.4642) < 0.001 && Math.abs(s.subject.lon - 9.19) < 0.001, null, 'the position');
  await p.page.screenshot('47-position');
});
