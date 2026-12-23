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
// The figures of the paper, as SVG, with the kit of the drawings of the documents (tools/drawings/kit.js): the same paper, ink and letters,
// and no text too small for a phone. Every number is computed by the engine on the demo valuation (the example of section 6), with the seed
// of the report, so the figures cannot drift from the tables.
'use strict';
const path = require('path');
const MCA = require(path.join(__dirname, '..', '..', 'src', 'js', 'engine.js'));
const DEFAULT_STATE = require(path.join(__dirname, '..', '..', 'src', 'js', 'data.js'));
const { THEMES, r1, width, text, lines, box, way, dot, picture } = require('../drawings/kit.js');

const C = THEMES.light; // a page of paper, also in a dark theme
const W = 680;
const M = 24;
const T = { size: 17.5, face: 'strong', fill: C.text }; // the name of a thing
const N = { size: 15.5, fill: C.muted }; // what it is, in a few words
const DASH = 'stroke-dasharray="6 5"';

// decimal rounding (0.70975 → 0.7098), as in the tables of the paper
const rnd = (x, d) => Math.sign(x) * Math.round(Math.abs(x) * 10 ** d + 1e-7) / 10 ** d;
function num(x, d, lang) {
  const s = rnd(x, d).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }).replace('-', '−');
  return lang === 'it' ? s.replace(/[.,]/g, (c) => (c === ',' ? '.' : ',')) : s;
}
const pct = (x, d, lang) => num(x * 100, d, lang) + '%';
const signed = (x, d, lang) => (x > 0 ? '+' : '') + pct(x, d, lang);

const path_ = (d, ink, w, more = '') => `<path d="${d}" fill="none" stroke="${ink}" stroke-width="${w}"${more ? ` ${more}` : ''}/>`;
const circle = (x, y, r, fill, ink, w) => `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" fill="${fill}"${ink ? ` stroke="${ink}" stroke-width="${w}"` : ''}/>`;
const rect = (x, y, w, h, fill, more = '') => `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}" fill="${fill}"${more ? ` ${more}` : ''}/>`;
// A label on the ground of the page, so that a line behind it does not cross the words.
function tag(x, y, s, o) {
  const w = width(s, o.size, o.face);
  const left = x - (o.anchor === 'middle' ? w / 2 : o.anchor === 'end' ? w : 0);
  return rect(left - 4, y - o.size * 0.86, w + 8, o.size * 1.16, C.ground) + text(x, y, s, o);
}
// Words with the symbol p and its small h: [before, after].
function withPh(x, y, [before, after], o) {
  const at = x + width(before, o.size);
  return text(x, y, before, o) + `<text class="plain" x="${r1(at + 0.5)}" y="${r1(y + 4)}" font-size="11" fill="${o.fill}">h</text>` + text(at + 12, y, after, { ...o, max: o.max - (at + 12 - x) });
}

const L = {
  it: {
    steps: [
      ['Comparabili', 'prezzi, superfici, date e fonti', '§ 3.1', ''],
      ['Depurazione', 'trattativa, tempo e pertinenze', '§ 3.2', 'eq. (1)–(2)'],
      ['Prezzi unitari', 'sulla base di superficie scelta', '§ 3.3', 'eq. (3)'],
      ['Omogeneizzazione', 'coefficienti su cinque livelli', '§ 3.4', 'eq. (4)–(5)'],
      ['Pesi', 'affidabilità e somiglianza', '§ 3.5', 'eq. (6)'],
      ['Stimatore', 'media ponderata o altri tre', '§ 3.6', 'eq. (7)'],
      ['Intervallo di confidenza', 'della stima', '§ 3.7', 'eq. (8)–(10)'],
      ['Valore di mercato', 'pertinenze, detrazioni, arrotondato', '§ 3.8', 'eq. (12)'],
    ],
    side: [
      ['Incertezza del giudizio', 'un comparabile escluso alla volta (§ 4.1) e simulazione Monte Carlo (§ 4.2, eq. (13))'],
      ['Altri approcci', 'reddito, costo e residuale, riconciliati con i pesi del valutatore (§ 5)'],
    ],
    f1: ['Le fasi del metodo', 'Schema in otto passi: comparabili, depurazione dei prezzi, prezzi unitari, omogeneizzazione, pesi, stimatore, '
      + 'intervallo di confidenza della stima e valore di mercato; a valle, l’analisi dell’incertezza dovuta al giudizio e gli altri approcci con la riconciliazione.'],
    f2: { title: 'Prezzi unitari prima e dopo l’omogeneizzazione', raw: 'prezzo unitario p', done: ['omogeneizzato p', '(area: il peso w)'],
      mean: 'media ponderata p* = ', ci: 'intervallo di confidenza all’80%: ', short: 'intervallo 80%: ', axis: 'euro al metro quadrato' },
    f3: { title: 'Somiglianza e aggiustamento lordo', g: 'aggiustamento lordo G', s: 'somiglianza s', rule: 's = max(0,2; 1 − G)', flagged: 'segnalati: G > 0,35', floor: 'minimo 0,2' },
    f4: { title: 'Il valore e le misure dell’incertezza', mc: ['Monte Carlo', '600 valori simulati'], loo: ['Un comparabile', 'escluso alla volta'],
      ci: 'Intervallo di confidenza', range: 'Monte Carlo, P10–P90', pred: 'Intervallo di previsione, eq. (11)', axis: 'euro' },
    sep: ', ',
  },
  en: {
    steps: [
      ['Comparables', 'prices, areas, dates and sources', '§ 3.1', ''],
      ['Price cleansing', 'negotiation, time and annexes', '§ 3.2', 'eq. (1)–(2)'],
      ['Unit prices', 'on the chosen area basis', '§ 3.3', 'eq. (3)'],
      ['Homogenisation', 'coefficients on a five-level scale', '§ 3.4', 'eq. (4)–(5)'],
      ['Weights', 'source reliability and similarity', '§ 3.5', 'eq. (6)'],
      ['Estimator', 'weighted mean or three others', '§ 3.6', 'eq. (7)'],
      ['Confidence interval', 'of the estimate', '§ 3.7', 'eq. (8)–(10)'],
      ['Market value', 'annexes, deductions and rounding', '§ 3.8', 'eq. (12)'],
    ],
    side: [
      ['Uncertainty of judgement', 'leave-one-out analysis (§ 4.1) and Monte Carlo simulation (§ 4.2, eq. (13))'],
      ['Other approaches', 'income, cost and residual, reconciled with the valuer’s weights (§ 5)'],
    ],
    f1: ['The steps of the method', 'Eight-step diagram: comparables, cleansing of prices, unit prices, homogenisation, weights, estimator, confidence '
      + 'interval of the estimate and market value; downstream, the analysis of the uncertainty due to judgement and the other approaches with the reconciliation.'],
    f2: { title: 'Unit prices before and after homogenisation', raw: 'unit price p', done: ['homogenised p', '(area: the weight w)'],
      mean: 'weighted mean p* = ', ci: '80% confidence interval: ', short: '80% interval: ', axis: 'euros per square metre' },
    f3: { title: 'Similarity and gross adjustment', g: 'gross adjustment G', s: 'similarity s', rule: 's = max(0.2, 1 − G)', flagged: 'flagged: G > 0.35', floor: 'floor 0.2' },
    f4: { title: 'The value and the measures of uncertainty', mc: ['Monte Carlo', '600 simulated values'], loo: ['Leave-one-out'],
      ci: 'Confidence interval', range: 'Monte Carlo, P10–P90', pred: 'Prediction interval, eq. (11)', axis: 'euros' },
    sep: ', ',
  },
};

function demo() {
  const s = JSON.parse(JSON.stringify(DEFAULT_STATE));
  const r = MCA.compute(s);
  const rob = MCA.robustness(s, { n: 600, seed: 20261122 });
  const step = MCA.roundingStep(s.settings);
  const value = (p) => Math.round((p * r.refArea + r.annexValue - (r.deductions || 0)) / step) * step;
  const h = r.stats.tCrit * r.stats.stdWeighted * Math.sqrt(1 + 1 / r.stats.nEff);   // equation (11)
  return { r, rob, used: r.comps.filter((c) => c.include), pred: [value(r.unitValue - h), value(r.unitValue + h)] };
}

// Figure 1: the steps of the method, two in each row.
function fig1(lang) {
  const { steps, side, f1 } = L[lang];
  const [w, h, gap, down] = [301, 96, 30, 30];
  const xs = [M, M + w + gap];
  const y0 = M;
  let b = '';
  steps.forEach(([name, what, section, eq], i) => {
    const x = xs[i % 2];
    const y = y0 + Math.floor(i / 2) * (h + down);
    b += box(C, x, y, w, h) + dot(C, x + 27, y + 27, String(i + 1), { fill: C.stone, ink: C.onStone });
    b += text(x + 50, y + 33, section, { ...N, face: 'strong', fill: C.accent });
    if (eq) b += text(x + w - 16, y + 33, eq, { ...N, anchor: 'end' });
    b += text(x + 16, y + 61, name, { ...T, max: w - 32 }) + text(x + 16, y + 82, what, { ...N, max: w - 32 });
    if (i % 2 === 0) b += way(C, `M${x + w + 5} ${y + h / 2}H${x + w + gap - 6}`);
    else if (i < 7) b += way(C, `M${x + w / 2} ${y + h + 3}v3q0 6 -6 6H${xs[0] + w / 2 + 6}q-6 0 -6 6v5`);
  });
  const y = y0 + 4 * (h + down) + 8;
  const from = y - down - 8;
  b += way(C, `M${xs[1] + w / 2} ${from + 3}V${y - 6}`, { dash: true });
  b += way(C, `M${xs[1] + w / 2} ${from + 16}H${xs[0] + w / 2 + 7}q-7 0 -7 7V${y - 6}`, { dash: true });
  side.forEach(([name, what], i) => {
    b += box(C, xs[i], y, w, 118, { fill: C.ground, edge: C.line, dash: true });
    b += text(xs[i] + 16, y + 29, name, { ...T, fill: C.keyText, max: w - 32 }) + lines(xs[i] + 16, y + 51, what, { ...N, max: w - 32, most: 3 }).body;
  });
  return { title: f1[0], desc: f1[1], body: b, w: W, h: y + 118 + M };
}

// Figure 2: unit prices before and after homogenisation, with the weighted mean and the confidence interval.
function fig2(lang, D) {
  const F = L[lang].f2;
  const { r, used } = D;
  const st = r.stats;
  const [lo, hi] = [3000, 5250];
  const X = (v) => 66 + ((v - lo) / (hi - lo)) * 508;
  const [y0, dy] = [134, 40];
  const yEnd = y0 + dy * (used.length - 1);
  const wmax = Math.max(...used.map((c) => c.weight));
  const [k1, k2] = [M + 11, 316];
  // the signs
  let b = circle(k1, 33, 6, C.ground, C.muted, 2) + text(k1 + 20, 38.5, F.raw, N);
  b += circle(k2, 33, 9, C.stone) + withPh(k2 + 20, 38.5, F.done, { ...N, max: W - M - k2 - 20 });
  b += path_(`M${k1 - 11} 61H${k1 + 11}`, C.keyText, 2.4, DASH) + text(k1 + 20, 66.5, F.mean + num(r.unitValue, 2, lang), { ...N, max: k2 - k1 - 36 });
  b += rect(k2 - 11, 52, 22, 17, C.key, 'fill-opacity=".22"') + text(k2 + 20, 66.5, F.short + num(st.ciLow, 2, lang) + ' – ' + num(st.ciHigh, 2, lang), { ...N, max: W - M - k2 - 20 });
  // the interval, the ticks, the mean
  b += rect(X(st.ciLow), y0 - 24, X(st.ciHigh) - X(st.ciLow), yEnd - y0 + 48, C.key, 'fill-opacity=".2"');
  for (let v = lo; v <= 5000; v += 500) b += path_(`M${r1(X(v))} ${y0 - 20}V${yEnd + 24}`, C.edge, 1) + text(X(v), yEnd + 46, num(v, 0, lang), { ...N, anchor: 'middle' });
  b += path_(`M${X(lo)} ${yEnd + 24}H${X(hi)}`, C.line, 1.5) + text((X(lo) + X(hi)) / 2, yEnd + 72, F.axis, { ...N, anchor: 'middle' });
  b += path_(`M${r1(X(r.unitValue))} ${y0 - 28}V${yEnd + 24}`, C.keyText, 2.4, DASH);
  b += text(W - M, y0 - 30, 'w', { ...N, face: 'strong', anchor: 'end' });
  used.forEach((c, i) => {
    const y = y0 + i * dy;
    b += text(M, y + 6, c.id, { ...T, size: 16 });
    b += path_(`M${r1(X(c.unitBase))} ${y}H${r1(X(c.unitHomog))}`, C.muted, 1.8);
    b += circle(X(c.unitBase), y, 6, C.ground, C.muted, 2) + circle(X(c.unitHomog), y, 12 * Math.sqrt(c.weight / wmax), C.stone);
    b += text(W - M, y + 5.5, num(c.weight, 4, lang), { ...N, anchor: 'end' });
  });
  const desc = used.map((c) => `${c.id}: p ${num(c.unitBase, 2, lang)}, pₕ ${num(c.unitHomog, 2, lang)}, w ${num(c.weight, 4, lang)}`).join('; ')
    + `; ${F.mean}${num(r.unitValue, 2, lang)}; ${F.ci}${num(st.ciLow, 2, lang)} – ${num(st.ciHigh, 2, lang)}.`;
  return { title: F.title, desc, body: b, w: W, h: yEnd + 72 + M };
}

// Figure 3: similarity as a function of the gross adjustment, equation (6), with the comparables of the example.
function fig3(lang, D) {
  const F = L[lang].f3;
  const X = (g) => 66 + g * 590;
  const Y = (s) => 342 - s * 270;
  let b = rect(X(0.35), Y(1.06), X(1) - X(0.35), Y(0) - Y(1.06), C.accentSoft, 'fill-opacity=".6"');
  b += text(X(1) - 12, Y(0.9) + 5, F.flagged, { ...N, fill: C.soft, anchor: 'end' });
  b += text(M, 36, F.s, N) + text((X(0) + X(1)) / 2, Y(0) + 52, F.g, { ...N, anchor: 'middle' });
  for (let k = 0; k <= 5; k++) {
    const v = k / 5;
    b += path_(`M${X(0)} ${r1(Y(v))}H${X(1)}`, k ? C.edge : C.line, k ? 1 : 1.5);
    b += text(X(0) - 10, Y(v) + 5.5, num(v, k ? 1 : 0, lang), { ...N, anchor: 'end' });
    b += text(X(v) - (k === 5 ? 6 : 0), Y(0) + 25, num(v, k ? 1 : 0, lang), { ...N, anchor: 'middle' });
  }
  b += `<polyline points="${X(0)},${Y(1)} ${r1(X(0.8))},${r1(Y(0.2))} ${X(1)},${r1(Y(0.2))}" fill="none" stroke="${C.stone}" stroke-width="3" stroke-linejoin="round"/>`;
  b += text(X(0.6), Y(0.42) - 4, F.rule, { ...T, size: 16.5, fill: C.keyText }) + text(X(0.9), Y(0.2) - 12, F.floor, { ...N, fill: C.keyText, anchor: 'middle' });
  const points = D.used.map((c) => ({ id: c.id, g: c.grossAdj, s: Math.max(0.2, 1 - c.grossAdj) })).sort((p, q) => p.g - q.g);
  const free = []; // where a name stands on the limit, the limit leaves it its place
  points.forEach((p, k) => {
    const [x, y, far] = [X(p.g), Y(p.s), p.g > 0.35];
    b += circle(x, y, 7.5, far ? C.ground : C.key, far ? C.accent : C.ground, far ? 2.6 : 1.6);
    b += k % 2 ? text(x - 9, y + 24, p.id, { ...T, size: 16, anchor: 'end' }) : text(x + 9, y - 12, p.id, { ...T, size: 16 });
    if (!(k % 2) && x < X(0.35) && x + 13 + width(p.id, 16, 'strong') > X(0.35)) free.push([y - 28, y - 8]);
  });
  const ends = [Y(1.06), ...free.flat(), Y(0)];
  for (let i = 0; i < ends.length; i += 2) b += path_(`M${r1(X(0.35))} ${r1(ends[i])}V${r1(ends[i + 1])}`, C.accent, 1.6, DASH);
  const small = (v) => num(v, 3, lang).replace(/0$/, '');
  return { title: F.title, desc: `${F.rule}. ${points.map((p) => `${p.id}: G ${small(p.g)}, s ${small(p.s)}`).join('; ')}.`, body: b, w: W, h: Y(0) + 52 + M };
}

// Figure 4: the value with the measures of section 4.3 on one axis.
function fig4(lang, D) {
  const F = L[lang].f4;
  const { r, rob, pred } = D;
  const mc = rob.mc;
  const [lo, hi] = [430000, 610000];
  const X = (v) => M + ((v - lo) / (hi - lo)) * (W - 2 * M);
  const V = (v) => num(v, 0, lang);
  const [base, one, first, row] = [150, 206, 278, 62];
  const end = first + 2 * row + 62;
  let b = '';
  for (let v = 440000; v <= 600000; v += 40000) b += path_(`M${r1(X(v))} 24V${end}`, C.edge, 1) + text(X(v), end + 22, V(v), { ...N, anchor: 'middle' });
  b += path_(`M${M} ${end}H${W - M}`, C.line, 1.5) + text(W / 2, end + 48, F.axis, { ...N, anchor: 'middle' });
  b += path_(`M${r1(X(r.total))} 58V${end}`, C.keyText, 2.4); // the value, under the labels
  // the simulated values
  const most = Math.max(...mc.hist.map((x) => x.count));
  mc.hist.forEach((x) => { const t = (x.count / most) * 88; b += rect(X(x.x0), base - t, X(x.x1) - X(x.x0), t, C.key, `fill-opacity=".5" stroke="${C.ground}" stroke-width="1"`); });
  b += path_(`M${r1(X(mc.hist[0].x0))} ${base}H${r1(X(mc.hist[mc.hist.length - 1].x1))}`, C.muted, 1.2);
  for (const p of [mc.p10, mc.p90]) b += path_(`M${r1(X(p))} 62V${base}`, C.keyText, 1.6, 'stroke-dasharray="4 4"');
  b += path_(`M${r1(X(mc.p50))} 42V${base}`, C.keyText, 1.4);
  const mark = { size: 15.5, fill: C.keyText };
  b += tag(X(mc.p50), 36, `P50 ${V(mc.p50)}`, { ...mark, anchor: 'middle' }) + tag(X(mc.p10) - 7, 72, `P10 ${V(mc.p10)}`, { ...mark, anchor: 'end' }) + tag(X(mc.p90) + 7, 72, `P90 ${V(mc.p90)}`, mark);
  const label = (y, [name, what]) => { b += tag(M, y, name, T); if (what) b += tag(M, y + 21, what, N); };
  label(108, F.mc);
  // the value without each comparable, the labels together where they would touch
  const loo = rob.loo.map((l) => ({ id: l.id, v: l.total })).sort((p, q) => p.v - q.v);
  const groups = [];
  loo.forEach((p) => { const g = groups[groups.length - 1]; if (g && X(p.v) - X(g[g.length - 1].v) < 14) g.push(p); else groups.push([p]); });
  const names = groups.map((g, k) => { const s = g.map((p) => p.id).join(L[lang].sep); return { s, w: width(s, 15.5, 'strong'), x: g.reduce((sum, p) => sum + X(p.v), 0) / g.length, y: k % 2 ? one + 31 : one - 17 }; });
  for (let k = names.length - 3; k >= 0; k--) names[k].x = Math.min(names[k].x, names[k + 2].x - (names[k].w + names[k + 2].w) / 2 - 12); // one above, one below
  names.forEach((n) => { b += tag(n.x, n.y, n.s, { ...T, size: 15.5, anchor: 'middle' }); });
  groups.forEach((g) => {
    const same = {};
    g.forEach((p) => { const n = (same[p.v] = (same[p.v] || 0) + 1); b += circle(X(p.v), one + (n - 1) * 11 - (g.filter((q) => q.v === p.v).length - 1) * 5.5, 6, C.stone, C.ground, 1.4); });
  });
  label(F.loo[1] ? one - 4 : one + 6, F.loo);
  // the intervals: the name and the two ends above the bar
  const bar = (i, name, from, to, fill, more) => {
    const y = first + i * row;
    b += tag(M, y, name, { ...T, size: 16.5 }) + tag(W - M, y, `${V(from)} – ${V(to)}`, { ...N, fill: C.soft, anchor: 'end' });
    b += `<rect x="${r1(X(from))}" y="${y + 12}" width="${r1(X(to) - X(from))}" height="15" rx="4" fill="${fill}"${more || ''}/>`;
  };
  const half = (from, to) => `±${pct((to - from) / 2 / r.total, 1, lang)}`;
  bar(0, `${F.ci}, ${half(r.rangeLow, r.rangeHigh)}`, r.rangeLow, r.rangeHigh, C.stone);
  bar(1, `${F.range}, h = ${pct((mc.p90 - mc.p10) / 2 / r.total, 2, lang)}`, mc.p10, mc.p90, C.key);
  bar(2, `${F.pred}, ${half(pred[0], pred[1])}`, pred[0], pred[1], C.okSoft, ` stroke="${C.stone}" stroke-width="1.6"`);
  b += tag(X(r.total), end - 12, `V = ${V(r.total)}`, { ...T, size: 17, fill: C.keyText, anchor: 'middle' });
  const desc = `V = ${V(r.total)}; P10 ${V(mc.p10)}, P50 ${V(mc.p50)}, P90 ${V(mc.p90)}; `
    + rob.loo.map((l) => `${l.id} ${V(l.total)} (${signed(l.delta, 2, lang)})`).join(', ')
    + `; ${F.ci} ${V(r.rangeLow)} – ${V(r.rangeHigh)}; ${F.pred} ${V(pred[0])} – ${V(pred[1])}.`;
  return { title: F.title, desc, body: b, w: W, h: end + 48 + M };
}

// figures('it') → [{ n, file, title, desc, svg, own }]. svg: for the page of the paper, that has the letters; own: the file for GitHub, that carries its own.
function figures(lang) {
  if (!L[lang]) throw new Error(`figures: no texts for ${lang}`);
  const D = demo();
  return [fig1(lang), fig2(lang, D), fig3(lang, D), fig4(lang, D)].map((f, k) => ({
    n: k + 1, file: `fig-${k + 1}.${lang}.svg`, title: f.title, desc: f.desc, svg: picture(C, f, { id: `fig-${k + 1}`, fonts: false }).trim(), own: picture(C, f),
  }));
}

module.exports = { figures, num };
