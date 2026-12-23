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
 * the computer has an http address, and there the browser does not offer its encryption: gcm.js does the same work. No DOM. */
(function (root, factory) {
  const node = typeof module === 'object' && module.exports;
  const mod = factory(node ? require('./gcm.js') : root.Gcm);
  if (node) module.exports = mod;
  else root.Sealed = mod;
})(typeof self !== 'undefined' ? self : this, function (gcm) {
  'use strict';
  const NONCE = 12;
  const TAG = 16;
  const crypt = typeof crypto === 'object' ? crypto : null;
  const FAIL = 'The message cannot be opened';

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
    if (!subtle && !gcm) throw new Error('This page has no encryption');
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
  return { newKey, toText, fromText, box };
});
