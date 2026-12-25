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
// Valesta opened in a browser from its address: how it is installed, what the browser is asked to keep, a new version, and the way
// to work with the phone and the computer together from a browser.
// Run: node --test e2e/   (after a build: python -I build.py)
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { DIST, COMPUTER, PHONE, address, serve, network, visitor, first, ready, is, state, soon, put, overflow } = require('./page-kit.js');
const QR = require('../src/js/qr.js');

const UA = {
  windows: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36',
  mac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36',
  safari: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.2 Safari/605.1.15',
  firefox: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:146.0) Gecko/20100101 Firefox/146.0',
  android: 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36',
  iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.2 Mobile/15E148 Safari/604.1',
};
const PAGE = 'https://domestone-ai.github.io/Valesta/install/';
const on = (ua, o) => Object.assign({}, /Mobile/.test(ua) ? PHONE : COMPUTER, { userAgent: ua }, o);
const text = (page, sel) => page.$eval(sel, (x) => x.textContent.replace(/\s+/g, ' ').trim());
const INSTALL = '[data-action="install"]';
// What Chrome and Edge send when a site can be installed.
const offer = (page, outcome) => page.evaluate((o) => {
  const e = new Event('beforeinstallprompt', { cancelable: true });
  e.prompt = () => { window.__asked = (window.__asked || 0) + 1; return Promise.resolve({ outcome: o }); };
  window.dispatchEvent(e);
}, outcome);
// A valuation with its address, then the list of the valuations.
async function written(page) {
  await page.click('.hm-hero [data-action="new"]');
  await is(page, 'quick 1');
  await put(page, 'subject.address', 'Via dei Tigli 4');
  await page.evaluate(() => window.__valesta.goHome());
  await is(page, 'home');
}
// The page that a click opens beside this one.
const beside = async (page, click) => (await Promise.all([page.context().waitForEvent('page'), click()]))[0];

test('the web app is installed from the first screen, the menu or the list of the valuations', async (t) => {
  const page = await first(t, on(UA.windows));
  await page.waitForSelector(`.hm-hero ${INSTALL}`);
  assert.equal(await text(page, `.hm-hero ${INSTALL}`), 'Installa Valesta');
  const how = await beside(page, () => page.click(`.hm-hero ${INSTALL}`));
  assert.equal(how.url(), `${address()}install/?lang=it`, 'without the question of the browser: the page that shows the steps, in a tab of its own');
  await how.close();
  await page.click('#menu-btn');
  assert.equal(await text(page, `#menu ${INSTALL}`), 'Installa Valesta');
  await offer(page, 'accepted');
  await page.click(`#menu ${INSTALL}`);
  await soon(page, () => window.__asked === 1);
  assert.equal(page.context().pages().length, 1, 'the browser asks: no other page');
  await page.keyboard.press('Escape');
  await written(page);
  const card = `.hm-also:has(${INSTALL})`;
  assert.equal(await text(page, `${card} b`), 'Installa Valesta');
  assert.match(await text(page, `${card} p`), /icona.*senza rete/);
  await page.evaluate(() => window.dispatchEvent(new Event('appinstalled')));
  await soon(page, () => /Valesta è installata/.test(document.getElementById('toast').textContent));
  await soon(page, () => !document.querySelector('#tab-body [data-action="install"]'));
  await page.reload();
  await ready(page);
  await page.waitForSelector('#home-list');
  await page.waitForTimeout(300);
  assert.equal(await page.$(`#tab-body ${INSTALL}`), null, 'installed on this device: not offered again, but for the menu');
});

test('a question refused is not asked again: the steps are there', async (t) => {
  const page = await first(t, on(UA.windows));
  await page.waitForSelector(`.hm-hero ${INSTALL}`);
  await offer(page, 'dismissed');
  await page.click(`.hm-hero ${INSTALL}`);
  await soon(page, () => window.__asked === 1);
  const how = await beside(page, () => page.click(`.hm-hero ${INSTALL}`));
  assert.match(how.url(), /\/install\/\?lang=it$/);
  assert.equal(await page.evaluate(() => window.__asked), 1);
});

test('the installed app and the single file do not offer the installation', async (t) => {
  const app = await visitor(t, on(UA.android));
  await app.addInitScript(() => { const real = window.matchMedia.bind(window); window.matchMedia = (q) => (/display-mode: standalone/.test(q) ? Object.assign(Object.create(null), { matches: true, addEventListener() {} }) : real(q)); });
  await app.goto(address());
  await ready(app);
  await app.waitForTimeout(300);
  assert.equal(await app.$$eval(INSTALL, (l) => l.filter((x) => !x.hidden).length), 0);
  const file = await visitor(t, on(UA.windows));
  await file.goto(pathToFileURL(path.join(DIST, '..', 'Valesta.html')).href);
  await ready(file);
  await file.waitForTimeout(300);
  assert.equal(await file.$$eval(INSTALL, (l) => l.filter((x) => !x.hidden).length), 0);
});

test('Safari can delete the work of a site that is not opened: the list says it and what to do', async (t) => {
  for (const [ua, says] of [[UA.safari, true], [UA.iphone, true], [UA.mac, false], [UA.android, false]]) {
    const page = await first(t, on(ua));
    await written(page);
    await page.waitForSelector(`.hm-also ${INSTALL}`);
    assert.equal(/Safari.*7 giorni.*«Salva»/.test(await text(page, `.hm-also:has(${INSTALL}) p`)), says, ua);
    assert.ok(await overflow(page) <= 0);
  }
});

test('the browser is asked to keep the work when there is some, once; not where it would put a question', async (t) => {
  const watch = (page) => page.addInitScript(() => {
    window.__keep = 0;
    StorageManager.prototype.persisted = () => Promise.resolve(false);
    StorageManager.prototype.persist = () => { window.__keep += 1; return Promise.resolve(true); };
  });
  const page = await visitor(t, on(UA.windows));
  await watch(page);
  await page.goto(address());
  await ready(page);
  await page.click('.hm-hero [data-action="home-demo"]');
  await is(page, 'quick 3');
  await page.waitForTimeout(1000);
  assert.equal(await page.evaluate(() => window.__keep), 0, 'the example is not work');
  await page.evaluate(() => window.__valesta.goHome());
  await is(page, 'home');
  await written(page);
  await soon(page, () => window.__keep === 1);
  await page.evaluate(() => window.__valesta.goQuick(1));
  await put(page, 'subject.municipality', 'Carpi');
  await page.waitForTimeout(1200);
  assert.equal(await page.evaluate(() => window.__keep), 1);
  const fox = await visitor(t, on(UA.firefox));
  await watch(fox);
  await fox.goto(address());
  await ready(fox);
  await written(fox);
  await fox.waitForTimeout(1000);
  assert.equal(await fox.evaluate(() => window.__keep), 0, 'Firefox would ask the person');
});

test('a new version is ready: a message, and Reload shows it with the same work at the same place', async (t) => {
  const page = await first(t, on(UA.windows));
  await soon(page, () => !!navigator.serviceWorker.controller);
  await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => (document.getElementById('toast') || { textContent: '' }).textContent), '', 'the first version is not a new one');
  await page.click('.hm-hero [data-action="new"]');
  await is(page, 'quick 1');
  serve(t, 'index.html', (s) => s.replace('<head>', '<head><meta name="version-on-trial" content="2">'));
  serve(t, 'sw.js', (s) => s.replace(/const CACHE = '[^']+'/, "const CACHE = 'valesta-trial'"));
  await page.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => r.update()));
  await soon(page, () => /nuova versione/.test((document.getElementById('toast') || { textContent: '' }).textContent));
  await put(page, 'subject.address', 'Via dei Tigli 4');
  await page.click('#toast button');
  await page.waitForSelector('meta[name="version-on-trial"]', { state: 'attached' });
  await ready(page);
  await is(page, 'quick 1');
  assert.equal((await state(page)).subject.address, 'Via dei Tigli 4');
});

// The page of 1.1.0, the first web app, comes from the browser and cannot say that there is a new version: who opened it after a release
// saw the old one, and the new one only at the next visit.
test('the apps, which do not change by themselves, have in the menu the page that says if there is a new version', async (t) => {
  const seen = async (kind) => {
    const page = await visitor(t, { viewport: { width: 1440, height: 860 } });
    await page.addInitScript((k) => {
      if (k === 'windows') window.ValestaDesktop = {};
      if (k === 'android' || k === 'ios') window.Capacitor = { isNativePlatform: () => true, getPlatform: () => k, Plugins: {}, registerPlugin: () => new Proxy({}, { get: () => () => Promise.resolve({}) }) };
      window.open = (url) => { window.__opened = url; };
    }, kind);
    await page.goto(address());
    await ready(page);
    await page.click('#menu-btn');
    return page;
  };
  for (const kind of ['windows', 'android']) {
    const page = await seen(kind);
    assert.equal((await page.textContent('#menu [data-action="versions"] .lbl')).trim(), 'Nuove versioni', kind);
    assert.equal(await page.isVisible('#menu [data-action="install"]'), false, `${kind}: it is installed already`);
    await page.click('#menu [data-action="versions"]');
    const version = await page.evaluate(() => /[\d.]+\d/.exec(document.getElementById('menu-version').textContent)[0]);
    assert.equal(await page.evaluate(() => window.__opened), `https://domestone-ai.github.io/Valesta/install/?lang=it#${kind},${version}`);
  }
  for (const kind of ['web', 'ios']) assert.equal(await (await seen(kind)).isVisible('#menu [data-action="versions"]'), false, `${kind}: it changes by itself, or with the store`);
});

test('who comes back from version 1.1.0 gets the new version at once', async (t) => {
  const page = await visitor(t, on(UA.windows));
  serve(t, 'index.html', () => '<!DOCTYPE html><title>1.1.0</title><script>navigator.serviceWorker.register("sw.js")</script>');
  serve(t, 'sw.js', (s) => s.replace(/const CACHE = '[^']+'/, "const CACHE = 'valesta-b594565d0aec'").replace("const ASSETS = ['./', ", "const ASSETS = ['./', './index.html', "));
  await page.goto(address());
  await soon(page, () => !!navigator.serviceWorker.controller);
  serve(t, 'index.html', (s) => s);
  serve(t, 'sw.js', (s) => s);
  const r = await page.goto(address());
  assert.equal(r.fromServiceWorker(), true, 'the old page, from the browser');
  await ready(page);
  assert.deepEqual(await page.evaluate(() => caches.keys().then((k) => k.length)), 1, 'nothing of the old version stays');
  await page.evaluate(() => { window.__same = true; });
  await page.waitForTimeout(1500);
  assert.equal(await page.evaluate(() => window.__same), true, 'only once');
});

test('without a network the web app opens from every address that it has', async (t) => {
  const page = await first(t, on(UA.android));
  await soon(page, () => !!navigator.serviceWorker.controller);
  await network(page, false);
  for (const where of ['', 'index.html', '?from=home']) {
    const r = await page.goto(address() + where);
    await ready(page);
    assert.equal(r.fromServiceWorker(), true, where || '/');
  }
  await network(page, true);
});

test('phone and computer together, from a browser: what this device can do', async (t) => {
  const windows = await first(t, on(UA.windows));
  await soon(windows, () => !document.getElementById('m-install').hidden); // the page knows that it is not the one of the MCP server
  await windows.click('#tb-phone');
  assert.equal(await text(windows, '#dlg-title'), 'Collega il telefono');
  assert.deepEqual(await windows.$$eval('#dlg h3', (l) => l.map((x) => x.textContent)), ['Con Valesta per Windows', 'Valesta sul telefono', 'Con un file']);
  assert.equal(await windows.getAttribute('#dlg a.btn-primary', 'href'), `${address()}install/?lang=it#windows`, 'the file with the steps to open it');
  const drawn = (s) => / d="([^"]+)"/.exec(s)[1];
  assert.equal(await windows.getAttribute('#dlg svg.qr path', 'd'), drawn(QR.svg(`${PAGE}?lang=it`)), 'the page that installs Valesta, at its public address');
  const mac = await first(t, on(UA.mac));
  await mac.click('#tb-phone');
  assert.deepEqual(await mac.$$eval('#dlg h3', (l) => l.map((x) => x.textContent)), ['Valesta sul telefono', 'Con un file'], 'nothing for Windows to install on a Mac');
  assert.match(await text(mac, '#dlg'), /solo in Valesta per Windows/);
  // The menu and the first screen do not promise on a Mac what only Valesta for Windows does.
  const said = (page) => page.getAttribute('#menu [data-action="phone"]', 'title');
  const FILE = 'Premi «Salva» nel menu ⋯ e apri il file sull’altro dispositivo.';
  assert.match(await said(windows), /^Il collegamento con il codice QR passa da Valesta per Windows/);
  assert.equal(await said(mac), FILE);
  await mac.click('#dlg [data-action="dlg-close"]');
  const guide = async (page) => {
    await page.evaluate(() => window.__valesta.goStep('identity'));
    return page.$$eval('.guide-l li', (l) => l.map((x) => x.textContent).filter((x) => /QR|telefono/i.test(x)));
  };
  await written(mac);
  assert.equal(await text(mac, '.hm-also:has([data-action="phone"]) p'), FILE);
  await mac.click('#home-list .hc-open');
  assert.deepEqual(await guide(mac), []);
  const phone = await first(t, on(UA.android));
  await phone.click('#menu-btn');
  assert.equal(await text(phone, '#menu [data-action="phone"]'), 'Collega al computer');
  assert.match(await phone.getAttribute('#menu [data-action="phone"]', 'title'), /^Apri qui la valutazione che hai sul computer/, 'what a browser does: only the app joins the valuations later');
  await phone.click('#menu [data-action="phone"]');
  assert.equal(await text(phone, '#dlg-title'), 'Collega al computer');
  assert.equal(await phone.$('#dlg svg.qr'), null, 'no code to scan with the phone that shows it');
  const steps = await phone.$$eval('#dlg .ph-steps li', (l) => l.map((x) => x.textContent));
  assert.equal(steps.length, 4);
  assert.match(steps[0], /Valesta per Windows.*pulsante con il telefono/);
  assert.match(steps[2], /fotocamera/);
  const parts = (page) => page.$$eval('#dlg h3', (l) => l.map((x) => x.textContent));
  assert.deepEqual(await parts(phone), ['Vai dove non c’è rete?', 'Con un file']);
  const how = await beside(phone, () => phone.click('#dlg a.btn'));
  assert.match(how.url(), /\/install\/\?lang=it/);
  assert.ok(await overflow(phone) <= 0);
  // On an iPhone what one installs is this web app, and it does not join the valuations when the network is back.
  const iphone = await first(t, on(UA.iphone));
  const again = (store) => iphone.evaluate((x) => { window.VALESTA_BUILD.store = x; document.querySelector('#menu [data-action="phone"]').click(); }, store);
  await again('');
  assert.equal(await iphone.$$eval('#dlg .ph-steps li', (l) => l.length), 4);
  assert.deepEqual(await parts(iphone), ['Con un file'], 'not in the App Store yet: nobody has an app that does it');
  await iphone.click('#dlg [data-action="dlg-close"]');
  await again('https://apps.apple.com/app/id1');
  assert.deepEqual(await parts(iphone), ['Vai dove non c’è rete?', 'Con un file']);
});
