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
// The plot of a value (src/js/valueplot.js): one point for each comparable, the range and the adopted value on one line of prices.
const test = require('node:test');
const assert = require('node:assert/strict');
const MCA = (global.MCA = require('../src/js/engine.js'));
const DEFAULT_STATE = require('../src/js/data.js');
const EXAMPLE_IT = require('../src/js/data_it.js');
const AppCore = require('../src/js/appcore.js');
const ValuePlot = require('../src/js/valueplot.js');

const clone = (x) => JSON.parse(JSON.stringify(x));
const plot = (st) => ValuePlot.model(st, MCA.compute(st));
const few = (prices, o) => {
  const st = AppCore.newValuation(DEFAULT_STATE, null, { country: 'IT' });
  st.subject.areaBuilt = 100;
  prices.forEach((price) => st.comparables.push(Object.assign(AppCore.newComparable(st), { price, areaBuilt: 100 })));
  return Object.assign(st, o);
};

test('value plot: a point is the value that the property would have from that comparable alone', () => {
  for (const ex of [DEFAULT_STATE, EXAMPLE_IT]) {
    const st = clone(ex);
    const r = MCA.compute(st);
    const m = plot(st);
    assert.equal(m.points.length, r.comps.filter((c) => c.include && c.valid).length);
    for (const p of m.points) {
      const c = r.comps.find((x) => x.id === p.id);
      assert.ok(Math.abs(p.v - (c.unitHomog * r.refArea + r.annexValue - (r.deductions || 0))) < 1, p.id);
      assert.equal(st.comparables[p.i].id, p.id);
    }
    assert.deepEqual([m.value.v, m.low.v, m.high.v], [r.total, r.rangeLow, r.rangeHigh]);
    const [min, max] = [Math.min(...m.points.map((p) => p.v)), Math.max(...m.points.map((p) => p.v))];
    assert.ok(min <= r.marketTotal && r.marketTotal <= max, 'the value is among its comparables');
  }
});

test('value plot: everything is inside the drawing, in the order of the values, and no point covers another', () => {
  for (const st of [clone(DEFAULT_STATE), clone(EXAMPLE_IT), few([200000, 200000, 200000, 200500, 201000, 260000]), few([200000]), few([150000, 400000])]) {
    const m = plot(st);
    const xs = [m.value.x, m.low.x, m.high.x].concat(m.points.map((p) => p.x), m.ticks.map((k) => k.x));
    assert.ok(xs.every((x) => x >= 0 && x <= 100), JSON.stringify(xs));
    const byV = m.points.slice().sort((a, b) => a.v - b.v);
    byV.forEach((p, i) => { if (i) assert.ok(p.x >= byV[i - 1].x); });
    m.points.forEach((p, i) => m.points.slice(i + 1).forEach((q) => assert.ok(p.lane !== q.lane || Math.abs(p.x - q.x) >= m.gap, `${p.id} ${q.id}`)));
    assert.ok(m.points.every((p) => Number.isInteger(p.lane) && p.lane >= -m.above && p.lane <= m.below));
    assert.ok(m.points.some((p) => p.lane === 0));
  }
});

test('value plot: the prices on the line are round, two to five, in order', () => {
  for (const st of [clone(DEFAULT_STATE), clone(EXAMPLE_IT), few([200000]), few([150000, 400000]), few([19000000, 21000000, 24500000])]) {
    const k = plot(st).ticks;
    assert.ok(k.length >= 2 && k.length <= 5, JSON.stringify(k));
    const step = k[1].v - k[0].v;
    assert.ok(k.every((t, i) => !i || Math.abs(t.v - k[i - 1].v - step) < 1e-6));
    assert.match(String(step).replace(/0+$/, ''), /^(1|2|25|5)$/);
  }
});

const WIDTH = 300; // px: the plot on the narrowest phone
// Where the prices of a drawing are written: from … to, in px.
const written = (html, letters) => Array.from(html.matchAll(/class="vp-tick( start| end)?" style="left:([\d.]+)%">([^<]+)</g), ([, side, x, text]) => {
  const w = text.length * 6.7 * letters;
  const at = (x / 100) * WIDTH;
  return side === ' start' ? [at - 4, at - 4 + w] : side === ' end' ? [at + 4 - w, at + 4] : [at - w / 2, at + w / 2];
});
test('value plot: the prices under the line never touch each other nor go out of it, also with the large letters of a phone', () => {
  const euro = (v) => `${v.toLocaleString('de-DE')} €`;
  const sets = [[205000, 231000, 189000], [180000, 189000, 205000, 231000], [99000, 101000, 100000], [1200000, 1350000, 1490000], [48000, 52000, 61000, 66000]];
  for (const letters of [1, 1.3, 1.7, 2]) {
    for (const prices of sets) {
      const m = plot(few(prices));
      const html = ValuePlot.html(m, { money: euro, name: (p) => p.id, label: 'x', action: 'a', on: -1, letters });
      const boxes = written(html, letters);
      const said = `${prices} at ${letters}: ${boxes.map((b) => b.map(Math.round).join('–')).join('  ')}`;
      assert.ok(boxes.length >= (letters < 1.7 ? 2 : 1), said);
      boxes.forEach((b, i) => assert.ok(b[0] >= (i ? boxes[i - 1][1] + 4 : -5) && b[1] <= WIDTH + 5, said));
      assert.equal(html.split('class="vp-grid"').length - 1, m.ticks.length, 'the lines of all the prices stay');
    }
  }
});

test('value plot: the drawing names each point and lets no text of a listing become markup', () => {
  const st = few([200000, 210000, 220000]);
  const m = plot(st);
  const html = ValuePlot.html(m, { action: 'q-dot', on: 1, label: '<b>"a"</b>', money: (v) => `${v} €`, name: (p) => `${p.id} <script>` });
  assert.equal((html.match(/data-action="q-dot"/g) || []).length, 3);
  assert.doesNotMatch(html, /<script>|<b>/);
  assert.match(html, /aria-label="&lt;b&gt;&quot;a&quot;&lt;\/b&gt;"/);
  assert.equal((html.match(/aria-pressed="true"/g) || []).length, 1);
  assert.doesNotMatch(html, /NaN|undefined|null/);
});

test('value plot: comparables that do not count are not points; without a value there is no plot', () => {
  const st = few([200000, 210000, 220000]);
  st.comparables[1].include = false;
  st.comparables.push(AppCore.newComparable(st));
  assert.deepEqual(plot(st).points.map((p) => p.id), ['T1', 'T3']);
  assert.equal(plot(few([])), null);
  const none = few([200000]);
  none.subject.areaBuilt = null;
  assert.equal(plot(none), null);
});

// ---------- how solid the value is ----------
test('spread of the value: the bars stand side by side, the tallest fills the height, those of eight calculations in ten are marked', () => {
  for (const ex of [DEFAULT_STATE, EXAMPLE_IT]) {
    const st = clone(ex);
    const total = MCA.compute(st).total;
    const { mc } = MCA.robustness(st, { n: 300 });
    const m = ValuePlot.spread(mc, total);
    assert.equal(m.bars.length, mc.hist.filter((b) => b.count).length);
    assert.equal(Math.max(...m.bars.map((b) => b.h)), 100);
    m.bars.forEach((b, i) => {
      assert.ok(b.x >= 0 && b.x + b.w <= 100.01 && b.h > 0, JSON.stringify(b));
      if (i) assert.ok(b.x >= m.bars[i - 1].x + m.bars[i - 1].w - 0.01);
      assert.equal(b.in, (b.a + b.b) / 2 >= mc.p10 && (b.a + b.b) / 2 <= mc.p90);
    });
    assert.ok(m.low.x < m.value.x && m.value.x < m.high.x);
    assert.ok(m.ticks.length >= 2 && m.ticks.length <= 4, String(m.ticks.length));
  }
});
test('spread of the value: a value outside the calculations is still in the drawing; equal results are one bar', () => {
  const mc = { p10: 100000, p90: 100000, hist: Array.from({ length: 14 }, (_, i) => ({ x0: 100000 + i, x1: 100001 + i, count: i ? 0 : 50 })) };
  const one = ValuePlot.spread(mc, 100000);
  assert.equal(one.bars.length, 1);
  assert.ok([one.value.x, one.low.x, one.high.x].every((x) => x >= 0 && x <= 100));
  const far = ValuePlot.spread(Object.assign({}, mc, { p90: 100005 }), 120000);
  assert.ok(far.value.x <= 100 && far.value.x > far.high.x);
});
test('spread of the value: what is written stays in the drawing, also a price of ten figures with the large letters of a phone', () => {
  const money = (v) => `${Math.round(v).toLocaleString('de-DE')} HUF`;
  for (const letters of [1, 1.3, 1.7, 2]) {
    for (const value of [231000, 92300000, 1327547000]) {
      for (const from of [0.88, 0.9, 0.93, 0.95, 0.97]) {
        const hist = Array.from({ length: 14 }, (_, i) => ({ x0: value * (from + i * 0.01), x1: value * (from + (i + 1) * 0.01), count: 10 }));
        const m = ValuePlot.spread({ p10: value * (from + 0.02), p90: value * (from + 0.12), hist }, value);
        const boxes = written(ValuePlot.spreadHtml(m, { money, label: 'x', letters }), letters);
        const said = `${money(value)} from ${from} at ${letters}: ${boxes.map((b) => b.map(Math.round).join('–')).join('  ')}`;
        assert.ok(boxes.length >= 2 && boxes.every((b) => b[0] >= -5 && b[1] <= WIDTH + 5), said);
      }
    }
  }
});
