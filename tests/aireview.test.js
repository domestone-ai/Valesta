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
global.I18N = require('../src/js/i18n.js');
global.MCA = require('../src/js/engine.js');
const AIReview = require('../src/js/aireview.js');

const base = () => ({
  meta: { id: 'v1', visitDate: '2026-11-13', purpose: { it: 'Vendita', en: 'Sale' } },
  subject: { yearBuilt: null, rooms: [{ name: 'Sala', m2: 20 }] },
  comparables: [{ id: 'T1', price: 100 }, { id: 'T2', price: 200 }],
  texts: {}, aiLog: [], photos: [{ id: 'p', dataUrl: 'x' }],
});
const clone = (o) => JSON.parse(JSON.stringify(o));

test('diff lists the changed values, comparables by id and nothing else', () => {
  const before = base();
  const after = clone(before);
  after.subject.yearBuilt = 1999;
  after.meta.purpose.it = 'Vendita della casa';
  after.comparables[0].price = 120;
  after.comparables.splice(1, 1);
  after.comparables.push({ id: 'T3', price: 300 });
  after.texts.letter = { it: 'Gentile cliente' };
  after.photos = [];
  after.aiLog.push({ id: 'x' });
  const d = AIReview.diff(before, after);
  const byPath = (p) => d.filter((c) => c.path === p);
  assert.equal(byPath('subject.yearBuilt')[0].after, 1999);
  assert.deepEqual(byPath('meta.purpose')[0].before, { it: 'Vendita', en: 'Sale' });
  assert.equal(byPath('texts.letter')[0].before, undefined);
  assert.deepEqual(d.filter((c) => c.kind === 'comp-replace').map((c) => c.id), ['T1']);
  assert.deepEqual(d.filter((c) => c.kind === 'comp-remove').map((c) => [c.id, c.index]), [['T2', 1]]);
  assert.deepEqual(d.filter((c) => c.kind === 'comp-add').map((c) => c.id), ['T3']);
  assert.ok(!d.some((c) => /^(photos|aiLog|meta\.id)/.test(c.path)));
  assert.equal(AIReview.diff(base(), base()).length, 0);
});

test('rejecting a proposal restores the previous values but keeps what the user changed afterwards', () => {
  const before = base();
  const st = clone(before);
  st.subject.yearBuilt = 1999;
  st.meta.visitDate = '2026-11-20';
  st.comparables.push({ id: 'T3', price: 300 });
  const e = AIReview.entry({ request: 'compila', changes: AIReview.diff(before, st), at: '2026-11-23T10:00:00Z' });
  st.aiLog.push(e);
  st.meta.visitDate = '2026-11-21';
  const r = AIReview.reject(st, st.aiLog, e.id);
  assert.equal(st.subject.yearBuilt, null);
  assert.equal(st.meta.visitDate, '2026-11-21', 'edited by the user afterwards: kept');
  assert.ok(!st.comparables.some((c) => c.id === 'T3'));
  assert.equal(r.conflicts, 1);
  assert.equal(st.aiLog[0].status, 'rejected');
});

// Before, a value over 60 KB was not kept: after the refusal the valuation had the logo of an agency that does not exist.
test('a logo that an assistant replaced comes back when its proposal is refused, also after the file was closed', () => {
  const AppCore = require('../src/js/appcore.js');
  const DEFAULT_STATE = require('../src/js/data.js');
  const logo = (letter, n) => 'data:image/png;base64,' + letter.repeat(n);
  const open = (x) => AppCore.validateState(clone(x), DEFAULT_STATE).state;
  for (const [mine, theirs] of [[100000, 20000], [100000, 90000], [900, 90000]]) {
    const st = open(DEFAULT_STATE);
    st.brand.logoLight = logo('A', mine);
    const before = AIReview.snapshot(st);
    st.brand.logoLight = logo('B', theirs);
    AIReview.record(st, before, null, { provider: 'Example' });
    const again = open(st);
    const e = again.aiLog[0];
    if (theirs > 60000) assert.ok(!JSON.stringify(e).includes('BBBB'), 'the new logo is in the valuation: the log does not keep it a second time');
    assert.deepEqual(AIReview.reject(again, again.aiLog, e.id), { reverted: 1, conflicts: 0 });
    assert.equal(again.brand.logoLight, logo('A', mine), `${mine} → ${theirs}`);
    assert.ok(JSON.stringify(again.aiLog).length < 60000 || mine < 60000, 'nothing large stays in the log after the decision');
  }
  // What the person changed afterwards stays.
  const st = open(DEFAULT_STATE);
  st.brand.logoLight = logo('A', 100000);
  const before = AIReview.snapshot(st);
  st.brand.logoLight = logo('B', 90000);
  AIReview.record(st, before, null, { provider: 'Example' });
  st.brand.logoLight = logo('C', 90000);
  assert.deepEqual(AIReview.reject(st, st.aiLog, st.aiLog[0].id), { reverted: 0, conflicts: 1 });
  assert.equal(st.brand.logoLight, logo('C', 90000));
  // Accepted: the logo of before leaves the file. A log of an earlier version, which does not have it, is refused as before.
  const ok = open(DEFAULT_STATE);
  ok.brand.logoLight = logo('A', 100000);
  const was = AIReview.snapshot(ok);
  ok.brand.logoLight = logo('B', 90000);
  AIReview.record(ok, was, null, { provider: 'Example' });
  AIReview.accept(ok.aiLog, ok.aiLog[0].id);
  assert.ok(JSON.stringify(ok.aiLog).length < 5000);
  const old = open(DEFAULT_STATE);
  old.aiLog = [{ id: 'ai1', at: '', status: 'open', changes: [{ path: 'brand.logoLight', kind: 'value', big: true, state: 'open' }] }];
  assert.deepEqual(AIReview.reject(old, old.aiLog, 'ai1'), { reverted: 0, conflicts: 1 });
});

test('accepting, editing a field or accepting all close the proposals', () => {
  const st = base();
  const after = clone(st);
  after.subject.yearBuilt = 1999;
  after.meta.visitDate = '2026-11-20';
  const e1 = AIReview.entry({ changes: AIReview.diff(st, after) });
  const e2 = AIReview.entry({ changes: [{ path: 'texts.letter', kind: 'value', before: undefined, after: { it: 'x' } }] });
  const log = [e1, e2];
  assert.deepEqual([...AIReview.openPaths(log)].sort(), ['meta.visitDate', 'subject.yearBuilt', 'texts.letter']);
  AIReview.touch(log, 'subject.yearBuilt');
  assert.equal(log[0].status, 'open');
  AIReview.touch(log, 'meta.visitDate');
  assert.equal(log[0].status, 'accepted', 'all its fields confirmed by editing');
  AIReview.acceptAll(log);
  assert.equal(log[1].status, 'accepted');
  assert.deepEqual(AIReview.counts(log), { open: 0, accepted: 2, rejected: 0 });
});

test('the report declares the use of AI, in the report language', () => {
  assert.equal(AIReview.statement([], 'it'), null);
  const log = [Object.assign(AIReview.entry({ changes: [{ path: 'subject.yearBuilt', kind: 'value', before: null, after: 1 }], provider: 'Anthropic' }), { status: 'accepted' })];
  for (const lang of ['it', 'en', 'es']) {
    const s = AIReview.statement(log, lang);
    assert.ok(s.title && s.text.length > 80, lang);
    assert.match(s.text, /Anthropic/);
  }
  assert.match(AIReview.statement(log, 'it').text, /rivist/);
});

test('the statement on the use of AI is true in the 17 languages: all reviewed, some reviewed, none reviewed', () => {
  const RI = require('../src/js/report_i18n.js');
  const { LANGS } = require('../src/js/i18n.js');
  const make = (statuses) => statuses.map((status) => Object.assign(AIReview.entry({ provider: 'Claude', changes: [{ path: 'subject.yearBuilt', kind: 'value', before: null, after: 1 }] }), { status }));
  const said = (lang, ...statuses) => AIReview.statement(make(statuses), lang, RI[lang].aiUse).text;
  assert.equal(LANGS.length, 17);
  for (const lang of LANGS) {
    const all = said(lang, 'accepted', 'accepted', 'accepted', 'accepted', 'accepted', 'accepted', 'accepted');
    const some = said(lang, 'accepted', 'accepted', 'accepted', 'accepted', 'open', 'open', 'rejected');
    const none = said(lang, 'open', 'open', 'rejected');
    const one = said(lang, 'open');
    for (const x of [all, some, none, one, said(lang, 'accepted'), said(lang, 'accepted', 'open')]) {
      assert.doesNotMatch(x, /undefined|\[object|\$\{| {2}/, `${lang}: ${x}`);
      assert.match(x, /Claude/, lang);
    }
    // The first sentence counts what was used; what follows says who reviewed it.
    const closing = all.slice(all.search(/7\D*/)).replace(/^.*?[.。]\s*/, '');
    assert.ok(closing.length > 15, `${lang}: ${closing}`);
    assert.ok(all.includes('7') && some.includes('6') && some.includes('4') && some.includes('2') && none.includes('2'), `${lang}: ${some} | ${none}`);
    assert.ok(!some.includes(closing) && !none.includes(closing), `${lang}: "every proposal was reviewed" only when it is so`);
    assert.notEqual(none.replace('2', '1'), one, `${lang}: one proposal is singular`);
  }
  assert.match(said('it', 'open', 'open'), /non le ha ancora riviste.*bozza/);
  assert.match(said('it', 'open'), /1 proposta .*non l’ha ancora rivista/);
  assert.match(said('en', 'accepted', 'open'), /reviewed and approved 1 of them; 1 is still to be reviewed/);
  assert.match(said('zh', 'open'), /（Claude）/);
  // Without a pack the module has its own texts, with the same three cases.
  assert.match(AIReview.statement(make(['open']), 'es').text, /borrador/);
  assert.equal(AIReview.statement(make(['rejected']), 'it'), null);
});

test('a text of the report is one change, in whatever language it is written', () => {
  for (const lang of ['it', 'fr', 'de', 'zh', 'nb']) {
    const a = { subject: { locationDesc: { [lang]: 'a' } } };
    const b = { subject: { locationDesc: { [lang]: 'b', en: 'c' } } };
    assert.deepEqual(AIReview.diff(a, b).map((c) => c.path), ['subject.locationDesc'], lang);
  }
});

test('the work of a connected assistant is one proposal, until somebody decides it or changes the valuation', () => {
  const st = base();
  const step = (job, change) => { const before = AIReview.snapshot(st); change(st); return AIReview.record(st, before, job, { provider: 'Claude' }); };
  let job = step(null, (s) => { s.subject.yearBuilt = 1978; });
  job = step(job, (s) => { s.subject.condition = 'reformado'; s.comparables.push({ id: 'T9', price: 1 }); });
  job = step(job, (s) => { s.subject.yearBuilt = 1979; });
  assert.equal(st.aiLog.length, 1);
  assert.equal(st.aiLog[0].provider, 'Claude');
  assert.deepEqual(st.aiLog[0].changes.map((c) => c.path), ['subject.yearBuilt', 'subject.condition', 'comparables']);
  assert.deepEqual([st.aiLog[0].changes[0].before, st.aiLog[0].changes[0].after], [null, 1979], 'from the value before the assistant to the last one');
  // A call that changes nothing leaves the log as it is.
  assert.equal(step(job, () => {}), job);
  assert.equal(st.aiLog.length, 1);
  // Accepted: what comes next is another proposal, from the valuation as it is now.
  AIReview.accept(st.aiLog, st.aiLog[0].id);
  job = step(job, (s) => { s.subject.yearBuilt = 1980; });
  assert.deepEqual(st.aiLog.map((e) => [e.status, e.changes.length]), [['accepted', 3], ['open', 1]]);
  assert.equal(st.aiLog[1].changes[0].before, 1979);
  // Put back as it was: nothing to review.
  job = step(job, (s) => { s.subject.yearBuilt = 1979; });
  assert.equal(st.aiLog.length, 1);
  assert.equal(job, null);
});

test('the name of the connected program is the one that people know', () => {
  const names = { 'claude-ai': 'Claude', 'claude-code': 'Claude Code', 'openai-mcp': 'ChatGPT', ChatGPT: 'ChatGPT', 'codex-mcp-client': 'Codex', 'gemini-cli-mcp-client': 'Gemini', 'lmstudio-mcp-bridge': 'LM Studio', 'cursor-vscode': 'Cursor', 'Visual Studio Code': 'VS Code' };
  for (const [name, known] of Object.entries(names)) assert.equal(AIReview.clientName({ name, version: '1' }), known, name);
  assert.equal(AIReview.clientName({ name: 'my-tool', title: 'My tool' }), 'My tool');
  assert.equal(AIReview.clientName({ name: 'my-tool' }), 'my-tool');
  assert.equal(AIReview.clientName(null), 'MCP');
  assert.equal(AIReview.clientName({ name: 'x'.repeat(300) }).length, 60);
});

test('changes made by an assistant through MCP become a proposal to review', () => {
  const synced = base();
  const next = clone(synced);
  next.subject.yearBuilt = 1987;
  next.comparables[0].price = 120;
  const e = AIReview.fromExternal(synced, next, { provider: 'MCP', summary: 'Changes from the connected assistant' });
  assert.equal(e.status, 'open');
  assert.equal(e.provider, 'MCP');
  assert.ok(e.changes.some((c) => c.path === 'comparables#T1' && c.kind === 'comp-replace'), 'comparable changed');
  assert.ok(e.changes.some((c) => c.path === 'subject.yearBuilt' && c.after === 1987));
  assert.equal(AIReview.fromExternal(synced, clone(synced), {}), null, 'nothing changed, no proposal');
  const own = clone(synced);
  own.aiLog = [{ id: 'x', status: 'open', changes: [] }];
  assert.equal(AIReview.fromExternal(synced, own, {}), null, 'the review log itself is not a change');
});

test('the documents of the valuation are no change of an assistant: refusing its proposal does not touch them', () => {
  const doc = { id: 'd1', name: 'visura.pdf', data: 'data:application/pdf;base64,AAAA' };
  const before = { subject: { address: '' }, attachments: [] }; // the snapshot has none (editor.js snap)
  const state = { subject: { address: 'Via Uno 1' }, attachments: [doc], aiLog: [] };
  const changes = AIReview.diff(before, state);
  assert.deepEqual(changes.map((c) => c.path), ['subject.address']);
  state.aiLog.push(AIReview.entry({ changes }));
  AIReview.reject(state, state.aiLog, state.aiLog[0].id);
  assert.equal(state.subject.address, '');
  assert.deepEqual(state.attachments, [doc]);
});

test('a proposal keeps what the AI says is missing, in short lines', () => {
  const e = AIReview.entry({ changes: [], missing: ['Superficie catastale', '', null, 'x'.repeat(900)].concat(Array(60).fill('altro')) });
  assert.equal(e.missing[0], 'Superficie catastale');
  assert.equal(e.missing[1].length, 200);
  assert.equal(e.missing.length, 30);
  assert.deepEqual(AIReview.entry({ changes: [] }).missing, []);
});
