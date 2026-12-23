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
// Questions and answers in sealed boxes (src/js/wire.js), between the phone (client) and the computer (server).
const test = require('node:test');
const assert = require('node:assert/strict');
const Sealed = require('../src/js/sealed.js');
const Wire = require('../src/js/wire.js');

const pair = (handle, through, keys) => {
  const key = Sealed.newKey();
  const server = Wire.server({ box: Sealed.box(key), handle });
  const send = through ? through(server) : (b) => server(b);
  return { server, ask: Wire.client({ box: Sealed.box((keys && keys.client) || key, { js: true }), send }) };
};

test('wire: the answer to a question comes back, with its texts', async () => {
  const { ask } = pair(async (name, data) => ({ name, data, more: 'è vero — 估价' }));
  assert.deepEqual(await ask('hello', { a: [1, null, 'ü'] }), { name: 'hello', data: { a: [1, null, 'ü'] }, more: 'è vero — 估价' });
});

test('wire: many questions at the same time get each its own answer', async () => {
  const { ask } = pair(async (name, d) => { await new Promise((r) => setTimeout(r, (7 - d) * 3)); return d * 2; });
  assert.deepEqual(await Promise.all([1, 2, 3, 4, 5, 6].map((n) => ask('x', n))), [2, 4, 6, 8, 10, 12]);
});

test('wire: a refusal arrives with its code; an unexpected error tells nothing of the inside', async () => {
  const { ask } = pair(async (name) => { if (name === 'no') throw Wire.error('gone', 'not here'); if (name === 'file') throw Object.assign(new Error('ENOENT C:/secret'), { code: 'ENOENT' }); throw new Error('C:/secret/path'); });
  await assert.rejects(ask('no'), (e) => e.code === 'gone' && e.message === 'not here');
  for (const n of ['boom', 'file']) await assert.rejects(ask(n), (e) => e.code === 'error' && !/secret/.test(e.message));
});

test('wire: a message with another key, altered or not a message gets no answer', async () => {
  const { server } = pair(async () => 1);
  let seen = null;
  const other = Wire.client({ box: Sealed.box(Sealed.newKey()), send: async (b) => { seen = b; return server(b); } });
  await assert.rejects(other('hello'), (e) => e.code === 'key');
  assert.equal(await server(seen), null);
  for (const b of [new Uint8Array(0), new Uint8Array(5), new Uint8Array(200), null]) assert.equal(await server(b), null);
});

test('wire: the answer to another question is not taken for this one', async () => {
  let first = null;
  const { ask } = pair(async (name, d) => d, (server) => async (b) => { const a = await server(b); if (!first) { first = a; return a; } return first; });
  assert.equal(await ask('x', 'one'), 'one');
  await assert.rejects(ask('x', 'two'), (e) => e.code === 'net');
});

test('wire: no connection is an error with its code', async () => {
  const { ask } = pair(async () => 1, () => async () => { throw new TypeError('Failed to fetch'); });
  await assert.rejects(ask('hello'), (e) => e.code === 'net');
});
