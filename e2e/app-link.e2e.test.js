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
// The Android app and the computer: the valuations of both, a visit without a network, the return. The app runs in Chrome with
// its native side replaced (link-kit.js); the server is the one of the Windows app.
// Run: node --test e2e/   (after a build: python -I build.py)
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { computer, app, make, filed, phase, sight, hold, bar, soon, until, png, note } = require('./link-kit.js');

const text = (d, sel) => d.page.innerText(sel);
const tap = (d, action, id) => d.page.click(`#dlg [data-action="${action}"]${id ? `[data-id="${id}"]` : ''}`);
const row = (d, id) => d.page.evaluate((x) => { const b = document.querySelector(`#dlg [data-row="${x}"]`); return b ? b.innerText : ''; }, id);
const notes = (id) => async (d) => { const r = await filed(d, id); return r ? JSON.stringify(r.state.subject.notes) : ''; };
// Another valuation of the device, from its list.
const list = async (d) => { await d.page.evaluate(() => window.__valesta.goHome()); await d.page.waitForSelector('#home-list [data-action]'); };
const choose = (d, id) => d.page.click(`#home-list [data-action="arch-open"][data-id="${id}"]`);
// The app with the valuation of the computer open and linked.
async function pair(t, id, address) {
  const c = await computer(t);
  await make(c, id, address);
  const p = await app(t);
  await p.link(await c.url());
  await p.page.waitForSelector('#dlg [data-action="mt-take"]');
  await tap(p, 'mt-take');
  await until(p, (s, i) => s.meta.id === i, id, 'the valuation of the computer is on the phone');
  await phase(p.page, 'on');
  await c.page.click('#dlg [data-action="dlg-close"]');
  return { c, p };
}

test('app: the code shows what is open on the computer; opened here, each sees the work of the other', async (t) => {
  const c = await computer(t);
  await make(c, 'vcasa0001', 'Via Prova 7');
  const p = await app(t);
  await p.link(await c.url());
  await p.page.waitForSelector('#dlg [data-action="mt-take"]');
  assert.match(await text(p, '#dlg h2'), /STUDIO/);
  assert.match(await text(p, '#dlg .mt-now'), /Via Prova 7/);
  assert.equal(await p.page.locator('#dlg [data-row]').count(), 0, 'the example of the app is not a valuation to join');
  await c.page.waitForFunction((name) => document.querySelector('#ph-state').innerText.includes(name), p.name);
  await tap(p, 'mt-take');
  await until(p, (s) => s.meta.id === 'vcasa0001' && s.subject.address === 'Via Prova 7', null, 'the valuation of the computer');
  await phase(p.page, 'on');
  assert.equal(await p.page.evaluate(() => document.querySelector('#dlg').open), false);

  await note(p.page, 'Infissi nuovi');
  await until(c, (s) => /Infissi nuovi/.test(JSON.stringify(s.subject.notes)), null, 'the note of the phone');
  await p.page.setInputFiles('#file-photos', png('IMG_1.png', 1));
  await until(c, (s) => s.photos.length === 1, null, 'the photo of the phone');
  await c.page.click('#dlg [data-action="dlg-close"]');
  await c.page.evaluate(() => { window.__valesta.goStep('identity'); });
  await c.page.fill('[data-bind="meta.reportNo"]', 'VAL-77');
  await until(p, (s) => s.meta.reportNo === 'VAL-77', null, 'the number of the computer');
  await soon(async () => { const r = await filed(p, 'vcasa0001'); return r && r.state.meta.reportNo === 'VAL-77' && r.state.photos.length === 1; }, 'the archive of the phone has all of it');
});

test('app: a valuation of the computer opens on the site visit, also one that is already on the phone', async (t) => {
  const { p } = await pair(t, 'vcasa0001', 'Via Prova 7');
  const visit = () => p.page.waitForFunction(() => window.__valesta.screen === 'visit' && !document.querySelector('#dlg').open && !!document.querySelector('.vs-add [data-key="living"]'));
  await visit();
  // From the list of the phone, the window of the link brings back to it.
  await list(p);
  await p.page.evaluate(() => window.__valesta.phone.open());
  await tap(p, 'mt-take');
  await visit();
  // Who is already working on it stays there.
  await p.page.evaluate(() => { window.__valesta.goStep('photos'); window.__valesta.phone.open(); });
  await tap(p, 'mt-take');
  await p.page.waitForFunction(() => !document.querySelector('#dlg').open);
  assert.deepEqual(await p.page.evaluate(() => [window.__valesta.screen, window.__valesta.step]), ['step', 'photos']);
});

// While the window is open the phone asks the computer every four seconds what it has. An iPhone gives a tap to a button only when the one
// under the finger at the end is the one of the start.
test('app: the window of the link stays as it is while nothing changes, and a button held down does its work also when something does', { skip: process.env.VALESTA_IOS ? 'the trial of the simulators has no finger that stays down' : false }, async (t) => {
  const c = await computer(t);
  await make(c, 'vcasa0001', 'Via Prova 7');
  const p = await app(t);
  await p.link(await c.url());
  await p.page.waitForSelector('#dlg [data-action="mt-take"]');
  await c.page.click('#dlg [data-action="dlg-close"]');
  await p.page.waitForTimeout(500);
  const asks = () => p.page.evaluate(() => window.dispatchEvent(new Event('online'))); // now, not in four seconds
  await p.page.evaluate(() => { document.querySelector('#dlg [data-action="mt-take"]').dataset.mark = 'same'; });
  await asks();
  await p.page.waitForTimeout(800);
  assert.equal(await p.page.evaluate(() => document.querySelector('#dlg [data-action="mt-take"]').dataset.mark), 'same', 'who hears the screen stays where it is');

  await c.page.evaluate(() => { window.__valesta.goQuick(1); });
  await hold(p, '#dlg [data-action="mt-take"]', async () => {
    await c.page.fill('[data-bind="subject.address"]', 'Via Prova 9');
    await c.page.waitForTimeout(500);
    await asks();
    await p.page.waitForTimeout(800);
  });
  await until(p, (s) => s.meta.id === 'vcasa0001' && s.subject.address === 'Via Prova 9', null, 'the valuation of the computer opens');
});

test('app: a photo made with the camera over the app arrives, and nobody speaks of a lost connection', async (t) => {
  const { c, p } = await pair(t, 'vcasa0001', 'Via Prova 7');
  const said = await bar(p.page);
  for (const n of [1, 2]) {
    await sight(p.page, false);
    await p.cut();
    await p.page.waitForTimeout(1500);
    await p.page.setInputFiles('#file-photos', png(`IMG_${n}.png`, n));
    await p.back();
    await sight(p.page, true);
    await until(c, (s, x) => s.photos.length === x, n, 'the photo');
    await phase(p.page, 'on');
  }
  const words = await said();
  assert.ok(words.every((x) => !/persa/.test(x)), words.join(' | '));
});

test('app: a visit without a network, with the app closed in the meantime; at the return the computer has the work by itself', async (t) => {
  const { c, p } = await pair(t, 'vcasa0001', 'Via Prova 7');
  await p.cut();
  await note(p.page, 'Umidità in bagno');
  await p.page.setInputFiles('#file-photos', png('IMG_2.png', 2));
  await until(p, (s) => s.photos.length === 1);
  await soon(async () => { const r = await filed(p, 'vcasa0001'); return r.state.photos.length === 1 && /Umidità/.test(JSON.stringify(r.state.subject.notes)); }, 'saved on the phone');
  await make(c, 'valtra004', 'Via Altra 1'); // the computer works on another one
  await p.page.close();

  const q = await app(t, { context: p.context });
  assert.equal(await q.state((s) => s.meta.id), 'vcasa0001');
  assert.equal(await q.state((s) => s.photos.length), 1);
  await new Promise((r) => setTimeout(r, 600));
  assert.equal(await q.page.evaluate(() => document.querySelector('#link-bar').hidden && !document.querySelector('#dlg').open), true, 'without the computer the app says nothing');

  await q.back();
  await phase(q.page, 'on');
  await soon(async () => { const r = await filed(c, 'vcasa0001'); return r.state.photos.length === 1 && /Umidità/.test(JSON.stringify(r.state.subject.notes)); }, 'the visit is in the archive of the computer');
  assert.equal(await c.state((s) => s.meta.id), 'valtra004', 'what is open on the computer stays');
  await c.page.waitForFunction(() => /Via Prova 7/.test(document.querySelector('#toast').innerText)); // the notice comes after the archive
});

test('app: a computer with a name that every object has (__proto__) is a new one: nothing goes to it before the person says so', async (t) => {
  const c = await computer(t);
  await c.page.evaluate(() => localStorage.setItem('valesta-link-device', '__proto__'));
  await c.restart();
  await make(c, 'vcasa0001', 'Via di un altro 1');
  const p = await app(t);
  await make(p, 'vcasa0001', 'Via Mia 3');
  await note(p.page, 'Una nota che resta mia');
  await p.link(await c.url());
  await p.page.waitForSelector('#dlg [data-action="mt-take"]');
  await p.page.waitForTimeout(1500);
  assert.doesNotMatch(await c.state((s) => JSON.stringify([s.subject.address, s.subject.notes])), /Mia/i, 'the computer has nothing of the phone');
  assert.equal(await p.state((s) => s.subject.address), 'Via Mia 3', 'the valuation of the phone is as it was');
});

test('app: a valuation made on the phone goes to the computer when the person says so', async (t) => {
  const c = await computer(t);
  const p = await app(t);
  await make(p, 'vnuova003', 'Via Nuova 3');
  await note(p.page, 'Fatta sul posto');
  await p.page.setInputFiles('#file-photos', png('IMG_3.png', 3));
  await until(p, (s) => s.photos.length === 1);
  await p.link(await c.url());
  await p.page.waitForSelector('#dlg [data-row="vnuova003"]');
  assert.match(await row(p, 'vnuova003'), /Solo su questo dispositivo/);
  await new Promise((r) => setTimeout(r, 800));
  assert.equal(await filed(c, 'vnuova003'), null, 'nothing goes by itself to a computer that does not have it');
  await tap(p, 'mt-join', 'vnuova003');
  await soon(async () => { const r = await filed(c, 'vnuova003'); return r && r.state.photos.length === 1; }, 'the valuation is on the computer');
  assert.match(await notes('vnuova003')(c), /Fatta sul posto/);
  await soon(async () => /Allineata/.test(await row(p, 'vnuova003')), 'the list says so');
  await soon(async () => /Via Nuova 3/.test(await c.page.innerText('#dlg')), 'the computer says so');
  await c.page.click('#dlg [data-action="ph-open"]');
  await until(c, (s) => s.meta.id === 'vnuova003', null, 'opened from the message');
});

test('app: the camera reads the code; one that is not of Valesta is told', async (t) => {
  const c = await computer(t);
  await make(c, 'vcasa0001', 'Via Prova 7');
  const p = await app(t);
  await p.page.evaluate(() => window.__valesta.phone.open());
  await tap(p, 'mt-scan');
  await p.page.waitForFunction(() => { const v = document.querySelector('#mt-video'); return v && v.videoWidth > 0; });
  await p.page.evaluate(() => { window.__code = 'https://example.com/'; });
  await p.page.waitForFunction(() => /non è di Valesta/.test(document.querySelector('#mt-hint').innerText));
  const url = await c.url();
  await p.page.evaluate((x) => { window.__code = x; }, url);
  await p.page.waitForSelector('#dlg .mt-now');
  assert.match(await text(p, '#dlg .mt-now'), /Via Prova 7/);
  assert.equal(await p.page.locator('#mt-video').count(), 0);
});

test('app: without a camera the window says how to do it with the one of the phone, and opens the settings', async (t) => {
  const p = await app(t);
  await p.page.evaluate(() => { window.__noCamera = true; window.__valesta.phone.open(); });
  await tap(p, 'mt-scan');
  await p.page.waitForFunction(() => /Apri nell’app Valesta/.test(document.querySelector('#dlg').innerText));
  assert.equal((await p.calls('settings')).length, 0);
  // On a phone the main button is as wide as the screen, under the others; the name of the network is on one line.
  const at = await p.page.evaluate(() => ['.mt-foot [data-action="mt-settings"]', '.mt-foot [data-action="mt-scan"]', '.mt-foot'].map((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { top: r.top, bottom: r.bottom, width: r.width }; }));
  assert.ok(at[1].top >= at[0].bottom && at[1].width > at[2].width - 40, JSON.stringify(at));
  assert.deepEqual(await p.page.$$eval('.ph-steps .nowrap', (l) => l.map((x) => [x.textContent, x.getClientRects().length])), [['Wi-Fi', 1]]);
  await tap(p, 'mt-settings');
  assert.equal((await p.calls('settings')).length, 1);
  // The person allows it and comes back.
  await p.page.evaluate(() => { window.__noCamera = false; });
  await tap(p, 'mt-scan');
  await p.page.waitForSelector('#mt-video');
});

test('app: the computer closes the link and the work stays; the new code joins it', async (t) => {
  const { c, p } = await pair(t, 'vcasa0001', 'Via Prova 7');
  await c.page.click('#tb-phone');
  await c.page.click('#dlg [data-action="ph-stop"]');
  await soon(async () => /chiuso/.test(await p.page.innerText('#toast')), 'the phone says that the link is closed');
  await note(p.page, 'Tetto rifatto');
  await p.link(await c.url());
  await phase(p.page, 'on');
  await until(c, (s) => /Tetto rifatto/.test(JSON.stringify(s.subject.notes)), null, 'the work done in the meantime');
});

test('app: from one valuation to another at once, both reach the computer', async (t) => {
  const { c, p } = await pair(t, 'vcasa0001', 'Via Prova 7');
  await make(p, 'vdue00002', 'Via Due 2');
  await p.page.evaluate(() => window.__valesta.phone.open());
  await p.page.waitForSelector('#dlg [data-row="vdue00002"]');
  await tap(p, 'mt-join', 'vdue00002');
  await soon(async () => !!(await filed(c, 'vdue00002')), 'the second one is on the computer');
  await note(p.page, 'nota due');
  await tap(p, 'dlg-close');
  await list(p);
  await choose(p, 'vcasa0001');
  await until(p, (s) => s.meta.id === 'vcasa0001');
  await note(p.page, 'nota uno');
  await until(c, (s) => /nota uno/.test(JSON.stringify(s.subject.notes)), null, 'the one on the screen');
  await soon(async () => /nota due/.test(await notes('vdue00002')(c)), 'the one left a moment before');
});

test('app: a valuation opened while its changes are arriving keeps them', async (t) => {
  const { c, p } = await pair(t, 'vcasa0001', 'Via Prova 7');
  await make(p, 'vdue00002', 'Via Due 2');
  for (let i = 0; i < 5; i++) {
    const mark = `giro ${i}`;
    await p.cut();
    await note(c.page, mark);
    await list(p);
    await p.back();
    await new Promise((r) => setTimeout(r, i * 25));
    await choose(p, 'vcasa0001');
    await until(p, (s, m) => s.meta.id === 'vcasa0001' && JSON.stringify(s.subject.notes).includes(m), mark, `the change ${i} of the computer`);
    await note(p.page, `${mark}, visto`);
    await until(c, (s, m) => JSON.stringify(s.subject.notes).includes(m), `${mark}, visto`, `the answer ${i} of the phone`);
    await list(p);
    await choose(p, 'vdue00002');
    await until(p, (s) => s.meta.id === 'vdue00002', null, 'the other valuation is open');
  }
});

test('app: a computer that remembers its phones is found again without a code', async (t) => {
  const { c, p } = await pair(t, 'vcasa0001', 'Via Prova 7');
  await c.page.click('#tb-phone');
  await c.page.check('#ph-keep');
  await c.page.click('#dlg [data-action="dlg-close"]');
  await c.restart();
  await note(p.page, 'Dopo il riavvio');
  // The phone looks for the computer after 1, 2, 4, 8 and 15 seconds: the longer the computer takes to open, the longer the next pause.
  await until(c, (s) => /Dopo il riavvio/.test(JSON.stringify(s.subject.notes)), null, 'the phone comes back by itself', 40000);
  await c.page.click('#tb-phone');
  await c.page.click('#dlg [data-action="ph-stop"]');
  await c.restart();
  assert.equal(c.hub, null, 'after «Scollega» the computer opens nothing at the start');
});
