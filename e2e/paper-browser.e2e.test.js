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
// The headless browser of the paper tools (tools/paper/browser.js) ends with each run and takes its profile folder
// (valesta-paper-* in the temporary folder) with it: when printing works, when it fails, when Edge relaunches itself, and
// after a run that was killed. Needs Edge or Chrome; Windows only, where the paper tools run and the leak was found (on
// Linux the installed Chrome may need switches that the paper tools do not pass, such as --no-sandbox).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn, spawnSync, execFileSync } = require('child_process');
const BROWSER_JS = path.join(__dirname, '..', 'tools', 'paper', 'browser.js');
const { withBrowser, findBrowser } = require(BROWSER_JS);

const TMP = os.tmpdir();
const WIN = process.platform === 'win32';
const skip = !WIN ? 'Windows only: the paper tools run there, and there Edge relaunches itself and locks its profile'
  : process.env.VALESTA_ENGINE ? 'the paper tools open Chrome or Edge by themselves: nothing of another engine is tried here' : false;
const OPTIONS = { skip, timeout: 180000 }; // on a busy computer each list of the processes takes many seconds
const folders = () => fs.readdirSync(TMP).filter((n) => n.startsWith('valesta-paper-'));

// The browser processes, of any type, whose command line names a folder of the paper tools in this temporary folder.
function browsers() {
  const out = WIN
    ? execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', `Get-CimInstance Win32_Process -Filter "Name='${path.basename(findBrowser())}' `
      + `AND CommandLine LIKE '%valesta-paper-%'" | ForEach-Object { '{0} {1}' -f $_.ProcessId, $_.CommandLine }`], { encoding: 'utf8', windowsHide: true })
    : execFileSync('ps', ['-eo', 'pid=,args='], { encoding: 'utf8' });
  return out.split(/\r?\n/).map((l) => /^\s*(\d+)\s+(.*)$/.exec(l)).filter((m) => m && m[2].includes(path.join(TMP, 'valesta-paper-')) && +m[1] !== process.pid)
    .map((m) => ({ pid: +m[1], cmd: m[2] }));
}
const snapshot = () => ({ folders: folders(), pids: browsers().map((p) => p.pid) });
// What the runs since `before` left behind; a process that is ending has some time to go: on a busy computer it takes long.
async function leftovers(before, ms = 25000) {
  for (const end = Date.now() + ms; ;) {
    const processes = browsers().filter((p) => !before.pids.includes(p.pid));
    if (!processes.length || Date.now() > end) return { folders: folders().filter((n) => !before.folders.includes(n)), processes };
    await new Promise((r) => setTimeout(r, 250));
  }
}
const html = (text) => 'data:text/html,' + encodeURIComponent(`<!doctype html><title>${text}</title><h1>${text}</h1>`);

// Whatever a failing test leaves is removed, so that the tests themselves leave nothing behind.
if (!skip) {
  const start = snapshot();
  test.after(() => {
    for (const p of browsers().filter((x) => !start.pids.includes(x.pid))) spawnSync('taskkill', ['/PID', String(p.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true });
    for (const n of folders().filter((x) => !start.folders.includes(x))) fs.rmSync(path.join(TMP, n), { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  });
}

test('paper browser: printing documents leaves no browser running and no profile folder', OPTIONS, async () => {
  const before = snapshot();
  const out = fs.mkdtempSync(path.join(TMP, 'valesta-e2e-pdf-'));
  try {
    for (let k = 1; k <= 3; k++) {
      const pdf = path.join(out, `document-${k}.pdf`);
      await withBrowser(async (page) => {
        await page.open(html(`Document ${k}`));
        await page.print(pdf);
      });
      assert.equal(fs.readFileSync(pdf).subarray(0, 5).toString('latin1'), '%PDF-', `document ${k} is a PDF`);
    }
  } finally {
    fs.rmSync(out, { recursive: true, force: true });
  }
  assert.deepEqual(await leftovers(before), { folders: [], processes: [] });
});

test('paper browser: an Edge that relaunches itself (compatibility layer, de-elevation) is closed too', OPTIONS, async () => {
  const before = snapshot();
  const saved = process.env.__COMPAT_LAYER;
  // With a compatibility layer Edge starts a new browser process and the one started here ends at once, as Chromium
  // also does when it is started from an elevated process; RunAsInvoker changes nothing else.
  process.env.__COMPAT_LAYER = 'RunAsInvoker';
  try {
    await withBrowser(async (page) => {
      await page.open(html('Relaunch'));
      assert.equal(await page.eval('document.title'), 'Relaunch');
    });
  } finally {
    if (saved === undefined) delete process.env.__COMPAT_LAYER;
    else process.env.__COMPAT_LAYER = saved;
  }
  assert.deepEqual(await leftovers(before), { folders: [], processes: [] });
});

test('paper browser: a call that gets no answer fails in time, and the browser is closed all the same', OPTIONS, async () => {
  const before = snapshot();
  let t0 = 0; // the browser is open: on a computer that is busy that alone can take 20 seconds
  await assert.rejects(withBrowser((page) => { t0 = Date.now(); return page.send('Runtime.evaluate', { expression: 'new Promise(() => {})', awaitPromise: true }, 1000); }), /no answer/);
  assert.ok(Date.now() - t0 < 20000, `failed after ${Date.now() - t0} ms`);
  assert.deepEqual(await leftovers(before), { folders: [], processes: [] });
});

test('paper browser: the profile folder of a run killed with its browser open is removed by the next run', OPTIONS, async () => {
  const before = snapshot();
  const child = spawn(process.execPath, ['-e', `require(${JSON.stringify(BROWSER_JS)}).withBrowser(async (page) => { await page.open('about:blank'); `
    + `console.log('open'); await new Promise(() => {}); });`], { stdio: ['ignore', 'pipe', 'inherit'] });
  const ended = new Promise((r) => child.on('exit', r));
  await new Promise((resolve, reject) => {
    child.stdout.on('data', (d) => { if (/open/.test(d)) resolve(); });
    ended.then(() => reject(new Error('the run ended before opening its browser')));
  });
  const killed = folders().filter((n) => !before.folders.includes(n));
  assert.equal(killed.length, 1, 'the killed run has one profile folder');
  // as a timeout or the task manager ends it: no code of the run can clean up
  spawnSync('taskkill', ['/PID', String(child.pid), '/F'], { stdio: 'ignore', windowsHide: true });
  await ended;
  await withBrowser(async (page) => { await page.open(html('Next run')); });
  assert.ok(!fs.existsSync(path.join(TMP, killed[0])), `${killed[0]} is still there`);
  assert.deepEqual(await leftovers(before), { folders: [], processes: [] });
});
