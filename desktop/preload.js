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
/* What the page gets from the Windows app: the phone link and its files, nothing else.
 * - link: the page gives a function that answers a message (sealed bytes in, sealed bytes out, or null when it does not open).
 * - files: the PDF of the report, in the place that the person chooses (choose, write, open), and whether the next file that the page
 *   saves is there (saved). */
'use strict';
const { contextBridge, ipcRenderer } = require('electron');

let answer = null;
ipcRenderer.on('link:message', async (event, id, bytes) => {
  let out = null;
  try { out = answer ? await answer(bytes) : null; } catch (e) { /* the phone asks again */ }
  ipcRenderer.send('link:answer', id, out);
});
let end = null;
ipcRenderer.on('file:done', (event, ok) => { if (end) end(ok); end = null; });
contextBridge.exposeInMainWorld('ValestaDesktop', {
  link: {
    start: (fn) => { answer = fn; return ipcRenderer.invoke('link:start'); },
    stop: () => { answer = null; return ipcRenderer.invoke('link:stop'); },
    addresses: () => ipcRenderer.invoke('link:addresses'),
    firewall: () => ipcRenderer.invoke('link:firewall'),
  },
  files: {
    choose: (name) => ipcRenderer.invoke('pdf:choose', name),
    write: () => ipcRenderer.invoke('pdf:write'),
    open: () => ipcRenderer.invoke('pdf:open'),
    saved: () => new Promise((resolve) => { end = resolve; }),
  },
});
