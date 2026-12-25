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
/* ValestaHome — the first screen. Who opens Valesta the first time finds what it is and two ways to begin; who has worked with it
 * finds the valuations of this device, the last one first. What a card says of a valuation (describe) is kept by the archive
 * (store.js); the open valuation, which belongs to editor.js, is described from memory, as it is now. */
(function () {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = (s) => String(s === null || s === undefined ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let ed = null; // the functions of the editor (mount)
  let t = (k) => k;
  let list = []; // the valuations of the archive, the last changed first
  let q = ''; // what is searched

  // ---------- what a card says of a valuation ----------
  const [WIDE, HIGH] = [360, 240];
  // The cover photo, or the first one, cut to the shape of the card; '' without photos.
  const coverOf = (st) => (st.photos || []).find((p) => p.cover) || (st.photos || [])[0];
  async function picture(st) {
    const p = coverOf(st);
    if (!p) return '';
    const img = new Image();
    img.src = p.dataUrl;
    try { await img.decode(); } catch (e) { return ''; }
    const k = Math.max(WIDE / img.naturalWidth, HIGH / img.naturalHeight);
    const [w, h] = [img.naturalWidth * k, img.naturalHeight * k];
    const c = Object.assign(document.createElement('canvas'), { width: WIDE, height: HIGH });
    c.getContext('2d').drawImage(img, (WIDE - w) / 2, (HIGH - h) / 2, w, h);
    return c.toDataURL('image/jpeg', 0.72);
  }
  const facts = (st, res) => ({ type: (st.subject.propertyType || {}).code || '', demo: AppCore.isExample(st), need: Workflow.needs(st, res) });
  async function describe(rec) {
    const v = AppCore.validateState(rec.state, DEFAULT_STATE);
    return v.ok ? Object.assign(facts(v.state, MCA.compute(v.state)), { thumb: await picture(v.state) }) : {};
  }
  // The open valuation, when a person has written something in it. Its picture is made once and comes a moment later.
  const small = new Map(); // photo → picture
  const shotKey = (st) => { const p = coverOf(st); return p ? `${p.id}:${p.dataUrl.length}` : ''; };
  function current() {
    const st = ed.state();
    if (ed.untouched() || AppCore.isExample(st)) return null;
    return Object.assign(ValestaStore.meta(ed.record()), facts(st, ed.result()), { thumb: small.get(shotKey(st)) || '' });
  }
  function shoot(root) {
    const st = ed.state();
    const key = shotKey(st);
    const el = key && !small.has(key) && $(`.hc[data-id="${CSS.escape(st.meta.id)}"] .hc-pic`, root);
    if (el) picture(st).then((src) => { small.set(key, src); if (src) el.innerHTML = face({ thumb: src }); });
  }
  // The valuations of the person: the example is not one of them, as long as its property is the invented one.
  function mine() {
    const now = current();
    const rest = list.filter((r) => !r.demo && r.id !== ed.state().meta.id);
    return now ? [now].concat(rest) : rest;
  }

  // ---------- the first visit ----------
  const button = (action, icon, label, cls) => `<button type="button" class="btn${cls || ''}" data-action="${action}">${icon ? ed.ic(icon) : ''}${esc(label)}</button>`;
  const foot = () => `<p class="hm-priv">${ed.ic('shield')}<span>${esc(t('hmPriv')(ed.outside()))}</span> <button type="button" class="link" data-action="privacy">${esc(t('bPrivacy'))}</button></p>${ed.toolNote()}`;
  function hero() {
    const lang = ed.ui();
    return `<section class="hm-hero"><div class="hm-tx"><h1>${esc(t('hmT'))}</h1><p class="hm-l">${esc(t('hmLead'))}</p>
      <div class="hm-a">${button('new', '', t('hmTry'), ' btn-primary btn-lg')}${button('home-demo', '', t('hmDemo'), ' btn-lg')}</div>
      <div class="hm-b"><button type="button" class="link" data-action="open">${esc(t('hmFile'))}</button>
      ${ed.web.offered() ? `<button type="button" class="link" data-action="install">${ed.ic('download')}${esc(t('wbGet'))}</button>` : ''}
      <button type="button" class="link" data-action="pop-lang" data-key="both" aria-haspopup="listbox" aria-label="${esc(`${t('langBoth')}: ${ed.langName(lang)}`)}">${ed.ic('globe')}${esc(ed.langName(lang))}</button></div></div>
      <div class="hm-pic" aria-hidden="true"></div></section>
      <h2 class="hm-how">${esc(t('hmHow'))}</h2><ol class="hm-s">${t('hmSteps').map((x, i) => `<li><b>${esc(t('qkParts')[i])}</b><span>${esc(x)}</span></li>`).join('')}</ol>${foot()}`;
  }
  // Two pages of the example, as the report has them: the cover and, in front of it, the one with the value.
  let sample = null; // { lang, html, style }
  function pages() {
    const lang = ed.ui();
    if (!sample || sample.lang !== lang) {
      const st = AppCore.exampleFor(lang);
      st.meta.reportLang = lang;
      const box = document.createElement('template');
      box.innerHTML = Report.render(st, MCA.compute(st), { letters: ed.paper() });
      const all = Array.from(box.content.querySelectorAll('.page'));
      const two = [all[0], all.find((p) => p.dataset.sections === 'result') || all[1]];
      two.forEach((p) => p.querySelectorAll('[id]').forEach((x) => x.removeAttribute('id')));
      sample = { lang, html: two.map((p) => `<div class="hm-pg">${p.outerHTML}</div>`).join(''), style: Report.brandCss(st, ed.paper()).replace(/^[^{]*\{|\}\s*$/g, '') };
      I18N.setCurrency(Taxonomy.currencyOf(ed.state())); // the report has set its own
      if (Charts.setCurrency) Charts.setCurrency(I18N.sym());
    }
    return `<div class="report hm-rep" lang="${lang}" style="${esc(sample.style)}">${sample.html}</div>`;
  }

  // ---------- the valuations of this device ----------
  const icon = (code) => ed.ic((Taxonomy.categoryOf(code) || {}).icon || 'home');
  const face = (r) => (r.thumb ? `<img src="${esc(r.thumb)}" alt="" decoding="async">` : icon(r.type));
  const needText = (need) => `${t('qkNeedT')}: ${need.map((x) => (x.n ? t('qkNeed').comps(x.n) : t('qkNeed')[x.key])).join(', ')}`;
  function card(r, i) {
    const open = r.id === ed.state().meta.id;
    const lead = i === 0 && !q.trim();
    const need = r.need || [];
    const what = [r.municipality, Taxonomy.typeLabel(r.type, ed.ui()), r.ref].map((x) => String(x || '').trim()).filter(Boolean).join(' · ');
    return `<li class="hc${lead ? ' hc-first' : ''}" data-id="${esc(r.id)}"><button type="button" class="hc-open" data-action="arch-open" data-id="${esc(r.id)}">
      <span class="hc-pic">${face(r)}</span><span class="hc-tx"><b class="hc-t">${esc(r.title)}</b><span class="hc-m">${r.country ? `<span class="cc">${esc(r.country)}</span>` : ''}${esc(what)}</span>
      ${r.value > 0 && !need.length ? `<span class="hc-v">${esc(ed.money(r.value, r.country))}</span>` : `<span class="hc-n">${esc(needText(need))}</span>`}
      <span class="hc-d">${esc(t('archUpdated')(ed.date(r.updated)))}${r.copy ? ` <span class="copy-chip">${esc(r.copy)}</span>` : ''}${ed.chip(r)}</span></span>
      ${lead ? `<span class="btn btn-primary btn-lg hc-go" aria-hidden="true">${esc(t(open ? 'homeResume' : 'archOpen'))}</span>` : ''}</button>
      <span class="hc-a"><button type="button" class="btn btn-icon" data-action="arch-dup" data-id="${esc(r.id)}" title="${esc(t('archDup'))}" aria-label="${esc(`${t('archDup')}: ${r.title}`)}">${ed.ic('copy')}</button>
      <button type="button" class="btn btn-icon btn-del" data-action="arch-del" data-id="${esc(r.id)}" title="${esc(t('archDel'))}" aria-label="${esc(`${t('archDel')}: ${r.title}`)}">${ed.ic('trash')}</button></span></li>`;
  }
  function found() {
    const words = q.trim().toLowerCase();
    return mine().filter((r) => !words || [r.title, r.municipality, r.ref, r.brand, Taxonomy.typeLabel(r.type, ed.ui())].join(' ').toLowerCase().includes(words));
  }
  function rows() {
    const all = found();
    return all.length ? all.map(card).join('') : `<li class="empty">${esc(t('hmNone')(q.trim()))}</li>`;
  }
  const also = (action, icon, title, text, label) => `<div class="hm-also">${ed.ic(icon)}<div><b>${esc(title)}</b><p>${esc(text)}</p></div><button type="button" class="btn" data-action="${action}">${esc(label)}</button></div>`;
  function desk(n) {
    painted = rows();
    return `<div class="home-top"><div class="v-head"><h1>${esc(t('homeT'))}</h1><p class="vlead">${esc(ed.archive() ? t('hmLead2') : t('archUnavailable'))}</p></div>
      <div class="home-acts">${button('new', 'plus', t('newValuation'), ' btn-primary btn-lg')}${button('open', 'upload', t('homeOpenFile'), ' btn-lg')}</div></div>
      ${n > 1 ? `<input type="search" class="home-search" id="home-q" value="${esc(q)}" placeholder="${esc(t('archSearch'))}" aria-label="${esc(t('archSearch'))}">` : ''}
      <ul class="hlist" id="home-list">${painted}</ul>
      <div class="hm-more">${ed.web.offered() ? also('install', 'download', t('wbGet'), t(ed.web.clears ? 'wbClears' : 'wbText'), t('wbGo')) : ''}${also('phone', 'phone', t('hmPhoneT'), t(ed.phoneHow() === 'phFile' ? 'phFile' : 'hmPhone'), t(ed.phone()))}${also('home-demo', 'file', t('hmEx'), t('hmExLead'), t('hmDemo'))}</div>${foot()}`;
  }

  // ---------- for the editor ----------
  const shown = () => !!$('#tab-body[data-view="home"]');
  let painted = ''; // the cards on the screen: the same ones are not written again, so the focus and the pictures stay
  function paint() {
    const el = $('#home-list');
    const now = rows();
    if (!el || now === painted) return;
    painted = now;
    el.innerHTML = now;
    shoot(el);
  }
  async function load() {
    if (!ed.archive()) return;
    await ed.saveRest();
    list = await ValestaStore.list(describe).catch(() => []);
  }
  // The archive has changed: the cards again, or the whole screen when the first valuation has come or the last one has gone.
  function renew() {
    if (!shown() || ed.pressing(renew)) return;
    if (!!$('#home-list') !== !!mine().length) ed.draw(); else paint();
  }
  const refresh = () => load().then(renew);
  window.ValestaHome = {
    mount(functions) { ed = functions; t = ed.t; },
    describe, load, refresh,
    view: () => { const n = mine().length; return n ? desk(n) : hero(); },
    // After the screen is written: the pictures, then the list as the archive has it now.
    drawn(root) {
      const el = $('.hm-pic', root);
      const show = () => { if (el.isConnected) el.innerHTML = pages(); };
      if (el && sample && sample.lang === ed.ui()) show(); else if (el) setTimeout(show, 30); // the first time the words come before: the pages take longer
      shoot(root);
      refresh();
    },
    search(text) { q = text; paint(); },
    // The country of the last valuation of the person, and the title of one of the list.
    country: () => (mine()[0] || {}).country || '',
    title: (id) => (mine().find((r) => r.id === id) || {}).title || '',
    // The outside services in use can have changed.
    services() { const el = $('.hm-priv span'); if (el) el.textContent = t('hmPriv')(ed.outside()); },
    // One that has just been deleted.
    drop(id) { list = list.filter((r) => r.id !== id); },
  };
})();
