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
/* The small server of the phone link, in the main process of the Windows app. It runs only while the window asks for it.
 * GET /       the app, for the browser of a phone on the same network. The page has nothing of the valuations in it.
 * POST /link  a message sealed with the key of the QR code (src/js/wire.js). The server cannot read it: it passes the bytes to
 *             the window, which has the key, and gives back the answer. Without the key there is nothing to get here.
 * No other path, no other site (Host and Origin are checked), a limit for the size of a message, for all of them together and for
 * those that do not open. */
'use strict';
const http = require('http');
const os = require('os');
const zlib = require('zlib');
const crypto = require('crypto');

const PORT = 47800; // the same as Link.PORT in src/js/link.js
const PORTS = 10;
const MAX = 96 * 1024 * 1024; // a picture of 64 MB, as text, with its box
const WAIT = 45000;
const MINUTE = 60000;

// ---------- the addresses of this computer ----------
const VPN = /tailscale|nordlynx|wireguard|openvpn|\btap\b|\btun|utun|ppp|vpn|zerotier|hamachi|proton|mullvad|surfshark|expressvpn|cisco|fortinet|globalprotect/i;
const VIRTUAL = /vethernet|wsl|hyper-v|virtualbox|vmware|vmnet|docker|br-|virbr|bluetooth|loopback/i;
const VIRTUAL_MAC = /^(00:00:00:00:00:00|00:15:5d|0a:00:27|00:50:56|00:0c:29|00:05:69|02:42)/i;
const isPrivate = (a) => /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)/.test(a);
// The real networks first (Wi-Fi, then cable), then those that a phone reaches only in special cases.
function addresses(interfaces) {
  const list = [];
  Object.entries(interfaces || os.networkInterfaces()).forEach(([name, all]) => (all || []).forEach((a) => {
    if ((a.family !== 'IPv4' && a.family !== 4) || a.internal || !isPrivate(a.address)) return;
    const kind = VPN.test(name) || a.address.startsWith('100.') ? 'vpn' : VIRTUAL.test(name) || VIRTUAL_MAC.test(a.mac) ? 'virtual' : 'real';
    const rank = (kind === 'real' ? 0 : kind === 'vpn' ? 20 : 30) + (a.address.startsWith('169.254.') ? 10 : 0) + (/wi-?fi|wlan|wireless/i.test(name) ? 0 : 1);
    list.push({ name, address: a.address, kind, rank });
  }));
  return list.sort((a, b) => a.rank - b.rank).map(({ name, address, kind }) => ({ name, address, kind }));
}

// The commands for the Windows firewall: a rule for this program, its ports and the local network. The rules that Windows made
// when its question was closed with "Cancel" go away first: a rule that blocks wins over one that allows. A server outside the ten
// ports has another one at each start: its rule is for the program alone.
function firewall(program, port) {
  if (!/^[A-Za-z]:\\[^"%]+\.exe$/i.test(String(program || ''))) return null;
  const ports = port >= PORT && port < PORT + PORTS ? ` localport=${PORT}-${PORT + PORTS - 1}` : '';
  return `netsh advfirewall firewall delete rule name=all dir=in program="${program}" & netsh advfirewall firewall add rule name="Valesta" dir=in action=allow `
    + `protocol=TCP${ports} remoteip=localsubnet profile=any program="${program}"`;
}

// o: page (Buffer), ask(bytes) → bytes or null (it does not open), port, and for the tests max, wait, limit.
async function createHub(o) {
  const max = o.max || MAX;
  const wait = o.wait || WAIT;
  const limit = o.limit || 30;
  const packed = zlib.gzipSync(o.page);
  const etag = `"${crypto.createHash('sha256').update(o.page).digest('hex').slice(0, 24)}"`;
  const wrong = new Map(); // address → messages that did not open, and since when
  let held = 0; // bytes of all the messages that are here now: a device of the network cannot fill the memory of the computer
  let port = 0;

  const send = (res, status, body, headers) => {
    res.writeHead(status, Object.assign({ 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer', 'Content-Type': 'text/plain; charset=utf-8' },
      body === undefined ? {} : { 'Content-Length': Buffer.byteLength(body) }, headers));
    res.end(body);
  };
  const read = (req, mine) => new Promise((resolve, reject) => {
    const refuse = (status) => { mine.over = true; reject(Object.assign(new Error('too long'), { status })); };
    if (Number(req.headers['content-length']) > max) { refuse(413); return; }
    const parts = [];
    req.on('data', (d) => {
      if (mine.over) return;
      mine.size += d.length;
      held += d.length;
      if (mine.size > max) refuse(413); else if (held > max * 2) refuse(503); else parts.push(d);
    });
    req.on('end', () => resolve(new Uint8Array(Buffer.concat(parts))));
    req.on('error', reject);
    req.on('close', () => reject(new Error('gone')));
  });
  const blocked = (from) => { const w = wrong.get(from); if (w && Date.now() - w.since > MINUTE) wrong.delete(from); return !!w && w.count >= limit && Date.now() - w.since <= MINUTE; };
  const count = (from) => { const w = wrong.get(from) || { count: 0, since: Date.now() }; w.count += 1; wrong.set(from, w); };

  async function message(req, res) {
    const from = req.socket.remoteAddress;
    if (blocked(from)) { send(res, 429, 'Wait'); return; }
    const mine = { size: 0, over: false };
    let timer;
    try {
      let bytes;
      try { bytes = await read(req, mine); } catch (e) { if (e.status) { send(res, e.status, 'Too long', { Connection: 'close' }); req.destroy(); } return; }
      const late = new Promise((resolve) => { timer = setTimeout(() => resolve(undefined), wait); });
      const answer = await Promise.race([Promise.resolve(o.ask(bytes)), late]);
      if (answer === undefined) send(res, 504, 'No answer');
      else if (answer === null) { count(from); send(res, 403, 'Not opened'); }
      else send(res, 200, Buffer.from(answer.buffer, answer.byteOffset, answer.byteLength), { 'Content-Type': 'application/octet-stream' });
    } catch (e) { send(res, 500, 'Error'); } finally { clearTimeout(timer); held -= mine.size; }
  }
  function handle(req, res) {
    const host = String(req.headers.host || '');
    const [name] = host.split(':');
    if (host !== `${name}:${port}` || !(isPrivate(name) || name === '127.0.0.1')) { send(res, 403, 'Not here'); return; }
    if (req.headers.origin && req.headers.origin !== `http://${host}`) { send(res, 403, 'Not here'); return; }
    if (req.url === '/link' && req.method === 'POST') { message(req, res); return; }
    if (req.method !== 'GET' && req.method !== 'HEAD') { send(res, 405, 'No', { Allow: 'GET' }); return; }
    if (req.url !== '/') { send(res, 404, 'Not found'); return; }
    const headers = { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache', ETag: etag, Vary: 'Accept-Encoding' };
    if (req.headers['if-none-match'] === etag) { send(res, 304, undefined, headers); return; }
    if (/\bgzip\b/.test(req.headers['accept-encoding'] || '')) send(res, 200, packed, Object.assign(headers, { 'Content-Encoding': 'gzip' }));
    else send(res, 200, o.page, headers);
  }

  const listen = (at) => new Promise((resolve, reject) => {
    const server = http.createServer(handle);
    server.maxConnections = 64;
    server.headersTimeout = 10000;
    server.requestTimeout = 120000;
    server.on('clientError', (e, socket) => socket.destroy());
    server.once('error', reject);
    server.listen(at, '0.0.0.0', () => { server.removeListener('error', reject); resolve(server); });
  });
  const first = o.port === undefined ? PORT : o.port;
  let server = null;
  // Another program can have a port, and Windows can keep some for itself (EACCES), also all of these ones: then any free one.
  for (let i = 0; !server; i++) {
    try { server = await listen(first && i < PORTS ? first + i : 0); } catch (e) { if (!['EADDRINUSE', 'EACCES'].includes(e.code) || i >= PORTS) throw e; }
  }
  port = server.address().port;
  return {
    port,
    stop: () => new Promise((resolve) => { server.close(() => resolve()); server.closeAllConnections(); }),
  };
}
module.exports = { createHub, addresses, firewall, PORT };
