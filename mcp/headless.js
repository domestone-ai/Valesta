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
// Prints an HTML file to PDF with Chrome or Edge run once from the command line (headless), for the MCP server and
// tools/export_report.js, and leaves nothing behind. Each export has a folder of its own in the temporary folder, for the
// profile of the browser, its temporary files and the PDF it prints: the PDF is copied out, and the folder removed when
// the browser has ended. A browser that does not end in time is ended with its child processes.
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn, spawnSync, execFileSync } = require('child_process');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// The browser: CHROME_PATH, or Chrome or Edge where they are installed.
function findBrowser() {
  const env = process.env;
  const list = [env.CHROME_PATH,
    path.join(env.ProgramFiles || 'C:/Program Files', 'Google/Chrome/Application/chrome.exe'),
    path.join(env['ProgramFiles(x86)'] || 'C:/Program Files (x86)', 'Google/Chrome/Application/chrome.exe'),
    path.join(env.LOCALAPPDATA || '', 'Google/Chrome/Application/chrome.exe'),
    path.join(env['ProgramFiles(x86)'] || 'C:/Program Files (x86)', 'Microsoft/Edge/Application/msedge.exe'),
    path.join(env.ProgramFiles || 'C:/Program Files', 'Microsoft/Edge/Application/msedge.exe'),
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/Applications/Chromium.app/Contents/MacOS/Chromium', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/microsoft-edge'];
  return list.find((p) => p && fs.existsSync(p)) || null;
}

// On Windows Edge relaunches itself when it runs with a compatibility layer, and Chromium when it is started from an
// elevated process: the process started here then ends at once, before the PDF exists, and the browser that prints runs
// on out of reach, with the profile. In a new profile the browser would also download components.
const SWITCHES = ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--edge-skip-compat-layer-relaunch',
  '--do-not-de-elevate', '--disable-component-update', '--disable-background-networking'];

// Folders of the exports: valesta-pdf-<pid>-XXXXXX. The process id in the name lets a later export remove the folder of
// one whose process was ended before it could clean up (an MCP server closed by its client in the middle of an export).
const TEMP_NAME = /^valesta-pdf-(\d+)-[A-Za-z0-9]{6}$/;

const running = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };

// Ends a process and its child processes at once.
function killTree(pid) {
  if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true });
  else try { process.kill(pid, 'SIGKILL'); } catch (e) { /* ended */ }
}

// Ends the processes whose command line names the folder: a browser that has it as its profile, and its child processes.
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

// Removes a folder, trying again while Windows keeps the files of a process that has just ended locked; gives the error
// of the last try, or null.
async function tryRemove(dir, ms) {
  for (const end = Date.now() + ms; ;) {
    try { await fs.promises.rm(dir, { recursive: true, force: true }); return null; } catch (e) { if (Date.now() >= end) return e; }
    await sleep(100);
  }
}

// Removes the folder of an export; a process that still uses it is ended first. Windows does not remove the folder as long as such a
// process runs, so there it has a moment to end by itself; Linux and macOS do, and the process would make the folder again.
async function removeDir(dir) {
  if (process.platform === 'win32' && !(await tryRemove(dir, 3000))) return;
  killUsers(dir);
  const error = await tryRemove(dir, 10000);
  if (error) console.warn(`could not remove ${dir}: ${error.message}`);
}

// The folders of exports whose process ended before they could clean up; those of exports still going on stay.
async function sweep() {
  let names;
  try { names = fs.readdirSync(os.tmpdir()); } catch (e) { return; }
  for (const n of names) {
    const m = TEMP_NAME.exec(n);
    if (m && +m[1] !== process.pid && !running(+m[1])) await removeDir(path.join(os.tmpdir(), n));
  }
}

// Prints the HTML file into the PDF file and gives its path. browser is the path of Chrome or Edge, or an array of a
// path and the arguments that go before the switches. Fails when the browser does not end in time (milliseconds) or
// ends without printing; the PDF file is then left as it was.
async function printToPdf(browser, html, pdf, { timeout = 120000 } = {}) {
  await sweep();
  const [exe, ...first] = [].concat(browser);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `valesta-pdf-${process.pid}-`));
  const printed = path.join(dir, 'print.pdf');
  // the temporary folder of the browser, where one that is ended leaves files (Edge: .ses, cv_debug.log, Importer_0_4)
  const temp = path.join(dir, 'temp');
  let ok = false;
  try {
    fs.mkdirSync(temp);
    const proc = spawn(exe, [...first, ...SWITCHES, `--user-data-dir=${path.join(dir, 'profile')}`, '--no-pdf-header-footer', '--generate-pdf-document-outline', '--virtual-time-budget=10000',
      `--print-to-pdf=${printed}`, 'file:///' + html.replace(/\\/g, '/')], { stdio: 'ignore', env: { ...process.env, TEMP: temp, TMP: temp, TMPDIR: temp } });
    const end = await new Promise((resolve) => {
      const timer = setTimeout(() => { killTree(proc.pid); resolve({ late: true }); }, timeout);
      proc.on('error', (error) => { clearTimeout(timer); resolve({ error }); });
      proc.on('exit', (code) => { clearTimeout(timer); resolve({ code }); });
    });
    if (end.error) throw end.error;
    if (end.late) throw new Error(`the browser did not print the PDF in ${timeout / 1000} s`);
    if (!fs.existsSync(printed)) throw new Error(`the browser ended (exit code ${end.code}) without printing the PDF`);
    fs.copyFileSync(printed, pdf);
    ok = true;
    return pdf;
  } finally {
    // a browser that has not ended, or that relaunched itself, still uses the folder
    if (!ok) killUsers(dir);
    await removeDir(dir);
  }
}

module.exports = { findBrowser, printToPdf };
