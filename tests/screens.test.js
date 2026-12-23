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
// The pictures of the app for the documents (tools/screens → docs/images): each one is there in the two languages, for a light and for a
// dark page, at its size, and the example that they show has no real person and no real address on the web.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { files, DIR } = require('../tools/screens/build.js');

// Width and height of a WebP picture with a transparent ground.
const size = (b) => { assert.equal(b.toString('latin1', 0, 4) + b.toString('latin1', 8, 16), 'RIFFWEBPVP8X'); return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1]; };

test('pictures of the app: all there, at their size, and none is left from one that is gone', () => {
  const all = files();
  for (const { file, w, h } of all) {
    assert.ok(fs.existsSync(path.join(DIR, file)), `${file} is missing: node tools/screens/build.js`);
    const b = fs.readFileSync(path.join(DIR, file));
    assert.deepEqual(size(b), [w, h], `${file} is old: node tools/screens/build.js`);
    assert.ok(b.length < 200 * 1024, `${file}: ${b.length} bytes are too many for a page of GitHub`);
  }
  assert.deepEqual(fs.readdirSync(DIR).filter((f) => /^app-/.test(f)).sort(), all.map((f) => f.file).sort());
});

test('pictures of the app: English and Italian have the same ones', () => {
  const of = (lang) => files().map((f) => f.file).filter((f) => f.includes(`.${lang}.`)).map((f) => f.replace(`.${lang}.`, '.')).sort();
  assert.ok(of('en').length >= 9);
  assert.deepEqual(of('it'), of('en'));
});
