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
// What the tests of the phone link share: the computer (the app in Chrome, with the real server of the Windows app,
// desktop/hub.js), a phone on the page of the computer, and the Android app (the same page with the native side replaced here).
const { before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const zlib = require('node:zlib');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright-core');
const { createHub } = require('../desktop/hub.js');
const ANDROID = require('./android.js');
const { appleLetters } = require('./edges.js');

const APP = path.join(__dirname, '..', 'dist', 'Valesta.html');
const PHONE = { locale: 'it-IT', viewport: { width: 384, height: 752 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, ...ANDROID };
let browser = null;
let desk = null;
let page0 = null;
const made = []; // the folders of the pictures of the tests

before(async () => {
  assert.ok(fs.existsSync(APP), 'build first: python -I build.py');
  page0 = fs.readFileSync(APP);
  for (const channel of ['chrome', 'msedge']) {
    try { browser = await chromium.launch({ channel, headless: true, ignoreDefaultArgs: ['--hide-scrollbars'], args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] }); break; } catch (e) { /* try the next browser */ }
  }
  assert.ok(browser, 'Chrome or Edge not found');
  desk = process.env.VALESTA_ENGINE ? await chromium.chrome() : browser; // the Windows app is Chrome also when the phone is Safari
});
after(async () => { if (browser) await browser.close(); if (desk && desk !== browser) await desk.close(); made.forEach((dir) => fs.rmSync(dir, { recursive: true, force: true })); });

const watch = (t, page, who) => {
  const errors = [];
  page.on('pageerror', (e) => { if (!/^Fetch API cannot load/.test(e)) errors.push(String(e)); }); // WebKit writes so of a request that ended with its page or its server
  page.setDefaultTimeout(process.env.VALESTA_ENGINE ? 40000 : 20000); // a step that cannot go on says where it is before the time of the test ends
  t.after(() => assert.deepEqual(errors, [], `no errors in the page of the ${who}`));
};
const ready = (page) => page.waitForFunction(() => !!window.__valesta);
// The computer: the app as the Windows app opens it, with a bridge to the real server. Its port is one that no system gives to the
// connections that go out: on Linux such a port stays taken for a minute after the connection, and a computer opened again would have another.
const somePort = () => 29200 + Math.floor(Math.random() * 3500);
async function computer(t) {
  const context = await desk.newContext({ locale: 'it-IT', viewport: { width: 1440, height: 900 } });
  const c = { hub: null, port: 0, starts: 0, firewall: 0, nets: [{ name: 'Wi-Fi', address: '127.0.0.1', kind: 'real' }, { name: 'NordLynx', address: '10.5.0.2', kind: 'vpn' }] };
  t.after(async () => { if (c.hub) await c.hub.stop(); await context.close(); });
  await context.exposeFunction('__start', async () => {
    c.starts += 1;
    c.hub = await createHub({ page: page0, port: c.port || somePort(), ask: async (bytes) => { const out = await c.page.evaluate((s) => window.__answer(s), Buffer.from(bytes).toString('base64')).catch(() => undefined); return typeof out === 'string' ? Buffer.from(out, 'base64') : out; } });
    c.port = c.hub.port; // the next start takes the same one, as on the computer
    return { port: c.hub.port, addresses: c.nets, name: 'STUDIO', firewall: true };
  });
  await context.exposeFunction('__stop', async () => { const h = c.hub; c.hub = null; if (h) await h.stop(); });
  await context.exposeFunction('__firewall', async () => { c.firewall += 1; return true; });
  await context.exposeFunction('__addresses', async () => c.nets);
  await context.addInitScript(() => {
    let fn = null;
    const bytes = (s) => Uint8Array.from(atob(s), (x) => x.charCodeAt(0));
    const text = (b) => { let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode.apply(null, b.subarray(i, i + 8192)); return btoa(s); };
    window.__answer = async (s) => { const r = fn ? await fn(bytes(s)) : null; return r ? text(r) : null; };
    window.ValestaDesktop = { link: { start: (f) => { fn = f; return window.__start(); }, stop: () => { fn = null; return window.__stop(); }, firewall: () => window.__firewall(), addresses: () => window.__addresses() } };
  });
  // The Windows app is opened, or closed and opened again.
  c.restart = async () => {
    if (c.page) await c.page.close();
    if (c.hub) await c.hub.stop();
    c.hub = null;
    c.page = await context.newPage();
    watch(t, c.page, 'computer');
    await c.page.goto(pathToFileURL(APP).href);
    await ready(c.page);
  };
  await c.restart();
  c.state = (fn, a) => c.page.evaluate(`(${fn})(window.__valesta.state, ${JSON.stringify(a === undefined ? null : a)})`);
  c.url = async () => { if (!await c.page.locator('#dlg .ph-qr svg.qr').count()) await c.page.click('#tb-phone'); await c.page.waitForSelector('#dlg .ph-qr svg.qr'); return c.page.evaluate(() => window.__valesta.phone.url); };
  return c;
}
async function phone(t, url, o) {
  const context = (o && o.context) || await browser.newContext(Object.assign({}, PHONE, o && o.as));
  if (!(o && o.context)) t.after(() => context.close());
  const page = await context.newPage();
  watch(t, page, 'phone');
  await page.goto(url);
  await ready(page);
  if (!(o && o.quick)) await phase(page, 'on');
  return { context, page, state: (fn, a) => page.evaluate(`(${fn})(window.__valesta.state, ${JSON.stringify(a === undefined ? null : a)})`) };
}
const WAIT = process.env.VALESTA_IOS || process.env.VALESTA_ENGINE ? 25000 : 8000; // a simulator and the engine of Safari are slower
const phase = (page, p) => page.waitForFunction((x) => { const b = document.querySelector('#link-bar'); return b && b.dataset.phase === x; }, p, { timeout: WAIT });
// The page of a phone goes out of sight, as when the camera is over it, or comes back. (Playwright keeps every page in sight.)
// touch: the phone does not say that the page is back; the first thing that the page hears is a finger.
const sight = (page, seen, touch) => page.evaluate(([x, finger]) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => !x }); if (finger) document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch' })); else document.dispatchEvent(new Event('visibilitychange')); }, [seen, !!touch]);
// A button that a finger, or the mouse, holds down while something else happens.
const hold = async (d, sel, meanwhile) => {
  const r = await d.page.locator(sel).boundingBox();
  await d.page.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
  await d.page.mouse.down();
  await meanwhile();
  await d.page.mouse.up();
};
// What the bar of the link says from now on: bar(page) → a function that gives it all.
const bar = async (page) => {
  await page.evaluate(() => { const el = document.querySelector('#link-bar'); const said = window.__said = [el.innerText.trim()]; new MutationObserver(() => { const x = el.innerText.trim(); if (x !== said[said.length - 1]) said.push(x); }).observe(el, { childList: true, subtree: true, characterData: true, attributes: true }); });
  return () => page.evaluate(() => window.__said);
};
// Waits until a condition is true: on the valuation of a device, or any other.
const soon = async (fn, what, time) => { for (const end = Date.now() + (time || WAIT); !await fn();) { if (Date.now() > end) assert.fail(`not in time: ${what}`); await new Promise((r) => setTimeout(r, 40)); } };
const until = (d, fn, a, what, time) => soon(() => d.state(fn, a), what || String(fn), time);
// A picture as large as a photo is for the link: noise, so it does not become small.
const png = (file, seed) => {
  const w = 200; const h = 150;
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let i = 0, x = seed; i < raw.length; i++) { x = (x * 1103515245 + 12345) % 2147483648; raw[i] = i % (w * 3 + 1) ? (x >> 8) & 255 : 0; }
  const part = (type, data) => { const b = Buffer.alloc(12 + data.length); b.writeUInt32BE(data.length, 0); b.write(type, 4, 'latin1'); data.copy(b, 8); b.writeUInt32BE(zlib.crc32(b.subarray(4, 8 + data.length)), 8 + data.length); return b; };
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2;
  made.push(fs.mkdtempSync(path.join(os.tmpdir(), 'valesta-link-')));
  const f = path.join(made[made.length - 1], file);
  fs.writeFileSync(f, Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), part('IHDR', head), part('IDAT', zlib.deflateSync(raw)), part('IEND', Buffer.alloc(0))]));
  return f;
};
const note = (page, text) => page.evaluate((x) => { const s = window.__valesta; s.goStep('features'); const el = document.querySelector('[data-bind="subject.notes"]'); el.value = x; el.dispatchEvent(new Event('input', { bubbles: true })); }, text);
// The camera sees a wall and, held a little crooked, the code that the test puts there: window.__code.
function fakeCamera() {
  MediaDevices.prototype.getUserMedia = async () => { // on the prototype: WebKit does not keep what is written on navigator.mediaDevices
    if (window.__noCamera) throw new DOMException('not allowed', 'NotAllowedError');
    const [canvas, scene] = [0, 1].map(() => Object.assign(document.createElement('canvas'), { width: 720, height: 1280 }));
    const g = scene.getContext('2d');
    const draw = (code) => { // once for every code: a slow machine must have time for the reader
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.fillStyle = '#7d766a';
      g.fillRect(0, 0, 720, 1280);
      if (!code) return;
      const q = window.QR.encode(code);
      g.setTransform(9.2, 1.1, -0.9, 8.4, 360, 640);
      g.fillStyle = '#f4f2ec';
      g.fillRect(-q.size / 2 - 4, -q.size / 2 - 4, q.size + 8, q.size + 8);
      g.fillStyle = '#26221d';
      for (let y = 0; y < q.size; y++) for (let x = 0; x < q.size; x++) if (q.get(x, y)) g.fillRect(x - q.size / 2, y - q.size / 2, 1.02, 1.02);
    };
    let there;
    setInterval(() => {
      if (there !== (window.__code || '')) draw(there = window.__code || '');
      canvas.getContext('2d').drawImage(scene, 0, 0);
    }, 60);
    return canvas.captureStream(20);
  };
}
// The name that the page of the app gives itself on iOS: an iPad says that it is a Mac.
const AGENT = { iphone: 'iPhone; CPU iPhone OS 18_7 like Mac OS X', ipad: 'Macintosh; Intel Mac OS X 10_15_7' };
const agent = (screen) => ({ userAgent: `Mozilla/5.0 (${AGENT[screen && Math.min(screen.width, screen.height) > 700 ? 'ipad' : 'iphone']}) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148` });
// The Android app: the page at the address of the app, with the native side replaced here (o.platform: 'ios' for the iPhone app). o.context:
// the app started again, with the archive that it had. p.link(url): a code opened with the app. p.cut() and p.back(): the network goes and
// comes back. p.calls(name): what the page asked to the native side. With VALESTA_IOS it is the real app, in a simulator (ios-kit.js).
async function app(t, o) {
  if (process.env.VALESTA_IOS) return require('./ios-kit.js').app(t, o);
  const context = (o && o.context) || await browser.newContext(Object.assign({}, PHONE, o && o.platform === 'ios' && agent(o.screen), o && o.screen && { viewport: o.screen }));
  const side = context.side = context.side || { net: true, open: null, calls: new Set(), files: new Map(), times: new Map(), first: true };
  if (side.first) {
    side.first = false;
    t.after(() => context.close());
    await context.route('https://localhost/**', (r) => r.fulfill({ contentType: 'text/html; charset=utf-8', body: page0 }));
    // The files of the app: "FOLDER/path" → text. side.times: when one was written, if not now.
    await context.exposeFunction('__fs', (op, x) => {
      const at = x.path ? `${x.directory}/${x.path}` : x.directory;
      if (op === 'write') { side.files.set(at, x.data); side.times.delete(at); return { uri: `file:///${x.directory.toLowerCase()}/${x.path}` }; }
      const under = [...side.files.keys()].filter((k) => k.startsWith(`${at}/`));
      if (op === 'list' || op === 'rmdir' ? !under.length : !side.files.has(at)) throw new Error('File does not exist');
      const written = (keys) => Math.max(...keys.map((k) => side.times.get(k) || Date.now()));
      if (op === 'list') {
        return { files: [...new Set(under.map((k) => k.slice(at.length + 1).split('/')[0]))].map((name) => (side.files.has(`${at}/${name}`)
          ? { name, type: 'file', mtime: written([`${at}/${name}`]) } : { name, type: 'directory', mtime: written(under.filter((k) => k.startsWith(`${at}/${name}/`))) })) };
      }
      if (op === 'rmdir') { under.forEach((k) => side.files.delete(k)); return {}; }
      if (op === 'delete') { side.files.delete(at); return {}; }
      return { data: side.files.get(at) };
    });
    await context.exposeFunction('__opened', () => { const x = side.open; side.open = null; return x || {}; });
    await context.exposeFunction('__post', (address, body, timeout) => new Promise((resolve, reject) => {
      if (side.closed) { reject(new Error('closed')); return; }
      if (!side.net) { reject(new Error('no network')); return; }
      const [host, port] = address.split(':');
      const r = http.request({ host, port, path: '/link', method: 'POST', agent: false, timeout }, (a) => {
        const parts = [];
        a.on('data', (x) => parts.push(x));
        a.on('end', () => resolve({ status: a.statusCode, body: Buffer.concat(parts).toString('base64') }));
      });
      side.calls.add(r);
      r.on('close', () => side.calls.delete(r));
      r.on('error', reject);
      r.end(Buffer.from(body, 'base64'));
    }));
    await context.addInitScript(([platform]) => {
      const heard = {};
      const calls = window.__calls = [];
      const does = (name, fn) => async (x) => { calls.push([name, x]); return fn ? fn(x) : {}; };
      window.__fire = (name) => heard[name] && heard[name]();
      const sheet = () => ({ title: document.title, printing: document.body.classList.contains('printing') }); // the page while it becomes a PDF
      window.Capacitor = {
        isNativePlatform: () => true, getPlatform: () => platform, convertFileSrc: (x) => x,
        Plugins: {
          ValestaSystem: {
            theme: does('theme'), opened: () => window.__opened(), saveAs: does('saveAs', () => ({ saved: !window.__back })), settings: does('settings'), camera: does('camera', () => ({ allowed: !window.__noCamera })), position: does('position', () => ({ lat: 45.4642, lon: 9.19, accuracy: 6 })),
            addListener: (name, fn) => { heard[name] = fn; },
          },
          Filesystem: { writeFile: (x) => window.__fs('write', x), readFile: (x) => window.__fs('read', x), deleteFile: (x) => window.__fs('delete', x), readdir: (x) => window.__fs('list', x), rmdir: (x) => window.__fs('rmdir', x) },
          Share: { share: does('share', () => { if (window.__back) throw new Error('Share canceled'); return {}; }) },
          // Android writes the PDF and gives its place (__noPdf: it cannot; __slow: it waits for __answer()); the iPhone shows its own window.
          ValestaPrint: Object.assign({ print: (x) => does('print')(Object.assign(sheet(), x)) }, platform === 'android' && {
            pdf: (x) => does('pdf', async () => {
              if (window.__noPdf) throw new Error('The PDF was not made');
              if (window.__slow) await new Promise((resolve) => { window.__answer = resolve; });
              return { path: `file:///cache/report/${x.name}.pdf` };
            })(Object.assign(sheet(), x)),
          }),
          ValestaLink: { post: (x) => window.__post(x.address, x.body, x.timeout).catch((e) => { throw /closed/.test(e.message) ? Object.assign(e, { code: 'noPermission' }) : e; }), device: async () => ({ name: 'Telefono di prova' }) },
        },
      };
    }, [(o && o.platform) || 'android']);
    await context.addInitScript(fakeCamera);
    if (o && o.letters) await context.addInitScript(appleLetters, o.letters);
  }
  const page = await context.newPage();
  watch(t, page, 'app');
  const p = { context, page, side, name: 'Telefono di prova', calls: (name) => page.evaluate((x) => window.__calls.filter((c) => c[0] === x).map((c) => c[1]), name), state: (fn, a) => page.evaluate(`(${fn})(window.__valesta.state, ${JSON.stringify(a === undefined ? null : a)})`) };
  p.open = async (x) => { side.open = x; await page.evaluate(() => window.__fire('opened')); };
  p.link = (url) => p.open({ link: url.replace(/^http:\/\/([^/]+)\/#(.+)$/, 'valesta://link/$2?h=$1') });
  p.cut = async () => { side.net = false; side.calls.forEach((r) => r.destroy()); await page.evaluate(() => window.dispatchEvent(new Event('offline'))); };
  p.back = async () => { side.net = true; await page.evaluate(() => window.dispatchEvent(new Event('online'))); };
  await page.goto('https://localhost/');
  await ready(page);
  return p;
}
// A valuation of its own, opened on a device from a file.
async function make(d, id, address, change) {
  const x = await d.state((s) => s);
  x.meta.id = id;
  x.subject.address = address;
  x.photos = [];
  if (change) change(x);
  await d.page.setInputFiles('#file-open', { name: `${id}.json`, mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(x)) });
  await until(d, (s, i) => s.meta.id === i, id, `${address} is open`);
}
// A valuation in the archive of a device: its record, or null.
const filed = (d, id) => d.page.evaluate((x) => window.ValestaStore.get(x).then((r) => r || null), id);

module.exports = { computer, phone, app, make, filed, ready, phase, sight, hold, bar, soon, until, png, note, fakeCamera };
