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
/* Sync — one valuation open in two places (link.js): what changed, and the union of the changes. No DOM.
 *
 * A change is [path, value] (the value at that path is now this one) or [path] (deleted). A path is a list of steps: a text is
 * the key of an object; ['p1'] is the item with that id (or topic) in a list; [] is the order of a list, whose value is the
 * list of its ids. A list whose items have no id is one value.
 *
 * diff(a, b) gives the changes from a to b; patch(a, changes) applies them and never touches a (the result shares with it the
 * parts that did not change); merge(base, mine, theirs, { prefer }) joins two versions that started from the same one.
 * slim(state) takes the pictures and the files out, each under an id that comes from its content; fat(state, get) puts them back. */
(function (root, factory) {
  const mod = factory();
  if (typeof module === 'object' && module.exports) module.exports = mod;
  else root.Sync = mod;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
  const FORBIDDEN = ['__proto__', 'constructor', 'prototype'];
  const KEYS = ['id', 'topic'];

  function copy(x) {
    if (Array.isArray(x)) return x.map(copy);
    if (!isObj(x)) return x === undefined ? null : x;
    const o = {};
    Object.keys(x).forEach((k) => { if (x[k] !== undefined) o[k] = copy(x[k]); });
    return o;
  }
  function same(a, b) {
    if (a === b) return true;
    if (Array.isArray(a)) return Array.isArray(b) && a.length === b.length && a.every((x, i) => same(x, b[i]));
    if (!isObj(a) || !isObj(b)) return false;
    const keys = (o) => Object.keys(o).filter((k) => o[k] !== undefined);
    const ka = keys(a);
    return ka.length === keys(b).length && ka.every((k) => b[k] !== undefined && same(a[k], b[k]));
  }

  // ---------- lists whose items have an id ----------
  const keyed = (list, k) => { const seen = new Set(); return list.every((x) => isObj(x) && typeof x[k] === 'string' && x[k] !== '' && !seen.has(x[k]) && seen.add(x[k])); };
  const keyFor = (a, b) => KEYS.find((k) => keyed(a, k) && keyed(b, k));
  const find = (list, id) => { const k = KEYS.find((n) => list.some((x) => isObj(x) && x[n] === id)); return k ? list.findIndex((x) => isObj(x) && x[k] === id) : -1; };
  const idOf = (x) => (isObj(x) ? KEYS.map((k) => x[k]).find((v) => typeof v === 'string' && v !== '') : undefined);
  // The items in the given order; an item that the order does not name stays after the one it follows now.
  function reorder(list, order) {
    const rank = new Map(order.map((id, i) => [id, i]));
    const at = (x) => rank.get(idOf(x));
    const out = list.filter((x) => at(x) !== undefined).sort((x, y) => at(x) - at(y));
    list.forEach((x, i) => { if (at(x) === undefined) out.splice(i ? out.indexOf(list[i - 1]) + 1 : 0, 0, x); });
    return out;
  }

  // ---------- changes ----------
  function diff(a, b) {
    const ops = [];
    walk(ops, [], a, b);
    return ops;
  }
  function walk(ops, path, a, b) {
    if (a === b) return;
    if (isObj(a) && isObj(b)) {
      Object.keys(a).forEach((k) => { if (a[k] !== undefined && b[k] === undefined) ops.push([path.concat(k)]); else if (a[k] !== undefined) walk(ops, path.concat(k), a[k], b[k]); });
      Object.keys(b).forEach((k) => { if (a[k] === undefined && b[k] !== undefined) add(ops, path.concat(k), b[k]); });
      return;
    }
    const k = Array.isArray(a) && Array.isArray(b) ? keyFor(a, b) : null;
    if (k) { items(ops, path, a, b, k); return; }
    if (!same(a, b)) ops.push([path, copy(b)]);
  }
  // A part that was not there: its inner parts one by one, so that two sides that add it do not hide each other.
  function add(ops, path, v) {
    if (isObj(v) && Object.keys(v).some((k) => v[k] !== undefined)) walk(ops, path, {}, v);
    else if (Array.isArray(v) && v.length && keyFor(v, v)) items(ops, path, [], v, keyFor(v, v));
    else ops.push([path, copy(v)]);
  }
  function items(ops, path, a, b, k) {
    const old = new Map(a.map((x) => [x[k], x]));
    const now = new Set(b.map((x) => x[k]));
    a.forEach((x) => { if (!now.has(x[k])) ops.push([path.concat([[x[k]]])]); });
    b.forEach((x) => { const step = path.concat([[x[k]]]); if (old.has(x[k])) walk(ops, step, old.get(x[k]), x); else ops.push([step, copy(x)]); });
    const order = b.map((x) => x[k]);
    const alone = a.map((x) => x[k]).filter((id) => now.has(id)).concat(order.filter((id) => !old.has(id))); // what the changes above give
    if (alone.some((id, i) => id !== order[i])) ops.push([path.concat([[]]), order]);
  }

  const bad = () => { throw new Error('Sync: not a valid change'); };
  function check(ops) {
    if (!Array.isArray(ops)) bad();
    ops.forEach((op) => {
      if (!Array.isArray(op) || op.length < 1 || op.length > 2 || !Array.isArray(op[0]) || !op[0].length) bad();
      const [path, value] = op;
      path.forEach((s, i) => {
        if (typeof s === 'string') { if (FORBIDDEN.includes(s) || /^\d+$/.test(s) && i > 0 && Array.isArray(path[i - 1]) && !path[i - 1].length) bad(); return; }
        if (!Array.isArray(s) || s.length > 1 || (s.length === 1 && (typeof s[0] !== 'string' || !s[0])) || i === 0) bad();
        if (!s.length && (i !== path.length - 1 || !Array.isArray(value) || !value.every((x) => typeof x === 'string'))) bad();
      });
      const end = path[path.length - 1];
      if (op.length === 2 && Array.isArray(end) && end.length && idOf(value) !== end[0] && !(isObj(value) && KEYS.some((k) => value[k] === end[0]))) bad();
    });
  }
  function patch(state, ops) {
    check(ops);
    const own = new Set(); // made here: can change in place
    const mine = (x) => { if (own.has(x)) return x; const c = Array.isArray(x) ? x.slice() : Object.assign({}, x); own.add(c); return c; };
    const root = mine(state || {});
    ops.forEach((op) => {
      const path = op[0];
      const gone = op.length === 1;
      let node = root;
      for (let i = 0; i < path.length - 1; i++) {
        const step = path[i];
        const item = Array.isArray(step);
        if (Array.isArray(node) !== item) { if (Array.isArray(node)) bad(); return; }
        const at = item ? find(node, step[0]) : step;
        let next = item ? node[at] : node[at];
        const list = Array.isArray(path[i + 1]);
        if (next === undefined || next === null) { if (gone || item) return; next = list ? [] : {}; }
        if (typeof next !== 'object') return;
        next = mine(next);
        node[at] = next;
        node = next;
      }
      const end = path[path.length - 1];
      if (!Array.isArray(end)) {
        if (Array.isArray(node)) bad();
        if (gone) delete node[end]; else node[end] = op[1];
        return;
      }
      if (!Array.isArray(node)) return;
      if (!end.length) { const sorted = reorder(node, op[1]); node.splice(0, node.length, ...sorted); return; }
      const at = find(node, end[0]);
      if (gone) { if (at >= 0) node.splice(at, 1); } else if (at >= 0) node[at] = op[1]; else node.push(op[1]);
    });
    return root;
  }

  // ---------- union ----------
  const name = (path) => JSON.stringify(path);
  const isItem = (path) => { const end = path[path.length - 1]; return Array.isArray(end) && end.length === 1; };
  const isOrder = (path) => { const end = path[path.length - 1]; return Array.isArray(end) && !end.length; };
  function valueAt(state, path) {
    let n = state;
    for (const s of path) {
      if (n === undefined || n === null) return undefined;
      n = Array.isArray(s) ? (Array.isArray(n) ? n[find(n, s[0])] : undefined) : n[s];
    }
    return n;
  }
  function freshId(id, used) {
    const m = /^(.*?)(\d+)$/.exec(id);
    let n = m ? Number(m[2]) : 1;
    let next;
    do { n += 1; next = m ? m[1] + n : `${id}-${n}`; } while (used.has(next));
    return next;
  }
  // { state, conflicts }. A conflict is a value changed on both sides in two ways: the one of the side in `prefer` stays, and
  // an item deleted on one side and changed on the other stays with its change. Two new items with one id are both kept.
  function merge(base, mine, theirs, o) {
    const from = base || {};
    const prefer = o && o.prefer === 'theirs' ? 'theirs' : 'mine';
    const ops = { mine: diff(from, mine), theirs: diff(from, theirs) };
    const conflicts = [];
    const drop = { mine: new Set(), theirs: new Set() };
    const byPath = { mine: new Map(ops.mine.map((op) => [name(op[0]), op])), theirs: new Map(ops.theirs.map((op) => [name(op[0]), op])) };
    const report = (path, kept) => conflicts.push({ path, mine: valueAt(mine, path), theirs: valueAt(theirs, path), kept });

    // The same place on both sides.
    ops.mine.forEach((op) => {
      const other = byPath.theirs.get(name(op[0]));
      if (!other || (op.length === other.length && same(op[1], other[1]))) return;
      const path = op[0];
      const loser = prefer === 'mine' ? 'theirs' : 'mine';
      if (isOrder(path)) { drop[loser].add(prefer === 'mine' ? other : op); return; }
      if (op.length !== other.length) { const kept = op.length === 2 ? 'mine' : 'theirs'; drop[kept === 'mine' ? 'theirs' : 'mine'].add(kept === 'mine' ? other : op); report(path, kept); return; }
      if (isItem(path)) { rename(loser, prefer === 'mine' ? other : op); return; }
      drop[loser].add(prefer === 'mine' ? other : op);
      report(path, prefer);
    });
    // One side deleted or replaced a part that the other changed inside.
    [['mine', 'theirs'], ['theirs', 'mine']].forEach(([outer, inner]) => {
      const seen = new Map();
      ops[inner].forEach((op) => {
        for (let n = 1; n < op[0].length; n++) {
          const up = byPath[outer].get(name(op[0].slice(0, n)));
          if (up) { seen.set(up, (seen.get(up) || []).concat([op])); break; }
        }
      });
      seen.forEach((within, up) => {
        const kept = up.length === 1 || prefer === inner ? inner : outer;
        if (kept === inner) drop[outer].add(up); else within.forEach((op) => drop[outer === 'mine' ? 'theirs' : 'mine'].add(op));
        report(up[0], kept);
      });
    });
    // A new item takes another id when the other side gave the same one to something else.
    function rename(side, op) {
      const list = op[0].slice(0, -1);
      const used = new Set();
      [from, mine, theirs].forEach((s) => (valueAt(s, list) || []).forEach((x) => used.add(idOf(x))));
      ops[side].forEach((x) => { if (isItem(x[0]) && x.length === 2) used.add(idOf(x[1])); });
      const old = op[0][op[0].length - 1][0];
      const id = freshId(old, used);
      const k = KEYS.find((n) => op[1][n] === old);
      ops[side] = ops[side].map((x) => {
        if (x === op) return [list.concat([[id]]), Object.assign({}, op[1], { [k]: id })];
        if (isOrder(x[0]) && name(x[0].slice(0, -1)) === name(list)) return [x[0], x[1].map((v) => (v === old ? id : v))];
        return x;
      });
    }

    const left = (side) => ops[side].filter((op) => !drop[side].has(op));
    const first = prefer === 'mine' ? 'theirs' : 'mine';
    // The orders come last: they place the items of both sides.
    const all = left(first).concat(left(prefer));
    const state = patch(from, all.filter((op) => !isOrder(op[0])).concat(all.filter((op) => isOrder(op[0]))));
    return { state, conflicts };
  }

  // ---------- pictures and files ----------
  const LARGE = 4096;
  const MARK = '\uE000'; // a character for private use: no text of a valuation starts with it
  const ASSET = /^\uE000[0-9a-z]+-[0-9a-z]+$/;
  // Two 32-bit mixes over the text (cyrb53): a name for the content, not a protection. The boxes of sealed.js protect it.
  function assetId(text) {
    let h1 = 0xDEADBEEF;
    let h2 = 0x41C6CE57;
    for (let i = 0; i < text.length; i++) {
      const c = text.charCodeAt(i);
      h1 = Math.imul(h1 ^ c, 2654435761);
      h2 = Math.imul(h2 ^ c, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return `${MARK}${(h2 >>> 0).toString(36)}${(h1 >>> 0).toString(36)}-${text.length.toString(36)}`;
  }
  // `known` (a Map text → id) spares the reading of the pictures already seen.
  function slim(state, known) {
    const assets = new Map();
    const out = (x) => {
      if (typeof x === 'string') {
        if (x.length <= LARGE || !x.startsWith('data:')) return x;
        const id = (known && known.get(x)) || assetId(x);
        if (known) known.set(x, id);
        assets.set(id, x);
        return id;
      }
      if (Array.isArray(x)) return x.map(out);
      if (!isObj(x)) return x === undefined ? null : x;
      const o = {};
      Object.keys(x).forEach((k) => { if (x[k] !== undefined) o[k] = out(x[k]); });
      return o;
    };
    return { state: out(state), assets };
  }
  function assetsOf(value) {
    const ids = new Set();
    const look = (x) => { if (typeof x === 'string') { if (ASSET.test(x)) ids.add(x); } else if (Array.isArray(x)) x.forEach(look); else if (isObj(x)) Object.keys(x).forEach((k) => look(x[k])); };
    look(value);
    return [...ids];
  }
  function fat(state, get) {
    const back = (x) => {
      if (typeof x === 'string') {
        if (!ASSET.test(x)) return x;
        const v = get(x);
        if (typeof v !== 'string') throw new Error(`Sync: the picture ${x.slice(1)} is missing`);
        return v;
      }
      if (Array.isArray(x)) return x.map(back);
      if (!isObj(x)) return x;
      const o = {};
      Object.keys(x).forEach((k) => { o[k] = back(x[k]); });
      return o;
    };
    return back(state);
  }
  // Without the pictures in `gone`: the item of a list that has one goes with it, another place is empty.
  function without(state, gone) {
    const lost = (x) => typeof x === 'string' && gone.has(x);
    const out = (x) => {
      if (Array.isArray(x)) return x.filter((v) => !lost(v) && !(isObj(v) && Object.keys(v).some((k) => lost(v[k])))).map(out);
      if (!isObj(x)) return lost(x) ? null : x;
      const o = {};
      Object.keys(x).forEach((k) => { o[k] = out(x[k]); });
      return o;
    };
    return out(state);
  }
  return { copy, same, diff, patch, merge, slim, fat, without, assetsOf, assetId };
});
