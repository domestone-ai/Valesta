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
/* ValestaPhotos — the photos of the valuation on the screen: their import, the small pictures of the lists, and the window where a
 * photo gets its place, its caption and the cover. The places and their names are in rooms.js, the valuation belongs to editor.js.
 * Used by the site visit (visit.js) and by the step of the photos (photogrid.js). */
(function () {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = (s) => String(s === null || s === undefined ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let ed = null; // the functions of the editor (mount)
  let t = (k) => k;
  const photos = () => ed.state().photos;
  const rooms = () => ed.state().subject.rooms || [];
  const byId = (id) => photos().find((p) => p.id === id);
  // A photo of a room that is not there any more has no place either.
  const placed = (p) => Rooms.PLACES.includes(p.room) || rooms().some((r) => r.id === p.room);
  const loose = () => photos().filter((p) => !placed(p));
  const of = (place) => photos().filter((p) => p.room === place);
  const camera = () => window.matchMedia('(pointer: coarse)').matches; // a phone or a tablet: it takes the photo itself

  // ---------- small pictures ----------
  // A photo is about half a megabyte: a list shows a small copy, made when it comes on the screen the first time. The HTML names
  // the photo only, so a screen stays small and can be compared with the one before (applyRemote in editor.js).
  const SIDE = 320;
  const small = new Map(); // id → { size: length of the photo, src }
  let line = Promise.resolve(); // one after the other: the phone goes on answering
  const thumb = (id) => `<img data-thumb="${esc(id)}" alt="">`;
  const ready = (p) => { const s = small.get(p.id); return s && s.size === p.dataUrl.length ? s.src : null; };
  async function shrink(p) {
    const img = new Image();
    img.src = p.dataUrl;
    await img.decode();
    const r = Math.min(1, SIDE / Math.min(img.naturalWidth, img.naturalHeight));
    const c = Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(img.naturalWidth * r)), height: Math.max(1, Math.round(img.naturalHeight * r)) });
    const g = c.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, c.width, c.height);
    g.drawImage(img, 0, 0, c.width, c.height);
    small.set(p.id, { size: p.dataUrl.length, src: c.toDataURL('image/jpeg', 0.72) });
  }
  function paint(root) {
    $$('img[data-thumb]', root).forEach((el) => {
      const p = byId(el.dataset.thumb);
      if (!p) return;
      if (ready(p)) { el.src = ready(p); return; }
      line = line.then(async () => {
        if (!el.isConnected) return; // the screen has changed in the meantime
        if (!ready(p)) await shrink(p);
        el.src = ready(p);
      }).catch(() => {});
    });
  }

  // ---------- import ----------
  let target = null; // the room or the place of the photos that are coming
  function pick(place, shoot) {
    target = place || null;
    $(shoot ? '#file-shot' : '#file-photos').click();
  }
  // No photo came from the camera: the person went back, or Android keeps the camera closed for Valesta and opens nothing. That is said.
  async function noPhoto() {
    const sys = ed.plugin('ValestaSystem');
    const may = sys && sys.camera ? await sys.camera().catch(() => null) : null;
    if (may && !may.allowed) ed.toast(t('svNoCam'), [[t('mtSettings'), () => sys.settings()]], 9000);
  }
  async function add(files, place) {
    const list = Array.from(files || []).filter((f) => /^image\//.test(f.type) || /\.(jpe?g|png|webp|heic|heif)$/i.test(f.name));
    if (!list.length) return;
    const valuation = ed.state().meta.id;
    const bad = [];
    let n = 0;
    for (const f of list) {
      if (list.length > 1) ed.toast(t('svAdding')(n + bad.length + 1, list.length), null, 60000);
      const dataUrl = await ed.compress(f, 1800, 0.85, false).catch(() => null);
      if (ed.state().meta.id !== valuation) return; // another one is open now
      if (!dataUrl) { bad.push(f.name); continue; }
      photos().push(Object.assign({ id: AppCore.newId('p'), dataUrl, caption: Rooms.caption(f.name), cover: false }, place ? { room: place } : {}));
      n += 1;
      ed.added(); // saved and on the screen at once; the report waits for the last one
    }
    ed.changed(true);
    ed.toast(t('toastPhotos')(n, bad.join(', ')));
  }

  // ---------- the window of a photo ----------
  // { ids, i, sorting, kinds }: the photos to look at, the one on the screen; sorting: they get their place one after the other;
  // kinds: the list of the rooms to add is open.
  let box = null;
  const dlg = () => $('#dlg');
  const photo = () => box && byId(box.ids[box.i]);
  function view(id, ids, sorting) {
    if (dlg().open || !byId(id)) return;
    box = { ids: ids.slice(), i: ids.indexOf(id), sorting: !!sorting, kinds: !rooms().length, chips: '' };
    const arrow = (action, label, path) => `<button type="button" class="vw-go ${action}" data-action="${action}" aria-label="${esc(label)}" title="${esc(label)}"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg></button>`;
    dlg().classList.add('dlg-view');
    dlg().setAttribute('aria-labelledby', 'dlg-title');
    dlg().innerHTML = `<div class="dlg-head"><h2 id="dlg-title"></h2><button type="button" class="btn btn-icon" data-action="dlg-close" aria-label="${esc(t('bClose'))}">✕</button></div>
      <div class="dlg-body vw"><div class="vw-img"><img alt="">${arrow('vw-prev', t('pwPrev'), 'M15 6l-6 6 6 6')}${arrow('vw-next', t('pwNext'), 'M9 6l6 6-6 6')}</div>
      <div class="vw-side"><h3 id="vw-q">${esc(t('pwWhere'))}</h3><div class="vw-where" role="radiogroup" aria-labelledby="vw-q"></div>
      <label class="fld"><span>${esc(t('captionPh'))} ${ed.langTag()}</span><input type="text" id="vw-caption" enterkeyhint="done"></label>
      <label class="chk"><input type="checkbox" id="vw-cover"><span>${esc(t('cover'))}</span></label></div></div>
      <div class="dlg-foot"><button type="button" class="btn btn-danger" data-action="vw-del">${ed.ic('trash')}${esc(t('pwDel'))}</button><span class="grow"></span><button type="button" class="btn btn-primary" data-action="dlg-close">${esc(t('phDone'))}</button></div>`;
    draw();
    dlg().showModal();
  }
  // The parts that change, each in its place: the focus and the position of the list stay where they are.
  function draw() {
    const p = photo();
    const lang = ed.lang();
    $('#dlg-title').textContent = t('pwN')(box.i + 1, box.ids.length);
    const img = $('.vw-img img');
    if (img.dataset.id !== p.id) { img.dataset.id = p.id; img.src = p.dataUrl; }
    const chip = (key, name) => `<button type="button" role="radio" data-action="vw-put" data-key="${esc(key)}">${esc(name || t('room'))}</button>`;
    const kinds = Rooms.offer(ed.category()).concat('room').map((k) => `<button type="button" class="new" data-action="vw-make" data-key="${k}">${ed.ic('plus')}${esc(Rooms.label(k, lang))}</button>`);
    const chips = rooms().map((r) => chip(r.id, Rooms.name(r.name, lang))).join('') + (box.kinds ? kinds.join('') : `<button type="button" class="new" data-action="vw-kinds">${ed.ic('plus')}${esc(t('pwNew'))}</button>`) +
      `<i class="vw-br"></i>${Rooms.PLACES.map((k) => chip(k, Rooms.label(k, lang))).join('')}`;
    if (box.chips !== chips) { box.chips = chips; $('.vw-where').innerHTML = chips; }
    $$('.vw-where [role="radio"]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.key === p.room)));
    const c = $('#vw-caption');
    const caption = I18N.loc(p.caption, lang);
    if (c.value !== caption) c.value = caption;
    c.placeholder = Rooms.placeName(p.room, rooms(), lang); // what the report writes without a caption
    $('#vw-cover').checked = !!p.cover;
    $('.vw-prev').hidden = box.i === 0;
    $('.vw-next').hidden = box.i === box.ids.length - 1;
  }
  function go(step) {
    if (!box || !box.ids[box.i + step]) return;
    box.i += step;
    draw();
  }
  function put(place) {
    photo().room = place;
    box.kinds = false;
    ed.changed(true);
    if (!box.sorting) { draw(); return; }
    const left = box.ids.map((id, i) => [byId(id), i]).filter(([p]) => p && !placed(p)).map((x) => x[1]);
    if (!left.length) { ed.closeDialog(); ed.toast(t('pwAll')); return; }
    const next = left.find((i) => i > box.i);
    box.i = next === undefined ? left[0] : next;
    draw();
  }
  function remove() {
    const p = photo();
    const at = photos().indexOf(p);
    const valuation = ed.state().meta.id;
    photos().splice(at, 1);
    box.ids.splice(box.i, 1);
    ed.changed(true);
    if (box.ids.length) { box.i = Math.min(box.i, box.ids.length - 1); draw(); } else ed.closeDialog();
    ed.toast(t('pwDelDone'), [[t('bUndo'), () => {
      if (ed.state().meta.id !== valuation || byId(p.id)) return;
      photos().splice(at, 0, p);
      if (box) { box.ids.splice(box.i, 0, p.id); draw(); }
      ed.changed(true);
    }]]);
  }
  // The valuation has changed from outside (the other device): a photo that is gone leaves the window too.
  function refresh() {
    if (!box) return;
    const now = box.ids[box.i];
    box.ids = box.ids.filter(byId);
    if (!box.ids.length) { ed.closeDialog(); return; }
    box.i = box.ids.includes(now) ? box.ids.indexOf(now) : Math.min(box.i, box.ids.length - 1);
    draw();
  }

  const actions = {
    'vw-prev': () => go(-1),
    'vw-next': () => go(1),
    'vw-put': (b) => put(b.dataset.key),
    'vw-kinds': () => { box.kinds = true; draw(); $('.vw-where .new').focus(); },
    'vw-make': (b) => put(ed.addRoom(b.dataset.key)),
    'vw-del': remove,
  };
  function field(e) {
    if (!box) return;
    if (e.target.id === 'vw-caption') { I18N.setLoc(photo(), 'caption', ed.lang(), e.target.value); ed.changed(false); }
    if (e.target.id === 'vw-cover' && e.type === 'change') { const p = photo(); photos().forEach((x) => { x.cover = x === p && e.target.checked; }); ed.changed(true); }
  }
  window.ValestaPhotos = {
    mount(functions) {
      ed = functions;
      t = ed.t;
      const d = dlg();
      let from = null; // a finger moves the photo to the side: the one before or the one after
      d.addEventListener('pointerdown', (e) => { from = box && e.target.closest('.vw-img') ? e.clientX : null; });
      d.addEventListener('pointerup', (e) => { const x = from === null ? 0 : e.clientX - from; from = null; if (Math.abs(x) > 44) go(x < 0 ? 1 : -1); });
      d.addEventListener('pointercancel', () => { from = null; });
      d.addEventListener('input', field);
      d.addEventListener('change', field);
      d.addEventListener('keydown', (e) => {
        if (!box) return;
        if (e.key === 'Enter' && e.target.id === 'vw-caption') { e.preventDefault(); e.target.blur(); }
        if (/^Arrow(Left|Right)$/.test(e.key) && !e.target.closest('input, .vw-where')) { e.preventDefault(); go(e.key === 'ArrowLeft' ? -1 : 1); }
      });
      d.addEventListener('close', () => { box = null; d.classList.remove('dlg-view'); });
      ['#file-shot', '#file-photos'].forEach((s) => $(s).addEventListener('change', (e) => { const files = Array.from(e.target.files); e.target.value = ''; add(files, target); target = null; }));
      $('#file-shot').addEventListener('cancel', noPhoto);
    },
    act(name, b) { if (!actions[name]) return false; if (box) actions[name](b); return true; },
    thumb, paint, pick, add, view, refresh, loose, of, camera,
  };
})();
