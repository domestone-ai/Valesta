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
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const zlib = require('node:zlib');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright-core');
const { createHub } = require('../desktop/hub.js');

const APP = path.join(__dirname, '..', 'dist', 'Valesta.html');
const PHONE = { locale: 'it-IT', viewport: { width: 384, height: 752 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
let browser = null;
let page0 = null;

before(async () => {
  assert.ok(fs.existsSync(APP), 'build first: python -I build.py');
  page0 = fs.readFileSync(APP);
  for (const channel of ['chrome', 'msedge']) {
    try { browser = await chromium.launch({ channel, headless: true }); break; } catch (e) { /* try the next browser */ }
  }
  assert.ok(browser, 'Chrome or Edge not found');
});
after(async () => { if (browser) await browser.close(); });

const watch = (t, page, who) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  t.after(() => assert.deepEqual(errors, [], `no errors in the page of the ${who}`));
};
const ready = (page) => page.waitForFunction(() => !!window.__valesta);
// The computer: the app as the Windows app opens it, with a bridge to the real server.
async function computer(t) {
  const context = await browser.newContext({ locale: 'it-IT', viewport: { width: 1440, height: 900 } });
  const c = { hub: null, port: 0, starts: 0, firewall: 0 };
  t.after(async () => { if (c.hub) await c.hub.stop(); await context.close(); });
  const page = c.page = await context.newPage();
  watch(t, page, 'computer');
  await context.exposeFunction('__start', async () => {
    c.starts += 1;
    c.hub = await createHub({ page: page0, port: c.port || 0, ask: async (bytes) => { const out = await page.evaluate((s) => window.__answer(s), Buffer.from(bytes).toString('base64')).catch(() => null); return out === null ? null : Buffer.from(out, 'base64'); } });
    c.port = c.hub.port; // the next start takes the same one, as on the computer
    return { port: c.hub.port, addresses: [{ name: 'Wi-Fi', address: '127.0.0.1', kind: 'real' }, { name: 'NordLynx', address: '10.5.0.2', kind: 'vpn' }], name: 'STUDIO', firewall: true };
  });
  await context.exposeFunction('__stop', async () => { const h = c.hub; c.hub = null; if (h) await h.stop(); });
  await context.exposeFunction('__firewall', async () => { c.firewall += 1; return true; });
  await context.addInitScript(() => {
    if (!localStorage.getItem('valesta-privacy-notice')) localStorage.setItem('valesta-privacy-notice', JSON.stringify({ at: '2026-01-01' }));
    let fn = null;
    const bytes = (s) => Uint8Array.from(atob(s), (x) => x.charCodeAt(0));
    const text = (b) => { let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode.apply(null, b.subarray(i, i + 8192)); return btoa(s); };
    window.__answer = async (s) => { const r = fn ? await fn(bytes(s)) : null; return r ? text(r) : null; };
    window.ValestaDesktop = { link: { start: (f) => { fn = f; return window.__start(); }, stop: () => { fn = null; return window.__stop(); }, firewall: () => window.__firewall() } };
  });
  await page.goto(pathToFileURL(APP).href);
  await ready(page);
  c.state = (fn, a) => page.evaluate(`(${fn})(window.__valesta.state, ${JSON.stringify(a === undefined ? null : a)})`);
  c.url = async () => { if (!await page.locator('#dlg .ph-qr svg.qr').count()) await page.click('#tb-phone'); await page.waitForSelector('#dlg .ph-qr svg.qr'); return page.evaluate(() => window.__valesta.phone.url); };
  return c;
}
async function phone(t, url, o) {
  const context = (o && o.context) || await browser.newContext(PHONE);
  if (!(o && o.context)) t.after(() => context.close());
  const page = await context.newPage();
  watch(t, page, 'phone');
  await page.goto(url);
  await ready(page);
  if (!(o && o.quick)) await phase(page, 'on');
  return { context, page, state: (fn, a) => page.evaluate(`(${fn})(window.__valesta.state, ${JSON.stringify(a === undefined ? null : a)})`) };
}
const phase = (page, p) => page.waitForFunction((x) => { const b = document.querySelector('#link-bar'); return b && b.dataset.phase === x; }, p, { timeout: 8000 });
// Waits until a condition is true: on the valuation of a device, or any other.
const soon = async (fn, what) => { for (const end = Date.now() + 8000; !await fn();) { if (Date.now() > end) assert.fail(`not in time: ${what}`); await new Promise((r) => setTimeout(r, 40)); } };
const until = (d, fn, a, what) => soon(() => d.state(fn, a), what || String(fn));
// A picture as large as a photo is for the link: noise, so it does not become small.
const png = (file, seed) => {
  const w = 200; const h = 150;
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let i = 0, x = seed; i < raw.length; i++) { x = (x * 1103515245 + 12345) % 2147483648; raw[i] = i % (w * 3 + 1) ? (x >> 8) & 255 : 0; }
  const part = (type, data) => { const b = Buffer.alloc(12 + data.length); b.writeUInt32BE(data.length, 0); b.write(type, 4, 'latin1'); data.copy(b, 8); b.writeUInt32BE(zlib.crc32(b.subarray(4, 8 + data.length)), 8 + data.length); return b; };
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2;
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'valesta-link-')), file);
  fs.writeFileSync(f, Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), part('IHDR', head), part('IDAT', zlib.deflateSync(raw)), part('IEND', Buffer.alloc(0))]));
  return f;
};
const note = (page, text) => page.evaluate((x) => { const s = window.__valesta; s.goStep('features'); const el = document.querySelector('[data-bind="subject.notes"]'); el.value = x; el.dispatchEvent(new Event('input', { bubbles: true })); }, text);

test('link: the phone opens the valuation of the computer with the code, and each sees the work of the other', async (t) => {
  const c = await computer(t);
  await c.state((s) => { s.subject.address = 'Via Prova 7'; });
  const url = await c.url();
  assert.match(url, /^http:\/\/127\.0\.0\.1:\d+\/#v1\.[\w-]{43}$/);
  assert.match(await c.page.innerText('#ph-state'), /attesa/i);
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

test('link: without the network the phone keeps its work, also after a reload, and sends it when the network is back', async (t) => {
  const c = await computer(t);
  const p = await phone(t, await c.url());
  const kept = () => p.page.evaluate(() => new Promise((ok, ko) => { const r = indexedDB.open('valesta-link'); r.onerror = ko; r.onsuccess = () => { const db = r.result; const g = db.transaction('pending').objectStore('pending').getAll(); g.onsuccess = () => { db.close(); ok(g.result.map((x) => x.assets.size)); }; }; }));
  assert.deepEqual(await kept(), []);
  await p.context.setOffline(true);
  await p.page.setInputFiles('#file-photos', png('IMG_3.png', 3));
  await phase(p.page, 'lost');
  assert.match(await p.page.innerText('#link-bar'), /1 foto/);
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

test('link: a value changed on both sides while the phone was away: the newer stays, with a list to choose and a copy in the archive', async (t) => {
  const c = await computer(t);
  const p = await phone(t, await c.url());
  await c.page.click('#dlg [data-action="dlg-close"]');
  await p.context.setOffline(true);
  await phase(p.page, 'lost');
  const zone = (d, x) => d.page.evaluate((v) => { const s = window.__valesta; s.goStep('features'); const el = document.querySelector('[data-bind="subject.zone"]'); el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); }, x);
  await zone(p, 'Centro storico');
  await note(p.page, 'Solo dal telefono');
  await p.page.waitForTimeout(60);
  await zone(c, 'Porta Nuova');
  await p.context.setOffline(false);
  await c.page.waitForSelector('#dlg[open] .cf li');
  assert.equal(await c.page.locator('.cf li').count(), 1);
  assert.match(await c.page.innerText('.cf li'), /Porta Nuova[\s\S]*Centro storico/);
  assert.deepEqual(await c.state((s) => [s.subject.zone, /Solo dal telefono/.test(JSON.stringify(s.subject.notes))]), ['Porta Nuova', true]);
  await c.page.click('.cf [data-action="ph-use"]');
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
  assert.equal(await c.page.locator('#tb-phone.on').count(), 0);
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

test('link: the phone page has no list of valuations, no file to open and no assistant', async (t) => {
  const c = await computer(t);
  const p = await phone(t, await c.url());
  await p.page.tap('#menu-btn');
  for (const a of ['new', 'open', 'archive', 'privacy', 'profile-export', 'profile-import', 'support', 'feedback']) assert.equal(await p.page.locator(`#menu [data-action="${a}"]:visible`).count(), 0, a);
  assert.equal(await p.page.locator('#tb-ai:visible, #bottomnav .ai:visible').count(), 0);
  assert.equal(await p.page.evaluate(() => window.__valesta.goHome() || window.__valesta.screen) !== 'home', true);
});
