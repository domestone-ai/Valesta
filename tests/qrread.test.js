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
// The reader of QR codes (src/js/qrread.js). The pictures are made here as the camera of a phone takes them from the screen of a
// computer: the code on a page with other things, turned, tilted (true perspective), small, not sharp, with noise and bad light.
const test = require('node:test');
const assert = require('node:assert/strict');
const QR = require('../src/js/qr.js');
const QRRead = require('../src/js/qrread.js');

const URL1 = 'http://192.168.1.101:47800/#v1.Zm9vYmFyYmF6cXV4cXV1eGNvcmdlZ3JhdWx0Z2Fy';
const random = (seed) => () => { seed = (seed + 0x6D2B79F5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const rad = (d) => (d * Math.PI) / 180;

function inverse(m) {
  const [a, b, c, d, e, f, g, h, i] = m;
  const A = e * i - f * h; const B = f * g - d * i; const C = d * h - e * g;
  const k = 1 / (a * A + b * B + c * C);
  return [A * k, (c * h - b * i) * k, (b * f - c * e) * k, B * k, (a * i - c * g) * k, (c * d - a * f) * k, C * k, (b * g - a * h) * k, (a * e - b * d) * k];
}
// o: w, h, module (pixels of a module in the middle), turn, tiltX, tiltY (degrees), blur (pixels), noise, dark, light (levels of
// the screen), shade (how much one side is darker), page (level of the page around), hide (modules covered: [x, y, w, h]).
function picture(q, o) {
  const w = o.w || 600; const h = o.h || 600;
  const rnd = random(o.seed || 1);
  const f = 1.1 * Math.max(w, h);
  const [cz, sz] = [Math.cos(rad(o.turn || 0)), Math.sin(rad(o.turn || 0))];
  const [cx, sx] = [Math.cos(rad(o.tiltX || 0)), Math.sin(rad(o.tiltX || 0))];
  const [cy, sy] = [Math.cos(rad(o.tiltY || 0)), Math.sin(rad(o.tiltY || 0))];
  const lay = (u, v) => { const x = u * cz - v * sz; const y = u * sz + v * cz; return [x * cy + y * sx * sy, y * cx, -x * sy + y * sx * cy]; };
  const [a, b] = [lay(1, 0), lay(0, 1)];
  const far = f / o.module;
  const m = inverse([f * a[0] + (w / 2) * a[2], f * b[0] + (w / 2) * b[2], (w / 2) * far, f * a[1] + (h / 2) * a[2], f * b[1] + (h / 2) * b[2], (h / 2) * far, a[2], b[2], far]);
  const [dark, light, page] = [o.dark === undefined ? 26 : o.dark, o.light === undefined ? 250 : o.light, o.page === undefined ? 236 : o.page];
  const n = q.size;
  const at = (u, v) => {
    const x = u + n / 2; const y = v + n / 2;
    if (x > -4 && y > -4 && x < n + 4 && y < n + 4) {
      const mx = Math.floor(x); const my = Math.floor(y);
      if (o.hide && mx >= o.hide[0] && my >= o.hide[1] && mx < o.hide[0] + o.hide[2] && my < o.hide[1] + o.hide[3]) return light;
      return q.get(mx, my) ? dark : light;
    }
    // the page: lines of text and a frame
    const line = Math.floor(y / 2.2); const word = Math.floor(x / 0.9);
    return ((line * 7 + word * 13) % 5 < 2 && line % 3 === 0) ? 255 - page : page;
  };
  let g = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let s = 0;
    for (const [ex, ey] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) {
      const px = x + ex; const py = y + ey;
      const k = m[6] * px + m[7] * py + m[8];
      s += at((m[0] * px + m[1] * py + m[2]) / k, (m[3] * px + m[4] * py + m[5]) / k);
    }
    g[y * w + x] = s / 4;
  }
  // out of focus: two passes of a moving average, along the rows and the columns
  const r = o.blur || 0;
  const smooth = (from, step, lineStep, count, lines) => { const to = new Float32Array(from.length); for (let l = 0; l < lines; l++) for (let i = 0; i < count; i++) { let s = 0; let k = 0; for (let j = Math.max(0, i - r); j <= Math.min(count - 1, i + r); j++) { s += from[l * lineStep + j * step]; k++; } to[l * lineStep + i * step] = s / k; } return to; };
  for (let k = 0; r && k < 2; k++) g = smooth(smooth(g, 1, w, w, h), w, 1, h, w);
  const out = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    const shade = 1 - (o.shade || 0) * ((i % w) / w);
    const v = g[i] * shade + (rnd() + rnd() + rnd() - 1.5) * 2 * (o.noise || 0);
    out[i * 4] = v; out[i * 4 + 1] = v; out[i * 4 + 2] = v; out[i * 4 + 3] = 255;
  }
  return [out, w, h];
}
const seen = (text, o) => QRRead.read(...picture(QR.encode(text, { level: o.level }), o));

test('qr reader: the address of the computer, straight on the screen', () => {
  assert.equal(seen(URL1, { module: 9 }), URL1);
});

test('qr reader: turned by any angle', () => {
  for (let turn = 0; turn < 360; turn += 15) assert.equal(seen(URL1, { module: 9, turn, blur: 1, noise: 8, seed: turn }), URL1, `turned by ${turn}°`);
});

test('qr reader: the phone is held at an angle to the screen', () => {
  for (const [tiltX, tiltY, turn] of [[30, 0, 0], [-30, 0, 10], [0, 35, 0], [0, -35, 185], [25, 25, 5], [-25, 25, 95], [40, 0, 0], [20, -30, 45]]) {
    assert.equal(seen(URL1, { module: 9, tiltX, tiltY, turn, blur: 1, noise: 8, seed: 3 }), URL1, `tilted ${tiltX}° and ${tiltY}°, turned ${turn}°`);
  }
});

test('qr reader: far from the screen, 4 pixels for a module, not sharp', () => {
  for (let seed = 1; seed <= 8; seed++) assert.equal(seen(URL1, { module: 4, turn: seed * 4 - 18, tiltY: seed * 3 - 12, blur: 1, noise: 10, seed }), URL1, `picture ${seed}`);
});

test('qr reader: near the screen, the code fills the picture', () => {
  assert.equal(seen(URL1, { module: 13, turn: 4, tiltX: 12, blur: 3, noise: 8 }), URL1);
  assert.equal(seen('http://10.0.0.2/', { module: 21, turn: -6, blur: 4, noise: 8 }), 'http://10.0.0.2/');
});

test('qr reader: a dark page, little contrast, light from one side', () => {
  assert.equal(seen(URL1, { module: 8, page: 24, turn: 3, blur: 1, noise: 8 }), URL1);
  assert.equal(seen(URL1, { module: 8, dark: 95, light: 165, page: 150, turn: -7, blur: 1, noise: 6 }), URL1);
  assert.equal(seen(URL1, { module: 8, shade: 0.65, turn: 12, tiltY: 15, blur: 1, noise: 6 }), URL1);
});

test('qr reader: a part of the code is covered', () => {
  assert.equal(seen(URL1, { module: 9, turn: 5, blur: 1, noise: 6, hide: [14, 12, 8, 7] }), URL1);
});

test('qr reader: every size from version 1 to 10 and every level of correction', () => {
  for (const level of ['L', 'M', 'Q', 'H']) {
    const versions = new Set();
    for (let n = 4; versions.size < 10; n += 3) {
      const text = Array.from({ length: n }, (_, i) => String.fromCharCode(33 + ((i * 11 + n) % 90))).join('');
      const q = QR.encode(text, { level });
      if (versions.has(q.version)) continue;
      versions.add(q.version);
      assert.equal(QRRead.read(...picture(q, { module: 7, turn: n % 30, tiltX: 10, blur: 1, noise: 6, seed: n })), text, `version ${q.version}, level ${level}`);
    }
  }
});

test('qr reader: numbers, capital letters and accents, as other codes write them', () => {
  const bits = (parts) => parts.map(([v, n]) => v.toString(2).padStart(n, '0')).join('').split('').map(Number);
  const code = (b, version, level) => { const { size, dark } = QR.standard.draw(QR.standard.words(b, version, level), version, level); return { size, get: (x, y) => x >= 0 && y >= 0 && x < size && y < size && dark[y][x] === 1 }; };
  // "01234567", the example of the standard: 012 345 67
  assert.equal(QRRead.read(...picture(code(bits([[1, 4], [8, 10], [12, 10], [345, 10], [67, 7]]), 1, 'M'), { module: 12, turn: 8 })), '01234567');
  // "AC-42": (10, 12) (41, 4) 2
  assert.equal(QRRead.read(...picture(code(bits([[2, 4], [5, 9], [10 * 45 + 12, 11], [41 * 45 + 4, 11], [2, 6]]), 1, 'H'), { module: 12, turn: -8 })), 'AC-42');
  assert.equal(seen('Perizia «Città» 估价', { module: 10, turn: 3 }), 'Perizia «Città» 估价');
});

test('qr reader: a picture without a code gives nothing', () => {
  const none = { size: 0, get: () => false };
  assert.equal(QRRead.read(...picture(none, { module: 9, noise: 10 })), null);
  assert.equal(QRRead.read(...picture(none, { module: 9, noise: 120, seed: 5 })), null);
  assert.equal(QRRead.read(new Uint8ClampedArray(64 * 64 * 4).fill(255), 64, 64), null);
  assert.equal(QRRead.read(new Uint8ClampedArray(4), 1, 1), null);
});

test('qr reader: a picture that is wider than high', () => {
  assert.equal(seen(URL1, { w: 800, h: 450, module: 8, turn: 90, blur: 1 }), URL1);
});
