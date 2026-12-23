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
/* Valesta — the Back button (browser, web app, Android app). Every screen has an entry in the browser history, so Back returns to
   the screens seen before. When a window is open (menu, dialog, panel) Back only closes it. The list of valuations is the start:
   from there Back leaves the app. The entries hold the name of the screen and the place on the page, never data of a valuation.
   They stay when the page is loaded again (F5): last() is the screen to go on from. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AppHistory = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const APP = 'valesta';
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  /* o.win: the window; o.home: the first screen; o.view(): the screen shown now; o.show(view): shows a screen, at once or with a
     promise; o.close(): closes the window on top, true if there was one; o.passing(view, now): the screen is not kept when `now`
     comes after it; o.scroll: { get(), set(y) }. */
  function create(o) {
    const h = o.win && o.win.history && typeof o.win.history.pushState === 'function' ? o.win.history : null;
    const entry = (n, view, top) => ({ app: APP, n, view, top: top || 0 });
    let at = 0; // number of the entry shown; 0 is the one before the first screen
    let view = null; // its screen
    let then = null; // what to do at the next popstate, when it comes from a move made here
    let busy = false; // a screen of the history is being shown
    const top = () => (o.scroll ? o.scroll.get() : 0);
    const move = (n, done) => { then = done || (() => {}); h.go(n); };
    // The entry of the browser, when it is one of this program and has a screen.
    const mine = () => {
      const s = h && h.state;
      return s && s.app === APP && Number.isInteger(s.n) && s.n > 0 && s.view && typeof s.view === 'object' ? s : null;
    };

    // The screen shown before the page was loaded again; null at a new start. To ask before start().
    const last = () => (mine() ? mine().view : null);

    function start() {
      view = o.view();
      if (!h) return;
      const s = mine();
      if (s) {
        at = s.n;
        h.replaceState(entry(at, view, s.top), '');
      } else {
        // The entry before the first screen: without it Back would leave the app with a window open.
        h.replaceState(entry(0, o.home), '');
        h.pushState(entry(1, view), '');
        at = 1;
      }
      o.win.addEventListener('popstate', arrived);
    }
    // To call after every drawing: a new screen gets its entry.
    function went() {
      if (busy) return;
      const now = o.view();
      if (!h || !view || same(now, view)) { view = now; return; }
      if (o.passing && o.passing(view, now)) h.replaceState(entry(at, now), '');
      else {
        h.replaceState(entry(at, view, top()), '');
        at += 1;
        h.pushState(entry(at, now), '');
      }
      view = now;
    }
    function show(to) {
      busy = true;
      const end = () => {
        busy = false;
        view = o.view(); // it can be another screen: a valuation that is no longer on the device
        h.replaceState(entry(at, view, to.top), '');
        if (o.scroll) o.scroll.set(to.top);
      };
      const shown = o.show(to.view);
      if (shown && typeof shown.then === 'function') shown.then(end, end); else end();
    }
    function arrived(e) {
      const to = e.state;
      if (then) { const f = then; then = null; f(); return; }
      if (!to || to.app !== APP) return;
      const from = at;
      if (to.n > from) { at = to.n; show(to); return; }
      if (o.close()) { move(from - to.n); return; }
      if (to.n === 0) {
        if (same(o.view(), o.home)) { at = 0; h.back(); return; }
        // Opened on a step: the list of valuations takes the place of the first screen.
        move(1, () => { at = 1; show({ view: o.home, top: 0 }); });
        return;
      }
      at = to.n;
      show(to);
    }
    // The Back button of the Android app: true when there was something to close or to go back to.
    function back() {
      if (o.close()) return true;
      if (!h || same(o.view(), o.home)) return false;
      h.back();
      return true;
    }
    return { start, went, back, last };
  }
  return { create };
});
