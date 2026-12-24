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
// The site visit on a phone: room by room, photos and measures together, in the Android app and on the page of the computer.
// Run: node --test e2e/   (after a build: python -I build.py)
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { computer, phone, app, make, ready, phase, soon, until, png } = require('./link-kit.js');

const EMPTY = (x) => { x.subject.rooms = []; x.subject.bedrooms = null; x.subject.bathrooms = null; x.subject.notes = ''; x.subject.elevator = null; x.subject.condition = ''; };
// A button that opens the camera or the gallery, and the files that come back.
async function pick(page, selector, files) {
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.click(selector)]);
  const how = await chooser.element().evaluate((el) => ({ capture: el.getAttribute('capture'), multiple: el.multiple }));
  await chooser.setFiles(files);
  return how;
}
const visit = async (p) => { await p.page.evaluate(() => window.__valesta.goVisit()); await p.page.waitForSelector('.vs-rooms'); };
const type = (p, selector, v) => p.page.fill(selector, v);
const rooms = (p) => p.state((s) => s.subject.rooms.map((r) => [Rooms.name(r.name, 'it'), r.m2, r.l, r.w].map((v) => (v === undefined ? null : v))));

test('visit: a room keeps its photos and its measures together, and the steps have the same data', async (t) => {
  const p = await app(t);
  await make(p, 'vvisita0001', 'Via Prova 7', EMPTY);
  await visit(p);
  assert.match(await p.page.innerText('.v-head'), /Sopralluogo[\s\S]*Via Prova 7/i);
  await p.page.click('.vs-add [data-key="kitchen"]');
  await p.page.click('.vs-add [data-key="bedroom"]');
  await p.page.click('.vs-add [data-key="bedroom"]');
  assert.deepEqual(await rooms(p), [['Cucina', null, null, null], ['Camera', null, null, null], ['Camera 2', null, null, null]]);

  // Two sides give the area, while they are typed.
  const kitchen = await p.state((s) => s.subject.rooms[0].id);
  const row = `.vs-item[data-id="${kitchen}"]`;
  await p.page.click(`${row} [data-action="vs-open"]`);
  assert.equal(await p.page.locator('.vs-item.open').count(), 1, 'one room open at a time');
  await type(p, `${row} [data-side="l"]`, '3,2');
  await type(p, `${row} [data-side="w"]`, '3,6');
  assert.equal(await p.page.inputValue(`${row} [data-side="m2"]`), '11,52');
  assert.deepEqual((await rooms(p))[0], ['Cucina', 11.52, 3.2, 3.6]);
  await p.page.waitForFunction((x) => /3,2 × 3,6/.test(document.querySelector(`${x} .vs-n`).innerText), row);
  await type(p, `${row} [data-side="m2"]`, '12');
  assert.deepEqual((await rooms(p))[0], ['Cucina', 12, null, null], 'an area written by hand is not of the two sides');
  assert.equal(await p.page.inputValue(`${row} [data-side="l"]`), '');

  // The camera of a room: one photo, that belongs to it.
  assert.deepEqual(await pick(p.page, `${row} [data-action="vs-shoot"]`, png('IMG_0001.png', 1)), { capture: 'environment', multiple: false });
  await until(p, (s) => s.photos.length === 1, null, 'the photo');
  assert.deepEqual(await p.state((s) => [s.photos[0].room === s.subject.rooms[0].id, s.photos[0].caption]), [true, ''], 'the name of a camera file is not a caption');
  await p.page.waitForFunction((x) => { const i = document.querySelector(`${x} .vs-photos img`); return i && i.complete && i.naturalWidth > 0; }, row);
  assert.match(await p.page.innerText(`${row} .vs-n`), /1 foto/);
  assert.match(await p.page.innerText('.v-head'), /1 foto[\s\S]*1 (di|su) 3/);

  await p.page.evaluate(() => window.__valesta.goStep('areas'));
  assert.equal(await p.page.inputValue('[data-bind="subject.rooms.0.name"]'), 'Cucina');
  assert.equal(await p.page.inputValue('[data-bind="subject.rooms.0.m2"]'), '12');
  // A room added there is one like the others: with an id (the link joins the rooms one by one) and the next name.
  await p.page.click('[data-action="room-add"][data-key="bedroom"]');
  assert.deepEqual((await rooms(p))[3], ['Camera 3', null, null, null]);
  assert.match(await p.state((s) => s.subject.rooms[3].id || ''), /^r[a-z0-9]{6,}$/);
});

test('visit: on a small phone the measures and the messages are whole, and a new room comes where it can be seen', async (t) => {
  const p = await app(t);
  await p.page.setViewportSize({ width: 360, height: 640 });
  await make(p, 'vvisita0004', 'Via Prova 10', (x) => { EMPTY(x); x.subject.rooms = [{ id: 'r1', name: 'Soggiorno', m2: 114.55, l: 12.05, w: 9.51 }]; });
  await visit(p);
  await p.page.click('.vs-item[data-id="r1"] [data-action="vs-open"]');
  const cut = () => p.page.$$eval('.vs-item.open [data-side]', (els) => els.filter((e) => !e.value || e.scrollWidth > e.clientWidth + 1).map((e) => e.dataset.side));
  assert.deepEqual(await cut(), [], 'every measure can be read');
  await p.page.click('.vs-add [data-key="garage"]');
  await p.page.waitForFunction(() => document.querySelectorAll('.vs-item').length > 1 && /Garage/.test(document.querySelector('.vs-item.open .vs-t').innerText));
  const seen = await p.page.evaluate(() => { const [a, m, n] = ['.vs-item.open', '#main', '#bottomnav'].map((s) => document.querySelector(s).getBoundingClientRect()); return a.top >= m.top && a.top + 150 <= n.top; });
  assert.ok(seen, 'the name and the measures of the new room are on the screen');
  await p.page.click('.vs-item.open [data-action="vs-del"]');
  const wide = await p.page.evaluate(() => { const a = document.querySelector('#toast').getBoundingClientRect(); return [a.left >= 8, a.right <= innerWidth - 8, a.height < 60]; });
  assert.deepEqual(wide, [true, true, true], 'the message is on the screen, on one line');
});

test('visit: the photos of the gallery get their place one after the other, large on the screen', async (t) => {
  const p = await app(t);
  await make(p, 'vvisita0002', 'Via Prova 8', (x) => { EMPTY(x); x.subject.rooms = [{ id: 'r1', name: 'Cucina', m2: 10 }, { id: 'r2', name: 'Bagno', m2: 4 }]; });
  await visit(p);
  assert.equal(await p.page.locator('.vs-loose').count(), 0);
  assert.deepEqual(await pick(p.page, '.vs-top [data-action="vs-pick"]', [png('IMG_1.png', 1), png('Terrazza sul mare.png', 2), png('IMG_3.png', 3)]), { capture: null, multiple: true });
  await until(p, (s) => s.photos.length === 3, null, 'three photos');
  await p.page.waitForSelector('.vs-loose');
  assert.equal(await p.page.locator('.vs-loose .vs-ph').count(), 3);
  assert.match(await p.page.innerText('#toast'), /3 foto aggiunte/);

  await p.page.click('.vs-loose .vs-ph >> nth=0');
  await p.page.waitForSelector('#dlg[open] .vw-img');
  assert.match(await p.page.innerText('#dlg-title'), /1 di 3/);
  await p.page.click('.vw-where [data-key="r1"]'); // its place: then the next one without a place
  await p.page.waitForFunction(() => document.querySelector('#vw-caption').value === 'Terrazza sul mare');
  await p.page.click('.vw-where [data-key="outside"]');
  await p.page.waitForFunction(() => document.querySelector('#vw-caption').value === '');
  await p.page.fill('#vw-caption', 'Piastrelle nuove');
  await p.page.check('#vw-cover');
  await p.page.click('.vw-where [data-key="r2"]');
  await p.page.waitForFunction(() => !document.querySelector('#dlg').open);
  assert.match(await p.page.innerText('#toast'), /Tutte le foto/);
  assert.deepEqual(await p.state((s) => s.photos.map((x) => [x.room, I18N.loc(x.caption, 'it'), x.cover])), [['r1', '', false], ['outside', 'Terrazza sul mare', false], ['r2', 'Piastrelle nuove', true]]);
  assert.equal(await p.page.locator('.vs-loose').count(), 0);

  // From a room: its photo, another place, deleted and back again.
  await p.page.click('.vs-item[data-id="r1"] [data-action="vs-open"]');
  await p.page.click('.vs-item[data-id="r1"] .vs-ph');
  await p.page.waitForSelector('#dlg[open] .vw-img');
  assert.equal(await p.page.getAttribute('.vw-where [data-key="r1"]', 'aria-checked'), 'true');
  assert.equal(await p.page.getAttribute('#vw-caption', 'placeholder'), 'Cucina', 'the report writes the name of the room');
  await p.page.click('#dlg [data-action="vw-del"]');
  await until(p, (s) => s.photos.length === 2, null, 'one photo less');
  assert.equal(await p.page.evaluate(() => document.querySelector('#dlg').open), false, 'no other photo in the room');
  await p.page.click('#toast button');
  await until(p, (s) => s.photos.length === 3, null, 'the photo is back');
  assert.deepEqual(await p.state((s) => s.photos.map((x) => x.room)), ['r1', 'outside', 'r2']);
});

test('visit: in the window of a photo a finger goes to the next one, and a deleted photo comes back without closing it', async (t) => {
  const p = await app(t);
  await make(p, 'vvisita0005', 'Via Prova 11', (x) => { EMPTY(x); x.subject.rooms = [{ id: 'r1', name: 'Cucina', m2: 10 }]; });
  await visit(p);
  await pick(p.page, '.vs-top [data-action="vs-pick"]', [png('Uno.png', 1), png('Due.png', 2), png('Tre.png', 3)]);
  await until(p, (s) => s.photos.length === 3, null, 'three photos');
  await p.page.click('.vs-loose .vs-ph >> nth=0');
  await p.page.waitForSelector('#dlg[open] .vw-img');
  const title = () => p.page.innerText('#dlg-title');
  const caption = () => p.page.inputValue('#vw-caption');
  const cdp = await p.page.context().newCDPSession(p.page);
  const swipe = async (from, to) => {
    const b = await p.page.locator('.vw-img').boundingBox();
    const at = (x) => [{ x: b.x + b.width * x, y: b.y + b.height / 2 }];
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(from) });
    for (let i = 1; i <= 6; i += 1) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(from + ((to - from) * i) / 6) });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  await swipe(0.8, 0.3);
  await soon(async () => /2 di 3/.test(await title()), 'the second photo');
  assert.equal(await caption(), 'Due');
  await swipe(0.3, 0.8);
  await soon(async () => /1 di 3/.test(await title()), 'the first photo again');
  await p.page.click('#dlg [data-action="vw-next"]');
  await p.page.click('#dlg [data-action="vw-del"]');
  assert.match(await title(), /2 di 2/);
  assert.equal(await caption(), 'Tre');
  await p.page.click('#toast button'); // the message is above the window
  assert.match(await title(), /2 di 3/);
  assert.equal(await caption(), 'Due');
  assert.deepEqual(await p.state((s) => s.photos.map((x) => I18N.loc(x.caption, 'it'))), ['Uno', 'Due', 'Tre']);
  // A place that is not there yet: a new room, with this photo.
  await p.page.click('.vw-where [data-action="vw-kinds"]');
  await p.page.click('.vw-where [data-action="vw-make"][data-key="bathroom"]');
  assert.deepEqual(await p.state((s) => [s.subject.rooms.length, s.photos.find((x) => I18N.loc(x.caption, 'it') === 'Due').room === s.subject.rooms[1].id]), [2, true]);
  await p.page.click('#dlg .dlg-foot [data-action="dlg-close"]');
  await p.page.waitForFunction(() => document.querySelector('#toast').parentNode === document.body); // after the window the message goes back to the page
});

test('visit: features, equipment and notes; the numbers of rooms follow the list until a person writes them', async (t) => {
  const p = await app(t);
  await make(p, 'vvisita0003', 'Via Prova 9', EMPTY);
  await visit(p);
  const counts = () => p.state((s) => [s.subject.bedrooms, s.subject.bathrooms]);
  await p.page.click('.vs-add [data-key="bedroom"]');
  await p.page.click('.vs-add [data-key="bathroom"]');
  await p.page.click('.vs-add [data-key="bedroom"]');
  assert.deepEqual(await counts(), [2, 1]);
  assert.equal(await p.page.inputValue('[data-bind="subject.bedrooms"]'), '2');
  await type(p, '[data-bind="subject.bedrooms"]', '3');
  await p.page.click('.vs-add [data-key="bedroom"]');
  assert.deepEqual(await counts(), [3, 1], 'the number of the person stays');
  await p.page.click('.vs-item.open [data-action="vs-del"]');
  assert.deepEqual([await counts(), (await rooms(p)).length], [[3, 1], 3]);
  await p.page.click('#toast button');
  await until(p, (s) => s.subject.rooms.length === 4, null, 'the room is back');

  // One tap for yes, two for no.
  await p.page.click('.pills [data-bind="subject.elevator"]');
  while (await p.state((s) => s.subject.parking) !== false) await p.page.click('.pills [data-bind="subject.parking"]');
  await p.page.selectOption('[data-bind="subject.condition"]', 'muy_bueno');
  await type(p, '[data-bind="subject.notes"]', 'Infissi nuovi');
  await p.page.click('[data-action="vs-today"]');
  const today = await p.page.evaluate(() => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-'); });
  assert.deepEqual(await p.state((s) => [s.subject.elevator, s.subject.parking, s.subject.condition, s.subject.notes, s.meta.visitDate]), [true, false, 'muy_bueno', 'Infissi nuovi', today]);
  assert.equal(await p.page.locator('[data-action="vs-today"]').count(), 0);
});

test('visit: the position of the property is the one of the phone, with one touch; the one before comes back, and a refusal says what to do', async (t) => {
  const p = await app(t);
  await make(p, 'vvisita0010', 'Via Prova 15', (x) => { x.subject.lat = null; x.subject.lon = null; });
  await visit(p);
  const says = (re) => p.page.waitForFunction((x) => new RegExp(x).test((document.querySelector('#toast.show') || {}).innerText || ''), re.source);
  assert.match(await p.page.innerText('.vs-pos'), /Posizione sulla mappa\s+non ancora posizionato/);
  await p.context.clearPermissions();
  await p.page.evaluate(() => { navigator.geolocation.getCurrentPosition = (ok, no) => setTimeout(() => no({ code: 1 }), 300); });
  await p.page.click('[data-action="vs-here"]');
  await says(/Cerco la posizione/);
  await says(/permesso/);
  await p.page.click('#toast button');
  assert.equal((await p.calls('settings')).length, 1, 'the way to give the permission');
  await p.page.evaluate(() => { navigator.geolocation.getCurrentPosition = (ok, no) => no({ code: 3 }); });
  await p.page.click('[data-action="vs-here"]');
  await says(/Posizione non trovata/);
  assert.equal(await p.page.locator('#toast button').count(), 0);
  assert.deepEqual(await p.state((s) => [s.subject.lat, s.subject.lon]), [null, null]);

  // The real one of the browser, twice: the second time in another place.
  await p.page.evaluate(() => { delete navigator.geolocation.getCurrentPosition; });
  await p.context.grantPermissions(['geolocation'], { origin: 'https://localhost' });
  await p.context.setGeolocation({ latitude: 44.647123, longitude: 10.925211, accuracy: 8 });
  await p.page.click('[data-action="vs-here"]');
  await until(p, (s) => s.subject.lat === 44.647123 && s.subject.lon === 10.925211, null, 'the position of the phone');
  await says(/circa 8 m/);
  await soon(async () => !/non ancora/.test(await p.page.innerText('.vs-pos')), 'the line has the position');
  await p.context.setGeolocation({ latitude: 44.7, longitude: 10.9, accuracy: 30 });
  await p.page.click('[data-action="vs-here"]');
  await until(p, (s) => s.subject.lat === 44.7, null, 'the second position');
  await p.page.click('#toast button');
  await until(p, (s) => s.subject.lat === 44.647123 && s.subject.lon === 10.925211, null, 'the first position again');
});

test('visit: a camera that was refused is told when a photo does not come, with the way to its settings; who goes back reads nothing', async (t) => {
  const p = await app(t);
  await make(p, 'vvisita0016', 'Via Prova 18', EMPTY);
  await visit(p);
  const nothing = () => p.page.dispatchEvent('#file-shot', 'cancel'); // Android gives the page no photo, for the one reason and for the other
  await nothing();
  await p.page.waitForFunction(() => window.__calls.some((c) => c[0] === 'camera'));
  await p.page.waitForTimeout(150);
  assert.doesNotMatch(await p.page.innerText('#toast'), /fotocamera/);
  await p.page.evaluate(() => { window.__noCamera = true; });
  await nothing();
  await p.page.waitForFunction(() => /permesso di usare la fotocamera[\s\S]*Dalla galleria/.test((document.querySelector('#toast.show') || {}).innerText || ''));
  const [words, button] = await p.page.evaluate(() => ['#toast > span', '#toast button'].map((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { width: r.width, top: r.top, bottom: r.bottom }; }));
  assert.ok(words.width > 260 && button.top >= words.bottom, 'the words have the width of the notice, the button is under them');
  await p.page.click('#toast button');
  assert.equal((await p.calls('settings')).length, 1);
});

test('visit: the position of the device is not offered where the system never gives it', async (t) => {
  const c = await computer(t);
  await c.page.evaluate(() => window.__valesta.goStep('features'));
  await c.page.waitForSelector('[data-mv="center"]');
  assert.equal(await c.page.locator('[data-mv="locate"]').count(), 0, 'the Windows app');
  // The page of the computer on a phone: its address is of the local network, without encryption of the browser.
  const context = await c.page.context().browser().newContext({ locale: 'it-IT', viewport: { width: 384, height: 752 }, isMobile: true, hasTouch: true });
  t.after(() => context.close());
  await context.addInitScript(() => Object.defineProperty(window, 'isSecureContext', { value: false }));
  const p = await phone(t, await c.url(), { context });
  await visit(p);
  assert.equal(await p.page.locator('.vs-pos').count(), 0);
  await p.page.evaluate(() => window.__valesta.goStep('features'));
  await p.page.waitForSelector('[data-mv="center"]');
  assert.equal(await p.page.locator('[data-mv="locate"]').count(), 0);
});

test('visit: on the page of the computer it is the first screen; the bar brings back to it, and the computer sees the room at once', async (t) => {
  const c = await computer(t);
  await c.state((s) => { s.subject.rooms = [{ id: 'r1', name: 'Cucina', m2: 10 }]; s.photos = []; });
  const p = await phone(t, await c.url(), { as: { userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36' } });
  await p.page.waitForSelector('.vs-rooms');
  assert.equal(await p.page.evaluate(() => window.__valesta.screen), 'visit');
  assert.ok(await p.page.locator('#bottomnav [data-action="visit"].on').count(), 'the bar shows where we are');
  assert.equal(await p.page.locator('.vs-app').count(), 0, 'a tablet with Windows has no app of a phone');
  await p.page.click('#bottomnav [data-phase="property"]');
  assert.equal(await p.page.evaluate(() => window.__valesta.screen), 'step');
  await p.page.goBack();
  await p.page.waitForSelector('.vs-rooms');

  await pick(p.page, '.vs-item[data-id="r1"] [data-action="vs-shoot"]', png('IMG_9.png', 9));
  await until(c, (s) => s.photos.length === 1 && s.photos[0].room === 'r1', null, 'the photo of the kitchen');
  await p.page.click('.vs-add [data-key="bathroom"]');
  await until(c, (s) => s.subject.rooms.length === 2, null, 'the new room');
  // What the computer writes comes into the visit.
  await c.page.click('#dlg [data-action="dlg-close"]');
  await c.page.evaluate(() => window.__valesta.goStep('areas'));
  await c.page.fill('[data-bind="subject.rooms.0.m2"]', '14');
  await p.page.waitForFunction(() => /14 m²/.test(document.querySelector('.vs-item[data-id="r1"] .vs-n').innerText));
  await p.page.reload();
  await ready(p.page);
  await phase(p.page, 'on');
  await p.page.waitForSelector('.vs-rooms');
});

test('visit: with the computer linked, a new room comes under the bar that says it, not behind', async (t) => {
  const c = await computer(t);
  await c.state((s) => { s.subject.rooms = [{ id: 'r1', name: 'Cucina', m2: 10 }, { id: 'r2', name: 'Bagno', m2: 5 }]; s.photos = []; });
  const p = await phone(t, await c.url());
  for (const [width, height] of [[360, 640], [440, 894]]) {
    await p.page.setViewportSize({ width, height });
    for (const key of ['living', 'bedroom', 'cellar']) {
      await p.page.click(`.vs-add [data-key="${key}"]`);
      const [room, bar] = await p.page.evaluate(() => [document.querySelector('.vs-item.open').getBoundingClientRect().top, document.querySelector('#link-bar').getBoundingClientRect().bottom]);
      assert.ok(room >= bar, `${key} on ${width} × ${height}: the room begins at ${room}, the bar ends at ${bar}`);
    }
  }
});

test('visit: the short path on the computer says what the phone has given, and opens it', async (t) => {
  const c = await computer(t);
  await c.page.evaluate(() => window.__valesta.goNew());
  await c.page.waitForSelector('.q-bar');
  assert.equal(await c.page.locator('.q-visit').count(), 0, 'nothing yet');
  const p = await phone(t, await c.url());
  await c.page.click('#dlg [data-action="dlg-close"]');
  await p.page.click('.vs-add [data-key="kitchen"]');
  await type(p, '.vs-item.open [data-side="m2"]', '12');
  await p.page.click('.vs-add [data-key="bedroom"]');
  await soon(async () => /ambienti misurati: 1 su 2/.test(await c.page.innerText('.q-in')), 'the rooms of the phone');
  await pick(p.page, '.vs-item.open [data-action="vs-shoot"]', png('IMG_5.png', 5));
  await soon(async () => /1 foto · ambienti misurati: 1 su 2/.test(await c.page.innerText('.q-visit')), 'the photo of the phone');
  await c.page.click('.q-visit');
  await c.page.waitForSelector('.vs-rooms');
});

test('visit: on an Android phone the page of the computer offers the app, with the code of the computer', async (t) => {
  const c = await computer(t);
  const url = await c.url();
  const context = await c.page.context().browser().newContext({ locale: 'it-IT', viewport: { width: 384, height: 752 }, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (Linux; Android 16; SM-S928B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36' });
  t.after(() => context.close());
  const p = await phone(t, url, { context });
  await p.page.waitForSelector('.vs-app a');
  const href = await p.page.getAttribute('.vs-app a', 'href');
  const key = url.split('#')[1];
  assert.ok(href.startsWith(`intent://link/${key}?h=127.0.0.1:${c.port}#Intent;scheme=valesta;package=com.domestone.valesta;`), href);
  assert.match(decodeURIComponent(href), /S\.browser_fallback_url=https:\/\/domestone-ai\.github\.io\/Valesta\/install\/;end$/);
  // Who has the app and scans the code with the camera of the phone sees the way at once: it is over the title too, not only at the end of the visit.
  assert.equal(await p.page.getAttribute('.v-head a', 'href'), href);
  assert.equal(await p.page.innerText('.v-head a'), 'Apri nell’app Valesta');
  for (const lang of ['it', 'hu', 'da', 'zh']) for (const width of [320, 384]) { // the longest way, the longest name of the visit, the shortest
    await p.page.setViewportSize({ width, height: 640 });
    await p.page.evaluate((l) => { window.__valesta.setUiLang(l); window.__valesta.goVisit(); }, lang);
    const [kick, way, title, main] = await p.page.evaluate(() => ['.v-head .kick', '.v-head a', '.v-head h1', '#main'].map((x) => { const r = document.querySelector(x).getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom }; }));
    const where = `${lang} on ${width}: ${JSON.stringify({ kick, way, title })}`;
    assert.ok(way.bottom <= title.top + 6 && way.bottom < 320 && way.left >= main.left && way.right <= main.right, where);
    assert.ok(way.left >= kick.right || way.top >= kick.bottom - 1, where);
    assert.ok(await p.page.evaluate(() => { const k = document.querySelector('.v-head .kick'); return k.scrollWidth <= k.clientWidth; }), where);
  }
});

test('visit: on a computer the photos come from its files or from the phone', async (t) => {
  const c = await computer(t);
  await c.page.evaluate(() => window.__valesta.goVisit());
  await c.page.waitForSelector('.vs-rooms');
  assert.equal(await c.page.locator('[data-action="vs-shoot"]').count(), 0, 'no camera to open');
  assert.equal(await c.page.locator('.vs-top [data-action="phone"]').count(), 1);
  const n = await c.state((s) => s.photos.length);
  await pick(c.page, '.vs-top [data-action="vs-pick"]', png('facciata.png', 5));
  await soon(async () => (await c.state((s) => s.photos.length)) === n + 1, 'the photo of the file');
  assert.equal(await c.state((s) => I18N.loc(s.photos[s.photos.length - 1].caption, 'it')), 'facciata');
});
