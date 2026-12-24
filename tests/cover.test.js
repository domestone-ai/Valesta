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
// What the report draws in a way that every browser prints: the shade of the cover and the list in two columns.
//   node --test tests/cover.test.js
const { test } = require('node:test');
const assert = require('node:assert/strict');
const zlib = require('node:zlib');
const MCA = require('../src/js/engine.js');
global.MCA = MCA;
global.Charts = require('../src/js/charts.js');
global.ASSETS = require('../src/js/assets.js');
const DEFAULT_STATE = require('../src/js/data.js');
const Report = require('../src/js/report.js');

const render = (change) => {
  const state = JSON.parse(JSON.stringify(DEFAULT_STATE));
  change(state);
  return Report.render(state, MCA.compute(state));
};
const cover = (design) => /<section class="page page--cover[\s\S]*?<\/section>/.exec(render((s) => { s.design = Object.assign({}, s.design, design); }))[0];
// The picture in the shade (or in the shade of the words over a photo): its size and, for every row, the colour and the opacity (0 to 100).
const strip = (html, name = 'cover-shade') => {
  const m = new RegExp(`<div class="${name}" style="background-image:url\\(data:image/png;base64,([A-Za-z0-9+/=]+)\\)"></div>`).exec(html);
  if (!m) return null;
  const png = Buffer.from(m[1], 'base64');
  assert.equal(png.subarray(0, 8).toString('latin1'), '\x89PNG\r\n\x1a\n');
  const parts = {};
  for (let at = 8; at < png.length;) {
    const n = png.readUInt32BE(at);
    const name = png.toString('latin1', at + 4, at + 8);
    assert.equal(png.readUInt32BE(at + 8 + n), zlib.crc32(png.subarray(at + 4, at + 8 + n)), `${name}: the check is right`);
    parts[name] = png.subarray(at + 8, at + 8 + n);
    at += 12 + n;
  }
  const [w, h] = [parts.IHDR.readUInt32BE(0), parts.IHDR.readUInt32BE(4)];
  const raw = zlib.inflateSync(parts.IDAT);
  assert.equal(raw.length, h * (w + 1));
  const rows = Array.from({ length: h }, (_, y) => { const i = raw[y * (w + 1) + 1]; return { rgb: [...parts.PLTE.subarray(i * 3, i * 3 + 3)], a: (parts.tRNS[i] / 255) * 100 }; });
  return { w, h, rows, at: (p) => rows[Math.min(h - 1, Math.floor((p / 100) * h))] };
};
const near = (x, y, what) => assert.ok(Math.abs(x - y) <= 1.5, `${what}: ${x} instead of ${y}`);

test('cover: the shade is a picture, that a PDF of Safari keeps: a gradient of CSS loses its transparency and hides the map', () => {
  const s = strip(cover({}));
  assert.ok(s, 'the shade has its picture');
  [[0, 78], [24, 10], [52, 5], [66, 38.5], [80, 72], [99.9, 100]].forEach(([p, a]) => near(s.at(p).a, a, `at ${p} %`));
  assert.equal(new Set(s.rows.map((r) => String(r.rgb))).size, 1, 'one colour');
  assert.doesNotMatch(require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'src', 'css', 'report.css'), 'utf8'), /gradient\([^;]*transparent/, 'no gradient to transparent in the report');
});

test('cover: every kind of shade, with the colour of the design', () => {
  const S = (mode, type) => strip(cover({ cover: { bg: { type: type || 'map' }, shade: { mode, color: '#204060', opacity: 80 } } }));
  assert.deepEqual(S('frame').rows[0].rgb, [0x20, 0x40, 0x60]);
  near(S('bottom').at(0).a, 0, 'from below, the top is free');
  near(S('bottom').at(62).a, 70, 'from below');
  near(S('top').at(0).a, 100, 'from above');
  near(S('top').at(99.9).a, 0, 'from above, the bottom is free');
  assert.equal(S('full'), null, 'one colour over all: no picture');
  assert.equal(strip(cover({ cover: { bg: { type: 'solid' }, shade: { opacity: 0 } } })), null, 'no shade, no picture');
});

test('cover: over a photo the shade goes with the words, at the top and at the bottom, wherever they begin', () => {
  const C = (mode, type, opacity = 80) => cover({ cover: { bg: { type }, shade: { mode, color: '#204060', opacity } } });
  const photo = C('frame', 'photo');
  assert.equal(strip(photo), null, 'nothing over the middle of the photo');
  const [top, low] = [strip(photo, 'cover-veil cover-veil--top'), strip(photo, 'cover-veil cover-veil--low')];
  assert.deepEqual([top.rows[0].rgb, low.rows[0].rgb], [[0x20, 0x40, 0x60], [0x20, 0x40, 0x60]], 'the colour of the design');
  near(top.at(99.9).a, 0, 'the first one ends under the logo');
  near(low.at(0).a, 0, 'the second one begins over the words');
  near(low.at(99.9).a, 100, 'and closes the page');
  assert.match(photo, /<div class="cover-top"><div class="cover-veil cover-veil--top"[\s\S]*<div class="cover-low"><div class="cover-veil cover-veil--low"/, 'each one stands with its words');
  assert.ok(strip(C('bottom', 'photo')) && !/cover-veil--top/.test(C('bottom', 'photo')) && /cover-veil--low/.test(C('bottom', 'photo')), 'from below: only under the words at the bottom');
  for (const [what, html] of [['a map is dark enough', C('frame', 'map')], ['from above', C('top', 'photo')], ['one colour over all', C('full', 'photo')], ['no shade', C('frame', 'photo', 0)]]) assert.doesNotMatch(html, /cover-veil/, what);
});

test('report: the list in two columns is a grid, that Safari prints as it is on the screen', () => {
  const list = (n) => /<ul class="bullets bullets--2col"([^>]*)>/.exec(render((s) => { s.meta.reportLang = 'it'; s.texts = Object.assign({}, s.texts, { environment: { it: Array.from({ length: n }, (_, i) => `voce ${i}`).join('\n') } }); }));
  assert.equal(list(4)[1], ' style="--rows:2"');
});
