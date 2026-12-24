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
const { wrong, walk, room } = require('./edges.js');
const { computer, phone, app, make, filed, note, phase, soon, until } = require('./link-kit.js');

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
  // The person allows it and comes back. The app tries again by itself too: the button can go away before it is pressed.
  p.side.closed = false;
  await p.page.click('#dlg [data-action="mt-retry"]', { timeout: 2000 }).catch(() => {});
  await p.page.waitForSelector('#dlg .mt-now, #dlg #mt-list');
});

test('iphone: a camera that was refused has its way to the settings, and another way to the computer', { skip }, async (t) => {
  const p = await iphone(t);
  await p.page.evaluate(() => { window.__noCamera = true; window.__valesta.phone.open(); });
  assert.equal(await p.page.locator('#dlg [data-action="mt-settings"]').count(), 0);
  await p.page.click('#dlg [data-action="mt-scan"]');
  await p.page.waitForFunction(() => /con l’app Fotocamera/.test(document.querySelector('#dlg').innerText));
  await p.page.click('#dlg [data-action="mt-settings"]');
  assert.equal((await p.calls('settings')).length, 1);
  // The person allows it and comes back.
  await p.page.evaluate(() => { window.__noCamera = false; });
  await p.page.click('#dlg [data-action="mt-scan"]');
  await p.page.waitForSelector('#mt-video');
});

test('iphone: a file from another app opens, a file is saved where the person chooses', { skip }, async (t) => {
  const p = await iphone(t);
  const x = await p.state((s) => s);
  x.meta.id = 'vfile0001';
  x.subject.address = 'Via Del File 1';
  await p.page.route('**/cache/opened/file.json', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(x) }));
  p.side.files.set('CACHE/opened/file.json', 'the copy that the system made for the page');
  await p.open({ name: 'via.json', path: 'https://localhost/cache/opened/file.json' });
  await until(p, (s) => s.meta.id === 'vfile0001', null, 'the file is open');
  await soon(() => !p.side.files.has('CACHE/opened/file.json'), 'read, the copy goes');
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

test('iphone: iOS does not ask twice for the position: who has refused it finds the way to the settings', { skip }, async (t) => {
  const p = await iphone(t);
  const locate = async (code, say) => {
    await p.page.evaluate((x) => { window.Capacitor.Plugins.ValestaSystem.position = async () => { throw Object.assign(new Error('No position'), x ? { code: x } : {}); }; window.__valesta.goStep('features'); }, code);
    await p.page.click('[data-mv="locate"]');
    await p.page.waitForFunction((x) => ((document.querySelector('#toast.show') || {}).innerText || '').includes(x), say);
  };
  await locate(null, 'Posizione non trovata');
  assert.equal(await p.page.locator('#toast button').count(), 0, 'no signal: the settings would not help');
  await locate('noPermission', 'dai il permesso a Valesta');
  await p.page.click('#toast button');
  assert.equal((await p.calls('settings')).length, 1);
});

test('iphone: a notice with a button leaves the words their room', { skip }, async (t) => {
  for (const [width, height] of [[375, 667], [320, 568], [440, 956]]) {
    const p = await app(t, { platform: 'ios', screen: { width, height } });
    await p.page.evaluate(() => { window.Capacitor.Plugins.ValestaSystem.position = async () => { throw Object.assign(new Error('No position'), { code: 'noPermission' }); }; window.__valesta.goStep('features'); });
    await p.page.click('[data-mv="locate"]');
    await p.page.waitForSelector('#toast.show button');
    const at = await p.page.evaluate(() => { const [box, words, button] = ['#toast', '#toast > span', '#toast > button'].map((s) => document.querySelector(s).getBoundingClientRect()); return { room: box.width, words: words.width, below: button.top >= words.bottom, right: Math.round(box.right - button.right), inside: button.bottom <= box.bottom && button.right <= box.right, all: box.left >= 0 && box.right <= innerWidth }; });
    assert.ok(at.inside && at.all && at.words > at.room * 0.6, `${width}: ${JSON.stringify(at)}`);
  }
});

test('iphone: the text is dictated with the keyboard of iOS', { skip }, async (t) => {
  for (const screen of [{ width: 402, height: 874 }, { width: 1032, height: 1376 }]) {
    const p = await app(t, { platform: 'ios', screen });
    await p.page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'maxTouchPoints', { get: () => 5 }));
    await p.page.evaluate(() => localStorage.setItem('valesta-ai', JSON.stringify({ v: 2, provider: 'ollama', models: { ollama: 'qwen3' } })));
    await p.page.reload();
    await p.page.waitForFunction(() => !!window.ValestaAI && !!window.__valesta);
    await p.page.evaluate(() => { window.webkitSpeechRecognition = function no() { throw new Error('the page must not listen'); }; window.ValestaAI.open(); });
    await p.page.click('[data-ai="mic"]');
    await p.page.waitForFunction(() => /microfono sulla tastiera/.test(document.querySelector('#toast').innerText));
  }
});

test('iphone: with the keyboard open the header stays, the field is in sight and the bar below leaves its room', { skip }, async (t) => {
  const p = await app(t, { platform: 'ios', screen: { width: 440, height: 956 } });
  await p.page.addInitScript(() => addEventListener('resize', (e) => { if (e.isTrusted && window.__early) e.stopImmediatePropagation(); }));
  await p.page.reload();
  await p.page.waitForFunction(() => !!window.__valesta);
  await p.page.evaluate(() => window.__valesta.goStep('features'));
  const look = () => p.page.evaluate(() => {
    const [top, main, field] = ['.top', '#main', '[data-bind="subject.notes"]'].map((s) => document.querySelector(s).getBoundingClientRect());
    const bar = document.querySelector('#bottomnav');
    return { header: top.top === 0 && top.height > 40, field: field.top >= main.top && field.bottom <= main.bottom, bar: bar.checkVisibility() ? Math.round(main.bottom - bar.getBoundingClientRect().top) : null, room: Math.round(innerHeight - main.bottom) };
  });
  // What the keyboard leaves: at once, and little by little, as when iOS moves it. With "early" the event of the window comes before the
  // page has its new shape, as in the app on iOS.
  const whole = () => p.page.evaluate(() => new Promise((done) => { const see = () => (document.querySelector('.app').getBoundingClientRect().height === 956 ? requestAnimationFrame(() => requestAnimationFrame(done)) : requestAnimationFrame(see)); see(); }));
  for (const [heights, early] of [[[580]], [[900, 840, 780, 720, 660, 600, 580]], [[580], true]]) {
    await p.page.evaluate(() => { const f = document.querySelector('[data-bind="subject.notes"]'); f.scrollIntoView({ block: 'end' }); f.focus({ preventScroll: true }); });
    assert.equal((await look()).bar, 0, 'without the keyboard the bar is there');
    await p.page.evaluate((x) => { window.__early = x; if (x) window.dispatchEvent(new Event('resize')); }, !!early);
    for (const height of heights) await p.page.setViewportSize({ width: 440, height });
    await soon(async () => (await look()).field, `the field is above the keyboard, ${heights.length} steps${early ? ', the event before the shape' : ''}`);
    assert.deepEqual(await look(), { header: true, field: true, bar: null, room: 0 });
    await p.page.evaluate(() => document.activeElement.blur());
    await p.page.setViewportSize({ width: 440, height: 956 });
    await whole();
    assert.equal((await look()).bar, 0, 'the bar is back');
  }
  // In the short path the bar with the value stays at the foot: the field is above it.
  await p.page.evaluate(() => window.__valesta.goQuick(2));
  await p.page.waitForFunction(() => !document.querySelector('.entering'));
  await p.page.evaluate(() => { const f = document.querySelector('[data-bind="comparables.1.price"]'); document.querySelector('#main').scrollTop += f.getBoundingClientRect().bottom - 570; f.focus({ preventScroll: true }); });
  await p.page.setViewportSize({ width: 440, height: 580 });
  await soon(() => p.page.evaluate(() => { const r = document.activeElement.getBoundingClientRect(); return [r.top + 2, r.bottom - 2].every((y) => document.elementFromPoint(r.left + 20, y) === document.activeElement); }), 'the price is above the bar');
  await p.page.setViewportSize({ width: 440, height: 956 });
  await whole();
  await p.page.evaluate(() => window.__valesta.goStep('features'));
  await p.page.waitForFunction(() => !document.querySelector('.entering'));
  // On its side little is left between the header and the keyboard: enough for the field.
  await p.page.setViewportSize({ width: 956, height: 440 });
  await p.page.evaluate(() => { const f = document.querySelector('[data-bind="subject.notes"]'); f.scrollIntoView({ block: 'end' }); f.focus({ preventScroll: true }); });
  await p.page.setViewportSize({ width: 956, height: 164 });
  await soon(async () => (await look()).field, 'the field is above the keyboard, on its side');
});

test('iphone: the types that are found are above the keyboard, also when it opens again', { skip }, async (t) => {
  const p = await app(t, { platform: 'ios', screen: { width: 375, height: 667 } });
  await p.page.evaluate(() => window.__valesta.goQuick(1));
  await p.page.waitForFunction(() => !document.querySelector('.entering'));
  await p.page.tap('[data-action="q-types"]');
  const seen = () => p.page.evaluate(() => ['#q-find', '#q-found [data-action="q-type"]'].every((s) => {
    const el = document.querySelector(s);
    const r = el.getBoundingClientRect();
    return [r.top + 4, r.bottom - 4].every((y) => el.contains(document.elementFromPoint(r.left + r.width / 2, y)));
  }));
  await p.page.setViewportSize({ width: 375, height: 365 });
  await soon(seen, 'all the types, under the field');
  await p.page.keyboard.type('negozio con vetrina', { delay: 5 });
  await soon(seen, 'what is found');
  await p.page.evaluate(() => document.activeElement.blur());
  await p.page.setViewportSize({ width: 375, height: 667 });
  // A keyboard takes a quarter of a second to go: the page is drawn without it. WebKit does not tell a size that is back before that.
  await p.page.evaluate(() => new Promise((r) => { requestAnimationFrame(() => requestAnimationFrame(r)); }));
  await p.page.evaluate(() => { document.querySelector('#main').scrollTop = 0; });
  await p.page.evaluate(() => document.querySelector('#q-find').focus({ preventScroll: true }));
  await p.page.setViewportSize({ width: 375, height: 365 });
  await soon(seen, 'what was found, when one goes back to the field');
});

test('iphone: a list that opens while one writes stays there when the keyboard goes', { skip }, async (t) => {
  const p = await app(t, { platform: 'ios', screen: { width: 440, height: 956 } });
  await p.page.evaluate(() => { window.__valesta.goStep('identity'); document.querySelector('#main input[type="text"]').focus({ preventScroll: true }); });
  await p.page.setViewportSize({ width: 440, height: 543 });
  await p.page.tap('#main [data-action="pop-country"]');
  await p.page.waitForSelector('#pop:not([hidden])');
  await p.page.setViewportSize({ width: 440, height: 956 }); // the list has the focus, and nobody writes any more
  const list = () => p.page.evaluate(() => { const r = document.querySelector('#pop').getBoundingClientRect(); return { open: r.height > 0, inside: r.top >= 0 && r.bottom <= innerHeight, room: r.height > 240 }; });
  await soon(async () => (await list()).room, 'the list takes the room that is back');
  await p.page.waitForTimeout(400);
  assert.deepEqual(await list(), { open: true, inside: true, room: true });
  await p.page.setViewportSize({ width: 956, height: 440 }); // on its side the page is another one
  await p.page.waitForSelector('#pop', { state: 'hidden' });
});

// iOS makes a date that it draws itself wider than its place, over the field beside it: here the page draws it. In the simulator the
// check of every screen (edges.js) sees the width.
test('iphone: the page draws the dates as its other fields', { skip }, async (t) => {
  const p = await app(t, { platform: 'ios' });
  await p.page.evaluate(() => window.__valesta.goStep('identity'));
  const dates = await p.page.evaluate(() => [...document.querySelectorAll('#main input[type="date"]')].map((x) => getComputedStyle(x).appearance));
  assert.deepEqual(dates, ['none', 'none', 'none']);
});

test('iphone: the feedback window waits for the finger before it opens a list', { skip }, async (t) => {
  const p = await iphone(t);
  await p.page.evaluate(() => document.querySelector('#menu [data-action="feedback"]').click());
  await p.page.waitForSelector('#dlg #fb-type');
  assert.equal(await p.page.evaluate(() => document.activeElement.matches('select, input, textarea')), false);
});

test('iphone: when the App Store has Valesta, the page of the computer in Safari opens the same valuation in the app, and says where to get it', { skip }, async (t) => {
  const c = await computer(t);
  await make(c, 'vsafari001', 'Via Safari 3');
  const url = await c.url();
  const p = await phone(t, url, { as: { viewport: { width: 402, height: 760 }, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1' } });
  await p.page.evaluate(() => window.__valesta.goVisit());
  await p.page.waitForSelector('.vs-rooms');
  assert.equal(await p.page.locator('.vs-app').count(), 0, 'not in the store yet: nobody has the app, and its address would be an error of Safari');
  await p.page.evaluate(() => { window.VALESTA_BUILD.store = 'https://apps.apple.com/app/id1'; window.__valesta.goStep('identity'); window.__valesta.goVisit(); });
  await p.page.waitForSelector('.vs-app a');
  const links = await p.page.evaluate(() => [...document.querySelectorAll('.vs-app a')].map((a) => a.getAttribute('href')));
  const [, host, key] = /^http:\/\/([^/]+)\/#(.+)$/.exec(url);
  assert.deepEqual(links, [`valesta://link/${key}?h=${host}`, 'https://domestone-ai.github.io/Valesta/install/']);
});

// ---------- the copy of the archive in the files of the app ----------
const saved = (p, end) => { const k = [...p.side.files.keys()].find((x) => x.endsWith(end)); return k ? p.side.files.get(k) : ''; };
const behind = (p, hidden) => p.page.evaluate((x) => { Object.defineProperty(document, 'hidden', { value: x, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, hidden);
// The storage of the page is empty, as when iOS has thrown it away; then the app starts.
const lose = async (t, p) => {
  await p.page.evaluate(() => new Promise((resolve, reject) => {
    localStorage.clear();
    const q = indexedDB.open('valesta');
    q.onerror = reject;
    q.onsuccess = () => { const x = q.result.transaction(['projects', 'profiles'], 'readwrite'); x.objectStore('projects').clear(); x.objectStore('profiles').clear(); x.oncomplete = resolve; };
  }));
  await p.page.close();
  return app(t, { context: p.context });
};

test('iphone: an archive that iOS has thrown away comes back from its copy, without what the person had deleted', { skip }, async (t) => {
  const p = await iphone(t);
  await make(p, 'vcopia0001', 'Via Copia 1');
  await make(p, 'vcopia0002', 'Via Copia 2');
  await note(p.page, 'Tetto da rifare');
  await soon(async () => { const r = await filed(p, 'vcopia0002'); return r && /Tetto da rifare/.test(JSON.stringify(r.state.subject.notes)); }, 'in the archive');
  await p.page.evaluate(() => window.ValestaStore.profiles.put({ id: 'pstudio01', label: 'Studio', updated: '2026-12-01T10:00:00.000Z', profile: { name: 'Studio' } }));
  await behind(p, true);
  await soon(() => /Tetto da rifare/.test(saved(p, 'vcopia0002.json')) && saved(p, 'vcopia0001.json') && saved(p, 'pstudio01.json'), 'the copies are in the files');
  await behind(p, false);
  await p.page.evaluate(() => window.ValestaStore.del('vcopia0001'));
  assert.equal(saved(p, 'vcopia0001.json'), '', 'no copy of what is deleted');

  const q = await lose(t, p);
  assert.match(JSON.stringify((await filed(q, 'vcopia0002')).state.subject.notes), /Tetto da rifare/);
  assert.equal(await filed(q, 'vcopia0001'), null);
  assert.deepEqual(await q.page.evaluate(() => window.ValestaStore.profiles.list().then((all) => all.map((x) => x.label))), ['Studio']);
});

test('iphone: a copy that cannot be read does not stop the start', { skip }, async (t) => {
  const p = await iphone(t);
  await make(p, 'vcopia0003', 'Via Copia 3');
  await behind(p, true);
  await soon(() => saved(p, 'vcopia0003.json'), 'the copy');
  const [name] = [...p.side.files.keys()].filter((k) => k.endsWith('vcopia0003.json'));
  p.side.files.set(name.replace('vcopia0003', 'vcopia0004'), '{"id":"vcopia0004","sta');
  const q = await lose(t, p);
  assert.equal((await filed(q, 'vcopia0003')).state.subject.address, 'Via Copia 3');
  assert.equal(await filed(q, 'vcopia0004'), null);
});

test('iphone: on Android nothing of the archive goes in the files', { skip }, async (t) => {
  const p = await app(t);
  await make(p, 'vcopia0005', 'Via Copia 5');
  await soon(async () => !!(await filed(p, 'vcopia0005')), 'in the archive');
  await behind(p, true);
  await new Promise((r) => setTimeout(r, 500));
  assert.equal(p.side.files.size, 0);
});

test('iphone: what was written a moment before is saved when the app goes behind another one', { skip }, async (t) => {
  const p = await iphone(t);
  await make(p, 'vcopia0006', 'Via Copia 6');
  await soon(async () => !!(await filed(p, 'vcopia0006')), 'in the archive');
  const rec = await p.page.evaluate(async () => {
    const s = window.__valesta;
    s.goStep('features');
    const el = document.querySelector('[data-bind="subject.notes"]');
    el.value = 'Ultima parola';
    el.dispatchEvent(new Event('input', { bubbles: true }));
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    const notes = async () => JSON.stringify((await window.ValestaStore.get('vcopia0006')).state.subject.notes);
    const from = Date.now(); // the usual save comes after 800 ms
    while (Date.now() - from < 600 && !/Ultima/.test(await notes())) await new Promise((r) => setTimeout(r, 50));
    return notes();
  });
  assert.match(rec, /Ultima parola/);
});

// ---------- what passes through the folders of the app ----------
// A file to save or to share, the PDF, and on an iPhone each photo that iOS gives to the page: the archive does not know these copies, and the
// person does not see them. (The photos of the camera of Android: tests/android.test.js.)
for (const [platform, name] of [['ios', 'iphone'], ['android', 'android']]) test(`${name}: a copy left in the folders of the app goes after an hour, at the start or when the app comes back`, { skip }, async (t) => {
  let p = await app(t, { platform });
  const put = (file, minutes) => { p.side.files.set(file, 'x'); p.side.times.set(file, Date.now() - minutes * 60000); };
  const there = () => [...p.side.files.keys()].filter((k) => /^(CACHE|TEMPORARY)\//.test(k)).sort();
  const left = ['CACHE/Rapporto.html', 'CACHE/Rapporto.zip', 'CACHE/Valutazione.json', 'CACHE/report/Rapporto.pdf', 'TEMPORARY/WKFileUploadPanel-a1B2c3D4/IMG_0001.HEIC', 'TEMPORARY/WKWebFileUpload-a1B2c3D4/image.jpg'];
  const stay = ['CACHE/WebView/x.json', 'CACHE/Cache.db', 'TEMPORARY/com.apple.x/image.jpg']; // of the web view and of the system
  const recent = ['CACHE/Valutazione2.json', 'CACHE/report/Rapporto2.pdf', 'TEMPORARY/WKWebFileUpload-e5F6g7H8/image.jpg']; // another app can still be reading it
  const fill = () => { left.concat(stay).forEach((x) => put(x, 61)); recent.forEach((x) => put(x, 55)); };
  const gone = (what) => soon(() => left.every((x) => !p.side.files.has(x)), what);

  fill();
  await behind(p, true);
  assert.equal(there().length, left.length + stay.length + recent.length, 'not while it goes behind another one');
  await behind(p, false);
  await gone('the app comes back');
  assert.deepEqual(there(), stay.concat(recent).sort());

  fill();
  await p.page.close();
  p = await app(t, { context: p.context });
  await gone('the app starts');
  assert.deepEqual(there(), stay.concat(recent).sort());

  // The window that asks where the PDF goes can be open since yesterday: its file is still there.
  fill();
  await p.page.evaluate(() => window.__valesta.phone.open());
  await behind(p, true);
  await behind(p, false);
  await new Promise((r) => setTimeout(r, 400));
  assert.equal(there().length, left.length + stay.length + recent.length, 'not while a window is open');
});

// ---------- the room of the clock and of the home bar ----------
test('iphone: iOS tells the page the room of the clock, and the printed report does not have it', { skip }, async (t) => {
  const p = await app(t, { platform: 'ios', screen: { width: 874, height: 402 } });
  await p.page.evaluate(() => { for (const [side, x] of [['top', 8], ['right', 62], ['bottom', 21], ['left', 62]]) document.documentElement.style.setProperty(`--safe-area-inset-${side}`, `${x}px`); });
  assert.deepEqual(await p.page.evaluate(() => { const s = getComputedStyle(document.querySelector('.top')); return [s.paddingTop, s.paddingLeft]; }), ['8px', '76px']);
  const corner = () => p.page.evaluate(() => { const r = document.querySelector('#report .page').getBoundingClientRect(); return [r.left, r.top]; });
  await p.page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
  for (const full of [false, true]) {
    await p.page.evaluate((on) => document.body.classList.toggle('pv-full', on), full);
    await p.page.emulateMedia({ media: 'print' });
    assert.deepEqual(await corner(), [0, 0], `the first page is in the corner, ${full ? 'the report is open' : 'the panel is closed'}`);
    await p.page.emulateMedia({ media: null });
  }
});

for (const [name, width, height, edges, fresh] of [
  ['iphone 17 pro max', 440, 956, [62, 0, 34, 0]], ['iphone se', 375, 667, [20, 0, 0, 0]], ['iphone 17 on its side', 874, 402, [0, 62, 20, 62]],
  ['iphone 17 pro max on its side', 956, 440, [0, 62, 20, 62]], ['ipad pro', 1032, 1376, [32, 0, 25, 0]], ['ipad on its side', 1376, 1032, [32, 0, 25, 0]],
  ['ipad with a new valuation', 820, 1180, [24, 0, 20, 0], true],   // without data the words are others
]) {
  test(`edges: ${name}, no screen and no window goes under the clock or the home bar`, { skip }, async (t) => {
    const p = await app(t, { platform: 'ios', screen: { width, height } });
    await room(p, edges);
    const see = process.env.VALESTA_SHOTS && ((id) => p.page.screenshot({ path: `${process.env.VALESTA_SHOTS}/${width}-${id}.png` }));
    await p.page.waitForSelector('.hm-hero');
    if (see) await see('00-first');
    const found = (await p.page.evaluate(wrong, edges)).map((x) => `00-first: ${x}`);
    if (fresh) {
      await p.page.evaluate(() => window.__valesta.goNew());
      await p.page.waitForFunction(() => window.__valesta.screen === 'quick' && window.__valesta.part === 1);
    }
    assert.deepEqual(found.concat(await walk(p.page, edges, see)), []);
  });
}

// The largest of the usual sizes of iOS, and the largest that Valesta follows. The last one is a small tablet, or half an iPad.
for (const [name, width, height, edges, size] of [
  ['iphone se', 375, 667, [20, 0, 0, 0], 23], ['iphone se', 375, 667, [20, 0, 0, 0], 34], ['iphone 17 pro max', 440, 956, [62, 0, 34, 0], 34],
  ['ipad pro', 1032, 1376, [32, 0, 25, 0], 23], ['ipad pro on its side', 1376, 1032, [32, 0, 25, 0], 34], ['600 px', 600, 960, [0, 0, 0, 0], 25.5],
]) {
  test(`edges: ${name} with letters at ${Math.round((size / 17) * 100)} %, every screen and every window stays usable`, { skip }, async (t) => {
    const p = await app(t, { platform: 'ios', screen: { width, height }, letters: size });
    await room(p, edges);
    assert.equal(await p.page.evaluate(() => getComputedStyle(document.body).fontSize), `${Math.round((14 * Math.round((size / 17) * 100)) / 10) / 10}px`);
    const see = process.env.VALESTA_SHOTS && ((id) => p.page.screenshot({ path: `${process.env.VALESTA_SHOTS}/${width}-${size}-${id}.png` }));
    await p.page.waitForSelector('.hm-hero');
    if (see) await see('00-first');
    const found = (await p.page.evaluate(wrong, edges)).map((x) => `00-first: ${x}`);
    assert.deepEqual(found.concat(await walk(p.page, edges, see)), []);
  });
}

test('iphone: on its side and on an iPad held upright the first screen has a title of three lines at most, and its button in sight', { skip }, async (t) => {
  const p = await app(t, { platform: 'ios' });
  const found = [];
  const { LANGS } = await p.page.evaluate(() => ({ LANGS: window.I18N.LANGS }));
  for (const [width, height, edges] of [[874, 402, [0, 62, 20, 62]], [844, 390, [0, 47, 21, 47]], [768, 1024, [24, 0, 20, 0]], [820, 1180, [24, 0, 20, 0]]]) {
    await p.page.setViewportSize({ width, height });
    await room(p, edges);
    for (const lang of process.env.VALESTA_LANGS ? LANGS : ['it', 'en', 'de', 'hu', 'ru']) {
      await p.page.evaluate((x) => window.__valesta.setUiLang(x), lang);
      await p.page.waitForFunction((x) => document.documentElement.lang === x && !!document.querySelector('.hm-hero'), lang);
      const [lines, end] = await p.page.evaluate(() => { const h = document.querySelector('.hm-hero h1'); return [Math.round(h.getBoundingClientRect().height / parseFloat(getComputedStyle(h).lineHeight)), Math.round(document.querySelector('.hm-hero .btn-primary').getBoundingClientRect().bottom)]; });
      if (lines > 3 || end > height) found.push(`${lang} ${width}: ${lines} lines, the button ends at ${end} of ${height}`);
    }
  }
  assert.deepEqual(found, []);
});

test('iphone: on an iPad with the largest letters the picture of the first screen is under the words, in the middle, and its two pages stay together', { skip }, async (t) => {
  for (const [width, height] of [[768, 1024], [820, 1180], [1032, 1376]]) {
    const p = await app(t, { platform: 'ios', screen: { width, height }, letters: 34 });
    await room(p, [24, 0, 20, 0]);
    await p.page.waitForFunction(() => document.documentElement.dataset.letters === 'largest');
    const [left, right, together] = await p.page.evaluate(() => { const [cover, page] = [...document.querySelectorAll('.hm-pg')].map((x) => x.firstElementChild.getBoundingClientRect()); return [page.left, innerWidth - cover.right, page.right - cover.left]; });
    assert.ok(together > 40, `${width}: the pages are ${Math.round(-together)} apart`);
    assert.ok(Math.abs(left - right) < 30, `${width}: ${Math.round(left)} on the left, ${Math.round(right)} on the right`);
    await p.page.context().close();
  }
});

test('iphone: on a small screen the consent for the AI keeps its buttons in sight, and all its words can be read', { skip }, async (t) => {
  for (const [width, height] of [[375, 667], [320, 568]]) {
    const p = await app(t, { platform: 'ios', screen: { width, height } });
    await room(p, [20, 0, 0, 0]);
    await p.page.evaluate(() => {
      localStorage.setItem('valesta-ai', JSON.stringify({ v: 2, provider: 'other', urls: { other: 'https://ai.example.org/v1' }, models: { 'ai.example.org': 'a-model' }, remember: true }));
      localStorage.setItem('valesta-ai-keys', JSON.stringify({ 'ai.example.org': 'k' }));
    });
    await p.page.reload();
    await p.page.waitForFunction(() => !!window.ValestaAI && !!window.__valesta);
    await p.page.evaluate(() => window.ValestaAI.ask('Controlla la descrizione della casa'));
    await p.page.waitForSelector('#ai-ask [data-ai="agree"]', { state: 'attached' });
    await p.page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'));
    const seen = () => p.page.evaluate(() => ['agree', 'agree-no'].map((k) => { const b = document.querySelector(`#ai-ask [data-ai="${k}"]`); const r = b.getBoundingClientRect(); return b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)) && b.contains(document.elementFromPoint(r.x + r.width / 2, r.bottom - 2)); }));
    assert.deepEqual(await seen(), [true, true], `${width}: at once`);
    const end = await p.page.evaluate(() => { const box = document.querySelector('#ai-ask'); box.scrollTop = box.scrollHeight; return Math.round(box.querySelector('.row-actions').getBoundingClientRect().top - box.querySelector('p:last-of-type').getBoundingClientRect().bottom); });
    assert.ok(end >= 0, `${width}: the last words are above the buttons (${end})`);
    assert.deepEqual(await seen(), [true, true], `${width}: at the end of the words`);
  }
});

// The languages with long words, on a small phone. Every screen, also in the other languages: sizes.e2e.test.js.
test('edges: the texts of the other languages stay in their buttons on a small phone', { skip }, async (t) => {
  const p = await app(t, { platform: 'ios', screen: { width: 375, height: 667 } });
  const edges = [20, 0, 0, 0];
  await room(p, edges);
  const found = [];
  for (const lang of ['de', 'nl', 'ru', 'hu']) {
    await p.page.evaluate((x) => { window.__valesta.setUiLang(x); window.__valesta.goQuick(1); }, lang);
    await p.page.waitForFunction((x) => document.documentElement.lang === x && !!document.querySelector('.q-types'), lang);
    await p.page.waitForTimeout(300); // the fonts and the movements
    for (const x of await p.page.evaluate(wrong, edges)) found.push(`${lang} ${x}`);
  }
  assert.deepEqual(found, []);
});
