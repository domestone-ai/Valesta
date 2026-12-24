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
// The small server of the Windows app (desktop/hub.js): the page for the browser of the phone, and the sealed messages.
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const net = require('node:net');
const zlib = require('node:zlib');
const { createHub, addresses, firewall } = require('../desktop/hub.js');

const PAGE = Buffer.from('<!DOCTYPE html><title>Valesta</title>' + 'x'.repeat(5000));
// One request with full control of its headers.
function request(port, o) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, method: o.method || 'GET', path: o.path || '/', headers: Object.assign({ Host: `127.0.0.1:${port}` }, o.headers), agent: false }, (res) => {
      const parts = [];
      res.on('data', (d) => parts.push(d));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(parts) }));
    });
    req.on('error', reject);
    if (o.body) req.write(o.body);
    req.end();
  });
}
const post = (port, body, headers) => request(port, { method: 'POST', path: '/link', body, headers: Object.assign({ 'Content-Type': 'application/octet-stream', 'Content-Length': body.length }, headers) });
const open = async (t, o) => { const hub = await createHub(Object.assign({ page: PAGE, ask: async (b) => b, port: 0 }, o)); t.after(() => hub.stop()); return hub; };

test('hub: the phone gets the page, compressed, and not again when it did not change', async (t) => {
  const { port } = await open(t);
  const r = await request(port, { headers: { 'Accept-Encoding': 'gzip, deflate' } });
  assert.equal(r.status, 200); assert.equal(r.headers['content-type'], 'text/html; charset=utf-8'); assert.equal(r.headers['content-encoding'], 'gzip');
  assert.deepEqual(zlib.gunzipSync(r.body), PAGE);
  assert.deepEqual((await request(port, {})).body, PAGE);
  assert.equal(r.headers['x-content-type-options'], 'nosniff'); assert.equal(r.headers['x-frame-options'], 'DENY'); assert.equal(r.headers['referrer-policy'], 'no-referrer');
  const again = await request(port, { headers: { 'If-None-Match': r.headers.etag } });
  assert.equal(again.status, 304); assert.equal(again.body.length, 0);
});

test('hub: a message goes to the app and its answer comes back', async (t) => {
  const seen = [];
  const { port } = await open(t, { ask: async (bytes) => { seen.push(bytes); return Uint8Array.from(bytes, (b) => b ^ 255); } });
  const body = Buffer.from([1, 2, 3, 250]);
  const r = await post(port, body);
  assert.equal(r.status, 200); assert.equal(r.headers['content-type'], 'application/octet-stream'); assert.equal(r.headers['cache-control'], 'no-store');
  assert.equal(r.headers['content-length'], '4', 'the app of the phone knows how much to read (LinkCall.java)');
  assert.deepEqual([...r.body], [254, 253, 252, 5]);
  assert.ok(seen[0] instanceof Uint8Array); assert.deepEqual([...seen[0]], [1, 2, 3, 250]);
  const big = Buffer.alloc(3 * 1024 * 1024, 7);
  assert.equal((await post(port, big)).body.length, big.length);
});

test('hub: nothing else is there', async (t) => {
  const { port } = await open(t);
  for (const path of ['/index.html', '/link', '/../main.js', '/%2e%2e/main.js', '/api/project', '/x']) assert.equal((await request(port, { path })).status, 404, path);
  assert.equal((await request(port, { method: 'POST', path: '/' })).status, 405);
  assert.equal((await request(port, { method: 'PUT', path: '/link' })).status, 405);
  assert.equal((await request(port, { method: 'OPTIONS', path: '/link' })).status, 405, 'no site can ask for leave to write here');
});

test('hub: another site cannot use it from a browser', async (t) => {
  const { port } = await open(t);
  assert.equal((await request(port, { headers: { Host: 'evil.example' } })).status, 403, 'a name that points here');
  assert.equal((await post(port, Buffer.from([1]), { Origin: 'https://evil.example' })).status, 403);
  assert.equal((await post(port, Buffer.from([1]), { Origin: `http://127.0.0.1:${port}` })).status, 200);
});

test('hub: a message that the app does not open is refused; after many the address waits', async (t) => {
  const { port } = await open(t, { ask: async (b) => (b[0] === 9 ? b : null), limit: 5 });
  for (let i = 0; i < 5; i++) assert.equal((await post(port, Buffer.from([1]))).status, 403);
  assert.equal((await post(port, Buffer.from([9]))).status, 429, 'also a good one, for a minute');
  assert.equal((await request(port, {})).status, 200, 'the page is still there');
});

test('hub: too long a message, and an app that does not answer', async (t) => {
  const { port } = await open(t, { ask: () => new Promise(() => {}), max: 1000, wait: 50 });
  const r = await post(port, Buffer.alloc(1001)).catch((e) => ({ status: e.code }));
  assert.ok(r.status === 413 || r.status === 'ECONNRESET' || r.status === 'EPIPE', String(r.status));
  assert.equal((await post(port, Buffer.alloc(10))).status, 504);
  const err = await open(t, { ask: async () => { throw new Error('C:/secret'); } });
  const e = await post(err.port, Buffer.alloc(10));
  assert.equal(e.status, 500); assert.ok(!/secret/.test(e.body.toString()));
});

test('hub: many long messages together cannot fill the memory of the computer', async (t) => {
  const { port } = await open(t, { max: 1000 });
  const slow = () => { const req = http.request({ host: '127.0.0.1', port, method: 'POST', path: '/link', headers: { Host: `127.0.0.1:${port}`, 'Content-Length': 1000 }, agent: false }); req.on('error', () => {}); req.write(Buffer.alloc(999)); return req; };
  const held = [slow(), slow()]; // they never end, and their bytes stay here
  const later = () => new Promise((resolve) => { setTimeout(resolve, 150); });
  await later();
  assert.equal((await post(port, Buffer.alloc(500))).status, 503, 'there is no room for one more');
  assert.equal((await request(port, {})).status, 200, 'the page is there for everybody');
  held.forEach((r) => r.destroy());
  await later();
  for (let i = 0; i < 5; i++) assert.equal((await post(port, Buffer.alloc(900))).status, 200, 'the room comes back');
});

test('hub: a busy port moves to the next one, and stop frees it at once', async () => {
  const taken = await createHub({ page: PAGE, ask: async (b) => b, port: 47861 });
  const next = await createHub({ page: PAGE, ask: async (b) => b, port: 47861 });
  assert.equal(taken.port, 47861); assert.equal(next.port, 47862);
  const agent = new http.Agent({ keepAlive: true });
  await new Promise((resolve, reject) => http.get({ host: '127.0.0.1', port: 47861, agent, headers: { Host: '127.0.0.1:47861' } }, (r) => { r.resume(); r.on('end', resolve); }).on('error', reject));
  const t0 = Date.now();
  await taken.stop(); await next.stop();
  assert.ok(Date.now() - t0 < 1500);
  agent.destroy();
  const again = await createHub({ page: PAGE, ask: async (b) => b, port: 47861 });
  assert.equal(again.port, 47861);
  await again.stop();
});

// Hyper-V, WSL and Docker keep blocks of a hundred ports: a program that asks for one of them hears EACCES until the next start of Windows.
test('hub: a port that Windows keeps for itself is skipped; when it keeps all ten, any free one is good', async (t) => {
  const real = net.Server.prototype.listen;
  t.after(() => { net.Server.prototype.listen = real; });
  let kept = 3;
  net.Server.prototype.listen = function listen(port, ...rest) {
    if (port < 47870 || port >= 47870 + kept) return real.call(this, port, ...rest);
    process.nextTick(() => this.emit('error', Object.assign(new Error('listen EACCES'), { code: 'EACCES' })));
    return this;
  };
  assert.equal((await open(t, { port: 47870 })).port, 47873);
  kept = 10;
  const { port } = await open(t, { port: 47870 });
  assert.ok(port > 1023 && (port < 47870 || port >= 47880), String(port));
  assert.equal((await request(port, {})).status, 200);
});

test('hub: the address of the real network comes first; the virtual ones and the VPNs stay as a choice', () => {
  const v4 = (address, mac) => [{ family: 'IPv6', address: 'fe80::1', mac, internal: false }, { family: 'IPv4', address, mac, internal: false }];
  const list = addresses({
    'Tailscale': v4('100.127.242.123', '00:00:00:00:00:00'), 'NordLynx': v4('10.5.0.2', '00:00:00:00:00:00'), 'OpenVPN TAP-Windows6': v4('10.100.0.2', '00:ff:12:34:56:78'),
    'vEthernet (WSL (Hyper-V firewall))': v4('192.168.224.1', '00:15:5d:68:3a:9c'), 'VirtualBox Host-Only Network': v4('192.168.56.1', '0a:00:27:00:00:0b'),
    'Loopback Pseudo-Interface 1': [{ family: 'IPv4', address: '127.0.0.1', mac: '00:00:00:00:00:00', internal: true }],
    'Ethernet': v4('192.168.1.101', 'd8:5e:d3:db:6d:63'), 'Wi-Fi': v4('192.168.1.77', 'd8:5e:d3:db:6d:64'), 'Ethernet 2': v4('169.254.10.2', 'd8:5e:d3:db:6d:65'),
  });
  assert.deepEqual(list.slice(0, 2).map((x) => [x.name, x.address]), [['Wi-Fi', '192.168.1.77'], ['Ethernet', '192.168.1.101']]);
  assert.equal(list.length, 8); assert.ok(!list.some((x) => x.address === '127.0.0.1'));
  assert.equal(list[2].name, 'Ethernet 2', 'an address that a network without a router gives itself comes last among the real ones');
  assert.deepEqual(list.map((x) => x.kind), ['real', 'real', 'real', 'vpn', 'vpn', 'vpn', 'virtual', 'virtual']);
  assert.deepEqual(addresses({}), []);
  assert.deepEqual(addresses({ wlan0: v4('8.8.8.8', 'd8:5e:d3:db:6d:63') }), [], 'a public address is never offered');
});

test('hub: the rule for the Windows firewall is only for this program, its ports and the local network', () => {
  const line = firewall('C:\\Users\\Mario Rossi\\AppData\\Local\\Programs\\Valesta\\Valesta.exe', 47800);
  assert.match(line, /delete rule name=all dir=in program="C:\\Users\\Mario Rossi\\AppData\\Local\\Programs\\Valesta\\Valesta\.exe"/);
  assert.match(line, /add rule name="Valesta" dir=in action=allow protocol=TCP localport=47800-47809 remoteip=localsubnet profile=any program="C:\\Users\\Mario Rossi/);
  for (const bad of ['C:\\a"b.exe', 'C:\\%TEMP%\\x.exe', 'x.exe', '']) assert.equal(firewall(bad, 47800), null, bad);
  assert.equal(firewall('C:\\V\\Valesta.exe', 47803), firewall('C:\\V\\Valesta.exe', 47800), 'the same rule at each start');
  // Windows keeps the ten ports: the server has another one, a new one at each start.
  assert.match(firewall('C:\\V\\Valesta.exe', 51234), /add rule name="Valesta" dir=in action=allow protocol=TCP remoteip=localsubnet profile=any program="C:\\V\\Valesta\.exe"$/);
});
