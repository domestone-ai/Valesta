#!/usr/bin/env node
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
/* Valesta MCP server — no dependencies (Node.js ≥ 20).
 *
 *   node valesta-mcp.js                    stdio: the AI program of this computer starts the server and speaks with it
 *   node valesta-mcp.js --http             also http://127.0.0.1:8790: the Valesta web app in live sync
 *                                          (the changes made in the chat show in the app) + MCP Streamable HTTP at /mcp
 *   options: README.md, in this folder
 *
 * The working project is a JSON file (default: ../Projects/valesta-project.json), saved at every change.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const http = require('http');
const readline = require('readline');
const { randomUUID } = require('crypto');
const { spawn } = require('child_process');
const { findBrowser, printToPdf } = require('./headless.js');

const HERE = __dirname;
const LIB = fs.existsSync(path.join(HERE, 'lib', 'engine.js')) ? path.join(HERE, 'lib') : path.join(HERE, '..', 'src', 'js');
const CSS = fs.existsSync(path.join(HERE, 'lib', 'report.css')) ? path.join(HERE, 'lib') : path.join(HERE, '..', 'src', 'css');
const ROOT = fs.existsSync(path.join(HERE, 'lib', 'engine.js')) ? path.resolve(HERE, '..') : path.resolve(HERE, '..', '..');
global.I18N = require(path.join(LIB, 'i18n.js'));
global.MCA = require(path.join(LIB, 'engine.js'));
global.Charts = require(path.join(LIB, 'charts.js'));
global.ASSETS = require(path.join(LIB, 'assets.js'));
global.REPORT_I18N = require(path.join(LIB, 'report_i18n.js'));
global.PROFILE_ASSETS = require(path.join(LIB, 'profiles_assets.js'));
global.Profiles = require(path.join(LIB, 'profiles.js'));
global.AppCore = require(path.join(LIB, 'appcore.js'));
global.Maps = require(path.join(LIB, 'maps.js'));
global.Review = require(path.join(LIB, 'review.js'));
global.Taxonomy = require(path.join(LIB, 'taxonomy.js'));
global.AIReview = require(path.join(LIB, 'aireview.js'));
const Sync = require(path.join(LIB, 'sync.js'));
const Report = require(path.join(LIB, 'report.js'));
const AITools = require(path.join(LIB, 'aitools.js'));
const DEFAULT_STATE = require(path.join(LIB, 'data.js'));
// The Valesta logo for the neutral profile (brand files, not AGPL code): brand/ next to the server or in the repository.
for (const dir of [path.join(HERE, 'brand'), path.join(ROOT, 'brand')]) {
  const light = path.join(dir, 'valesta-logo.svg'), dark = path.join(dir, 'valesta-logo-reverse.svg');
  if (fs.existsSync(light) && fs.existsSync(dark)) {
    const uri = (p) => 'data:image/svg+xml;base64,' + fs.readFileSync(p).toString('base64');
    global.VALESTA_LOGO = { light: uri(light), dark: uri(dark) };
    break;
  }
}

const VERSION = '1.2.0';
const argv = process.argv.slice(2);
const flag = (k) => argv.includes(k);
const opt = (k, d) => { const i = argv.indexOf(k); return i >= 0 && argv[i + 1] ? argv[i + 1] : d; };
const UI_LANG = ['en', 'es', 'it'].includes(opt('--lang', process.env.VALESTA_LANG)) ? opt('--lang', process.env.VALESTA_LANG) : 'en';
// Address search for the geocode tool: off unless the server is started with --geocoder nominatim (OpenStreetMap
// Nominatim, within its usage policy) or --geocoder https://… (a Nominatim-compatible service of the user's own).
const GEOCODER = ((g) => (g === 'nominatim' ? { provider: 'nominatim' } : /^https:\/\/[^\s]+$/i.test(g) ? { provider: 'custom', url: g } : { provider: 'off' }))(String(opt('--geocoder', '') || '').trim());
// Outside map tiles in exported reports only with --maps (then embedded in the file); public geodata services for the
// assistant only with --geodata; the client name and the agency contacts stay out of what the assistant reads unless
// --no-redact.
const MAPS_ON = flag('--maps'), GEODATA_ON = flag('--geodata'), REDACT = !flag('--no-redact');
global.Maps.setAllowed(MAPS_ON);
const PROJECTS = path.resolve(opt('--projects', ['Projects', 'Progetti'].map((d) => path.join(ROOT, d)).find((d) => fs.existsSync(d)) || path.join(ROOT, 'Projects'))); // Progetti: earlier installations
const REPORTS = path.resolve(opt('--reports', path.join(ROOT, 'Reports')));
const WEB = path.resolve(opt('--web', path.join(ROOT, 'Web')));
const log = (...a) => process.stderr.write('[valesta] ' + a.join(' ') + '\n');
const clone = (o) => JSON.parse(JSON.stringify(o));

// ---------- project ----------
// Each AI program starts a server of its own, and two of them can work on one file. So a server writes only what it has changed
// (dirty), and before it answers it reads what another one has written (stamp: the file as this server last read or wrote it).
const project = { file: '', state: null, version: 0, saveTimer: null, dirty: false, stamp: '' };
function exampleState() { return AppCore.validateState(AppCore.exampleFor(UI_LANG), DEFAULT_STATE).state; }
function stampOf(file) { try { const s = fs.statSync(file); return `${s.mtimeMs}-${s.size}`; } catch (e) { return ''; } }
function readState(file) {
  const v = AppCore.validateState(JSON.parse(fs.readFileSync(file, 'utf8')), DEFAULT_STATE);
  if (!v.ok) throw new Error(v.errors.join(' '));
  return v.state;
}
function loadProject(file) {
  const stamp = stampOf(file);
  const state = readState(file);
  // The number of a version is never one of an earlier run: a page that stayed open sees that the server is another one.
  Object.assign(project, { file, state, stamp, dirty: false, version: Math.max(project.version + 1, Math.floor(Date.now() / 1000)) });
  AppCore.ensureId(project.state);
}
// Another program (an antivirus, a cloud folder, a reader of PDF files) can hold a file: then Windows lets nobody write it.
const held = (e) => ['EPERM', 'EACCES', 'EBUSY'].includes(e.code);
const pause = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
// The whole content goes in a file beside, which then takes the place of the old one: no other program sees half a valuation.
function writeWhole(f, content) {
  const tmp = `${f}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, content, 'utf8');
  try {
    for (let i = 0; i < 20; i++) {
      try { fs.renameSync(tmp, f); return; } catch (e) { if (!held(e)) throw e; }
      pause(25);
    }
    fs.copyFileSync(tmp, f); // it is only being read
  } finally { fs.rmSync(tmp, { force: true }); }
}
function saveProject(always) {
  clearTimeout(project.saveTimer);
  if (!project.dirty && !always) return;
  const f = project.file;
  fs.mkdirSync(path.dirname(f), { recursive: true });
  writeWhole(f, JSON.stringify(project.state, null, 1));
  Object.assign(project, { dirty: false, stamp: stampOf(f) });
}
function saveSoon(ms) {
  clearTimeout(project.saveTimer);
  project.saveTimer = setTimeout(() => { try { saveProject(); } catch (e) { log('not saved yet:', e.message); saveSoon(Math.min(2 * ms, 5000)); } }, ms);
}
function touch() {
  project.version++;
  project.dirty = true;
  saveSoon(300);
}
// The server ends: what cannot go in its file goes in a new one.
function saveLast() {
  try { saveProject(); } catch (e) {
    log('cannot write', project.file, e.message);
    project.file = freeFile(path.basename(project.file, '.json'));
    try { saveProject(); log('the work is in', project.file); } catch (e2) { log('save failed:', e2.message); }
  }
}
function readAgain() {
  if (project.dirty || working) return;
  const stamp = stampOf(project.file);
  if (!stamp || stamp === project.stamp) return;
  try { loadProject(project.file); job = null; } catch (e) { project.stamp = stamp; log('cannot read project:', e.message); }
}
// The files of the Projects folder, the one used last first.
function projectFiles() {
  let files = [];
  try { files = fs.readdirSync(PROJECTS).filter((f) => /\.json$/i.test(f)).map((f) => path.join(PROJECTS, f)); } catch (e) { /* no folder yet */ }
  const time = new Map(files.map((f) => { try { return [f, fs.statSync(f).mtimeMs]; } catch (e) { return [f, 0]; } }));
  return files.sort((a, b) => time.get(b) - time.get(a));
}
// A name that no file has yet.
function freeFile(name) {
  let f = path.join(PROJECTS, `${name}.json`);
  for (let n = 2; fs.existsSync(f); n++) f = path.join(PROJECTS, `${name}-${n}.json`);
  return f;
}
const newFile = (id) => freeFile(`valesta-${AppCore.today()}-${id.slice(-5)}`);
// The file that holds a valuation, whatever its name; also the one of the start, which can be in another folder.
const fileOf = (id) => projectFiles().concat(LAUNCH_FILE).find((f) => { try { const s = fs.readFileSync(f, 'utf8'); return s.includes(id) && JSON.parse(s).meta.id === id; } catch (e) { return false; } });
// Without a file named at the start: the valuation that was used last.
const LAUNCH_FILE = path.resolve(opt('--project', '') || projectFiles().find((f) => { try { return !!readState(f); } catch (e) { return false; } }) || path.join(PROJECTS, 'valesta-project.json'));
Object.assign(project, { file: LAUNCH_FILE, state: exampleState() });
try { if (fs.existsSync(LAUNCH_FILE)) loadProject(LAUNCH_FILE); } catch (e) {
  project.file = freeFile(path.basename(LAUNCH_FILE, '.json')); // the file that cannot be read stays as it is
  log(`cannot read ${LAUNCH_FILE}: ${e.message} The work goes in ${project.file}`);
}
// Files and folders named through the tools stay inside the Projects and Reports folders (subfolders allowed), besides
// the project file the server was started with: a manipulated assistant cannot read or overwrite files elsewhere.
const inside = (dir, p) => { const rel = path.relative(dir, p); return rel === '' || (rel !== '..' && !rel.startsWith('..' + path.sep) && !path.isAbsolute(rel)); };
// Programs write "Reports/December" for the subfolder December of the folder Reports: its own name is no subfolder, unless there is one.
const below = (dir, p) => {
  const [first, ...rest] = p.split(/[\\/]+/);
  return first.toLowerCase() === path.basename(dir).toLowerCase() && !fs.existsSync(path.join(dir, first)) ? rest.join('/') : p;
};
const resolveFile = (f) => {
  const p = String(f || '').trim();
  if (!p) return null;
  let abs = path.resolve(PROJECTS, below(PROJECTS, p));
  if (!/\.json$/i.test(abs)) abs += '.json';
  if (!inside(PROJECTS, abs) && path.relative(LAUNCH_FILE, abs) !== '') throw new Error(`project files stay in the Projects folder (${PROJECTS})`);
  return abs;
};
// A file to write: a new one, or one of the same valuation. id: the valuation that goes there (none: a new one).
const fileFor = (f, id) => {
  const abs = resolveFile(f);
  if (!abs || !fs.existsSync(abs)) return abs;
  let there = null;
  try { there = JSON.parse(fs.readFileSync(abs, 'utf8')).meta.id; } catch (e) { /* no valuation: not to write over either */ }
  if (id && there === id) return abs;
  throw new Error(`${path.basename(abs)} is there already, with another valuation: give another name, or open it with project_open`);
};
const reportDir = (folder) => {
  if (!folder) return REPORTS;
  const dir = path.resolve(REPORTS, below(REPORTS, String(folder).trim()));
  if (!inside(REPORTS, dir)) throw new Error(`reports stay in the Reports folder (${REPORTS}); "folder" is a subfolder name`);
  return dir;
};

// ---------- the AI log ----------
// What an assistant changes is a proposal in the AI log of the valuation, like the work of the assistant inside the app: the
// person accepts it there or takes it back, and the report says how much of it was reviewed. All that one connection does is
// one proposal, until somebody decides it, another connection works, or the valuation changes in the app.
const STDIO = { client: null };        // client: who is connected (clientInfo of "initialize")
const HTTP = { client: null };         // the last client over HTTP, for those that do not send their session back
const SESSIONS = new Map();
let job = null;
function newSession(client) {
  const id = randomUUID();
  SESSIONS.set(id, { client });
  if (SESSIONS.size > 200) SESSIONS.delete(SESSIONS.keys().next().value);
  return id;
}
function propose(conn, before) {
  job = AIReview.record(project.state, before, job && job.conn === conn ? job : null, { provider: AIReview.clientName(conn.client) });
  if (job) job.conn = conn;
}
const normal = (st) => AppCore.validateState(st, DEFAULT_STATE).state;
const sameContent = (a, b) => !AIReview.diff(AIReview.snapshot(a), AIReview.snapshot(b)).length;

// The choices of a new valuation, in the codes of the app. A wrong or missing one stops it before anything changes.
function newChoices(args, current) {
  const said = (k) => String(args[k] == null ? '' : args[k]).trim();
  const code = (k, field) => { const c = AITools.codeOf(field, said(k)); if (c.error) throw new Error(`${k}: ${c.error}`); return c.v; };
  if (!said('country')) throw new Error(`country is missing. It decides the rules, the documents and the words of the report: take it from the address of the property or ask the user. Use one of: ${Taxonomy.COUNTRIES.map((c) => c.code).join(', ')}`);
  const country = code('country', 'meta.country');
  const type = said('property_type') ? code('property_type', 'subject.propertyType.code') : 'RES.APARTMENT';
  const inUse = !AppCore.isExample(current) && current.meta.country === country && current.meta.reportLang;
  return { country, purposeCode: said('purpose') ? code('purpose', 'meta.purposeCode') : 'sale',
    reportLang: said('report_language') ? code('report_language', 'meta.reportLang') : inUse || Taxonomy.country(country).languages.find((l) => I18N.LANGS.includes(l)) || 'en',
    propertyType: { code: type }, typeLabel: Taxonomy.typeByCode(type).label, address: said('address'), municipality: said('municipality') };
}

// ---------- report export ----------
async function nodeDataUrl(url) {
  if (typeof fetch !== 'function') return null;
  const r = await fetch(url, { headers: { 'User-Agent': `Valesta/${VERSION} (property valuation tool)` } });
  if (!r.ok) return null;
  const type = String(r.headers.get('content-type') || '').split(';')[0].trim();
  if (!/^image\//.test(type)) return null;
  return `data:${type};base64,${Buffer.from(await r.arrayBuffer()).toString('base64')}`;
}
// A report that another program holds stays as it is: the new one takes the next name.
function reportFile(file) {
  for (let n = 1; ; n++) {
    const f = n === 1 ? file : file.replace(/(\.\w+)$/, `_${n}$1`);
    try { if (fs.existsSync(f)) fs.closeSync(fs.openSync(f, 'r+')); return f; } catch (e) { if (n > 50 || !held(e)) throw e; }
  }
}
async function exportReport(args) {
  const dir = reportDir(args.folder);
  const lang = I18N.LANGS.includes(args.lang) ? args.lang : project.state.meta.reportLang || 'es';
  const state = clone(project.state);
  state.meta.reportLang = lang;
  const res = MCA.compute(state);
  const fontCss = ['fonts.css', 'fonts-cjk.css'].map((f) => path.join(CSS, f)).filter((f) => fs.existsSync(f)).map((f) => fs.readFileSync(f, 'utf8')).join('\n');
  const pages = Report.render(state, res);
  const fonts = Report.filterFontCss(fontCss, Report.usedFonts(state), pages);
  const css = fonts + '\n' + fs.readFileSync(path.join(CSS, 'report.css'), 'utf8') + '\n' + Report.brandCss(state);
  let html = Report.documentHtml(pages, css, Report.documentTitle(state), lang, { autoFit: true });
  if (MAPS_ON) html = await Report.inlineImages(html, nodeDataUrl);   // the file contacts no outside service
  const slug = AppCore.slug(`${state.subject.address || 'property'} ${state.subject.municipality || ''}`).replace(/-/g, '_');
  fs.mkdirSync(dir, { recursive: true });
  const name = path.join(dir, `${Report.fileTitle(lang)}_${slug}_${lang.toUpperCase()}`);
  const file = reportFile(`${name}.html`);
  fs.writeFileSync(file, html, 'utf8');
  const out = { html: file, value: res.total, pages: (html.match(/<section class="page/g) || []).length, notice: Report.supportNote(lang) };
  if (args.format === 'pdf' || args.format === 'both') {
    const chrome = findBrowser();
    if (!chrome) { out.pdf_error = 'Chrome or Edge not found (set CHROME_PATH)'; return out; }
    out.pdf = await printToPdf(chrome, file, reportFile(`${name}.pdf`));
  }
  return out;
}

// ---------- tools ----------
const S = (props, req) => ({ type: 'object', properties: props || {}, required: req || [] });
const SERVER_TOOLS = [
  { name: 'project_info', description: 'Current project: file, version, property, value, number of comparables and the URL of the live web app (when started with --http).', inputSchema: S() },
  { name: 'project_new', description: 'Start a new valuation. "blank" is for a real property: it needs its country, which decides the rules, the documents and the words of the report, and keeps agency, brand, style and method settings; "example" loads the anonymised demo case. The current valuation is saved first.', inputSchema: S({
    template: { type: 'string', enum: ['blank', 'example'] },
    country: { type: 'string', enum: Taxonomy.COUNTRIES.map((c) => c.code), description: 'Country of the property (required for "blank"): from its address, or ask the user' },
    property_type: { type: 'string', enum: Taxonomy.TYPES.map((x) => x.code), description: 'Default RES.APARTMENT' },
    purpose: { type: 'string', enum: Taxonomy.PURPOSES.map((p) => p.code), description: 'Default sale' },
    report_language: { type: 'string', enum: I18N.LANGS, description: 'Default: the language of the country' },
    address: { type: 'string', description: 'Street and number' }, municipality: { type: 'string', description: 'Town' },
    file: { type: 'string', description: 'Optional file name in the Projects folder' } }, ['template']) },
  { name: 'project_open', description: 'Open a Valesta project file (.json) from the Projects folder: a name, or a path inside that folder.', inputSchema: S({ file: { type: 'string' } }, ['file']) },
  { name: 'project_save', description: 'Save the project now; pass "file" to save a copy under another name in the Projects folder (then continue on it).', inputSchema: S({ file: { type: 'string' } }) },
  { name: 'project_list', description: 'List the project files in the Projects folder with address and value.', inputSchema: S() },
  { name: 'report_export', description: 'Write the A4 report as standalone HTML and/or PDF (Chrome or Edge) into the Reports folder, in any of the seventeen report languages.', inputSchema: S({ format: { type: 'string', enum: ['html', 'pdf', 'both'] }, lang: { type: 'string', enum: I18N.LANGS }, folder: { type: 'string' }, without_value: { type: 'boolean', description: 'true = a draft without a value, only when the user asks for it' } }) },
  { name: 'profile_list', description: 'List the agency profile library (neutral Valesta default plus three fictitious example agencies): brand, colours, fonts and office.', inputSchema: S() },
  { name: 'profile_apply', description: 'Apply an agency profile from the library to the valuation: brand, logo, colours, fonts, cover and office details (the case data are kept).', inputSchema: S({ id: { type: 'string' } }, ['id']) },
  { name: 'open_web_app', description: 'Open the Valesta web app (live view of this project) in the default browser. Needs the server started with --http.', inputSchema: S() },
];
const AI_TOOLS = AITools.TOOLS.filter((t) => !t.optional).map((t) => ({ name: t.name, description: t.description, inputSchema: t.parameters }));
// What a program can tell its person about a tool before it uses it. Without these labels it must suppose the worst, and asks before
// every call. What an assistant changes is a proposal that keeps the values of before: it destroys nothing, the person can refuse it.
const TITLES = {
  project_info: 'Current valuation', project_new: 'New valuation', project_open: 'Open a valuation', project_save: 'Save the valuation', project_list: 'List of the valuations',
  report_export: 'Write the report', profile_list: 'List of the agency profiles', profile_apply: 'Apply an agency profile', open_web_app: 'Open the web app',
  get_valuation: 'Read the valuation', update_fields: 'Write data of the valuation', add_comparable: 'Add a comparable', update_comparable: 'Correct a comparable',
  remove_comparable: 'Remove a comparable', set_rooms: 'Write the rooms', set_report_text: 'Write a text of the report', compute_valuation: 'Calculate the value',
  review_valuation: 'Check the valuation', geocode: 'Find an address', nearby_places: 'Find places nearby', cadastre_lookup: 'Read the Spanish cadastre',
};
const ONLINE = ['geocode', 'nearby_places', 'cadastre_lookup'].concat(MAPS_ON ? 'report_export' : []);
const READ_ONLY = ['project_info', 'project_list', 'profile_list', 'get_valuation', 'compute_valuation', 'review_valuation', 'geocode', 'nearby_places', 'cadastre_lookup'];
const DESTRUCTIVE = ['remove_comparable', 'report_export']; // a report takes the place of the one that has its name
const TOOL_LIST = SERVER_TOOLS.concat(AI_TOOLS).map((t) => Object.assign({ title: TITLES[t.name] }, t, {
  annotations: { title: TITLES[t.name], readOnlyHint: READ_ONLY.includes(t.name), destructiveHint: DESTRUCTIVE.includes(t.name), openWorldHint: ONLINE.includes(t.name) },
}));
let httpUrl = null;

// One change at a time: a tool that waits for a service does not write on a valuation that another request has replaced.
let turn = Promise.resolve();
let working = 0;
function inTurn(job) {
  const done = turn.then(async () => { readAgain(); working++; try { return await job(); } finally { working--; } });
  turn = done.catch(() => {});
  return done;
}

const text = (obj, isError) => ({ content: [{ type: 'text', text: typeof obj === 'string' ? obj : JSON.stringify(obj, null, 1) }], isError: !!isError });
async function callTool(name, args, conn) {
  conn = conn || STDIO;
  args = args && typeof args === 'object' ? args : {};
  const st = project.state;
  switch (name) {
    case 'project_info': {
      const res = MCA.compute(st);
      return text({ file: project.file, version: project.version, address: [st.subject.address, st.subject.floorDoor, st.subject.municipality].filter(Boolean).join(', '),
        report_language: st.meta.reportLang, value: res.total, comparables: st.comparables.length, used: res.stats.n, web_app_url: httpUrl, reports_folder: REPORTS });
    }
    case 'project_new': {
      const file = args.file ? fileFor(args.file) : null;   // checked before anything changes
      const choices = args.template === 'example' ? null : newChoices(args, st);
      saveProject();
      job = null;
      if (!choices) {
        Object.assign(project, { state: exampleState(), file: file || freeFile('valesta-example'), stamp: '', version: project.version + 1 }); // no file until somebody changes it
        return text({ ok: true, file: project.file, template: 'example' });
      }
      const next = AppCore.newValuation(DEFAULT_STATE, st, choices);
      AITools.settleAddress(next);
      delete next.meta.id;
      project.state = normal(next);
      AppCore.ensureId(project.state);
      project.file = file || newFile(project.state.meta.id);
      // The choices are the assistant's: they are to review too. The market data are not one of them.
      propose(conn, AIReview.snapshot(Object.assign(normal(AppCore.blankState(DEFAULT_STATE, st)), { market: project.state.market })));
      touch();
      const loan = project.state.market.loan;
      const note = [!choices.municipality && 'The town is missing: write it in subject.municipality, with only the street and the number in subject.address.',
        loan && `The market data of the previous valuation in ${loan.town} were kept: check that they are still right.`].filter(Boolean).join(' ');
      return text(Object.assign({ ok: true, file: project.file, template: 'blank', country: choices.country, property_type: choices.propertyType.code, purpose: choices.purposeCode, report_language: choices.reportLang }, note ? { note } : {}));
    }
    case 'project_open': {
      const f = resolveFile(args.file);
      if (!f || !fs.existsSync(f)) return text({ error: 'file not found: ' + args.file }, true);
      saveProject();
      loadProject(f);
      job = null;
      return text({ ok: true, file: f, address: project.state.subject.address });
    }
    case 'project_save': {
      if (args.file) { project.file = fileFor(args.file, st.meta.id); project.version++; }
      saveProject(true);
      return text({ ok: true, file: project.file });
    }
    case 'project_list': {
      fs.mkdirSync(PROJECTS, { recursive: true });
      const items = fs.readdirSync(PROJECTS).filter((f) => f.endsWith('.json')).map((f) => {
        try { const s = JSON.parse(fs.readFileSync(path.join(PROJECTS, f), 'utf8')); return { file: f, address: s.subject && s.subject.address, municipality: s.subject && s.subject.municipality, value: MCA.compute(s).total }; }
        catch (e) { return { file: f, error: 'unreadable' }; }
      });
      return text({ folder: PROJECTS, current: project.file, projects: items });
    }
    case 'report_export':
      // A report without a value is a mistake in the data, not a result: a model must not hand it over.
      if (!MCA.compute(st).total && args.without_value !== true) return text({ error: 'There is no value yet: the report would have none. Correct what compute_valuation says, then export. For a draft without a value: without_value true, only if the user asks for it.' }, true);
      return text(await exportReport(args));
    case 'profile_list':
      return text({ default: Profiles.DEFAULT_ID, profiles: Profiles.LIST.map((p) => ({ id: p.id, label: p.label, brand: p.profile.brand.name, primary: p.profile.brand.primary, accent: p.profile.brand.accent,
        fonts: [p.profile.design.fontHead, p.profile.design.fontBody], cover: p.profile.design.coverStyle, office: p.profile.office })) });
    case 'profile_apply': {
      const p = Profiles.get(args.id);
      if (!p) return text({ error: 'unknown profile ' + args.id + ' (see profile_list)' }, true);
      const before = AIReview.snapshot(st);
      const r = AppCore.applyProfile(st, p.profile);
      if (!r.ok) return text({ error: r.errors.join(' ') }, true);
      project.state = r.state;
      project.state.brand.profileId = p.id;
      propose(conn, before);
      touch();
      return text({ ok: true, applied: p.label });
    }
    case 'open_web_app': {
      if (!httpUrl) return text({ error: 'start the server with --http to use the web app' }, true);
      const cmd = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', httpUrl]] : process.platform === 'darwin' ? ['open', [httpUrl]] : ['xdg-open', [httpUrl]];
      spawn(cmd[0], cmd[1], { detached: true, stdio: 'ignore' }).unref();
      return text({ ok: true, url: httpUrl });
    }
    default: {
      if (!AI_TOOLS.some((t) => t.name === name)) return text({ error: 'unknown tool ' + name }, true);
      const before = AIReview.snapshot(st);
      const r = await AITools.execute(name, args, { state: st, lang: st.meta.reportLang, uiLang: UI_LANG, fetch: typeof fetch === 'function' ? fetch : null, node: true, geocoder: GEOCODER, geodata: GEODATA_ON, redact: REDACT });
      if (r.changed) { propose(conn, before); touch(); }
      if (name === 'compute_valuation' && r.ok) r.result.notice = Report.supportNote(st.meta.reportLang);
      return text(r.result, !r.ok);
    }
  }
}

// ---------- JSON-RPC / MCP ----------
// Some programs give their AI only the first 512 characters: what it needs is there, the rest explains it.
const INSTRUCTIONS = ['Valesta is a support tool for property valuers.',
  'New property: start with project_new. Valuation that is open: call get_valuation first.',
  'Write with update_fields only what the person or a document states. Add the comparables of your web search with add_comparable, always with URL and date. Then run compute_valuation and review_valuation, and export with report_export.',
  'With each value and each report tell the person also the notice that comes with it (field notice).',
  'project_new takes the country of the property, which decides the rules, the documents and the words of the report, and its type, the purpose, the report language, the address and the town; in the valuation that is open the same choices are meta.country, subject.propertyType.code, meta.purposeCode and meta.reportLang.',
  'Edits are saved to the project file and shown live in the Valesta web app when it is open. They are a proposal: the valuer accepts it or takes it back in the app, and the report says how much of it was reviewed.',
  'Valesta does not replace the property valuer.'].join(' ');
const err = (id, code, message) => ({ jsonrpc: '2.0', id: id === undefined ? null : id, error: { code, message } });
async function handle(msg, conn) {
  conn = conn || STDIO;
  if (!msg || typeof msg !== 'object' || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') {
    return msg && msg.id !== undefined && msg.result === undefined && msg.error === undefined ? err(msg.id, -32600, 'Invalid Request') : null;
  }
  const { id, method } = msg;
  const params = msg.params || {};
  const note = id === undefined;
  readAgain();
  try {
    let result;
    switch (method) {
      case 'initialize': {
        conn.client = params.clientInfo || null;
        const pv = /^\d{4}-\d{2}-\d{2}$/.test(params.protocolVersion || '') ? params.protocolVersion : '2025-06-18';
        result = { protocolVersion: pv, capabilities: { tools: { listChanged: false }, prompts: { listChanged: false }, resources: { listChanged: false } },
          serverInfo: { name: 'valesta', title: 'Valesta property valuation', version: VERSION }, instructions: INSTRUCTIONS };
        break;
      }
      case 'ping': result = {}; break;
      case 'tools/list': result = { tools: TOOL_LIST }; break;
      case 'tools/call':
        try { result = await inTurn(() => callTool(params.name, params.arguments, conn)); } catch (e) { result = text({ error: e.message }, true); }
        break;
      case 'prompts/list':
        result = { prompts: [{ name: 'valesta_assistant', title: 'Valesta valuation assistant', description: 'Work as the Valesta assistant on the open valuation: fill in data, find comparables, review and improve the report.',
          arguments: [{ name: 'language', description: 'Conversation language: it, en or es', required: false }] }] };
        break;
      case 'prompts/get': {
        if (params.name !== 'valesta_assistant') return err(id, -32602, 'unknown prompt');
        const lang = ['it', 'en', 'es'].includes((params.arguments || {}).language) ? params.arguments.language : UI_LANG;
        const sys = AITools.systemPrompt({ uiLang: lang, reportLang: project.state.meta.reportLang, today: AppCore.today(), search: 'native' });
        result = { description: 'Valesta valuation assistant', messages: [{ role: 'user', content: { type: 'text', text: `${sys}\n\nStart by calling get_valuation and tell me in two lines what is missing.` } }] };
        break;
      }
      case 'resources/list':
        result = { resources: [{ uri: 'valesta://project/current', name: 'current-valuation', title: 'Current valuation (summary)', mimeType: 'application/json' }] };
        break;
      case 'resources/templates/list': result = { resourceTemplates: [] }; break;
      case 'resources/read': {
        if (params.uri !== 'valesta://project/current') return err(id, -32002, 'resource not found');
        const st = project.state;
        result = { contents: [{ uri: params.uri, mimeType: 'application/json', text: JSON.stringify(AITools.summarize(st, MCA.compute(st), { lang: st.meta.reportLang, uiLang: UI_LANG, redact: REDACT }), null, 1) }] };
        break;
      }
      case 'logging/setLevel': result = {}; break;
      default:
        if (note || method.startsWith('notifications/')) return null;
        return err(id, -32601, 'Method not found: ' + method);
    }
    return note ? null : { jsonrpc: '2.0', id, result };
  } catch (e) {
    return note ? null : err(id, -32603, e.message);
  }
}
async function handleRaw(raw, conn) {
  let msg;
  try { msg = JSON.parse(raw); } catch (e) { return err(null, -32700, 'Parse error'); }
  if (Array.isArray(msg)) { const out = (await Promise.all(msg.map((m) => handle(m, conn)))).filter(Boolean); return out.length ? out : null; }
  return handle(msg, conn);
}

// ---------- stdio transport ----------
function startStdio() {
  const rl = readline.createInterface({ input: process.stdin, terminal: false });
  let queue = Promise.resolve();
  let spoken = false;
  rl.on('line', (line) => {
    if (!line.trim()) return;
    spoken = true;
    queue = queue.then(async () => { const out = await handleRaw(line, STDIO); if (out) process.stdout.write(JSON.stringify(out) + '\n'); });
  });
  // The program that started the server is gone: after its last answer the server ends too, or it would hold the port with a
  // valuation that nobody changes any more. A server started by hand with --http, to which nobody spoke here, stays.
  rl.on('close', () => queue.finally(() => {
    saveLast();
    if (spoken || !flag('--http')) process.exit(0);
  }));
}

// ---------- HTTP: web app + live sync + Streamable HTTP MCP ----------
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };
function startHttp(port, attempt) {
  attempt = attempt || 0;
  const allowedHosts = new Set([`127.0.0.1:${port}`, `localhost:${port}`, `[::1]:${port}`]);
  const allowedOrigins = new Set([`http://127.0.0.1:${port}`, `http://localhost:${port}`]);
  const answer = (req, res) => {
    const send = (code, body, type, extra) => { res.writeHead(code, Object.assign({ 'Content-Type': type || 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }, extra || {})); res.end(body == null ? '' : typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body)); };
    if (!allowedHosts.has(req.headers.host || '')) return send(403, { error: 'host not allowed' });
    if (req.headers.origin && !allowedOrigins.has(req.headers.origin)) return send(403, { error: 'origin not allowed' });
    const url = new URL(req.url, `http://${req.headers.host}`);
    const readBody = (limit) => new Promise((resolve, reject) => {
      const chunks = [];
      let size = 0;
      req.on('data', (c) => { size += c.length; if (size > limit) { reject(new Error('payload too large')); req.destroy(); } else chunks.push(c); });
      req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
      req.on('error', reject);
    });
    if (url.pathname.startsWith('/api/')) readAgain();
    if (url.pathname === '/api/version' && req.method === 'GET') return send(200, { app: 'valesta', version: project.version, file: path.basename(project.file) });
    if (url.pathname === '/api/project' && req.method === 'GET') return send(200, { version: project.version, state: project.state, updated: Math.round(parseFloat(project.stamp)) || 0, logged: true });   // logged: the AI log has the changes of the assistants
    if (url.pathname === '/api/project' && req.method === 'PUT') {
      return readBody(80e6).then((raw) => inTurn(() => {
        const body = JSON.parse(raw);
        if (body.base !== undefined && body.base !== project.version) return send(409, { version: project.version });
        const v = AppCore.validateState(body.state, DEFAULT_STATE);
        if (!v.ok) return send(400, { error: v.errors.join(' ') });
        // The person has opened another valuation: the one that was here stays in its file, and the new one goes in its own. When
        // that file has another version of it (an AI program worked on it), the app reads it first and joins the two.
        const { id } = v.state.meta;
        if (id !== project.state.meta.id) {
          saveProject();
          job = null;
          const own = fileOf(id);
          if (own) {
            loadProject(own);
            return Sync.same(project.state, v.state) ? send(200, { version: project.version }) : send(409, { version: project.version });
          }
          // The name given at the start is for the first valuation, as long as there is no file.
          if (project.stamp || project.file !== LAUNCH_FILE) Object.assign(project, { file: newFile(id), stamp: '' });
        } else if (!sameContent(normal(project.state), v.state)) job = null;
        project.state = v.state;
        touch();
        return send(200, { version: project.version });
      })).catch((e) => send(400, { error: e.message }));
    }
    if (url.pathname === '/mcp') {
      if (req.method !== 'POST') return send(405, { error: 'use POST' }, null, { Allow: 'POST' });
      return readBody(10e6).then(async (raw) => {
        const conn = SESSIONS.get(req.headers['mcp-session-id']) || HTTP;
        const out = await handleRaw(raw, conn);
        const joined = out && out.result && out.result.serverInfo;
        return out ? send(200, out, null, joined ? { 'Mcp-Session-Id': newSession(conn.client) } : null) : send(202, null);
      }).catch((e) => send(400, err(null, -32700, e.message)));
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(405, { error: 'method not allowed' });
    const rel = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname);
    const file = path.resolve(WEB, '.' + rel);
    if (!file.startsWith(WEB + path.sep) || !TYPES[path.extname(file)] || !fs.existsSync(file) || !fs.statSync(file).isFile()) return send(404, 'Not found', 'text/plain; charset=utf-8');
    return send(200, fs.readFileSync(file), TYPES[path.extname(file)]);
  };
  // Any web page can call an address here, also one that is not an address: the server says no, and stays.
  const server = http.createServer((req, res) => {
    try { answer(req, res); } catch (e) { if (!res.headersSent) res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('Bad request'); }
  });
  server.on('error', (e) => {
    if (e.code === 'EADDRINUSE' && attempt < 9) return startHttp(port + 1, attempt + 1);
    log('HTTP server not started:', e.message);
  });
  server.listen(port, '127.0.0.1', () => {
    httpUrl = `http://127.0.0.1:${port}/`;
    log(`web app and live sync: ${httpUrl}  ·  MCP over HTTP: ${httpUrl}mcp`);
  });
  return server;
}

if (require.main === module) {
  log(`Valesta MCP ${VERSION} · project: ${project.file}`);
  // Ctrl+C, or the program that started the server asks it to end: the last change goes on the disk first.
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => { saveLast(); process.exit(0); });
  if (flag('--http')) {
    if (!fs.existsSync(path.join(WEB, 'index.html'))) log('warning: web app not found in', WEB);
    startHttp(Number(opt('--port', 8790)) || 8790);
  }
  if (!flag('--no-stdio')) startStdio();
}

module.exports = { handle, handleRaw, callTool, project, TOOL_LIST };
