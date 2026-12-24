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
// The notice for a browser that is too old for Valesta (src/js/oldbrowser.js). It must work where the rest of the app cannot even be read.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const { TEXTS } = require('../src/js/oldbrowser.js');
const I18N = require('../src/js/i18n.js');

test('an old browser can read the program that tells it: no word of JavaScript is newer than 2009', () => {
  // ESLint reads it as a program of 2009. These tests run without it: where the web app is published, no tool is installed.
  assert.match(read('eslint.config.mjs'), /files: \['src\/js\/oldbrowser\.js'\],\s+languageOptions: \{ ecmaVersion: 5 \}/);
  // It comes before the programs that an old browser may not read, and before those that write the page.
  const page = read('src/index.template.html');
  assert.ok(page.indexOf('/*@OLDBROWSER_JS@*/') > 0 && page.indexOf('/*@OLDBROWSER_JS@*/') < page.indexOf('/*@BRAND_JS@*/'));
});

test('an old browser: the notice speaks the 17 languages, each one with the same parts', () => {
  assert.deepEqual(Object.keys(TEXTS).sort(), [...I18N.LANGS].sort());
  for (const [l, t] of Object.entries(TEXTS)) {
    assert.deepEqual(Object.keys(t), Object.keys(TEXTS.en), l);
    assert.ok(Object.values(t).every((x) => x && !/['"]| {2}/.test(x)), l);
    for (const name of ['Chrome', 'Edge', 'Firefox', 'Safari']) assert.ok(t.web.includes(name), `${l}: ${name}`);
    assert.ok(t.app.includes('Android System WebView') && t.app.includes('Chrome'), l);
    assert.ok(t.webTitle.includes('Valest'), l);
  }
  assert.equal(new Set(Object.values(TEXTS).map((t) => t.web)).size, I18N.LANGS.length);
});

test('no program of the page has an expression that Safari reads only since 16.4', () => {
  const files = ['src/js', 'src/js/lang', 'src/js/lang-ui', 'src/install'].flatMap((d) => fs.readdirSync(path.join(ROOT, d)).filter((f) => f.endsWith('.js')).map((f) => `${d}/${f}`));
  assert.ok(files.length > 60);
  assert.deepEqual(files.filter((f) => /\(\?<[=!]/.test(read(f))), [], 'a look behind: (?<= or (?<!');
});
