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
/* QRRead — reads the QR code of a picture: read(pixels, width, height) gives its text, or null. The pixels are RGBA, as a canvas
 * gives them. It reads versions 1 to 10 with every level of correction (qr.js has the tables), in any position: turned, seen
 * at an angle, small, not sharp. The reader that some phones have needs a part of Google Play Services that can be absent, and
 * then it finds nothing without an error: this one needs nothing. No DOM. */
(function (root, factory) {
  const node = typeof module === 'object' && module.exports;
  const mod = factory(node ? require('./qr.js') : root.QR);
  if (node) module.exports = mod;
  else root.QRRead = mod;
})(typeof self !== 'undefined' ? self : this, function (QR) {
  'use strict';
  const { LEVELS, MASKS, blockSizes, frame, formatBits, formatPlaces, way } = QR.standard;

  // ---------- the picture in black and white ----------
  // Dark is what is darker than its surroundings: on a screen and in a room the light is not the same everywhere.
  function inGray(rgba, w, h) {
    const gray = new Uint8Array(w * h);
    const sums = new Uint32Array((w + 1) * (h + 1)); // of everything above and on the left
    for (let y = 0, i = 0, p = 0; y < h; y++) {
      let row = 0;
      for (let x = 0; x < w; x++, i++, p += 4) {
        row += gray[i] = (rgba[p] * 77 + rgba[p + 1] * 151 + rgba[p + 2] * 28) >> 8;
        sums[(y + 1) * (w + 1) + x + 1] = sums[y * (w + 1) + x + 1] + row;
      }
    }
    return { gray, sums, w, h };
  }
  function inBlack({ gray, sums, w, h }, around) {
    const dark = new Uint8Array(w * h);
    for (let y = 0, i = 0; y < h; y++) {
      const top = Math.max(0, y - around) * (w + 1);
      const bottom = Math.min(h, y + around + 1) * (w + 1);
      const rows = (bottom - top) / (w + 1);
      for (let x = 0; x < w; x++, i++) {
        const left = Math.max(0, x - around);
        const right = Math.min(w, x + around + 1);
        const sum = sums[bottom + right] - sums[bottom + left] - sums[top + right] + sums[top + left];
        if (gray[i] * rows * (right - left) < sum * 0.93) dark[i] = 1;
      }
    }
    return { dark, w, h };
  }

  // ---------- the three finders ----------
  // Dark, light, dark, light, dark as 1 : 1 : 3 : 1 : 1.
  function isFinder(a, b, c, d, e) {
    const m = (a + b + c + d + e) / 7;
    const near = m * 0.5 + 0.5;
    return m >= 1 && Math.abs(a - m) < near && Math.abs(b - m) < near && Math.abs(c - 3 * m) < 3 * near && Math.abs(d - m) < near && Math.abs(e - m) < near;
  }
  // The five runs on the line through a dark point: the middle of the third one and the length of a module, or null.
  function across({ dark, w, h }, x, y, dx, dy) {
    const runs = [0, 0, 0, 0, 0];
    const go = (sign, k) => {
      for (let part = 2, want = 1; part >= 0; part--, want ^= 1) {
        for (; ; k += sign) {
          const px = x + k * dx;
          const py = y + k * dy;
          if (px < 0 || py < 0 || px >= w || py >= h || dark[py * w + px] !== want) break;
          runs[sign < 0 ? part : 4 - part] += 1;
        }
        if (part === 2) ends.push(k);
      }
    };
    const ends = [];
    go(-1, 0);
    go(1, 1);
    return isFinder(...runs) ? { at: (ends[0] + ends[1]) / 2, m: (runs[0] + runs[1] + runs[2] + runs[3] + runs[4]) / 7 } : null;
  }
  function finders(pic) {
    const { dark, w, h } = pic;
    const found = [];
    for (let y = 0; y < h; y += Math.max(1, Math.round(h / 320))) {
      const run = [0, 0, 0, 0, 0];
      let now = 0;
      let long = 0;
      for (let x = 0; x <= w; x++) {
        const v = x < w ? dark[y * w + x] : 2;
        if (v === now) { long += 1; continue; }
        run.shift();
        run.push(long);
        if (now === 1 && isFinder(...run)) check(Math.round(x - run[4] - run[3] - run[2] / 2 - 0.5), y);
        now = v;
        long = 1;
      }
    }
    function check(x0, y0) {
      const v = across(pic, x0, y0, 0, 1);
      if (!v) return;
      const y = Math.round(y0 + v.at);
      const u = across(pic, x0, y, 1, 0);
      if (!u || u.m > v.m * 1.8 || v.m > u.m * 1.8) return;
      const p = { x: x0 + u.at, y: y0 + v.at, m: (u.m + v.m) / 2, times: 1 };
      const same = found.find((f) => Math.hypot(f.x - p.x, f.y - p.y) < 3 * f.m && p.m < f.m * 1.5 && f.m < p.m * 1.5);
      if (!same) { found.push(p); return; }
      for (const k of ['x', 'y', 'm']) same[k] = (same[k] * same.times + p[k]) / (same.times + 1);
      same.times += 1;
    }
    return found.sort((a, b) => b.times - a.times).slice(0, 14);
  }
  // Three finders that can be the corners of one code, the most likely first: [corner, right, below].
  function corners(points) {
    const list = [];
    const far = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
    for (let i = 0; i < points.length; i++) for (let j = i + 1; j < points.length; j++) for (let k = j + 1; k < points.length; k++) {
      const three = [points[i], points[j], points[k]];
      const sizes = three.map((p) => p.m);
      const spread = Math.max(...sizes) / Math.min(...sizes);
      if (spread > 2) continue;
      // the corner is in front of the longest side
      const [c] = [0, 1, 2].sort((a, b) => far(three[(b + 1) % 3], three[(b + 2) % 3]) - far(three[(a + 1) % 3], three[(a + 2) % 3]));
      const a = three[c];
      let [b, d] = [three[(c + 1) % 3], three[(c + 2) % 3]];
      if ((b.x - a.x) * (d.y - a.y) - (b.y - a.y) * (d.x - a.x) < 0) [b, d] = [d, b];
      const [ab, ad, bd] = [far(a, b), far(a, d), far(b, d)];
      const lean = Math.abs(bd * bd - ab * ab - ad * ad) / (bd * bd);
      const legs = Math.max(ab, ad) / Math.min(ab, ad);
      const m = (sizes[0] + sizes[1] + sizes[2]) / 3;
      if (lean > 0.55 || legs > 2 || Math.min(ab, ad) < 8 * m) continue;
      list.push({ three: [a, b, d], cost: lean + (legs - 1) + (spread - 1) - Math.min(a.times, b.times, d.times) / 20 });
    }
    return list.sort((x, y) => x.cost - y.cost).slice(0, 8).map((x) => x.three);
  }

  // ---------- where every module is ----------
  // The code lies on a plane that the camera sees at an angle. q: the places in the picture of the middles of the three finders and
  // of the fourth corner, [ax, ay, bx, by, cx, cy, dx, dy]: they say where every point of the plane is.
  function plane(q) {
    const [ax, ay, bx, by, cx, cy, dx, dy] = q;
    const [x1, y1, x2, y2] = [bx - dx, by - dy, cx - dx, cy - dy];
    const [sx, sy] = [ax - bx + dx - cx, ay - by + dy - cy];
    const det = x1 * y2 - x2 * y1;
    const g = (sx * y2 - x2 * sy) / det;
    const h = (x1 * sy - sx * y1) / det;
    return [bx - ax + g * bx, cx - ax + h * cx, ax, by - ay + g * by, cy - ay + h * cy, ay, g, h];
  }
  // The points of the drawings that every code of a version has: [across, down, dark, …], from 0 to 1 between the finders.
  const marksOf = new Map();
  function marks(version) {
    if (marksOf.has(version)) return marksOf.get(version);
    const { n, dark, fixed } = frame(version);
    const format = new Set(formatPlaces(n).flat().map(([x, y]) => y * n + x));
    const middle = [];
    const around = [];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      if (!fixed[y][x] || format.has(y * n + x)) continue;
      const put = (list, dx, dy) => list.push((x + 0.5 + dx - 3.5) / (n - 7), (y + 0.5 + dy - 3.5) / (n - 7), dark[y][x]);
      put(middle, 0, 0);
      put(around, 0, 0);
      for (const [dx, dy] of [[-0.27, 0], [0.27, 0], [0, -0.27], [0, 0.27]]) put(around, dx, dy);
    }
    const both = { middle: Float64Array.from(middle), around: Float64Array.from(around) };
    marksOf.set(version, both);
    return both;
  }
  // How many of them are in the picture as they must be, from 0 to 1.
  function agreement({ dark, w, h }, q, list) {
    const [a, b, c, d, e, f, g, i] = plane(q);
    let good = 0;
    for (let k = 0; k < list.length; k += 3) {
      const s = list[k];
      const t = list[k + 1];
      const z = g * s + i * t + 1;
      const x = Math.floor((a * s + b * t + c) / z);
      const y = Math.floor((d * s + e * t + f) / z);
      if (x >= 0 && y >= 0 && x < w && y < h && dark[y * w + x] === list[k + 2]) good += 1;
    }
    return good / (list.length / 3);
  }
  // The length of a module from the middle of a finder towards another one: from edge to edge there are 7.
  function moduleAlong({ dark, w, h }, p, to) {
    const all = Math.hypot(to.x - p.x, to.y - p.y);
    const [dx, dy] = [(to.x - p.x) / all, (to.y - p.y) / all];
    const edge = (sign) => {
      let turns = 0;
      let v = 1;
      for (let k = 0; k < all; k += 0.5) {
        const x = Math.floor(p.x + 0.5 + sign * k * dx);
        const y = Math.floor(p.y + 0.5 + sign * k * dy);
        const now = x >= 0 && y >= 0 && x < w && y < h ? dark[y * w + x] : 0;
        if (now !== v) { v = now; turns += 1; if (turns === 3) return k; }
      }
      return 0;
    };
    const [front, back] = [edge(1), edge(-1)];
    return front && back ? (front + back) / 7 : 0;
  }
  // Where the code is, for the versions that are possible: the most likely first.
  function places(pic, [a, b, c]) {
    const sizes = [moduleAlong(pic, a, b), moduleAlong(pic, a, c), moduleAlong(pic, b, a), moduleAlong(pic, c, a)].filter((x) => x);
    if (!sizes.length) return [];
    const m = sizes.reduce((x, y) => x + y, 0) / sizes.length;
    const between = (Math.hypot(b.x - a.x, b.y - a.y) + Math.hypot(c.x - a.x, c.y - a.y)) / 2;
    const near = (between / m + 7 - 17) / 4;
    const versions = [0, 1, 2, 3].map((k) => Math.floor(near) - 1 + k).filter((v) => v >= 1 && v <= 10).sort((x, y) => Math.abs(x - near) - Math.abs(y - near)).slice(0, 3);
    const list = [];
    for (const version of versions) {
      const { middle } = marks(version);
      const n = 17 + 4 * version;
      const [ux, uy, vx, vy] = [(b.x - a.x) / (n - 7), (b.y - a.y) / (n - 7), (c.x - a.x) / (n - 7), (c.y - a.y) / (n - 7)];
      const three = [a.x + 0.5, a.y + 0.5, b.x + 0.5, b.y + 0.5, c.x + 0.5, c.y + 0.5];
      const wide = Math.min(9, n / 4); // the fourth corner is not where a flat drawing has it
      for (let i = -wide; i <= wide; i += 0.75) for (let j = -wide; j <= wide; j += 0.75) {
        const q = three.concat(b.x + c.x - a.x + 0.5 + i * ux + j * vx, b.y + c.y - a.y + 0.5 + i * uy + j * vy);
        list.push({ version, m, q, good: agreement(pic, q, middle) });
      }
    }
    return list.sort((x, y) => y.good - x.good).slice(0, 5).filter((x) => x.good > 0.72);
  }
  // Moves the four corners a little, as long as the fixed drawings agree better.
  function settle(pic, place) {
    const { around } = marks(place.version);
    let q = place.q;
    let good = agreement(pic, q, around);
    for (const part of [0.6, 0.3, 0.15]) {
      for (let round = 0, better = true; better && round < 6; round++) {
        better = false;
        for (let k = 0; k < 8; k++) for (const sign of [1, -1]) {
          const other = q.slice();
          other[k] += sign * part * place.m;
          const now = agreement(pic, other, around);
          if (now > good) { good = now; q = other; better = true; }
        }
      }
    }
    return { q, good };
  }
  // The modules, [y][x], each one from five points.
  function modules({ dark, w, h }, q, n) {
    const [a, b, c, d, e, f, g, i] = plane(q);
    return Array.from({ length: n }, (_, y) => Uint8Array.from({ length: n }, (__, x) => {
      let sum = 0;
      for (const [dx, dy] of [[0, 0], [-0.22, 0], [0.22, 0], [0, -0.22], [0, 0.22]]) {
        const s = (x + 0.5 + dx - 3.5) / (n - 7);
        const t = (y + 0.5 + dy - 3.5) / (n - 7);
        const z = g * s + i * t + 1;
        const px = Math.floor((a * s + b * t + c) / z);
        const py = Math.floor((d * s + e * t + f) / z);
        if (px >= 0 && py >= 0 && px < w && py < h) sum += dark[py * w + px];
      }
      return sum > 2 ? 1 : 0;
    }));
  }

  // ---------- from the modules to the text ----------
  // GF(256), polynomial 0x11D
  const EXP = new Uint8Array(510);
  const LOG = new Uint8Array(256);
  for (let i = 0, x = 1; i < 255; i++) { EXP[i] = EXP[i + 255] = x; LOG[x] = i; x = (x << 1) ^ (x & 0x80 ? 0x11D : 0); }
  const times = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);
  const over = (a, b) => (a ? EXP[LOG[a] + 255 - LOG[b]] : 0);
  const value = (poly, x) => { let v = 0; for (let i = poly.length - 1; i >= 0; i--) v = times(v, x) ^ poly[i]; return v; }; // poly[i] · xⁱ
  const syndromes = (block, ec) => Array.from({ length: ec }, (_, i) => block.reduce((s, b) => times(s, EXP[i]) ^ b, 0));
  // Reed-Solomon: corrects the block in its place, or gives false when too much is wrong (Berlekamp-Massey, Chien, Forney).
  function repair(block, ec) {
    const syn = syndromes(block, ec);
    if (!syn.some((s) => s)) return true;
    let sigma = [1];
    let before = [1];
    let errors = 0;
    let gap = 1;
    let last = 1;
    for (let n = 0; n < ec; n++) {
      let d = syn[n];
      for (let i = 1; i <= errors; i++) d ^= times(sigma[i] || 0, syn[n - i]);
      if (!d) { gap += 1; continue; }
      const old = sigma.slice();
      const k = over(d, last);
      while (sigma.length < before.length + gap) sigma.push(0);
      before.forEach((b, i) => { sigma[i + gap] ^= times(k, b); });
      if (2 * errors <= n) { errors = n + 1 - errors; before = old; last = d; gap = 1; } else gap += 1;
    }
    while (sigma[sigma.length - 1] === 0) sigma.pop();
    if (sigma.length - 1 !== errors || 2 * errors > ec) return false;
    const omega = Array.from({ length: ec }, (_, i) => { let v = 0; for (let j = 0; j <= i && j < sigma.length; j++) v ^= times(sigma[j], syn[i - j]); return v; });
    const slope = sigma.map((s, i) => (i % 2 ? s : 0)).slice(1);
    let fixed = 0;
    for (let p = 0; p < block.length; p++) {
      const back = EXP[(255 - p) % 255];
      if (value(sigma, back)) continue;
      block[block.length - 1 - p] ^= times(EXP[p % 255], over(value(omega, back), value(slope, back)));
      fixed += 1;
    }
    return fixed === errors && !syndromes(block, ec).some((s) => s);
  }
  const FORMATS = Object.keys(LEVELS).flatMap((level) => MASKS.map((_, mask) => ({ level, mask, bits: formatBits(level, mask) })));
  const ones = (v) => { let n = 0; for (; v; v &= v - 1) n += 1; return n; };
  function format(rows, n) {
    const two = [0, 1].map((k) => formatPlaces(n).reduce((v, places2, i) => v | (rows[places2[k][1]][places2[k][0]] << i), 0));
    const [best] = FORMATS.map((f) => ({ f, wrong: Math.min(ones(f.bits ^ two[0]), ones(f.bits ^ two[1])) })).sort((a, b) => a.wrong - b.wrong);
    return best.wrong <= 3 ? best.f : null;
  }
  const LETTERS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:';
  function text(data, version) {
    let at = 0;
    const left = () => data.length * 8 - at;
    const take = (n) => { let v = 0; for (let i = 0; i < n; i++, at++) v = (v << 1) | ((data[at >> 3] >> (7 - (at & 7))) & 1); return v; };
    const big = version >= 10;
    const bytes = [];
    const add = (s) => { for (const c of s) bytes.push(c.charCodeAt(0)); };
    while (left() >= 4) {
      const mode = take(4);
      if (mode === 0) break;
      if (mode === 7) { const first = take(8); take(first < 128 ? 0 : first < 192 ? 8 : 16); continue; } // which alphabet: the bytes are read as UTF-8
      const bits = { 1: big ? 12 : 10, 2: big ? 11 : 9, 4: big ? 16 : 8 }[mode];
      if (!bits || left() < bits) return null;
      let n = take(bits);
      if (left() < (mode === 4 ? n * 8 : mode === 2 ? n * 5.5 : (n * 10) / 3) - 0.01) return null;
      if (mode === 4) for (; n > 0; n--) bytes.push(take(8));
      if (mode === 2) for (; n > 0; n -= 2) { const v = take(n > 1 ? 11 : 6); if (n > 1) add(LETTERS[Math.floor(v / 45) % 45] + LETTERS[v % 45]); else add(LETTERS[v % 45]); }
      if (mode === 1) for (; n > 0; n -= 3) { const k = Math.min(3, n); add(String(take([0, 4, 7, 10][k])).padStart(k, '0')); }
    }
    return bytes.length ? new TextDecoder().decode(Uint8Array.from(bytes)) : null;
  }
  function decode(rows, version) {
    const { n, fixed } = frame(version);
    const f = format(rows, n);
    if (!f) return null;
    const places2 = way(n, fixed);
    const words = new Uint8Array(places2.length >> 3);
    for (let k = 0; k < words.length * 8; k++) { const [x, y] = places2[k]; if (rows[y][x] ^ (MASKS[f.mask](x, y) ? 1 : 0)) words[k >> 3] |= 128 >> (k & 7); }
    const { data, ec } = blockSizes(version, f.level);
    const blocks = data.map(() => []);
    let k = 0;
    for (let i = 0; i < data[data.length - 1]; i++) data.forEach((len, b) => { if (i < len) blocks[b].push(words[k++]); });
    for (let i = 0; i < ec; i++) blocks.forEach((b) => b.push(words[k++]));
    if (!blocks.every((b) => repair(b, ec))) return null;
    return text(blocks.flatMap((b, i) => b.slice(0, data[i])), version);
  }

  function read(rgba, w, h) {
    const side = Math.min(w, h);
    if (side < 21) return null;
    const gray = inGray(rgba, w, h);
    for (const around of [side / 14, side / 4]) { // the second one for a code that fills the picture
      const pic = inBlack(gray, Math.round(around));
      for (const three of corners(finders(pic))) {
        for (const place of places(pic, three)) {
          const { q, good } = settle(pic, place);
          const said = good > 0.8 ? decode(modules(pic, q, 17 + 4 * place.version), place.version) : null;
          if (said !== null) return said;
        }
      }
    }
    return null;
  }
  return { read };
});
