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
// "Valesta is a support tool and does not replace the property valuer": one text in the 17 languages, for the app and for the
// assistants connected from outside. It is a notice for the person who works, never a page of the report.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const MCA = (global.MCA = require('../src/js/engine.js'));
const I18N = (global.I18N = require('../src/js/i18n.js'));
const DEFAULT_STATE = require('../src/js/data.js');
global.AppCore = require('../src/js/appcore.js');
global.Charts = require('../src/js/charts.js');
global.ASSETS = require('../src/js/assets.js');
const Report = require('../src/js/report.js');

const DECIDED = {
  it: 'Valesta è uno strumento di supporto e non sostituisce il valutatore immobiliare. Spetta al valutatore verificare, rettificare o correggere i dati adottati e pubblicati, di cui resta responsabile.',
  en: 'Valesta is a support tool and does not replace the property valuer. The valuer must verify, rectify or correct the data adopted and published, and remains responsible for them.',
  es: 'Valesta es una herramienta de apoyo y no sustituye al tasador inmobiliario. Corresponde al tasador verificar, rectificar o corregir los datos adoptados y publicados, de los que sigue siendo responsable.',
};

test('notice: the words decided in Italian, English and Spanish, and one text of its own in every other language', () => {
  for (const l of Object.keys(DECIDED)) assert.equal(Report.supportNote(l), DECIDED[l]);
  const all = I18N.LANGS.map((l) => Report.supportNote(l));
  assert.equal(new Set(all).size, 17);
  for (const [i, s] of all.entries()) {
    assert.match(s, /Valesta/, I18N.LANGS[i]);
    assert.ok((s.match(/[.。]/g) || []).length >= 2 && /[.。]$/.test(s), s);
  }
  assert.equal(Report.supportNote('xx'), DECIDED.en, 'a language that Valesta does not have');
});

test('notice: it is not written in the report', () => {
  for (const l of I18N.LANGS) {
    const st = JSON.parse(JSON.stringify(DEFAULT_STATE));
    st.meta.reportLang = l;
    const first = Report.supportNote(l).split(/[.。]/)[0];
    assert.ok(!Report.render(st, MCA.compute(st)).includes(first), l);
  }
});

test('notice: an assistant from outside gets it with the value and with the report, in the language of the report', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'valesta-notice-'));
  const child = spawn(process.execPath, [path.join(__dirname, '..', 'mcp', 'valesta-mcp.js'), '--project', path.join(dir, 'p.json'), '--projects', dir, '--reports', path.join(dir, 'Reports')], { stdio: ['pipe', 'pipe', 'ignore'] });
  try {
    const waiting = new Map();
    let buf = '';
    child.stdout.on('data', (d) => { buf += d; for (let i; (i = buf.indexOf('\n')) >= 0; buf = buf.slice(i + 1)) { const m = JSON.parse(buf.slice(0, i)); waiting.get(m.id)(m); } });
    let n = 0;
    const rpc = (method, params) => new Promise((done) => { n += 1; waiting.set(n, done); child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: n, method, params })}\n`); });
    const call = async (name, args) => JSON.parse((await rpc('tools/call', { name, arguments: args || {} })).result.content[0].text);
    const { instructions } = (await rpc('initialize', { protocolVersion: '2025-06-18' })).result;
    assert.match(instructions, /support tool/);
    assert.match(instructions, /notice/);
    assert.equal((await call('compute_valuation')).notice, DECIDED.en);
    await call('update_fields', { updates: [{ path: 'meta.reportLang', value: 'de' }] });
    assert.equal((await call('compute_valuation')).notice, Report.supportNote('de'));
    const out = await call('report_export', { format: 'html', lang: 'it' });
    assert.equal(out.notice, DECIDED.it);
    assert.ok(!fs.readFileSync(out.html, 'utf8').includes('strumento di supporto e non sostituisce'));
  } finally { child.kill(); await new Promise((r) => { child.once('exit', r); }); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); }
});
