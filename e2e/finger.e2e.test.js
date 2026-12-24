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
// A finger or a mouse: some phones answer "mouse" to the styles and to the programs that ask the browser. Valesta goes by the device,
// not by that answer (src/js/pointer.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const { COMPUTER, address, first, is, ready, visitor } = require('./page-kit.js');

const PHONE = { viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, userAgent: 'Mozilla/5.0 (Linux; Android 16; SM-S928B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36' };
const WINDOWS = { userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36' };
// A device with a touch screen whose browser goes on saying "mouse", as the one of the test does without its touch.
const touch = async (t, o) => {
  const page = await visitor(t, o);
  await page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'maxTouchPoints', { get: () => 5 }));
  await page.goto(address());
  await ready(page);
  return page;
};
const answer = (page) => page.evaluate(() => ['(pointer: coarse)', '(hover: none)'].map((q) => matchMedia(q).matches));
const visit = async (page) => {
  await page.click('.hm-hero [data-action="new"]');
  await is(page, 'quick 1');
  await page.evaluate(() => window.__valesta.goVisit());
  await page.waitForSelector('.vs-top');
  if (!await page.$('.vs-rooms .vs-item')) await page.click('.vs-add [data-key="kitchen"]');
  await page.waitForSelector('.vs-rooms .vs-cam');
};

test('a phone that calls its screen a mouse: the button of a photo opens the camera', async (t) => {
  const page = await touch(t, PHONE);
  assert.deepEqual(await answer(page), [false, false], 'the wrong answer');
  await visit(page);
  assert.equal(await page.getAttribute('.vs-rooms .vs-cam', 'data-action'), 'vs-shoot');
  assert.equal(await page.locator('.vs-top [data-action="vs-shoot"]').count(), 1);
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.click('.vs-rooms .vs-cam')]);
  assert.equal(await chooser.element().getAttribute('capture'), 'environment', 'the camera, not the list of the files');
});

// Two buttons, a box to tick, the letters of a field, the words of a tool.
const size = (page) => page.evaluate(() => {
  const box = document.body.appendChild(Object.assign(document.createElement('div'), { innerHTML: '<button class="btn">x</button><button class="btn btn-sm">x</button><label class="chk"><input type="checkbox"></label><label class="fld"><input></label><span class="tb-tip" data-tip="x">x</span>' }));
  const see = (sel, what, part) => getComputedStyle(box.querySelector(sel), part)[what];
  const out = [see('.btn', 'minHeight'), see('.btn-sm', 'minHeight'), see('.chk input', 'width'), see('.fld input', 'fontSize'), see('.tb-tip', 'content', '::after')];
  box.remove();
  return out;
});

test('a phone that calls its screen a mouse: its buttons and its letters are those for a finger', async (t) => {
  const good = await first(t, { ...PHONE, hasTouch: true, isMobile: true });
  assert.deepEqual(await answer(good), [true, true]);
  const right = await size(good);
  assert.deepEqual(await size(await touch(t, PHONE)), right, 'as on a phone that answers well');
  const computer = await size(await first(t, COMPUTER));
  assert.ok(computer.every((x, i) => i === 4 || x !== right[i]), `not as on a computer: ${computer} and ${right}`);
});

test('a tablet has the buttons of a phone and the letters of a computer: only an iPhone enlarges the page on small letters', async (t) => {
  const on = async (width, height) => size(await first(t, { ...PHONE, viewport: { width, height }, hasTouch: true, isMobile: true }));
  const [phone, aside, tablet, computer] = [await on(390, 844), await on(844, 390), await on(820, 1180), await size(await first(t, COMPUTER))];
  assert.equal(phone[3], '16px');
  assert.deepEqual(aside, phone, 'a phone on its side');
  assert.deepEqual(tablet, [...phone.slice(0, 3), computer[3], phone[4]]);
});

test('a phone that calls its screen a mouse: a new valuation does not open the keyboard by itself', async (t) => {
  const page = await touch(t, PHONE);
  await page.click('.hm-hero [data-action="new"]');
  await is(page, 'quick 1');
  assert.notEqual(await page.evaluate(() => document.activeElement && document.activeElement.tagName), 'INPUT');
});

test('a computer with a touch screen stays a computer; an app of a phone never does', async (t) => {
  const page = await touch(t, WINDOWS);
  assert.equal(await page.evaluate(() => window.Pointer.finger()), false);
  const app = await visitor(t, COMPUTER);
  await app.addInitScript(() => { window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android', Plugins: {}, registerPlugin: () => new Proxy({}, { get: () => () => Promise.resolve({}) }) }; });
  await app.goto(address());
  await ready(app);
  assert.equal(await app.evaluate(() => window.Pointer.finger()), true);
});
