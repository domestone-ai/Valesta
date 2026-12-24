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
// The app served by the MCP server, with a person and an assistant at work on the same valuation.
// Run: node --test e2e/   (after a build: python -I build.py)
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { chromium } = require('playwright-core');

const ROOT = path.join(__dirname, '..');
const WEB = path.join(ROOT, 'dist', 'Web');
let browser = null;
let tmp = '';

before(async () => {
  assert.ok(fs.existsSync(path.join(WEB, 'index.html')), 'build first: python -I build.py');
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'valesta-live-'));
  for (const channel of ['chrome', 'msedge']) {
    try { browser = await chromium.launch({ channel, headless: true, ignoreDefaultArgs: ['--hide-scrollbars'] }); break; } catch (e) { /* try the next browser */ }
  }
  assert.ok(browser, 'Chrome or Edge not found');
});
after(async () => {
  if (browser) await browser.close();
  fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
});

const soon = async (look, what) => {
  const end = Date.now() + 12000;
  let last;
  while (Date.now() < end) {
    last = await look();
    if (last) return last;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`not seen in time: ${what}`);
};

// The server with a valuation in Carpi that an assistant has just started, and the calls of that assistant. again: a server that was
// closed, on the same address and with the same files.
async function served(t, again) {
  const dir = again ? again.dir : fs.mkdtempSync(path.join(tmp, 's-'));
  const child = spawn(process.execPath, [path.join(ROOT, 'mcp', 'valesta-mcp.js'), '--projects', dir, '--reports', dir, '--web', WEB, '--http', '--port', String(again ? again.port : 20100 + Math.floor(Math.random() * 9000)), '--no-stdio'], { stdio: ['ignore', 'ignore', 'pipe'] });
  // Told to end, the server puts its last change on the disk first: its folder goes after that.
  const close = () => new Promise((done) => { if (child.exitCode !== null || child.signalCode !== null) done(); else { child.once('exit', done); child.kill(); } });
  t.after(close);
  const base = await new Promise((resolve, reject) => {
    const to = setTimeout(() => reject(new Error('server did not start')), 8000);
    let said = '';
    child.stderr.on('data', (d) => { said += d; const m = /live sync: (\S+)/.exec(said); if (m) { clearTimeout(to); resolve(m[1]); } });
  });
  let session = null;
  let id = 0;
  const rpc = async (method, params) => {
    const r = await fetch(`${base}mcp`, { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, session ? { 'Mcp-Session-Id': session } : {}), body: JSON.stringify({ jsonrpc: '2.0', id: ++id, method, params }) });
    session = session || r.headers.get('mcp-session-id');
    return (await r.json()).result;
  };
  await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'claude-ai', version: '1' } });
  const call = async (name, args) => { const r = await rpc('tools/call', { name, arguments: args }); assert.equal(r.isError, false, r.content[0].text); return JSON.parse(r.content[0].text); };
  if (!again) await call('project_new', { template: 'blank', country: 'IT', property_type: 'RES.APARTMENT', report_language: 'it', address: 'Via dei Tigli 4', municipality: 'Carpi' });
  return { base, call, dir, port: Number(new URL(base).port), close, set: (field, value) => call('update_fields', { updates: [{ path: field, value }] }),
    project: async () => (await (await fetch(`${base}api/project`)).json()).state };
}
async function open(t, base, before) {
  const context = before || await browser.newContext({ locale: 'it-IT', viewport: { width: 1360, height: 900 } });
  if (!before) t.after(() => context.close());
  await context.route((u) => /^https?:$/.test(u.protocol) && !u.href.startsWith(base), (r) => r.abort());
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  t.after(() => assert.deepEqual(errors, []));
  await page.goto(base);
  const has = (field, value) => soon(() => page.evaluate(([f, v]) => { const x = f.split('.').reduce((o, k) => (o == null ? o : o[k]), window.Valesta && window.Valesta.state); return JSON.stringify(x) === JSON.stringify(v); }, [field, value]), `${field} = ${value} in the app`);
  await has('subject.municipality', 'Carpi');
  return { page, has, context, log: () => page.evaluate(() => (window.Valesta.state.aiLog || []).map((e) => [e.provider, e.status, e.changes.length])) };
}

test('what the assistant does through MCP is one proposal in the app, and the report says who reviewed it', async (t) => {
  const s = await served(t);
  const { page, has, log } = await open(t, s.base);
  await s.set('subject.yearBuilt', 1978);
  await has('subject.yearBuilt', 1978);
  await s.set('subject.bedrooms', 2);
  await has('subject.bedrooms', 2);
  const now = await log();
  assert.deepEqual(now.map((e) => e.slice(0, 2)), [['Claude', 'open']], 'one proposal, with the name of the assistant');
  const said = () => page.evaluate(() => { const x = document.querySelector('#report .ai-use'); return x ? x.textContent.replace(/\s+/g, ' ') : ''; });
  await soon(async () => /\(Claude\).*non l’ha ancora rivista.*bozza/.test(await said()), 'a draft until the review');
  // Accepted in the app: the server knows it, and the report too.
  await page.evaluate(() => { const b = document.querySelector('[data-action="aiq-accept"]'); b.click(); });
  await soon(async () => (await s.project()).aiLog.every((e) => e.status === 'accepted'), 'the decision on the server');
  await soon(async () => /rivista e approvata dal consulente/.test(await said()), 'reviewed');
  // What comes next is another proposal.
  await s.set('subject.bathrooms', 1);
  await has('subject.bathrooms', 1);
  assert.deepEqual((await log()).map((e) => e.slice(0, 2)), [['Claude', 'accepted'], ['Claude', 'open']]);
});

test('a person who writes in the app while the assistant works loses nothing', async (t) => {
  const s = await served(t);
  const { page, has } = await open(t, s.base);
  await page.evaluate(() => window.Valesta.openStep('features'));
  const field = page.locator('[data-bind="subject.notes"], textarea[data-bind]').first();
  const bound = await field.getAttribute('data-bind');
  await field.click();
  // Ten changes of the assistant arrive between one letter and the next.
  const words = 'Infissi nuovi e doppi vetri';
  const work = (async () => { for (let i = 0; i < 10; i++) { await s.set('subject.yearBuilt', 1960 + i); await new Promise((r) => setTimeout(r, 330)); } })();
  await field.pressSequentially(words, { delay: 120 });
  await work;
  await has('subject.yearBuilt', 1969);
  const read = (st) => { const x = bound.split('.').reduce((o, k) => (o == null ? o : o[k]), st); return typeof x === 'object' && x ? Object.values(x).join('') : x; };
  assert.equal(read(await page.evaluate(() => window.Valesta.state)), words, 'in the app');
  assert.equal(await page.evaluate(() => document.activeElement && document.activeElement.value), words, 'and in the field, which is still in use');
  await soon(async () => { const st = await s.project(); return read(st) === words && st.subject.yearBuilt === 1969; }, 'both on the server');
});

test('a button held down does its work, also when the assistant writes in that moment', async (t) => {
  const s = await served(t);
  const { page, has } = await open(t, s.base);
  await page.evaluate(() => window.Valesta.openStep('features'));
  const next = await page.locator('.step-nav .btn-primary').boundingBox();
  await page.mouse.move(next.x + next.width / 2, next.y + next.height / 2);
  await page.mouse.down();
  await s.set('subject.yearBuilt', 1978);
  await page.waitForTimeout(2200); // the window asks the server every 1.5 seconds
  await page.mouse.up();
  await soon(() => page.evaluate(() => window.__valesta.step !== 'features'), 'the next step');
  await has('subject.yearBuilt', 1978);
});

test('the page of the assistants is no app to install: what installs Valesta is at its public address', async (t) => {
  const { base } = await served(t);
  const windows = await browser.newContext({ locale: 'it-IT', viewport: { width: 1360, height: 900 }, userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36' });
  t.after(() => windows.close());
  const { page } = await open(t, base, windows);
  await page.evaluate(() => window.__valesta.goHome());
  await page.waitForSelector('#home-list');
  await page.waitForTimeout(300);
  assert.equal(await page.$$eval('[data-action="install"]', (l) => l.filter((x) => !x.hidden).length), 0);
  await page.click('#tb-phone');
  assert.equal(await page.getAttribute('#dlg a.btn-primary', 'href'), 'https://domestone-ai.github.io/Valesta/install/?lang=it#windows', 'the server of the assistants does not have that page');
});

test('what a person writes in another window is not a proposal of the assistant', async (t) => {
  const s = await served(t);
  const one = await open(t, s.base);
  const two = await open(t, s.base);
  const before = await two.log();
  await one.page.evaluate(() => window.Valesta.openStep('features'));
  await one.page.locator('[data-bind="subject.yearBuilt"]').fill('1985');
  await two.has('subject.yearBuilt', 1985);
  assert.deepEqual((await two.log()).map((e) => e.slice(0, 2)), before.map((e) => e.slice(0, 2)));
});

test('another valuation opened by the assistant takes the place of the open one', async (t) => {
  const s = await served(t);
  const { page, has, log } = await open(t, s.base);
  const id = await page.evaluate(() => window.Valesta.state.meta.id);
  await s.call('project_new', { template: 'blank', country: 'FR', address: '3 rue des Lilas', municipality: 'Nantes' });
  await has('subject.municipality', 'Nantes');
  assert.notEqual(await page.evaluate(() => window.Valesta.state.meta.id), id);
  assert.equal((await log()).length, 1);
  assert.equal(await page.evaluate(() => window.Valesta.state.meta.country), 'FR');
  // The one of Carpi is still in the archive of the app.
  assert.ok(await page.evaluate(async (x) => !!(await window.ValestaStore.get(x)), id));
});

test('work done while the assistants were closed is joined with theirs at the next start', async (t) => {
  const s = await served(t);
  const one = await open(t, s.base);
  const write = async (page, field, value) => { const el = page.locator(`[data-bind="${field}"]`).first(); await el.fill(value); await el.blur(); };
  await one.page.evaluate(() => window.Valesta.openStep('features'));
  await write(one.page, 'subject.yearBuilt', '1985');
  await soon(async () => (await s.project()).subject.yearBuilt === 1985, 'the year on the server');
  await s.close();
  await soon(() => one.page.evaluate(() => document.querySelector('#live-badge').hidden), 'the page knows that the server is closed');
  await write(one.page, 'subject.yearBuilt', '1986');
  await write(one.page, 'subject.bathrooms', '2');
  const kept = () => one.page.evaluate(async () => { const r = await window.ValestaStore.get(window.Valesta.state.meta.id); return [r.state.subject.yearBuilt, r.state.subject.bathrooms]; });
  await soon(async () => String(await kept()) === '1986,2', 'kept in the browser');
  await one.page.close();
  // The next day the AI program starts the server again, and works before the page is open.
  const again = await served(t, s);
  assert.equal((await again.project()).subject.municipality, 'Carpi', 'the valuation that was used last');
  await again.set('subject.areaBuilt', 77);
  const two = await open(t, again.base, one.context);
  await two.has('subject.areaBuilt', 77);
  await two.has('subject.yearBuilt', 1986);
  await two.has('subject.bathrooms', 2);
  await soon(async () => { const x = (await again.project()).subject; return x.yearBuilt === 1986 && x.bathrooms === 2 && x.areaBuilt === 77; }, 'all of it on the server');
});

test('a valuation that the person opens in the page: each one stays in its file, with the work of everybody', async (t) => {
  const s = await served(t);
  const { page, has } = await open(t, s.base);
  const inFile = (town) => fs.readdirSync(s.dir).filter((f) => f.endsWith('.json')).map((f) => path.join(s.dir, f)).filter((f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')).subject.municipality === town; } catch (e) { return false; } });
  const carpi = await page.evaluate(() => window.Valesta.state.meta.id);
  await soon(() => inFile('Carpi').length === 1, 'the file of Carpi');
  await page.evaluate(() => window.__valesta.goNew());
  await soon(() => page.evaluate((id) => window.Valesta.state.meta.id !== id, carpi), 'a new valuation');
  await page.evaluate(() => { const b = window.Valesta; const x = b.beginChange(); b.state.subject.municipality = 'Parma'; b.commitChange(); return !!x; });
  await soon(() => inFile('Parma').length === 1, 'the file of Parma');
  assert.equal(inFile('Carpi').length, 1);
  // Another AI program adds the rooms to the first one, in its file.
  const [file] = inFile('Carpi');
  const st = JSON.parse(fs.readFileSync(file, 'utf8'));
  st.subject.bedrooms = 4;
  fs.writeFileSync(file, JSON.stringify(st));
  await page.evaluate(() => window.__valesta.goHome());
  await page.click(`[data-action="arch-open"][data-id="${carpi}"], [data-id="${carpi}"] [data-action="arch-open"]`);
  await has('subject.municipality', 'Carpi');
  await has('subject.bedrooms', 4);
  assert.deepEqual([inFile('Carpi').length, inFile('Parma').length], [1, 1]);
  assert.equal(JSON.parse(fs.readFileSync(inFile('Carpi')[0], 'utf8')).subject.bedrooms, 4);
});
