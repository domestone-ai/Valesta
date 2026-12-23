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
// Valesta in the Safari of a simulated iPhone or iPad, on a Mac (native/ios/try.sh), for a person without the app: the web version, and
// the page of the computer that the code of the link opens. The pictures show what is around the page: the bars of Safari, its windows.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { safari, pause } = require('./ios-kit.js');
const { wrong, walk } = require('./edges.js');
const { computer, make, note, phase, png, until } = require('./link-kit.js');

const skip = process.env.VALESTA_IOS ? false : 'only in a simulator, on a Mac (native/ios/try.sh)';
const WEB = path.join(__dirname, '..', 'dist', 'Web');
// The room that Safari leaves on the four sides, as in CSS: top, right, bottom, left.
const room = () => {
  const d = document.body.appendChild(document.createElement('div'));
  d.style.cssText = 'position: fixed; padding: env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
  const s = getComputedStyle(d);
  const all = [s.paddingTop, s.paddingRight, s.paddingBottom, s.paddingLeft].map(parseFloat);
  d.remove();
  return all;
};
const about = () => ({ screen: [innerWidth, innerHeight, screen.width, screen.height, document.documentElement.clientHeight, Math.round(visualViewport.height)], safe: isSecureContext, crypto: !!(window.crypto && crypto.subtle), agent: navigator.userAgent });

test('web: in Safari all is inside the edges, at the first start and on every screen', { skip }, async (t) => {
  const p = await safari(t, WEB);
  const edges = await p.page.evaluate(room);
  t.diagnostic(JSON.stringify(Object.assign({ edges }, await p.page.evaluate(about))));
  await p.page.waitForSelector('.hm-hero');
  await pause(1500); // the bars of Safari have taken their place
  await p.page.screenshot('web-00-first');
  const found = (await p.page.evaluate(wrong, edges)).map((x) => `00-first: ${x}`);
  assert.deepEqual(found.concat(await walk(p.page, edges, (id) => p.page.screenshot(`web-${id}`))), []);
});

test('web: the page of the computer, opened in Safari with its code, gives notes and photos to the computer', { skip }, async (t) => {
  const c = await computer(t);
  await make(c, 'vsafari002', 'Via Safari 8');
  const p = await safari(t, await c.url());
  await phase(p.page, 'on');
  const has = await p.page.evaluate(about);
  t.diagnostic(JSON.stringify(has));
  assert.equal(has.crypto, false, 'the page encrypts by itself');
  await pause(1500);
  await p.page.screenshot('web-40-visit');
  await note(p.page, 'Infissi nuovi');
  await until(c, (s) => /Infissi nuovi/.test(JSON.stringify(s.subject.notes)), null, 'the note, on the computer');
  await p.page.setInputFiles('#file-photos', png('IMG_5.png', 5));
  await until(c, (s) => s.photos.length === 1 && !!s.photos[0].dataUrl, null, 'the photo, on the computer');
  await note(c.page, 'Scritto in ufficio');
  await until(p, (s) => /in ufficio/.test(JSON.stringify(s.subject.notes)), null, 'the note, on the phone');
  await p.page.screenshot('web-41-note');
});

test('web: Safari prints the report', { skip }, async (t) => {
  const p = await safari(t, WEB);
  await p.page.evaluate(() => window.__valesta.goStep('deliver'));
  await pause(500);
  await p.page.screenshot('web-42-deliver');
  await p.page.click('#main [data-action="print"]');
  await p.page.waitForSelector('#dlg [data-action="dlg-pick"]'); // what to touch in the window of iOS
  await pause(500);
  await p.page.screenshot('web-43-how');
  await p.page.evaluate(() => { setTimeout(() => document.querySelector('#dlg [data-action="dlg-pick"]').click(), 0); });
  await pause(6000);
  await p.page.screenshot('web-44-print'); // to look at: iOS shows its window over Safari, and the page waits
});
