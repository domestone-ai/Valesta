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
// The phone and the computer on one valuation (src/js/link.js), without a network: the messages pass through a function that
// can lose them. Each side has a small editor: a state that changes in place, as in the app.
const test = require('node:test');
const assert = require('node:assert/strict');
const Sealed = require('../src/js/sealed.js');
const Sync = require('../src/js/sync.js');
const Wire = require('../src/js/wire.js');
const Link = require('../src/js/link.js');
const DEFAULT_STATE = require('../src/js/data.js');

const copy = (x) => JSON.parse(JSON.stringify(x));
const picture = (n) => 'data:image/jpeg;base64,' + String(n).padEnd(9000, 'QUJD');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// A good answer comes in milliseconds. The limit is for a computer that is busy with other work: it only says when a wait is without hope.
async function until(fn, what, ms) { for (const end = Date.now() + (ms || 20000); ;) { if (await fn()) return; if (Date.now() > end) assert.fail(`not in time: ${what}`); await sleep(5); } }
function valuation(id, address) {
  const s = copy(DEFAULT_STATE);
  s.meta.id = id; s.subject.address = address || 'Via Roma 1';
  s.subject.rooms.forEach((r, i) => { r.id = 'r' + i; });
  s.photos = ['a', 'b'].map((k) => ({ id: 'p' + k, dataUrl: picture(k), caption: k, cover: k === 'a' }));
  return s;
}

// The computer: an archive and the valuation open in the editor.
function computer(o) {
  const c = { archive: new Map(), copies: [], infos: [], open: 'v1', updated: new Map(), peers: [], key: Sealed.newKey() };
  const put = (s, at) => { c.archive.set(s.meta.id, s); c.updated.set(s.meta.id, at || Date.now()); };
  put(valuation('v1'));
  c.host = Link.host(Object.assign({ key: c.key, app: '1.2.0', name: 'Studio', hold: 60, current: () => c.open, title: (s) => s.subject.address,
    read: async (id) => (c.archive.has(id) ? { state: c.archive.get(id), updated: c.updated.get(id) } : null),
    write: async (id, state, info) => { put(state); c.infos.push(info); },
    keep: async (id, state) => { c.copies.push(copy(state)); },
    onPeers: (list) => { c.peers = list; } }, o));
  c.state = (id) => c.archive.get(id || 'v1');
  c.edit = (fn, id) => { fn(c.state(id)); c.updated.set(id || 'v1', Date.now()); c.host.changed(id || 'v1'); };
  c.put = put;
  return c;
}
// The phone. `net` = { lose: chance, off: true, slow: ms before a message fails } acts on the messages; `sent` counts them.
function phone(c, o) {
  const p = { state: null, status: {}, log: [], net: { lose: 0, off: false, rnd: Math.random }, sent: 0, bytes: 0, writes: 0, infos: [], memory: (o && o.memory) || new Map() };
  const send = async (bytes) => {
    p.bytes += bytes.length;
    p.sent += 1;
    await sleep(p.net.off && p.net.slow ? p.net.slow : p.net.rnd() * 2);
    if (p.net.off || p.net.rnd() < p.net.lose) throw new TypeError('Failed to fetch');
    const answer = await c.host.answer(bytes);
    if (p.net.off || p.net.mute || p.net.rnd() < p.net.lose) throw new TypeError('Failed to fetch');
    return answer;
  };
  p.guest = Link.guest(Object.assign({ key: c.key, app: '1.2.0', me: { id: 'guest1', name: 'S24' }, send, pace: { settle: 5, retry: [5, 10, 20], slow: 60 },
    read: () => p.state, write: (state, info) => { p.state = state; p.writes += 1; p.infos.push(info); }, onStatus: (s) => { p.status = s; p.log.push(s.phase); },
    store: { load: async (id) => p.memory.get(id) || null, save: async (id, rec) => { p.memory.set(id, rec); }, done: async (id) => { p.memory.delete(id); } } }, o));
  p.edit = (fn) => { fn(p.state); p.guest.changed(); };
  return p;
}
const on = (p) => until(() => p.status.phase === 'on', 'connected');
const equal = (c, p, id) => until(() => Sync.same(c.state(id), p.state) && p.status.phase === 'on' && !p.status.sending, 'the same valuation on both sides');

test('link: the phone opens the valuation of the computer, with its pictures', async (t) => {
  const c = computer(); const p = phone(c); t.after(() => { p.guest.stop(); c.host.stop(); });
  p.guest.start();
  await on(p);
  assert.deepEqual(p.state, c.state());
  assert.notEqual(p.state, c.state());
  assert.equal(p.status.computer, 'Studio'); assert.equal(p.status.title, 'Via Roma 1');
  assert.ok(p.log.includes('connecting') && p.log.includes('loading'));
  assert.deepEqual(c.peers.map((x) => [x.name, x.on]), [['S24', true]]);
});

test('link: a change of the phone reaches the computer, a change of the computer reaches the phone', async (t) => {
  const c = computer(); const p = phone(c); t.after(() => { p.guest.stop(); c.host.stop(); });
  p.guest.start(); await on(p);
  p.edit((s) => { s.subject.floor = 7; s.photos.push({ id: 'new', dataUrl: picture('new'), caption: 'Bagno', cover: false }); });
  await until(() => c.state().subject.floor === 7 && c.state().photos.length === 3, 'the change of the phone');
  assert.equal(c.state().photos[2].dataUrl, picture('new'));
  assert.equal(c.infos.at(-1).from, 'S24');
  c.edit((s) => { s.subject.zone = 'Centro'; s.photos.push({ id: 'pc', dataUrl: picture('pc'), caption: '', cover: false }); });
  await until(() => p.state.subject.zone === 'Centro' && p.state.photos.length === 4, 'the change of the computer');
  assert.equal(p.state.photos[3].dataUrl, picture('pc'));
  await equal(c, p);
});

test('link: a picture passes once; then only what changed', async (t) => {
  const c = computer(); const p = phone(c); t.after(() => { p.guest.stop(); c.host.stop(); });
  p.guest.start(); await on(p);
  p.edit((s) => { s.photos.push({ id: 'new', dataUrl: picture('new'), caption: '', cover: false }); });
  await equal(c, p);
  p.bytes = 0;
  p.edit((s) => { s.photos[2].caption = 'Cucina'; });
  await equal(c, p);
  assert.ok(p.bytes < 1500, `${p.bytes} bytes for a caption`);
  const writes = p.writes;
  await sleep(200);
  assert.equal(p.writes, writes, 'nothing is written on the phone when nothing changes');
  assert.ok(p.bytes < 4000, 'a quiet link is quiet');
});

test('link: a network that loses messages loses no change and doubles none', async (t) => {
  let a = 7; const rnd = () => { a = (a * 1103515245 + 12345) % 2147483648; return a / 2147483648; };
  const c = computer(); const p = phone(c); t.after(() => { p.guest.stop(); c.host.stop(); });
  p.net.rnd = rnd; p.net.lose = 0.25;
  p.guest.start(); await until(() => p.state, 'open', 8000);
  for (let i = 0; i < 40; i++) {
    p.edit((s) => { s.photos.push({ id: 'phone' + i, dataUrl: picture('phone' + i), caption: 'p' + i, cover: false }); s.subject.notes = 'nota ' + i; });
    if (i % 2) c.edit((s) => { s.comparables.push({ id: 'pc' + i, price: i }); s.texts.summary = { it: 'testo ' + i }; });
    await sleep(rnd() * 12);
  }
  p.net.lose = 0;
  await equal(c, p);
  assert.equal(c.state().photos.length, 42); assert.equal(c.state().comparables.length, 9 + 20);
  assert.equal(c.state().subject.notes, 'nota 39'); assert.equal(c.state().texts.summary.it, 'testo 39');
});

test('link: without a connection the phone keeps its changes, says so, and sends them later', async (t) => {
  const c = computer(); const p = phone(c); t.after(() => { p.guest.stop(); c.host.stop(); });
  p.guest.start(); await on(p);
  p.net.off = true;
  p.edit((s) => { s.subject.floor = 9; s.photos.push({ id: 'x1', dataUrl: picture('x1'), caption: '', cover: false }, { id: 'x2', dataUrl: picture('x2'), caption: '', cover: false }); });
  await until(() => p.status.phase === 'lost', 'the phone knows that the connection is lost');
  assert.equal(p.status.sending, 2, 'two photos wait');
  await until(() => p.memory.has('v1'), 'the changes are kept');
  assert.equal(c.state().subject.floor, 3);
  p.net.off = false;
  p.guest.retry();
  await equal(c, p);
  assert.equal(c.state().photos.length, 4);
  await until(() => !p.memory.has('v1'), 'nothing stays on the phone');
});

// The camera is over the page, or another app: the phone takes the network away from what is not in sight.
test('link: out of sight the phone tells no lost connection and tries nothing; in sight again it goes on at once', async (t) => {
  const c = computer(); const p = phone(c); t.after(() => { p.guest.stop(); c.host.stop(); });
  p.guest.start(); await on(p);
  p.guest.sleep();
  p.net.off = true;
  await sleep(200); // longer than the wait for news
  const sent = p.sent;
  await sleep(200);
  assert.equal(p.sent, sent, 'no message leaves while nobody looks');
  assert.equal(p.status.phase, 'on');
  c.edit((s) => { s.subject.zone = 'Centro'; });
  p.edit((s) => { s.photos.push({ id: 'cam', dataUrl: picture('cam'), caption: 'Cucina', cover: false }); }); // the photo is there before the page is in sight
  p.net.off = false;
  p.guest.wake();
  await until(() => c.state().photos.length === 3 && p.state.subject.zone === 'Centro', 'the photo and the change of the computer');
  await equal(c, p);
  c.edit((s) => { s.subject.zone = 'Duomo'; });
  await until(() => p.state.subject.zone === 'Duomo', 'the phone hears the computer again');
  assert.ok(!p.log.includes('lost'), p.log.join(' '));
});

test('link: in sight again without the computer the phone says that it looks for it, then that the connection is lost', async (t) => {
  const c = computer(); const p = phone(c); t.after(() => { p.guest.stop(); c.host.stop(); });
  p.guest.start(); await on(p);
  p.guest.sleep();
  p.net.off = true;
  await sleep(200);
  p.log.length = 0;
  p.net.slow = 250;
  p.guest.wake();
  await until(() => p.status.phase === 'lost', 'lost');
  assert.deepEqual(p.log, ['connecting', 'lost']);
  p.net.off = false;
  await equal(c, p);
});

test('link: a page that goes out of sight while it is still connecting connects when it is in sight again', async (t) => {
  const c = computer(); const p = phone(c); t.after(() => { p.guest.stop(); c.host.stop(); });
  p.net.off = true; p.net.slow = 50;
  p.guest.start();
  p.guest.sleep();
  await sleep(200);
  assert.deepEqual(p.log, ['connecting']);
  p.net.off = false;
  p.guest.wake();
  await on(p);
  assert.deepEqual(p.state, c.state());
});

test('link: a phone page that restarts with changes not sent yet sends them', async (t) => {
  const c = computer(); const memory = new Map(); const p = phone(c, { memory }); t.after(() => { p.guest.stop(); c.host.stop(); });
  p.guest.start(); await on(p);
  p.net.off = true;
  p.edit((s) => { s.subject.notes = 'dal telefono'; s.photos.push({ id: 'x1', dataUrl: picture('x1'), caption: 'Tetto', cover: false }); });
  await until(() => memory.has('v1') && memory.get('v1').assets.size === 1, 'kept');
  p.guest.stop();
  c.edit((s) => { s.subject.zone = 'dal computer'; });
  const again = phone(c, { memory }); t.after(() => again.guest.stop());
  again.guest.start();
  await equal(c, again);
  assert.equal(c.state().subject.notes, 'dal telefono'); assert.equal(c.state().subject.zone, 'dal computer'); assert.equal(c.state().photos[2].caption, 'Tetto');
  assert.equal(c.copies.length, 0, 'no collision, no copy');
});

test('link: a phone that restarts before the answer to its last message arrives keeps its newest value', async (t) => {
  const c = computer(); const memory = new Map(); const p = phone(c, { memory }); t.after(() => { p.guest.stop(); c.host.stop(); });
  p.guest.start(); await on(p);
  p.net.mute = true; // the messages arrive, the answers do not
  p.edit((s) => { s.subject.notes = 'prima'; s.photos.push({ id: 'x1', dataUrl: 'data:image/png;base64,AAAA', caption: '', cover: false }); }); // small: it travels inside the message
  await until(() => c.state().subject.notes === 'prima' && c.state().photos.length === 3, 'the computer has the first value');
  p.edit((s) => { s.subject.notes = 'dopo'; s.photos.pop(); });
  await until(() => memory.has('v1') && memory.get('v1').state.subject.notes === 'dopo', 'kept');
  p.guest.stop(); p.net.off = true;
  await sleep(5);
  c.edit((s) => { s.subject.zone = 'altro'; });
  const again = phone(c, { memory }); t.after(() => again.guest.stop());
  again.net.mute = true; // also the first answers after the restart get lost
  again.guest.start(); await until(() => again.log.filter((x) => x === 'lost').length > 2, 'some attempts');
  again.net.mute = false; await equal(c, again);
  assert.equal(c.state().subject.notes, 'dopo'); assert.equal(c.state().subject.zone, 'altro'); assert.equal(c.state().photos.length, 2, 'the photo deleted on the phone stays deleted');
  assert.equal(c.copies.length, 0, 'no collision');
});

for (const restarted of [false, true]) {
  test(`link: a photo with a new caption on the phone, deleted on the computer${restarted ? ' that restarted' : ''}, does not block the link`, async (t) => {
    const c = computer(); const memory = new Map(); const p = phone(c, { memory }); t.after(() => { p.guest.stop(); c.host.stop(); });
    p.guest.start(); await on(p);
    p.net.off = true;
    p.edit((s) => { s.photos[1].caption = 'Cucina'; s.subject.floor = 6; });
    await until(() => memory.has('v1'), 'kept');
    p.guest.stop();
    c.edit((s) => { s.photos.splice(1, 1); });
    let there = c;
    if (restarted) { there = computer(); there.put(c.state()); t.after(() => there.host.stop()); }
    const again = phone(there, { memory }); t.after(() => again.guest.stop());
    again.guest.start(); await equal(there, again);
    assert.equal(there.state().subject.floor, 6);
    // the picture is still known when the computer did not restart: the photo stays, with the work done on it
    assert.deepEqual(there.state().photos.map((x) => x.caption), restarted ? ['a'] : ['a', 'Cucina']);
  });
}

test('link: two phones and the computer on the same valuation', async (t) => {
  const c = computer(); const p = phone(c); const q = phone(c, { me: { id: 'guest2', name: 'Tablet' } }); t.after(() => { p.guest.stop(); q.guest.stop(); c.host.stop(); });
  p.guest.start(); q.guest.start(); await on(p); await on(q);
  p.edit((s) => { s.photos.push({ id: 'p1', dataUrl: picture('p1'), caption: 'uno', cover: false }); });
  q.edit((s) => { s.photos.push({ id: 'q1', dataUrl: picture('q1'), caption: 'due', cover: false }); });
  await equal(c, p); await equal(c, q); await equal(c, p);
  assert.deepEqual(c.state().photos.map((x) => x.id).sort(), ['p1', 'pa', 'pb', 'q1']);
  assert.equal(c.peers.length, 2);
});

test('link: the changes of the other side wait while somebody types, and what is typed stays', async (t) => {
  let free = null; const pause = () => new Promise((r) => { free = r; });
  let typing = false;
  const c = computer({ ready: () => (typing ? pause() : null) }); const p = phone(c, { ready: () => (typing ? pause() : null) }); t.after(() => { p.guest.stop(); c.host.stop(); });
  p.guest.start(); await on(p);
  typing = true; free = null;
  p.edit((s) => { s.photos.push({ id: 'x1', dataUrl: picture('x1'), caption: '', cover: false }); });
  await until(() => free, 'the computer waits');
  c.state().subject.zone = 'sto scriv'; await sleep(20);
  assert.equal(c.state().photos.length, 2, 'not yet');
  c.edit((s) => { s.subject.zone = 'sto scrivendo'; });
  typing = false; free();
  await until(() => c.state().photos.length === 3, 'after the pause');
  assert.equal(c.state().subject.zone, 'sto scrivendo');
  await equal(c, p);
  typing = true; free = null;
  c.edit((s) => { s.subject.floor = 9; });
  await until(() => free, 'the phone waits');
  p.state.subject.notes = 'nota lunga'; assert.equal(p.state.subject.floor, 3);
  typing = false; free();
  await until(() => p.state.subject.floor === 9, 'after the pause'); assert.equal(p.state.subject.notes, 'nota lunga');
  p.guest.changed(); await equal(c, p);
});

test('link: when the computer opens another valuation the phone stays on its own', async (t) => {
  const c = computer(); c.put(valuation('v2', 'Via Verdi 2')); const p = phone(c); t.after(() => { p.guest.stop(); c.host.stop(); });
  p.guest.start(); await on(p);
  c.open = 'v2';
  p.edit((s) => { s.subject.floor = 8; });
  await until(() => c.state('v1').subject.floor === 8, 'saved in its valuation');
  assert.equal(c.state('v2').subject.floor, 3);
  assert.equal(p.state.subject.address, 'Via Roma 1');
});

test('link: work done away from the computer: the newer value wins, a copy of the replaced version stays, the list says what', async (t) => {
  const c = computer(); const start = copy(c.state());
  const phoneState = copy(start); phoneState.subject.floor = 4; phoneState.subject.notes = 'visita'; phoneState.photos.push({ id: 'x', dataUrl: picture('x'), caption: '', cover: false });
  const slim = Sync.slim(phoneState);
  c.edit((s) => { s.subject.floor = 5; s.texts.summary = { it: 'ufficio' }; }); c.updated.set('v1', 1000);
  const memory = new Map([['v1', { base: Sync.slim(start).state, state: slim.state, assets: slim.assets, updated: 2000 }]]);
  const p = phone(c, { memory }); t.after(() => { p.guest.stop(); c.host.stop(); });
  p.guest.start(); await equal(c, p);
  assert.equal(c.state().subject.floor, 4); assert.equal(c.state().subject.notes, 'visita'); assert.equal(c.state().texts.summary.it, 'ufficio'); assert.equal(c.state().photos.length, 3);
  assert.equal(c.copies.length, 1); assert.equal(c.copies[0].subject.floor, 5);
  const info = c.infos.find((i) => i.conflicts.length);
  assert.deepEqual(info.conflicts, [{ path: ['subject', 'floor'], mine: 4, theirs: 5, kept: 'mine' }]);
  assert.deepEqual(p.infos[0].conflicts, info.conflicts);
});

test('link: a valuation made on the phone goes to the computer', async (t) => {
  const c = computer(); const made = valuation('v9', 'Via Nuova 9'); const slim = Sync.slim(made);
  const memory = new Map([['v9', { base: null, state: slim.state, assets: slim.assets, updated: 5 }]]);
  const p = phone(c, { memory, want: 'v9', give: true }); t.after(() => { p.guest.stop(); c.host.stop(); });
  p.guest.start(); await on(p);
  assert.deepEqual(c.state('v9'), made);
  assert.equal(c.open, 'v1', 'the computer stays where it is');
  const q = phone(c, { memory: new Map(), want: 'v77' }); t.after(() => q.guest.stop());
  q.guest.start();
  await until(() => q.status.phase === 'refused', 'refused'); assert.equal(q.status.why, 'none');
});

test('link: the computer closes the link: the phone knows, and keeps only what is not sent', async (t) => {
  const c = computer(); const p = phone(c); t.after(() => p.guest.stop());
  p.guest.start(); await on(p);
  c.host.stop();
  await until(() => p.status.phase === 'ended', 'ended');
  assert.equal(p.memory.size, 0);
  assert.equal(await c.host.answer(new Uint8Array(50)), null);
});

test('link: another key or another version is refused, with the reason', async (t) => {
  const c = computer(); t.after(() => c.host.stop());
  const p = phone(c, { key: Sealed.newKey() }); t.after(() => p.guest.stop());
  p.guest.start(); await until(() => p.status.phase === 'refused', 'refused'); assert.equal(p.status.why, 'key');
  const q = phone(c, { app: '1.3.1' }); t.after(() => q.guest.stop());
  q.guest.start(); await until(() => q.status.phase === 'refused', 'refused'); assert.equal(q.status.why, 'version');
  const r = phone(c, { app: '1.2.9' }); t.after(() => r.guest.stop());
  r.guest.start(); await on(r);
});

test('link: a phone that went away leaves its place to a new one: the limit is for those that are there', async (t) => {
  const c = computer(); t.after(() => c.host.stop());
  const come = (id) => Wire.client({ box: Sealed.box(c.key), send: (bytes) => c.host.answer(bytes) })('hello', { guest: id, name: id, app: '1.2.0' });
  for (let i = 1; i <= 8; i++) await come(`g${i}`);
  await assert.rejects(come('g9'), { code: 'busy' }, 'eight phones are there');
  await until(async () => { await come('g1'); return c.peers.filter((x) => x.on).length === 1; }, 'the others are away');
  await come('g9');
  assert.deepEqual(c.peers.filter((x) => x.on).map((x) => x.name), ['g1', 'g9']);
  assert.equal(c.peers.length, 8, 'the one that was away the longest is gone');
});

test('link: messages that are not in order or not valid change nothing', async (t) => {
  const c = computer(); t.after(() => c.host.stop());
  const ask = Wire.client({ box: Sealed.box(c.key), send: (b) => c.host.answer(b) });
  const me = { guest: 'g', name: 'x' };
  const before = JSON.stringify(c.state());
  await assert.rejects(ask('sync', { ...me, id: 'v1', x: 1, ops: [] }), (e) => e.code === 'open');
  const { n } = await ask('open', { ...me, id: 'v1' });
  await assert.rejects(ask('sync', { ...me, id: 'v1', n, x: 5, ops: [[['subject', 'floor'], 1]] }), (e) => e.code === 'open');
  await assert.rejects(ask('sync', { ...me, id: 'v1', n, x: 1, ops: [[['__proto__', 'floor'], 1]] }));
  await assert.rejects(ask('put', { ...me, asset: Sync.assetId(picture('q')), data: picture('other') }), (e) => e.code === 'bad');
  await assert.rejects(ask('put', { ...me, asset: Sync.assetId('x'.repeat(5000)), data: 'x'.repeat(5000) }), (e) => e.code === 'bad');
  await assert.rejects(ask('nothing', me), (e) => e.code === 'bad');
  const need = await ask('sync', { ...me, id: 'v1', n, x: 1, ops: [[['photos', ['z']], { id: 'z', dataUrl: Sync.assetId(picture('z')) }]] });
  assert.deepEqual(need.need, [Sync.assetId(picture('z'))]);
  assert.equal(JSON.stringify(c.state()), before);
});

test('link: the same message sent twice is done once, with the same answer', async (t) => {
  const c = computer(); t.after(() => c.host.stop());
  const ask = Wire.client({ box: Sealed.box(c.key), send: (b) => c.host.answer(b) });
  const me = { guest: 'g', name: 'x', id: 'v1' };
  const { n } = await ask('open', me);
  const q = { ...me, n, x: 1, ops: [[['comparables', ['N1']], { id: 'N1', price: 1 }]] };
  const first = await ask('sync', q);
  c.edit((s) => { s.comparables = s.comparables.filter((x) => x.id !== 'N1'); });
  assert.deepEqual(await ask('sync', q), first);
  assert.ok(!c.state().comparables.some((x) => x.id === 'N1'));
});

test('link: the address in the QR code, for the browser and for the app', () => {
  const key = Sealed.newKey(); const k = Sealed.toText(key);
  const url = Link.url('192.168.1.101:47800', key);
  assert.equal(url, `http://192.168.1.101:47800/#v1.${k}`);
  for (const text of [url, `valesta://link/v1.${k}?h=192.168.1.101:47800`, `  ${url}\n`]) assert.deepEqual(Link.parse(text), { host: '192.168.1.101:47800', key: Uint8Array.from(key) }, text);
  assert.equal(Link.appUrl('192.168.1.101:47800', key), `valesta://link/v1.${k}?h=192.168.1.101:47800`);
  for (const bad of ['', 'http://example.com/', `http://192.168.1.101:47800/#v1.${k.slice(1)}`, `http://example.com:47800/#v1.${k}`, `https://192.168.1.101:47800/#v1.${k}`,
    `valesta://link/v1.${k}?h=evil.com:80`, `http://8.8.8.8:47800/#v1.${k}`, null]) assert.equal(Link.parse(bad), null, String(bad));
  for (const near of ['10.0.2.2:47800', '172.20.10.3:47800', '100.127.242.123:47800', '169.254.3.4:47800']) assert.ok(Link.parse(Link.url(near, key)), near);
});

test('link: the address that opens the app names its package, so that no other app gets the key', () => {
  const key = Sealed.newKey();
  assert.equal(Link.intentUrl('192.168.1.5:47800', key, 'https://example.com/install/?a=1'),
    `intent://link/v1.${Sealed.toText(key)}?h=192.168.1.5:47800#Intent;scheme=valesta;package=com.domestone.valesta;S.browser_fallback_url=https%3A%2F%2Fexample.com%2Finstall%2F%3Fa%3D1;end`);
});

test('link: the phone knows of when the version of the computer is that both agree on', async (t) => {
  const c = computer({ device: 'pc-1' }); t.after(() => c.host.stop());
  const links = [];
  const p = phone(c, { store: { load: async () => null, save: async () => {}, done: async (id, rec) => { links.push(rec); } } }); t.after(() => p.guest.stop());
  p.guest.start(); await on(p);
  assert.equal(links.at(-1).theirs, c.updated.get('v1'));
  p.edit((s) => { s.subject.notes = 'nuova'; });
  await until(() => c.state().subject.notes === 'nuova' && links.at(-1).theirs === c.updated.get('v1'), 'the time of the version with the change of the phone');
  c.edit((s) => { s.subject.notes = 'altra'; });
  await until(() => p.state.subject.notes === 'altra' && links.at(-1).theirs === c.updated.get('v1'), 'the time of the change of the computer');
});

test('link: starting again while a message travels (the phone comes back from the camera) is not a lost connection', async (t) => {
  const c = computer(); const p = phone(c, { pace: { settle: 5, retry: [3000] } }); t.after(() => { p.guest.stop(); c.host.stop(); });
  p.guest.start(); await on(p);
  for (let i = 0; i < 12; i++) {
    p.edit((s) => { s.subject.floor = 20 + i; s.photos.push({ id: 'n' + i, dataUrl: picture('n' + i), caption: '', cover: false }); });
    await sleep(6 + (i % 5));
    p.guest.start();
  }
  await until(() => c.state().photos.length === 14, 'every photo');
  await equal(c, p);
  assert.ok(!p.log.includes('lost'), p.log.join(' '));
});

test('link: a value changed on both sides while the network was away: the newer stays in an open session too', async (t) => {
  for (const newer of ['computer', 'phone']) {
    const c = computer(); const p = phone(c); t.after(() => { p.guest.stop(); c.host.stop(); });
    p.guest.start(); await on(p);
    p.net.off = true;
    const edits = [() => p.edit((s) => { s.subject.floor = 7; s.subject.notes = 'visita'; }), () => c.edit((s) => { s.subject.floor = 9; s.subject.zone = 'Centro'; })];
    if (newer === 'phone') edits.reverse();
    edits[0](); await sleep(15); edits[1]();
    p.net.off = false; p.guest.retry();
    await equal(c, p);
    const want = newer === 'phone' ? 7 : 9;
    assert.deepEqual([c.state().subject.floor, c.state().subject.notes, c.state().subject.zone], [want, 'visita', 'Centro'], newer);
    assert.equal(c.copies.length, 1, 'a copy of the version of the computer'); assert.equal(c.copies[0].subject.floor, 9);
    const lists = c.infos.map((i) => i.conflicts).filter((l) => l.length);
    assert.equal(lists.length, 1); assert.equal(lists[0].length, 1);
    // The side that found the collision writes the list: `mine` is its own value.
    const [x] = lists[0]; assert.deepEqual(x.path, ['subject', 'floor']); assert.deepEqual([x.mine, x.theirs].sort(), [7, 9]); assert.equal(x.kept === 'mine' ? x.mine : x.theirs, want);
  }
});

test('link: a photo deleted on one side and changed on the other stays, and the list has it whole', async (t) => {
  const c = computer(); const p = phone(c); t.after(() => { p.guest.stop(); c.host.stop(); });
  p.guest.start(); await on(p);
  p.net.off = true;
  p.edit((s) => { s.photos.splice(1, 1); });
  c.edit((s) => { s.photos[1].caption = 'Cucina'; });
  p.net.off = false; p.guest.retry();
  await equal(c, p);
  assert.deepEqual(c.state().photos.map((x) => x.caption), ['a', 'Cucina']);
  const [x] = c.infos.flatMap((i) => i.conflicts);
  assert.equal(x.mine.dataUrl, picture('b')); assert.equal(x.theirs, undefined);
});

test('link: a photo is kept on the phone at once, also when the page goes a moment later', async (t) => {
  const c = computer(); const p = phone(c, { pace: { settle: 400, retry: [400] } }); t.after(() => { p.guest.stop(); c.host.stop(); });
  p.guest.start(); await on(p);
  for (const off of [false, true]) {
    p.net.off = off;
    if (off) { p.guest.start(); await until(() => p.status.phase === 'lost', 'lost'); }
    const id = 'now' + off;
    p.edit((s) => { s.photos.push({ id, dataUrl: picture(id), caption: '', cover: false }); });
    await sleep(20);
    assert.ok(p.memory.get('v1') && p.memory.get('v1').state.photos.some((x) => x.id === id), off ? 'without a connection' : 'with the connection');
  }
});

test('link: a change made and taken back without a connection leaves nothing to send', async (t) => {
  const c = computer(); const p = phone(c); t.after(() => { p.guest.stop(); c.host.stop(); });
  p.guest.start(); await on(p);
  p.net.off = true;
  p.edit((s) => { s.photos.push({ id: 'x', dataUrl: picture('x'), caption: '', cover: false }); });
  await until(() => p.memory.has('v1') && p.status.phase === 'lost', 'kept');
  p.edit((s) => { s.photos.pop(); });
  await until(() => !p.memory.get('v1') || p.memory.get('v1').state.photos.length === 2, 'the record follows');
  p.guest.stop();
  p.net.off = false;
  const q = phone(c, { memory: p.memory }); t.after(() => q.guest.stop());
  q.guest.start(); await on(q); await equal(c, q);
  assert.equal(c.state().photos.length, 2, 'the photo does not come back');
});

test('link: a change made while the phone writes what was agreed goes to the computer too', async (t) => {
  let writing = null;
  const c = computer();
  const p = phone(c, { store: { load: async () => null, save: async () => {}, done: () => (writing ? Promise.resolve() : new Promise((r) => { writing = r; })) } });
  t.after(() => { p.guest.stop(); c.host.stop(); });
  p.guest.start();
  await until(() => writing, 'the first agreement is being written');
  p.edit((s) => { s.subject.notes = 'nel frattempo'; });
  writing();
  await until(() => c.state().subject.notes === 'nel frattempo', 'the change is on the computer', 1500);
});

test('link: a message of a page that is gone does not count for the page after it', async (t) => {
  const c = computer(); t.after(() => c.host.stop());
  const ask = Wire.client({ box: Sealed.box(c.key), send: (b) => c.host.answer(b) });
  const me = { guest: 'g1', name: 'S24', id: 'v1' };
  const old = await ask('open', me);
  const now = await ask('open', me);
  const sync = (n, floor) => ask('sync', { ...me, n, x: 1, ops: [[['subject', 'floor'], floor]] });
  await assert.rejects(sync(old.n, 4), { code: 'open' });
  assert.equal(c.state().subject.floor, 3);
  await sync(now.n, 5);
  assert.equal(c.state().subject.floor, 5);

  // The late message and the new page arrive together: the message waits in line behind the page.
  let gate = null; let go = null;
  const d = computer({ read: async () => { await gate; return { state: d.state(), updated: 1 }; } }); t.after(() => d.host.stop());
  const ask2 = Wire.client({ box: Sealed.box(d.key), send: (b) => d.host.answer(b) });
  const first = await ask2('open', me);
  gate = new Promise((r) => { go = r; });
  const next = ask2('open', me);
  await sleep(10); // it is in line
  const late = ask2('sync', { ...me, n: first.n, x: 1, ops: [[['subject', 'floor'], 8]] });
  late.catch(() => {});
  await sleep(5); go(); await next;
  await assert.rejects(late, { code: 'open' });
  assert.equal(d.state().subject.floor, 3);
});

test('link: the app of the phone asks who the computer is and which valuations it has', async (t) => {
  const c = computer({ device: 'pc-1', list: async () => [{ id: 'v1', title: 'Via Roma 1', updated: 5, state: { secret: 1 } }, { id: 'v2', title: 'Via Po 2', updated: 7 }] }); t.after(() => c.host.stop());
  const caller = (app, key) => Link.caller({ key: key || c.key, app, me: { id: 'app1', name: 'S24' }, send: (b) => c.host.answer(b) });
  const ask = caller('1.2.3');
  assert.deepEqual(await ask.hello(), { computer: 'Studio', device: 'pc-1', current: { id: 'v1', title: 'Via Roma 1' } });
  assert.deepEqual(await ask.list(), [{ id: 'v1', title: 'Via Roma 1', updated: 5 }, { id: 'v2', title: 'Via Po 2', updated: 7 }]);
  assert.deepEqual(c.peers.map((x) => [x.name, x.on]), [['S24', true]]);
  await ask.bye();
  assert.deepEqual(c.peers, [], 'the phone went away');
  await assert.rejects(caller('1.3.0').hello(), { code: 'version' });
  await assert.rejects(caller('1.2.0', Sealed.newKey()).hello(), { code: 'key' });
});

test('link: a name that every object has (__proto__, constructor) is no name of a computer: the phone would take it for one that it knows', async (t) => {
  for (const device of ['__proto__', 'constructor', 'toString', '__defineGetter__']) {
    const c = computer({ device }); t.after(() => c.host.stop());
    const hello = await Link.caller({ key: c.key, app: '1.2.0', me: { id: 'app1', name: 'S24' }, send: (b) => c.host.answer(b) }).hello();
    assert.equal(hello.device, '', device);
  }
});

test('link: a phone that leaves one valuation stays on the other', async (t) => {
  const c = computer(); c.put(valuation('v2', 'Via Po 2')); t.after(() => c.host.stop());
  const p = phone(c); const q = phone(c, { want: 'v2' }); t.after(() => { p.guest.stop(); q.guest.stop(); });
  p.guest.start(); await on(p); q.guest.start(); await on(q);
  assert.equal(c.peers.length, 1, 'one phone');
  q.guest.stop();
  await sleep(100);
  p.edit((s) => { s.subject.zone = 'Centro'; });
  await equal(c, p);
  assert.equal(p.log.filter((x) => x === 'lost').length, 0);
  assert.deepEqual(c.peers.map((x) => [x.on, x.valuation]), [[true, 'v1']]);
});

test('link: in the app the valuation is on the screen while it joins the one of the computer: what is typed stays', async (t) => {
  const c = computer({ device: 'pc-1' }); t.after(() => c.host.stop());
  const base = Sync.slim(c.state()).state;
  const mine = valuation('v1'); mine.photos.push({ id: 'pn', dataUrl: picture('phone'), caption: 'Bagno', cover: false }); // work done outside
  c.put(Object.assign(copy(c.state()), { photos: c.state().photos.concat({ id: 'pc', dataUrl: picture('pc'), caption: '', cover: false }) }), Date.now() - 60000);
  const links = [];
  const p = phone(c, { store: { load: async (id, device) => { links.push([id, device]); return { base, updated: Date.now() - 30000, device }; }, save: async () => {}, done: async (id, rec) => { links.push(rec); } } });
  t.after(() => p.guest.stop());
  p.state = mine;
  let asked = 0;
  const answer = c.host.answer;
  c.host.answer = async (b) => { const r = await answer(b); asked += 1; if (asked === 3) p.edit((s) => { s.subject.notes = 'scritto adesso'; }); return r; }; // while the picture of the computer comes
  p.guest.start(); await on(p);
  assert.ok(asked >= 3);
  await equal(c, p);
  assert.equal(c.state().subject.notes, 'scritto adesso');
  assert.deepEqual(p.state.photos.map((x) => x.id), ['pa', 'pb', 'pc', 'pn'].sort((a, b) => p.state.photos.findIndex((x) => x.id === a) - p.state.photos.findIndex((x) => x.id === b)));
  assert.equal(p.state.photos.length, 4);
  assert.deepEqual(links[0], ['v1', 'pc-1']);
  assert.ok(Sync.same(links.at(-1).base, Sync.slim(p.state).state), 'the version on which both agree is kept');
  assert.equal(c.copies.length, 0, 'nothing was replaced');
  assert.equal(p.status.total, 1, 'only the picture that the phone did not have');
});

test('link: what the phone agreed with another computer does not count here', async (t) => {
  const c = computer({ device: 'pc-2' }); t.after(() => c.host.stop());
  c.put(Object.assign(copy(c.state()), { subject: Object.assign({}, c.state().subject, { zone: 'vecchia', floor: 2 }) }), 1000); // an old copy, on the second computer
  const mine = valuation('v1'); mine.subject.zone = 'nuova'; mine.subject.floor = 2;
  const slim = Sync.slim(mine);
  const memory = new Map([['v1', { base: slim.state, state: slim.state, assets: slim.assets, updated: 2000, device: 'pc-1' }]]);
  const p = phone(c, { memory }); t.after(() => p.guest.stop());
  p.guest.start(); await on(p); await equal(c, p);
  assert.equal(p.state.subject.zone, 'nuova', 'the old copy of the other computer takes nothing back');
  assert.equal(c.copies.length, 1, 'the computer keeps a copy of its version');
});

test('link: an answer lost before the computer shows a new code: the change arrived, and it is not joined twice', async (t) => {
  const seen = new Map();
  const memory = new Map();
  const c = computer({ device: 'pc-1', seen }); t.after(() => c.host.stop());
  const p = phone(c, { memory }); t.after(() => p.guest.stop());
  p.guest.start(); await on(p); await equal(c, p);
  p.net.mute = true; // the message arrives, its answer does not
  p.edit((s) => { s.comparables.push({ id: 'C10', price: 1 }); });
  await until(() => c.state().comparables.some((x) => x.id === 'C10'), 'the change on the computer');
  p.edit((s) => { s.comparables.find((x) => x.id === 'C10').price = 2; });
  await until(() => memory.get('v1') && memory.get('v1').state.comparables.some((x) => x.price === 2), 'kept on the phone');
  p.guest.stop(); c.host.stop();
  // Another day: the computer has its own work on the same valuation, another code, and the page of the phone is new.
  const d = computer({ device: 'pc-1', seen }); t.after(() => d.host.stop());
  d.put(Object.assign(copy(c.state()), { subject: Object.assign({}, c.state().subject, { zone: 'Porto' }) }));
  const q = phone(d, { memory }); t.after(() => q.guest.stop());
  q.guest.start(); await on(q); await equal(d, q);
  assert.deepEqual(d.state().comparables.filter((x) => /^C1\d/.test(x.id)).map((x) => [x.id, x.price]), [['C10', 2]]);
  assert.equal(d.state().subject.zone, 'Porto');
  assert.equal(d.copies.length, 0, 'no collision');
});
