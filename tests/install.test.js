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
// The page that installs Valesta (src/install/): its words in the 17 languages, and what it understands of the device that opens
// it. How the built page looks and works: e2e/install.e2e.test.js.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const { TEXTS, WORDS } = require('../src/install/texts.js');
const Device = require('../src/install/device.js');
const I18N = require('../src/js/i18n.js');

const holes = (s) => (s.match(/\{\w+\}/g) || []).sort().join(' ');

test('the page speaks the 17 languages of the app, in the same order, and every one has every text', () => {
  assert.deepEqual(Object.keys(TEXTS), I18N.LANGS);
  assert.deepEqual(Object.keys(WORDS), I18N.LANGS);
  const keys = Object.keys(TEXTS.en);
  for (const lang of I18N.LANGS) {
    assert.deepEqual(Object.keys(TEXTS[lang]), keys, `${lang}: the same texts as English`);
    assert.equal(TEXTS[lang].name, I18N.LANG_NAMES[lang], `${lang}: the name that the pickers of Valesta show`);
    for (const k of keys) {
      assert.ok(TEXTS[lang][k].trim(), `${lang}.${k} is empty`);
      assert.equal(holes(TEXTS[lang][k]), holes(TEXTS.en[k]), `${lang}.${k}: the same buttons are named`);
      if (lang !== 'en' && k !== 'version' && TEXTS.en[k].length > 24) assert.notEqual(TEXTS[lang][k], TEXTS.en[k], `${lang}.${k} is still in English`);
    }
  }
});

test('Android: the new key of 1.2.0 cannot replace versions 1.0 and 1.1, and every language says how to take the valuations along', () => {
  for (const lang of I18N.LANGS) {
    const s = TEXTS[lang].noOld || '';
    assert.ok(s.includes('1.0') && s.includes('1.1'), `${lang}: which versions`);
    assert.ok(s.includes('{save}'), `${lang}: the button that makes the file`);
    assert.ok(s.indexOf('{save}') > s.indexOf('1.1'), `${lang}: first why, then what to do`);
  }
});

test('every button that a text names has its name in that language', () => {
  const drawn = ['dots', 'bar', 'v', 'have']; // signs and the numbers of the versions, the same everywhere
  const named = new Set(Object.values(TEXTS.en).flatMap((s) => s.match(/\{(\w+)\}/g) || []).map((x) => x.slice(1, -1)).filter((x) => !drawn.includes(x)));
  for (const lang of I18N.LANGS) {
    assert.deepEqual(Object.keys(WORDS[lang]), Object.keys(WORDS.en), `${lang}: the same words as English`);
    for (const w of named) assert.ok((WORDS[lang][w] || '').trim(), `${lang}: the name of ${w}`);
  }
});

test('the texts are plain and have the marks of typography', () => {
  for (const lang of I18N.LANGS) {
    for (const [k, s] of Object.entries(Object.assign({}, TEXTS[lang], WORDS[lang]))) {
      assert.doesNotMatch(s, /[<>&]/, `${lang}.${k}: no HTML`);
      assert.doesNotMatch(s, /'| {2}|\.\.\./, `${lang}.${k}: the apostrophe ’, one space, …`);
    }
  }
});

// In a browser, on Android and on an iPhone, Valesta does not join the valuations of the computer: a file takes them there.
test('the web app of an iPhone says how its valuations reach the computer, with the words of the one of Android', () => {
  for (const lang of I18N.LANGS) {
    const how = /\s?[;；].+$/.exec(TEXTS[lang].webA);
    assert.ok(how, lang);
    assert.ok(TEXTS[lang].iosL.endsWith(how[0]), `${lang}: ${TEXTS[lang].iosL}`);
  }
});

test('the buttons of Valesta have the names that they have in it, and the notice is the one of the report', () => {
  const UI = require('../src/js/ui_i18n.js');
  for (const f of fs.readdirSync(path.join(ROOT, 'src', 'js', 'lang-ui'))) require(`../src/js/lang-ui/${f}`)(UI);
  global.I18N = I18N;
  for (const [name, file] of [['NumWords', 'numwords'], ['MCA', 'engine'], ['DEFAULT_STATE', 'data'], ['ASSETS', 'assets'], ['Charts', 'charts'], ['REPORT_I18N', 'report_i18n']]) global[name] = require(`../src/js/${file}.js`);
  for (const f of fs.readdirSync(path.join(ROOT, 'src', 'js', 'lang'))) require(`../src/js/lang/${f}`);
  const Report = require('../src/js/report.js');
  for (const lang of I18N.LANGS) {
    assert.equal(WORDS[lang].save, UI[lang].bSave, `${lang}: the button of the ⋯ menu`);
    assert.equal(WORDS[lang].phone, UI[lang].phLink, `${lang}: the button with the drawing of a phone`);
    assert.equal(TEXTS[lang].support, Report.supportNote(lang), `${lang}: the notice of a support tool`);
  }
});

// ---------- the device ----------
const UA = {
  samsung: 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36',
  samsungBrowser: 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/29.0 Chrome/136.0.0.0 Mobile Safari/537.36',
  iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1',
  ipad: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Safari/605.1.15',
  windows: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0',
  chromebook: 'Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36',
  linux: 'Mozilla/5.0 (X11; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0',
};

test('the device: Android, iPhone and iPad, Windows, or another computer', () => {
  assert.equal(Device.of({ userAgent: UA.samsung, maxTouchPoints: 5 }), 'android');
  assert.equal(Device.of({ userAgent: UA.iphone, maxTouchPoints: 5 }), 'ios');
  assert.equal(Device.of({ userAgent: UA.ipad, maxTouchPoints: 5 }), 'ios', 'an iPad says that it is a Mac, but it has a touch screen');
  assert.equal(Device.of({ userAgent: UA.ipad, maxTouchPoints: 0 }), 'mac');
  assert.equal(Device.of({ userAgent: UA.windows, maxTouchPoints: 10 }), 'windows', 'a computer with a touch screen is a computer');
  assert.equal(Device.of({ userAgent: UA.chromebook, maxTouchPoints: 10 }), 'mac');
  assert.equal(Device.of({ userAgent: UA.linux, maxTouchPoints: 0 }), 'mac');
  assert.equal(Device.of({ userAgent: '' }), 'mac');
});

test('a Samsung is known by its browser or by its model', () => {
  assert.equal(Device.samsung(UA.samsungBrowser, ''), true);
  assert.equal(Device.samsung(UA.samsung, 'SM-S928B'), true);
  assert.equal(Device.samsung(UA.samsung, 'Pixel 9'), false);
  assert.equal(Device.samsung(UA.samsung, undefined), false);
});

test('the page inside another app is known, a real browser is not taken for one', () => {
  const inside = [`${UA.samsung.replace('K)', 'SM-S928B; wv)')} Instagram 361.0.0.46.88 Android`, `${UA.iphone} Instagram 361.0.0.35.82`, `${UA.iphone} [FBAN/FBIOS;FBAV/492.0]`,
    `${UA.iphone} [LinkedInApp]/9.30`, `${UA.samsung} Line/14.1.0`, `${UA.iphone} musical_ly_37.0 BytedanceWebview/d8a21c6`, UA.samsung.replace('K)', 'Pixel 9; wv)')];
  for (const ua of inside) assert.equal(Device.inApp(ua), true, ua);
  for (const [k, ua] of Object.entries(UA)) assert.equal(Device.inApp(ua), false, k);
  assert.equal(Device.inApp('Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/143.0.0.0 Mobile/15E148 Safari/604.1'), false, 'Chrome on the iPhone');
});

test('the language: the one of the address, then the one chosen in Valesta, then those of the browser', () => {
  const pick = (query, kept, list) => Device.language({ query, kept, list }, I18N.LANGS);
  assert.equal(pick('?lang=de', 'it', ['fr-FR']), 'de');
  assert.equal(pick('?lang=xx', 'it', ['fr-FR']), 'it');
  assert.equal(pick('', '', ['ca-ES', 'es-ES', 'en']), 'es', 'the first language that the page speaks');
  assert.equal(pick('', '', ['pt-BR']), 'pt');
  assert.equal(pick('', '', ['no-NO']), 'nb', 'Norwegian has two codes');
  assert.equal(pick('', '', ['nn-NO', 'da']), 'nb');
  assert.equal(pick('', '', ['zh-Hant-TW']), 'zh');
  assert.equal(pick('', '', ['ja', 'ko']), 'en');
  assert.equal(pick('', null, undefined), 'en');
});

test('the app says its version in the address, and the page knows which of two versions is older', () => {
  assert.deepEqual(Device.from('#windows,1.2'), { way: 'windows', version: '1.2' });
  assert.deepEqual(Device.from('#android,1.10.3'), { way: 'android', version: '1.10.3' });
  for (const no of ['', '#windows', '#ios,1.2', '#windows,', '#windows,1', '#windows,1.2.3.4', '#windows,1.2<b>', '#mac,1.2', undefined]) assert.equal(Device.from(no), null, String(no));
  for (const [a, b] of [['1.1', '1.2.0'], ['1.2', '1.2.1'], ['1.9', '1.10.0'], ['1.9.9', '2.0']]) {
    assert.equal(Device.older(a, b), true, `${a} is older than ${b}`);
    assert.equal(Device.older(b, a), false, `${b} is not older than ${a}`);
  }
  assert.equal(Device.older('1.2', '1.2.0'), false, 'the same version');
});

test('the way out of another app on Android: the same address in the browser of the phone', () => {
  assert.equal(Device.outside('https://domestone-ai.github.io/Valesta/install/?lang=it'),
    'intent://domestone-ai.github.io/Valesta/install/?lang=it#Intent;scheme=https;action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;end');
});
