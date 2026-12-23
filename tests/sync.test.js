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
// The union of the changes made on the phone and on the computer (src/js/sync.js): differences by path, items of a list by
// their id, a merge of three versions (the common one and the two that follow), pictures apart from the rest.
const test = require('node:test');
const assert = require('node:assert/strict');
const Sync = require('../src/js/sync.js');
const DEFAULT_STATE = require('../src/js/data.js');

const copy = (x) => JSON.parse(JSON.stringify(x));
const picture = (n, size) => 'data:image/jpeg;base64,' + String(n).padEnd(size || 6000, 'QUJD');
function base() {
  const s = copy(DEFAULT_STATE);
  s.meta.id = 'vtest12345';
  s.subject.rooms.forEach((r, i) => { r.id = 'r' + (i + 1); });
  s.photos = ['a', 'b', 'c'].map((k) => ({ id: 'p' + k, dataUrl: picture(k), caption: 'Foto ' + k, cover: k === 'a' }));
  s.attachments = [{ id: 'att1', kind: 'plan', title: 'Pianta', dataUrl: picture('plan') }];
  s.checks = [{ topic: 'title', status: 'ok', note: '' }, { topic: 'energy', status: 'missing', note: '' }];
  return s;
}
const change = (s, fn) => { const c = copy(s); fn(c); return c; };

// Random edits with a fixed seed, on the parts that people really change.
function random(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function edit(s, rnd, tag) {
  const pick = (l) => l[Math.floor(rnd() * l.length)];
  const lists = [['photos', () => ({ id: 'p' + tag + Math.floor(rnd() * 1e9).toString(36), dataUrl: picture(tag + rnd()), caption: tag, cover: false })],
    ['comparables', () => ({ id: 'C' + tag + Math.floor(rnd() * 1e9).toString(36), address: tag, price: Math.floor(rnd() * 1e6), ratings: { loc: 1 } })],
    ['customSections', () => ({ id: 'cs' + tag + Math.floor(rnd() * 1e9).toString(36), title: { it: tag }, body: {}, enabled: true })]];
  const todo = [
    () => { s.subject[pick(['address', 'zone', 'notes', 'floorDoor'])] = tag + rnd(); },
    () => { s.subject[pick(['floor', 'bedrooms', 'bathrooms', 'terraceM2'])] = pick([null, 0, 1, 2, 7.5]); },
    () => { s.texts[pick(['summary', 'letter', 'scope'])] = pick([{ it: tag + rnd() }, { it: 'x', en: tag }, tag]); },
    () => { delete s.subject[pick(['pool', 'garden', 'gas'])]; },
    () => { s.settings.annex[pick(['parking', 'storage'])] = Math.floor(rnd() * 30000); },
    () => { s.approaches = s.approaches || {}; s.approaches[pick(['income', 'cost'])] = { on: rnd() > 0.5, unitCost: rnd() }; },
    () => { const [k, make] = pick(lists); s[k].splice(Math.floor(rnd() * (s[k].length + 1)), 0, make()); },
    () => { const [k] = pick(lists); if (s[k].length > 1) s[k].splice(Math.floor(rnd() * s[k].length), 1); },
    () => { const [k] = pick(lists); if (s[k].length > 1) s[k].push(...s[k].splice(Math.floor(rnd() * s[k].length), 1)); },
    () => { const p = pick(s.photos); if (p) p.caption = pick([tag + rnd(), { it: tag }, '']); },
    () => { const c = pick(s.comparables); if (c) { c.price = Math.floor(rnd() * 1e6); c.include = rnd() > 0.5; } },
    () => { s.subject.rooms = rnd() > 0.5 ? s.subject.rooms.concat({ id: 'r' + tag + Math.floor(rnd() * 1e9).toString(36), name: { it: tag }, m2: rnd() }) : s.subject.rooms.slice(1); },
    () => { const r = pick(s.subject.rooms); if (r) r.m2 = Math.round(rnd() * 300) / 10; },
    () => { s.market.series = s.market.series.slice(0, 3).concat({ m: '2027-01', v: rnd() }); },
    () => { s.subject.pois = pick([[], [{ name: { it: tag }, lat: 1, lon: 2 }]]); },
    () => { const c = pick(s.checks); if (c) c.status = pick(['ok', 'missing', 'na']); },
    () => { s.meta.advisor.signature = pick([null, picture('sign' + tag)]); },
  ];
  for (let n = 1 + Math.floor(rnd() * 8); n > 0; n--) pick(todo)();
  return s;
}

test('sync: a difference, once applied, gives the other version (400 random pairs)', () => {
  for (let i = 0; i < 400; i++) {
    const rnd = random(i);
    const a = edit(base(), rnd, 'a'); const b = edit(edit(copy(a), rnd, 'b'), rnd, 'c');
    const before = JSON.stringify(a);
    const ops = JSON.parse(JSON.stringify(Sync.diff(a, b)));
    assert.deepEqual(Sync.patch(a, ops), b, `seed ${i}`);
    assert.equal(JSON.stringify(a), before, 'the first version is not touched');
    assert.deepEqual(Sync.diff(b, copy(b)), [], 'no difference between equal versions');
  }
});

test('sync: a difference says only what changed', () => {
  const a = base();
  const b = change(a, (s) => { s.subject.floor = 5; s.photos[1].caption = 'Cucina'; s.photos.push({ id: 'pd', dataUrl: picture('d'), caption: '', cover: false }); delete s.subject.pool; });
  assert.deepEqual(Sync.diff(a, b), [
    [['subject', 'floor'], 5], [['subject', 'pool']], [['photos', ['pb'], 'caption'], 'Cucina'], [['photos', ['pd']], b.photos[3]],
  ]);
  const p = Sync.patch(a, Sync.diff(a, b));
  assert.equal(p.comparables, a.comparables, 'the parts that did not change are the same object');
  assert.equal(p.photos[0], a.photos[0]);
});

test('sync: the changes of the phone and of the computer are all kept', () => {
  const b = base();
  const phone = change(b, (s) => {
    s.subject.rooms[0].m2 = 12.4; s.subject.rooms.push({ id: 'rnew', name: { it: 'Lavanderia' }, m2: 3 }); s.subject.notes = 'Infissi nuovi';
    s.photos.push({ id: 'pphone', dataUrl: picture('phone'), caption: 'Bagno', cover: false }); s.photos[0].caption = 'Facciata';
  });
  const pc = change(b, (s) => {
    s.subject.rooms[1].m2 = 20; s.texts.summary = { it: 'Testo' }; s.comparables[2].price = 1; s.photos.splice(1, 1);
    s.photos.push({ id: 'ppc', dataUrl: picture('pc'), caption: '', cover: false }); s.checks[1].status = 'ok';
  });
  for (const prefer of ['mine', 'theirs']) {
    const m = Sync.merge(b, phone, pc, { prefer });
    assert.deepEqual(m.conflicts, []);
    assert.equal(m.state.subject.rooms[0].m2, 12.4); assert.equal(m.state.subject.rooms[1].m2, 20); assert.equal(m.state.subject.rooms.at(-1).id, 'rnew');
    assert.equal(m.state.subject.notes, 'Infissi nuovi'); assert.equal(m.state.texts.summary.it, 'Testo'); assert.equal(m.state.comparables[2].price, 1);
    assert.deepEqual(m.state.photos.map((p) => p.id).sort(), ['pa', 'pc', 'ppc', 'pphone']); assert.equal(m.state.photos[0].caption, 'Facciata');
    assert.equal(m.state.checks[1].status, 'ok');
  }
});

test('sync: the same field changed on both sides: one wins and the other value is reported', () => {
  const b = base();
  const mine = change(b, (s) => { s.subject.floor = 4; s.subject.zone = 'uguale'; });
  const theirs = change(b, (s) => { s.subject.floor = 5; s.subject.zone = 'uguale'; });
  const m = Sync.merge(b, mine, theirs, { prefer: 'mine' });
  assert.equal(m.state.subject.floor, 4); assert.equal(m.state.subject.zone, 'uguale');
  assert.deepEqual(m.conflicts, [{ path: ['subject', 'floor'], mine: 4, theirs: 5, kept: 'mine' }]);
  const t = Sync.merge(b, mine, theirs, { prefer: 'theirs' });
  assert.equal(t.state.subject.floor, 5); assert.equal(t.conflicts[0].kept, 'theirs');
});

test('sync: a part replaced on one side and edited inside on the other is one conflict, never a mix', () => {
  const b = change(base(), (s) => { s.texts.summary = { it: 'Uno', en: 'One' }; });
  const mine = change(b, (s) => { s.texts.summary = 'Testo unico'; });
  const theirs = change(b, (s) => { s.texts.summary.en = 'Two'; });
  assert.equal(Sync.merge(b, mine, theirs, { prefer: 'mine' }).state.texts.summary, 'Testo unico');
  assert.deepEqual(Sync.merge(b, mine, theirs, { prefer: 'theirs' }).state.texts.summary, { it: 'Uno', en: 'Two' });
  assert.equal(Sync.merge(b, mine, theirs, { prefer: 'theirs' }).conflicts.length, 1);
});

test('sync: an item deleted on one side and edited on the other stays with its edit', () => {
  const b = base();
  const mine = change(b, (s) => { s.photos.splice(1, 1); s.comparables.splice(0, 1); });
  const theirs = change(b, (s) => { s.photos[1].caption = 'Soggiorno'; });
  for (const prefer of ['mine', 'theirs']) {
    const m = Sync.merge(b, mine, theirs, { prefer });
    assert.deepEqual(m.state.photos.map((p) => p.caption), ['Foto a', 'Soggiorno', 'Foto c']);
    assert.equal(m.state.comparables.length, b.comparables.length - 1, 'a deletion alone is a deletion');
    assert.deepEqual(m.conflicts.map((c) => [c.path, c.kept]), [[['photos', ['pb']], 'theirs']]);
  }
});

test('sync: two new items with the same id are both kept', () => {
  const b = base();
  const add = (address) => change(b, (s) => { s.comparables.push({ id: 'T10', address, price: 1 }); });
  const m = Sync.merge(b, add('Via del telefono'), add('Via del computer'), { prefer: 'theirs' });
  assert.deepEqual(m.state.comparables.slice(-2).map((c) => [c.id, c.address]).sort(), [['T10', 'Via del computer'], ['T11', 'Via del telefono']]);
  assert.deepEqual(m.conflicts, [], 'nothing is lost: nothing to report');
  const same = Sync.merge(b, add('Via Roma'), add('Via Roma'), { prefer: 'mine' });
  assert.equal(same.state.comparables.length, b.comparables.length + 1, 'the same item is one item');
});

test('sync: the order given on one side stays, with the items that the other side added', () => {
  const b = base();
  const mine = change(b, (s) => { s.photos.reverse(); });
  const theirs = change(b, (s) => { s.photos.splice(1, 0, { id: 'px', dataUrl: picture('x'), caption: '', cover: false }); });
  const ids = Sync.merge(b, mine, theirs, { prefer: 'mine' }).state.photos.map((p) => p.id);
  assert.deepEqual(ids.filter((x) => x !== 'px'), ['pc', 'pb', 'pa']);
  assert.ok(ids.includes('px'));
});

test('sync: without a common version the two are joined', () => {
  const b = base();
  const mine = change(b, (s) => { s.photos = [s.photos[0], { id: 'pm', dataUrl: picture('m'), caption: '', cover: false }]; s.subject.floor = 9; });
  const m = Sync.merge(null, mine, b, { prefer: 'mine' });
  assert.deepEqual(m.state.photos.map((p) => p.id).sort(), ['pa', 'pb', 'pc', 'pm']);
  assert.equal(m.state.subject.floor, 9);
  assert.deepEqual(m.conflicts.map((c) => c.path), [['subject', 'floor']]);
});

test('sync: merges of random changes keep everything that does not collide (300 cases)', () => {
  for (let i = 0; i < 300; i++) {
    const b = edit(base(), random(i), 'z');
    const mine = edit(copy(b), random(1000 + i), 'm'); const theirs = edit(copy(b), random(5000 + i), 't');
    assert.deepEqual(Sync.merge(b, mine, b, {}).state, mine); assert.deepEqual(Sync.merge(b, b, theirs, {}).state, theirs); assert.deepEqual(Sync.merge(b, mine, copy(mine), {}).state, mine);
    const m = Sync.merge(b, mine, theirs, { prefer: 'mine' });
    const hit = m.conflicts.map((c) => JSON.stringify(c.path));
    const clash = (path) => hit.some((h) => { const p = JSON.stringify(path); const inside = (x, y) => y === x || y.startsWith(x.slice(0, -1) + ','); return inside(h, p) || inside(p, h); });
    const value = (s, path) => path.reduce((n, seg) => (n == null ? undefined : Array.isArray(seg) ? n.find((x) => (x.id || x.topic) === seg[0]) : n[seg]), s);
    for (const side of [mine, theirs]) {
      for (const op of Sync.diff(b, side)) {
        if (clash(op[0]) || (Array.isArray(op[0].at(-1)) && !op[0].at(-1).length)) continue; // a reported collision, an order
        const now = value(m.state, op[0]);
        if (op.length === 1) assert.equal(now, undefined, `seed ${i}: ${JSON.stringify(op[0])} was deleted`);
        else if (Array.isArray(op[0].at(-1))) assert.equal(now && now.id, op[1].id, `seed ${i}: ${JSON.stringify(op[0])} was added`);
        else assert.deepEqual(now, op[1], `seed ${i}: ${JSON.stringify(op[0])}`);
      }
    }
    for (const k of ['photos', 'comparables', 'customSections', 'attachments']) { const ids = m.state[k].map((x) => x.id); assert.equal(new Set(ids).size, ids.length, `seed ${i}: ids of ${k}`); }
  }
});

test('sync: a message cannot reach the prototype of the objects or the places of an array', () => {
  const s = base();
  for (const path of [['__proto__', 'x'], ['subject', 'constructor'], ['prototype'], ['photos', '0', 'caption'], ['photos', ['a', 'b']], [], ['subject', 3], 'subject']) {
    assert.throws(() => Sync.patch(s, [[path, 1]]), /not a valid change/, JSON.stringify(path));
  }
  assert.throws(() => Sync.patch(s, 'x'), /not a valid change/);
  assert.throws(() => Sync.patch(s, [[['photos', ['pz']], { id: 'other' }]]), /not a valid change/, 'an item goes under its own id');
  assert.equal({}.x, undefined);
  assert.deepEqual(Sync.patch(s, [[['photos', ['gone'], 'caption'], 'x'], [['photos', ['gone']]]]).photos, s.photos, 'a change of an item that is no longer there does nothing');
});

test('sync: pictures and files travel apart from the rest', () => {
  const s = base();
  s.photos.push({ id: 'pd', dataUrl: s.photos[0].dataUrl, caption: 'La stessa', cover: false }, { id: 'pe', dataUrl: 'data:image/png;base64,AAAA', caption: 'asset:abc-12', cover: false });
  const { state, assets } = Sync.slim(s);
  assert.equal(assets.size, 4, 'three photos and the plan; the same picture once, a tiny one stays inside');
  assert.ok(JSON.stringify(state).length < JSON.stringify(DEFAULT_STATE).length + 3000);
  assert.deepEqual(Sync.assetsOf(state).sort(), [...assets.keys()].sort());
  assert.deepEqual(Sync.fat(state, (id) => assets.get(id)), s);
  assert.equal(Sync.assetId(s.photos[1].dataUrl), state.photos[1].dataUrl);
  assert.notEqual(Sync.assetId(picture('a')), Sync.assetId(picture('b')));
  assert.throws(() => Sync.fat(state, () => null), /missing/);
  const gone = new Set([state.photos[1].dataUrl, state.attachments[0].dataUrl]);
  const less = Sync.without(Object.assign({}, state, { brand: Object.assign({}, state.brand, { logoLight: state.photos[1].dataUrl }) }), gone);
  assert.deepEqual(less.photos.map((p) => p.id), ['pa', 'pc', 'pd', 'pe'], 'an item whose picture is gone goes with it');
  assert.deepEqual(less.attachments, []); assert.equal(less.brand.logoLight, null);
  const again = Sync.slim(s);
  assert.deepEqual(Sync.diff(state, again.state), []);
});
