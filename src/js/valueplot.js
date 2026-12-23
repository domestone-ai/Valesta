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
/* ValuePlot — the adopted value on a line of prices: a point for each comparable (the value that the property would have from it
 * alone), a band for the range, a line for the value. model() works out the positions in percent of the width, so the drawing
 * follows its container; html() writes it. No DOM. */
(function (root, factory) {
  const mod = factory();
  if (typeof module === 'object' && module.exports) module.exports = mod;
  else root.ValuePlot = mod;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const GAP = 9; // percent of the width between two points of the same row: a point (28 px) on the narrowest phone

  // Round prices, from two to five, inside [a, b].
  function ticksIn(a, b) {
    let best = [];
    for (let power = Math.pow(10, Math.floor(Math.log10(b - a)) + 1); !best.length; power /= 10) {
      for (const k of [5, 2.5, 2, 1]) {
        const step = k * power;
        const list = [];
        for (let n = Math.ceil(a / step - 1e-9); n * step <= b + 1e-9 * step; n++) list.push(Math.round(n * step * 100) / 100);
        if (list.length >= 3 && list.length <= 5) return list;
        if (list.length === 2 && !best.length) best = list; // two prices are enough when no step gives more
        if (list.length > 5) return best.length ? best : list.filter((v, i) => i % Math.ceil(list.length / 5) === 0);
      }
    }
    return best;
  }

  function model(state, res) {
    const ref = res && res.refArea;
    if (!res || !(res.total > 0) || !(ref > 0)) return null;
    const v = (unit) => unit * ref + (res.annexValue || 0) - (res.deductions || 0);
    const points = (res.comps || []).map((c, i) => ({ c, i })).filter(({ c }) => c.include && c.valid && c.unitHomog > 0)
      .map(({ c, i }) => ({ id: c.id, i, v: v(c.unitHomog), unit: c.unitHomog, weight: c.weight, lane: 0 })).sort((a, b) => a.v - b.v);
    if (!points.length) return null;
    const low = res.rangeLow > 0 ? res.rangeLow : res.total;
    const high = res.rangeHigh > 0 ? res.rangeHigh : res.total;
    let min = Math.min(res.total, low, points[0].v);
    let max = Math.max(res.total, high, points[points.length - 1].v);
    const room = Math.max((max - min) * 0.08, res.total * 0.02);
    min -= room; max += room;
    const x = (value) => Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100));
    // Points too near for one row go to the rows above and below it, the nearest free one first.
    const last = new Map();
    points.forEach((p) => {
      p.x = x(p.v);
      for (let n = 0; ; n++) {
        const lane = n % 2 ? -(n + 1) / 2 : n / 2;
        if (last.has(lane) && p.x - last.get(lane) < GAP) continue;
        p.lane = lane;
        last.set(lane, p.x);
        break;
      }
    });
    const lanes = points.map((p) => p.lane);
    return { points, value: { v: res.total, x: x(res.total) }, low: { v: low, x: x(low) }, high: { v: high, x: x(high) }, gap: GAP,
      above: -Math.min(...lanes), below: Math.max(...lanes), ticks: ticksIn(min, max).map((t) => ({ v: t, x: x(t) })) };
  }

  /* o: money(v); name(point): what a point is, for its label; label: what the drawing says, for who does not see it;
   * action: data-action of the points (they are buttons); on: index of the comparable shown. */
  function html(m, o) {
    const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const at = (n) => `${Math.round(n * 100) / 100}%`;
    const end = (n) => (n < 9 ? ' start' : n > 91 ? ' end' : '');
    return `<div class="vp" style="--up:${m.above};--down:${m.below}"><div class="vp-in" role="group" aria-label="${esc(o.label)}">`
      + m.ticks.map((t) => `<i class="vp-grid" style="left:${at(t.x)}"></i>`).join('')
      + `<i class="vp-band" style="left:${at(m.low.x)};width:${at(m.high.x - m.low.x)}"></i><i class="vp-line" style="left:${at(m.value.x)}"></i>`
      + m.points.map((p) => `<button type="button" class="vp-dot${o.on === p.i ? ' on' : ''}" data-action="${esc(o.action)}" data-i="${p.i}" style="left:${at(p.x)};--l:${p.lane}" aria-pressed="${o.on === p.i}" aria-label="${esc(o.name(p))}" title="${esc(o.name(p))}">${esc(p.id)}</button>`).join('')
      + `</div><div class="vp-axis" aria-hidden="true">${m.ticks.map((t) => `<span class="vp-tick${end(t.x)}" style="left:${at(t.x)}">${esc(o.money(t.v))}</span>`).join('')}</div></div>`;
  }

  return { model, html };
});
