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
// The levels of the comparables that follow the data: worked out by the app, until somebody sets one or gives a reason for it.
const test = require('node:test');
const assert = require('node:assert/strict');
const MCA = (global.MCA = require('../src/js/engine.js'));
const DEFAULT_STATE = require('../src/js/data.js');
const AppCore = require('../src/js/appcore.js');
const AITools = require('../src/js/aitools.js');
const AIReview = require('../src/js/aireview.js');

const clone = (x) => JSON.parse(JSON.stringify(x));
// A flat with what is needed for the suggestions, and one comparable of the app.
function flat() {
  const st = AppCore.newValuation(DEFAULT_STATE, null, { country: 'IT', municipality: 'Modena' });
  Object.assign(st.subject, { areaBuilt: 92, floor: 2, elevator: true, condition: 'reformado', bedrooms: 2, bathrooms: 1, yearBuilt: 1978 });
  st.comparables.push(Object.assign(AppCore.newComparable(st), { price: 205000, areaBuilt: 88, floor: 2, elevator: true, condition: 'reformado', bedrooms: 2, bathrooms: 1, yearBuilt: 1980 }));
  AppCore.followData(st);
  return st;
}

test('levels: those of a new comparable follow its data and those of the property', () => {
  const st = flat();
  const c = st.comparables[0];
  assert.equal(c.ratings.cond, 0);
  c.condition = 'a_reformar';
  assert.equal(AppCore.followData(st), 1);
  assert.equal(c.ratings.cond, 2);
  st.subject.condition = 'a_reformar';
  AppCore.followData(st);
  assert.equal(c.ratings.cond, 0);
  c.areaBuilt = 140;
  AppCore.followData(st);
  assert.equal(c.ratings.size, 2);
  assert.equal(AppCore.followData(st), 0, 'nothing more to change');
});

test('levels: a datum taken away takes its difference away', () => {
  const st = flat();
  const c = st.comparables[0];
  c.condition = 'a_reformar'; c.floor = 0;
  AppCore.followData(st);
  assert.deepEqual([c.ratings.cond, c.ratings.floor], [2, 1]);
  c.condition = ''; c.floor = null;
  AppCore.followData(st);
  assert.deepEqual([c.ratings.cond, c.ratings.floor], [0, 0]);
});

test('levels: the one set by a person, or explained in a note, is theirs; the others go on', () => {
  const st = flat();
  const c = st.comparables[0];
  c.ratings.cond = -1;
  AppCore.setByHand(st, 'comparables.0.ratings.cond');
  c.ratingNotes.floor = 'Rialzato con affaccio sulla strada';
  AppCore.setByHand(st, 'comparables.0.ratingNotes.floor');
  Object.assign(c, { condition: 'a_reformar', floor: 0, areaBuilt: 140 });
  AppCore.followData(st);
  assert.deepEqual([c.ratings.cond, c.ratings.floor, c.ratings.size], [-1, 0, 2]);
  AppCore.setByHand(st, 'comparables.0.price');
  AppCore.setByHand(st, 'comparables.9.ratings.cond');
  AppCore.setByHand(st, 'subject.floor');
  c.areaBuilt = 92;
  AppCore.followData(st);
  assert.equal(c.ratings.size, 0, 'another field takes nothing away');
});

test('levels: the location is always of the valuer', () => {
  const st = flat();
  const c = st.comparables[0];
  assert.equal('loc' in c.follow, false);
  c.ratings.loc = 1;
  AppCore.followData(st);
  assert.equal(c.ratings.loc, 1);
});

test('levels: "suggest" makes them follow again, not those with a note', () => {
  const st = flat();
  const c = st.comparables[0];
  c.ratings.cond = -1; AppCore.setByHand(st, 'comparables.0.ratings.cond');
  c.ratingNotes.floor = 'Nota'; AppCore.setByHand(st, 'comparables.0.ratingNotes.floor');
  AppCore.applySuggestions(st, c.id);
  assert.equal(c.ratings.cond, 0);
  c.condition = 'a_reformar'; c.floor = 0;
  AppCore.followData(st);
  assert.deepEqual([c.ratings.cond, c.ratings.floor], [2, 0]);
});

test('levels: a valuation of an earlier version keeps the ones it has', () => {
  const st = clone(DEFAULT_STATE);
  const before = clone(st.comparables.map((c) => c.ratings));
  assert.equal(AppCore.followData(st), 0);
  const v = AppCore.validateState(st, DEFAULT_STATE).state;
  AppCore.followData(v);
  assert.deepEqual(v.comparables.map((c) => c.ratings), before);
});

test('levels: which ones follow is kept with the valuation, and only what is known', () => {
  const st = flat();
  AppCore.setByHand(st, 'comparables.0.ratings.cond');
  const v = AppCore.validateState(clone(st), DEFAULT_STATE).state;
  assert.deepEqual(v.comparables[0].follow, st.comparables[0].follow);
  assert.equal('cond' in v.comparables[0].follow, false);
  for (const follow of ['x', 3, null, ['size'], { size: 'yes', nothing: true, loc: true, floor: true }]) {
    const bad = clone(st);
    bad.comparables[0].follow = follow;
    const f = AppCore.validateState(bad, DEFAULT_STATE).state.comparables[0].follow;
    assert.deepEqual(f, follow && follow.floor ? { floor: true } : undefined, JSON.stringify(follow));
  }
});

test('levels: an assistant that writes a level sets it, one that writes a datum moves the levels that follow', async () => {
  const st = flat();
  const env = { reportLang: 'it', uiLang: 'it' };
  const run = async (name, args) => { const r = await AITools.execute(name, args, Object.assign({ state: st }, env)); assert.ok(r.ok, JSON.stringify(r)); return r.result; };
  const added = await run('add_comparable', { comparable: { price: 189000, areaBuilt: 84, condition: 'a_reformar', url: 'https://annunci.example/7', ratings: { size: 1 } } });
  const c = st.comparables.find((x) => x.id === added.id);
  assert.deepEqual([c.ratings.cond, c.ratings.size], [2, 1]);
  await run('update_fields', { updates: [{ path: 'subject.condition', value: 'a_reformar' }, { path: 'subject.areaBuilt', value: 140 }] });
  assert.deepEqual([c.ratings.cond, c.ratings.size], [0, 1], 'the level given by the assistant stays');
  assert.equal(st.comparables[0].ratings.size, -2);
  await run('update_comparable', { id: c.id, fields: { ratings: { cond: 1 } } });
  await run('update_comparable', { id: c.id, fields: { condition: 'nuevo' } });
  assert.equal(c.ratings.cond, 1);
  const none = await run('add_comparable', { comparable: { price: 201000, areaBuilt: 90, condition: 'a_reformar', url: 'https://annunci.example/8' }, suggest_ratings: false });
  const n = st.comparables.find((x) => x.id === none.id);
  AppCore.followData(st);
  assert.equal(n.ratings.cond, 0, 'no level was asked for');
});

test('levels: those that follow the data are no change to review', () => {
  const st = flat();
  st.comparables.push(Object.assign(AppCore.newComparable(st), { price: 189000, areaBuilt: 84 }));
  AppCore.followData(st);
  const before = AIReview.snapshot(st);
  st.subject.condition = 'a_reformar';
  AppCore.followData(st);
  assert.notDeepEqual(before.comparables[0].ratings, st.comparables[0].ratings);
  assert.deepEqual(AIReview.diff(before, AIReview.snapshot(st)).map((c) => c.path), ['subject.condition']);
  st.comparables[0].ratings.loc = 1;
  assert.deepEqual(AIReview.diff(before, AIReview.snapshot(st)).map((c) => c.path).sort(), ['comparables#T1', 'subject.condition']);
  // Taken back: the change of the assistant goes, also when a level that follows moved meanwhile.
  const log = [AIReview.entry({ changes: AIReview.diff(before, AIReview.snapshot(st)) })];
  st.subject.floor = 0;
  AppCore.followData(st);
  assert.deepEqual(AIReview.reject(st, log, log[0].id), { reverted: 2, conflicts: 0 });
  assert.equal(st.comparables[0].ratings.loc, 0);
  assert.ok(MCA.compute(st).comps.length === 2);
});

test('levels: a level worked out differently on two devices is no question for a person', () => {
  const st = flat();
  assert.equal(AppCore.derived(st, ['comparables', ['T1'], 'ratings', 'cond']), true);
  assert.equal(AppCore.derived(st, ['comparables', ['T1'], 'follow', 'cond']), true);
  assert.equal(AppCore.derived(st, ['comparables', ['T1'], 'ratings', 'loc']), false);
  assert.equal(AppCore.derived(st, ['comparables', ['T1'], 'price']), false);
  assert.equal(AppCore.derived(st, ['comparables', ['T9'], 'ratings', 'cond']), false);
  assert.equal(AppCore.derived(st, ['subject', 'floor']), false);
  AppCore.setByHand(st, 'comparables.0.ratings.cond');
  assert.equal(AppCore.derived(st, ['comparables', ['T1'], 'ratings', 'cond']), false);
});

test('levels: one that a person has set can follow the data again; the location and the ones with a note cannot', () => {
  const st = flat();
  const c = st.comparables[0];
  c.condition = 'a_reformar';
  c.ratings.cond = -1;
  AppCore.setByHand(st, 'comparables.0.ratings.cond');
  assert.equal(AppCore.followAgain(st, c.id, 'cond'), true);
  assert.deepEqual([c.ratings.cond, c.follow.cond], [2, true]);
  c.ratings.loc = 1;
  assert.equal(AppCore.followAgain(st, c.id, 'loc'), false);
  c.ratingNotes.floor = 'Rialzato con affaccio sulla strada';
  AppCore.setByHand(st, 'comparables.0.ratingNotes.floor');
  assert.equal(AppCore.followAgain(st, c.id, 'floor'), false);
  assert.equal(AppCore.followAgain(st, 'nobody', 'cond'), false);
  assert.deepEqual([c.ratings.loc, 'floor' in c.follow], [1, false]);
});
