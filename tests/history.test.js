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
// Back in the app (src/js/history.js): the entries of the browser follow the screens, Back closes what is open first.
const test = require('node:test');
const assert = require('node:assert/strict');
const AppHistory = require('../src/js/history.js');

// A browser history: entries, an index, and popstate after a moment, as in a browser.
function browser() {
  const w = { entries: [{ state: null }], at: 0, left: false, listeners: [] };
  const go = (n) => setTimeout(() => {
    const to = w.at + n;
    if (to < 0) { w.left = true; return; }
    if (to >= w.entries.length || n === 0) return;
    w.at = to;
    w.listeners.forEach((f) => f({ state: w.entries[to].state }));
  }, 0);
  const clone = (x) => JSON.parse(JSON.stringify(x));
  w.history = {
    get state() { return w.entries[w.at].state; },
    pushState(s) { w.entries = w.entries.slice(0, w.at + 1).concat([{ state: clone(s) }]); w.at += 1; },
    replaceState(s) { w.entries[w.at] = { state: clone(s) }; },
    back: () => go(-1), forward: () => go(1), go,
  };
  w.addEventListener = (type, f) => { if (type === 'popstate') w.listeners.push(f); };
  return w;
}
const settle = async () => { for (let i = 0; i < 8; i++) await new Promise((r) => setTimeout(r, 0)); };

function app(first) {
  const w = browser();
  const a = { w, view: first || { screen: 'home' }, open: [], scroll: 0 };
  a.trail = AppHistory.create({
    win: w, home: { screen: 'home' }, view: () => a.view, passing: (v) => v.screen === 'start',
    show: (v) => { a.view = { ...v }; }, close: () => !!a.open.pop(),
    scroll: { get: () => a.scroll, set: (y) => { a.scroll = y; } },
  });
  a.go = (view) => { a.view = view; a.trail.went(); };
  a.back = async () => { w.history.back(); await settle(); };
  a.trail.start();
  return a;
}
const step = (s, id) => ({ screen: 'step', step: s, id: id || 'v1' });

test('history: Back returns to the screens seen before, one by one', async () => {
  const a = app();
  a.go(step('identity')); a.go(step('photos')); a.go(step('result'));
  await a.back(); assert.equal(a.view.step, 'photos');
  await a.back(); assert.equal(a.view.step, 'identity');
  await a.back(); assert.equal(a.view.screen, 'home');
  assert.equal(a.w.left, false);
});

test('history: a redraw of the same screen adds nothing', () => {
  const a = app(step('photos'));
  const n = a.w.entries.length;
  a.trail.went(); a.trail.went();
  assert.equal(a.w.entries.length, n);
});

test('history: Back closes the open window first and stays on the screen', async () => {
  const a = app();
  a.go(step('photos'));
  a.open = ['menu', 'dialog'];
  await a.back(); assert.deepEqual(a.open, ['menu']); assert.equal(a.view.step, 'photos');
  await a.back(); assert.deepEqual(a.open, []); assert.equal(a.view.step, 'photos');
  await a.back(); assert.equal(a.view.screen, 'home');
});

test('history: opened on a step, Back goes to the list of valuations before it leaves', async () => {
  const a = app(step('photos'));
  await a.back(); assert.equal(a.view.screen, 'home'); assert.equal(a.w.left, false);
  await a.back(); await settle(); assert.equal(a.w.left, true, 'from the list Back leaves the app');
});

test('history: a window open on the first screen does not make Back leave', async () => {
  const a = app();
  a.open = ['privacy'];
  await a.back(); assert.equal(a.w.left, false); assert.deepEqual(a.open, []);
  a.go(step('photos'));
  await a.back(); assert.equal(a.view.screen, 'home');
});

test('history: the screen for a new valuation is not kept once it is left', async () => {
  const a = app();
  a.go(step('photos')); a.go({ screen: 'start' }); a.go(step('identity', 'v2'));
  await a.back(); assert.deepEqual(a.view, step('photos'), 'from the new valuation straight to where the user was');
});

test('history: Forward works too, and the place on the page comes back', async () => {
  const a = app();
  a.go(step('photos')); a.scroll = 420; a.go(step('result')); a.scroll = 0;
  await a.back(); assert.equal(a.scroll, 420);
  a.w.history.forward(); await settle(); assert.equal(a.view.step, 'result');
  await a.back(); assert.equal(a.view.step, 'photos');
});

test('history: the Back of the Android app (ValestaBack) says if there was something to go back to', async () => {
  const a = app();
  a.go(step('photos')); a.go(step('result')); a.open = ['menu'];
  assert.equal(a.trail.back(), true); assert.deepEqual(a.open, []);
  assert.equal(a.trail.back(), true); await settle(); assert.equal(a.view.step, 'photos');
  assert.equal(a.trail.back(), true); await settle(); assert.equal(a.view.screen, 'home');
  assert.equal(a.trail.back(), false, 'on the list of valuations the app leaves');
  const b = app(step('photos'));
  assert.equal(b.trail.back(), true); await settle(); assert.equal(b.view.screen, 'home', 'started on a step');
  assert.equal(b.trail.back(), false);
});

test('history: a valuation that has to be read from the device, or is no longer there', async () => {
  const a = app();
  const stored = new Set(['v1', 'v2']);
  a.trail = null;
  const b = { w: browser(), view: step('photos', 'v1') };
  b.trail = AppHistory.create({ win: b.w, home: { screen: 'home' }, view: () => b.view, close: () => false,
    show: async (v) => { await new Promise((r) => setTimeout(r, 0)); b.view = v.id && !stored.has(v.id) ? { screen: 'home' } : { ...v }; b.trail.went(); } });
  b.trail.start();
  const go = (v) => { b.view = v; b.trail.went(); };
  go({ screen: 'home' }); go(step('areas', 'v2'));
  const n = b.w.entries.length;
  b.w.history.go(-2); await settle();
  assert.deepEqual(b.view, step('photos', 'v1'), 'the other valuation is opened again');
  assert.equal(b.w.entries.length, n, 'showing it adds no entry');
  b.w.history.go(2); await settle();
  assert.deepEqual(b.view, step('areas', 'v2'));
  stored.delete('v1');
  b.w.history.go(-2); await settle();
  assert.deepEqual(b.view, { screen: 'home' }, 'deleted: the list of valuations');
});

test('history: states of other scripts and a browser without history are harmless', async () => {
  const a = app();
  a.w.listeners.forEach((f) => f({ state: null }));
  a.w.listeners.forEach((f) => f({ state: { other: 1 } }));
  assert.equal(a.view.screen, 'home');
  const none = AppHistory.create({ win: { addEventListener() {} }, home: { screen: 'home' }, view: () => ({ screen: 'home' }), show() {}, close: () => false });
  none.start(); none.went();
  assert.equal(none.back(), false);
});
