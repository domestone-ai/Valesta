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
// The app on a simulated iPhone or iPad, on a Mac, with the calls that the tests use for the app in Chrome (link-kit.js). The Debug
// build of the app asks here for its next step (native/ios/App/App/TrialDriver.swift). native/ios/try.sh starts it all and gives:
// VALESTA_IOS, the simulator that runs; VALESTA_IOS_APP, the built app; VALESTA_RESULTS, the folder for the pictures.
const assert = require('node:assert/strict');
const { execFile, spawn } = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { setTimeout: pause } = require('node:timers/promises');
const { promisify } = require('node:util');

const ID = 'com.domestone.valesta';
const SAFARI = 'com.apple.mobilesafari';
const DEVICE = process.env.VALESTA_IOS;
const LIMIT = 20000; // for what the app must do before the test ends
const HOLD = 20000; // a quiet question of the app gets its answer after this time
const run = promisify(execFile);
const simctl = async (...args) => (await run('xcrun', ['simctl', ...args], { maxBuffer: 1 << 26 })).stdout;
const quiet = (p) => p.catch(() => '');
const results = (name) => { const dir = process.env.VALESTA_RESULTS || path.join(__dirname, '..', 'native', 'ios', 'App', 'output'); fs.mkdirSync(dir, { recursive: true }); return path.join(dir, name); };

// The steps for the app, one after the other: every one waits for what the app gives back.
async function driver() {
  const steps = [];
  const open = new Map(); // id → the promise of the step
  let given = null; // the step that the app is doing
  let free = null; // the app waits for a step
  let count = 0;
  let met = null; // called when the app says that it is there
  const answer = (res, step) => { const body = JSON.stringify(step); res.writeHead(200, { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body), Connection: 'close' }); res.end(body); };
  const give = () => { if (!free || !steps.length) return; const { res, timer } = free; free = null; clearTimeout(timer); given = steps.shift(); answer(res, given); };
  const server = http.createServer((req, res) => {
    const parts = [];
    req.on('data', (x) => parts.push(x));
    req.on('end', () => {
      const got = JSON.parse(Buffer.concat(parts).toString('utf8') || '{}');
      if (given && given.id !== got.id && open.has(given.id)) steps.unshift(given); // it did not arrive: the app was behind another one
      given = null;
      const o = open.get(got.id);
      open.delete(got.id);
      if (o && 'error' in got) o.reject(new Error(got.error)); else if (o) o.resolve(got.value);
      if (free) { clearTimeout(free.timer); free.res.destroy(); }
      free = { res, timer: setTimeout(() => { free = null; answer(res, { id: 0, kind: 'none' }); }, HOLD) };
      res.on('close', () => { if (free && free.res === res) { clearTimeout(free.timer); free = null; } });
      if (met) { met(); met = null; }
      give();
    });
  });
  await new Promise((resolve) => { server.listen(0, '127.0.0.1', resolve); });
  const lost = (why) => { steps.length = 0; given = null; open.forEach((o) => o.reject(new Error(why))); open.clear(); if (free) { clearTimeout(free.timer); free.res.destroy(); free = null; } };
  return {
    port: server.address().port,
    step: (kind, x) => new Promise((resolve, reject) => {
      const id = ++count;
      const timer = setTimeout(() => { open.delete(id); reject(new Error(`the app gives no answer to: ${kind} ${JSON.stringify(x || {}).slice(0, 200)}`)); }, LIMIT * 2);
      open.set(id, { resolve: (v) => { clearTimeout(timer); resolve(v); }, reject: (e) => { clearTimeout(timer); reject(e); } });
      steps.push(Object.assign({ id, kind }, x));
      give();
    }),
    here: (time = 60000) => new Promise((resolve, reject) => { const timer = setTimeout(() => reject(new Error('the app does not start')), time); met = () => { clearTimeout(timer); resolve(); }; }),
    lost,
    stop: () => { lost('the test is over'); server.close(); server.closeAllConnections(); },
  };
}

// The way from the app to the computer: the test can cut it, as in a place without a network.
async function way() {
  const calls = new Set();
  const w = { on: true, to: 0 };
  const server = http.createServer((req, res) => {
    const out = http.request({ host: '127.0.0.1', port: w.to, path: req.url, method: req.method, headers: Object.assign({}, req.headers, { host: `127.0.0.1:${w.to}` }), agent: false }, (a) => { res.writeHead(a.statusCode, a.headers); a.pipe(res); });
    out.on('error', () => req.socket.destroy());
    res.on('close', () => out.destroy());
    req.pipe(out);
  });
  server.on('connection', (s) => { if (!w.on) { s.destroy(); return; } calls.add(s); s.on('close', () => calls.delete(s)); });
  await new Promise((resolve) => { server.listen(0, '127.0.0.1', resolve); });
  w.port = server.address().port;
  w.cut = () => { w.on = false; calls.forEach((s) => s.destroy()); };
  w.back = () => { w.on = true; };
  w.stop = () => { server.close(); server.closeAllConnections(); };
  return w;
}

// Where a finger would press an element: it must be on the screen and not under something else.
const reach = (sel) => {
  const el = document.querySelector(sel);
  if (!el) return { why: 'it is not there' };
  if (!el.checkVisibility({ visibilityProperty: true })) return { why: 'it is not visible' };
  if (el.disabled) return { why: 'it is off' };
  const look = () => {
    const r = el.getBoundingClientRect();
    const [x, y] = [(Math.max(r.left, 0) + Math.min(r.right, innerWidth)) / 2, (Math.max(r.top, 0) + Math.min(r.bottom, innerHeight)) / 2];
    const top = document.elementFromPoint(x, y);
    const label = top && top.closest('label');
    return { x: Math.round(x), y: Math.round(y), top, free: !!top && (el.contains(top) || (!!label && label.control === el)) };
  };
  let at = look();
  if (!at.free) { el.scrollIntoView({ block: 'center', inline: 'nearest' }); at = look(); }
  if (!at.free) return { why: `it is under ${at.top ? `<${at.top.tagName.toLowerCase()} id="${at.top.id}" class="${at.top.className}">` : 'the edge'}` };
  return { x: at.x, y: at.y };
};
const press = ([sel, x, y]) => {
  const el = document.querySelector(sel);
  const at = { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerType: 'touch', isPrimary: true };
  for (const type of ['pointerdown', 'pointerup']) el.dispatchEvent(new PointerEvent(type, at));
  if (el.matches('input, textarea, select, button, a[href], [tabindex]')) el.focus();
  el.click();
};
const type = ([sel, value]) => {
  const el = document.querySelector(sel);
  el.focus();
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
};
const choose = ([sel, files]) => {
  const all = new DataTransfer();
  files.forEach((f) => all.items.add(new File([Uint8Array.from(atob(f.data), (c) => c.charCodeAt(0))], f.name, { type: f.type })));
  const el = document.querySelector(sel);
  el.files = all.files;
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
};
const link = () => JSON.stringify({ status: window.ValestaMobile.status, bar: (document.querySelector('#link-bar') || {}).innerText, on: document.activeElement.id || document.activeElement.localName, window: (document.querySelector('dialog[open]') || {}).innerText });
// The screen shows the page of now, and not the one of a moment ago.
const drawn = async () => { for (let i = 0; i < 4; i += 1) await new Promise(requestAnimationFrame); };
const TYPES = { '.png': 'image/png', '.jpg': 'image/jpeg', '.pdf': 'application/pdf', '.json': 'application/json' };

// The page in the app, or in Safari, with the calls of Playwright that the tests use.
function pageOf(d, errors, id = ID) {
  const page = { app: id };
  page.evaluate = async (fn, arg) => {
    const code = `const f = ${typeof fn === 'string' ? `() => (${fn})` : `(${fn})`};\nconst r = await f(arg);\nreturn JSON.stringify(r === undefined ? null : r);`;
    return JSON.parse(await d.step('js', { code, args: { arg: arg === undefined ? null : arg } }));
  };
  page.waitForFunction = async (fn, arg, o) => {
    for (const end = Date.now() + ((o && o.timeout) || LIMIT); ;) {
      const v = await page.evaluate(fn, arg).catch((e) => { if (Date.now() > end) throw e; return null; }); // a page that is starting again
      if (v) return v;
      if (Date.now() > end) throw new Error(`not in time: ${String(fn).slice(0, 300)}`);
      await pause(40);
    }
  };
  page.waitForSelector = (sel) => page.waitForFunction((s) => { const el = document.querySelector(s); return !!el && el.checkVisibility({ visibilityProperty: true }); }, sel);
  page.click = async (sel) => {
    let last = {};
    for (const end = Date.now() + LIMIT; ;) {
      const at = await page.evaluate(reach, sel);
      if (at.x !== undefined && at.x === last.x && at.y === last.y) { await page.evaluate(press, [sel, at.x, at.y]); return; } // it has stopped moving
      if (Date.now() > end) throw new Error(`cannot press ${sel}: ${at.why || 'it moves'}`);
      last = at;
      await pause(50);
    }
  };
  page.innerText = async (sel) => { await page.waitForFunction((s) => !!document.querySelector(s), sel); return page.evaluate((s) => document.querySelector(s).innerText, sel); };
  page.fill = async (sel, value) => { await page.waitForSelector(sel); await page.evaluate(type, [sel, value]); };
  page.setInputFiles = (sel, files) => page.evaluate(choose, [sel, [].concat(files).map((f) => (typeof f === 'string' ? { name: path.basename(f), type: TYPES[path.extname(f)] || '', data: fs.readFileSync(f).toString('base64') }
    : { name: f.name, type: f.mimeType, data: f.buffer.toString('base64') }))]);
  page.locator = (sel) => ({ count: () => page.evaluate((s) => document.querySelectorAll(s).length, sel) });
  page.reload = async () => {
    await page.errors();
    await page.evaluate(() => { window.__before = true; setTimeout(() => location.reload(), 0); });
    await page.waitForFunction(() => !window.__before && !!window.__valesta);
  };
  page.errors = async () => { errors.push(...await page.evaluate(() => (window.__trialErrors || []).splice(0))); };
  page.close = async () => { await page.errors(); await quiet(simctl('terminate', DEVICE, id)); d.lost('the app is closed'); };
  page.screenshot = async (name) => {
    await Promise.race([quiet(page.evaluate(drawn)), pause(2000)]); // a page behind another app does not draw
    return simctl('io', DEVICE, 'screenshot', results(`${name}.png`));
  };
  return page;
}

let dead = false; // it did not start once: the other tests do not wait for it
// The app with nothing in it, or (o.context) closed and started again with what it had. o.prepare(): what to do between the installation
// and the start.
async function app(t, o) {
  const { fakeCamera } = require('./link-kit.js');
  const context = (o && o.context) || { way: await way(), driver: await driver(), errors: [] };
  const d = context.driver;
  const page = pageOf(d, context.errors);
  if (!(o && o.context)) {
    t.after(async () => {
      if (!t.passed) { // what there was on the screen, and where the link was
        await Promise.race([quiet(page.screenshot(`failed ${t.name.replace(/[^\w -]/g, '').slice(0, 60)}`)), pause(5000)]);
        t.diagnostic(await Promise.race([page.evaluate(link).catch(String), pause(3000)]) || 'the page does not answer');
      }
      await quiet(page.errors());
      await quiet(simctl('terminate', DEVICE, ID));
      context.way.stop();
      d.stop();
      assert.deepEqual(context.errors, [], 'no errors in the page of the app');
    });
    await quiet(simctl('terminate', DEVICE, ID));
    await quiet(simctl('uninstall', DEVICE, ID));
    await simctl('install', DEVICE, process.env.VALESTA_IOS_APP);
    if (o && o.prepare) await o.prepare();
  }
  if (dead) throw new Error('the app did not start for an earlier test');
  const here = d.here();
  const at = Date.now();
  await run('xcrun', ['simctl', 'launch', '--terminate-running-process', `--stdout=${results('app.log')}`, `--stderr=${results('app-errors.log')}`, DEVICE, ID], { env: Object.assign({}, process.env, { SIMCTL_CHILD_VALESTA_TRIAL: `127.0.0.1:${d.port}` }) });
  await here.catch((e) => { dead = true; throw e; });
  await page.waitForFunction(() => !!window.__valesta);
  const started = Date.now() - at;
  await page.evaluate(fakeCamera);
  const p = { context, page, at, started, step: d.step, look: () => d.step('look'), name: await page.evaluate(() => window.Capacitor.Plugins.ValestaLink.device().then((x) => x.name)) };
  p.state = (fn, a) => page.evaluate(`(${fn})(window.__valesta.state, ${JSON.stringify(a === undefined ? null : a)})`);
  p.link = async (url) => {
    const [, port, key] = /^http:\/\/127\.0\.0\.1:(\d+)\/#(.+)$/.exec(url);
    context.way.to = Number(port);
    await d.step('open', { url: `valesta://link/${key}?h=127.0.0.1:${context.way.port}` });
  };
  // The page knows how much room the clock and the home bar take, at every start.
  const sides = () => ['t', 'r', 'b', 'l'].map((x) => parseFloat(getComputedStyle(document.documentElement).getPropertyValue(`--safe-${x}`)));
  assert.deepEqual(await page.evaluate(sides), (await p.look()).edges, 'the room of the system');
  p.cut = async () => { context.way.cut(); await page.evaluate(() => { window.dispatchEvent(new Event('offline')); }); };
  p.back = async () => { context.way.back(); await page.evaluate(() => { window.dispatchEvent(new Event('online')); }); };
  return p;
}

// ---------- the page in the Safari of the device, for a person without the app ----------
// In the page: asks for the next step and does it, as TrialDriver.swift in the app.
const steps = async () => {
  window.__trialErrors = [];
  addEventListener('error', (e) => window.__trialErrors.push(String((e.error && e.error.stack) || e.message)));
  addEventListener('unhandledrejection', (e) => window.__trialErrors.push(String((e.reason && e.reason.stack) || e.reason)));
  const Step = (async () => {}).constructor;
  for (let result = { id: 0 }; ;) {
    let step;
    try { step = await (await fetch('/__trial', { method: 'POST', body: JSON.stringify(result) })).json(); } catch (e) { await new Promise((r) => setTimeout(r, 200)); continue; }
    result = { id: step.id };
    if (step.kind !== 'js') continue;
    try { result.value = await new Step('arg', step.code)(step.args.arg); } catch (e) { result.error = String(e); }
  }
};
// The page of the test: it may run the steps, and nothing else changes.
const withSteps = (html) => html.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, (m) => `${m.replace('script-src ', "script-src 'self' 'unsafe-eval' ")}<script src="/__trial.js"></script>`);
const lan = () => Object.values(os.networkInterfaces()).flat().find((x) => x.family === 'IPv4' && !x.internal);
// from: the folder of the web version, or the address that the code of a computer gives. Every page goes through here.
async function safari(t, from) {
  const d = await driver();
  const errors = [];
  const page = pageOf(d, errors, SAFARI);
  const hub = /^http:\/\/(127\.0\.0\.1:(\d+))\/(#.+)$/.exec(from);
  const pass = (req, res, port, headers, change) => {
    const out = http.request({ host: '127.0.0.1', port, path: req.url, method: req.method, headers: Object.assign({}, req.headers, headers), agent: false }, (a) => {
      if (!change) { res.writeHead(a.statusCode, a.headers); a.pipe(res); return; }
      const parts = [];
      a.on('data', (x) => parts.push(x));
      a.on('end', () => { res.writeHead(a.statusCode, { 'Content-Type': a.headers['content-type'] }); res.end(change(Buffer.concat(parts).toString('utf8'))); });
    });
    out.on('error', () => req.socket.destroy());
    res.on('close', () => out.destroy());
    req.pipe(out);
  };
  const server = http.createServer((req, res) => {
    if (req.url === '/__trial') { pass(req, res, d.port); return; }
    if (req.url === '/__trial.js') { res.writeHead(200, { 'Content-Type': 'text/javascript' }); res.end(`(${steps})();`); return; }
    if (hub) { pass(req, res, Number(hub[2]), { host: hub[1], ...(req.headers.origin ? { origin: `http://${hub[1]}` } : {}), 'accept-encoding': 'identity' }, req.method === 'GET' && withSteps); return; }
    const file = path.join(from, req.url === '/' ? 'index.html' : path.normalize(decodeURIComponent(req.url.split('?')[0])));
    if (!file.startsWith(from) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404); res.end(); return; }
    const type = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json', '.png': 'image/png' }[path.extname(file)] || 'text/plain; charset=utf-8';
    res.writeHead(200, { 'Content-Type': type });
    res.end(file.endsWith('.html') ? withSteps(fs.readFileSync(file, 'utf8')) : fs.readFileSync(file));
  });
  await new Promise((resolve) => { server.listen(0, '0.0.0.0', resolve); });
  t.after(async () => {
    await Promise.race([quiet(page.errors()), pause(3000)]); // a window of iOS over the page can hold it
    await quiet(simctl('terminate', DEVICE, SAFARI));
    d.stop();
    server.close();
    server.closeAllConnections();
    assert.deepEqual(errors, [], 'no errors in the page');
  });
  await quiet(simctl('terminate', DEVICE, SAFARI)); // of an earlier test, with another page in front
  const here = d.here();
  // The page of a computer has the address of the computer in the network, where the browser gives it less: no encryption, for example.
  await simctl('openurl', DEVICE, `http://${hub ? lan().address : 'localhost'}:${server.address().port}/${hub ? hub[3] : ''}`);
  await here;
  await page.waitForFunction(() => !!window.__valesta);
  return { page, state: (fn, a) => page.evaluate(`(${fn})(window.__valesta.state, ${JSON.stringify(a === undefined ? null : a)})`) };
}

// ---------- a real finger ----------
// Presses the screen as a person does, in any app, also in the windows of iOS (native/ios/Touch): for the whole file of tests, because
// it takes long to start. The places are the ones of the screen; what has no page has names.
async function finger() {
  const d = await driver();
  const log = fs.openSync(results(`touch ${path.basename(process.argv[1] || '', '.e2e.test.js')}.log`), 'w');
  const tool = spawn('xcodebuild', ['test-without-building', '-xctestrun', process.env.VALESTA_TOUCH, '-destination', `platform=iOS Simulator,id=${DEVICE}`, '-parallel-testing-enabled', 'NO'],
    { env: Object.assign({}, process.env, { TEST_RUNNER_VALESTA_TOUCH: `127.0.0.1:${d.port}` }), stdio: ['ignore', log, log] });
  const over = new Promise((resolve) => { tool.on('exit', resolve); });
  await Promise.race([d.here(220000), over.then((code) => { throw new Error(`the finger does not start (${code}): see touch.log`); })]);
  const names = (x) => ({ names: [].concat(x) });
  return {
    // An element of a page that fills the screen, once it has stopped moving.
    async tap(page, sel, kind = 'tap') {
      let last = {};
      for (const end = Date.now() + LIMIT; ;) {
        const at = await page.evaluate(reach, sel);
        if (at.x !== undefined && at.x === last.x && at.y === last.y) { await d.step(kind, { app: page.app, at: [at.x, at.y] }); return; }
        if (Date.now() > end) throw new Error(`cannot press ${sel}: ${at.why || 'it moves'}`);
        last = at;
        await pause(100);
      }
    },
    press: (name, o) => d.step('tap', Object.assign(names(name), o)), // o: app, type, number (another one of the same name), time (to wait)
    at: (x, y, o) => d.step('tap', Object.assign({ at: [x, y] }, o)),
    hold: (name, o) => d.step('hold', Object.assign(names(name), o)),
    drag: (from, to, o) => d.step('drag', Object.assign({ from, to }, o)),
    wait: (name, o) => d.step('wait', Object.assign(names(name), o)),
    type: (text, o) => d.step('type', Object.assign({ text }, o)),
    see: (app) => d.step('see', { app }),
    ahead: (app, time) => d.step('ahead', { app, time }), // is it the app that the person sees?
    audit: (app) => d.step('audit', { app }),
    turn: (to) => d.step('turn', { to }),
    home: () => d.step('home'),
    front: (app) => d.step('front', { app }),
    async stop() {
      d.step('end').catch(() => {});
      await Promise.race([over, pause(20000)]);
      tool.kill();
      d.stop();
      fs.closeSync(log);
    },
  };
}

module.exports = { app, safari, finger, simctl, results, pause, DEVICE, ID, SAFARI };
