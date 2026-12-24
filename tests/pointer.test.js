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
// A finger or a mouse (src/js/pointer.js): what each device gets, with the answers that its browser gives. How the app then looks and
// what its buttons do is in e2e/finger.e2e.test.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const RULES = ['(pointer: coarse)', '(hover: hover)', '(max-width: 760px) and (hover: none)', '(max-width: 760px)'];
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; SM-S928B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Mobile Safari/537.36';
const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36';
const IPAD = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Safari/605.1.15';

// The answers of the browser: "finger" is what a phone should say, "mouse" what a computer says; "both", a finger and a mouse too, is
// what many Samsung phones said.
function on({ userAgent, maxTouchPoints, says, app }) {
  const rules = RULES.map((mediaText) => ({ media: { mediaText }, cssRules: [] }));
  const matches = (q) => ({ '(pointer: coarse)': says !== 'mouse', '(hover: none)': says === 'finger' })[q];
  const window = { matchMedia: (q) => ({ matches: matches(q) }) };
  if (app) window.Capacitor = { isNativePlatform: () => true };
  vm.runInNewContext(read('src/js/pointer.js'), { window, navigator: { userAgent, maxTouchPoints }, document: { styleSheets: [{ cssRules: [{ cssRules: rules }] }] } });
  return { finger: window.Pointer.finger(), rules: rules.map((r) => r.media.mediaText) };
}
const ALWAYS = ['(min-width: 0px)', '(max-width: 0px)', '(max-width: 760px) and (min-width: 0px)', '(max-width: 760px)'];

test('a phone is used with a finger, also when its browser says "mouse"', () => {
  assert.deepEqual(on({ userAgent: ANDROID, maxTouchPoints: 5, says: 'mouse' }), { finger: true, rules: ALWAYS });
  assert.deepEqual(on({ userAgent: ANDROID, maxTouchPoints: 5, says: 'both' }), { finger: true, rules: ALWAYS });
  assert.deepEqual(on({ userAgent: ANDROID, maxTouchPoints: 5, says: 'finger' }), { finger: true, rules: RULES });
  assert.deepEqual(on({ userAgent: ANDROID, maxTouchPoints: 0, says: 'mouse', app: true }), { finger: true, rules: ALWAYS });
});

test('for every other device the browser decides', () => {
  assert.deepEqual(on({ userAgent: WINDOWS, maxTouchPoints: 10, says: 'mouse' }), { finger: false, rules: RULES }, 'a computer with a touch screen');
  assert.deepEqual(on({ userAgent: WINDOWS, maxTouchPoints: 10, says: 'finger' }), { finger: true, rules: RULES }, 'a tablet with Windows');
  assert.deepEqual(on({ userAgent: IPAD, maxTouchPoints: 5, says: 'finger' }), { finger: true, rules: RULES }, 'an iPad says that it is a Mac');
  assert.deepEqual(on({ userAgent: IPAD, maxTouchPoints: 0, says: 'mouse' }), { finger: false, rules: RULES }, 'a Mac');
  assert.deepEqual(on({ userAgent: ANDROID, maxTouchPoints: 0, says: 'mouse' }), { finger: false, rules: RULES }, 'a television with a mouse');
});

test('no other program asks the browser: the answer can be wrong', () => {
  const files = fs.readdirSync(path.join(ROOT, 'src/js')).filter((f) => f.endsWith('.js') && f !== 'pointer.js');
  assert.deepEqual(files.filter((f) => /\((?:any-)?(?:pointer|hover): /.test(read(`src/js/${f}`))), []);
});
