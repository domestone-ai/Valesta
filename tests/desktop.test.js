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
// The Windows app around the phone link (desktop/link.js), its files (desktop/files.js), preload.js and main.js, with a window and an
// ipcMain made here.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const Module = require('node:module');
const os = require('node:os');
const path = require('node:path');
const { EventEmitter } = require('node:events');
const { phoneLink, elevated } = require('../desktop/link.js');
const { appFiles } = require('../desktop/files.js');

const PAGE = 'file:///C:/app/Valesta.html';
function desktop(t, o) {
  const ipcMain = Object.assign(new EventEmitter(), { calls: {}, handle(name, fn) { this.calls[name] = fn; } });
  const good = { senderFrame: { url: PAGE } };
  // The page: it answers each message with its bytes in reverse order.
  const slow = []; // setBackgroundThrottling: whether Windows may slow the page down while its window is out of sight
  const win = { webContents: { setBackgroundThrottling(x) { slow.push(x); }, send(name, id, bytes) { assert.equal(name, 'link:message'); setImmediate(() => ipcMain.emit('link:answer', good, id, o && o.refuse ? null : Uint8Array.from(bytes).reverse())); } } };
  const run = [];
  const link = phoneLink(Object.assign({ ipcMain, window: () => win, trusted: (e) => e.senderFrame.url === PAGE, page: () => Buffer.from('<!DOCTYPE html>app'), port: 0, name: 'STUDIO', program: 'C:\\Valesta\\Valesta.exe',
    run: async (line) => { run.push(line); return 0; }, power: { start: () => 1, stop: () => {} } }, o));
  t.after(() => link.stop());
  return { ipcMain, link, run, slow, call: (name, event) => ipcMain.calls[name](event || good) };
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
  assert.deepEqual(await d.call('link:addresses'), r.addresses, 'the networks of now, while the server runs');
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
  for (const name of ['link:start', 'link:stop', 'link:addresses', 'link:firewall']) await assert.rejects(d.call(name, { senderFrame: { url: 'https://evil.example/' } }), /not allowed/, name);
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
  assert.ok(!d.run[0].includes('localport'), 'the rule is for the port that the server has: here none of the ten');
  const no = desktop(t, { run: async () => 1 });
  assert.equal(await no.call('link:firewall'), false);
});

// Who presses "No" makes Start-Process fail, as a program that is not there does (which asks nothing): neither of the two is a "Done".
test('desktop: a command that Windows did not start as administrator is not a success', { skip: process.platform !== 'win32' }, async () => {
  assert.notEqual(await elevated('exit 0', 'valesta-that-is-not-there.exe'), 0);
});

// Windows goes to sleep after some minutes without a touch, and before that it slows down a window that nobody sees: the timers of the
// page run once in a minute, and a phone that waits for an answer believes that the computer is gone. A visit is longer than that.
test('desktop: the computer stays awake while a phone is at work, and for a while after, also with its window out of sight', async (t) => {
  const asked = [];
  const d = desktop(t, { awake: 150, power: { start: (kind) => { asked.push(kind); return 7; }, stop: (id) => { asked.push(id); } } });
  const { port } = await d.call('link:start');
  assert.deepEqual([asked, d.slow], [[], []], 'a code on the screen asks nothing');
  await post(port, Buffer.from([1]));
  await post(port, Buffer.from([2]));
  assert.deepEqual(asked, ['prevent-app-suspension'], 'asked once; the screen can go dark');
  assert.deepEqual(d.slow.splice(0), [false]);
  await new Promise((r) => setTimeout(r, 400));
  assert.deepEqual(asked.splice(0), ['prevent-app-suspension', 7], 'no phone any more');
  assert.deepEqual(d.slow.splice(0), [true]);
  await post(port, Buffer.from([3]));
  await d.call('link:stop');
  assert.deepEqual(asked, ['prevent-app-suspension', 7], 'the link is closed: at once');
  assert.deepEqual(d.slow, [false, true]);
});

test('desktop: who does not have the code keeps no computer awake', async (t) => {
  const asked = [];
  const d = desktop(t, { refuse: true, power: { start: (kind) => asked.push(kind), stop: () => {} } });
  const { port } = await d.call('link:start');
  await post(port, Buffer.from([1]));
  assert.deepEqual([asked, d.slow], [[], []]);
});

// The files: Electron made here. at: what the person chooses in the window of Windows (null: closed without choosing).
function files(t, o) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'valesta-files-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const ipcMain = { calls: {}, handle(name, fn) { this.calls[name] = fn; } };
  const session = new EventEmitter();
  const seen = { asked: [], printed: [], opened: [], sent: [] };
  const win = { webContents: { printToPDF: async (how) => { seen.printed.push(how); return Buffer.from('%PDF-1.4 the report'); }, send: (...all) => seen.sent.push(all) } };
  const at = o && 'at' in o ? o.at : 'Report.pdf';
  appFiles({ ipcMain, session, window: () => win, trusted: (e) => e.senderFrame.url === PAGE,
    dialog: { showSaveDialog: async (on, how) => { assert.equal(on, win); seen.asked.push(how); return at === null ? { canceled: true, filePath: '' } : { canceled: false, filePath: path.join(dir, at) }; } },
    shell: { openPath: async (file) => { seen.opened.push(file); return ''; } } });
  return { dir, session, seen, call: (name, ...args) => ipcMain.calls[name]({ senderFrame: { url: PAGE } }, ...args), other: (name) => ipcMain.calls[name]({ senderFrame: { url: 'https://evil.example/' } }, 'x') };
}

test('desktop: the PDF goes where the person says, without a print window; the page never sees the folder', async (t) => {
  const d = files(t);
  assert.equal(await d.call('pdf:choose', 'Rapporto_Via-dei-Tigli-4.pdf'), true);
  assert.equal(d.seen.asked[0].defaultPath, 'Rapporto_Via-dei-Tigli-4.pdf');
  assert.deepEqual(d.seen.asked[0].filters, [{ name: 'PDF', extensions: ['pdf'] }]);
  assert.deepEqual(d.seen.printed, [], 'the window is still as it was');
  assert.equal(await d.call('pdf:write'), 'Report.pdf');
  assert.equal(d.seen.printed.length, 1);
  assert.equal(d.seen.printed[0].preferCSSPageSize, true); assert.equal(d.seen.printed[0].printBackground, true);
  assert.equal(fs.readFileSync(path.join(d.dir, 'Report.pdf'), 'utf8'), '%PDF-1.4 the report');
  assert.equal(await d.call('pdf:open'), true);
  assert.deepEqual(d.seen.opened, [path.join(d.dir, 'Report.pdf')]);
});

test('desktop: a window closed without choosing leaves nothing, and nothing is written twice', async (t) => {
  const no = files(t, { at: null });
  assert.equal(await no.call('pdf:choose', 'a.pdf'), false);
  assert.equal(await no.call('pdf:write'), '');
  assert.equal(await no.call('pdf:open'), false);
  assert.deepEqual([no.seen.printed, no.seen.opened, fs.readdirSync(no.dir)], [[], [], []]);
  const d = files(t);
  await d.call('pdf:choose', 'a.pdf');
  await d.call('pdf:write');
  assert.equal(await d.call('pdf:write'), '', 'one choice, one file');
});

test('desktop: a file that cannot be written is said', async (t) => {
  const d = files(t);
  fs.mkdirSync(path.join(d.dir, 'Report.pdf')); // here nobody can write a file with this name, as when another program holds it
  await d.call('pdf:choose', 'a.pdf');
  assert.equal(await d.call('pdf:write'), '');
  assert.equal(await d.call('pdf:open'), false);
});

test('desktop: the name that the page proposes is only a name, and the file is always a PDF', async (t) => {
  const d = files(t, { at: 'mine' });
  await d.call('pdf:choose', '..\\..\\Windows\\a:b*c?.pdf');
  assert.doesNotMatch(d.seen.asked[0].defaultPath, /[<>:"/\\|?*]/);
  assert.match(d.seen.asked[0].defaultPath, /\.pdf$/);
  assert.equal(await d.call('pdf:write'), 'mine.pdf');
  await d.call('pdf:choose', '');
  assert.equal(d.seen.asked[1].defaultPath, 'Valesta.pdf');
});

test('desktop: the page hears whether a file that it saves is there or the window was closed', (t) => {
  const d = files(t);
  for (const [state, ok] of [['completed', true], ['cancelled', false], ['interrupted', false]]) {
    const item = Object.assign(new EventEmitter(), { options: [], setSaveDialogOptions(x) { this.options.push(x); } });
    d.session.emit('will-download', {}, item);
    assert.deepEqual(item.options, [{ title: 'Valesta' }], 'without a title the window shows the address of the file in the page');
    item.emit('done', {}, state);
    assert.deepEqual(d.seen.sent.pop(), ['file:done', ok], state);
  }
});

test('desktop: only the page of the app has files', async (t) => {
  const d = files(t);
  for (const name of ['pdf:choose', 'pdf:write', 'pdf:open']) await assert.rejects(d.other(name), /not allowed/, name);
  assert.deepEqual(d.seen.asked, []);
});

// Tried in the app itself with forcefullyCrashRenderer(): without this the window stays empty, and says nothing.
test('desktop: a page that dies is opened again, but not one that dies again at once', () => {
  const main = fs.readFileSync(path.join(__dirname, '..', 'desktop', 'main.js'), 'utf8');
  const body = /win\.webContents\.on\('render-process-gone', \(event, details\) => \{([\s\S]*?)\n {2}\}\);/.exec(main);
  assert.ok(body, 'main.js hears that the page is gone');
  let now = 1e6; let loads = 0; let died = 0;
  const gone = (reason) => { died = new Function('details', 'Date', 'win', 'PAGE', 'died', `${body[1]}; return died;`.replace(/return;/, 'return died;'))({ reason }, { now: () => now }, { loadFile: () => { loads += 1; } }, 'page', died); };
  gone('clean-exit'); assert.equal(loads, 0, 'the window was closed');
  gone('oom'); assert.equal(loads, 1);
  now += 5000; gone('crashed'); assert.equal(loads, 1, 'it would go on for ever');
  now += 120000; gone('crashed'); assert.equal(loads, 2);
});

// main.js with an Electron made here: what it asks for its window on a screen with this room.
async function windowOn(workArea) {
  const heard = (o) => Object.assign(new EventEmitter(), o);
  const asked = [];
  class BrowserWindow extends EventEmitter {
    constructor(o) { super(); asked.push(o); this.webContents = heard({ setWindowOpenHandler() {} }); }
    loadFile() {}
  }
  const electron = { app: heard({ requestSingleInstanceLock: () => true, setAppUserModelId() {}, whenReady: () => Promise.resolve() }), BrowserWindow, dialog: {}, ipcMain: heard({ handle() {} }), Menu: { setApplicationMenu() {} },
    nativeTheme: {}, powerSaveBlocker: {}, screen: { getPrimaryDisplay: () => ({ workArea }) }, session: { defaultSession: heard({ setPermissionRequestHandler() {} }) }, shell: {} };
  const load = Module._load;
  const file = require.resolve('../desktop/main.js');
  Module._load = (name, ...rest) => (name === 'electron' ? electron : load(name, ...rest));
  try { delete require.cache[file]; require(file); await new Promise((r) => setImmediate(r)); } finally { Module._load = load; delete require.cache[file]; }
  assert.equal(asked.length, 1);
  return asked[0];
}
// Electron makes a window as small as the screen, but not smaller than its least size: the foot of the app was under the bar of Windows.
test('desktop: the window has its place of the last time, and fits a small screen', async () => {
  const large = await windowOn({ x: 0, y: 0, width: 2560, height: 1392 });
  assert.deepEqual([large.minWidth, large.minHeight], [960, 640]);
  assert.ok(large.name && large.windowStatePersistence === true, 'Electron keeps its place, its size and whether it is maximised');
  const small = await windowOn({ x: 0, y: 0, width: 1093, height: 566 }); // 1366 × 768 at 125 %
  assert.deepEqual([small.minWidth, small.minHeight], [960, 566]);
});

test('desktop: the page has no access to Node.js or Electron, only to the functions of the link and of its files', () => {
  const read = (f) => fs.readFileSync(path.join(__dirname, '..', 'desktop', f), 'utf8');
  const main = read('main.js'); const preload = read('preload.js'); const pack = JSON.parse(read('package.json'));
  assert.match(main, /contextIsolation: true/); assert.match(main, /nodeIntegration: false/); assert.match(main, /sandbox: true/); assert.match(main, /preload: path\.join\(__dirname, 'preload\.js'\)/);
  assert.deepEqual([...preload.matchAll(/^ {4}(\w+): /gm)].map((m) => m[1]).sort(), ['addresses', 'choose', 'firewall', 'open', 'saved', 'start', 'stop', 'write']);
  assert.ok(!/exposeInMainWorld\([^)]*ipcRenderer\s*[,)]/.test(preload));
  for (const f of ['main.js', 'preload.js', 'hub.js', 'link.js', 'files.js', 'app/**']) assert.ok(pack.build.files.includes(f), `${f} is in the package`);
});
