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
/* ValestaKeep — in the app for iPhone and iPad: a copy of every valuation and of every profile in the files of the app. The archive is in
 * the storage of the page (store.js), and that storage belongs to iOS, that can empty it after a fault. The copy is written when the
 * app goes behind another one, and after a pause in the work. At the start what the archive does not have any more comes back from its
 * copy; what the person deleted has no copy. The files stay on the device: they are not in its backups. */
(function () {
  'use strict';
  const cap = window.Capacitor;
  const store = window.ValestaStore;
  if (!store || !cap || typeof cap.getPlatform !== 'function' || cap.getPlatform() !== 'ios') return;
  const PAUSE = 20000;
  const files = (cap.Plugins && cap.Plugins.Filesystem) || cap.registerPlugin('Filesystem');
  const nameOf = (id) => `${String(id).replace(/[^\w-]/g, (c) => `~${c.codePointAt(0).toString(16)}~`)}.json`;
  const place = (path) => ({ path: `archive${path}`, directory: 'LIBRARY_NO_CLOUD' });
  const profiles = store.profiles;
  const shelves = {
    valuations: { api: store, get: store.get, put: store.put, ids: store.ids },
    profiles: { api: profiles, get: async (id) => (await profiles.list()).find((x) => x.id === id), put: profiles.put, ids: async () => (await profiles.list()).map((x) => x.id) },
  };
  const due = new Map(); // what has changed after its copy: file → { shelf, id }
  let line = Promise.resolve(); // the work on the files, one after the other: a copy never comes after the deletion of its valuation
  let timer = null;
  const next = (job) => { const p = line.then(job); line = p.catch(() => {}); return p; };

  function copy() {
    clearTimeout(timer);
    const all = [...due];
    due.clear();
    all.forEach(([file, x]) => next(async () => {
      const rec = await shelves[x.shelf].get(x.id);
      if (rec) await files.writeFile(Object.assign(place(file), { data: JSON.stringify(rec), encoding: 'utf8', recursive: true }));
    }).catch(() => { if (!due.has(file)) due.set(file, x); })); // the next time
  }
  function changed(shelf, id) {
    due.set(`/${shelf}/${nameOf(id)}`, { shelf, id });
    clearTimeout(timer);
    timer = setTimeout(copy, document.hidden ? 0 : PAUSE);
  }
  Object.entries(shelves).forEach(([shelf, { api }]) => {
    const { put, change, del } = api;
    const then = (id) => (r) => { changed(shelf, id); return r; };
    api.put = (rec) => put(rec).then(then(rec.id));
    if (change) api.change = (id, fn) => change(id, fn).then(then(id));
    api.del = (id) => {
      const file = `/${shelf}/${nameOf(id)}`;
      due.delete(file);
      return next(() => files.deleteFile(place(file)).catch(() => null).then(() => del(id)));
    };
  });

  async function back() {
    for (const [shelf, s] of Object.entries(shelves)) {
      const there = await files.readdir(place(`/${shelf}`)).then((r) => r.files.map((f) => f.name), () => []);
      const here = there.length ? new Set((await s.ids()).map(nameOf)) : null;
      for (const name of there.filter((x) => !here.has(x))) {
        try {
          const rec = JSON.parse((await files.readFile(Object.assign(place(`/${shelf}/${name}`), { encoding: 'utf8' }))).data);
          if (nameOf(rec.id) === name) await s.put(rec);
        } catch (e) { /* a copy that cannot be read: the others go on */ }
      }
    }
  }
  const { available } = store;
  store.available = () => available().then((ok) => (ok ? back().then(() => ok, () => ok) : ok));
  document.addEventListener('visibilitychange', () => { if (document.hidden) copy(); });
})();
