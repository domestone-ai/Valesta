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
// The charts of the report (src/js/charts.js): no number and no word stands on a bar or on the line of the adopted value.
const test = require('node:test');
const assert = require('node:assert/strict');
const Charts = require('../src/js/charts.js');

const num = (s, k) => Number((s.match(new RegExp(`\\b${k}="(-?[\\d.]+)"`)) || [])[1]);
// The texts of a drawing with the room that they take: 5.9 units for each character of 10.5 units, bold.
const texts = (svg) => [...svg.matchAll(/<text ([^>]*)>([^<]*)<\/text>/g)].map(([, a, t]) => {
  const size = num(a, 'font-size');
  const w = t.length * size * 0.56;
  const x = num(a, 'x') + (num(a, 'dx') || 0);
  const anchor = (a.match(/text-anchor="(\w+)"/) || [])[1] || 'start';
  const left = anchor === 'middle' ? x - w / 2 : anchor === 'end' ? x - w : x;
  return { t, y: num(a, 'y'), size, left, right: left + w };
});
const bins = (counts, from, step) => counts.map((count, i) => ({ x0: from + i * step, x1: from + (i + 1) * step, count }));

test('histogram: the value is written above the bars, inside the drawing, wherever it falls', () => {
  const data = bins([2, 8, 20, 44, 71, 90, 84, 63, 40, 22, 9, 4, 1, 1], 205000, 2000);
  for (const v of [205500, 211000, 217000, 224000, 232500]) {
    const svg = Charts.histogram({ bins: data, band: [211000, 222000], markers: [{ v, label: 'Valore adottato' }], width: 640, height: 200, title: 'x' });
    const label = texts(svg).find((x) => x.t.startsWith('Valore adottato'));
    const tops = [...svg.matchAll(/<path d="M[\d.]+,[\d.]+ V([\d.]+) Q[\d.]+,([\d.]+)/g)].map((m) => Number(m[2]));
    assert.equal(tops.length, 14);
    assert.ok(label.y + 2 < Math.min(...tops), `${label.y} ${Math.min(...tops)}`);
    assert.ok(label.left >= 0 && label.right <= 640, JSON.stringify(label));
    // It is not on the names of the band either.
    for (const p of texts(svg).filter((x) => /^P\d0$/.test(x.t))) assert.ok(p.y - p.size > label.y + 1 || p.right < label.left || p.left > label.right, p.t);
  }
});

const lineAt = (svg) => Number(svg.match(/<line x1="([\d.]+)" x2="[\d.]+" y1="[\d.]+" y2="[\d.]+" stroke="#1A8A47"/)[1]);
const crossed = (list, line) => list.filter((x) => line > x.left - 1 && line < x.right + 1).map((x) => x.t);
test('bars and pairs of points: no number stands on the line of the reference value, and its name is on no other word', () => {
  const items = [2985, 2640, 2560, 2430, 2380, 2140, 2090, 2030].map((value, i) => ({ label: `Q${i + 1}`, value }));
  for (const ref of [2100, 2372, 2500, 2700]) {
    const svg = Charts.hbars({ items, ref: { value: ref, label: 'Media comunale' }, min: 0, width: 330, labelW: 118, rowH: 21, top: 30, title: 'x' });
    const numbers = texts(svg).filter((x) => items.some((d) => Charts.fmt(d.value) === x.t) && x.size > 10);
    assert.equal(numbers.length, items.length);
    assert.deepEqual(crossed(numbers, lineAt(svg)), [], String(ref));
    assert.ok(numbers.every((x) => x.right <= 330), JSON.stringify(numbers));
  }
  const pairs = [[2232, 2232], [2020, 2249], [2358, 2287], [2051, 2154], [2147, 2215], [2430, 2360]].map(([from, to], i) => ({ label: `T${i + 1}`, from, to }));
  for (const ref of [2030, 2100, 2165, 2236, 2270, 2345, 2425]) {
    const svg = Charts.dumbbell({ items: pairs, ref: { value: ref, label: `Valore adottato ${ref}` }, fromLabel: 'Prezzo base', toLabel: 'Omogeneizzato', width: 640, title: 'x' });
    const all = texts(svg);
    const numbers = all.filter((x) => pairs.some((d) => Charts.fmt(d.to) === x.t) && x.size === 9.5);
    assert.deepEqual(crossed(numbers, lineAt(svg)), [], String(ref));
    const name = all.find((x) => x.t.startsWith('Valore adottato'));
    assert.ok(name.left >= 0 && name.right <= 640, JSON.stringify(name));
    const under = all.filter((x) => x !== name && Math.abs(x.y - name.y) < 9 && x.left < name.right && x.right > name.left);
    assert.deepEqual(under.map((x) => x.t), [], String(ref));
  }
});
test('points on a line: no number stands on the line of the adopted value', () => {
  const items = [2355, 2373, 2336, 2301, 2410, 2150, 2520].map((value, i) => ({ label: `T${i + 1}`, value }));
  for (const ref of [2360, 2385, 2400, 2160, 2530]) {
    const svg = Charts.hbars({ mode: 'dot', items, ref: { value: ref, label: 'Valore' }, band: { lo: 2300, hi: 2420 }, width: 640, title: 'x' });
    const numbers = texts(svg).filter((x) => items.some((d) => Charts.fmt(d.value) === x.t) && x.size > 10);
    assert.equal(numbers.length, items.length);
    assert.deepEqual(crossed(numbers, lineAt(svg)), [], String(ref));
    assert.ok(numbers.every((x) => x.left >= 150 && x.right <= 640), JSON.stringify(numbers));
  }
});
