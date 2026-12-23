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
// The page inside the iPhone and iPad app, in Chrome with the native side replaced (link-kit.js): what the page asks to iOS.
// The real app is in e2e/ios.e2e.test.js.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { computer, phone, app, make, phase, soon, until } = require('./link-kit.js');

const skip = process.env.VALESTA_IOS ? 'in the simulator the native side is the real one' : false;
const iphone = (t) => app(t, { platform: 'ios' });

test('iphone: the link with the computer, as in the Android app', { skip }, async (t) => {
  const c = await computer(t);
  await make(c, 'vcasa0001', 'Via Prova 7');
  const p = await iphone(t);
  await p.link(await c.url());
  await p.page.click('#dlg [data-action="mt-take"]');
  await until(p, (s) => s.meta.id === 'vcasa0001', null, 'the valuation of the computer is on the phone');
  await phase(p.page, 'on');
  await c.page.waitForFunction((name) => document.querySelector('#ph-state').innerText.includes(name), p.name);
});

test('iphone: when iOS keeps the local network closed the window says it and opens the settings', { skip }, async (t) => {
  const c = await computer(t);
  const p = await iphone(t);
  p.side.closed = true;
  await p.link(await c.url());
  await p.page.waitForFunction(() => /rete locale/i.test(document.querySelector('#dlg').innerText));
  assert.doesNotMatch(await p.page.innerText('#dlg'), /stesso Wi-Fi/, 'the usual advice would lead away');
  await p.page.click('#dlg [data-action="mt-settings"]');
  assert.equal((await p.calls('settings')).length, 1);
  // The person allows it and comes back.
  p.side.closed = false;
  await p.page.click('#dlg [data-action="mt-retry"]');
  await p.page.waitForSelector('#dlg .mt-now, #dlg #mt-list');
});

test('iphone: a file from another app opens, a file is saved where the person chooses', { skip }, async (t) => {
  const p = await iphone(t);
  const x = await p.state((s) => s);
  x.meta.id = 'vfile0001';
  x.subject.address = 'Via Del File 1';
  await p.page.route('**/cache/opened/file.json', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(x) }));
  await p.open({ name: 'via.json', path: 'https://localhost/cache/opened/file.json' });
  await until(p, (s) => s.meta.id === 'vfile0001', null, 'the file is open');
  await p.page.evaluate(() => document.querySelector('[data-action="save"]').click());
  await soon(async () => (await p.calls('saveAs')).length === 1, 'iOS asks where');
  const [file] = await p.calls('saveAs');
  assert.match(file.path, /^file:\/\/\/cache\/.+\.json$/);
  assert.equal(file.type, 'application/json');
  assert.equal((await p.calls('share')).length, 0);
  await p.page.waitForFunction(() => /\.json/.test(document.querySelector('#toast').innerText));
});

test('iphone: what is around the page has the colour of the header', { skip }, async (t) => {
  const p = await iphone(t);
  const color = () => p.page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--ui-panel').trim());
  assert.deepEqual((await p.calls('theme')).at(-1), { color: await color(), dark: false });
  await p.page.evaluate(() => document.querySelector('[data-theme-choice="dark"]').click());
  assert.deepEqual((await p.calls('theme')).at(-1), { color: await color(), dark: true });
});

test('iphone: the position comes from iOS, that asks only once', { skip }, async (t) => {
  const p = await iphone(t);
  await p.page.evaluate(() => { navigator.geolocation.getCurrentPosition = () => { throw new Error('the page must not ask'); }; window.__valesta.goStep('features'); });
  await p.page.click('[data-mv="locate"]');
  await until(p, (s) => s.subject.lat === 45.4642 && s.subject.lon === 9.19, null, 'the position of the device');
  assert.match(await p.page.innerText('#toast'), /6 m/);
});

test('iphone: the text is dictated with the keyboard of iOS', { skip }, async (t) => {
  const p = await iphone(t);
  await p.page.evaluate(() => localStorage.setItem('valesta-ai', JSON.stringify({ provider: 'compatible', baseUrl: 'http://localhost:11434/v1' })));
  await p.page.reload();
  await p.page.waitForFunction(() => !!window.ValestaAI);
  await p.page.evaluate(() => { window.webkitSpeechRecognition = function no() { throw new Error('the page must not listen'); }; window.ValestaAI.open(); });
  await p.page.click('[data-ai="mic"]');
  await p.page.waitForFunction(() => /microfono sulla tastiera/.test(document.querySelector('#toast').innerText));
});

test('iphone: the page of the computer in Safari opens the same valuation in the app, and says where to get it', { skip }, async (t) => {
  const c = await computer(t);
  await make(c, 'vsafari001', 'Via Safari 3');
  const url = await c.url();
  const context = await c.page.context().browser().newContext({ locale: 'it-IT', viewport: { width: 402, height: 760 }, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1' });
  t.after(() => context.close());
  const p = await phone(t, url, { context });
  await p.page.evaluate(() => window.__valesta.goVisit());
  await p.page.waitForSelector('.vs-app a');
  const links = await p.page.evaluate(() => [...document.querySelectorAll('.vs-app a')].map((a) => a.getAttribute('href')));
  const [, host, key] = /^http:\/\/([^/]+)\/#(.+)$/.exec(url);
  assert.deepEqual(links, [`valesta://link/${key}?h=${host}`, 'https://domestone-ai.github.io/Valesta/install/']);
});
