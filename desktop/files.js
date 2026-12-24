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
/* The files that the page makes, in the main process. The report becomes a PDF without a print window: the person says where, and the
 * window itself writes it. For what the page saves as in a browser (a valuation, a profile, the HTML), the page hears whether the file
 * is there. A folder never comes from the page and never goes to it. */
'use strict';
const fs = require('fs');
const path = require('path');

// The sheet is the one of the report (@page in report.css: A4, no margin), with its colours, a list of its chapters and the marks for
// a screen reader.
const PDF = { preferCSSPageSize: true, printBackground: true, margins: { top: 0, bottom: 0, left: 0, right: 0 }, generateTaggedPDF: true, generateDocumentOutline: true };
// The name that the page proposes, without a folder and without the signs that Windows refuses.
const nameOf = (name) => `${String(name).replace(/\.pdf$/i, '').replace(/[<>:"/\\|?*]|\p{Cc}/gu, '-').replace(/^[\s.-]+/, '').slice(0, 150) || 'Valesta'}.pdf`;

// o: ipcMain, session, window() → the BrowserWindow, trusted(event) (the page of the app sent it), dialog and shell of Electron.
function appFiles(o) {
  let place = ''; // where the person wants the next PDF
  let last = ''; // the last PDF written
  const guarded = (job) => async (event, ...args) => { if (!o.trusted(event)) throw new Error('not allowed'); return job(...args); };
  o.ipcMain.handle('pdf:choose', guarded(async (name) => {
    const { canceled, filePath } = await o.dialog.showSaveDialog(o.window(), { defaultPath: nameOf(name), filters: [{ name: 'PDF', extensions: ['pdf'] }] });
    place = canceled || !filePath ? '' : /\.pdf$/i.test(filePath) ? filePath : `${filePath}.pdf`;
    return !!place;
  }));
  // The name of the file, or '' when nobody chose a place or the file cannot be written there (another program holds it).
  o.ipcMain.handle('pdf:write', guarded(async () => {
    const file = place;
    place = '';
    if (!file) return '';
    const pdf = await o.window().webContents.printToPDF(PDF);
    try { await fs.promises.writeFile(file, pdf); } catch (e) { return ''; }
    last = file;
    return path.basename(file);
  }));
  o.ipcMain.handle('pdf:open', guarded(async () => !!last && await o.shell.openPath(last) === ''));
  o.session.on('will-download', (event, item) => {
    item.setSaveDialogOptions({ title: 'Valesta' }); // or its title is the address of the file in the page, "blob:file:///…"
    item.once('done', (e, state) => {
      const win = o.window();
      if (win) win.webContents.send('file:done', state === 'completed');
    });
  });
}
module.exports = { appFiles };
