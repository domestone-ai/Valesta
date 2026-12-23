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
/* QR — QR codes (ISO/IEC 18004) for the link between the computer and the phone: bytes (UTF-8), versions 1 to 10, levels L and M.
 * encode(text, { level }) gives { size, version, level, get(x, y) }; svg(text, { title, level }) gives the drawing, always dark on
 * white with its quiet zone. No DOM. */
(function (root, factory) {
  const mod = factory();
  if (typeof module === 'object' && module.exports) module.exports = mod;
  else root.QR = mod;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const LEVELS = { L: 1, M: 0 }; // bits of the format information
  // Error-correction codewords of each block, and number of blocks, for the versions 1 to 10.
  const EC_WORDS = { L: [7, 10, 15, 20, 26, 18, 20, 24, 30, 18], M: [10, 16, 26, 18, 24, 16, 18, 22, 22, 26] };
  const EC_BLOCKS = { L: [1, 1, 1, 1, 1, 2, 2, 2, 2, 4], M: [1, 1, 1, 2, 2, 4, 4, 4, 5, 5] };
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

  function codewords(bytes, version, level) {
    const size = dataWords(version, level);
    const bits = [];
    const put = (v, n) => { for (let i = n - 1; i >= 0; i--) bits.push((v >>> i) & 1); };
    put(4, 4); // byte mode
    put(bytes.length, headBits(version) - 4);
    bytes.forEach((b) => put(b, 8));
    put(0, Math.min(4, size * 8 - bits.length));
    put(0, (8 - (bits.length % 8)) % 8);
    const data = [];
    for (let i = 0; i < bits.length; i += 8) data.push(bits.slice(i, i + 8).reduce((v, b) => v * 2 + b, 0));
    for (let pad = 0xEC; data.length < size; pad ^= 0xEC ^ 0x11) data.push(pad);
    // Blocks: the first ones can have one codeword less; the words of all the blocks alternate.
    const count = EC_BLOCKS[level][version - 1];
    const ec = EC_WORDS[level][version - 1];
    const short = Math.floor(size / count);
    const longer = size % count;
    const div = divisor(ec);
    const blocks = [];
    for (let i = 0, at = 0; i < count; i++) {
      const len = short + (i >= count - longer ? 1 : 0);
      const part = data.slice(at, at + len);
      at += len;
      blocks.push({ part, check: remainder(part, div) });
    }
    const out = [];
    for (let i = 0; i <= short; i++) blocks.forEach((b) => { if (i < b.part.length) out.push(b.part[i]); });
    for (let i = 0; i < ec; i++) blocks.forEach((b) => out.push(b.check[i]));
    return out;
  }

  function draw(words, version, level) {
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
    const format = (mask) => {
      const data = (LEVELS[level] << 3) | mask;
      let rem = data;
      for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
      const f = ((data << 10) | rem) ^ 0x5412;
      for (let i = 0; i <= 5; i++) set(8, i, bit(f, i));
      set(8, 7, bit(f, 6)); set(8, 8, bit(f, 7)); set(7, 8, bit(f, 8));
      for (let i = 9; i < 15; i++) set(14 - i, 8, bit(f, i));
      for (let i = 0; i < 8; i++) set(n - 1 - i, 8, bit(f, i));
      for (let i = 8; i < 15; i++) set(8, n - 15 + i, bit(f, i));
      set(8, n - 8, true);
    };
    format(0); // reserves the places; the right one comes after the choice of the mask
    let k = 0;
    for (let right = n - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let v = 0; v < n; v++) {
        const y = ((right + 1) & 2) === 0 ? n - 1 - v : v;
        for (const x of [right, right - 1]) if (!fixed[y][x] && k < words.length * 8) { dark[y][x] = (words[k >>> 3] >>> (7 - (k & 7))) & 1; k++; }
      }
    }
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
    const level = o && o.level === 'L' ? 'L' : 'M';
    const bytes = Array.from(new TextEncoder().encode(String(text)));
    let version = 1;
    while (version <= 10 && headBits(version) + bytes.length * 8 > dataWords(version, level) * 8) version++;
    if (version > 10) throw new Error('QR: the text is too long');
    const { size, dark } = draw(codewords(bytes, version, level), version, level);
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
  return { encode, svg };
});
