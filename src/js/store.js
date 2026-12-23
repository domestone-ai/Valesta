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
/* ValestaStore — local archive (IndexedDB) of the valuations (with photos) and agency profiles. Browser and app only.
 * Valuations: { id, updated, title, municipality, value, reportLang, brand, ref, state, link }; link, in the Android app: what the
 *   valuation agreed with every computer, { [computer]: { base, sent, note, theirs, name, at } } (mobile.js)
 * Profiles:   { id, label, updated, profile }
 * Cards (a database of their own, which can be thrown away): what a list shows of each valuation, { id, seal, v, card }
 * At the first start it imports once the data of version 1.1 (database and "valorem" keys), and does not delete them.
 */
(function (root) {
  'use strict';
  const DB = 'valesta';
  const LEGACY_DB = 'valorem';
  const VERSION = 2;
  const STORES = ['projects', 'profiles'];
  const LEGACY_KEYS = ['state-v2', 'ui-lang', 'current', 'profiles', 'default-profile', 'ai', 'ai-keys'];
  const CARDS = 'valesta-cards';
  const CARD_VERSION = 1; // what is in a card: a new number makes them all again
  let dbp = null;
  let cdp = null;

  // Copies the settings saved by Valorem 1.1 (prefix "valorem-") to the new keys, once. Returns how many were copied.
  function migrateLegacyKeys(storage) {
    let n = 0;
    if (!storage) return 0;
    try {
      LEGACY_KEYS.forEach((k) => {
        const v = storage.getItem('valorem-' + k);
        if (v === null || storage.getItem('valesta-' + k) !== null) return;
        storage.setItem('valesta-' + k, k === 'default-profile' && v === 'valorem' ? 'valesta' : v);
        n += 1;
      });
    } catch (e) { /* storage blocked */ }
    return n;
  }

  // Copies the records of the Valorem 1.1 database into the newly created one. The old database is left untouched.
  function importLegacy(db) {
    return new Promise((resolve) => {
      let req;
      try { req = root.indexedDB.open(LEGACY_DB); } catch (e) { resolve(0); return; }
      req.onupgradeneeded = (ev) => { if (ev.oldVersion === 0) req.transaction.abort(); }; // no old database: do not create one
      req.onerror = () => resolve(0);
      req.onblocked = () => resolve(0);
      req.onsuccess = () => {
        const old = req.result;
        const names = STORES.filter((s) => old.objectStoreNames.contains(s));
        if (!names.length) { old.close(); resolve(0); return; }
        const data = {};
        const rt = old.transaction(names, 'readonly');
        names.forEach((s) => { const g = rt.objectStore(s).getAll(); g.onsuccess = () => { data[s] = g.result || []; }; });
        rt.onerror = () => { old.close(); resolve(0); };
        rt.oncomplete = () => {
          old.close();
          let count = 0;
          const wt = db.transaction(names, 'readwrite');
          names.forEach((s) => (data[s] || []).forEach((rec) => { wt.objectStore(s).put(rec); count += 1; }));
          wt.oncomplete = () => resolve(count);
          wt.onerror = () => resolve(0);
          wt.onabort = () => resolve(0);
        };
      };
    });
  }

  function open() {
    if (dbp) return dbp;
    dbp = new Promise((resolve, reject) => {
      let req;
      let created = false;
      try {
        if (!root.indexedDB) throw new Error('IndexedDB not available');
        req = root.indexedDB.open(DB, VERSION);
      } catch (e) { reject(e); return; }
      req.onupgradeneeded = (ev) => {
        const db = req.result;
        created = ev.oldVersion === 0;
        STORES.forEach((s) => { if (!db.objectStoreNames.contains(s)) db.createObjectStore(s, { keyPath: 'id' }); });
      };
      req.onsuccess = () => { const db = req.result; (created ? importLegacy(db) : Promise.resolve(0)).then(() => resolve(db)); };
      req.onerror = () => reject(req.error || new Error('IndexedDB error'));
      req.onblocked = () => reject(new Error('IndexedDB blocked'));
    });
    dbp.catch(() => { dbp = null; });
    return dbp;
  }
  const run = (database, store, mode, fn) => database.then((db) => new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    const r = fn(t.objectStore(store));
    t.oncomplete = () => resolve(r ? r.result : undefined);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error || new Error('aborted'));
  }));
  const tx = (store, mode, fn) => run(open(), store, mode, fn);
  const byUpdated = (a, b) => String(b.updated || '').localeCompare(String(a.updated || ''));
  // A record for a list: without the valuation, and with the link in short (open: the computer still has to hear something).
  function meta(rec) {
    const m = Object.assign({}, rec);
    delete m.state;
    if (m.link) m.link = Object.fromEntries(Object.entries(m.link).map(([k, l]) => [k, { name: l.name, at: l.at, theirs: l.theirs, open: !!(l.sent || l.note) }]));
    return m;
  }

  // ---------- cards ----------
  // A valuation holds its photos, half a megabyte each: a list of valuations does not read them. The card of a valuation is made
  // when a list needs it the first time. Who writes the valuation puts a new seal in the place of its card, before and after: a
  // card made meanwhile from the valuation as it was finds another seal and is not kept.
  function openCards() {
    if (cdp) return cdp;
    cdp = new Promise((resolve, reject) => {
      const req = root.indexedDB.open(CARDS, 1);
      req.onupgradeneeded = () => req.result.createObjectStore('cards', { keyPath: 'id' });
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
      req.onblocked = () => reject(new Error('IndexedDB blocked'));
    });
    cdp.catch(() => {});
    return cdp;
  }
  const cards = (mode, fn) => run(openCards(), 'cards', mode, fn);
  const old = (id) => cards('readwrite', (st) => st.put({ id, seal: Math.random().toString(36).slice(2) })).catch(() => null);
  const write = (id, job) => old(id).then(job).then((r) => old(id).then(() => r));
  const sealOf = (c) => (c ? c.seal : undefined);
  const keep = (id, seal, card) => cards('readwrite', (st) => { const g = st.get(id); g.onsuccess = () => { if (sealOf(g.result) === seal) st.put({ id, seal, v: CARD_VERSION, card }); }; return g; }).catch(() => null);
  // describe(rec): what a card says beyond the record (home.js), at once or with a promise.
  async function list(describe) {
    const ids = await tx('projects', 'readonly', (st) => st.getAllKeys());
    const kept = new Map((await cards('readonly', (st) => st.getAll()).catch(() => [])).map((c) => [c.id, c]));
    const out = [];
    for (const id of ids) {
      const c = kept.get(id);
      kept.delete(id);
      if (c && c.card && c.v === CARD_VERSION) { out.push(c.card); continue; }
      const rec = await tx('projects', 'readonly', (st) => st.get(id));
      if (!rec) continue; // deleted in the meantime
      const card = Object.assign(meta(rec), describe && await describe(rec));
      out.push(card);
      if (describe) await keep(id, sealOf(c), card);
    }
    if (kept.size) await cards('readwrite', (st) => { kept.forEach((c, id) => st.delete(id)); }).catch(() => null);
    return out.sort(byUpdated);
  }
  try { if (root.localStorage) migrateLegacyKeys(root.localStorage); } catch (e) { /* storage blocked */ }
  root.ValestaStore = {
    migrateLegacyKeys, meta,
    available: () => open().then(() => true, () => false),
    put: (rec) => write(rec.id, () => tx('projects', 'readwrite', (st) => st.put(rec))),
    get: (id) => tx('projects', 'readonly', (st) => st.get(id)),
    ids: () => tx('projects', 'readonly', (st) => st.getAllKeys()),
    del: (id) => write(id, () => tx('projects', 'readwrite', (st) => st.delete(id))),
    // Reads and writes one record with nothing in between: fn(record or undefined) gives the new one, or null to leave it as it is.
    change: (id, fn) => write(id, () => tx('projects', 'readwrite', (st) => { const g = st.get(id); g.onsuccess = () => { const rec = fn(g.result); if (rec) st.put(rec); }; return g; })),
    list,
    profiles: {
      list: () => tx('profiles', 'readonly', (st) => st.getAll()).then((all) => (all || []).sort((a, b) => String(a.label || '').localeCompare(String(b.label || '')))),
      put: (rec) => tx('profiles', 'readwrite', (st) => st.put(rec)),
      del: (id) => tx('profiles', 'readwrite', (st) => st.delete(id)),
    },
  };
})(typeof self !== 'undefined' ? self : this);
