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
'use strict';
// The report printed by Safari on a Mac: the web app has no print of its own there. Only on a Mac (native/ios/print-mac.swift).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const skip = process.platform === 'darwin' ? false : 'only on a Mac';

test('safari: the report is printed on as many sheets as its pages', { skip }, (t) => {
  const root = path.join(__dirname, '..');
  const file = path.join(process.env.VALESTA_RESULTS || fs.mkdtempSync(path.join(os.tmpdir(), 'valesta-')), 'safari.pdf');
  const said = execFileSync('swift', [path.join(root, 'native/ios/print-mac.swift'), path.join(root, 'dist/Valesta.html'), file], { encoding: 'utf8', timeout: 150000 });
  const pages = Number(said.trim());
  assert.ok(pages > 5, said);
  const pdf = fs.readFileSync(file).toString('latin1');
  t.diagnostic(`${pages} pages, ${pdf.length} bytes`);
  assert.equal((pdf.match(/\/Type\s*\/Page\b/g) || []).length, pages);
});
