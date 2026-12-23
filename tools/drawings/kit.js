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
// The pieces that all the drawings of the documents share: the paper and the ink of the app, its letters with their real widths,
// boxes, arrows, icons and the arch of Valesta. A text that does not fit its place is an error, not a surprise on the page.
'use strict';
const FONTS = require('./fonts.json');

// The colours of docs/design-system.md: light on paper, dark on the ground of the dark theme.
const THEMES = {
  light: { ground: '#FFFDFA', edge: '#E1D8CB', text: '#27221D', soft: '#4D4640', muted: '#665F58', line: '#898077', box: '#F7EFE2', boxEdge: '#E1D8CB',
    accent: '#8B5535', accentSoft: '#F6E6DA', onAccent: '#FFFDFA', stone: '#0B4F47', onStone: '#FFFFFF', key: '#12A37F', keyText: '#0E5A4E', ai: '#794D80', aiSoft: '#F8F1F7', aiEdge: '#DECBE0', ok: '#576B4C', okSoft: '#EAF0E4' },
  dark: { ground: '#25201B', edge: '#403933', text: '#F0E9D9', soft: '#D5CDC0', muted: '#A99F91', line: '#7D766D', box: '#2F2923', boxEdge: '#443C35',
    accent: '#DA966C', accentSoft: '#3C291D', onAccent: '#1C1814', stone: '#F0E9D9', onStone: '#25201B', key: '#5BE3B0', keyText: '#7AC8B4', ai: '#C8A1CE', aiSoft: '#312833', aiEdge: '#554358', ok: '#90A87E', okSoft: '#2C3226' },
};

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const r1 = (x) => Math.round(x * 10) / 10;

// ---------- letters ----------
// plain and strong: Inter; title and turn (the words that a title leans on): Literata.
const FACES = { plain: ['Inter', 'normal', 400], strong: ['Inter', 'normal', 600], title: ['Literata', 'normal', 600], turn: ['Literata', 'italic', 500] };
const face = (name) => FONTS.find((f) => f.family === FACES[name][0] && f.style === FACES[name][1] && f.weight === FACES[name][2]);
const SMALLEST = 15.5; // of 680: on a phone the drawing is half as large
function width(s, size, name) {
  const { widths } = face(name || 'plain');
  return Array.from(String(s).replace(/\u00a0/g, ' ')).reduce((sum, c) => {
    if (widths[c] === undefined) throw new Error(`the letters of the drawings have no «${c}» (in «${s}»): tools/drawings/fonts.py`);
    return sum + widths[c];
  }, 0) * size;
}
// o: size, face, fill, anchor (start, middle, end), max (the room that it has)
function text(x, y, s, o) {
  const { size, face: name = 'plain', fill, anchor = 'start', max } = o;
  if (size < SMALLEST) throw new Error(`«${s}»: ${size} is too small for a phone`);
  const w = width(s, size, name);
  if (max && w > max) throw new Error(`«${s}» is ${Math.ceil(w)} wide, its place is ${Math.floor(max)}`);
  return `<text class="${name}" x="${r1(x)}" y="${r1(y)}" font-size="${size}" fill="${fill}"${anchor === 'start' ? '' : ` text-anchor="${anchor}"`}>${esc(s).replace(/\u00a0/g, ' ')}</text>`;
}
// The words in lines that fit the room (a no-break space keeps two together); the last line never has one short word alone when the one before can give one.
function wrap(s, size, name, max) {
  const lines = [];
  for (const word of String(s).split(' ')) {
    const last = lines.length - 1;
    if (last >= 0 && width(`${lines[last]} ${word}`, size, name) <= max) lines[last] += ` ${word}`; else lines.push(word);
  }
  const [before, end] = lines.slice(-2);
  if (end && !end.includes(' ') && end.length < 7 && before.includes(' ')) {
    const at = before.lastIndexOf(' ');
    lines.splice(-2, 2, before.slice(0, at), `${before.slice(at + 1)} ${end}`);
  }
  return lines;
}
// Several lines from y down; lead: from one line to the next. Gives { body, height, lines }.
function lines(x, y, s, o) {
  const lead = o.lead || o.size * 1.32;
  const all = wrap(s, o.size, o.face, o.max);
  if (o.most && all.length > o.most) throw new Error(`«${s}» needs ${all.length} lines, there is room for ${o.most}`);
  return { body: all.map((l, i) => text(x, y + i * lead, l, o)).join(''), height: all.length * lead, lines: all.length };
}
// A title: the first words, then the ones that it leans on, in the ink of the accent.
function title(C, x, y, [first, turn], size = 27) {
  return `<text x="${x}" y="${y}" font-size="${size}" letter-spacing="-.3"><tspan class="title" fill="${C.text}">${esc(first)} </tspan><tspan class="turn" fill="${C.accent}">${esc(turn)}</tspan></text>`;
}

// ---------- shapes ----------
const box = (C, x, y, w, h, o = {}) => `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}" rx="${o.r === undefined ? 10 : o.r}" fill="${o.fill || C.box}" stroke="${o.edge || C.boxEdge}" stroke-width="${o.stroke || 1.5}"${o.dash ? ' stroke-dasharray="6 5"' : ''}/>`;
// A way with its arrow at the end; both: also at the beginning.
const way = (C, d, o = {}) => `<path d="${d}" fill="none" stroke="${o.ink || C.line}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"${o.dash ? ' stroke-dasharray="1 6"' : ''}${o.plain ? '' : ` marker-end="url(#${o.head || 'arrow'})"`}${o.both ? ` marker-start="url(#${o.head || 'arrow'})"` : ''}/>`;
const head = (id, ink) => `<marker id="${id}" viewBox="0 0 12 12" refX="9" refY="6" markerWidth="12" markerHeight="12" markerUnits="userSpaceOnUse" orient="auto-start-reverse"><path d="M3 1.5L9 6L3 10.5" fill="none" stroke="${ink}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></marker>`;
const dot = (C, x, y, s, o = {}) => `<circle cx="${r1(x)}" cy="${r1(y)}" r="${o.r || 13}" fill="${o.fill || C.accent}"/>${text(x, y + 5.7, s, { size: 16, face: 'strong', fill: o.ink || C.onAccent, anchor: 'middle' })}`;

// ---------- the arch ----------
// The symbol of Valesta (brand/valesta-symbol.svg), each half in three stones: [left foot, left, left high, right foot, right, right high,
// keystone], with the middle of each one. The keystone is the value: it holds the stones, and it stands on them.
const [CX, CY, OUT, IN, JOINT] = [128, 146, 94, 54, 7];
function stones(x, y, k) {
  const at = (px, py) => [x + px * k, y + py * k];
  const P = (px, py) => at(px, py).map(r1).join(' ');
  // where a line with the slope of the side of the keystone (or a line from the middle, moved by half a joint) meets a circle
  const meet = (r, a, shift) => { // the line at the angle a from the middle, moved by shift
    const [dx, dy] = [Math.cos(a), -Math.sin(a)];
    const [nx, ny] = [-dy, dx]; // to one side
    const along = Math.sqrt(r * r - shift * shift);
    return [CX + dx * along + nx * shift, CY + dy * along + ny * shift];
  };
  const cut = Math.PI * (180 - 36) / 180; // between the two stones of the arch
  const [o1, i1] = [meet(OUT, cut, -JOINT / 2), meet(IN, cut, -JOINT / 2)];
  const [o2, i2] = [meet(OUT, cut, JOINT / 2), meet(IN, cut, JOINT / 2)];
  const mirror = ([px, py]) => [2 * CX - px, py];
  const half = (m, sweep) => [
    `M${P(...m([34, 153]))}L${P(...m([74, 153]))}L${P(...m([74, 212]))}L${P(...m([34, 212]))}Z`,
    `M${P(...m([34, 146]))}A${r1(OUT * k)} ${r1(OUT * k)} 0 0 ${sweep} ${P(...m(o1))}L${P(...m(i1))}A${r1(IN * k)} ${r1(IN * k)} 0 0 ${1 - sweep} ${P(...m([74, 146]))}Z`,
    `M${P(...m(o2))}A${r1(OUT * k)} ${r1(OUT * k)} 0 0 ${sweep} ${P(...m([95.98, 57.62]))}L${P(...m([114.09, 93.82]))}A${r1(IN * k)} ${r1(IN * k)} 0 0 ${1 - sweep} ${P(...m(i2))}Z`,
  ];
  const mid = (deg) => [CX + Math.cos(Math.PI * deg / 180) * (OUT + IN) / 2, CY - Math.sin(Math.PI * deg / 180) * (OUT + IN) / 2];
  const middles = [[54, 182.5], mid(160), mid(125)];
  return {
    d: [...half((p) => p, 1), ...half(mirror, 0), `M${P(96, 42)}L${P(160, 42)}L${P(128, 106)}Z`],
    mid: [...middles, ...middles.map(mirror), [128, 62]].map((p) => at(...p)),
    at,
  };
}

// ---------- the picture ----------
// { w, h, title, desc, body } → the file, with the letters that it uses. o.id: goes before the names inside it, when several drawings are in
// one page; o.fonts false: that page has the letters.
function picture(C, p, o = {}) {
  const id = o.id ? `${o.id}-` : '';
  const used = o.fonts === false ? [] : Object.keys(FACES).filter((f) => new RegExp(`class="${f}"`).test(p.body));
  const css = used.map((f) => { const x = face(f); return `@font-face{font-family:'V ${x.family}';font-style:${x.style};font-weight:${x.weight};src:url(data:font/woff2;base64,${x.woff2}) format('woff2')}`; }).join('')
    + used.map((f) => `.${f}{font-family:'V ${FACES[f][0]}',${FACES[f][0] === 'Inter' ? "Inter,'Segoe UI','Helvetica Neue',Arial,sans-serif" : "Literata,Georgia,'Times New Roman',serif"};font-style:${FACES[f][1]};font-weight:${FACES[f][2]}}`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${p.w} ${p.h}" width="${p.w}" height="${p.h}" role="img" aria-labelledby="${id}t ${id}d">`
    + `<title id="${id}t">${esc(p.title)}</title><desc id="${id}d">${esc(p.desc)}</desc>${css ? `<style>${css}</style>` : ''}<defs>${[['arrow', C.line], ['arrow-accent', C.accent], ['arrow-ai', C.ai], ['arrow-ok', C.ok]].map(([n, ink]) => head(id + n, ink)).join('')}</defs>`
    + `<rect x=".75" y=".75" width="${p.w - 1.5}" height="${p.h - 1.5}" rx="16" fill="${C.ground}" stroke="${C.edge}" stroke-width="1.5"/>${id ? p.body.replace(/url\(#/g, `url(#${id}`) : p.body}</svg>\n`;
}

module.exports = { THEMES, FACES, SMALLEST, esc, r1, width, wrap, text, lines, title, box, way, dot, stones, picture };
