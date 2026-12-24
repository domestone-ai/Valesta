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
/* Link — the phone and the computer on one valuation. No DOM and no network: the caller gives the editor and the transport.
 *
 * host() runs on the computer, guest() on the phone. The key is in the QR code (Sealed.newKey), every message is sealed with it
 * (wire.js). The phone asks, the computer answers:
 *   hello  who is there, and which valuation is open     open   the valuation, without its pictures
 *   get    one picture                                   put    one picture of the phone, before the change that uses it
 *   sync   the changes of the phone for those of the     wait   an answer when the computer has news, or after `hold`
 *          computer (sync.js)                            give   a valuation made on the phone
 *   list   the valuations of the computer                bye    the phone leaves one valuation, or goes away
 * Both sides keep the version they last agreed on: each finds its own changes against it, so none is lost, and one that arrives
 * twice counts once. A phone that was away joins its version to the one of the computer: where both changed the same value the
 * newer one stays, the computer keeps a copy of its version, and both sides get the list. */
(function (root, factory) {
  const need = (name, path) => (typeof module === 'object' && module.exports ? require(path) : root[name]);
  const mod = factory(() => need('Sync', './sync.js'), () => need('Wire', './wire.js'), () => need('Sealed', './sealed.js'));
  if (typeof module === 'object' && module.exports) module.exports = mod;
  else root.Link = mod;
})(typeof self !== 'undefined' ? self : this, function (sync, wire, sealed) {
  'use strict';
  const Sync = sync();
  const Wire = wire();
  const Sealed = sealed();
  const PICTURE = /^data:[a-z]+\/[a-z0-9.+-]+;base64,/i;
  const MAX_PICTURE = 64 * 1024 * 1024;
  const MAX_GUESTS = 8;
  const text = (x, n) => (typeof x === 'string' ? x.trim().slice(0, n) : '');
  const minor = (v) => String(v || '').split('.').slice(0, 2).join('.');
  const bad = () => Wire.error('bad', 'Not a valid message');
  const hexId = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => b.toString(16).padStart(2, '0')).join('');

  // ---------- the address in the QR code ----------
  const PORT = 47800;
  // Only addresses of a local network: private ones, those that a network gives itself, and those of a private VPN.
  function isLocal(address) {
    const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3}):(\d{2,5})$/.exec(address);
    if (!m) return false;
    const [a, b, c, d, port] = m.slice(1).map(Number);
    if ([a, b, c, d].some((n) => n > 255) || port > 65535) return false;
    return a === 10 || a === 127 || (a === 172 && b >= 16 && b < 32) || (a === 192 && b === 168) || (a === 169 && b === 254) || (a === 100 && b >= 64 && b < 128);
  }
  const url = (address, key) => `http://${address}/#v1.${Sealed.toText(key)}`;
  const appUrl = (address, key) => `valesta://link/v1.${Sealed.toText(key)}?h=${address}`;
  // On the page of the computer, in Chrome for Android: opens the app, or `otherwise` when it is not there. The name of the package
  // keeps the key away from the other apps.
  const intentUrl = (address, key, otherwise) => `intent://link/v1.${Sealed.toText(key)}?h=${address}#Intent;scheme=valesta;package=com.domestone.valesta;S.browser_fallback_url=${encodeURIComponent(otherwise)};end`;
  function parse(s) {
    const t = String(s === null || s === undefined ? '' : s).trim();
    const m = /^http:\/\/([\d.:]+)\/#v1\.([\w-]+)$/.exec(t);
    const n = /^valesta:\/\/link\/v1\.([\w-]+)\?h=([\d.:]+)$/.exec(t);
    const address = m ? m[1] : n ? n[2] : '';
    const key = m ? Sealed.fromText(m[2]) : n ? Sealed.fromText(n[1]) : null;
    return key && isLocal(address) ? { host: address, key } : null;
  }

  // ---------- the computer ----------
  // o: key, app (version), name, device (always the same text for this computer), current() → id, title(state), list() → its
  // valuations { id, title, updated }, read(id) → { state, updated } or null, write(id, state, info), keep(id, state) (a copy
  // before a collision), onPeers(list), hold (ms of a quiet `wait`), ready(id) (a promise: the changes of the phone wait for
  // it, while the person at the computer types), seen { get(key), set(key, value) } (the last exchange with every phone, kept
  // when the link closes: a phone that never got the answer finds out the next time).
  function host(o) {
    const hold = o.hold || 10000;
    const seen = o.seen || new Map();
    const guests = new Map();
    const known = new Map();
    const lines = new Map();
    let over = false;
    // The work on one valuation goes one at a time.
    const inLine = (id, job) => { const p = (lines.get(id) || Promise.resolve()).then(job, job); lines.set(id, p.catch(() => {})); return p; };
    const peers = () => [...guests.values()].map((g) => ({ id: g.id, name: g.name, on: g.on, valuation: g.valuation }));
    const tell = () => { if (o.onPeers) o.onPeers(peers()); };

    function meet(d) {
      const id = text(d && d.guest, 40);
      if (!id) throw bad();
      let g = guests.get(id);
      if (!g) {
        if (guests.size >= MAX_GUESTS) {
          // The one that has been away the longest leaves its place. When it comes back it opens its valuation again.
          const away = [...guests.values()].filter((x) => !x.on).sort((a, b) => a.seen - b.seen)[0];
          if (!away) throw Wire.error('busy', 'Too many phones');
          guests.delete(away.id);
        }
        g = { id, name: '', on: false, valuation: null, seen: 0, sessions: new Map(), pictures: new Map() };
        guests.set(id, g);
      }
      g.name = text(d.name, 40) || g.name;
      g.seen = Date.now();
      if (!g.on) { g.on = true; tell(); }
      return g;
    }
    const watch = setInterval(() => guests.forEach((g) => { if (g.on && Date.now() - g.seen > hold * 1.5 + 1000) { g.on = false; tell(); } }), Math.max(250, hold / 4));
    function session(d) {
      const g = meet(d);
      const s = g.sessions.get(d.id);
      if (!s) throw Wire.error('open', 'Open the valuation first');
      return { g, s };
    }
    const news = (id, except) => guests.forEach((g) => {
      const s = g.sessions.get(id);
      if (!s || s === except) return;
      s.dirty = true;
      if (s.wake) s.wake({ news: true });
    });
    const picture = (g, s) => (a) => (s && s.pictures.get(a)) || g.pictures.get(a);
    const lacking = (g, s, value) => Sync.assetsOf(value).filter((a) => !picture(g, s)(a));
    // The values of the list with their pictures; one whose picture is not here keeps its name (Sync.assetsOf finds it).
    const whole = (list, get) => { const fat = (v) => (Sync.assetsOf(v).every(get) ? Sync.fat(v, get) : v); return list.map((c) => ({ path: c.path, mine: fat(c.mine), theirs: fat(c.theirs), kept: c.kept })); };

    const answers = {
      hello: async (d) => {
        meet(d);
        const id = o.current();
        const r = id ? await o.read(id) : null;
        return { app: o.app, name: o.name, device: o.device || '', current: r ? { id, title: o.title(r.state) } : null };
      },
      list: async (d) => { meet(d); return { items: (o.list ? await o.list() : []).map((r) => ({ id: r.id, title: r.title, updated: r.updated })) }; },
      open: async (d) => {
        const g = meet(d);
        const id = text(d.id, 60) || o.current();
        if (!id) throw Wire.error('none', 'No valuation is open');
        return inLine(id, async () => {
          const r = await o.read(id);
          if (!r) throw Wire.error('none', 'This valuation is not on this computer');
          const { state, assets } = Sync.slim(r.state, known);
          const old = g.sessions.get(id);
          if (old && old.wake) old.wake({ news: false });
          const n = hexId();
          // the last exchange of this phone, also when an answer to `open` got lost and it asks again
          const was = old ? (old.x ? { n: old.n, x: old.x } : old.was) : seen.get(`${g.id} ${id}`) || null;
          if (old) old.pictures.forEach((v, k) => { if (!assets.has(k)) assets.set(k, v); }); // a photo deleted here can come back
          g.sessions.set(id, { id, n, was, x: 0, shadow: state, pictures: assets, dirty: false, last: null, wake: null });
          g.valuation = id;
          tell();
          return { id, n, was, state, updated: r.updated || 0, title: o.title(r.state) };
        });
      },
      get: async (d) => {
        const { g, s } = session(d);
        const data = picture(g, s)(String(d.asset));
        if (!data) throw Wire.error('none', 'No such picture');
        return { data };
      },
      put: async (d) => {
        const g = meet(d);
        if (typeof d.data !== 'string' || d.data.length > MAX_PICTURE || !PICTURE.test(d.data) || Sync.assetId(d.data) !== d.asset) throw bad();
        g.pictures.set(d.asset, d.data);
        return {};
      },
      sync: async (d) => {
        session(d);
        return inLine(d.id, async () => {
          const { g, s } = session(d); // now: the phone can have opened the valuation again while this message waited
          if (d.n !== s.n) throw Wire.error('open', 'Open the valuation again'); // from a page that is gone: it arrives late
          if (s.last && d.x === s.last.x) return s.last; // the same message again: the answer was lost
          if (d.x !== s.x + 1) throw Wire.error('open', 'Open the valuation again');
          let phone;
          try { phone = Sync.patch(s.shadow, d.ops); } catch (e) { throw bad(); }
          const missing = lacking(g, s, d.ops);
          if (missing.length) return { need: missing };
          let conflicts = Array.isArray(d.conflicts) ? d.conflicts.slice(0, 200) : [];
          const keep = async () => { const r = await o.read(s.id); if (r && o.keep) await o.keep(s.id, r.state); };
          if (conflicts.length) await keep();
          const take = async () => {
            const r = await o.read(s.id);
            if (!r) throw Wire.error('none', 'This valuation is no longer on this computer');
            const slim = Sync.slim(r.state, known);
            slim.assets.forEach((v, k) => s.pictures.set(k, v));
            return { state: slim.state, updated: r.updated || 0 };
          };
          if (o.ready && d.ops.length) await o.ready(s.id);
          // From here to the write nothing else can change the valuation.
          let now = await take();
          const join = () => Sync.merge(s.shadow, now.state, phone, { prefer: (Number(d.updated) || 0) >= now.updated ? 'theirs' : 'mine' });
          let joined = join();
          if (joined.conflicts.length) { // the same value changed on both sides while the network was away
            await keep();
            now = await take();
            joined = join();
            conflicts = conflicts.concat(joined.conflicts);
          }
          if (conflicts.length || Sync.diff(now.state, joined.state).length) {
            await o.write(s.id, Sync.fat(joined.state, picture(g, s)), { from: g.name, conflicts: whole(conflicts, picture(g, s)) });
            s.dirty = false;
            now = await take();
            news(s.id, s);
          } else s.dirty = false;
          seen.set(`${g.id} ${s.id}`, { n: s.n, x: d.x });
          Sync.assetsOf(d.ops).forEach((a) => g.pictures.delete(a));
          s.shadow = now.state;
          s.x = d.x;
          s.last = { x: d.x, ops: Sync.diff(phone, now.state), updated: now.updated, conflicts: joined.conflicts.length };
          return s.last;
        });
      },
      wait: async (d) => {
        const { g, s } = session(d);
        if (s.wake) s.wake({ news: false });
        if (s.dirty) return { news: true };
        return new Promise((resolve) => {
          const end = (answer) => { clearTimeout(timer); if (s.wake === end) s.wake = null; g.seen = Date.now(); resolve(answer); };
          const timer = setTimeout(() => end({ news: false }), hold);
          s.wake = end;
        });
      },
      give: async (d) => {
        const g = meet(d);
        const id = text(d.id, 60);
        if (!id || !d.state || typeof d.state !== 'object' || !d.state.meta || d.state.meta.id !== id) throw bad();
        return inLine(id, async () => {
          if (await o.read(id)) return {}; // it is here: the phone opens it and joins its version
          const missing = lacking(g, null, d.state);
          if (missing.length) return { need: missing };
          await o.write(id, Sync.fat(d.state, picture(g)), { from: g.name, conflicts: [], made: true });
          return {};
        });
      },
      // With the number of a session the phone leaves only that valuation.
      bye: async (d) => {
        const g = meet(d);
        const one = typeof d.n === 'string';
        g.sessions.forEach((s, id) => { if (one && (id !== d.id || s.n !== d.n)) return; if (s.wake) s.wake({ news: false }); g.sessions.delete(id); });
        if (one) g.valuation = [...g.sessions.keys()].pop() || null; else guests.delete(g.id);
        tell();
        return {};
      },
    };
    const answer = Wire.server({
      box: Sealed.box(o.key),
      handle: async (name, d) => {
        if (over) throw Wire.error('ended', 'The link is closed');
        if (!Object.prototype.hasOwnProperty.call(answers, name)) throw bad();
        return answers[name](d);
      },
    });
    return {
      answer,
      peers,
      changed: (id) => news(id, null), // the valuation changed on the computer
      stop() {
        over = true;
        clearInterval(watch);
        guests.forEach((g) => g.sessions.forEach((s) => { if (s.wake) s.wake({ ended: true }); }));
        guests.clear();
        known.clear();
      },
    };
  }

  // ---------- the phone ----------
  // Who the computer is, when its version goes with this one.
  // The phone looks for a computer that it knows by this name, among the keys of an object: a name that every object has (__proto__,
  // constructor) would be found, and the open valuation would go there before the person says so.
  const deviceName = (x) => { const s = text(x, 60); return s in {} ? '' : s; };
  async function greet(ask, o) {
    const h = await ask('hello', { guest: o.me.id, name: o.me.name, app: o.app });
    if (minor(h.app) !== minor(o.app)) throw Wire.error('version');
    return { computer: text(h.name, 60), device: deviceName(h.device), current: h.current && h.current.id ? { id: text(h.current.id, 60), title: text(h.current.title, 200) } : null };
  }
  // The questions of the app before it opens a valuation. o: key, app, me, send as in guest().
  function caller(o) {
    const ask = Wire.client({ box: Sealed.box(o.key), send: o.send });
    const me = { guest: o.me.id, name: o.me.name };
    return {
      hello: () => greet(ask, o),
      list: async () => (await ask('list', me)).items.filter((r) => r && text(r.id, 60)).map((r) => ({ id: text(r.id, 60), title: text(r.title, 200), updated: Number(r.updated) || 0 })),
      bye: () => ask('bye', me),
    };
  }

  // o: key, app (version), me { id, name }, send(bytes, options), read() → state, write(state, info), onStatus(status),
  // ready() (a promise: the changes of the computer wait for it), store { load(id, device), save(id, record), done(id, record) },
  // want (id of the valuation; else the one open on the computer), give (true: a valuation that the computer does not have goes
  // there), pace { settle, retry, slow }. A record { base, sent, note, theirs, device, state, assets, updated } is what the two sides
  // agreed on (theirs: when the computer had changed its version) and what the phone has; without `state` the valuation is on the
  // screen already and read() gives it. write() gets the first part of it in info.link: who keeps both writes them together, so
  // that a phone that stops never has one without the other.
  // status: phase (connecting, loading, on, lost, ended, refused), sending (pictures not on the computer yet), changes (true when
  // something is not there yet), done and total (loading), computer, title, why (refused: key, version, none, busy).
  function guest(o) {
    const pace = Object.assign({ settle: 350, retry: [1000, 2000, 4000, 8000], slow: 800 }, o.pace);
    const ask = Wire.client({ box: Sealed.box(o.key), send: o.send });
    const me = { guest: o.me.id, name: o.me.name };
    let device = ''; // the computer
    const known = new Map(); // picture → its id
    const pictures = new Map(); // id → picture
    const get = (a) => pictures.get(a);
    let id = null;
    let shadow = null; // the version on which both agree
    let n = ''; // the session on the computer, and the number of the last exchange in it
    let x = 0;
    let there = new Set(); // the pictures that the computer has
    let flight = null; // the changes sent, until their answer is in place
    let note = null; // the collisions to tell to the computer
    let updated = 0;
    let theirs = 0;
    let life = 0; // every start and every stop begin a new life: the work of an old one does nothing
    let forgot = false;
    let fails = 0;
    let running = null; // the exchange at work: { life, work }
    let more = false;
    let asleep = false; // the page is out of sight: the phone can take the network away from it at any moment
    let cut = false; // it did
    let info = {};
    let retryTimer = null;
    let soon = null;
    let saver = null;

    function local() {
      const s = Sync.slim(o.read(), known);
      s.assets.forEach((v, k) => pictures.set(k, v));
      return s.state;
    }
    const isOpen = () => shadow !== null;
    function say(phase, extra) {
      const now = isOpen() ? local() : null;
      info = Object.assign({}, info, { phase, sending: now ? Sync.assetsOf(now).filter((a) => !there.has(a)).length : 0, changes: !!now && Sync.diff(shadow, now).length > 0 }, extra);
      if (o.onStatus) o.onStatus(info);
    }
    // The computer can have the changes of the last message already, when only its answer got lost.
    const sent = () => (flight ? { n, x: flight.x, state: flight.cur } : null);
    const untold = () => (flight && flight.note) || note;
    const link = () => ({ base: shadow, sent: sent(), note: untold(), theirs, device });
    async function save() {
      clearTimeout(saver);
      if (!isOpen()) return;
      const state = local();
      if (!flight && !Sync.diff(shadow, state).length) { await settled(); return; } // a change taken back: an older record would bring it again
      const assets = new Map(Sync.assetsOf(state).filter((a) => !there.has(a)).map((a) => [a, get(a)]));
      try { await o.store.save(id, Object.assign(link(), { state, assets, updated })); } catch (e) { /* no room: the changes stay in memory */ }
    }
    async function settled() {
      clearTimeout(saver);
      try { await o.store.done(id, link()); } catch (e) { /* the record stays: the next time it joins with no change */ }
    }
    const alive = (mine) => { if (mine !== life) throw Wire.error('stale'); };
    async function fetchPictures(value, valuation, mine, tell, gone) {
      const list = Sync.assetsOf(value).filter((a) => !pictures.has(a) && !(gone && gone.has(a)));
      for (let i = 0; i < list.length; i++) {
        if (tell) say('loading', { done: i, total: list.length });
        let r;
        try { r = await ask('get', Object.assign({ id: valuation, asset: list[i] }, me)); } catch (e) { if (!gone || e.code !== 'none') throw e; gone.add(list[i]); continue; }
        alive(mine);
        if (typeof r.data !== 'string' || Sync.assetId(r.data) !== list[i]) throw Wire.error('net', 'A picture arrived damaged');
        pictures.set(list[i], r.data);
      }
    }
    async function sendPictures(value, mine) {
      for (const a of Sync.assetsOf(value)) {
        if (there.has(a) || !pictures.has(a)) continue;
        await ask('put', Object.assign({ asset: a, data: get(a) }, me));
        alive(mine);
        there.add(a);
        say(info.phase);
      }
    }

    async function enter(mine) {
      say('connecting');
      const h = await greet(ask, o);
      alive(mine);
      info.computer = h.computer;
      device = h.device;
      const want = id || o.want || (h.current && h.current.id);
      if (!want) throw Wire.error('none');
      let saved = isOpen() ? null : await o.store.load(want, device);
      alive(mine);
      // What was agreed with another computer says nothing about this one.
      if (saved && (saved.device || '') !== device) saved = Object.assign({}, saved, { base: null, sent: null, note: null });
      if (saved && saved.assets) saved.assets.forEach((v, k) => pictures.set(k, v));
      const seen = !!saved && !saved.state; // on the screen already
      if (seen) local();
      const open = () => ask('open', Object.assign({ id: want }, me));
      let r;
      try { r = await open(); } catch (e) {
        if (e.code !== 'none' || !o.give || !saved) throw e;
        there = new Set();
        for (let i = 0; i < 3; i++) {
          const state = saved.state || local();
          await sendPictures(state, mine);
          const g = await ask('give', Object.assign({ id: want, state }, me));
          if (!g.need) break;
          g.need.forEach((a) => there.delete(a));
        }
        r = await open();
      }
      alive(mine);
      await fetchPictures(r.state, want, mine, true);
      if (o.ready && (isOpen() || seen)) { await o.ready(); alive(mine); }
      const gone = new Set();
      let own;
      let joined;
      let arrived;
      for (;;) {
        own = isOpen() ? { base: shadow, sent: sent(), state: local(), updated, note: untold() }
          : seen ? Object.assign({}, saved, { state: local(), updated: Math.max(saved.updated || 0, updated) }) : saved;
        arrived = own && own.sent && r.was && r.was.n === own.sent.n && r.was.x === own.sent.x;
        joined = own ? Sync.merge(arrived ? own.sent.state : own.base, own.state, r.state, { prefer: own.updated >= r.updated ? 'mine' : 'theirs' }) : { state: r.state, conflicts: [] };
        if (Sync.assetsOf(joined.state).every((a) => pictures.has(a) || gone.has(a))) break;
        await fetchPictures(joined.state, want, mine, true, gone); // a photo deleted there and changed here
      }
      // From the last union to the write nothing waits: what the person types in the meantime is in `local()`.
      if (gone.size) joined.state = Sync.without(joined.state, gone);
      id = want;
      shadow = r.state;
      there = new Set(Sync.assetsOf(r.state));
      n = r.n;
      x = 0;
      theirs = r.updated;
      flight = null;
      forgot = false;
      if (own) updated = own.updated;
      note = ((!arrived && own && own.note) || []).concat(joined.conflicts);
      if (!note.length) note = null;
      info.title = text(r.title, 200);
      o.write(Sync.fat(joined.state, get), { first: true, conflicts: joined.conflicts, link: link() });
      if (note || Sync.diff(shadow, local()).length) await exchange(mine); else await settled();
    }

    // The changes of the phone go, those of the computer come; again while there is something new.
    function exchange(mine) {
      if (running && running.life === mine) { more = true; return running.work; }
      if (running) return before(mine).then(() => exchange(mine));
      const now = running = { life: mine };
      now.work = (async () => {
        try {
          let rounds = 0;
          do {
            more = false;
            if (++rounds > 5) await new Promise((r) => setTimeout(r, pace.settle));
            await round(mine);
          } while (more && mine === life);
        } finally { running = null; }
      })();
      return now.work;
    }
    // The exchange of the life before ends first.
    async function before(mine) {
      while (running && running.life !== mine) await running.work.catch(() => {});
      alive(mine);
    }
    async function round(mine) {
      if (!flight) { const cur = local(); flight = { x: x + 1, cur, ops: Sync.diff(shadow, cur), note }; }
      const f = flight;
      if (f.ops.length) { await save(); alive(mine); }
      await sendPictures(f.ops, mine);
      const r = await ask('sync', Object.assign({ id, n, x: f.x, ops: f.ops, conflicts: f.note || [], updated }, me));
      alive(mine);
      if (r.need) { r.need.forEach((a) => there.delete(a)); more = true; return; }
      await fetchPictures(r.ops, id, mine, false);
      if (o.ready && r.ops.length) { await o.ready(); alive(mine); }
      const agreed = Sync.patch(f.cur, r.ops);
      shadow = agreed;
      theirs = r.updated;
      x = f.x;
      flight = null;
      note = null;
      Sync.assetsOf(agreed).forEach((a) => there.add(a));
      if (r.ops.length) {
        const now = local();
        // Changed here too, after the message left: the newer value stays, and the computer is told.
        const joined = Sync.merge(f.cur, now, agreed, { prefer: updated >= (r.updated || 0) ? 'mine' : 'theirs' });
        if (joined.conflicts.length) note = joined.conflicts;
        if (Sync.diff(now, joined.state).length) o.write(Sync.fat(joined.state, get), { conflicts: joined.conflicts.concat(new Array(r.conflicts || 0).fill(null)), from: info.computer, link: link() });
      }
      if (note || Sync.diff(shadow, local()).length) more = true; else await settled();
    }
    async function listen(mine) {
      try {
        while (mine === life) {
          const r = await ask('wait', Object.assign({ id }, me), { long: true });
          if (mine !== life) return;
          if (r.ended) { end(); return; }
          if (r.news) { await exchange(mine); alive(mine); say('on'); }
        }
      } catch (e) { failed(e, mine); }
    }
    async function start() {
      const mine = ++life;
      clearTimeout(retryTimer);
      cut = false;
      const slow = info.phase === 'on' ? setTimeout(() => { if (mine === life) say('connecting'); }, pace.slow) : null;
      try {
        await before(mine);
        if (!isOpen() || forgot) await enter(mine); else await exchange(mine);
        alive(mine);
        fails = 0;
        say('on');
        listen(mine);
        if (info.changes) push(); // changed while the start was at its end
      } catch (e) { failed(e, mine); } finally { clearTimeout(slow); }
    }
    // What the person changes goes after a short pause.
    function push() {
      if (soon || info.phase !== 'on') return;
      soon = setTimeout(() => {
        soon = null;
        const mine = life;
        if (info.phase !== 'on') return;
        exchange(mine).then(() => { if (mine === life) say('on'); }, (e) => failed(e, mine));
      }, pace.settle);
    }
    function failed(e, mine) {
      if (mine !== life) return;
      life += 1;
      if (e.code === 'ended') { end(); return; }
      if (['key', 'version', 'none', 'busy'].includes(e.code)) { save(); say('refused', { why: e.code }); return; }
      forgot = forgot || e.code === 'open' || e.code === 'bad';
      save();
      if (asleep) { cut = true; return; } // nobody looks: no fault to tell, and no try helps
      say('lost', { why: e.code || 'error' });
      retryTimer = setTimeout(start, pace.retry[Math.min(fails, pace.retry.length - 1)]);
      fails += 1;
    }
    function end() {
      life += 1;
      clearTimeout(soon);
      save();
      say('ended');
    }
    return {
      start,
      status: () => info,
      retry() { if (info.phase === 'lost') start(); },
      // The page goes out of sight (the camera, another app, a dark screen) and comes back: a new start tells at once how things are.
      sleep() { asleep = true; clearTimeout(retryTimer); },
      wake() { asleep = false; if (cut || ['on', 'lost'].includes(info.phase)) start(); },
      // The valuation changed on the phone.
      changed() {
        updated = Date.now();
        if (!isOpen()) return;
        clearTimeout(saver);
        // A new picture is kept at once: it cannot be taken again.
        saver = setTimeout(save, Sync.assetsOf(local()).every((a) => there.has(a)) ? pace.settle : 0);
        if (info.phase === 'on') push(); else say(info.phase);
      },
      stop() {
        const open = info.phase === 'on' && n;
        life += 1;
        [retryTimer, soon, saver].forEach((x1) => clearTimeout(x1));
        const kept = save();
        if (open) ask('bye', Object.assign({ id, n }, me)).catch(() => {});
        return kept;
      },
    };
  }
  return { PORT, isLocal, url, appUrl, intentUrl, parse, host, caller, guest };
});
