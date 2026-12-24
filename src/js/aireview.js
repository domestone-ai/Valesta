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
/* AIReview — the AI proposes, the professional decides. Each assistant turn that changes the valuation becomes an entry
 * of the AI log (state.aiLog) with the changed values; the entry stays open until it is accepted, rejected (the previous
 * values come back, except those the user changed afterwards) or confirmed field by field. The log feeds the AI use
 * statement of the report (RICS, EU AI Act transparency). Pure logic, no DOM. */
(function (root, factory) {
  const mod = factory();
  if (typeof module === 'object' && module.exports) module.exports = mod;
  else root.AIReview = mod;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const lng = (lang) => (['en', 'es', 'it'].includes(lang) ? lang : 'en');
  const IGNORE = /^(aiLog|photos|attachments|meta\.id)(\.|$)/; // the photos and the documents are the person's: refusing a proposal leaves them
  const LKEYS = ['it', 'en', 'es', 'fr', 'de', 'pt', 'nl', 'pl', 'cs', 'hu', 'ro', 'hr', 'da', 'sv', 'nb', 'zh', 'ru', '_'];
  const MAX_VALUE = 60000; // characters: a longer value (a logo) stays in the log only while it can still come back

  // Canonical JSON (sorted keys): equality that does not depend on key order.
  function canon(v) {
    if (v === undefined) return 'undefined';
    if (v === null || typeof v !== 'object') return JSON.stringify(v);
    if (Array.isArray(v)) return '[' + v.map(canon).join(',') + ']';
    return '{' + Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}';
  }
  const same = (a, b) => canon(a) === canon(b);
  const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
  const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
  const isLtext = (v) => isObj(v) && Object.keys(v).length > 0 && Object.keys(v).every((k) => LKEYS.includes(k) && (v[k] == null || typeof v[k] !== 'object'));

  // The levels that follow the data (AppCore.followData) are worked out, not written: by themselves they are no change.
  function bare(c) {
    if (!isObj(c) || !isObj(c.follow)) return c;
    const ratings = Object.assign({}, c.ratings);
    Object.keys(c.follow).forEach((f) => { if (c.follow[f]) delete ratings[f]; });
    return Object.assign({}, c, { ratings });
  }
  const sameComp = (a, b) => same(bare(a), bare(b));
  const long = (v) => v !== undefined && JSON.stringify(v).length > MAX_VALUE;
  // A long value is in the valuation already: the log keeps a mark that tells whether it is still the same.
  function mark(v) {
    const s = canon(bare(v));
    let a = 5381, b = 52711;
    for (let i = 0; i < s.length; i++) { a = Math.imul(a, 33) ^ s.charCodeAt(i); b = Math.imul(b, 31) + s.charCodeAt(i) | 0; }
    return `${s.length}-${(a >>> 0).toString(36)}-${(b >>> 0).toString(36)}`;
  }
  const isAfter = (c, v) => (c.mark ? mark(v) === c.mark : sameComp(v, c.after));

  function diff(before, after) {
    const out = [];
    const walk = (a, b, path) => {
      if (path && IGNORE.test(path)) return;
      if (path === 'comparables' && Array.isArray(a) && Array.isArray(b)) return comps(a, b);
      if (isObj(a) && isObj(b) && !isLtext(a) && !isLtext(b)) {
        Array.from(new Set(Object.keys(a).concat(Object.keys(b)))).forEach((k) => walk(a[k], b[k], path ? `${path}.${k}` : k));
        return;
      }
      if (!same(a, b)) out.push({ path, kind: 'value', before: clone(a), after: clone(b) });
    };
    const comps = (a, b) => {
      const ida = new Map(a.filter((c) => c && c.id != null).map((c) => [String(c.id), c]));
      const idb = new Map(b.filter((c) => c && c.id != null).map((c) => [String(c.id), c]));
      a.forEach((c, index) => { if (c && c.id != null && !idb.has(String(c.id))) out.push({ path: 'comparables', kind: 'comp-remove', id: String(c.id), index, before: clone(c) }); });
      b.forEach((c) => {
        if (!c || c.id == null) return;
        const prev = ida.get(String(c.id));
        if (!prev) out.push({ path: 'comparables', kind: 'comp-add', id: String(c.id), after: clone(c) });
        else if (!sameComp(prev, c)) out.push({ path: `comparables#${c.id}`, kind: 'comp-replace', id: String(c.id), before: clone(prev), after: clone(c) });
      });
    };
    walk(before || {}, after || {}, '');
    return out;
  }

  let seq = 0;
  function entry(o) {
    const x = o || {};
    seq += 1;
    const changes = (x.changes || []).map((c) => Object.assign({}, c, long(c.before) || long(c.after) ? { big: true } : {}, long(c.after) ? { after: undefined, mark: mark(c.after) } : {}, { state: 'open' }));
    return {
      id: `ai${Date.now().toString(36)}${seq}`, at: x.at || new Date().toISOString(), status: 'open',
      request: String(x.request || '').slice(0, 400), summary: String(x.summary || '').slice(0, 600),
      provider: String(x.provider || '').slice(0, 60), model: String(x.model || '').slice(0, 80),
      sources: (x.sources || []).filter((s) => s && s.url).slice(0, 8).map((s) => ({ title: String(s.title || '').slice(0, 160), url: String(s.url).slice(0, 500) })),
      missing: (Array.isArray(x.missing) ? x.missing : []).filter((s) => typeof s === 'string' && s.trim()).slice(0, 30).map((s) => s.trim().slice(0, 200)), // what the AI says that the person still has to find
      changes,
    };
  }

  // Changes that reached the valuation from outside the editor (an assistant connected through MCP) become a proposal
  // to review, like the turns of the built-in assistant. Photos, documents and the AI log itself are not changes.
  const strip = (x) => Object.assign({}, x || {}, { photos: [], attachments: [], aiLog: [] });
  function fromExternal(synced, next, info) {
    const changes = diff(strip(synced), strip(next));
    return changes.length ? entry(Object.assign({}, info || {}, { changes })) : null;
  }

  // ---------- an assistant connected from outside the editor (MCP server) ----------
  // All that one connection changes is one open proposal in the log, until somebody decides it. job: { id, base }, what the
  // connection got from the call before (null at the start, or when the valuation changed from another side); before: the
  // snapshot taken before the call. Returns the job for the next call, or null when there is nothing left to review.
  const snapshot = (state) => clone(strip(state));
  function record(state, before, job, info) {
    if (!Array.isArray(state.aiLog)) state.aiLog = [];
    const open = job && state.aiLog.find((e) => e && e.id === job.id && e.status === 'open' && e.changes.every((c) => c.state === 'open'));
    const base = open ? job.base : before;
    const changes = diff(base, strip(state));
    if (open) {
      if (!changes.length) { state.aiLog.splice(state.aiLog.indexOf(open), 1); return null; }
      if (diff(before, strip(state)).length) open.changes = entry({ changes }).changes;
      return job;
    }
    if (!changes.length) return job || null;
    const e = entry(Object.assign({}, info || {}, { changes }));
    state.aiLog.push(e);
    return { id: e.id, base };
  }
  // The name of the program that people know (MCP clientInfo).
  const CLIENTS = [[/claude[-_ ]?code/i, 'Claude Code'], [/claude/i, 'Claude'], [/codex/i, 'Codex'], [/chatgpt|openai/i, 'ChatGPT'], [/gemini/i, 'Gemini'],
    [/lm[-_ ]?studio/i, 'LM Studio'], [/cursor/i, 'Cursor'], [/vs[-_ ]?code|visual studio code/i, 'VS Code']];
  function clientName(info) {
    const x = info && typeof info === 'object' ? info : {};
    const own = String(x.title || x.name || '').trim();
    const known = CLIENTS.find(([re]) => re.test(`${x.name || ''} ${x.title || ''}`));
    return (known ? known[1] : own || 'MCP').slice(0, 60);
  }

  // ---------- state paths ----------
  const parts = (path) => String(path).split('.');
  function getPath(obj, path) { return parts(path).reduce((o, k) => (o == null ? undefined : o[k]), obj); }
  function setPath(obj, path, value) {
    const ks = parts(path);
    let o = obj;
    for (let i = 0; i < ks.length - 1; i++) { if (!isObj(o[ks[i]]) && !Array.isArray(o[ks[i]])) o[ks[i]] = {}; o = o[ks[i]]; }
    if (value === undefined) delete o[ks[ks.length - 1]]; else o[ks[ks.length - 1]] = clone(value);
  }
  function revertChange(state, c) {
    if (c.big && !c.mark && c.before === undefined) return false; // a log of an earlier version: it does not have the value
    const list = Array.isArray(state.comparables) ? state.comparables : (state.comparables = []);
    const at = list.findIndex((x) => x && String(x.id) === c.id);
    if (c.kind === 'comp-add') { if (at < 0) return true; if (!isAfter(c, list[at])) return false; list.splice(at, 1); return true; }
    if (c.kind === 'comp-remove') { if (at >= 0) return false; list.splice(Math.min(c.index, list.length), 0, clone(c.before)); return true; }
    if (c.kind === 'comp-replace') { if (at < 0 || !isAfter(c, list[at])) return false; list[at] = clone(c.before); return true; }
    if (!isAfter(c, getPath(state, c.path))) return false;
    setPath(state, c.path, c.before);
    return true;
  }

  // ---------- decisions ----------
  const find = (log, id) => (log || []).find((e) => e && e.id === id);
  function decide(e, status) {
    e.status = status;
    e.decidedAt = new Date().toISOString();
    e.changes.forEach((c) => { if (c.big) { delete c.before; delete c.after; delete c.mark; } });
  }
  function accept(log, id) {
    const e = find(log, id);
    if (!e || e.status !== 'open') return false;
    e.changes.forEach((c) => { if (c.state === 'open') c.state = 'accepted'; });
    decide(e, 'accepted');
    return true;
  }
  function acceptAll(log) { let n = 0; (log || []).forEach((e) => { if (e && e.status === 'open' && accept(log, e.id)) n += 1; }); return n; }
  function reject(state, log, id) {
    const e = find(log, id);
    if (!e || e.status !== 'open') return { reverted: 0, conflicts: 0 };
    let reverted = 0;
    let conflicts = 0;
    e.changes.slice().reverse().forEach((c) => {
      if (c.state !== 'open') return;
      if (revertChange(state, c)) { reverted += 1; c.state = 'rejected'; } else { conflicts += 1; c.state = 'kept'; }
    });
    decide(e, 'rejected');
    return { reverted, conflicts };
  }
  // The user edited a field: its open AI changes count as confirmed; an entry with nothing left open is accepted.
  function touch(log, path) {
    let done = 0;
    (log || []).forEach((e) => {
      if (!e || e.status !== 'open') return;
      let hit = false;
      e.changes.forEach((c) => { if (c.state === 'open' && (c.path === path || String(path).startsWith(c.path + '.'))) { c.state = 'edited'; hit = true; } });
      if (hit && e.changes.every((c) => c.state !== 'open')) { decide(e, 'accepted'); done += 1; }
    });
    return done;
  }
  function openPaths(log) {
    const s = new Set();
    (log || []).forEach((e) => { if (e && e.status === 'open') e.changes.forEach((c) => { if (c.state === 'open') s.add(c.kind === 'comp-add' ? `comparables#${c.id}` : c.path); }); });
    return s;
  }
  function counts(log) {
    const n = { open: 0, accepted: 0, rejected: 0 };
    (log || []).forEach((e) => { if (e && n[e.status] != null) n[e.status] += 1; });
    return n;
  }

  // ---------- AI use statement for the report ----------
  // Three cases, each with its own sentence: every proposal reviewed, some of them, none. A rejected proposal is not in the report.
  const TEXT = {
    en: { title: 'Use of artificial intelligence',
      use: (n, who) => `In preparing this report the advisor used artificial intelligence tools${who} for ${n} ${n === 1 ? 'proposal' : 'proposals'} of data and text.`,
      all: 'Every proposal was reviewed and approved by the advisor, who remains responsible for the valuation and its conclusions.',
      part: (a, o) => `The advisor reviewed and approved ${a} of them; ${o} ${o === 1 ? 'is' : 'are'} still to be reviewed. The advisor remains responsible for the valuation and its conclusions.`,
      none: (n) => `The advisor has not reviewed ${n === 1 ? 'it' : 'them'} yet: until that review this report is a draft.` },
    es: { title: 'Uso de inteligencia artificial',
      use: (n, who) => `En la preparación de este informe el asesor utilizó herramientas de inteligencia artificial${who} para ${n} ${n === 1 ? 'propuesta' : 'propuestas'} de datos y textos.`,
      all: 'Cada propuesta fue revisada y aprobada por el asesor, que sigue siendo responsable de la valoración y de sus conclusiones.',
      part: (a, o) => `El asesor ha revisado y aprobado ${a === 1 ? 'una' : a}; ${o === 1 ? 'una está' : `${o} están`} todavía por revisar. El asesor sigue siendo responsable de la valoración y de sus conclusiones.`,
      none: (n) => `El asesor todavía no ${n === 1 ? 'la' : 'las'} ha revisado: hasta esa revisión este informe es un borrador.` },
    it: { title: 'Uso dell’intelligenza artificiale',
      use: (n, who) => `Nella preparazione di questo rapporto il consulente si è avvalso di strumenti di intelligenza artificiale${who} per ${n} ${n === 1 ? 'proposta' : 'proposte'} di dati e testi.`,
      all: 'Ogni proposta è stata rivista e approvata dal consulente, che resta responsabile della valutazione e delle sue conclusioni.',
      part: (a, o) => `Il consulente ne ha ${a === 1 ? 'rivista e approvata una' : `riviste e approvate ${a}`}; ${o === 1 ? 'una è' : `${o} sono`} ancora da rivedere. Il consulente resta responsabile della valutazione e delle sue conclusioni.`,
      none: (n) => `Il consulente non ${n === 1 ? 'l’ha ancora rivista' : 'le ha ancora riviste'}: fino alla sua revisione questo rapporto è una bozza.` },
  };
  // X: the texts of the pack of a report language, with the same keys.
  function statement(log, lang, X) {
    const c = counts(log);
    const n = c.accepted + c.open;
    if (!n) return null;
    const T = X && X.use ? X : TEXT[lng(lang)];
    const zh = lang === 'zh';
    const names = Array.from(new Set((log || []).filter((e) => e && e.status !== 'rejected' && e.provider).map((e) => e.provider)));
    const who = !names.length ? '' : zh ? `（${names.join('、')}）` : ` (${names.join(', ')})`;
    return { title: T.title, text: [T.use(n, who), !c.open ? T.all : c.accepted ? T.part(c.accepted, c.open) : T.none(n)].join(zh ? '' : ' ') };
  }

  return { diff, entry, fromExternal, snapshot, record, clientName, accept, acceptAll, reject, touch, openPaths, counts, statement, getPath, same };
});
