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
// The PDF export with a headless browser (mcp/headless.js: the MCP server and tools/export_report.js) leaves nothing in
// the temporary folder: each export has a profile folder of its own, removed when the browser has ended; a browser that
// does not end in time is ended with its child processes; one that ends without printing (Edge relaunching itself out of
// reach) is an error, not a PDF that is not there. A stand-in browser (fake-browser.js) does what Edge and Chrome were
// seen doing on Windows, so that these tests need no browser.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

// The temporary folder of the module and of the stand-in is a folder of these tests, so that whatever an export leaves
// in it shows.
const BASE = fs.mkdtempSync(path.join(os.tmpdir(), 'valesta-headless-test-'));
const TMP = path.join(BASE, 'tmp');
const OUT = path.join(BASE, 'out');
fs.mkdirSync(TMP);
fs.mkdirSync(OUT);
for (const k of ['TEMP', 'TMP', 'TMPDIR']) process.env[k] = TMP;
test.after(() => fs.rmSync(BASE, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 }));

const { printToPdf } = require('../mcp/headless.js');
const FAKE = path.join(__dirname, 'fake-browser.js');
const HTML = path.join(OUT, 'report.html');
fs.writeFileSync(HTML, '<!doctype html><title>Report</title><p>Report</p>');

// A test that does not settle fails instead of waiting for ever.
const LIMIT = { timeout: 120000 };
const running = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
let runs = 0;
// A run of the stand-in: the browser to pass to printToPdf, the PDF to write and the processes it started.
function fake(mode) {
  const pids = path.join(OUT, `pids-${++runs}`);
  fs.mkdirSync(pids);
  return { browser: [process.execPath, FAKE, `--fake=${mode}`, `--fake-pids=${pids}`], pdf: path.join(OUT, `report-${runs}.pdf`),
    processes: () => fs.readdirSync(pids).map(Number) };
}
// The processes of a run still running, after the few seconds that a process that has been ended may take to go.
async function alive(run) {
  for (const end = Date.now() + 5000; ;) {
    const left = run.processes().filter(running);
    if (!left.length || Date.now() > end) return left;
    await new Promise((r) => setTimeout(r, 100));
  }
}

test('PDF export: the browser prints in a profile folder of its own, removed when it has ended', LIMIT, async () => {
  const run = fake('print');
  assert.equal(await printToPdf(run.browser, HTML, run.pdf), run.pdf);
  assert.equal(fs.readFileSync(run.pdf, 'latin1'), '%PDF-1.7 fake\n');
  assert.deepEqual(await alive(run), []);
  assert.deepEqual(fs.readdirSync(TMP), []);
});

test('PDF export: Edge with a compatibility layer is told not to relaunch itself, so the PDF is there when the export ends', LIMIT, async () => {
  const run = fake('edge-compat');
  await printToPdf(run.browser, HTML, run.pdf);
  assert.equal(fs.readFileSync(run.pdf, 'latin1'), '%PDF-1.7 fake\n');
  assert.equal(run.processes().length, 1, 'no second browser process');
  assert.deepEqual(await alive(run), []);
  assert.deepEqual(fs.readdirSync(TMP), []);
});

test('PDF export: the folder is removed once a process that kept it in use a moment longer has ended', LIMIT, async () => {
  const run = fake('linger');
  await printToPdf(run.browser, HTML, run.pdf);
  assert.equal(fs.readFileSync(run.pdf, 'latin1'), '%PDF-1.7 fake\n');
  assert.equal(run.processes().length, 2, 'the browser and the process that kept the profile');
  assert.deepEqual(await alive(run), []);
  assert.deepEqual(fs.readdirSync(TMP), []);
});

test('PDF export: a browser that ends without printing is an error, and the browser that it started is ended', LIMIT, async () => {
  const run = fake('relaunch');
  await assert.rejects(printToPdf(run.browser, HTML, run.pdf), /PDF/);
  assert.equal(fs.existsSync(run.pdf), false);
  assert.equal(run.processes().length, 2, 'the browser relaunched itself');
  assert.deepEqual(await alive(run), []);
  assert.deepEqual(fs.readdirSync(TMP), []);
});

test('PDF export: a browser that does not end in time is ended with its child process, and the files it kept in its temporary folder go', LIMIT, async () => {
  const run = fake('hang');
  const t0 = Date.now();
  // In that time the browser and its child must have started: on a computer that is busy it takes some seconds.
  await assert.rejects(printToPdf(run.browser, HTML, run.pdf, { timeout: 6000 }), /6 s/);
  assert.ok(Date.now() - t0 < 60000, `failed after ${Date.now() - t0} ms`);
  assert.equal(run.processes().length, 2, 'the browser and its child');
  assert.deepEqual(await alive(run), []);
  assert.deepEqual(fs.readdirSync(TMP), []);
});

test('PDF export: the folder of an export whose process was ended before it could clean up goes with the next export', LIMIT, async (t) => {
  const ended = await new Promise((resolve) => { const c = spawn(process.execPath, ['-e', '']); c.on('exit', () => resolve(c.pid)); });
  const live = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 60000)'], { stdio: 'ignore' });
  t.after(() => live.kill());
  const left = path.join(TMP, `valesta-pdf-${ended}-AbC123`);
  const busy = path.join(TMP, `valesta-pdf-${live.pid}-XyZ789`);
  for (const d of [left, busy]) {
    fs.mkdirSync(path.join(d, 'profile'), { recursive: true });
    fs.writeFileSync(path.join(d, 'profile', 'Local State'), '{}');
  }
  const run = fake('print');
  await printToPdf(run.browser, HTML, run.pdf);
  assert.deepEqual(fs.readdirSync(TMP), [path.basename(busy)], 'the folder of a process still running stays');
  fs.rmSync(busy, { recursive: true, force: true });
});
