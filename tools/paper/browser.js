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
// Drives a headless Chromium browser (Edge or Chrome) over the DevTools protocol, with no dependency: prints a page to
// a tagged PDF with bookmarks, takes screenshots and evaluates scripts. Node.js 22 or later (fetch and WebSocket).
// Each run has a profile folder of its own in the temporary folder and leaves nothing behind: the browser is closed over
// DevTools, ended with its child processes when it does not close, and its profile is removed.
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn, spawnSync, execFileSync } = require('child_process');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function findBrowser() {
  const env = process.env.PAPER_BROWSER;
  const pf86 = process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)';
  const pf = process.env.ProgramFiles || 'C:\\Program Files';
  const list = [env, path.join(pf86, 'Microsoft', 'Edge', 'Application', 'msedge.exe'), path.join(pf, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
    path.join(pf, 'Google', 'Chrome', 'Application', 'chrome.exe'), path.join(pf86, 'Google', 'Chrome', 'Application', 'chrome.exe'),
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/microsoft-edge'];
  const found = list.find((p) => p && fs.existsSync(p));
  if (!found) throw new Error('no Chromium browser found: set PAPER_BROWSER to its executable');
  return found;
}

const fileUrl = (p) => 'file:///' + path.resolve(p).replace(/\\/g, '/').replace(/^\/+/, '');

// On Windows Edge relaunches itself when it runs with a compatibility layer, and Chromium when it is started from an
// elevated process: the process started here then ends at once, and the browser that does the work runs on out of its
// reach, with the profile. In a new profile Edge would also download about 0.5 GB of components.
const SWITCHES = ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--disable-extensions',
  '--hide-scrollbars', '--force-color-profile=srgb', '--edge-skip-compat-layer-relaunch', '--do-not-de-elevate',
  '--disable-component-update', '--disable-background-networking'];

// Temporary folders of the paper tools: valesta-paper-[<kind>-]<pid>-XXXXXX. The process id in the name lets a later run
// remove the folders of a run that was killed before it could clean up.
const TEMP_NAME = /^valesta-paper-(?:[a-z]+-)?(\d+)-[A-Za-z0-9]{6}$/;
const tempDir = (kind) => fs.mkdtempSync(path.join(os.tmpdir(), `valesta-paper-${kind ? `${kind}-` : ''}${process.pid}-`));

const running = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };

// Ends a process and its child processes at once.
function killTree(pid) {
  if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true });
  else try { process.kill(pid, 'SIGKILL'); } catch (e) { /* ended */ }
}

// Ends the processes whose command line names the folder: those of a browser that has it as its profile.
function killUsers(dir) {
  const name = path.basename(dir);
  let out;
  try {
    out = process.platform === 'win32'
      // the name goes in through the environment, so that PowerShell does not find its own command line
      ? execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', 'Get-CimInstance Win32_Process -Filter '
        + "\"CommandLine LIKE '%$($env:VALESTA_FOLDER)%'\" | ForEach-Object { '{0} {1}' -f $_.ProcessId, $_.CommandLine }"],
      { encoding: 'utf8', windowsHide: true, timeout: 30000, env: { ...process.env, VALESTA_FOLDER: name } })
      : execFileSync('ps', ['-eo', 'pid=,args='], { encoding: 'utf8', timeout: 30000 });
  } catch (e) { return; }
  for (const m of out.split(/\r?\n/).map((l) => /^\s*(\d+)\s+(.*)$/.exec(l))) if (m && m[2].includes(name) && +m[1] !== process.pid) killTree(+m[1]);
}

// Removes a folder, trying again while Windows keeps the files of a process that has just ended locked.
async function tryRemove(dir, ms) {
  for (const end = Date.now() + ms; ;) {
    try { await fs.promises.rm(dir, { recursive: true, force: true }); return true; } catch (e) { if (Date.now() >= end) return false; }
    await sleep(100);
  }
}

// Removes a temporary folder of the paper tools; a process that still holds one of its files is ended first.
async function removeDir(dir) {
  if (await tryRemove(dir, 3000)) return;
  killUsers(dir);
  if (!(await tryRemove(dir, 10000))) console.warn(`could not remove ${dir}: a process still uses it`);
}

// The folders of runs that ended before they could clean up: their process has ended and, on Windows, their browser too
// (a child process ends with Node). Folders of runs still going on are left alone.
async function sweep() {
  let names;
  try { names = fs.readdirSync(os.tmpdir()); } catch (e) { return; }
  for (const n of names) {
    const m = TEMP_NAME.exec(n);
    if (m && +m[1] !== process.pid && !running(+m[1])) await removeDir(path.join(os.tmpdir(), n));
  }
}

// A DevTools connection: send(method, params, ms) gives the answer, or fails when the browser does not answer within ms
// or closes the connection; the events wait in a list.
async function connect(url) {
  const ws = new WebSocket(url);
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`no DevTools connection to ${url}`)), 10000);
    ws.onopen = () => { clearTimeout(timer); resolve(); };
    ws.onerror = () => { clearTimeout(timer); reject(new Error(`no DevTools connection to ${url}`)); };
  });
  let id = 0;
  let closed = '';
  const pending = new Map();
  const events = [];
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id === undefined) { events.push(d); return; }
    const call = pending.get(d.id);
    if (!call) return;   // the answer to a call that has timed out
    pending.delete(d.id);
    clearTimeout(call.timer);
    if (d.error) call.reject(new Error(`${call.method}: ${d.error.message}`)); else call.resolve(d.result);
  };
  ws.onclose = () => {
    closed = 'the browser closed the DevTools connection';
    for (const call of pending.values()) { clearTimeout(call.timer); call.reject(new Error(`${call.method}: ${closed}`)); }
    pending.clear();
  };
  const send = (method, params = {}, ms = 60000) => new Promise((resolve, reject) => {
    if (closed) { reject(new Error(`${method}: ${closed}`)); return; }
    const i = ++id;
    const timer = setTimeout(() => { pending.delete(i); reject(new Error(`${method}: no answer from the browser in ${ms / 1000} s`)); }, ms);
    pending.set(i, { method, resolve, reject, timer });
    ws.send(JSON.stringify({ id: i, method, params }));
  });
  return { send, events, close: () => { try { ws.close(); } catch (e) { /* closed */ } } };
}

const ended = (proc) => !proc.pid || proc.exitCode !== null || proc.signalCode !== null;

// Ends the browser and removes its profile. Asked over DevTools, the browser closes with its child processes whichever
// process it is; one that does not close in time is ended with its child processes.
async function shutdown(proc, browser, dir) {
  if (browser) {
    await browser.send('Browser.close', {}, 5000).catch(() => { /* it may close the connection before it answers */ });
    browser.close();
    for (const end = Date.now() + 5000; !ended(proc) && Date.now() < end;) await sleep(50);
  }
  if (!ended(proc)) killTree(proc.pid);
  await removeDir(dir);
}

// withBrowser(async (page) => …): page.open(url), page.print(pdfOptions), page.shot(png, opts), page.eval(expr),
// page.send(method, params, ms). When it settles, the browser has ended and its profile folder is gone.
async function withBrowser(fn) {
  await sweep();
  const exe = findBrowser();
  const dir = tempDir();
  const proc = spawn(exe, [...SWITCHES, `--user-data-dir=${dir}`, '--remote-debugging-port=0', 'about:blank'], { stdio: 'ignore' });
  let failed = null;
  proc.on('error', (e) => { failed = e; });
  let browser;
  let conn;
  try {
    // the browser writes its DevTools port and the path of its own endpoint into the profile
    let active;
    for (let t = 0; t < 200 && !active; t++) {
      if (failed) throw failed;
      try { const [port, endpoint] = fs.readFileSync(path.join(dir, 'DevToolsActivePort'), 'utf8').split('\n'); if (endpoint && endpoint.trim()) active = { port: +port, endpoint: endpoint.trim() }; } catch (e) { /* not written yet */ }
      if (!active) await sleep(100);
    }
    if (!active) throw new Error('the browser did not open its DevTools port');
    browser = await connect(`ws://127.0.0.1:${active.port}${active.endpoint}`);
    let target;
    for (let t = 0; t < 50 && !target; t++) {
      const list = await (await fetch(`http://127.0.0.1:${active.port}/json/list`)).json();
      target = list.find((x) => x.type === 'page');
      if (!target) await sleep(100);
    }
    if (!target) throw new Error('the browser has no page');
    conn = await connect(target.webSocketDebuggerUrl);
    const { send, events } = conn;
    const waitEvent = async (name, ms = 30000) => {
      for (let t = 0; t < ms / 25; t++) {
        const k = events.findIndex((e) => e.method === name);
        if (k >= 0) return events.splice(k, 1)[0];
        await sleep(25);
      }
      throw new Error(`timeout waiting for ${name}`);
    };
    await send('Page.enable');
    await send('Runtime.enable');
    const evaluate = async (expression) => {
      const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error('page script: ' + (r.exceptionDetails.exception ? r.exceptionDetails.exception.description : r.exceptionDetails.text));
      return r.result.value;
    };
    const page = {
      send,
      eval: evaluate,
      async open(url, viewport) {
        if (viewport) await send('Emulation.setDeviceMetricsOverride', { width: viewport.width, height: viewport.height || 900, deviceScaleFactor: viewport.scale || 1, mobile: !!viewport.mobile });
        events.length = 0;
        await send('Page.navigate', { url: /^[a-z]+:/i.test(url) && !/^[a-z]:\\/i.test(url) ? url : fileUrl(url) });
        await waitEvent('Page.loadEventFired');
        // every font face is loaded before measuring or printing, even those not yet used, so that two prints of the
        // same page always lay it out the same way
        await evaluate('Promise.all([...document.fonts].map((f) => f.load().catch(() => null))).then(() => document.fonts.ready)'
          + '.then(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(true)))))');
      },
      async print(out, opts = {}) {
        const r = await send('Page.printToPDF', Object.assign({ printBackground: true, preferCSSPageSize: true, generateTaggedPDF: true,
          generateDocumentOutline: true, displayHeaderFooter: false, transferMode: 'ReturnAsBase64' }, opts));
        fs.writeFileSync(out, Buffer.from(r.data, 'base64'));
        return out;
      },
      async shot(out, opts = {}) {
        const r = await send('Page.captureScreenshot', Object.assign({ format: 'png', captureBeyondViewport: true }, opts));
        fs.writeFileSync(out, Buffer.from(r.data, 'base64'));
        return out;
      },
    };
    return await fn(page);
  } finally {
    if (conn) conn.close();
    await shutdown(proc, browser, dir);
  }
}

module.exports = { withBrowser, fileUrl, findBrowser, tempDir, removeDir };
