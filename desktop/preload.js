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
/* What the page gets from the Windows app: the phone link, nothing else. The page gives a function that answers a message
 * (sealed bytes in, sealed bytes out, or null when it does not open). */
'use strict';
const { contextBridge, ipcRenderer } = require('electron');

let answer = null;
ipcRenderer.on('link:message', async (event, id, bytes) => {
  let out = null;
  try { out = answer ? await answer(bytes) : null; } catch (e) { /* the phone asks again */ }
  ipcRenderer.send('link:answer', id, out);
});
contextBridge.exposeInMainWorld('ValestaDesktop', {
  link: {
    start: (fn) => { answer = fn; return ipcRenderer.invoke('link:start'); },
    stop: () => { answer = null; return ipcRenderer.invoke('link:stop'); },
    firewall: () => ipcRenderer.invoke('link:firewall'),
  },
});
