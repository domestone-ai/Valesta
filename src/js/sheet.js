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

/* How tall a piece of the report is on its page, worked out from its HTML. The report is laid out also where there is no
 * browser (the assistants, the tests), and its pages have to be the same everywhere, so nothing here measures a screen: the
 * lines are counted from the characters, the drawings follow their proportions, and STYLE repeats the sizes, the margins
 * and the columns of src/css/report.css that make a height. It is an estimate, good to a few per cent: report.js decides
 * with it which short chapters share a page, and fitPages() takes care of the difference. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Sheet = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const PT = 25.4 / 72;                 // a point, in mm
  const PAGE = { width: 178, height: 260 };   // .pg-body
  // By class or tag. pt: size of the text; lh: leading; above, below: margins (sp: they follow the density); box: height of
  // the padding and the borders; side: their width; cell: the same height for each row of a table; cols: widths of the
  // columns, with their gap [between columns, between rows]; first: share of the first column of a table; stack: each span
  // has lines of its own; caps: capitals with room between them; min: never shorter; most: no more lines than these.
  const STYLE = {
    'sec-head': { box: 7.9, side: 16, above: 9, below: 5, sp: 1, pt: 18.5, lh: 1.1 }, 'sec-kicker': { skip: 1 }, 'sec-num': { skip: 1 }, 'sec-head--cont': { below: 4, pt: 13 },
    lead: { pt: 9.2, lh: 1.55 }, 'lead-sm': { pt: 8.4, below: 3 }, note: { pt: 6.8, lh: 1.4, above: 1.5 }, caption: { pt: 6.6, lh: 1.35, above: 1, below: 0 },
    p: { below: 2, sp: 1 }, h3: { pt: 9.2, above: 4.2, below: 1.8, sp: 1 }, h4: { pt: 8.2, below: 1.5 },
    tbl: { pt: 7.9, cell: 3 }, 'tbl--compact': { cell: 2.3 }, kv: { pt: 7.9, cell: 2.5, first: 0.4 }, sample: { pt: 7.2, cell: 3.2 }, matrix: { pt: 7, cell: 1.76 }, thead: { pt: 6.2, caps: 1.4 }, sub: { pt: 6.4 }, mz: { pt: 5.6 },
    callout: { pt: 7.8, lh: 1.45, above: 3.5, box: 5.6, side: 9 }, panel: { box: 7, side: 8.6, above: 5, sp: 1 }, figure: { above: 2.5, below: 1 }, figcaption: { pt: 6.7, above: 1.4 },
    bullets: { pt: 8.1, lh: 1.42, side: 5 }, li: { below: 0.8 }, jnotes: { cols: [1, 1], gap: [6, 2.2] }, jn: { pt: 7.2, lh: 1.36, side: 12 }, badge: { skip: 1 },
    'desc-top': { cols: [1.12, 1], gap: [7, 0] }, 'surf-grid': { cols: [1, 1], gap: [7, 0], above: 4.2, sp: 1 }, maps: { cols: [1.18, 1], gap: [5, 0], above: 3.5, below: 1 },
    feats: { cols: [1, 1], gap: [3, 1.5], pt: 7.9 }, 'mini-kpis': { cols: [1, 1, 1, 1], gap: [2, 0], above: 4, pt: 9.8, lh: 1.27, box: 4.4 }, 'seg-legend': { pt: 7.3 },
    'cat-box': { cols: [1, 1, 1], gap: [0, 0], pt: 7.1, box: 8.8 }, defs: { stack: 1 }, 'bullets--2col': { cols: [1, 1], gap: [7, 0] },
    sources: { pt: 6.9 }, refs: { first: 0.66 }, 'card-grid': { cols: [1, 1], gap: [3.4, 3.4] }, 'comp-card': { box: 7.3, side: 7.4, min: 76 }, header: { cols: [9, 47, 24], gap: [2, 0] }, 'cc-t': { stack: 1, pt: 8.3, lh: 1.2 },
    'cc-price': { pt: 8.8, lh: 2.13, above: 1.6 }, 'cc-data': { cols: [1, 1], gap: [4, 0.2], above: 1.6, pt: 6.8, box: 1.1 }, 'cc-desc': { pt: 6.8, lh: 1.35, above: 1.6, most: 8 },
    'cc-res': { pt: 6.7, lh: 2.02, above: 1.6, box: 2.6, side: 4.8 }, 'cc-res--ref': { pt: 6.4, lh: 1.32 }, footer: { pt: 6.1, above: 1.6, box: 1.3 },
  };
  const INLINE = /^(span|strong|b|em|i|a|sub|sup|br|img|small|cite|dt|dd)$/;
  const BLOCKS = /^(sub|mz|sec-kicker|sec-num)$/;   // spans that report.css shows as blocks

  // The HTML of the report as a tree; a drawing is a leaf with its proportions.
  function tree(html) {
    const top = { tag: 'div', cls: [], kids: [] };
    const open = [top];
    const re = /<svg\b([^>]*)>[\s\S]*?<\/svg>|<!--[\s\S]*?-->|<(\/?)([a-z]\w*)([^>]*)>|([^<]+)/g;
    for (let m = re.exec(html); m; m = re.exec(html)) {
      const [, svg, end, tag, attrs, text] = m;
      const parent = open[open.length - 1];
      if (svg != null) { const box = /viewBox="[-\d.]+ [-\d.]+ ([\d.]+) ([\d.]+)"/.exec(svg); parent.kids.push({ ratio: box ? box[2] / box[1] : 0 }); }
      else if (text != null) parent.kids.push({ text: text.replace(/&[a-z#\d]+;/g, 'x') });
      else if (tag && end) { if (open.length > 1) open.pop(); }
      else if (tag) {
        const node = { tag, cls: ((/class="([^"]*)"/.exec(attrs) || [])[1] || '').split(/\s+/).filter(Boolean), kids: [] };
        parent.kids.push(node);
        if (!/^(br|img|hr)$/.test(tag)) open.push(node);
      }
    }
    return top;
  }

  const styleOf = (node) => [node.tag].concat(node.cls || []).reduce((s, k) => Object.assign(s, STYLE[k]), {});
  const isInline = (node) => node.text != null || (INLINE.test(node.tag || '') && !node.cls.some((c) => BLOCKS.test(c)));
  // The room of a text, in letter sizes: a Chinese character takes a whole one, a Cyrillic one a little more than a Latin one.
  const wide = (text) => { let n = 0; for (const ch of text) n += ch >= '\u2e80' ? 1 : ch >= '\u0400' && ch < '\u0530' ? 0.51 : 0.48; return n; };
  const BREAK = '\v';
  const words = (node) => (node.text != null ? node.text : node.tag === 'br' ? BREAK : (node.kids || []).map(words).join(''));
  const sum = (list) => list.reduce((a, b) => a + b, 0);

  // o: ts (size of the text), sp (density of the margins), lh (leading).
  function height(html, o) {
    const { ts = 1, sp = 1, lh = 1.5 } = o || {};
    const line = (f) => f.pt * f.lh * PT * ts;
    const lines = (text, w, f) => sum(text.split(BREAK).map((part) => { const t = part.replace(/\s+/g, ' ').trim(); return t ? Math.ceil((wide(t) * f.pt * PT * ts * 1.04) / w) * line(f) : 0; }));
    // Boxes one under the other: two margins that meet count once, the larger.
    function flow(kids, w, f, stack) {
      let y = 0;
      let margin = null;
      let run = '';
      const put = (above, tall, below) => { y += (margin == null ? 0 : Math.max(margin, above)) + tall; margin = below; };
      const flush = () => { const t = lines(run, w, f); run = ''; if (t) put(0, t, 0); };
      kids.forEach((k) => {
        if (stack && k.tag === 'span') { flush(); put(1, lines(words(k), w, f), 0); return; }
        if (isInline(k)) { run += words(k); return; }
        flush();
        if (k.ratio != null) { put(0, w * k.ratio, 0); return; }
        const s = styleOf(k);
        if (s.skip) return;
        put((s.above || 0) * (s.sp ? sp : 1), tall(k, w, f, s), (s.below || 0) * (s.sp ? sp : 1));
      });
      flush();
      return y;
    }
    function tall(node, width, parent, s) {
      const f = { pt: s.pt || parent.pt, lh: s.lh || parent.lh };
      const w = width - (s.side || 0);
      if (node.tag === 'table') return (s.box || 0) + sum(node.kids.filter((k) => k.kids).map((part) => rows(part, w, f, s)));
      if (!s.cols) return Math.max(s.min || 0, (s.box || 0) + Math.min(flow(node.kids, w, f, s.stack), s.most ? s.most * line(f) : Infinity));
      // Columns: the tallest box of each row counts.
      const kids = node.kids.filter((k) => k.kids);
      const [gx, gy] = s.gap;
      const free = w - gx * (s.cols.length - 1);
      const list = [];
      kids.forEach((k, i) => { const c = i % s.cols.length; const t = tall(k, (free * s.cols[c]) / sum(s.cols), f, styleOf(k)) + (s.box || 0); const r = Math.floor(i / s.cols.length); list[r] = Math.max(list[r] || 0, t); });
      return sum(list) + gy * Math.max(0, list.length - 1);
    }
    // The rows of a table: each column has its share of the width, by its longest cell.
    function rows(part, w, parent, table) {
      const own = styleOf(part);
      const f = { pt: own.pt || parent.pt, lh: parent.lh };
      const list = part.kids.filter((k) => k.tag === 'tr').map((r) => r.kids.filter((k) => k.kids));
      const need = [];
      list.forEach((cells) => cells.forEach((c, i) => { need[i] = Math.max(need[i] || 0, wide(words(c)) * (own.caps || 1) * f.pt * PT * ts + 2.8); }));
      if (table.first && need.length > 1) need[0] = (sum(need.slice(1)) * table.first) / (1 - table.first);
      const share = w / (sum(need) || 1);
      return sum(list.map((cells) => (table.cell || 0) + Math.max(line(f), ...cells.map((c, i) => flow(c.kids, cells.length === 1 ? w - 2.8 : Math.max(8, need[i] * share - 2.8) / (own.caps || 1), f)))));
    }
    return flow(tree(html).kids, PAGE.width, { pt: 8.8, lh });
  }

  return { height, PAGE };
});
