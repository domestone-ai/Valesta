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
/* Wire — questions and answers in sealed boxes (sealed.js), between the phone and the computer (link.js). A message is one byte
 * (the version of the format), the number of the question (12 random bytes) and the box. The number is part of the label of the
 * box: an answer opens only as the answer to its question. No DOM and no network: `send` carries the bytes. */
(function (root, factory) {
  const mod = factory();
  if (typeof module === 'object' && module.exports) module.exports = mod;
  else root.Wire = mod;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const VERSION = 1;
  const HEAD = 13;
  const error = (code, message) => Object.assign(new Error(message || code), { code, wire: true });
  const hex = (b) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  const encode = (x) => new TextEncoder().encode(JSON.stringify(x));
  const decode = (b) => JSON.parse(new TextDecoder().decode(b));
  function message(id, body) {
    const all = new Uint8Array(HEAD + body.length);
    all[0] = VERSION;
    all.set(id, 1);
    all.set(body, HEAD);
    return all;
  }
  const isMessage = (b) => !!b && b.length > HEAD && b[0] === VERSION;

  // ask(name, data, options) → the answer. Errors: `net` (no connection, or an answer that is not ours), `key` (the computer
  // does not know this key), or the code given by the computer. The options go to `send`.
  function client({ box, send }) {
    return async (name, data, options) => {
      const id = crypto.getRandomValues(new Uint8Array(HEAD - 1));
      const sealed = await box.seal(encode({ n: name, d: data }), `up:${hex(id)}`);
      let back;
      try { back = await send(message(id, sealed), options || {}); } catch (e) { throw e && e.wire ? e : error('net', e && e.message); }
      if (back === null) throw error('key', 'The computer does not know this code');
      let answer;
      try {
        if (!isMessage(back)) throw error('net');
        answer = decode(await box.open(back.subarray(HEAD), `down:${hex(id)}`));
      } catch (e) { throw error('net', 'Not an answer to this question'); }
      if (answer.e) throw error(String(answer.e.code), String(answer.e.message || answer.e.code));
      return answer.d;
    };
  }
  // server(bytes) → bytes, or null when the message does not open with the key. handle(name, data) gives the answer or throws
  // Wire.error(code, message); any other error becomes the code `error`, without its text.
  function server({ box, handle }) {
    return async (bytes) => {
      if (!isMessage(bytes)) return null;
      const id = bytes.slice(1, HEAD);
      let q;
      try { q = decode(await box.open(bytes.subarray(HEAD), `up:${hex(id)}`)); } catch (e) { return null; }
      let answer;
      try {
        const d = await handle(String(q.n), q.d);
        answer = { d: d === undefined ? null : d };
      } catch (e) { answer = { e: e && e.wire ? { code: e.code, message: e.message } : { code: 'error', message: 'Error' } }; }
      return message(id, await box.seal(encode(answer), `down:${hex(id)}`));
    };
  }
  return { client, server, error };
});
