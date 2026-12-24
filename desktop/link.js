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
/* The phone link in the main process: starts and stops the small server (hub.js) for the window, and carries the sealed messages
 * between the two. The key stays in the window: here they are only bytes. */
'use strict';
const { spawn } = require('child_process');
const { createHub, addresses, firewall, PORT } = require('./hub.js');

const ANSWER = 60000;
const AWAKE = 30 * 60000;
// Runs a command line as administrator: Windows asks first. Resolves to its exit code. "Stop": without it a "No" to the question,
// which makes Start-Process fail, would go on to the next command and end with 0, as if all had been done.
function elevated(line, program = 'cmd.exe') {
  return new Promise((resolve) => {
    const quoted = `/d /s /c "${line}"`.replace(/'/g, "''");
    const script = `$ErrorActionPreference = 'Stop'; $p = Start-Process -FilePath ${program} -Verb RunAs -WindowStyle Hidden -Wait -PassThru -ArgumentList '${quoted}'; exit $p.ExitCode`;
    const child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], { windowsHide: true, stdio: 'ignore' });
    child.on('error', () => resolve(-1));
    child.on('exit', (code) => resolve(code === null ? -1 : code));
  });
}

// o: ipcMain, window() → the BrowserWindow, trusted(event) (the page of the app sent it), page() → Buffer, name (of the
// computer), program (path of the app), power (powerSaveBlocker of Electron), and for the tests port, run and awake.
function phoneLink(o) {
  const waiting = new Map();
  let last = 0;
  let hub = null; // the promise of the server
  const ask = (bytes) => new Promise((resolve) => {
    const win = o.window();
    if (!win) { resolve(undefined); return; } // null would say that the phone has a wrong code, and the phone would forget this computer
    const id = ++last;
    const timer = setTimeout(() => waiting.delete(id), ANSWER);
    waiting.set(id, (answer) => { clearTimeout(timer); waiting.delete(id); resolve(answer); });
    win.webContents.send('link:message', id, bytes);
  });
  // A visit is longer than the minutes after which Windows goes to sleep: it waits until half an hour after the last message of a
  // phone. The screen can go dark. (A laptop that is closed, or on battery, can sleep all the same: the phone keeps the work.)
  // Before that, a window that nobody sees (minimised, or on a locked computer) would be slowed down: after five minutes its timers
  // run once in a minute, and a phone that waits for news would believe that the computer is gone.
  let block = null;
  let rest = null;
  const slow = (yes) => { const win = o.window(); if (win) win.webContents.setBackgroundThrottling(yes); };
  function sleepy() {
    clearTimeout(rest);
    if (block === null) return;
    o.power.stop(block);
    block = null;
    slow(true);
  }
  function awake() {
    clearTimeout(rest);
    rest = setTimeout(sleepy, o.awake || AWAKE);
    if (block !== null) return;
    block = o.power.start('prevent-app-suspension');
    slow(false);
  }
  async function stop() {
    sleepy();
    const old = hub;
    hub = null;
    if (old) await old.then((h) => h.stop(), () => {});
  }
  const guarded = (job) => async (event, ...args) => { if (!o.trusted(event)) throw new Error('not allowed'); return job(...args); };
  o.ipcMain.handle('link:start', guarded(async () => {
    if (!hub) { hub = createHub({ page: o.page(), ask, port: o.port === undefined ? PORT : o.port }); hub.catch(() => { hub = null; }); }
    const { port } = await hub;
    return { port, addresses: addresses(), name: o.name, firewall: !!firewall(o.program, port) };
  }));
  o.ipcMain.handle('link:addresses', guarded(async () => addresses())); // the server listens on every network, also on one that comes later
  o.ipcMain.handle('link:stop', guarded(stop));
  o.ipcMain.handle('link:firewall', guarded(async () => {
    const line = firewall(o.program, hub ? (await hub).port : PORT);
    return !!line && (await (o.run || elevated)(line)) === 0;
  }));
  o.ipcMain.on('link:answer', (event, id, bytes) => {
    if (!o.trusted(event)) return;
    const done = waiting.get(id);
    if (!done) return;
    const opened = bytes instanceof Uint8Array; // the message has the key of the code
    if (opened) awake();
    done(opened ? bytes : null);
  });
  return { stop };
}
module.exports = { phoneLink, elevated };
