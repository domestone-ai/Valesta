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
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const fs = require('fs');
const os = require('os');
const http = require('http');
const { spawn } = require('child_process');

const SERVER = path.join(__dirname, '..', 'mcp', 'valesta-mcp.js');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'valesta-mcp-'));
// The folder goes when the tests are over. A server that is told to end puts its last change on the disk first: it is waited for.
const servers = [];
const serve = (args, options) => { const child = spawn(process.execPath, args, options); servers.push(child); return child; };
test.after(async () => {
  for (const child of servers) if (child.exitCode === null && child.signalCode === null) await new Promise((done) => { child.once('exit', done); child.kill(); });
  fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
});

// file: the one to open (null: none, as the AI programs start the server).
function startStdio(extra, file) {
  const proj = file || path.join(tmp, `p${Date.now()}${Math.random().toString(36).slice(2, 6)}.json`);
  const args = [SERVER].concat(file === null ? [] : ['--project', proj], extra || []);
  if (!args.includes('--projects')) args.push('--projects', path.join(tmp, 'Projects'));
  if (!args.includes('--reports')) args.push('--reports', path.join(tmp, 'Reports'));
  const child = serve(args, { stdio: ['pipe', 'pipe', 'pipe'] });
  let buf = '';
  const waiters = new Map();
  child.stdout.on('data', (d) => {
    buf += d;
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i);
      buf = buf.slice(i + 1);
      const msg = JSON.parse(line);
      const w = waiters.get(msg.id);
      if (w) { waiters.delete(msg.id); w(msg); }
    }
  });
  let n = 0;
  const rpc = (method, params) => new Promise((resolve) => { const id = ++n; waiters.set(id, resolve); child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n'); });
  const notify = (method, params) => child.stdin.write(JSON.stringify({ jsonrpc: '2.0', method, params }) + '\n');
  return { child, rpc, notify, proj };
}
const toolJson = (r) => JSON.parse(r.result.content[0].text);

test('MCP stdio: initialize, list tools, read and edit the valuation, project saved to file', async () => {
  const s = startStdio();
  try {
    const init = await s.rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '1' } });
    assert.equal(init.result.protocolVersion, '2025-06-18');
    assert.equal(init.result.serverInfo.name, 'valesta');
    assert.ok(init.result.capabilities.tools);
    // Some programs show their AI only the first 512 characters: the way to work and the notice are there, in whole sentences.
    const start = init.result.instructions.slice(0, 512);
    for (const w of ['support tool', 'project_new', 'get_valuation', 'update_fields', 'add_comparable', 'compute_valuation', 'report_export', 'notice']) assert.ok(start.includes(w), w);
    assert.match(start, /notice[^.]*\./, 'the sentence of the notice ends there too');
    s.notify('notifications/initialized', {});
    const list = await s.rpc('tools/list', {});
    const names = list.result.tools.map((t) => t.name);
    for (const n of ['get_valuation', 'update_fields', 'add_comparable', 'compute_valuation', 'review_valuation', 'project_info', 'report_export']) assert.ok(names.includes(n), n);
    assert.ok(!names.includes('web_search'), 'MCP clients use their own web search');
    list.result.tools.forEach((t) => assert.equal(t.inputSchema.type, 'object', t.name));
    const val = toolJson(await s.rpc('tools/call', { name: 'compute_valuation', arguments: {} }));
    assert.equal(val.value, 518000);
    const upd = await s.rpc('tools/call', { name: 'update_fields', arguments: { updates: [{ path: 'subject.areaBuilt', value: 120 }] } });
    assert.equal(upd.result.isError, false);
    const info = toolJson(await s.rpc('tools/call', { name: 'project_info', arguments: {} }));
    assert.ok(info.version >= 1);
    assert.ok(info.value > 518000, 'larger area, higher value');
    await new Promise((r) => setTimeout(r, 500));
    const saved = JSON.parse(fs.readFileSync(s.proj, 'utf8'));
    assert.equal(saved.subject.areaBuilt, 120);
    const bad = await s.rpc('tools/call', { name: 'update_fields', arguments: { updates: [{ path: 'brand.logoLight', value: 'x' }] } });
    assert.equal(bad.result.isError, true);
    const unknown = await s.rpc('no/such/method', {});
    assert.equal(unknown.error.code, -32601);
    const prompt = await s.rpc('prompts/get', { name: 'valesta_assistant', arguments: { language: 'it' } });
    assert.match(prompt.result.messages[0].content.text, /get_valuation/);
    const resource = await s.rpc('resources/read', { uri: 'valesta://project/current' });
    assert.ok(JSON.parse(resource.result.contents[0].text).result.value > 0);
  } finally { s.child.kill(); }
});

// Without these labels a program must suppose the worst, and asks its person before every call. A false one would be worse than none.
test('MCP: each tool says what it does to the work of the person, and it is true', async () => {
  const AIReview = require('../src/js/aireview.js');
  const READS = ['project_info', 'project_list', 'profile_list', 'get_valuation', 'compute_valuation', 'review_valuation', 'geocode', 'nearby_places', 'cadastre_lookup'];
  const CHANGES = {
    update_fields: { updates: [{ path: 'subject.yearBuilt', value: 1950 }, { path: 'subject.municipality', value: 'Carpi' }, { path: 'meta.country', value: 'IT' }] },
    add_comparable: { comparable: { price: 200000, areaBuilt: 80, address: 'Via Nuova 1', url: 'https://example.com/n', date: '2026-12-01' } },
    update_comparable: { id: 'T1', fields: { price: 99000, ratings: { loc: 2 } } },
    set_rooms: { rooms: [{ name: 'One room', m2: 9 }] }, set_report_text: { key: 'location', text: 'Another text' }, profile_apply: { id: 'example-mirador' },
  };
  const FILES = ['project_new', 'project_open', 'project_save', 'open_web_app'];
  const TAKES = ['remove_comparable', 'report_export']; // a listing goes away; a report takes the place of the one with its name
  const file = path.join(tmp, 'labels.json');
  const mine = JSON.parse(JSON.stringify(require('../src/js/data.js')));
  Object.assign(mine.meta, { id: 'vlabels01' });
  Object.assign(mine.brand, { logoMode: 'custom', logoLight: 'data:image/png;base64,' + 'A'.repeat(100000) });
  fs.writeFileSync(file, JSON.stringify(mine));
  const s = startStdio([], file);
  const call = async (name, args) => (await s.rpc('tools/call', { name, arguments: args || {} })).result;
  const saved = async () => { await call('project_save'); return JSON.parse(fs.readFileSync(file, 'utf8')); };
  try {
    await s.rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '1' } });
    const { tools } = (await s.rpc('tools/list', {})).result;
    const label = Object.fromEntries(tools.map((t) => [t.name, t.annotations || {}]));
    assert.deepEqual(Object.keys(label).sort(), [...READS, ...Object.keys(CHANGES), ...FILES, ...TAKES].sort(), 'a new tool needs its label, and its place in this test');
    for (const t of tools) {
      assert.match(t.title || '', /^[A-Z][a-z]+( [a-zA-Z]+)+$/, t.name);
      assert.deepEqual(t.annotations, { title: t.title, readOnlyHint: READS.includes(t.name), destructiveHint: TAKES.includes(t.name),
        openWorldHint: ['geocode', 'nearby_places', 'cadastre_lookup'].includes(t.name) }, t.name);
    }
    const before = await saved();
    const version = JSON.parse((await call('project_info')).content[0].text).version;
    for (const name of READS) await call(name, { address: 'Via Prova 1', lat: 40, lon: -3 });
    assert.equal(JSON.parse((await call('project_info')).content[0].text).version, version, 'those that only read change nothing');
    // The others leave a way back: the person refuses the proposal in Valesta, and the valuation is as it was, with its logo.
    for (const [name, args] of Object.entries(CHANGES)) assert.equal((await call(name, args)).isError, false, name);
    const st = await saved();
    assert.ok(AIReview.diff(AIReview.snapshot(before), AIReview.snapshot(st)).length > 8);
    assert.equal(st.aiLog.length, 1);
    assert.equal(AIReview.reject(st, st.aiLog, st.aiLog[0].id).conflicts, 0);
    assert.deepEqual(AIReview.diff(AIReview.snapshot(before), AIReview.snapshot(st)).map((c) => c.path), []);
    // A new valuation leaves the one of before in its file.
    const kept = fs.readFileSync(file, 'utf8');
    assert.equal((await call('project_new', { template: 'blank', country: 'IT' })).isError, false);
    assert.equal(fs.readFileSync(file, 'utf8'), kept);
  } finally { s.child.kill(); }
});

test('MCP stdio: report export writes a standalone HTML report', async () => {
  const s = startStdio();
  try {
    await s.rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {} });
    const out = toolJson(await s.rpc('tools/call', { name: 'report_export', arguments: { format: 'html', lang: 'en' } }));
    assert.ok(fs.existsSync(out.html));
    const html = fs.readFileSync(out.html, 'utf8');
    assert.match(html, /<html lang="en">/);
    assert.match(html, /fitPages/);
    assert.ok(out.pages >= 15);
  } finally { s.child.kill(); }
});

test('MCP stdio: a valuation without a value is not exported as a report; a draft only on request', async () => {
  const s = startStdio();
  try {
    await s.rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {} });
    await s.rpc('tools/call', { name: 'project_new', arguments: { template: 'blank', country: 'IT' } });
    const no = await s.rpc('tools/call', { name: 'report_export', arguments: { format: 'html', lang: 'it' } });
    assert.equal(no.result.isError, true);
    assert.match(toolJson(no).error, /no value/);
    const draft = toolJson(await s.rpc('tools/call', { name: 'report_export', arguments: { format: 'html', lang: 'it', without_value: true } }));
    assert.ok(fs.existsSync(draft.html));
  } finally { s.child.kill(); }
});

// An installed server (the layout of dist/mcp: the server next to lib/) keeps its projects in a folder next to mcp/.
function install() {
  const root = fs.mkdtempSync(path.join(tmp, 'inst-'));
  const lib = path.join(root, 'mcp', 'lib');
  fs.mkdirSync(path.join(lib, 'lang'), { recursive: true });
  const JS = path.join(__dirname, '..', 'src', 'js');
  for (const f of fs.readdirSync(JS)) if (f.endsWith('.js')) fs.copyFileSync(path.join(JS, f), path.join(lib, f));
  for (const f of fs.readdirSync(path.join(JS, 'lang'))) fs.copyFileSync(path.join(JS, 'lang', f), path.join(lib, 'lang', f));
  for (const f of ['fonts.css', 'fonts-cjk.css', 'report.css']) fs.copyFileSync(path.join(__dirname, '..', 'src', 'css', f), path.join(lib, f));
  fs.copyFileSync(SERVER, path.join(root, 'mcp', 'valesta-mcp.js'));
  fs.copyFileSync(path.join(__dirname, '..', 'mcp', 'headless.js'), path.join(root, 'mcp', 'headless.js'));
  return root;
}
async function listProjects(root) {
  const child = serve([path.join(root, 'mcp', 'valesta-mcp.js')], { stdio: ['pipe', 'pipe', 'pipe'] });
  let buf = '';
  const reply = new Promise((resolve) => child.stdout.on('data', (d) => {
    buf += d;
    const i = buf.indexOf('\n');
    if (i >= 0) resolve(JSON.parse(buf.slice(0, i)));
  }));
  child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'project_list', arguments: {} } }) + '\n');
  try { return toolJson(await reply); } finally { child.kill(); }
}

test('MCP: an installed server keeps the projects in the folder "Projects" next to the folder mcp', async () => {
  const root = install();
  const list = await listProjects(root);
  assert.equal(list.folder, path.join(root, 'Projects'));
  assert.equal(list.current, path.join(root, 'Projects', 'valesta-project.json'));
});

test('MCP: an installed server keeps using the folder "Progetti" of an earlier installation', async () => {
  const root = install();
  fs.mkdirSync(path.join(root, 'Progetti'));
  fs.writeFileSync(path.join(root, 'Progetti', 'valesta-progetto.json'), JSON.stringify(require('../src/js/data.js')));
  const list = await listProjects(root);
  assert.equal(list.folder, path.join(root, 'Progetti'));
  assert.equal(list.current, path.join(root, 'Progetti', 'valesta-progetto.json'));
});

function request(port, method, p, body, headers) {
  return new Promise((resolve, reject) => {
    const data = body == null ? null : typeof body === 'string' ? body : JSON.stringify(body);
    const req = http.request({ host: '127.0.0.1', port, method, path: p, headers: Object.assign({ 'Content-Type': 'application/json' }, headers || {}) }, (res) => {
      let b = '';
      res.on('data', (c) => { b += c; });
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: b ? (() => { try { return JSON.parse(b); } catch (e) { return b; } })() : null }));
    });
    req.on('error', reject);
    if (data) req.write(data);
    req.end();
  });
}

test('MCP HTTP: live sync API with optimistic versioning, MCP over HTTP, host and origin checks', async () => {
  const port = 18790 + Math.floor(Math.random() * 500);
  const proj = path.join(tmp, 'http.json');
  const child = serve([SERVER, '--project', proj, '--http', '--port', String(port), '--no-stdio'], { stdio: ['ignore', 'ignore', 'pipe'] });
  try {
    await new Promise((resolve, reject) => {
      const to = setTimeout(() => reject(new Error('server did not start')), 8000);
      child.stderr.on('data', (d) => { if (/live sync/.test(String(d))) { clearTimeout(to); resolve(); } });
    });
    const v = await request(port, 'GET', '/api/version');
    assert.equal(v.status, 200);
    assert.equal(v.body.app, 'valesta');
    const p = await request(port, 'GET', '/api/project');
    assert.equal(p.body.state.subject.address, 'Calle de Ejemplo, 10');
    const st = p.body.state;
    st.subject.yearBuilt = 2001;
    const stale = await request(port, 'PUT', '/api/project', { base: p.body.version + 5, state: st });
    assert.equal(stale.status, 409);
    const ok = await request(port, 'PUT', '/api/project', { base: p.body.version, state: st });
    assert.equal(ok.status, 200);
    assert.equal(ok.body.version, p.body.version + 1);
    const mcp = await request(port, 'POST', '/mcp', { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'get_valuation', arguments: { include: ['subject'] } } }, { Accept: 'application/json, text/event-stream' });
    assert.equal(mcp.status, 200);
    assert.equal(JSON.parse(mcp.body.result.content[0].text).subject.yearBuilt, 2001);
    const noteOnly = await request(port, 'POST', '/mcp', { jsonrpc: '2.0', method: 'notifications/initialized' });
    assert.equal(noteOnly.status, 202);
    const evilHost = await request(port, 'GET', '/api/version', null, { Host: 'evil.example:80' });
    assert.equal(evilHost.status, 403);
    const evilOrigin = await request(port, 'GET', '/api/project', null, { Origin: 'https://evil.example' });
    assert.equal(evilOrigin.status, 403);
    const traversal = await request(port, 'GET', '/..%2f..%2fSource%2fbuild.py');
    assert.equal(traversal.status, 404);
    // Any web page can call an address here, also one that is not an address: the server says no, and stays.
    for (const wrong of ['/%E0', '/%', '//', 'http://[']) {
      assert.equal((await request(port, 'GET', wrong)).status, 400, wrong);
      assert.equal((await request(port, 'GET', '/api/project')).body.state.subject.yearBuilt, 2001, `after ${wrong}`);
    }
  } finally { child.kill(); }
});

test('MCP stdio: agency profile library can be listed and applied', async () => {
  const s = startStdio();
  try {
    await s.rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {} });
    const list = toolJson(await s.rpc('tools/call', { name: 'profile_list', arguments: {} }));
    assert.deepEqual(list.profiles.map((p) => p.id), ['valesta', 'example-casa-aurora', 'example-mirador', 'example-nordic-homes']);
    const applied = await s.rpc('tools/call', { name: 'profile_apply', arguments: { id: 'example-nordic-homes' } });
    assert.equal(applied.result.isError, false);
    const v = toolJson(await s.rpc('tools/call', { name: 'get_valuation', arguments: { include: ['meta', 'design'] } }));
    assert.equal(v.meta.office.name, 'Nordic Homes — demo office');
    assert.equal(v.design.fontHead, 'Figtree');
    const bad = await s.rpc('tools/call', { name: 'profile_apply', arguments: { id: 'nope' } });
    assert.equal(bad.result.isError, true);
  } finally { s.child.kill(); }
});

test('MCP: with --http the server ends with the AI program that started it, after its last answer; one started by hand stays', async () => {
  const ended = (child, ms) => new Promise((done) => { const to = setTimeout(() => done(false), ms); child.once('exit', () => { clearTimeout(to); done(true); }); });
  const http = () => ['--http', '--port', String(18900 + Math.floor(Math.random() * 900))];
  const used = startStdio(http());
  const byHand = startStdio(http());
  try {
    await used.rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {} });
    const last = used.rpc('tools/call', { name: 'compute_valuation', arguments: {} });
    used.child.stdin.end();
    byHand.child.stdin.end();
    assert.equal(await ended(used.child, 5000), true, 'it would hold the port, with a valuation that nobody changes any more');
    assert.equal(toolJson(await last).value, 518000);
    assert.equal(await ended(byHand.child, 1500), false);
  } finally { used.child.kill(); byHand.child.kill(); }
});

// Each AI program starts a server of its own: two that are open together work on the same file.
const hello = async (s) => { await s.rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '1' } }); return s; };
const use = async (s, name, args) => { const r = await s.rpc('tools/call', { name, arguments: args || {} }); return Object.assign(toolJson(r), r.result.isError ? { failed: true } : {}); };
const written = async (file, look) => {
  for (let i = 0; i < 60; i++) {
    try { const st = JSON.parse(fs.readFileSync(file, 'utf8')); if (look(st)) return st; } catch (e) { /* not there yet */ }
    await new Promise((r) => setTimeout(r, 50));
  }
  throw new Error('not written in time');
};
const leave = (s) => new Promise((r) => { s.child.once('exit', r); s.child.stdin.end(); });

test('MCP: two AI programs on one valuation: each reads what the other has written, and the one that did nothing writes nothing', async () => {
  const file = path.join(tmp, 'shared.json');
  const a = await hello(startStdio([], file));
  const b = await hello(startStdio([], file));
  try {
    const set = (s, field, value) => use(s, 'update_fields', { updates: [{ path: field, value }] });
    await set(a, 'subject.address', 'Via Prova 1');
    await written(file, (st) => st.subject.address === 'Via Prova 1');
    assert.match((await use(b, 'project_info')).address, /^Via Prova 1,/);
    await set(b, 'subject.municipality', 'Carpi');
    await written(file, (st) => st.subject.municipality === 'Carpi');
    assert.match((await use(a, 'project_info')).address, /^Via Prova 1,.*Carpi$/);
    await set(a, 'subject.areaBuilt', 123);
    await leave(a);
    await leave(b);
    const st = JSON.parse(fs.readFileSync(file, 'utf8'));
    assert.deepEqual([st.subject.address, st.subject.municipality, st.subject.areaBuilt], ['Via Prova 1', 'Carpi', 123]);
  } finally { a.child.kill(); b.child.kill(); }
});

test('MCP: the server opens the valuation that was used last, and one that nobody has changed makes no file', async () => {
  const dir = fs.mkdtempSync(path.join(tmp, 'last-'));
  const first = await hello(startStdio(['--projects', dir], null));
  await use(first, 'get_valuation');
  await leave(first);
  assert.deepEqual(fs.readdirSync(dir), [], 'the example is not a work of anybody');
  const names = [];
  for (const town of ['Carpi', 'Parma']) {
    const s = await hello(startStdio(['--projects', dir], null));
    names.push(path.basename((await use(s, 'project_new', { template: 'blank', country: 'IT', municipality: town, file: town })).file));
    await leave(s);
  }
  assert.deepEqual(names, ['Carpi.json', 'Parma.json']);
  fs.utimesSync(path.join(dir, 'Parma.json'), new Date('2026-12-01T10:00:00Z'), new Date('2026-12-01T10:00:00Z'));
  fs.writeFileSync(path.join(dir, 'broken.json'), '{"meta":');
  const s = await hello(startStdio(['--projects', dir], null));
  try { assert.equal(path.basename((await use(s, 'project_info')).file), 'Carpi.json'); } finally { s.child.kill(); }
});

test('MCP: an assistant does not write over another valuation', async () => {
  const dir = fs.mkdtempSync(path.join(tmp, 'over-'));
  const s = await hello(startStdio(['--projects', dir], null));
  try {
    const make = (file, town) => use(s, 'project_new', { template: 'blank', country: 'IT', municipality: town, file });
    await make('one', 'Carpi');
    const one = path.join(dir, 'one.json');
    await written(one, (st) => st.subject.municipality === 'Carpi');
    for (const again of [() => make('one', 'Parma'), () => use(s, 'project_new', { template: 'example', file: 'one' })]) assert.match((await again()).error, /one\.json.*(another|name)/i);
    assert.match((await use(s, 'project_info')).address, /Carpi/, 'nothing has changed');
    await make('two', 'Parma');
    const no = await use(s, 'project_save', { file: 'one' });
    assert.equal(no.failed, true);
    assert.equal(JSON.parse(fs.readFileSync(one, 'utf8')).subject.municipality, 'Carpi');
    // Its own file, a new name, and then its first file again: always the same valuation.
    for (const file of ['two', 'three', 'two']) assert.equal((await use(s, 'project_save', { file })).ok, true, file);
    assert.equal((await use(s, 'project_open', { file: 'one' })).ok, true);
    assert.match((await use(s, 'project_info')).address, /Carpi/);
  } finally { s.child.kill(); }
});

test('MCP: the example does not take the file of the valuation that was open', async () => {
  const dir = fs.mkdtempSync(path.join(tmp, 'example-'));
  const s = await hello(startStdio(['--projects', dir], null));
  try {
    await use(s, 'project_new', { template: 'blank', country: 'IT', municipality: 'Carpi', file: 'one' });
    const shown = await use(s, 'project_new', { template: 'example' });
    assert.notEqual(path.basename(shown.file), 'one.json');
    await use(s, 'update_fields', { updates: [{ path: 'subject.areaBuilt', value: 99 }] });
    await written(shown.file, (st) => st.subject.areaBuilt === 99);
    assert.equal(JSON.parse(fs.readFileSync(path.join(dir, 'one.json'), 'utf8')).subject.municipality, 'Carpi');
  } finally { s.child.kill(); }
});

test('MCP: the example is known as the example in every language, and a second one does not write over the first', async () => {
  for (const lang of ['en', 'it']) {
    const dir = fs.mkdtempSync(path.join(tmp, 'examples-'));
    const s = await hello(startStdio(['--projects', dir, '--lang', lang], null));
    try {
      const made = [];
      for (const area of [91, 92]) {
        made.push((await use(s, 'project_new', { template: 'example' })).file);
        assert.match((await use(s, 'get_valuation')).example || '', /invented example/, lang);
        await use(s, 'update_fields', { updates: [{ path: 'subject.areaBuilt', value: area }] });
        await written(made[made.length - 1], (st) => st.subject.areaBuilt === area);
      }
      assert.deepEqual(made.map((f) => JSON.parse(fs.readFileSync(f, 'utf8')).subject.areaBuilt), [91, 92], lang);
    } finally { s.child.kill(); }
  }
});

test('MCP: a project file that cannot be read stays as it is', async () => {
  const dir = fs.mkdtempSync(path.join(tmp, 'unread-'));
  const file = path.join(dir, 'mine.json');
  fs.writeFileSync(file, '{"meta":');
  const s = await hello(startStdio(['--projects', dir], file));
  try {
    await use(s, 'update_fields', { updates: [{ path: 'subject.areaBuilt', value: 93 }] });
    await written((await use(s, 'project_info')).file, (st) => st.subject.areaBuilt === 93);
    assert.equal(fs.readFileSync(file, 'utf8'), '{"meta":');
  } finally { s.child.kill(); }
});

// Another program that holds a file for a moment, as an antivirus, a cloud folder or a reader of PDF files does.
const hold = (file, ms) => new Promise((resolve, reject) => {
  const p = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', "$h = [IO.File]::Open($env:HELD, 'Open', 'Read', 'None'); 'held'; Start-Sleep -Milliseconds $env:HELD_MS; $h.Close()"],
    { env: { ...process.env, HELD: file, HELD_MS: String(ms) }, stdio: ['ignore', 'pipe', 'inherit'] });
  p.stdout.on('data', (d) => { if (/held/.test(String(d))) resolve(p); });
  p.on('exit', () => reject(new Error('the file was not held')));
});
const onWindows = { skip: process.platform !== 'win32' && 'only Windows refuses to write a file that another program holds' };

test('MCP: a change is saved also when another program holds the file at that moment', onWindows, async () => {
  const dir = fs.mkdtempSync(path.join(tmp, 'held-'));
  const s = await hello(startStdio(['--projects', dir], null));
  try {
    await use(s, 'project_new', { template: 'blank', country: 'IT', municipality: 'Carpi', file: 'one' });
    const one = path.join(dir, 'one.json');
    await written(one, (st) => st.subject.municipality === 'Carpi');
    await hold(one, 1500);
    await use(s, 'update_fields', { updates: [{ path: 'subject.bedrooms', value: 5 }] });
    await written(one, (st) => st.subject.bedrooms === 5);
    assert.deepEqual(fs.readdirSync(dir), ['one.json'], 'nothing is left behind');
    // The program of the assistant ends while the file is held: the work goes in a file beside it.
    await hold(one, 9000);
    await use(s, 'update_fields', { updates: [{ path: 'subject.bedrooms', value: 6 }] });
    await leave(s);
    const beside = fs.readdirSync(dir).filter((f) => f !== 'one.json');
    assert.equal(beside.length, 1, String(beside));
    assert.equal(JSON.parse(fs.readFileSync(path.join(dir, beside[0]), 'utf8')).subject.bedrooms, 6);
  } finally { s.child.kill(); }
});

test('MCP: the last change is on the disk when the server is told to end (Ctrl+C, or a signal of the program that started it)', async () => {
  for (const signal of ['SIGINT', 'SIGTERM']) {
    const dir = fs.mkdtempSync(path.join(tmp, 'signal-'));
    const hook = path.join(tmp, 'hook.js'); // Windows ends a program without a signal: the test gives it from inside
    fs.writeFileSync(hook, "process.on('message', (name) => process.emit(name));");
    const child = serve(['-r', hook, SERVER, '--project', path.join(dir, 'one.json'), '--projects', dir], { stdio: ['pipe', 'pipe', 'ignore', 'ipc'] });
    const ask = (id, method, params) => new Promise((resolve) => {
      let all = '';
      const look = (d) => { all += d; if (all.includes(`"id":${id}`)) { child.stdout.off('data', look); resolve(); } };
      child.stdout.on('data', look);
      child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
    });
    await ask(1, 'initialize', { protocolVersion: '2025-06-18', capabilities: {} });
    await ask(2, 'tools/call', { name: 'update_fields', arguments: { updates: [{ path: 'subject.bedrooms', value: 8 }] } });
    const over = new Promise((r) => child.once('exit', r));
    const late = setTimeout(() => child.kill(), 10000);
    child.send(signal);
    assert.equal(await over, 0, signal);
    clearTimeout(late);
    assert.equal(JSON.parse(fs.readFileSync(path.join(dir, 'one.json'), 'utf8')).subject.bedrooms, 8, signal);
  }
});

test('MCP: a report that is open in another program stays; the new one takes the next name', onWindows, async () => {
  const s = await hello(startStdio(['--reports', fs.mkdtempSync(path.join(tmp, 'reports-'))]));
  try {
    const first = await use(s, 'report_export', { format: 'html', lang: 'en' });
    const holder = await hold(first.html, 20000);
    const second = await use(s, 'report_export', { format: 'html', lang: 'en' });
    assert.notEqual(second.html, first.html, JSON.stringify(second));
    assert.match(fs.readFileSync(second.html, 'utf8'), /<html lang="en">/);
    await new Promise((r) => { holder.on('exit', r); holder.kill(); });
    assert.equal((await use(s, 'report_export', { format: 'html', lang: 'en' })).html, first.html, 'the name is free again');
  } finally { s.child.kill(); }
});

test('MCP over HTTP: a valuation whose file is not in the Projects folder goes back to that file', async () => {
  const dir = fs.mkdtempSync(path.join(tmp, 'outside-'));
  const mine = path.join(fs.mkdtempSync(path.join(tmp, 'elsewhere-')), 'mine.json');
  const port = 19600 + Math.floor(Math.random() * 190);
  const child = serve([SERVER, '--project', mine, '--projects', dir, '--http', '--port', String(port), '--no-stdio'], { stdio: ['ignore', 'ignore', 'pipe'] });
  try {
    await new Promise((resolve, reject) => {
      const to = setTimeout(() => reject(new Error('server did not start')), 8000);
      child.stderr.on('data', (d) => { if (/live sync/.test(String(d))) { clearTimeout(to); resolve(); } });
    });
    const now = async () => (await request(port, 'GET', '/api/project')).body;
    const start = await now();
    const some = (id, bedrooms) => { const st = JSON.parse(JSON.stringify(start.state)); st.meta.id = id; st.subject.bedrooms = bedrooms; return st; };
    const put = async (state) => { const r = await request(port, 'PUT', '/api/project', { base: (await now()).version, state }); assert.equal(r.status, 200); };
    await put(some('vtest0000first', 1));
    await written(mine, (st) => st.meta.id === 'vtest0000first');
    await put(some('vtest000second', 2));
    await put(JSON.parse(fs.readFileSync(mine, 'utf8')));
    await put(some('vtest0000first', 3));
    await written(mine, (st) => st.subject.bedrooms === 3);
    assert.deepEqual(fs.readdirSync(dir).filter((x) => x.endsWith('.json')).map((x) => JSON.parse(fs.readFileSync(path.join(dir, x), 'utf8')).meta.id), ['vtest000second']);
  } finally { child.kill(); }
});

test('MCP over HTTP: another valuation that the person opens in the app has its own file, and the first one stays', async () => {
  const dir = fs.mkdtempSync(path.join(tmp, 'pages-'));
  const port = 19800 + Math.floor(Math.random() * 190);
  const child = serve([SERVER, '--projects', dir, '--http', '--port', String(port), '--no-stdio'], { stdio: ['ignore', 'ignore', 'pipe'] });
  try {
    await new Promise((resolve, reject) => {
      const to = setTimeout(() => reject(new Error('server did not start')), 8000);
      child.stderr.on('data', (d) => { if (/live sync/.test(String(d))) { clearTimeout(to); resolve(); } });
    });
    const now = async () => (await request(port, 'GET', '/api/project')).body;
    const put = async (state) => request(port, 'PUT', '/api/project', { base: (await now()).version, state });
    const files = () => fs.readdirSync(dir).filter((x) => x.endsWith('.json')).map((x) => [x, JSON.parse(fs.readFileSync(path.join(dir, x), 'utf8'))]);
    const inTown = (town) => files().filter(([, st]) => st.subject.municipality === town);
    const some = (id, town) => { const st = JSON.parse(JSON.stringify(example)); st.meta.id = id; st.subject.municipality = town; return st; };
    const example = (await now()).state;
    const carpi = some('vtest0000carpi', 'Carpi'), parma = some('vtest0000parma', 'Parma');
    assert.equal((await put(carpi)).status, 200);
    assert.equal((await put(parma)).status, 200);
    for (let i = 0; i < 60 && !inTown('Parma').length; i++) await new Promise((r) => setTimeout(r, 50));
    assert.deepEqual([inTown('Carpi').length, inTown('Parma').length], [1, 1], String(files().map((x) => x[0])));
    // In the meantime another AI program works on the first one. The app that opens it has an older version: it is told so, and nothing is written over.
    const [name, there] = inTown('Carpi')[0];
    there.subject.bedrooms = 7;
    fs.writeFileSync(path.join(dir, name), JSON.stringify(there));
    assert.equal((await put(carpi)).status, 409);
    const back = (await now()).state;
    assert.deepEqual([back.meta.id, back.subject.bedrooms], ['vtest0000carpi', 7]);
    // The same version: no question.
    assert.equal((await put(inTown('Parma')[0][1])).status, 200);
    assert.equal((await now()).state.subject.municipality, 'Parma');
    assert.equal(files().length, 2);
    // From the example, which nobody has changed: the first one goes in its own file again, a new one does not take the name of the example.
    const example2 = async () => JSON.parse((await request(port, 'POST', '/mcp', { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'project_new', arguments: { template: 'example' } } })).body.result.content[0].text).file;
    await example2();
    assert.equal((await put(inTown('Carpi')[0][1])).status, 200);
    const shown = path.basename(await example2());
    assert.equal((await put(some('vtest0000lucca', 'Lucca'))).status, 200);
    for (let i = 0; i < 60 && !inTown('Lucca').length; i++) await new Promise((r) => setTimeout(r, 50));
    assert.deepEqual(['Carpi', 'Parma', 'Lucca'].map((town) => inTown(town).length), [1, 1, 1], String(files().map((x) => x[0])));
    assert.notEqual(inTown('Lucca')[0][0], shown);
  } finally { child.kill(); }
});

test('MCP stdio: the report exports in every report language, Chinese and Russian included', async () => {
  const s = startStdio();
  try {
    await s.rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {} });
    const list = await s.rpc('tools/list', {});
    const exp = list.result.tools.find((t) => t.name === 'report_export');
    for (const l of ['fr', 'de', 'zh', 'ru']) assert.ok(exp.inputSchema.properties.lang.enum.includes(l), l);
    for (const l of ['zh', 'ru']) {
      const out = toolJson(await s.rpc('tools/call', { name: 'report_export', arguments: { format: 'html', lang: l } }));
      const html = fs.readFileSync(out.html, 'utf8');
      assert.match(html, new RegExp(`<html lang="${l}">`));
      assert.ok(html.includes(l === 'zh' ? '房地产估价报告' : 'Отчёт об оценке недвижимости'), `${l} texts`);
    }
  } finally { s.child.kill(); }
});


test('MCP: files and folders named by the assistant stay inside the Projects and Reports folders', async () => {
  const P = fs.mkdtempSync(path.join(tmp, 'proj-'));
  const Rd = fs.mkdtempSync(path.join(tmp, 'rep-'));
  const outside = fs.mkdtempSync(path.join(tmp, 'outside-'));
  const s = startStdio(['--projects', P, '--reports', Rd]);
  try {
    await s.rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {} });
    const call = (name, args) => s.rpc('tools/call', { name, arguments: args });
    // Outside: an absolute path elsewhere, a climb out of the folder.
    for (const file of [path.join(outside, 'x.json'), '../escape', path.join(P, '..', 'up.json')]) {
      assert.equal((await call('project_save', { file })).result.isError, true, `save ${file}`);
    }
    assert.deepEqual(fs.readdirSync(outside), []);
    assert.equal(fs.existsSync(path.join(path.dirname(P), 'escape.json')), false);
    assert.equal(fs.existsSync(path.join(path.dirname(P), 'up.json')), false);
    fs.writeFileSync(path.join(outside, 'o.json'), '{}');
    assert.equal((await call('project_open', { file: path.join(outside, 'o.json') })).result.isError, true, 'open outside');
    assert.equal((await call('project_new', { template: 'blank', file: path.join(outside, 'n.json') })).result.isError, true, 'new outside');
    assert.equal((await call('report_export', { format: 'html', lang: 'en', folder: outside })).result.isError, true, 'export outside');
    assert.equal((await call('report_export', { format: 'html', lang: 'en', folder: '../x' })).result.isError, true, 'export climbing out');
    assert.deepEqual(fs.readdirSync(outside), ['o.json']);
    // Inside: a name in the Projects folder, a subfolder of Reports.
    assert.equal((await call('project_save', { file: 'copy' })).result.isError, false);
    assert.ok(fs.existsSync(path.join(P, 'copy.json')));
    const ok = toolJson(await call('report_export', { format: 'html', lang: 'en', folder: 'client-a' }));
    assert.equal(path.dirname(ok.html), path.join(Rd, 'client-a'));
  } finally { s.child.kill(); }
});


test('MCP: a program that writes the name of the folder before that of the file means that folder; a town that is missing is asked for', async () => {
  const root = fs.mkdtempSync(path.join(tmp, 'named-'));
  const s = startStdio(['--projects', path.join(root, 'Projects'), '--reports', path.join(root, 'Reports')], null);
  const call = async (name, args) => { const r = (await s.rpc('tools/call', { name, arguments: args || {} })).result; return Object.assign(JSON.parse(r.content[0].text), { bad: r.isError }); };
  try {
    const first = await call('project_new', { template: 'blank', country: 'Italy', address: 'Via dei Tigli 4, Carpi, Italy', file: 'Projects/flat' });
    assert.equal(first.file, path.join(root, 'Projects', 'flat.json'));
    assert.equal(first.country, 'IT');
    assert.match(first.note, /subject\.municipality.*subject\.address/);
    await call('update_fields', { updates: [{ path: 'subject.areaBuilt', value: 98 }, { path: 'subject.municipality', value: 'Carpi' }, { path: 'subject.address', value: 'Via dei Tigli 4' }] });
    for (const [price, areaBuilt] of [[228000, 92], [246000, 105], [255000, 101]]) await call('add_comparable', { comparable: { price, areaBuilt } });
    const report = await call('report_export', { format: 'html', folder: 'Reports' });
    assert.equal(path.dirname(report.html), path.join(root, 'Reports'));
    assert.equal(path.dirname((await call('report_export', { format: 'html', folder: 'reports/December' })).html), path.join(root, 'Reports', 'December'));
    const second = await call('project_new', { template: 'blank', country: 'IT', municipality: 'Modena' });
    assert.equal(second.note, undefined);
    assert.equal((await call('project_open', { file: 'projects\\flat.json' })).address, 'Via dei Tigli 4');
    const third = await call('project_new', { template: 'blank', country: 'IT', municipality: 'Carpi', address: 'Via Po 7, 41012 Carpi, Italia' });
    assert.deepEqual([third.ok, (await call('project_info')).address], [true, 'Via Po 7, Carpi']);
    await call('project_open', { file: 'flat' });
    // A subfolder that has that name is that subfolder.
    fs.mkdirSync(path.join(root, 'Reports', 'Reports'));
    assert.equal(path.dirname((await call('report_export', { format: 'html', folder: 'Reports' })).html), path.join(root, 'Reports', 'Reports'));
  } finally { s.child.kill(); }
});

test('MCP: the geocode tool sends nothing unless the server is started with --geocoder', async () => {
  const s = startStdio();
  try {
    await s.rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {} });
    const r = await s.rpc('tools/call', { name: 'geocode', arguments: { address: 'Calle de Ejemplo 10, Castelldefels' } });
    assert.equal(r.result.isError, true);
    assert.match(r.result.content[0].text, /address search is off/);
  } finally { s.child.kill(); }
});


test('MCP: by default the geodata tools send nothing and the client name stays out of what the assistant reads', async () => {
  const s = startStdio();
  try {
    await s.rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {} });
    const np = await s.rpc('tools/call', { name: 'nearby_places', arguments: {} });
    assert.equal(np.result.isError, true);
    assert.match(np.result.content[0].text, /geodata services are off/);
    const gv = await s.rpc('tools/call', { name: 'get_valuation', arguments: { include: ['meta'] } });
    assert.ok(!gv.result.content[0].text.includes('John Sample'));
  } finally { s.child.kill(); }
});

test('MCP: a new valuation starts in the country of the property, with its codes; the report has no word of another country', async () => {
  const s = startStdio();
  try {
    await s.rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'claude-ai', version: '1' } });
    const call = (name, args) => s.rpc('tools/call', { name, arguments: args });
    const tool = (await s.rpc('tools/list', {})).result.tools.find((t) => t.name === 'project_new').inputSchema.properties;
    assert.ok(tool.country.enum.includes('IT') && tool.property_type.enum.includes('RES.APARTMENT') && tool.purpose.enum.includes('sale') && tool.report_language.enum.includes('it'));
    const before = toolJson(await call('project_info', {}));
    // Without a country, or with a wrong code, nothing starts and the answer says what is right.
    for (const args of [{ template: 'blank' }, { template: 'blank', country: 'XX' }, { template: 'blank', country: 'IT', property_type: 'HOUSE' }]) {
      const r = await call('project_new', args);
      assert.equal(r.result.isError, true, JSON.stringify(args));
      assert.match(r.result.content[0].text, args.country === 'IT' ? /RES\.APARTMENT/ : /country.*IT/);
    }
    assert.equal(toolJson(await call('project_info', {})).file, before.file);
    const made = await call('project_new', { template: 'blank', country: 'it', property_type: 'RES.APARTMENT', purpose: 'sale', report_language: 'it', address: 'via delle Magnolie, 12', municipality: 'Modena' });
    assert.equal(made.result.isError, false, made.result.content[0].text);
    const v = toolJson(await call('get_valuation', {}));
    assert.deepEqual([v.meta.country, v.meta.reportLang, v.subject.municipality, v.subject.address], ['IT', 'it', 'Modena', 'via delle Magnolie, 12']);
    await call('update_fields', { updates: [{ path: 'subject.areaBuilt', value: 92 }, { path: 'subject.floor', value: 2 }] });
    for (const price of [219000, 235000, 208000]) await call('add_comparable', { comparable: { price, areaBuilt: price / 2400, municipality: 'Modena' } });
    const out = toolJson(await call('report_export', { format: 'html', lang: 'it' }));
    const words = fs.readFileSync(out.html, 'utf8').replace(/<(script|style)[\s\S]*?<\/\1>/g, ' ').replace(/data:[^"')]+/g, ' ').replace(/<[^>]+>/g, ' ');
    assert.ok(out.value > 100000);
    assert.doesNotMatch(words, /ECO\/805|Banco de España|Catastro|Residencial|\bPiso\b|\(demo\)|Castelldefels/);
    // What the assistant did is said in the report: nobody has reviewed it yet.
    assert.match(words, /strumenti di intelligenza artificiale \(Claude\).*non l[’e] ?ha ancora rivist/);
  } finally { s.child.kill(); }
});

test('MCP HTTP: every change of the assistant is in the AI log, one proposal at a time; a person in the app decides it', async () => {
  const port = 19400 + Math.floor(Math.random() * 500);
  const child = serve([SERVER, '--project', path.join(tmp, 'log.json'), '--projects', path.join(tmp, 'Projects'), '--http', '--port', String(port), '--no-stdio'], { stdio: ['ignore', 'ignore', 'pipe'] });
  try {
    await new Promise((resolve, reject) => {
      const to = setTimeout(() => reject(new Error('server did not start')), 8000);
      child.stderr.on('data', (d) => { if (/live sync/.test(String(d))) { clearTimeout(to); resolve(); } });
    });
    let id = 0;
    const rpc = async (method, params) => (await request(port, 'POST', '/mcp', { jsonrpc: '2.0', id: ++id, method, params })).body;
    const set = (path_, value) => rpc('tools/call', { name: 'update_fields', arguments: { updates: [{ path: path_, value }] } });
    const project = async () => (await request(port, 'GET', '/api/project')).body;
    const log = async () => (await project()).state.aiLog.map((e) => [e.provider, e.status, e.changes.map((c) => c.path).sort().join(' ')]);
    await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'openai-mcp', version: '1' } });
    await set('subject.yearBuilt', 1978);
    await set('subject.zone', 'San Faustino');
    assert.deepEqual(await log(), [['ChatGPT', 'open', 'subject.yearBuilt subject.zone']]);
    // The app sends back the valuation as it is: still the same proposal.
    let p = await project();
    await request(port, 'PUT', '/api/project', { base: p.version, state: p.state });
    await set('subject.bedrooms', 2);
    assert.deepEqual(await log(), [['ChatGPT', 'open', 'subject.bedrooms subject.yearBuilt subject.zone']]);
    // A person writes in the app: the next change of the assistant is another proposal, without the words of the person.
    p = await project();
    p.state.subject.notes = 'Infissi nuovi';
    await request(port, 'PUT', '/api/project', { base: p.version, state: p.state });
    await set('subject.bathrooms', 1);
    assert.deepEqual((await log()).map((e) => e[2]), ['subject.bedrooms subject.yearBuilt subject.zone', 'subject.bathrooms']);
    // A profile applied by the assistant is in the log too, a call that only reads is not.
    await rpc('tools/call', { name: 'get_valuation', arguments: {} });
    await rpc('tools/call', { name: 'profile_apply', arguments: { id: 'example-nordic-homes' } });
    const last = (await log()).pop();
    assert.match(last[2], /brand\.name.*subject\.bathrooms/);
  } finally { child.kill(); }
});

test('MCP HTTP: two assistants on one server have each their own proposal', async () => {
  const port = 19900 + Math.floor(Math.random() * 90);
  const child = serve([SERVER, '--project', path.join(tmp, 'two.json'), '--projects', path.join(tmp, 'Projects'), '--http', '--port', String(port), '--no-stdio'], { stdio: ['ignore', 'ignore', 'pipe'] });
  try {
    await new Promise((resolve, reject) => {
      const to = setTimeout(() => reject(new Error('server did not start')), 8000);
      child.stderr.on('data', (d) => { if (/live sync/.test(String(d))) { clearTimeout(to); resolve(); } });
    });
    let id = 0;
    const join = async (name) => {
      const r = await request(port, 'POST', '/mcp', { jsonrpc: '2.0', id: ++id, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name, version: '1' } } });
      const session = r.headers['mcp-session-id'];
      assert.match(session, /^[\x21-\x7e]{16,}$/, 'a session of its own');
      return (path_, value) => request(port, 'POST', '/mcp', { jsonrpc: '2.0', id: ++id, method: 'tools/call', params: { name: 'update_fields', arguments: { updates: [{ path: path_, value }] } } }, { 'Mcp-Session-Id': session });
    };
    const claude = await join('claude-code');
    const codex = await join('codex-mcp-client');
    await claude('subject.yearBuilt', 1978);
    await codex('subject.bathrooms', 3);
    await claude('subject.zone', 'San Faustino');
    const project = (await request(port, 'GET', '/api/project')).body;
    assert.deepEqual(project.state.aiLog.map((e) => [e.provider, e.changes.map((c) => c.path).join(' ')]), [['Claude Code', 'subject.yearBuilt'], ['Codex', 'subject.bathrooms'], ['Claude Code', 'subject.zone']]);
    assert.equal(project.logged, true, 'the app knows that the changes are in the log already');
  } finally { child.kill(); }
});

test('MCP: a new valuation without a language takes that of the country; the example has nothing to review', async () => {
  const s = startStdio();
  try {
    await s.rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'claude-ai', version: '1' } });
    const call = (name, args) => s.rpc('tools/call', { name, arguments: args });
    const lang = async (args) => toolJson(await call('project_new', Object.assign({ template: 'blank' }, args))).report_language;
    assert.equal(await lang({ country: 'FR' }), 'fr');
    assert.equal(await lang({ country: 'IE' }), 'en');
    assert.equal(await lang({ country: 'FR', report_language: 'it' }), 'it');
    assert.equal(await lang({ country: 'FR' }), 'it', 'the same country: the language that is in use');
    assert.equal(await lang({ country: 'CZ' }), 'cs');
    await new Promise((r) => setTimeout(r, 500));
    const list = toolJson(await call('project_list', {}));
    const mine = JSON.parse(fs.readFileSync(list.current, 'utf8'));
    assert.deepEqual([mine.meta.country, mine.settings.rounding, mine.aiLog.length, mine.aiLog[0].provider], ['CZ', 10000, 1, 'Claude']);
    assert.ok(mine.aiLog[0].changes.some((c) => c.path === 'meta.country' && c.after === 'CZ'));
    await call('project_new', { template: 'example' });
    await call('project_save', { file: 'the-example' });
    const example = JSON.parse(fs.readFileSync(path.join(list.folder, 'the-example.json'), 'utf8'));
    assert.deepEqual([example.subject.municipality, (example.aiLog || []).length], ['Castelldefels', 0]);
  } finally { s.child.kill(); }
});

test('MCP: the name of the client stays out of the tools and of the resource, unless the user says otherwise', async () => {
  for (const [extra, seen] of [[[], false], [['--no-redact'], true]]) {
    const s = startStdio(extra);
    try {
      await s.rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '1' } });
      await s.rpc('tools/call', { name: 'update_fields', arguments: { updates: [{ path: 'meta.client.name', value: 'Zeno Prova' }, { path: 'meta.office.phone', value: '0599 123456' }] } });
      const tool = JSON.stringify(await s.rpc('tools/call', { name: 'get_valuation', arguments: {} }));
      const resource = JSON.stringify(await s.rpc('resources/read', { uri: 'valesta://project/current' }));
      for (const [what, text] of [['tool', tool], ['resource', resource]]) {
        assert.equal(text.includes('Zeno Prova'), seen, `${what} ${extra}`);
        assert.equal(text.includes('0599 123456'), seen, `${what} ${extra}`);
      }
    } finally { s.child.kill(); }
  }
});
