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
// The height of a piece of the report, worked out from its HTML without a browser (src/js/sheet.js). How near it is to the
// real one is checked in Chrome: e2e/report.e2e.test.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const { height, PAGE } = require('../src/js/sheet.js');

const near = (got, want, tolerance, note) => assert.ok(Math.abs(got - want) <= (tolerance || 0.1), `${note || ''} ${got} ≠ ${want}`);
const LINE = 8.8 * 1.5 * 25.4 / 72;   // a line of the text of the report

test('lines, margins and headings', () => {
  assert.deepEqual([PAGE.width, PAGE.height], [178, 260]);
  assert.equal(height(''), 0);
  near(height('<p>One line.</p>'), LINE);
  near(height('<p>One line.</p><p>Another one.</p>'), 2 * LINE + 2);
  near(height(`<p>${'word '.repeat(60)}</p>`), 3 * LINE, 0.1, 'three lines');
  near(height('<p>Two<br>words</p>'), 2 * LINE, 0.1, 'a break in a line');
  // Two margins that meet count once, the larger: the paragraph has 2 mm below, the heading 4.2 above.
  const h3 = 9.2 * 1.5 * 25.4 / 72;
  near(height('<p>One line.</p><h3 class="h3">Heading</h3><p>One line.</p>'), 2 * LINE + 4.2 + h3 + 1.8);
  // The number and the small title beside a heading are part of its height.
  assert.equal(height('<div class="sec-head"><span class="sec-num">01</span><div class="sec-titles"><div class="sec-kicker">K</div><h2 class="sec-title">T</h2></div></div>'),
    height('<div class="sec-head"><div class="sec-titles"><h2 class="sec-title">T</h2></div></div>'));
});

test('a wider alphabet, a larger text and more room between the lines are taller', () => {
  const text = (word) => `<p>${word.repeat(60)}</p>`;
  assert.ok(height(text('估价对象')) > height(text('text')), 'a Chinese character is as wide as it is tall');
  const p = `<p>${'word '.repeat(200)}</p>`;
  assert.ok(height(p, { ts: 1.15 }) > height(p) && height(p) > height(p, { ts: 0.85 }));
  assert.ok(height(p + p, { sp: 1.2, lh: 1.6 }) > height(p + p) && height(p + p) > height(p + p, { sp: 0.8, lh: 1.42 }));
});

test('a table is as tall as its rows, a row as its tallest cell', () => {
  const table = (rows) => `<table class="tbl"><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  const one = height(table([['a', 'b']]));
  near(height(table([['a', 'b'], ['c', 'd'], ['e', 'f']])), 3 * one);
  assert.ok(height(table([['a', 'word '.repeat(80)]])) > 2 * one);
  assert.ok(height(table([['a<span class="sub">below</span>', 'b']])) > one, 'a second line in a cell');
});

test('columns: the tallest box of each row; a drawing keeps its proportions', () => {
  const box = (n) => `<div>${'<p>One line.</p>'.repeat(n)}</div>`;
  assert.equal(height(`<div class="surf-grid">${box(1)}${box(4)}</div>`), height(`<div class="surf-grid">${box(4)}${box(2)}</div>`));
  assert.ok(height(`<div class="surf-grid">${box(4)}${box(4)}</div>`) < height(box(4) + box(4)));
  near(height('<svg class="chart" viewBox="0 0 200 100"><rect/><text>Words of a drawing are no lines of the page</text></svg>'), 89);
  near(height('<svg class="map" viewBox="89.6 -4 200 100"></svg>'), 89, 0.1, 'whatever its origin');
});

test('a card of a comparable: 76 mm at least, a name and its value on one line, eight lines of description at the most', () => {
  const card = (words, rows = 2) => `<article class="comp-card"><header><span class="badge">T1</span><div class="cc-t"><strong>${words.address || 'Via dei Tigli 4'}</strong><span>San Faustino · 250 m</span></div><span class="chip">Used</span></header>
<div class="cc-price"><strong>205.000 €</strong><span>2.330 €/m² · 88 m²</span></div><dl class="cc-data">${'<div><dt>Bedrooms / bathrooms</dt><dd>2 / 1</dd></div>'.repeat(rows)}</dl>
<p class="cc-desc"><span>${words.text || 'A flat.'}</span></p><div class="cc-res"><span>Adjusted</span><strong>2.232 €/m²</strong><span>K = 1,000 · weight 0,85</span></div><footer>Portal</footer></article>`;
  const grid = (...cards) => height(`<div class="card-grid">${cards.join('')}</div>`);
  const short = card({});
  assert.equal(grid(short), 76);
  near(grid(short, short, short), 2 * 76 + 3.4, 0.1, 'two on a row');
  const text = (lines) => 'word '.repeat(14 * lines);
  const tall = grid(card({ text: text(6) }, 10));
  assert.ok(tall > 80, `a long description: ${tall}`);
  near(grid(card({ text: text(6) }, 12)) - tall, 6.8 * 1.5 * 25.4 / 72 + 1.1 + 0.2, 0.3, 'two more pairs of data are one line more');
  assert.ok(grid(card({ text: text(6), address: 'Via Circonvallazione Vittorio Emanuele II 1248/B, angolo via Papa Giovanni XXIII' }, 10)) > tall, 'a long address');
  assert.equal(grid(card({ text: text(9) }, 10)), grid(card({ text: text(90) }, 10)), 'the rest of a whole listing is not printed');
});

test('any HTML has a height: tags that are not closed, entities, comments', () => {
  for (const html of ['<p>open', '</div></p>closed', '<!-- note --><p>a &amp; b</p>', '<svg><path/></svg>', '<img src="x">', '<table></table>', '<div class="surf-grid"></div>', '< 3']) {
    const h = height(html);
    assert.ok(Number.isFinite(h) && h >= 0, `${html}: ${h}`);
  }
});
