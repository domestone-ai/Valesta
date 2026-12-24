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
// The tools that run Edge or Chrome once from the command line leave nothing in the temporary folder, and their output is
// there when they end: the PDF export of the MCP server and of tools/export_report.js, the icons of build.py and of
// native/make_icons.py. Each run gets a temporary folder of its own (TEMP, TMP, TMPDIR), which must be empty afterwards,
// and no browser may run on with it. Edge runs plain and with a compatibility layer, with which it relaunches itself out
// of reach of the tool that started it unless told not to. Windows only, where Edge does that and the leak was found;
// needs Edge and Python.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const http = require('http');
const path = require('path');
const { spawn, spawnSync, execFileSync } = require('child_process');
const { bookmarks } = require('./pdf-kit.js');
const { printToPdf } = require('../mcp/headless.js');

const ROOT = path.join(__dirname, '..');
const WIN = process.platform === 'win32';
const EDGE = path.join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'Microsoft', 'Edge', 'Application', 'msedge.exe');
const PYTHON = process.env.PYTHON || 'python';
const skip = !WIN ? 'Windows only: there Edge relaunches itself and locks its profile' : !fs.existsSync(EDGE) ? 'Edge not found' : false;
const OPTIONS = { skip, timeout: 180000 };

// The folders of a test: tmp is its temporary folder, out its outputs. Removed at the end, with any browser left on them.
function folders(t) {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'valesta-e2e-headless-'));
  const tmp = path.join(base, 'tmp');
  const out = path.join(base, 'out');
  fs.mkdirSync(tmp);
  fs.mkdirSync(out);
  t.after(() => {
    for (const pid of browsers(base)) spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true });
    fs.rmSync(base, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 });
  });
  return { tmp, out };
}
// The browser processes, of any type, whose command line names the folder.
function browsers(folder) {
  const out = execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', 'Get-CimInstance Win32_Process -Filter '
    + "\"Name='msedge.exe' OR Name='chrome.exe'\" | Where-Object { $_.CommandLine -like ('*' + $env:VALESTA_FOLDER + '*') } | ForEach-Object { $_.ProcessId }"],
  { encoding: 'utf8', windowsHide: true, env: { ...process.env, VALESTA_FOLDER: folder } });
  return out.split(/\r?\n/).filter((l) => /^\d+$/.test(l.trim())).map(Number);
}
// What a run left in its temporary folder: browsers still running on it (a process that is ending has a few seconds to
// go) and anything in the folder.
async function leftovers(tmp) {
  let processes;
  for (const end = Date.now() + 20000; ;) { // a busy computer takes its time to end them
    processes = browsers(tmp);
    if (!processes.length || Date.now() > end) break;
    await new Promise((r) => setTimeout(r, 250));
  }
  return { processes, files: fs.readdirSync(tmp) };
}
// The environment of a tool: Edge, the temporary folder of the test and, with compat, a compatibility layer, with which
// Edge starts a new browser process and the one started by the tool ends at once (RunAsInvoker changes nothing else).
function env(tmp, compat) {
  const e = { ...process.env, TEMP: tmp, TMP: tmp, TMPDIR: tmp, CHROME_PATH: EDGE };
  delete e.__COMPAT_LAYER;
  if (compat) e.__COMPAT_LAYER = 'RunAsInvoker';
  return e;
}
const isPdf = (f) => fs.existsSync(f) && fs.readFileSync(f).subarray(0, 5).toString('latin1') === '%PDF-';
// Width and height of a PNG image, from its header.
function pngSize(f) {
  if (!fs.existsSync(f)) return null;
  const b = fs.readFileSync(f);
  return b.subarray(1, 4).toString('latin1') === 'PNG' ? [b.readUInt32BE(16), b.readUInt32BE(20)] : null;
}
const python = (code, e) => spawnSync(PYTHON, ['-I', '-c', code], { cwd: ROOT, env: e, encoding: 'utf8', timeout: 150000, windowsHide: true });

for (const compat of [false, true]) {
  const how = compat ? ', also when Edge would relaunch itself (compatibility layer)' : '';

  test(`MCP report_export: the PDF is there when the tool answers, and nothing is left in the temporary folder${how}`, OPTIONS, async (t) => {
    const { tmp, out } = folders(t);
    const server = spawn(process.execPath, [path.join(ROOT, 'mcp', 'valesta-mcp.js'), '--project', path.join(out, 'p.json'), '--projects', path.join(out, 'Projects'),
      '--reports', path.join(out, 'Reports')], { env: env(tmp, compat), stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
    let log = '';
    server.stderr.on('data', (d) => { log += d; });
    try {
      const reply = new Promise((resolve) => {
        let buf = '';
        server.stdout.on('data', (d) => { buf += d; const i = buf.indexOf('\n'); if (i >= 0) resolve(JSON.parse(buf.slice(0, i))); });
      });
      server.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'report_export', arguments: { format: 'pdf', lang: 'en' } } }) + '\n');
      const msg = await reply;
      const res = JSON.parse(msg.result.content[0].text);
      assert.equal(msg.result.isError, false, `${JSON.stringify(res)} ${log}`);
      assert.ok(isPdf(res.pdf), `${res.pdf} is a PDF when the tool answers`);
    } finally {
      server.stdin.end();
      await new Promise((r) => (server.exitCode !== null ? r() : server.on('exit', r)));
    }
    assert.deepEqual(await leftovers(tmp), { processes: [], files: [] });
  });

  test(`tools/export_report.js --pdf: the PDF is there when the tool ends, and nothing is left in the temporary folder${how}`, OPTIONS, async (t) => {
    const { tmp, out } = folders(t);
    const r = spawnSync(process.execPath, [path.join(ROOT, 'tools', 'export_report.js'), '--pdf', '--lang', 'en', '--out', out],
      { cwd: ROOT, env: env(tmp, compat), encoding: 'utf8', timeout: 150000, windowsHide: true });
    assert.equal(r.status, 0, r.stderr);
    const pdfs = fs.readdirSync(out).filter((f) => f.endsWith('.pdf'));
    assert.equal(pdfs.length, 1, `one PDF in ${fs.readdirSync(out).join(', ')}`);
    assert.ok(isPdf(path.join(out, pdfs[0])));
    assert.deepEqual(await leftovers(tmp), { processes: [], files: [] });
  });

  test(`build.py: the icons of the web app are there when icons() ends, and nothing is left in the temporary folder${how}`, OPTIONS, async (t) => {
    const { tmp, out } = folders(t);
    // build.ROOT only places the stamp of the rendered icons: here in the folder of the test, not in the checkout
    const r = python(`import sys; sys.path.insert(0, ${JSON.stringify(ROOT)}); import build; build.ROOT = ${JSON.stringify(out)}; print(build.icons(${JSON.stringify(out)}))`, env(tmp, compat));
    assert.equal(r.status, 0, r.stderr);
    const sizes = Object.fromEntries(['icon-192.png', 'icon-512.png', 'maskable-512.png', 'apple-touch-icon.png'].map((f) => [f, pngSize(path.join(out, 'icons', f))]));
    assert.deepEqual(sizes, { 'icon-192.png': [192, 192], 'icon-512.png': [512, 512], 'maskable-512.png': [512, 512], 'apple-touch-icon.png': [180, 180] });
    assert.deepEqual(await leftovers(tmp), { processes: [], files: [] });
  });

  test(`native/make_icons.py: the images of the native apps are there when it ends, and nothing is left in the temporary folder${how}`, OPTIONS, async (t) => {
    const { tmp, out } = folders(t);
    // make_icons.OUT is where the images go: here the folder of the test, not native/assets
    const r = python(`import sys; sys.path.insert(0, ${JSON.stringify(path.join(ROOT, 'native'))}); import make_icons; make_icons.OUT = ${JSON.stringify(out)}; make_icons.main()`, env(tmp, compat));
    assert.equal(r.status, 0, r.stderr);
    const sizes = Object.fromEntries(['icon-only.png', 'icon-background.png', 'icon-foreground.png', 'splash.png', 'splash-dark.png'].map((f) => [f, pngSize(path.join(out, f))]));
    assert.deepEqual(sizes, { 'icon-only.png': [1024, 1024], 'icon-background.png': [1024, 1024], 'icon-foreground.png': [1024, 1024], 'splash.png': [2732, 2732], 'splash-dark.png': [2732, 2732] });
    assert.deepEqual(await leftovers(tmp), { processes: [], files: [] });
  });
}

// A page whose image never comes: the browser never prints it nor takes its screenshot.
async function neverEnding(t) {
  const held = [];
  const server = http.createServer((req, res) => { held.push(res); });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  t.after(() => { for (const res of held) res.destroy(); server.close(); });
  return `<p>Never</p><img src="http://127.0.0.1:${server.address().port}/never.png">`;
}

test('PDF export: a browser that never prints the page is ended in time, and nothing is left in the temporary folder', OPTIONS, async (t) => {
  const { tmp, out } = folders(t);
  const html = path.join(out, 'never.html');
  fs.writeFileSync(html, `<!doctype html><title>Never</title>${await neverEnding(t)}`);
  // in a process of its own, with the temporary folder of the test
  const code = `require(${JSON.stringify(path.join(ROOT, 'mcp', 'headless.js'))}).printToPdf(${JSON.stringify(EDGE)}, ${JSON.stringify(html)}, ${JSON.stringify(path.join(out, 'never.pdf'))}, { timeout: 5000 })`
    + '.then(() => process.exit(0), (e) => { console.error(e.message); process.exit(2); })';
  const t0 = Date.now();
  const r = await new Promise((resolve) => {
    const child = spawn(process.execPath, ['-e', code], { env: env(tmp, false), stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true });
    let err = '';
    child.stderr.on('data', (d) => { err += d; });
    child.on('exit', (status) => resolve({ status, err }));
  });
  assert.equal(r.status, 2, `the export fails: ${r.err}`);
  assert.ok(Date.now() - t0 < 60000, `failed after ${Date.now() - t0} ms`);
  assert.equal(fs.existsSync(path.join(out, 'never.pdf')), false);
  assert.deepEqual(await leftovers(tmp), { processes: [], files: [] });
});

test('PDF export: the titles of the page are the bookmarks of the PDF', OPTIONS, async (t) => {
  const { out } = folders(t);
  const html = path.join(out, 'titles.html');
  fs.writeFileSync(html, '<!doctype html><title>Titles</title><h1>Value</h1><p>Text</p><h2>Method</h2><h3>Limits</h3><h2>Sources</h2>');
  const pdf = await printToPdf(EDGE, html, path.join(out, 'titles.pdf'));
  assert.deepEqual(bookmarks(fs.readFileSync(pdf)), ['Value', 'Method', 'Limits', 'Sources']);
});

test('icons: a browser that never takes the screenshot is ended in time, and nothing is left in the temporary folder', OPTIONS, async (t) => {
  const { tmp, out } = folders(t);
  const page = await neverEnding(t);
  const t0 = Date.now();
  const r = python(`import sys; sys.path.insert(0, ${JSON.stringify(ROOT)}); import build\n`
    + `try:\n    build.screenshot(${JSON.stringify(EDGE)}, ${JSON.stringify(page)}, ${JSON.stringify(path.join(out, 'never.png'))}, 100, timeout=5)\n`
    + 'except RuntimeError as e:\n    sys.exit(f"failed: {e}")', env(tmp, false));
  assert.match(r.stderr, /^failed: /m, `the screenshot fails: ${r.stderr}`);
  assert.ok(Date.now() - t0 < 60000, `failed after ${Date.now() - t0} ms`);
  assert.equal(fs.existsSync(path.join(out, 'never.png')), false);
  assert.deepEqual(await leftovers(tmp), { processes: [], files: [] });
});
