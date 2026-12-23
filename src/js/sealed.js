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
/* Sealed — the encryption of the link between the computer and the phone (link.js): AES-256-GCM with a key that travels only in
 * the QR code. box(key).seal(bytes, label) gives nonce (12 bytes) + encrypted bytes + tag (16 bytes); open() gives the bytes back
 * or fails when the key, the label or one bit is different. The browser encrypts where it can. A page that the phone opens from
 * the computer has an http address, and there the browser does not offer its encryption: gcm below does the same work. No DOM. */
(function (root, factory) {
  const mod = factory();
  if (typeof module === 'object' && module.exports) module.exports = mod;
  else root.Sealed = mod;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const NONCE = 12;
  const TAG = 16;
  const crypt = typeof crypto === 'object' ? crypto : null;
  const FAIL = 'The message cannot be opened';

  // ---------- AES-256 (FIPS 197), encryption only: GCM needs nothing else ----------
  const SBOX = new Uint8Array(256);
  const T = new Uint32Array(256); // SubBytes and MixColumns of one byte; the other three tables are rotations of it
  (() => {
    let p = 1;
    let q = 1;
    do {
      p = (p ^ (p << 1) ^ (p & 0x80 ? 0x11B : 0)) & 0xFF;
      q ^= q << 1; q ^= q << 2; q ^= q << 4; q &= 0xFF;
      if (q & 0x80) q ^= 0x09;
      SBOX[p] = q ^ ((q << 1) | (q >>> 7)) ^ ((q << 2) | (q >>> 6)) ^ ((q << 3) | (q >>> 5)) ^ ((q << 4) | (q >>> 4)) ^ 0x63;
    } while (p !== 1);
    SBOX[0] = 0x63;
    for (let i = 0; i < 256; i++) {
      const s = SBOX[i];
      const s2 = ((s << 1) ^ (s & 0x80 ? 0x11B : 0)) & 0xFF;
      T[i] = ((s2 << 24) | (s << 16) | (s << 8) | (s2 ^ s)) >>> 0;
    }
  })();
  const word = (b, i) => ((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0;
  const subWord = (w) => ((SBOX[w >>> 24] << 24) | (SBOX[(w >>> 16) & 255] << 16) | (SBOX[(w >>> 8) & 255] << 8) | SBOX[w & 255]) >>> 0;
  function schedule(key) {
    const w = new Uint32Array(60);
    for (let i = 0; i < 8; i++) w[i] = word(key, i * 4);
    for (let i = 8, rcon = 1; i < 60; i++) {
      let x = w[i - 1];
      if (i % 8 === 0) { x = subWord((x << 8) | (x >>> 24)) ^ (rcon << 24); rcon <<= 1; } else if (i % 8 === 4) x = subWord(x);
      w[i] = w[i - 8] ^ x;
    }
    return w;
  }
  const rot = (x, n) => (x >>> n) | (x << (32 - n));
  const mix = (a, b, c, d, k) => T[a >>> 24] ^ rot(T[(b >>> 16) & 255], 8) ^ rot(T[(c >>> 8) & 255], 16) ^ rot(T[d & 255], 24) ^ k;
  const last = (a, b, c, d, k) => ((SBOX[a >>> 24] << 24) | (SBOX[(b >>> 16) & 255] << 16) | (SBOX[(c >>> 8) & 255] << 8) | SBOX[d & 255]) ^ k;
  function block(w, s, out) {
    let a = s[0] ^ w[0]; let b = s[1] ^ w[1]; let c = s[2] ^ w[2]; let d = s[3] ^ w[3];
    for (let r = 4; r < 56; r += 4) {
      const e = mix(a, b, c, d, w[r]); const f = mix(b, c, d, a, w[r + 1]); const g = mix(c, d, a, b, w[r + 2]); const h = mix(d, a, b, c, w[r + 3]);
      a = e; b = f; c = g; d = h;
    }
    out[0] = last(a, b, c, d, w[56]); out[1] = last(b, c, d, a, w[57]); out[2] = last(c, d, a, b, w[58]); out[3] = last(d, a, b, c, w[59]);
  }

  // ---------- GCM (NIST SP 800-38D) with a nonce of 12 bytes ----------
  const REDUCE = new Uint32Array(16); // the 4 bits that leave the block come back through the polynomial of GHASH
  for (let i = 0; i < 16; i++) { let r = 0; for (let b = 0; b < 4; b++) if ((i >>> b) & 1) r ^= 0xE1000000 >>> (3 - b); REDUCE[i] = r >>> 0; }
  // Multiples of the hash key by the 16 values of 4 bits.
  function table(h) {
    const t = Array.from({ length: 16 }, () => new Uint32Array(4));
    t[8].set(h);
    for (let i = 4; i > 0; i >>= 1) {
      const [a, b, c, d] = t[i * 2];
      t[i].set([(a >>> 1) ^ (d & 1 ? 0xE1000000 : 0), (b >>> 1) | (a << 31), (c >>> 1) | (b << 31), (d >>> 1) | (c << 31)]);
    }
    for (let i = 2; i < 16; i <<= 1) for (let j = 1; j < i; j++) for (let k = 0; k < 4; k++) t[i + j][k] = t[i][k] ^ t[j][k];
    return t;
  }
  function multiply(y, t) {
    let a = 0; let b = 0; let c = 0; let d = 0;
    for (let w = 3; w >= 0; w--) {
      for (let s = 0; s < 32; s += 4) {
        const low = d & 15;
        d = (d >>> 4) | (c << 28); c = (c >>> 4) | (b << 28); b = (b >>> 4) | (a << 28); a = (a >>> 4) ^ REDUCE[low];
        const m = t[(y[w] >>> s) & 15];
        a ^= m[0]; b ^= m[1]; c ^= m[2]; d ^= m[3];
      }
    }
    y[0] = a; y[1] = b; y[2] = c; y[3] = d;
  }
  function hash(y, t, bytes) {
    const full = bytes.length - (bytes.length % 16);
    for (let i = 0; i < full; i += 16) {
      y[0] ^= word(bytes, i); y[1] ^= word(bytes, i + 4); y[2] ^= word(bytes, i + 8); y[3] ^= word(bytes, i + 12);
      multiply(y, t);
    }
    if (full === bytes.length) return;
    const end = new Uint8Array(16);
    end.set(bytes.subarray(full));
    for (let k = 0; k < 4; k++) y[k] ^= word(end, k * 4);
    multiply(y, t);
  }
  function run(key, nonce, input, aad, sealing) {
    const w = schedule(key);
    const h = new Uint32Array(4);
    block(w, h, h);
    const t = table(h);
    const ctr = new Uint32Array([word(nonce, 0), word(nonce, 4), word(nonce, 8), 1]);
    const first = new Uint32Array(4);
    block(w, ctr, first);
    const out = new Uint8Array(input.length);
    const ks = new Uint32Array(4);
    for (let i = 0; i < input.length; i += 16) {
      ctr[3] += 1;
      block(w, ctr, ks);
      const n = Math.min(16, input.length - i);
      for (let j = 0; j < n; j++) out[i + j] = input[i + j] ^ (ks[j >> 2] >>> (24 - 8 * (j & 3)));
    }
    const y = new Uint32Array(4);
    const cipher = sealing ? out : input;
    hash(y, t, aad);
    hash(y, t, cipher);
    y[0] ^= Math.floor(aad.length / 0x20000000); y[1] ^= aad.length << 3; y[2] ^= Math.floor(cipher.length / 0x20000000); y[3] ^= cipher.length << 3;
    multiply(y, t);
    const tag = new Uint8Array(TAG);
    for (let i = 0; i < TAG; i++) tag[i] = (y[i >> 2] ^ first[i >> 2]) >>> (24 - 8 * (i & 3));
    return { out, tag };
  }
  const gcm = {
    encrypt(key, nonce, plain, aad) {
      const r = run(key, nonce, plain, aad, true);
      const all = new Uint8Array(r.out.length + TAG);
      all.set(r.out);
      all.set(r.tag, r.out.length);
      return all;
    },
    decrypt(key, nonce, sealed, aad) {
      if (sealed.length < TAG) throw new Error(FAIL);
      const at = sealed.length - TAG;
      const r = run(key, nonce, sealed.subarray(0, at), aad, false);
      let diff = 0;
      for (let i = 0; i < TAG; i++) diff |= r.tag[i] ^ sealed[at + i];
      if (diff) throw new Error(FAIL);
      return r.out;
    },
  };

  // ---------- keys and boxes ----------
  const newKey = () => crypt.getRandomValues(new Uint8Array(32));
  const toText = (key) => btoa(String.fromCharCode(...key)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  function fromText(s) {
    if (!/^[A-Za-z0-9_-]{43}$/.test(String(s))) return null;
    const key = Uint8Array.from(atob(String(s).replace(/-/g, '+').replace(/_/g, '/') + '='), (c) => c.charCodeAt(0));
    return key.length === 32 ? key : null;
  }
  function box(key, o) {
    const subtle = !(o && o.js) && crypt && crypt.subtle ? crypt.subtle : null;
    const ready = subtle ? subtle.importKey('raw', key, 'AES-GCM', false, ['encrypt', 'decrypt']) : null;
    const label = (s) => new TextEncoder().encode(String(s || ''));
    return {
      kind: subtle ? 'browser' : 'js',
      async seal(bytes, name) {
        const nonce = crypt.getRandomValues(new Uint8Array(NONCE));
        const body = subtle ? new Uint8Array(await subtle.encrypt({ name: 'AES-GCM', iv: nonce, additionalData: label(name) }, await ready, bytes)) : gcm.encrypt(key, nonce, bytes, label(name));
        const all = new Uint8Array(NONCE + body.length);
        all.set(nonce);
        all.set(body, NONCE);
        return all;
      },
      async open(all, name) {
        if (!all || all.length < NONCE + TAG) throw new Error(FAIL);
        const nonce = all.slice(0, NONCE);
        const body = all.subarray(NONCE);
        if (!subtle) return gcm.decrypt(key, nonce, body, label(name));
        try { return new Uint8Array(await subtle.decrypt({ name: 'AES-GCM', iv: nonce, additionalData: label(name) }, await ready, body)); } catch (e) { throw new Error(FAIL, { cause: e }); }
      },
    };
  }
  return { newKey, toText, fromText, box, gcm };
});
