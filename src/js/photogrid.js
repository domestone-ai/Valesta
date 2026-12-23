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
/* ValestaPhotoGrid — the step of the photos: where they come from, then a card for each one, in the order of the report, with its
 * place, its caption and the star of the cover. A photo changes its place in the order with the mouse, with a finger or with the
 * arrows of the keyboard. The import, the small pictures and the window of a photo are in photos.js. */
(function () {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = (s) => String(s === null || s === undefined ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const PHOTOS = window.ValestaPhotos;
  let ed = null; // the functions of the editor (mount)
  let t = (k) => k;
  const list = () => ed.state().photos;
  const rooms = () => ed.state().subject.rooms || [];
  const placeOf = (p) => Rooms.placeName(p.room, rooms(), ed.lang());

  // ---------- the screen ----------
  const button = (action, icon, label, cls) => `<button type="button" class="btn ${cls || ''}" data-action="${action}">${icon ? ed.ic(icon) : ''}${esc(label)}</button>`;
  function card(p, i, all) {
    const n = t('pwN')(i + 1, all.length);
    const place = placeOf(p);
    const id = esc(p.id);
    return `<li class="ft-card" data-id="${id}"><button type="button" class="ft-img" data-action="ft-open" data-id="${id}" aria-label="${esc(n + (place ? `: ${place}` : ''))}">${PHOTOS.thumb(p.id)}<b aria-hidden="true">${i + 1}</b></button>
      <button type="button" class="ft-star" data-action="ft-cover" data-id="${id}" aria-pressed="${!!p.cover}" aria-label="${esc(`${t('cover')}: ${n}`)}" title="${esc(t('cover'))}">${ed.ic('star')}</button>
      <div class="fld bare"><input type="text" enterkeyhint="done" data-bind="photos.${i}.caption" data-kind="ltext" value="${esc(I18N.loc(p.caption, ed.lang()))}" placeholder="${esc(place || t('captionPh'))}" aria-label="${esc(`${t('captionPh')}: ${n}`)}"></div>
      <div class="ft-row"><button type="button" class="ft-where${place ? '' : ' none'}" data-action="ft-open" data-id="${id}" data-key="where">${esc(place || t('ftNone'))}</button>
      <button type="button" class="ft-grip" data-action="ft-grip" data-id="${id}" aria-label="${esc(`${t('ftMove')}: ${n}`)}" title="${esc(t('ftHow'))}">${ed.ic('grip')}</button></div></li>`;
  }
  function view() {
    const all = list();
    const lost = PHOTOS.loose();
    const mixed = lost.length < all.length && Rooms.sort(all, rooms()).some((p, i) => p !== all[i]);
    const from = PHOTOS.camera() ? `<div class="vs-top">${button('ft-shoot', 'camera', t('svShoot'), 'btn-primary btn-lg')}${button('photo-add', 'image', t('svPick'), 'btn-lg')}</div>`
      : `<div class="dropzone${all.length ? ' slim' : ''}" id="dropzone">${ed.ic('image')}<p><b>${esc(t('dropzone'))}</b><span>${esc(t('dropSub'))}</span></p><div class="row-actions">${button('photo-add', '', t('svAdd'), 'btn-primary')}${button('phone', 'phone', t('svPhone'))}</div></div>`;
    const tools = (lost.length ? button('ft-loose', 'image', t('ftLoose')(lost.length)) : '') + (mixed ? button('ft-sort', 'list', t('ftSort')) : '');
    return ed.card(t('photosT'), `${from}<p class="hint">${esc(t('photosHint'))}</p>${tools ? `<div class="row-actions">${tools}</div>` : ''}
      ${all.length ? `<ol class="ft-grid">${all.map(card).join('')}</ol>` : ''}<p class="sr-only" id="ft-say" role="status"></p>`, t('photosCount')(all.length));
  }
  const drawn = (root) => PHOTOS.paint(root);

  // ---------- the order ----------
  function move(id, to) {
    const all = list();
    const from = all.findIndex((p) => p.id === id);
    const at = Math.max(0, Math.min(all.length - 1, to));
    if (from < 0 || at === from) return false;
    all.splice(at, 0, all.splice(from, 1)[0]);
    ed.changed(true);
    return true;
  }
  // The photos in the order of these ids; one that has come in the meantime goes to the end.
  function arrange(ids) {
    const rank = new Map(ids.map((id, i) => [id, i]));
    list().sort((a, b) => (rank.has(a.id) ? rank.get(a.id) : ids.length) - (rank.has(b.id) ? rank.get(b.id) : ids.length));
    ed.changed(true);
  }
  function sort() {
    const [valuation, was] = [ed.state().meta.id, list().map((p) => p.id)];
    arrange(Rooms.sort(list(), rooms()).map((p) => p.id));
    ed.toast(t('ftSorted'), [[t('bUndo'), () => { if (ed.state().meta.id === valuation) arrange(was); }]]);
  }
  function key(e) {
    const grip = e.target.closest('.ft-grip');
    if (!grip) return;
    const [id, n] = [grip.dataset.id, list().length];
    const at = list().findIndex((p) => p.id === id);
    const to = { ArrowLeft: at - 1, ArrowUp: at - 1, ArrowRight: at + 1, ArrowDown: at + 1, Home: 0, End: n - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    if (!move(id, to)) return;
    const li = $(`.ft-card[data-id="${CSS.escape(id)}"]`); // the screen is new, the focus is on the same photo again
    if (li) li.scrollIntoView({ block: 'nearest' });
    setTimeout(() => { const say = $('#ft-say'); if (say) say.textContent = t('pwN')(to + 1, n); }, 60);
  }

  // ---------- a photo carried with the mouse or a finger ----------
  // { id, li, main, pointer, x, y, dx, dy, on }: the card follows the pointer, which keeps its distance (dx, dy) from the corner of
  // the card; the others make room. on: it has left its place (a touch alone moves nothing).
  let held = null;
  let carried = false; // the click that ends the movement is no click on the grip
  const START = 5; // px
  const EDGE = 72; // px from the edge of the page where it begins to scroll
  const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function down(e) {
    const grip = e.target.closest('.ft-grip');
    if (!grip || held || e.button > 0) return;
    const li = grip.closest('.ft-card');
    const r = li.getBoundingClientRect();
    carried = false;
    held = { id: li.dataset.id, li, main: $('#main'), pointer: e.pointerId, x: e.clientX, y: e.clientY, dx: e.clientX - r.left, dy: e.clientY - r.top, on: false };
    grip.setPointerCapture(e.pointerId);
  }
  // Where a card is in the page, without the movement that is going on.
  const corner = (li) => { const r = li.parentElement.getBoundingClientRect(); return { left: r.left + li.offsetLeft, top: r.top + li.offsetTop }; };
  function follow() {
    const { li, x, y, dx, dy } = held;
    const at = corner(li);
    li.style.transform = `translate(${x - dx - at.left}px, ${y - dy - at.top}px) scale(1.03)`;
  }
  // The card under the pointer gives its place to the one that is carried; the others slide to their new places.
  function makeRoom() {
    const { li, x, y } = held;
    const cards = Array.from(li.parentElement.children);
    const over = cards.find((c) => { const at = corner(c); return c !== li && x >= at.left && x < at.left + c.offsetWidth && y >= at.top && y < at.top + c.offsetHeight; });
    if (!over) return;
    const before = cards.map(corner);
    if (cards.indexOf(over) < cards.indexOf(li)) over.before(li); else over.after(li);
    if (still()) return;
    cards.forEach((c, i) => {
      const now = corner(c);
      const [a, b] = [before[i].left - now.left, before[i].top - now.top];
      if (c !== li && (a || b)) c.animate([{ transform: `translate(${a}px, ${b}px)` }, { transform: 'none' }], { duration: 160, easing: 'ease-out' });
    });
  }
  function frame() {
    if (!held || !held.on) return;
    if (!held.li.isConnected) { held = null; return; } // the screen has been written again: a change of the other device
    const { main, y } = held;
    const r = main.getBoundingClientRect();
    const out = y < r.top + EDGE ? y - r.top - EDGE : y > r.bottom - EDGE ? y - r.bottom + EDGE : 0;
    if (out) { const top = main.scrollTop; main.scrollTop += Math.max(-EDGE, Math.min(EDGE, out)) / 5; if (main.scrollTop !== top) makeRoom(); }
    follow();
    requestAnimationFrame(frame);
  }
  function go(e) {
    if (!held || e.pointerId !== held.pointer) return;
    const first = !held.on;
    if (first && Math.hypot(e.clientX - held.x, e.clientY - held.y) < START) return;
    [held.x, held.y] = [e.clientX, e.clientY];
    if (first) {
      held.on = true;
      ed.closeStep(); // this movement is a step of its own for Undo
      held.li.classList.add('carried');
      requestAnimationFrame(frame);
    }
    makeRoom();
    follow();
  }
  function drop(e) {
    if (!held || e.pointerId !== held.pointer) return;
    const { id, li, on } = held;
    held = null;
    if (!on) return;
    carried = true;
    setTimeout(() => { carried = false; }, 0);
    const to = li.isConnected ? Array.from(li.parentElement.children).indexOf(li) : -1;
    if (e.type === 'pointercancel' || to < 0 || !move(id, to)) ed.draw(); // back where it was
  }

  const photo = (b) => list().find((p) => p.id === b.dataset.id);
  const actions = {
    'ft-shoot': () => PHOTOS.pick(null, true),
    'ft-open': (b) => PHOTOS.view(b.dataset.id, list().map((p) => p.id)),
    'ft-cover': (b) => { const p = photo(b); const on = !p.cover; list().forEach((x) => { x.cover = x === p && on; }); ed.changed(true); },
    'ft-loose': () => { const ids = PHOTOS.loose().map((p) => p.id); PHOTOS.view(ids[0], ids, true); },
    'ft-sort': sort,
    'ft-grip': () => { if (!carried) ed.toast(t('ftHow')); },
  };
  window.ValestaPhotoGrid = {
    mount(functions) {
      ed = functions;
      t = ed.t;
      const body = $('#tab-body');
      body.addEventListener('keydown', key);
      body.addEventListener('pointerdown', down);
      body.addEventListener('pointermove', go);
      ['pointerup', 'pointercancel'].forEach((type) => body.addEventListener(type, drop));
      body.addEventListener('contextmenu', (e) => { if (e.target.closest('.ft-grip')) e.preventDefault(); }); // a long touch carries, it opens no menu
    },
    act(name, b) { if (!actions[name]) return false; actions[name](b); return true; },
    view, drawn,
  };
})();
