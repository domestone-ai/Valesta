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
/* QR — QR codes (ISO/IEC 18004) for the link between the computer and the phone: bytes (UTF-8), versions 1 to 10.
 * encode(text, { level }) gives { size, version, level, get(x, y) }; svg(text, { title, level }) gives the drawing, always dark on
 * white with its quiet zone. standard: the tables and the fixed drawings, for the reader (qrread.js). No DOM. */
(function (root, factory) {
  const mod = factory();
  if (typeof module === 'object' && module.exports) module.exports = mod;
  else root.QR = mod;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const LEVELS = { L: 1, M: 0, Q: 3, H: 2 }; // bits of the format information
  // Error-correction codewords of each block, and number of blocks, for the versions 1 to 10.
  const EC_WORDS = { L: [7, 10, 15, 20, 26, 18, 20, 24, 30, 18], M: [10, 16, 26, 18, 24, 16, 18, 22, 22, 26],
    Q: [13, 22, 18, 26, 18, 24, 18, 22, 20, 24], H: [17, 28, 22, 16, 22, 28, 26, 26, 24, 28] };
  const EC_BLOCKS = { L: [1, 1, 1, 1, 1, 2, 2, 2, 2, 4], M: [1, 1, 1, 2, 2, 4, 4, 4, 5, 5],
    Q: [1, 1, 2, 2, 4, 4, 6, 6, 8, 8], H: [1, 1, 2, 4, 4, 4, 5, 6, 8, 8] };
  const ALIGNMENT = [[], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
  const MASKS = [(x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, (x) => x % 3 === 0, (x, y) => (x + y) % 3 === 0,
    (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
    (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0];
  const bit = (v, i) => ((v >>> i) & 1) === 1;

  // Reed-Solomon over GF(256), polynomial 0x11D
  function times(a, b) {
    let z = 0;
    for (let i = 7; i >= 0; i--) z = (z << 1) ^ ((z >>> 7) * 0x11D) ^ (((b >>> i) & 1) * a);
    return z & 0xFF;
  }
  function divisor(degree) {
    const d = new Uint8Array(degree);
    d[degree - 1] = 1;
    let root = 1;
    for (let i = 0; i < degree; i++) {
      for (let j = 0; j < degree; j++) d[j] = times(d[j], root) ^ (j + 1 < degree ? d[j + 1] : 0);
      root = times(root, 2);
    }
    return d;
  }
  function remainder(data, div) {
    const r = new Uint8Array(div.length);
    for (const b of data) {
      const f = b ^ r[0];
      r.copyWithin(0, 1);
      r[r.length - 1] = 0;
      for (let i = 0; i < r.length; i++) r[i] ^= times(div[i], f);
    }
    return r;
  }

  // Codewords of a version (data and error correction): the modules left by the fixed drawings, by 8.
  function totalWords(version) {
    let n = (16 * version + 128) * version + 64;
    if (version >= 2) { const k = Math.floor(version / 7) + 2; n -= (25 * k - 10) * k - 55; if (version >= 7) n -= 36; }
    return Math.floor(n / 8);
  }
  const dataWords = (version, level) => totalWords(version) - EC_WORDS[level][version - 1] * EC_BLOCKS[level][version - 1];
  const headBits = (version) => 4 + (version < 10 ? 8 : 16);

  // How the blocks of a version share its codewords: [data, …] and the error correction of each one.
  function blockSizes(version, level) {
    const size = dataWords(version, level);
    const count = EC_BLOCKS[level][version - 1];
    return { data: Array.from({ length: count }, (_, i) => Math.floor(size / count) + (i >= count - (size % count) ? 1 : 0)), ec: EC_WORDS[level][version - 1] };
  }

  const inBits = (v, n) => Array.from({ length: n }, (_, i) => (v >>> (n - 1 - i)) & 1);
  const byteMode = (bytes, version) => inBits(4, 4).concat(inBits(bytes.length, headBits(version) - 4), ...bytes.map((b) => inBits(b, 8)));
  // The codewords of the drawing: the bits of the text, the filling, the error correction.
  function words(text, version, level) {
    const size = dataWords(version, level);
    const bits = text.concat(Array(Math.min(4, size * 8 - text.length)).fill(0));
    while (bits.length % 8) bits.push(0);
    const data = [];
    for (let i = 0; i < bits.length; i += 8) data.push(bits.slice(i, i + 8).reduce((v, b) => v * 2 + b, 0));
    for (let pad = 0xEC; data.length < size; pad ^= 0xEC ^ 0x11) data.push(pad);
    // Blocks: the first ones can have one codeword less; the words of all the blocks alternate.
    const sizes = blockSizes(version, level);
    const div = divisor(sizes.ec);
    let at = 0;
    const blocks = sizes.data.map((len) => { const part = data.slice(at, at + len); at += len; return { part, check: remainder(part, div) }; });
    const out = [];
    for (let i = 0; i < sizes.data[sizes.data.length - 1]; i++) blocks.forEach((b) => { if (i < b.part.length) out.push(b.part[i]); });
    for (let i = 0; i < sizes.ec; i++) blocks.forEach((b) => out.push(b.check[i]));
    return out;
  }

  // What is the same in every code of a version: finders, timing, alignment, number of the version. The places of the format are
  // fixed too: set() writes there later.
  function frame(version) {
    const n = 17 + 4 * version;
    const dark = Array.from({ length: n }, () => new Uint8Array(n)); // [y][x]
    const fixed = Array.from({ length: n }, () => new Uint8Array(n));
    const set = (x, y, on) => { if (x >= 0 && y >= 0 && x < n && y < n) { dark[y][x] = on ? 1 : 0; fixed[y][x] = 1; } };
    for (let i = 0; i < n; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
    for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) {
      for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const d = Math.max(Math.abs(dx), Math.abs(dy)); set(cx + dx, cy + dy, d !== 2 && d !== 4); }
    }
    const al = ALIGNMENT[version - 1];
    al.forEach((ax, i) => al.forEach((ay, j) => {
      if ((i === 0 && j === 0) || (i === 0 && j === al.length - 1) || (i === al.length - 1 && j === 0)) return;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(ax + dx, ay + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }));
    if (version >= 7) {
      let rem = version;
      for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1F25);
      const v = (version << 12) | rem;
      for (let i = 0; i < 18; i++) { const a = n - 11 + (i % 3); const b = Math.floor(i / 3); set(a, b, bit(v, i)); set(b, a, bit(v, i)); }
    }
    formatPlaces(n).forEach((two) => two.forEach(([x, y]) => set(x, y, false)));
    set(8, n - 8, true);
    return { n, dark, fixed, set };
  }
  // Level and mask, 15 bits with their own error correction. Each bit is in two places.
  function formatBits(level, mask) {
    const data = (LEVELS[level] << 3) | mask;
    let rem = data;
    for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    return ((data << 10) | rem) ^ 0x5412;
  }
  const formatPlaces = (n) => Array.from({ length: 15 }, (_, i) => [i < 6 ? [8, i] : i < 8 ? [8, i + 1] : i === 8 ? [7, 8] : [14 - i, 8], i < 8 ? [n - 1 - i, 8] : [8, n - 15 + i]]);
  // The modules of the text in their order: two columns at a time from the right, up and down.
  function way(n, fixed) {
    const list = [];
    for (let right = n - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let v = 0; v < n; v++) {
        const y = ((right + 1) & 2) === 0 ? n - 1 - v : v;
        for (const x of [right, right - 1]) if (!fixed[y][x]) list.push([x, y]);
      }
    }
    return list;
  }

  function draw(codewords, version, level) {
    const { n, dark, fixed, set } = frame(version);
    const format = (mask) => { const f = formatBits(level, mask); formatPlaces(n).forEach((two, i) => two.forEach(([x, y]) => set(x, y, bit(f, i)))); };
    way(n, fixed).forEach(([x, y], k) => { if (k < codewords.length * 8) dark[y][x] = (codewords[k >>> 3] >>> (7 - (k & 7))) & 1; });
    const flip = (mask) => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!fixed[y][x] && MASKS[mask](x, y)) dark[y][x] ^= 1; };
    let best = 0;
    let least = Infinity;
    for (let m = 0; m < 8; m++) { flip(m); format(m); const p = penalty(dark, n); if (p < least) { least = p; best = m; } flip(m); }
    flip(best);
    format(best);
    return { size: n, dark };
  }

  // The four rules of the standard: runs, 2 × 2 blocks, shapes like a finder, balance of dark and light.
  function penalty(d, n) {
    let p = 0;
    for (const at of [(i, j) => d[i][j], (i, j) => d[j][i]]) {
      for (let i = 0; i < n; i++) {
        let run = 0;
        let line = '';
        for (let j = 0; j < n; j++) {
          run = j > 0 && at(i, j) === at(i, j - 1) ? run + 1 : 1;
          if (run === 5) p += 3; else if (run > 5) p += 1;
          line += at(i, j);
        }
        for (const shape of ['10111010000', '00001011101']) for (let k = line.indexOf(shape); k >= 0; k = line.indexOf(shape, k + 1)) p += 40;
      }
    }
    let on = 0;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      on += d[y][x];
      if (x && y && d[y][x] === d[y][x - 1] && d[y][x] === d[y - 1][x] && d[y][x] === d[y - 1][x - 1]) p += 3;
    }
    return p + Math.floor(Math.abs((on * 20) / (n * n) - 10)) * 10;
  }

  function encode(text, o) {
    const level = o && LEVELS[o.level] !== undefined ? o.level : 'M';
    const bytes = Array.from(new TextEncoder().encode(String(text)));
    let version = 1;
    while (version <= 10 && headBits(version) + bytes.length * 8 > dataWords(version, level) * 8) version++;
    if (version > 10) throw new Error('QR: the text is too long');
    const { size, dark } = draw(words(byteMode(bytes, version), version, level), version, level);
    return { size, version, level, get: (x, y) => x >= 0 && y >= 0 && x < size && y < size && dark[y][x] === 1 };
  }

  const QUIET = 4;
  function svg(text, o) {
    const q = encode(text, o);
    const n = q.size + 2 * QUIET;
    const label = String((o && o.title) || 'QR').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    let path = '';
    for (let y = 0; y < q.size; y++) {
      for (let x = 0; x < q.size; x++) {
        if (!q.get(x, y)) continue;
        let w = 1;
        while (q.get(x + w, y)) w++;
        path += `M${x + QUIET} ${y + QUIET}h${w}v1h-${w}z`;
        x += w;
      }
    }
    return `<svg class="qr" viewBox="0 0 ${n} ${n}" role="img" aria-label="${label}" shape-rendering="crispEdges"><rect width="${n}" height="${n}" fill="#FFFFFF"/><path fill="#1A1613" d="${path}"/></svg>`;
  }
  return { encode, svg, standard: { LEVELS, MASKS, blockSizes, frame, formatBits, formatPlaces, way, words, draw } };
});
