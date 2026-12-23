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
// The texts of the store pages (native/store/listing.json): the lengths that the stores take, and the facts of the app.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const LISTING = require('../native/store/listing.json');
const REPORT = require('../src/js/report_i18n.js');
const TAXONOMY = require('../src/js/taxonomy.js');
const UI = require('../src/js/ui_i18n.js');
const { SCREENS } = require('../tools/screens/build.js');
const { DEVICES, LANGS: DRAWN } = require('../tools/screens/store.js');

const LANGS = ['en', 'it'];
const read = (rel) => fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');
const all = (x) => [x.name, x.subtitle, x.short, x.promo, x.keywords, ...x.description].join('\n');

test('every text fits its field', () => {
  // App Store Connect: name and subtitle 30 characters, promotional text 170, description 4000, keywords 100 bytes. Google Play: short 80.
  const LIMITS = { name: 30, subtitle: 30, short: 80, promo: 170 };
  for (const lang of LANGS) {
    const x = LISTING[lang];
    for (const [k, max] of Object.entries(LIMITS)) assert.ok(x[k].length > 1 && x[k].length <= max, `${lang}.${k}: ${x[k].length} of ${max}`);
    assert.ok(Buffer.byteLength(x.keywords) <= 100, `${lang}.keywords: ${Buffer.byteLength(x.keywords)} bytes`);
    assert.doesNotMatch(x.keywords, /, |valesta/i, 'no room lost in the keywords: no spaces after a comma, not the name again');
    assert.ok(x.description.join('\n').length <= 4000);
  }
  assert.equal(LISTING.it.description.length, LISTING.en.description.length, 'the same parts in the two languages');
});

test('the pictures are the same in the two languages, at the sizes of the App Store, with few words', () => {
  assert.deepEqual(DRAWN, LANGS);
  const shown = (lang) => LISTING[lang].pictures.map((p) => p.screen);
  assert.deepEqual(shown('it'), shown('en'));
  assert.ok(shown('en').length >= 3 && shown('en').length <= 10, 'the App Store takes up to ten');
  for (const lang of LANGS) for (const { screen, title } of LISTING[lang].pictures) {
    assert.ok(SCREENS[screen], screen);
    assert.ok(title.length <= 42 && !/[.!]$/.test(title), `${lang}: ${title}`);
  }
  const sizes = Object.values(DEVICES).map((d) => `${d.width * d.density} × ${d.height * d.density}`);
  assert.deepEqual(sizes, ['1320 × 2868', '2064 × 2752']);
  const notes = read('native/store/README.md');
  for (const size of sizes) assert.ok(notes.includes(size), size);
});

test('the numbers and the notice are the ones of the app', () => {
  const languages = Object.keys(REPORT).filter((k) => REPORT[k] && REPORT[k].support).length;
  for (const lang of LANGS) {
    const said = LISTING[lang].description.join('\n');
    assert.match(said, new RegExp(`${languages} (languages|lingue)`));
    assert.match(said, new RegExp(`${TAXONOMY.COUNTRIES.length} (European countries|Paesi europei)`));
    assert.ok(said.includes(REPORT[lang].support), `${lang}: Valesta supports the valuer`);
  }
});

test('no AI service has more room than the others, and no other mobile system is named', () => {
  for (const lang of LANGS) assert.doesNotMatch(all(LISTING[lang]), /ChatGPT|Claude|Gemini|OpenAI|Anthropic|Qwen|DeepSeek|Mistral|Android|Google/i, lang);
});

test('the AI of the page is the one that a phone has: a local AI runs on a computer', () => {
  assert.match(UI.en.aiLocalPhone, /not on phones and tablets/);
  for (const lang of LANGS) {
    const said = all(LISTING[lang]);
    assert.doesNotMatch(said, /local AI|IA locale/i, lang);
    assert.match(said, /copy the instruction|copi l’istruzione/, `${lang}: the way with no key`);
  }
});

test('the notes for the review name the buttons as the app does', () => {
  const notes = read('native/store/README.md').replace(/\n> ?/g, ' ');
  for (const name of [UI.en.privT, UI.en.hmDemo, UI.en.qkPdf, UI.en.qkParts[2]]) assert.ok(notes.includes(`**${name}**`), name);
  assert.ok(read('src/privacy/page.html').length && read('build.py').includes('Web/privacy/'), 'the policy that the page points to');
});
