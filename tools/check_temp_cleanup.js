#!/usr/bin/env node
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
// Checks that generating documents leaves nothing in the temporary folder: builds the paper PDF a few times (into a
// temporary folder), checks it with the QA of the paper and runs the MCP tests, then looks for new valesta-paper-* and
// valesta-mcp-* folders and for new Edge or Chrome processes whose profile (--user-data-dir) is in the temporary folder.
// With --relaunch the paper tools run with a compatibility layer, which makes Edge relaunch itself on Windows. Like each
// build of the paper, it writes the HTML and the figures next to the Markdown again.
// Usage: node tools/check_temp_cleanup.js [--runs 3] [--relaunch]
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync, execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const TMP = os.tmpdir();
const k = process.argv.indexOf('--runs');
const RUNS = k >= 0 ? +process.argv[k + 1] : 3;
const RELAUNCH = process.argv.includes('--relaunch');

const folders = () => fs.readdirSync(TMP).filter((n) => /^valesta-(paper|mcp)-/.test(n));
// Edge and Chrome processes whose profile is in the temporary folder.
function browsers() {
  const out = process.platform === 'win32'
    ? execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', 'Get-CimInstance Win32_Process -Filter '
      + "\"Name='msedge.exe' OR Name='chrome.exe'\" | ForEach-Object { '{0} {1}' -f $_.ProcessId, $_.CommandLine }"], { encoding: 'utf8', windowsHide: true })
    : execFileSync('ps', ['-eo', 'pid=,args='], { encoding: 'utf8' });
  const tmp = path.resolve(TMP).toLowerCase() + path.sep;
  return out.split(/\r?\n/).map((l) => {
    const m = /^\s*(\d+)\s+(.*)$/.exec(l);
    const d = m && /--user-data-dir=(?:"([^"]+)"|(\S+))/.exec(m[2]);
    return d && { pid: +m[1], profile: path.resolve(d[1] || d[2]) };
  }).filter((p) => p && p.profile.toLowerCase().startsWith(tmp));
}
const run = (label, args, env) => {
  const r = spawnSync(process.execPath, args, { cwd: ROOT, env: env || process.env, encoding: 'utf8' });
  const last = `${r.stdout || ''}${r.stderr || ''}`.trim().split(/\r?\n/).pop();
  console.log(`${r.status === 0 ? 'ok  ' : 'FAIL'}  ${label}${last ? `: ${last}` : ''}`);
  return r.status === 0;
};

const before = { folders: folders(), pids: browsers().map((p) => p.pid) };
const out = fs.mkdtempSync(path.join(TMP, 'valesta-check-'));
const env = RELAUNCH ? { ...process.env, __COMPAT_LAYER: 'RunAsInvoker' } : process.env;
let ok = true;
try {
  for (let i = 1; i <= RUNS; i++) ok = run(`paper PDF ${i}/${RUNS}${RELAUNCH ? ' (Edge relaunching itself)' : ''}`, ['tools/paper/build.js', '--pdf', '--pdf-dir', out], env) && ok;
  for (const f of fs.readdirSync(out).filter((n) => /^valesta-method\.[a-z]{2}\.pdf$/.test(n))) {
    ok = run(`paper QA ${f}`, ['tools/paper/qa.js', '--lang', f.split('.')[1], '--pdf', path.join(out, f)], env) && ok;
  }
  ok = run('MCP tests', ['--test', 'tests/mcp.test.js']) && ok;
} finally {
  fs.rmSync(out, { recursive: true, force: true });
}

// a process that is ending has a few seconds to go
let left;
for (const end = Date.now() + 5000; ;) {
  left = browsers().filter((p) => !before.pids.includes(p.pid));
  if (!left.length || Date.now() > end) break;
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 250);
}
const ours = left.filter((p) => /^valesta-/.test(path.basename(p.profile)));
const newFolders = folders().filter((n) => !before.folders.includes(n));
console.log(`\nnew valesta-paper-* / valesta-mcp-* folders in ${TMP}: ${newFolders.length ? newFolders.join(', ') : 'none'}`);
console.log(`new Edge/Chrome processes with a Valesta profile in ${TMP}: ${ours.length ? ours.map((p) => `${p.pid} (${path.basename(p.profile)})`).join(', ') : 'none'}`);
if (left.length > ours.length) console.log(`(not counted: ${left.length - ours.length} processes of other tools with a profile in ${TMP})`);
const pass = ok && !newFolders.length && !ours.length;
console.log(pass ? 'PASS' : 'FAIL');
process.exit(pass ? 0 : 1);
