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
// The encryption of the link between the computer and the phone (src/js/sealed.js): AES-256-GCM, from the browser where it
// gives it, else from src/js/gcm.js. Both are checked against the vectors of the GCM specification and against Node.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const Gcm = require('../src/js/gcm.js');
const Sealed = require('../src/js/sealed.js');

const hex = (s) => new Uint8Array(Buffer.from(s, 'hex'));
const toHex = (b) => Buffer.from(b).toString('hex');
const text = (s) => new Uint8Array(Buffer.from(s, 'utf8'));

test('sealed: the vectors of the GCM specification (AES-256)', () => {
  const zero = '00'.repeat(32);
  const k = 'feffe9928665731c6d6a8f9467308308'.repeat(2);
  const p = 'd9313225f88406e5a55909c5aff5269a86a7a9531534f7da2e4c303d8a318a721c3c0c95956809532fcf0e2449a6b525b16aedf5aa0de657ba637b39';
  const list = [
    [zero, '00'.repeat(12), '', '', '', '530f8afbc74536b9a963b4f1c4cb738b'],
    [zero, '00'.repeat(12), '00'.repeat(16), '', 'cea7403d4d606b6e074ec5d3baf39d18', 'd0d1c8a799996bf0265b98b5d48ab919'],
    [k, 'cafebabefacedbaddecaf888', p, 'feedfacedeadbeeffeedfacedeadbeefabaddad2',
      '522dc1f099567d07f47f37a32a84427d643a8cdcbfe5c0c97598a2bd2555d1aa8cb08e48590dbb3da7b08b1056828838c5f61e6393ba7a0abcc9f662', '76fc6ece0f4e1768cddf8853bb2d551b'],
  ];
  for (const [key, iv, plain, aad, cipher, tag] of list) assert.equal(toHex(Gcm.encrypt(hex(key), hex(iv), hex(plain), hex(aad))), cipher + tag);
});

test('sealed: the same result as Node for every length, and it opens what Node seals', () => {
  for (let n = 0; n < 70; n++) {
    const key = crypto.randomBytes(32); const iv = crypto.randomBytes(12); const plain = crypto.randomBytes(n); const aad = crypto.randomBytes((n * 5) % 41);
    const c = crypto.createCipheriv('aes-256-gcm', key, iv); c.setAAD(aad);
    const want = Buffer.concat([c.update(plain), c.final(), c.getAuthTag()]);
    assert.equal(toHex(Gcm.encrypt(new Uint8Array(key), new Uint8Array(iv), new Uint8Array(plain), new Uint8Array(aad))), want.toString('hex'), `length ${n}`);
    assert.equal(toHex(Gcm.decrypt(new Uint8Array(key), new Uint8Array(iv), new Uint8Array(want), new Uint8Array(aad))), plain.toString('hex'));
  }
});

for (const js of [false, true]) {
  const name = js ? 'without the encryption of the browser (page on http)' : 'with the encryption of the browser';
  test(`sealed: a box opens only with its key, its label and untouched, ${name}`, async () => {
    const key = Sealed.newKey();
    const box = Sealed.box(key, { js });
    assert.equal(box.kind, js ? 'js' : 'browser');
    const plain = text('Perizia di via Roma 1 — 估价');
    const sealed = await box.seal(plain, 'up:7');
    assert.equal(sealed.length, plain.length + 28, 'nonce of 12 bytes, tag of 16');
    assert.equal(toHex(await box.open(sealed, 'up:7')), toHex(plain));
    assert.notEqual(toHex(await box.seal(plain, 'up:7')), toHex(sealed), 'a new nonce each time');
    await assert.rejects(box.open(sealed, 'down:7'), /cannot be opened/, 'another label');
    await assert.rejects(Sealed.box(Sealed.newKey(), { js }).open(sealed, 'up:7'), /cannot be opened/, 'another key');
    for (const i of [0, 13, sealed.length - 1]) { const bad = sealed.slice(); bad[i] ^= 1; await assert.rejects(box.open(bad, 'up:7'), /cannot be opened/, `byte ${i}`); }
    await assert.rejects(box.open(sealed.slice(0, 20), 'up:7'), /cannot be opened/, 'too short');
  });
}

test('sealed: the two implementations open the boxes of each other', async () => {
  const key = Sealed.newKey();
  const a = Sealed.box(key); const b = Sealed.box(key, { js: true });
  const big = new Uint8Array(crypto.randomBytes(300000));
  assert.equal(toHex(await b.open(await a.seal(big, 'x'), 'x')), toHex(big));
  assert.equal(toHex(await a.open(await b.seal(big, 'x'), 'x')), toHex(big));
});

test('sealed: the key travels in the QR code as 43 characters', () => {
  const key = Sealed.newKey();
  assert.equal(key.length, 32);
  const s = Sealed.toText(key);
  assert.match(s, /^[A-Za-z0-9_-]{43}$/);
  assert.equal(toHex(Sealed.fromText(s)), toHex(key));
  for (const bad of ['', 'abc', s + 'A', s.slice(1), s.replace(/./, '!'), null]) assert.equal(Sealed.fromText(bad), null, String(bad));
});

test('sealed: a photo is sealed in a short time also without the browser', async () => {
  const box = Sealed.box(Sealed.newKey(), { js: true });
  const photo = new Uint8Array(crypto.randomBytes(2 * 1024 * 1024));
  await box.seal(photo, 'warm');
  const t0 = performance.now();
  await box.open(await box.seal(photo, 'p'), 'p');
  const ms = performance.now() - t0;
  assert.ok(ms < 1500, `2 MB sealed and opened in ${Math.round(ms)} ms`);
});

// The iPhone app has only the encryption of iOS: gcm.js is not in its page (native/prepare-www.js).
test('sealed: without gcm.js the browser does all the work, and a page without its encryption says so', async () => {
  const code = fs.readFileSync(path.join(__dirname, '..', 'src/js/sealed.js'), 'utf8');
  const page = (crypt) => { const self = { crypto: crypt, TextEncoder, Uint8Array, btoa, atob, Error }; self.self = self; vm.runInNewContext(code, self); return self.Sealed; };
  const key = Sealed.newKey();
  const box = page(crypto.webcrypto).box(key);
  assert.equal(box.kind, 'browser');
  assert.deepEqual([...await Sealed.box(key).open(await box.seal(text('ciao'), 'x'), 'x')], [...text('ciao')]);
  assert.throws(() => page({ getRandomValues: (b) => crypto.webcrypto.getRandomValues(b) }).box(key), /no encryption/i);
});
