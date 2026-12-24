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
/* Valesta for Windows: the single-file app (dist/Valesta.html) in its own window, offline.
 * - The page keeps its own Content-Security-Policy and gets no Node.js access (context isolation, sandbox). It gets two things
 *   from here (preload.js): the phone link (link.js), whose small server runs only while the page asks for it, and its files (files.js).
 * - Links to outside sites open in the default browser. The window never leaves the app page.
 * - The page gets no permission (camera, microphone, location, notifications), except writing to the clipboard.
 * - Downloads and the PDF of the report open the usual "Save as" dialog; Ctrl+P opens the print dialog of Windows, for paper. */
'use strict';
const { app, BrowserWindow, dialog, ipcMain, Menu, nativeTheme, powerSaveBlocker, screen, session, shell } = require('electron');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');
const { appFiles } = require('./files.js');
const { phoneLink } = require('./link.js');

const PAGE = path.join(__dirname, 'app', 'Valesta.html');
const PAGE_URL = pathToFileURL(PAGE).href;
const outside = (url) => /^https?:\/\//i.test(url);

if (!app.requestSingleInstanceLock()) app.quit();
app.setAppUserModelId('com.domestone.valesta');

let win = null;
let died = 0; // when the page died the last time
const trusted = (event) => !!event.senderFrame && event.senderFrame.url.startsWith(PAGE_URL);
const link = phoneLink({
  ipcMain,
  window: () => win,
  trusted,
  page: () => fs.readFileSync(PAGE),
  name: os.hostname(),
  program: process.execPath,
  power: powerSaveBlocker,
});
function createWindow() {
  const { workArea } = screen.getPrimaryDisplay();
  win = new BrowserWindow({
    width: 1440, // the first time; Electron makes it smaller on a smaller screen
    height: 900,
    minWidth: Math.min(960, workArea.width),
    minHeight: Math.min(640, workArea.height),
    name: 'valesta', // under this name Electron keeps the place and the size of the window, and whether it is maximised
    windowStatePersistence: true,
    show: false,
    title: 'Valesta',
    autoHideMenuBar: true,
    // The colour of the app's canvas, so that no white flash shows before the first paint.
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#1C1814' : '#F9F4EA',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false, devTools: !app.isPackaged },
  });
  win.once('ready-to-show', () => win.show());
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (outside(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (event, url) => {
    if (url.startsWith(PAGE_URL)) return;
    event.preventDefault();
    if (outside(url)) shell.openExternal(url);
  });
  // The page died, for example because the memory is finished: it opens again with the work, which it saves while one writes.
  win.webContents.on('render-process-gone', (event, details) => {
    if (details.reason === 'clean-exit' || Date.now() - died < 60000) return;
    died = Date.now();
    win.loadFile(PAGE);
  });
  // A page that loads again has no key any more: its server goes.
  win.webContents.on('did-start-navigation', (details) => { if (details.isMainFrame && !details.isSameDocument) link.stop(); });
  win.on('closed', () => { win = null; link.stop(); });
  win.loadFile(PAGE);
}

app.on('second-instance', () => {
  if (!win) return;
  if (win.isMinimized()) win.restore();
  win.focus();
});
app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  session.defaultSession.setPermissionRequestHandler((contents, permission, callback) => callback(permission === 'clipboard-sanitized-write'));
  appFiles({ ipcMain, session: session.defaultSession, window: () => win, trusted, dialog, shell });
  createWindow();
});
app.on('window-all-closed', () => app.quit());
