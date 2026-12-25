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
// The phone and the computer on one valuation: the window with the QR code and the page that the phone opens, both in Chrome,
// with the real server of the Windows app (desktop/hub.js) between them.
// Run: node --test e2e/   (after a build: python -I build.py)
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { computer, phone, make, ready, phase, sight, hold, bar, soon, until, png, note } = require('./link-kit.js');

test('link: the phone opens the valuation of the computer with the code, and each sees the work of the other', async (t) => {
  const c = await computer(t);
  await c.state((s) => { s.subject.address = 'Via Prova 7'; });
  const url = await c.url();
  assert.match(url, /^http:\/\/127\.0\.0\.1:\d+\/#v1\.[\w-]{43}$/);
  assert.match(await c.page.innerText('#ph-state'), /attesa/i);
  // Who has an iPhone can have the web app on it, that does not do this: until the App Store has the app, it is the one of Android.
  assert.match(await c.page.innerText('#dlg .ph-app'), /^Android · Hai l’app Valesta sul telefono\?/);
  const p = await phone(t, url);
  assert.equal(await p.state((s) => s.subject.address), 'Via Prova 7');
  assert.match(await p.page.innerText('#link-bar'), /STUDIO/);
  await c.page.waitForFunction(() => /collegato/i.test(document.querySelector('#ph-state').innerText));
  assert.equal(await c.page.locator('#dlg .ph-qr svg.qr').count(), 0, 'the code goes when the phone is there');
  await c.page.click('#dlg [data-action="dlg-close"]');
  assert.ok(await c.page.locator('#tb-phone.on').count(), 'the header says that a phone is there');

  await note(p.page, 'Infissi nuovi');
  await until(c, (s) => /Infissi nuovi/.test(JSON.stringify(s.subject.notes)), null, 'the note of the phone');
  await p.page.setInputFiles('#file-photos', png('IMG_1.png', 1));
  await until(c, (s) => s.photos.length === 1, null, 'the photo of the phone');
  await c.page.waitForFunction(() => /1 foto/.test(document.querySelector('#toast').innerText));

  await c.page.evaluate(() => { window.__valesta.goStep('identity'); });
  await c.page.fill('[data-bind="meta.reportNo"]', 'VAL-77');
  await until(p, (s) => s.meta.reportNo === 'VAL-77', null, 'the number of the computer');
});

test('link: what is typed on the computer stays in its field while the phone sends, and Undo keeps the work of the phone', async (t) => {
  const c = await computer(t);
  const p = await phone(t, await c.url());
  await c.page.click('#dlg [data-action="dlg-close"]');
  await c.page.evaluate(() => window.__valesta.goStep('identity'));
  const field = c.page.locator('[data-bind="meta.client.name"]');
  await field.fill('Ada');
  await field.evaluate((el) => { el.dataset.mark = 'same'; });
  await p.page.setInputFiles('#file-photos', png('IMG_2.png', 2));
  await field.press('End');
  await field.pressSequentially(' Bianchi', { delay: 60 });
  await until(c, (s) => s.photos.length === 1, null, 'the photo');
  assert.equal(await field.inputValue(), 'Ada Bianchi');
  assert.equal(await field.evaluate((el) => `${document.activeElement === el} ${el.dataset.mark}`), 'true same', 'the field was not drawn again');
  assert.equal(await c.state((s) => s.meta.client.name), 'Ada Bianchi');
  await until(p, (s) => s.meta.client.name === 'Ada Bianchi', null, 'the name on the phone');

  await c.page.waitForTimeout(800);
  await c.page.evaluate(() => window.__valesta.undo());
  assert.notEqual(await c.state((s) => s.meta.client.name), 'Ada Bianchi');
  assert.equal(await c.state((s) => s.photos.length), 1, 'the photo of the phone stays');
  await c.page.evaluate(() => window.__valesta.redo());
  assert.deepEqual(await c.state((s) => [s.meta.client.name, s.photos.length]), ['Ada Bianchi', 1]);
});

// The page is drawn again when the other device says something new. The button under the finger must still be there when it goes up.
test('link: a button held down does its work, also when something of the other device arrives in that moment', async (t) => {
  const c = await computer(t);
  const url = await c.url();
  let p = null;
  await hold(c, '#dlg .dlg-head [data-action="dlg-close"]', async () => {
    p = await phone(t, url, { quick: true });
    await p.page.waitForFunction(() => window.__valesta.screen === 'visit'); // it has the valuation
    await c.page.waitForTimeout(300);
  });
  await soon(() => c.page.evaluate(() => !document.querySelector('#dlg').open), 'the window with the code closes, also when a phone has just come');
  await phase(p.page, 'on');
  await c.page.evaluate(() => window.__valesta.goStep('features'));
  await hold(c, '.step-nav .btn-primary', async () => { await note(p.page, 'Infissi nuovi'); await c.page.waitForTimeout(1500); });
  await soon(() => c.page.evaluate(() => window.__valesta.step !== 'features'), 'the next step opens, also when a note of the phone comes');
  await until(c, (s) => /Infissi nuovi/.test(JSON.stringify(s.subject.notes)), null, 'the note of the phone');
});

test('link: without the network the phone keeps its work, also after a reload, and sends it when the network is back', async (t) => {
  const c = await computer(t);
  const p = await phone(t, await c.url());
  const kept = () => p.page.evaluate(() => new Promise((ok, ko) => { const r = indexedDB.open('valesta-link'); r.onerror = ko; r.onsuccess = () => { const db = r.result; const g = db.transaction('pending').objectStore('pending').getAll(); g.onsuccess = () => { db.close(); ok(g.result.map((x) => x.assets.size)); }; }; }));
  assert.deepEqual(await kept(), []);
  await p.context.setOffline(true);
  await p.page.setInputFiles('#file-photos', png('IMG_3.png', 3));
  await phase(p.page, 'lost');
  await p.page.waitForFunction(() => /1 foto/.test(document.querySelector('#link-bar').innerText)); // the photo can be ready after the line is lost
  await soon(async () => (await kept()).join() === '1', 'the photo is kept on the phone');
  assert.equal(await c.state((s) => s.photos.length), 0);
  await p.context.setOffline(false);
  await p.page.reload();
  await ready(p.page);
  await phase(p.page, 'on');
  await until(c, (s) => s.photos.length === 1, null, 'the photo made without network');
  assert.equal(await p.state((s) => s.photos.length), 1);
  await soon(async () => !(await kept()).length, 'nothing stays on the phone');
  // Nothing of the valuation stays on the phone.
  const left = await p.page.evaluate(async () => ({ keys: Object.keys(localStorage).filter((k) => /state|current|profiles/.test(k)), dbs: (await indexedDB.databases()).map((d) => d.name) }));
  assert.deepEqual(left, { keys: [], dbs: ['valesta-link'] });
});

// A phone takes the network away from a page that is not in sight: while the camera is over it, and that is no fault.
test('link: a photo made with the camera over the page arrives, and nobody speaks of a lost connection', async (t) => {
  const c = await computer(t);
  const p = await phone(t, await c.url());
  const said = await bar(p.page);
  for (const n of [1, 2]) {
    await sight(p.page, false);
    await p.context.setOffline(true);
    await p.page.waitForTimeout(1500);
    await p.page.setInputFiles('#file-photos', png(`IMG_${n}.png`, n)); // the photo is there before the page is in sight
    await p.context.setOffline(false);
    await sight(p.page, true);
    await until(c, (s, x) => s.photos.length === x, n, 'the photo');
    await phase(p.page, 'on');
  }
  // A phone that does not say that the page is back: a finger on it says it, and the page hears the computer again.
  await sight(p.page, false);
  await p.context.setOffline(true);
  await p.page.waitForTimeout(1500);
  await p.context.setOffline(false);
  await p.page.waitForTimeout(400);
  await sight(p.page, true, true);
  await c.page.click('#dlg [data-action="dlg-close"]');
  await c.page.evaluate(() => { window.__valesta.goStep('identity'); });
  await c.page.fill('[data-bind="meta.reportNo"]', 'VAL-78');
  await until(p, (s) => s.meta.reportNo === 'VAL-78', null, 'the number of the computer');
  const words = await said();
  assert.ok(words.every((x) => /STUDIO|foto|computer/.test(x) && !/persa/.test(x)), words.join(' | '));
});

test('link: a value changed on both sides while the phone was away: the newer stays, with a list to choose and a copy in the archive', async (t) => {
  const c = await computer(t);
  await make(c, 'vboth0001', 'Via Prima 1');
  const p = await phone(t, await c.url());
  await c.page.click('#dlg [data-action="dlg-close"]');
  await p.context.setOffline(true);
  await phase(p.page, 'lost');
  const write = (d, name, x) => d.page.evaluate(([k, v]) => { const s = window.__valesta; s.goStep('features'); const el = document.querySelector(`[data-bind="subject.${k}"]`); el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); }, [name, x]);
  await write(p, 'zone', 'Centro storico');
  await write(p, 'yearBuilt', '1979');
  await note(p.page, 'Solo dal telefono');
  await p.page.waitForTimeout(60);
  await write(c, 'zone', 'Porta Nuova');
  await write(c, 'yearBuilt', '1981');
  await p.context.setOffline(false);
  await c.page.waitForSelector('#dlg[open] .cf li');
  assert.equal(await c.page.locator('.cf li').count(), 2);
  assert.match(await c.page.innerText('.cf li:has-text("Zona")'), /Porta Nuova[\s\S]*Centro storico/);
  assert.match(await c.page.innerText('.cf li:has-text("Anno di costruzione")'), /1981[\s\S]*1979/, 'a year has no thousands');
  assert.deepEqual(await c.state((s) => [s.subject.zone, /Solo dal telefono/.test(JSON.stringify(s.subject.notes))]), ['Porta Nuova', true]);
  await c.page.click('.cf li:has-text("Zona") [data-action="ph-use"]');
  await until(p, (s) => s.subject.zone === 'Centro storico', null, 'the other value, on the phone too');
  assert.equal(await c.state((s) => s.subject.zone), 'Centro storico');
  await c.page.click('.dlg-foot [data-action="dlg-close"]');
  await c.page.evaluate(() => window.__valesta.goHome());
  await c.page.waitForFunction(() => document.querySelectorAll('#home-list li').length === 2);
  assert.match(await c.page.innerText('#home-list .copy-chip'), /copia/i);
});

test('link: the phone worked on a valuation that is not the open one: it goes in the archive, the open one stays on the screen', async (t) => {
  const c = await computer(t);
  await c.state((s) => { s.subject.address = 'Via Prima 1'; });
  const p = await phone(t, await c.url());
  await c.page.click('#dlg [data-action="dlg-close"]');
  await c.page.evaluate(() => window.__valesta.goHome());
  await c.page.click('#home-list [data-action="arch-dup"]');
  await until(c, (s, id) => s.meta.id !== id, await p.state((s) => s.meta.id), 'another valuation is open');
  await p.page.setInputFiles('#file-photos', png('IMG_4.png', 4));
  const saved = () => c.page.evaluate((id) => window.ValestaStore.get(id).then((r) => [r.title.split(' · ')[0], r.state.photos.length]), id);
  const id = await p.state((s) => s.meta.id);
  await soon(async () => (await saved())[1] === 1, 'the photo in the archive');
  assert.deepEqual(await saved(), ['Via Prima 1', 1]);
  assert.equal(await c.state((s) => s.photos.length), 0);
});

test('link: the computer closes the link; with the new code the phone sends what it had left', async (t) => {
  const c = await computer(t);
  const p = await phone(t, await c.url());
  await c.page.click('#dlg [data-action="ph-stop"]');
  await phase(p.page, 'ended');
  await c.page.waitForFunction(() => !document.querySelector('#tb-phone.on')); // some milliseconds after the phone
  await note(p.page, 'Scritto dopo');
  await p.page.waitForTimeout(600);
  const url = await c.url();
  assert.equal(c.starts, 2);
  assert.equal(new URL(url).port, new URL(p.page.url()).port, 'the same address: the phone finds its store again');
  await p.page.goto(url); // the page is the same, only the code changes: it loads again by itself
  await until(c, (s) => /Scritto dopo/.test(JSON.stringify(s.subject.notes)), null, 'the note');
  await phase(p.page, 'on');
  const other = await phone(t, `http://127.0.0.1:${c.port}/#v1.${'A'.repeat(43)}`, { quick: true });
  await phase(other.page, 'refused');
  assert.match(await other.page.innerText('#main'), /codice/i);
});

test('link: when no phone comes the window gives help, the choice of the network and the button for the firewall', async (t) => {
  const c = await computer(t);
  await c.page.clock.install();
  const first = await c.url();
  assert.equal(await c.page.locator('#ph-help[open]').count(), 0);
  await c.page.clock.fastForward(30000);
  await c.page.waitForSelector('#ph-help[open]');
  await c.page.click('#dlg [data-action="ph-firewall"]');
  await c.page.waitForFunction(() => !!document.querySelector('#ph-fw').innerText.trim());
  assert.equal(c.firewall, 1);
  await c.page.selectOption('#ph-net', '10.5.0.2');
  const second = await c.page.evaluate(() => window.__valesta.phone.url);
  assert.match(second, /^http:\/\/10\.5\.0\.2:/);
  assert.equal(second.split('#')[1], first.split('#')[1], 'the same key');
  await c.page.click('#dlg [data-action="dlg-close"]');
  await c.page.waitForFunction(() => window.__valesta.phone.url === '');
  await soon(() => c.hub === null, 'the server stops when no phone came');
});

// A laptop goes from home to the office with Valesta open, or its Wi-Fi comes on after the app. The phones of before look for it
// where it was: the code is there at once, not "it connects again by itself".
test('link: the code follows the computer to another network, also while its window is open', async (t) => {
  const c = await computer(t);
  await c.page.clock.install();
  const code = (address) => c.page.waitForFunction((a) => window.__valesta.phone.url.startsWith(`http://${a}:`) && !!document.querySelector('#dlg .ph-qr svg.qr'), address);
  const says = (words) => c.page.waitForFunction((x) => (document.querySelector('#ph-state') || { innerText: '' }).innerText.includes(x), words);
  const home = c.nets;
  const first = await c.url();
  const p = await phone(t, first); // the server stays on for this phone when the window closes
  await c.page.click('#dlg [data-action="dlg-close"]');
  await p.page.close();
  await c.page.clock.fastForward(20000);
  c.nets = [{ name: 'Ethernet', address: '192.168.7.20', kind: 'real' }];
  await c.page.click('#tb-phone');
  await code('192.168.7.20');
  assert.equal((await c.page.evaluate(() => window.__valesta.phone.url)).split('#')[1], first.split('#')[1], 'the same key: the phones of before have it');
  c.nets = [];
  await says('non è in rete');
  c.nets = [home[1]];
  await code('10.5.0.2');
  c.nets = [{ name: 'Wi-Fi', address: '10.0.0.8', kind: 'real' }, home[1]];
  await code('10.0.0.8'); // the best one, although the other is still there
  c.nets = home;
  await says('si ricollega da solo');
  await phone(t, first, { context: p.context });
  await says('collegato');
  assert.equal(c.starts, 1);
});

test('link: the phone page has no list of valuations, no file to open and no assistant', async (t) => {
  const c = await computer(t);
  const p = await phone(t, await c.url());
  await p.page.tap('#menu-btn');
  for (const a of ['new', 'open', 'archive', 'privacy', 'profile-export', 'profile-import', 'support', 'feedback']) assert.equal(await p.page.locator(`#menu [data-action="${a}"]:visible`).count(), 0, a);
  assert.equal(await p.page.locator('#tb-ai:visible, #bottomnav .ai:visible').count(), 0);
  assert.equal(await p.page.evaluate(() => window.__valesta.goHome() || window.__valesta.screen) !== 'home', true);
});
