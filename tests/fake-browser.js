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
// A stand-in for Chrome or Edge run once from the command line (--print-to-pdf=), for tests/headless.test.js: it takes
// the switches of the browser, creates its profile folder and writes the PDF. --fake=<mode> picks what it does, after
// what Edge and Chrome were seen doing on Windows:
//   print        prints and ends
//   edge-compat  Edge run with a compatibility layer: unless --edge-skip-compat-layer-relaunch is given, it starts a new
//                browser process with the same switches and ends at once; that one prints a moment later and ends
//   relaunch     relaunches itself whatever the switches; the new process prints late and runs on
//   linger       prints and ends, but a process that it started keeps the profile in use for a moment more, as the
//                child processes of a browser may
//   hang         starts a child process (as a browser starts its renderers) and neither ever ends; like Edge, it keeps a
//                file in its temporary folder, which it would remove when it closes
// Each process started writes its process id as a file into the folder named by --fake-pids=.
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const args = process.argv.slice(2);
const value = (name) => { const a = args.find((x) => x.startsWith(`--${name}=`)); return a ? a.slice(name.length + 3) : null; };
const mode = value('fake');
const profile = value('user-data-dir');
const pdf = value('print-to-pdf');
const pids = value('fake-pids');
const relaunched = args.includes('--fake-relaunched');

const print = () => fs.writeFileSync(pdf, '%PDF-1.7 fake\n');
// The process that lingers says here that it has the profile, and the browser ends only then: on a computer that is busy
// a process that starts late would find its folder removed and make it again, as no real browser does.
const inUse = path.join(profile, 'in use');
// A process of the same browser with the same switches; it keeps the profile in use, as its working folder (on Windows
// a folder cannot be removed while a process works in it).
function start(extra, detached) {
  const child = spawn(process.execPath, [__filename, ...args, extra], { cwd: profile, detached, stdio: 'ignore' });
  fs.writeFileSync(path.join(pids, String(child.pid)), extra);
  return child;
}

fs.writeFileSync(path.join(pids, String(process.pid)), 'browser');
fs.mkdirSync(profile, { recursive: true });
fs.writeFileSync(path.join(profile, 'Local State'), '{}');
if (mode === 'print') print();
else if (mode === 'edge-compat' && !relaunched && !args.includes('--edge-skip-compat-layer-relaunch')) { start('--fake-relaunched', true).unref(); process.exit(0); }
else if (mode === 'edge-compat') setTimeout(print, relaunched ? 1000 : 0);
else if (mode === 'relaunch' && !relaunched) { start('--fake-relaunched', true).unref(); process.exit(0); }
else if (mode === 'relaunch') { setTimeout(print, 1000); setTimeout(() => {}, 60000); }
else if (mode === 'linger' && !args.includes('--fake-lingering')) {
  print();
  start('--fake-lingering', true).unref();
  setInterval(() => { if (fs.existsSync(inUse)) process.exit(0); }, 20);
} else if (mode === 'linger') {
  fs.writeFileSync(inUse, '');
  setTimeout(() => {}, 1500);
} else if (mode === 'hang') {
  if (!args.includes('--fake-child')) {
    fs.writeFileSync(path.join(os.tmpdir(), '.ses'), String(process.pid));
    start('--fake-child', false);
  }
  setInterval(() => {}, 1000);
} else throw new Error(`unknown --fake=${mode}`);
