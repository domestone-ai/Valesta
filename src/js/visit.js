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
/* ValestaVisit — the screen of the site visit: one room at a time, its photos and its measures together, then the building, the
 * features, the equipment and the notes. The data are the same as in the steps of the property. Made for a phone in one hand; on a
 * computer the photos come from its files or from the phone.
 * The photos are in photos.js, the names of rooms and places in rooms.js, the valuation belongs to editor.js. */
(function () {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = (s) => String(s === null || s === undefined ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const PHOTOS = window.ValestaPhotos;
  let ed = null; // the functions of the editor (mount)
  let t = (k) => k;
  let f = null; // the builders of the fields
  let open = null; // the room or the place that is open: one at a time
  const S = () => ed.state().subject;
  const rooms = () => S().rooms || [];
  const { camera } = PHOTOS;
  const nameOf = (id) => Rooms.placeName(id, rooms(), ed.lang()) || t('room');
  const num = (v) => { const c = Math.round(v * 100); return ed.N(v, c % 100 === 0 ? 0 : c % 10 === 0 ? 1 : 2); };

  // ---------- the texts that follow the typing (live) ----------
  function sum() {
    const [p, all] = [ed.state().photos.length, rooms().length];
    return p || all ? t('svSum')(p, rooms().filter((r) => r.m2 > 0).length, all) : t('svLead');
  }
  function line(id) {
    const r = rooms().find((x) => x.id === id);
    const n = PHOTOS.of(id).length;
    const photos = n || !r ? t('photosCount')(n) : '';
    return (r ? [r.l > 0 && r.w > 0 ? `${num(r.l)} × ${num(r.w)}` : '', r.m2 > 0 ? `${num(r.m2)} m²` : t('svNoM'), photos] : [photos]).filter(Boolean).map((x) => `<span>${esc(x)}</span>`).join(' · ');
  }
  function live() {
    const s = $('[data-live="sv-sum"]');
    if (!s) return;
    s.textContent = sum();
    $$('.vs-item').forEach((li) => { $('.vs-t', li).textContent = ed.soft(nameOf(li.dataset.id)); $('.vs-n', li).innerHTML = line(li.dataset.id); });
    const total = $('[data-live="sv-total"]');
    if (total) total.textContent = area();
    const pos = $('[data-live="sv-pos"]');
    if (pos) pos.textContent = ed.place();
  }
  const area = () => { const m = rooms().reduce((a, r) => a + (r.m2 > 0 ? r.m2 : 0), 0); return m ? `${num(m)} m²` : ''; };

  // ---------- the screen ----------
  const photoBtn = (p, i, list) => `<button type="button" class="vs-ph" data-action="vs-photo" data-id="${esc(p.id)}" aria-label="${esc([t('pwN')(i + 1, list.length), Rooms.photoName(p, rooms(), ed.lang())].filter(Boolean).join(': '))}">${PHOTOS.thumb(p.id)}</button>`;
  function shoot(id, cls, label) {
    const cam = camera();
    const what = cam ? t('svShoot') : t('svAdd');
    return `<button type="button" class="${cls}" data-action="${cam ? 'vs-shoot' : 'vs-pick'}" data-id="${esc(id)}"${label ? '' : ` aria-label="${esc(`${what}: ${nameOf(id)}`)}" title="${esc(what)}"`}>${ed.ic(cam ? 'camera' : 'image')}${label ? esc(what) : ''}</button>`;
  }
  const gallery = (id) => `<button type="button" class="btn" data-action="vs-pick" data-id="${esc(id)}">${ed.ic('image')}${esc(t('svPick'))}</button>`;
  function album(id) {
    const list = PHOTOS.of(id);
    return `${list.length ? `<div class="vs-photos">${list.map(photoBtn).join('')}</div>` : ''}<div class="vs-acts">${shoot(id, 'btn', true)}${camera() ? gallery(id) : ''}</div>`;
  }
  function item(id, icon, body) {
    const on = open === id;
    const first = PHOTOS.of(id)[0];
    return `<li class="vs-item${on ? ' open' : ''}" data-id="${esc(id)}"><div class="vs-row"><button type="button" class="vs-open" data-action="vs-open" data-id="${esc(id)}" aria-expanded="${on}"${on ? ` aria-controls="vs-body-${esc(id)}"` : ''}>
      <span class="vs-th">${first ? PHOTOS.thumb(first.id) : ed.ic(icon)}</span><span class="vs-tx"><b class="vs-t">${esc(ed.soft(nameOf(id)))}</b><small class="vs-n">${line(id)}</small></span>${ed.ic('chev')}</button>${shoot(id, 'vs-cam')}</div>
      ${on ? `<div class="vs-body" id="vs-body-${esc(id)}">${body()}</div>` : ''}</li>`;
  }
  const measure = (i, key, label, unit, hint) => `<label class="fld"><span>${esc(label)}</span><span class="unit"><input type="text" inputmode="decimal" enterkeyhint="${hint}" autocomplete="off" data-bind="subject.rooms.${i}.${key}" data-kind="num" data-side="${key}" value="${esc(f.fmtIn(rooms()[i][key]))}"><em>${unit}</em></span></label>`;
  const room = (r, i) => item(r.id, 'door', () => `<div class="vs-sides">${measure(i, 'l', t('svL'), 'm', 'next')}<i aria-hidden="true">×</i>${measure(i, 'w', t('svW'), 'm', 'done')}<i aria-hidden="true">=</i>${measure(i, 'm2', t('svM2'), 'm²', 'done')}</div>
      ${album(r.id)}<div class="vs-end"><label class="fld"><span>${esc(t('svName'))} ${ed.langTag()}</span><input type="text" enterkeyhint="done" data-bind="subject.rooms.${i}.name" data-kind="ltext" value="${esc(Rooms.name(r.name, ed.lang()))}"></label>
      <button type="button" class="btn btn-danger" data-action="vs-del" data-id="${esc(r.id)}">${ed.ic('trash')}${esc(t('svDel'))}</button></div>`);
  const add = () => `<div class="vs-add" role="group" aria-label="${esc(t('svAddRoom'))}">${Rooms.offer(ed.category()).concat('room').map((k) => `<button type="button" data-action="vs-add" data-key="${k}">${ed.ic('plus')}${esc(Rooms.label(k, ed.lang()))}</button>`).join('')}</div>`;
  function view() {
    const s = 'subject';
    const home = ['residential', 'hospitality'].includes(ed.category());
    const cam = camera();
    const lost = PHOTOS.loose();
    const top = cam ? `<button type="button" class="btn btn-primary btn-lg" data-action="vs-shoot">${ed.ic('camera')}${esc(t('svShoot'))}</button><button type="button" class="btn btn-lg" data-action="vs-pick">${ed.ic('image')}${esc(t('svPick'))}</button>`
      : `<button type="button" class="btn btn-primary btn-lg" data-action="vs-pick">${ed.ic('image')}${esc(t('svAdd'))}</button><button type="button" class="btn btn-lg" data-action="phone">${ed.ic('phone')}${esc(t('svPhone'))}</button>`;
    return `<div class="v-head"><div class="kick">${esc(t('svT'))}</div><h1>${esc(ed.title(ed.state()))}</h1><p class="vlead" data-live="sv-sum">${esc(sum())}</p></div>
      <div class="vs-top">${top}</div>
      ${lost.length ? `<section class="card vs-loose"><h3>${esc(t('svLooseT'))} <span class="sub">${lost.length}</span></h3><p class="hint">${esc(t('svLooseLead'))}</p><div class="vs-photos">${lost.map(photoBtn).join('')}</div></section>` : ''}
      <section class="card vs-rooms"><h3>${esc(t('svRooms'))} <span class="sub" data-live="sv-total">${esc(area())}</span></h3>${rooms().length ? `<ul class="vs-list">${rooms().map(room).join('')}</ul>` : `<p class="hint">${esc(t('svRoomsNone'))}</p>`}${add()}</section>
      <section class="card vs-places"><h3>${esc(t('svPlaces'))}</h3><ul class="vs-list">${Rooms.PLACES.map((k) => item(k, 'image', () => album(k))).join('')}</ul></section>
      ${f.card(t('cFeatures'), `<div class="grid grid-3 pair">${f.fSel(`${s}.condition`, t('condition'), f.conditionOpts(), { cls: 'span-all' })}${f.fSel(`${s}.floor`, t('floor'), f.floorOpts(), { cls: 'flr' })}${f.fNum(`${s}.yearBuilt`, t('year'), { int: true })}
      ${f.fNum(`${s}.bedrooms`, t(home ? 'bedrooms' : 'roomsN'), { int: true })}${f.fNum(`${s}.bathrooms`, t(home ? 'bathrooms' : 'wcN'), { int: true })}${f.fSel(`${s}.orientation`, t('orientation'), f.orientOpts(), { cls: 'long' })}
      ${f.fSel(`${s}.energyCert`, t('energy'), f.energyOpts)}${f.fNum(`${s}.terraceM2`, t('terrace'), { unit: 'm²' })}${f.fNum(`${s}.galleryM2`, t('gallery'), { unit: 'm²' })}</div>`)}
      ${f.card(t('cEquip'), f.triRow(Object.keys(t('eq')).map((k) => [`${s}.${k}`, t('eq')[k]])))}
      ${f.card(t('cNotes'), `${f.fArea(`${s}.notes`, t('notes'), { rows: 4 })}<div class="vs-date">${f.fDate('meta.visitDate', t('visitDate'))}${ed.state().meta.visitDate === today() ? '' : `<button type="button" class="btn" data-action="vs-today">${esc(t('svToday'))}</button>`}</div>${cam && ed.here ? where() : ''}`)}
      ${ed.appCard()}`;
  }
  // Whoever visits the property stands where it is: the place on the map of the report, from the phone.
  const where = () => `<div class="vs-pos"><p><b>${esc(t('locMapT'))}</b><span data-live="sv-pos">${esc(ed.place())}</span></p><button type="button" class="btn" data-action="vs-here">${ed.ic('target')}${esc(t('geoMine'))}</button></div>`;
  const today = () => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-'); };
  // After the screen is written: the small pictures.
  const drawn = (root) => PHOTOS.paint(root);

  // ---------- what the person does ----------
  // The screen is written again with more or fewer parts: the button that was touched stays under the finger.
  function steady(b, draw) {
    const key = ['action', 'id', 'key'].map((k) => (b.dataset[k] === undefined ? '' : `[data-${k}="${CSS.escape(b.dataset[k])}"]`)).join('');
    const y = b.getBoundingClientRect().top;
    draw();
    const now = $(`#tab-body ${key}`);
    if (now) $('#main').scrollTop += now.getBoundingClientRect().top - y;
  }
  // The numbers of bedrooms and bathrooms follow the list of the rooms, until a person writes another one: that one goes up with
  // the list only when the two were equal, and never down.
  let counted = {}; // what the list has written: { id, bedrooms, bathrooms }
  function follow(change) {
    const id = ed.state().meta.id;
    if (counted.id !== id) counted = { id };
    const keys = ['residential', 'hospitality'].includes(ed.category()) ? [['bedrooms', 1], ['bathrooms', 2]] : [];
    const were = keys.map(([, g]) => Rooms.count(rooms(), g));
    change();
    keys.forEach(([k, g], i) => {
      const [now, was, n] = [S()[k], were[i], Rooms.count(rooms(), g)];
      if (n > was ? !now || now === was : n < was && now === was && counted[k] === was) { S()[k] = n || null; counted[k] = n; }
    });
  }
  // A new room at the end of the list: its id.
  function addRoom(kind) {
    const r = Object.assign({ id: AppCore.newId('r') }, Rooms.make(kind, rooms(), ed.lang()));
    follow(() => { S().rooms = rooms().concat(r); });
    open = r.id;
    return r.id;
  }
  function removeRoom(id) {
    const at = rooms().findIndex((r) => r.id === id);
    const r = rooms()[at];
    if (!r) return;
    const [valuation, before] = [ed.state().meta.id, { bedrooms: S().bedrooms, bathrooms: S().bathrooms }];
    follow(() => { S().rooms = rooms().filter((x) => x !== r); });
    const after = { bedrooms: S().bedrooms, bathrooms: S().bathrooms };
    open = null;
    ed.changed(true);
    ed.toast(t('svDelDone')(Rooms.name(r.name, ed.lang()) || t('room')), [[t('bUndo'), () => {
      if (ed.state().meta.id !== valuation || rooms().some((x) => x.id === id)) return;
      S().rooms = rooms().slice(0, at).concat(r, rooms().slice(at));
      Object.keys(before).forEach((k) => { if (S()[k] === after[k]) S()[k] = before[k]; });
      open = id;
      ed.changed(true);
    }]]);
  }
  const actions = {
    'vs-open': (b) => { open = open === b.dataset.id ? null : b.dataset.id; steady(b, ed.draw); },
    'vs-shoot': (b) => PHOTOS.pick(b.dataset.id, true),
    'vs-pick': (b) => PHOTOS.pick(b.dataset.id, false),
    'vs-photo': (b) => { const li = b.closest('.vs-item'); PHOTOS.view(b.dataset.id, (li ? PHOTOS.of(li.dataset.id) : PHOTOS.loose()).map((p) => p.id), !li); },
    'vs-add': (b) => {
      addRoom(b.dataset.key);
      steady(b, () => ed.changed(true));
      const bar = $('#link-bar'); // it stays over the page that scrolls
      const above = $('.vs-item.open').getBoundingClientRect().top - (bar.hidden ? $('#main').getBoundingClientRect().top : bar.getBoundingClientRect().bottom) - 8;
      if (above < 0) $('#main').scrollTop += above; // the new room is what comes next: it is on the screen
    },
    'vs-del': (b) => removeRoom(b.dataset.id),
    'vs-here': () => ed.here(),
    'vs-today': () => { ed.state().meta.visitDate = today(); ed.changed(true); },
  };
  window.ValestaVisit = {
    mount(functions) {
      ed = functions;
      t = ed.t;
      f = ed.fields;
      // The key at the bottom right of the keyboard: from one side to the other, then the keyboard goes.
      $('#tab-body').addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' || !e.target.matches('.vs-item input')) return;
        e.preventDefault();
        const w = e.target.dataset.side === 'l' && $('[data-side="w"]', e.target.closest('.vs-item'));
        if (w) { w.focus(); w.select(); } else e.target.blur();
      });
    },
    act(name, b) { if (!actions[name]) return false; actions[name](b); return true; },
    view, drawn, live, addRoom, removeRoom,
  };
})();
