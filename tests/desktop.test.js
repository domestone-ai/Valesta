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
// The Windows app around the phone link (desktop/link.js, preload.js, main.js), with a window and an ipcMain made here.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { EventEmitter } = require('node:events');
const { phoneLink } = require('../desktop/link.js');

const PAGE = 'file:///C:/app/Valesta.html';
function desktop(t, o) {
  const ipcMain = Object.assign(new EventEmitter(), { calls: {}, handle(name, fn) { this.calls[name] = fn; } });
  const good = { senderFrame: { url: PAGE } };
  // The page: it answers each message with its bytes in reverse order.
  const win = { webContents: { send(name, id, bytes) { assert.equal(name, 'link:message'); setImmediate(() => ipcMain.emit('link:answer', good, id, o && o.refuse ? null : Uint8Array.from(bytes).reverse())); } } };
  const run = [];
  const link = phoneLink(Object.assign({ ipcMain, window: () => win, trusted: (e) => e.senderFrame.url === PAGE, page: () => Buffer.from('<!DOCTYPE html>app'), port: 0, name: 'STUDIO', program: 'C:\\Valesta\\Valesta.exe',
    run: async (line) => { run.push(line); return 0; } }, o));
  t.after(() => link.stop());
  return { ipcMain, link, run, call: (name, event) => ipcMain.calls[name](event || good) };
}
const post = (port, bytes) => new Promise((resolve, reject) => {
  const req = http.request({ host: '127.0.0.1', port, method: 'POST', path: '/link', agent: false, headers: { Host: `127.0.0.1:${port}`, 'Content-Length': bytes.length } }, (res) => { const p = []; res.on('data', (d) => p.push(d)); res.on('end', () => resolve({ status: res.statusCode, body: [...Buffer.concat(p)] })); });
  req.on('error', reject); req.end(bytes);
});

test('desktop: the window starts the link and answers the messages of the phone', async (t) => {
  const d = desktop(t);
  const r = await d.call('link:start');
  assert.ok(r.port > 0); assert.equal(r.name, 'STUDIO'); assert.ok(Array.isArray(r.addresses));
  assert.deepEqual(await post(r.port, Buffer.from([1, 2, 3])), { status: 200, body: [3, 2, 1] });
  assert.equal((await d.call('link:start')).port, r.port, 'a second start is the same server');
  await d.call('link:stop');
  await assert.rejects(post(r.port, Buffer.from([1])));
});

test('desktop: a message that the page does not open is refused', async (t) => {
  const d = desktop(t, { refuse: true });
  const { port } = await d.call('link:start');
  assert.equal((await post(port, Buffer.from([1]))).status, 403);
});

test('desktop: while the window goes away nobody answers; a phone does not hear that its code is wrong', async (t) => {
  const d = desktop(t, { window: () => null });
  const { port } = await d.call('link:start');
  assert.equal((await post(port, Buffer.from([1]))).status, 504);
});

test('desktop: only the page of the app can use it', async (t) => {
  const d = desktop(t);
  for (const name of ['link:start', 'link:stop', 'link:firewall']) await assert.rejects(d.call(name, { senderFrame: { url: 'https://evil.example/' } }), /not allowed/, name);
  const { port } = await d.call('link:start');
  setTimeout(() => d.ipcMain.emit('link:answer', { senderFrame: { url: 'https://evil.example/' } }, 1, Uint8Array.from([6])), 1);
  assert.deepEqual((await post(port, Buffer.from([4, 5]))).body, [5, 4]);
});

test('desktop: the firewall is changed only on request, with a question of Windows', async (t) => {
  const d = desktop(t);
  await d.call('link:start');
  assert.deepEqual(d.run, []);
  assert.equal(await d.call('link:firewall'), true);
  assert.equal(d.run.length, 1); assert.match(d.run[0], /remoteip=localsubnet/);
  const no = desktop(t, { run: async () => 1 });
  assert.equal(await no.call('link:firewall'), false);
});

test('desktop: the page has no access to Node.js or Electron, only to the four functions of the link', () => {
  const read = (f) => fs.readFileSync(path.join(__dirname, '..', 'desktop', f), 'utf8');
  const main = read('main.js'); const preload = read('preload.js'); const pack = JSON.parse(read('package.json'));
  assert.match(main, /contextIsolation: true/); assert.match(main, /nodeIntegration: false/); assert.match(main, /sandbox: true/); assert.match(main, /preload: path\.join\(__dirname, 'preload\.js'\)/);
  assert.deepEqual([...preload.matchAll(/^ {4}(\w+): /gm)].map((m) => m[1]).sort(), ['firewall', 'start', 'stop']);
  assert.ok(!/exposeInMainWorld\([^)]*ipcRenderer\s*[,)]/.test(preload));
  for (const f of ['main.js', 'preload.js', 'hub.js', 'link.js', 'app/**']) assert.ok(pack.build.files.includes(f), `${f} is in the package`);
});
