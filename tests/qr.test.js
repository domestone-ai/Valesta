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
// QR codes (src/js/qr.js). The test has its own reader: it finds the version and the mask from the drawing, takes the mask
// away, reads the codewords, checks every block with the Reed-Solomon syndromes and reads the text. Nothing is shared with
// the writer except the tables of the standard (ISO/IEC 18004), typed here again for the versions in use.
const test = require('node:test');
const assert = require('node:assert/strict');
const QR = require('../src/js/qr.js');

// GF(256), polynomial 0x11D
const EXP = []; const LOG = [];
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 0x100) x ^= 0x11D; }
const mul = (a, b) => (a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0);
// Blocks of the levels L and M: [error-correction codewords per block, [blocks, data codewords], …]
const BLOCKS = {
  L: { 1: [7, [1, 19]], 2: [10, [1, 34]], 3: [15, [1, 55]], 4: [20, [1, 80]], 5: [26, [1, 108]], 6: [18, [2, 68]], 7: [20, [2, 78]], 8: [24, [2, 97]], 9: [30, [2, 116]], 10: [18, [2, 68], [2, 69]] },
  M: { 1: [10, [1, 16]], 2: [16, [1, 28]], 3: [26, [1, 44]], 4: [18, [2, 32]], 5: [24, [2, 43]], 6: [16, [4, 27]], 7: [18, [4, 31]], 8: [22, [2, 38], [2, 39]], 9: [22, [3, 36], [2, 37]], 10: [26, [4, 43], [1, 44]] },
};
const ALIGN = { 1: [], 2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30], 6: [6, 34], 7: [6, 22, 38], 8: [6, 24, 42], 9: [6, 26, 46], 10: [6, 28, 50] };
const MASKS = [(r, c) => (r + c) % 2, (r) => r % 2, (r, c) => c % 3, (r, c) => (r + c) % 3, (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2,
  (r, c) => ((r * c) % 2) + ((r * c) % 3), (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2, (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2];

function read(q) {
  const n = q.size;
  const version = (n - 17) / 4;
  assert.ok(Number.isInteger(version) && version >= 1 && version <= 10, `size ${n}`);
  const at = (r, c) => (q.get(c, r) ? 1 : 0);
  // finder patterns and timing
  for (const [r0, c0] of [[0, 0], [0, n - 7], [n - 7, 0]]) {
    for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) assert.equal(at(r0 + r, c0 + c), +(r === 0 || r === 6 || c === 0 || c === 6 || (r > 1 && r < 5 && c > 1 && c < 5)), 'finder');
  }
  for (let i = 8; i < n - 8; i++) { assert.equal(at(6, i), +(i % 2 === 0), 'timing'); assert.equal(at(i, 6), +(i % 2 === 0), 'timing'); }
  assert.equal(at(n - 8, 8), 1, 'dark module');
  // format: two copies, BCH (15,5)
  const f1 = []; for (let i = 0; i <= 5; i++) f1.push(at(8, i)); f1.push(at(8, 7), at(8, 8), at(7, 8)); for (let i = 5; i >= 0; i--) f1.push(at(i, 8));
  const f2 = []; for (let i = 0; i < 7; i++) f2.push(at(n - 1 - i, 8)); for (let i = 0; i < 8; i++) f2.push(at(8, n - 8 + i));
  assert.deepEqual(f1, f2, 'the two copies of the format');
  const format = parseInt(f1.join(''), 2) ^ 0x5412;
  let rem = format; for (let i = 14; i >= 10; i--) if (rem >> i & 1) rem ^= 0x537 << (i - 10);
  assert.equal(rem, 0, 'format BCH');
  const level = { 1: 'L', 0: 'M', 3: 'Q', 2: 'H' }[format >> 13];
  const mask = MASKS[(format >> 10) & 7];
  if (version >= 7) {
    let v = 0; for (let i = 17; i >= 0; i--) v = v << 1 | at(Math.floor(i / 3), n - 11 + (i % 3));
    let w = 0; for (let i = 17; i >= 0; i--) w = w << 1 | at(n - 11 + (i % 3), Math.floor(i / 3));
    assert.equal(v, w); assert.equal(v >> 12, version);
    let x = v; for (let i = 17; i >= 12; i--) if (x >> i & 1) x ^= 0x1F25 << (i - 12);
    assert.equal(x, 0, 'version BCH');
  }
  // modules that carry data
  const fixed = Array.from({ length: n }, () => new Uint8Array(n));
  const fill = (r0, c0, h, w) => { for (let r = Math.max(0, r0); r < Math.min(n, r0 + h); r++) for (let c = Math.max(0, c0); c < Math.min(n, c0 + w); c++) fixed[r][c] = 1; };
  fill(0, 0, 9, 9); fill(0, n - 8, 9, 8); fill(n - 8, 0, 8, 9); fill(6, 0, 1, n); fill(0, 6, n, 1);
  for (const r of ALIGN[version]) for (const c of ALIGN[version]) {
    if ((r < 9 && c < 9) || (r < 9 && c > n - 10) || (r > n - 10 && c < 9)) continue;
    fill(r - 2, c - 2, 5, 5);
    for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) assert.equal(at(r + y, c + x), +(Math.max(Math.abs(x), Math.abs(y)) !== 1), 'alignment');
  }
  if (version >= 7) { fill(0, n - 11, 6, 3); fill(n - 11, 0, 3, 6); }
  const bits = [];
  for (let c = n - 1, up = true; c > 0; c -= 2, up = !up) {
    if (c === 6) c--;
    for (let i = 0; i < n; i++) { const r = up ? n - 1 - i : i; for (const x of [c, c - 1]) if (!fixed[r][x]) bits.push(at(r, x) ^ +(mask(r, x) === 0)); }
  }
  const words = []; for (let i = 0; i + 8 <= bits.length; i += 8) words.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  // blocks
  const [ec, ...groups] = BLOCKS[level][version];
  const sizes = groups.flatMap(([k, d]) => Array(k).fill(d));
  const blocks = sizes.map(() => []);
  let p = 0;
  for (let i = 0; i < Math.max(...sizes); i++) sizes.forEach((d, b) => { if (i < d) blocks[b].push(words[p++]); });
  for (let i = 0; i < ec; i++) sizes.forEach((d, b) => blocks[b].push(words[p++]));
  assert.equal(p, words.length, 'every codeword is used');
  blocks.forEach((b, k) => { for (let s = 0; s < ec; s++) assert.equal(b.reduce((acc, w) => mul(acc, EXP[s]) ^ w, 0), 0, `block ${k}: syndrome ${s}`); });
  const data = blocks.flatMap((b, k) => b.slice(0, sizes[k])).map((w) => w.toString(2).padStart(8, '0')).join('');
  assert.equal(data.slice(0, 4), '0100', 'byte mode');
  const lenBits = version < 10 ? 8 : 16;
  const len = parseInt(data.slice(4, 4 + lenBits), 2);
  const bytes = []; for (let i = 0; i < len; i++) bytes.push(parseInt(data.slice(4 + lenBits + i * 8, 12 + lenBits + i * 8), 2));
  return { text: Buffer.from(bytes).toString('utf8'), version, level };
}

test('qr: the address of the computer with the key is read back', () => {
  const url = 'http://192.168.1.101:47800/#v1.Zm9vYmFyYmF6cXV4cXV1eGNvcmdlZ3JhdWx0Z2Fy';
  const r = read(QR.encode(url));
  assert.equal(r.text, url);
  assert.equal(r.level, 'M');
  assert.ok(r.version <= 5, `version ${r.version}: small enough for a phone in front of a screen`);
});

test('qr: every size from version 1 to 10, both levels', () => {
  for (const level of ['L', 'M']) {
    const seen = new Set();
    for (let n = 1; n <= (level === 'L' ? 271 : 213); n += 4) {
      const text = Array.from({ length: n }, (_, i) => String.fromCharCode(33 + ((i * 7 + n) % 90))).join('');
      const r = read(QR.encode(text, { level }));
      assert.equal(r.text, text); assert.equal(r.level, level);
      seen.add(r.version);
    }
    assert.deepEqual([...seen].sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], level);
  }
});

test('qr: letters with accents and other scripts are UTF-8', () => {
  const text = 'Perizia «Città» 估价 — žluťoučký';
  assert.equal(read(QR.encode(text)).text, text);
});

test('qr: the text of the standard gives the known drawing', () => {
  // "HELLO" with the mask of the lowest penalty: the first row is always the finder, a gap and format bits.
  const q = QR.encode('HELLO');
  assert.equal(q.size, 21);
  const row = (r) => Array.from({ length: 21 }, (_, c) => (q.get(c, r) ? '#' : '.')).join('');
  assert.match(row(0), /^#######\..{5}\.#######$/);
  assert.match(row(6), /^#######\.#\.#\.#\.#######$/);
});

test('qr: a text that is too long says so', () => {
  assert.throws(() => QR.encode('x'.repeat(2000)), /too long/);
});

test('qr: the drawing is one path with the quiet zone of 4 modules around it', () => {
  const q = QR.encode('http://192.168.1.101:47800/');
  const svg = QR.svg('http://192.168.1.101:47800/', { title: 'Codice <QR>' });
  assert.match(svg, new RegExp(`viewBox="0 0 ${q.size + 8} ${q.size + 8}"`));
  assert.match(svg, /role="img" aria-label="Codice &lt;QR&gt;"/);
  assert.equal((svg.match(/<path/g) || []).length, 1);
  // the path covers exactly the dark modules
  const grid = Array.from({ length: q.size + 8 }, () => new Uint8Array(q.size + 8));
  for (const m of svg.match(/ d="([^"]+)"/)[1].matchAll(/M(\d+) (\d+)h(\d+)v1h-\d+z/g)) for (let i = 0; i < +m[3]; i++) grid[+m[2]][+m[1] + i] = 1;
  for (let y = 0; y < q.size + 8; y++) for (let x = 0; x < q.size + 8; x++) assert.equal(grid[y][x], +(x >= 4 && y >= 4 && x < q.size + 4 && y < q.size + 4 && !!q.get(x - 4, y - 4)), `${x},${y}`);
});
