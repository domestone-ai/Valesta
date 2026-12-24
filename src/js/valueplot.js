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
 * follows its container; html() writes it. spread() and spreadHtml() draw in the same way the values of the simulation, and
 * withoutHtml() how much the value changes when a comparable is taken out. o.letters: how much the phone enlarges the letters of
 * every app (1.3 for 130 %). No DOM. */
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

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const at = (n) => `${Math.round(n * 100) / 100}%`;
  const NARROW = 300; // px: the drawing on the narrowest phone
  const DIGIT = 6.7;  // px: a character of the prices under the line
  // A price near an end of the line is written from that end inwards. A long one that has no room on either side is in the middle.
  function place(x, text, k) {
    const wide = ((text.length * DIGIT * k) / NARROW) * 100;
    const half = Math.max(9, wide / 2 - 1);
    const side = x < half ? ' start' : x > 100 - half ? ' end' : '';
    return side && (side === ' start' ? x + wide : 100 - x + wide) > 102 ? { x: 50, side: '' } : { x, side };
  }
  // The prices that have room: when two of them would touch, one in two is written, or one in three. Their lines stay.
  function axis(ticks, money, k) {
    const list = ticks.map((t) => {
      const text = money(t.v);
      const { x, side } = place(t.x, text, k);
      const from = (x / 100) * NARROW + (side === ' start' ? -4 : side ? 4 - text.length * DIGIT * k : (-text.length * DIGIT * k) / 2);
      return { x, text, side, from, to: from + text.length * DIGIT * k };
    });
    const apart = (some) => some.every((l, i) => !i || l.from - some[i - 1].to >= 5);
    let shown = list.slice(0, 1);
    for (let step = 1; step < list.length && shown.length < 2; step++) {
      for (let first = 0; first < step; first++) {
        const some = list.filter((l, i) => i % step === first);
        if (some.length > shown.length && apart(some)) shown = some;
      }
    }
    return `<div class="vp-axis" aria-hidden="true">${shown.map((l) => `<span class="vp-tick${l.side}" style="left:${at(l.x)}">${esc(l.text)}</span>`).join('')}</div>`;
  }

  /* o: money(v); name(point): what a point is, for its label; label: what the drawing says, for who does not see it;
   * action: data-action of the points (they are buttons); on: index of the comparable shown. */
  function html(m, o) {
    return `<div class="vp" style="--up:${m.above};--down:${m.below}"><div class="vp-in" role="group" aria-label="${esc(o.label)}">`
      + m.ticks.map((t) => `<i class="vp-grid" style="left:${at(t.x)}"></i>`).join('')
      + `<i class="vp-band" style="left:${at(m.low.x)};width:${at(m.high.x - m.low.x)}"></i><i class="vp-line" style="left:${at(m.value.x)}"></i>`
      + m.points.map((p) => `<button type="button" class="vp-dot${o.on === p.i ? ' on' : ''}" data-action="${esc(o.action)}" data-i="${p.i}" style="left:${at(p.x)};--l:${p.lane}" aria-pressed="${o.on === p.i}" aria-label="${esc(o.name(p))}" title="${esc(o.name(p))}">${esc(p.id)}</button>`).join('')
      + `</div>${axis(m.ticks, o.money, o.letters || 1)}</div>`;
  }

  // The values of the simulation (engine.js robustness): a bar for each group of near values, the band of eight in ten, the value.
  function spread(mc, value) {
    const bins = mc.hist.filter((b) => b.count);
    let min = Math.min(bins[0].x0, value, mc.p10);
    let max = Math.max(bins[bins.length - 1].x1, value, mc.p90);
    const room = Math.max((max - min) * 0.04, value * 0.001);
    min -= room; max += room;
    const x = (v) => ((v - min) / (max - min)) * 100;
    const most = Math.max(...bins.map((b) => b.count));
    let ticks = ticksIn(min, max);
    if (ticks.length > 4) ticks = ticks.filter((v, i) => i % 2 === 0);
    return { value: { v: value, x: x(value) }, low: { v: mc.p10, x: x(mc.p10) }, high: { v: mc.p90, x: x(mc.p90) },
      bars: bins.map((b) => ({ a: b.x0, b: b.x1, count: b.count, x: x(b.x0), w: x(b.x1) - x(b.x0), h: (b.count / most) * 100, in: (b.x0 + b.x1) / 2 >= mc.p10 && (b.x0 + b.x1) / 2 <= mc.p90 })),
      ticks: ticks.map((v) => ({ v, x: x(v) })) };
  }
  // o: money(v); label: what the drawing says, for who does not see it.
  function spreadHtml(m, o) {
    const now = o.money(m.value.v);
    const top = place(m.value.x, now, o.letters || 1);
    return `<div class="vp vp-bars"><div class="vp-top" aria-hidden="true"><b class="vp-tick${top.side}" style="left:${at(top.x)}">${esc(now)}</b></div>`
      + `<div class="vp-in" role="img" aria-label="${esc(o.label)}">${m.ticks.map((t) => `<i class="vp-grid" style="left:${at(t.x)}"></i>`).join('')}`
      + `<i class="vp-band" style="left:${at(m.low.x)};width:${at(m.high.x - m.low.x)}"></i>`
      + m.bars.map((b) => `<i class="vp-bar${b.in ? ' in' : ''}" style="left:${at(b.x)};width:${at(b.w)};height:${at(b.h)}" title="${esc(`${o.money(b.a)} – ${o.money(b.b)} · ${b.count}`)}"></i>`).join('')
      + `<i class="vp-line" style="left:${at(m.value.x)}"></i></div>${axis(m.ticks, o.money, o.letters || 1)}</div>`;
  }
  // loo: [{ id, delta }]; o: percent(delta), name(item). The line in the middle is the value with all the comparables.
  function withoutHtml(loo, o) {
    const most = Math.max(0.005, ...loo.map((l) => Math.abs(l.delta)));
    return `<ul class="wo">${loo.map((l) => {
      const w = (Math.abs(l.delta) / most) * 50;
      return `<li title="${esc(o.name(l))}"><b>${esc(l.id)}</b><span class="wo-in" aria-hidden="true">${w > 0.4 ? `<i class="wo-bar${l.delta < 0 ? ' less' : ''}" style="width:${at(w)}"></i>` : ''}</span><span class="wo-n">${esc(o.percent(l.delta))}</span></li>`;
    }).join('')}</ul>`;
  }

  return { model, html, spread, spreadHtml, withoutHtml };
});
