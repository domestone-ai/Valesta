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
/* Valesta — editor UI (17 languages). Depends on MCA, DEFAULT_STATE, ASSETS, Charts, I18N, REPORT_I18N, Report, AppCore, UI_I18N. */
(function () {
  'use strict';
  const STORE_KEY = 'valesta-state-v2';
  const UILANG_KEY = 'valesta-ui-lang';
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const debounce = (fn, ms) => { let t; return function () { clearTimeout(t); const a = arguments; t = setTimeout(() => fn.apply(null, a), ms); }; };

  let state = null;
  let res = null;
  let step = 'identity';   // current step of the valuation (Workflow.PHASES)
  let part = 1;            // current screen of the short path: 1 the property | 2 the comparables | 3 the value and the report
  let screen = 'home';     // 'home' (valuations) | 'quick' (short path) | 'step' | 'visit' (site visit) | 'link' (page of a phone)
  let bare = false;        // nobody has written in the open valuation yet: it is not kept
  let ctxTab = 'preview';  // context panel: 'preview' | 'ai' | 'issues'
  let flow = null;         // Workflow.stepStatus of the last refresh
  let rv = null;           // Review.run of the last refresh
  let palItems = [];
  let palIdx = 0;
  let selComp = null;
  let compOpen; // the comparable whose form is open (openComp); null: none; undefined: nobody has touched one yet
  let lastTotal = null; // value shown in the header, to mark a change (refreshTop)
  // Preview: zoom ('fit' = page width, 'page' = whole page, or a factor) and "follow the step", kept on the device.
  const PV_KEY = 'valesta-preview';
  const pvPrefs = (() => { try { return JSON.parse(localStorage.getItem(PV_KEY) || 'null') || {}; } catch (e) { return {}; } })();
  let zoom = pvPrefs.zoom === 'page' || (typeof pvPrefs.zoom === 'number' && pvPrefs.zoom >= 0.25 && pvPrefs.zoom <= 1.6) ? pvPrefs.zoom : 'fit';
  let pvFollow = pvPrefs.follow !== false;
  const savePv = () => { try { localStorage.setItem(PV_KEY, JSON.stringify({ zoom, follow: pvFollow, top: pvPrefs.top || 0 })); } catch (e) { /* this visit only */ } };
  // Location map, normal or enlarged, kept on the device.
  let mapBig = (() => { try { return localStorage.getItem('valesta-map-big') === '1'; } catch (e) { return false; } })();
  let storageWarned = false;
  let uiLang = 'it';
  let logoTarget = 'logoLight';
  let lastFit = {};
  let robCache = { key: '', value: null };
  let storeOk = false;
  let mapView = null;            // interactive map of the location card (MapView)
  const geoUi = { panel: null, results: null, target: null, after: null, crs: '', view: null, focusPoi: null };
  const GEO_KEY = 'valesta-geocoder';  // address search service chosen on this device
  const TILES_KEY = 'valesta-maptiles'; // tile address set by the user
  const MAPS_KEY = 'valesta-maps-consent'; // outside map tiles allowed on this device (with the date)
  const GEODATA_KEY = 'valesta-geodata';   // public geodata services for the assistant (with the date)
  const AI_KEY = 'valesta-ai-consent';     // the AI services that the person has agreed to, each with its date (assistant.js)
  const VOICE_KEY = 'valesta-voice';       // who writes what is dictated: { use: 'browser' | 'system' }, with the date (assistant.js)
  const hist = { undo: [], redo: [], last: null, timer: null, field: null }; // field: where the last step is being written
  const LIVE = { on: false, version: 0, timer: null, pushTimer: null, busy: false, failures: 0, synced: null, names: new Map() }; // names: the pictures and their names (Sync.slim)
  const CURRENT_KEY = 'valesta-current';
  const WAY_KEY = 'valesta-way'; // how a valuation opens on this device: 'quick' (the short path) or 'steps'
  const VERSION = '1.2';
  const PROFILE_KEY = 'valesta-profiles';
  const DEFAULT_PROFILE_KEY = 'valesta-default-profile';
  let myProfiles = [];
  // Native shell (Capacitor, Android / iOS): files go through the share sheet, printing through the native print service.
  const CAP = window.Capacitor;
  const NATIVE = !!(CAP && typeof CAP.isNativePlatform === 'function' && CAP.isNativePlatform());
  const FILES = (window.ValestaDesktop && window.ValestaDesktop.files) || null; // the Windows app: it writes the PDF, and knows when a file is saved
  // How much the phone enlarges the letters of the interface, and those of the pages of the report (layout.js).
  const enlarged = (name) => Number(document.documentElement.style.getPropertyValue(name)) || 1;
  const LETTERS = { get page() { return enlarged('--letters'); }, get paper() { return enlarged('--letters-paper'); } };
  // The link between the phone and the computer: the phone's side (mobile.js) or the computer's (phone.js).
  const LINK = window.ValestaMobile.on ? window.ValestaMobile : window.ValestaPhone;
  // The phone and the computer together, as the label of the button: on a phone the link to the computer, on a computer the link to
  // the phone. The browser of a phone only says how it is done: the short path does not offer it there.
  const linkLabel = () => (LINK === window.ValestaPhone && LINK.label === 'mtLink' ? '' : LINK.label);
  const GUIDE_PHONE = 5; // the line of the short guide on the phone and the QR code: not where only a file can go (phone.js)
  // The page that the computer gives to a phone: one valuation, nothing kept on the phone.
  const GUEST = LINK.guest();
  // The photos, the site visit, the first screen and the short path: modules of their own.
  const PHOTOS = window.ValestaPhotos;
  const PHOTOGRID = window.ValestaPhotoGrid;
  const VISIT = window.ValestaVisit;
  const [HOME, WEB] = [window.ValestaHome, window.ValestaWebApp];
  const QUICK = window.ValestaQuick;
  const PASTE = window.ValestaPasteBox;
  const nativePlugin = (name) => { if (!CAP) return null; try { return (CAP.Plugins && CAP.Plugins[name]) || (CAP.registerPlugin ? CAP.registerPlugin(name) : null); } catch (e) { return null; } };

  // ---------- i18n ----------
  // A text missing in the language of the app is shown in English.
  const tRaw = (k) => { const v = (UI_I18N[uiLang] || UI_I18N.en)[k]; return v == null ? (UI_I18N.en[k] == null ? k : UI_I18N.en[k]) : v; };
  // After the slash of «€/m²» Safari and Firefox can go to a new line: with a word joiner (an invisible sign) the unit stays whole.
  const whole = (x) => x.replace(/\/(?=[mм]²)/g, '/\u2060');
  // ¤ in UI strings stands for the currency of the valuation.
  const curText = (x) => (typeof x === 'string' && x.includes('¤') ? whole(I18N.withCurrency(x)) : x);
  const t = (k) => { const v = tRaw(k); return typeof v === 'function' ? (...a) => curText(v(...a)) : curText(v); };
  const RL = () => (state && state.meta && state.meta.reportLang) || 'es';
  const N = (v, d) => I18N.fmt(v, d || 0, uiLang);
  const EUR = (v) => I18N.money(v, uiLang);
  const PM2 = (v) => whole(I18N.perM2(v, uiLang));
  const PC = (v, d, signed) => I18N.pct(v, d || 0, uiLang, signed); // of a share: 0.081 → 8,1%
  const shortMoney = (v) => (v < 1e6 ? EUR(v) : new Intl.NumberFormat(I18N.LOCALE[uiLang], { style: 'currency', currency: I18N.currency(), notation: 'compact', maximumFractionDigits: 2 }).format(v));
  // An amount of a valuation that is not the open one, in the currency of its country.
  function moneyOf(v, country) {
    I18N.setCurrency(Taxonomy.currencyOf({ meta: { country } }));
    try { return EUR(v); } finally { I18N.setCurrency(Taxonomy.currencyOf(state)); }
  }
  const CURS = () => I18N.sym();
  const coded = (cls) => (CURS().length > 1 ? ` ${cls || 'long'}` : ''); // a currency without a sign, as HUF: its amounts need more room (app.css)
  const ENERGY = [['', '—'], ['A', 'A'], ['B', 'B'], ['C', 'C'], ['D', 'D'], ['E', 'E'], ['F', 'F'], ['G', 'G']];
  const orientOpts = () => ['', 'N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO', 'TODAS'].map((k) => [k, t('orient')[k]]);
  const floorOpts = () => [['', t('nd')], [0, t('floorsGround')]].concat(Array.from({ length: 15 }, (_, i) => [i + 1, t('floorsN')(i + 1)]));
  const conditionOpts = () => [['', t('nd')]].concat(Object.keys(MCA.CONDITIONS).map((k) => [k, L3(MCA.CONDITIONS[k])]));
  const sourceOpts = () => Object.keys(MCA.SOURCES).map((k) => [k, L3(MCA.SOURCES[k])]);
  // Factor names: Italian, English and Spanish are in the factor; the other languages from the report language packs.
  const factorLabel = (f) => {
    const base = MCA.FACTORS.find((x) => x.id === f.id) || {};
    const pack = window.REPORT_I18N && window.REPORT_I18N[uiLang];
    const tr = pack && pack.engine && pack.engine.factors && pack.engine.factors[f.id];
    return f['label_' + uiLang] || base['label_' + uiLang] || (tr && tr[0]) || f.label_en || base.label_en || f.label_it || f.label_es;
  };

  // ---------- storage ----------
  function storage() { if (GUEST) return null; try { return window.localStorage; } catch (e) { return null; } }
  let editedAt = Date.now(); // the last change of the open valuation
  const titleOf = (st) => [st.subject.address, st.subject.floorDoor].filter(Boolean).join(' · ') || t('newDoc');
  let held = null; // what the open valuation agreed with every computer (mobile.js): its record of the archive keeps it
  const recordOf = (st, value, at, link) => ({
    id: AppCore.ensureId(st), updated: new Date(at).toISOString(), title: titleOf(st), municipality: st.subject.municipality || '', value, reportLang: st.meta.reportLang || 'es',
    brand: st.brand && st.brand.name, ref: st.meta.reportNo || '', country: st.meta.country || '', copy: st.meta.copy || '', state: st, link: link || undefined,
  });
  const record = () => recordOf(state, res ? numbers().total : null, editedAt, held);
  let unsaved = true;
  const saveRest = () => (unsaved ? saveNow() : Promise.resolve(true));
  function saveNow() {
    unsaved = false;
    if (GUEST || bare) return Promise.resolve(true); // for a guest the link keeps what the computer does not have yet (mobile.js)
    AppCore.ensureId(state);
    try { localStorage.setItem(CURRENT_KEY, state.meta.id); } catch (e) { /* ignore */ }
    const archived = storeOk ? ValestaStore.put(record()).then(() => true, () => false) : Promise.resolve(false);
    return archived.then((ok) => {
      const saved = AppCore.saveLocal(storage(), STORE_KEY, ok ? Object.assign({}, state, { photos: [], attachments: [] }) : state);
      if (ok) WEB.keep(); else if (!saved && !storageWarned) { storageWarned = true; toast(t('toastStorage')); }
      return ok || saved;
    });
  }
  const scheduleSave = debounce(saveNow, 800);
  const lastId = () => { try { return localStorage.getItem(CURRENT_KEY); } catch (e) { return null; } };
  // Another valuation takes the place of the open one: the open one is saved first, and the changes that come from the phone wait.
  let replaced = Promise.resolve();
  function replaceOpen(job) {
    const done = replaced.then(leave).then(saveNow).then(job);
    replaced = done.catch(() => {});
    return done;
  }

  // ---------- toast ----------
  let toastTimer;
  // Inside the window that is open, when there is one: outside it nothing can be touched.
  function toastBox() {
    const el = $('#toast') || Object.assign(document.createElement('div'), { id: 'toast', className: 'toast' });
    el.setAttribute('role', 'status');
    const place = $('#dlg').open ? $('#dlg') : document.body;
    if (el.parentNode !== place) place.appendChild(el);
    return el;
  }
  function toast(msg, actions, ms) {
    const el = toastBox();
    el.innerHTML = `<span>${esc(msg)}</span>` + (actions || []).map((a, i) => `<button data-ti="${i}">${esc(a[0])}</button>`).join('');
    (actions || []).forEach((a, i) => { el.querySelector(`[data-ti="${i}"]`).onclick = () => { el.classList.remove('show'); a[1](); }; });
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), ms || (actions && actions.length ? 9000 : 4200));
  }

  // ---------- market data on loan (AppCore.settleMarket) ----------
  // They leave with the town or the country they belong to: the message says it, and one touch puts them back as data of this valuation.
  function marketLeft(town, market, lead) {
    const id = state.meta.id;
    toast([lead, town && t('mkGone')(town)].filter(Boolean).join(' '), town ? [[t('bUndo'), () => {
      if (state.meta.id !== id) return;
      state.market = market;
      AppCore.ownMarket(state);
      changed(true);
    }]] : []);
  }
  function settleTown(lead) {
    const market = state.market;
    const town = AppCore.settleMarket(state);
    if (!town) return false;
    marketLeft(town, market, lead);
    changed(false);
    return true;
  }
  // The valuer works on them: from now on they belong to this valuation.
  function ownMarket() {
    if (!(state.market || {}).loan) return;
    AppCore.ownMarket(state);
    const n = $('.loan-note');
    if (n) n.remove();
  }

  // ---------- field builders ----------
  const get = (p) => AppCore.getPath(state, p);
  const fmtIn = (v, d) => (v == null || v === '' ? '' : typeof v === 'number' ? I18N.plain(v, uiLang, d) : String(v));
  const eg = (s) => I18N.plain(s, uiLang); // the example in an empty field
  // An amount shows its thousands; while somebody writes in its field it is a plain number (bindGlobal).
  const fmtAmount = (v) => (typeof v === 'number' ? N(v, v % 1 ? 2 : 0) : fmtIn(v));
  const cls = (o) => (o && o.cls ? ' ' + o.cls : '');
  // A number and a date are short (class s): where the page is narrow two of them stand on a line, the other fields take it
  // whole (app.css). The class w keeps one on a line of its own, and so does a currency without a sign: its code and its digits need the room.
  const short = (o) => (/(^| )w( |$)/.test((o && o.cls) || '') || (o && o.money && CURS().length > 1) ? '' : ' s') + cls(o);
  const langTag = () => `<i class="lt" title="${esc(t('langBadge')(RL().toUpperCase()))}">${RL().toUpperCase()}</i>`;
  function fText(p, label, o) {
    o = o || {};
    return `<label class="fld${cls(o)}"><span>${esc(I18N.soft(label))}</span><input type="text" data-bind="${p}" data-kind="text" value="${esc(get(p) == null ? '' : get(p))}"${o.ph ? ` placeholder="${esc(o.ph)}"` : ''}${o.type ? ` inputmode="${o.type}"` : ''}></label>`;
  }
  function fLText(p, label, o) {
    o = o || {};
    // o.exact: show only the text of the report language (no fallback to another language), as for the cover texts.
    const raw = get(p);
    const v = o.exact ? (raw && typeof raw === 'object' && !Array.isArray(raw) ? raw[RL()] || raw._ || '' : raw || '') : I18N.loc(raw, RL());
    const kind = o.exact ? 'ltextx' : 'ltext';
    if (o.area) return `<label class="fld${cls(o)}"><span>${esc(I18N.soft(label))} ${langTag()}</span><textarea data-bind="${p}" data-kind="${kind}" rows="${o.rows || 3}"${o.ph ? ` placeholder="${esc(o.ph)}"` : ''}>${esc(v)}</textarea></label>`;
    return `<label class="fld${cls(o)}"><span>${esc(I18N.soft(label))} ${langTag()}</span><input type="text" data-bind="${p}" data-kind="${kind}" value="${esc(v)}"${o.ph ? ` placeholder="${esc(o.ph)}"` : ''}></label>`;
  }
  // o.money: an amount, shown with its thousands and read with them ("1.500" and "1,500" are one thousand five hundred).
  function fNum(p, label, o) {
    o = o || {};
    return `<label class="fld${short(o)}${o.money ? ` amt${coded('amt-c')}` : ''}"><span>${esc(I18N.soft(label))}</span><span class="unit"${o.unit ? ` style="--u:${String(o.unit).length}"` : ''}><input type="text" inputmode="decimal" data-bind="${p}" data-kind="${o.int ? 'int' : o.money ? 'amount' : 'num'}" value="${esc((o.money ? fmtAmount : fmtIn)(get(p)))}"${o.ph ? ` placeholder="${esc(o.ph)}"` : ''}>${o.unit ? `<em>${esc(o.unit)}</em>` : ''}</span></label>`;
  }
  function fPct(p, label, o) {
    o = o || {};
    const v = get(p);
    return `<label class="fld${short(o)}"><span>${esc(I18N.soft(label))}</span><span class="unit" style="--u:1"><input type="text" inputmode="decimal" data-bind="${p}" data-kind="pct" value="${esc(v == null ? '' : fmtIn(Math.round(v * 10000) / 100))}"><em>%</em></span></label>`;
  }
  function fDate(p, label, o) {
    return `<label class="fld${short(o)}"><span>${esc(I18N.soft(label))}</span><input type="date" data-bind="${p}" data-kind="text" value="${esc(get(p) || '')}"></label>`;
  }
  function fSel(p, label, opts, o) {
    o = o || {};
    const v = get(p);
    const numeric = opts.some((x) => typeof x[0] === 'number');
    return `<label class="fld${cls(o)}"><span>${esc(I18N.soft(label))}</span><select data-bind="${p}" data-kind="${numeric ? 'seln' : 'text'}">` +
      opts.map((x) => `<option value="${esc(x[0])}"${String(x[0]) === String(v == null ? '' : v) ? ' selected' : ''}>${esc(x[1])}</option>`).join('') + '</select></label>';
  }
  // def: value shown when the field was never set (e.g. cover blocks shown by default)
  const fChk = (p, label, def) => `<label class="chk"><input type="checkbox" data-bind="${p}" data-kind="bool"${(get(p) === undefined ? def : get(p)) ? ' checked' : ''}><span>${esc(label)}</span></label>`;
  // A feature that a person may not know: one touch for yes, two for no, three to take the answer back.
  const said = (v) => (v == null ? 'na' : v ? 'yes' : 'no');
  const triLabel = (label, v) => `${label}: ${t('tri')[said(v)]}`;
  const fTri = (p, label) => `<button type="button" class="tri tri-${said(get(p))}" data-action="tri" data-bind="${p}" data-label="${esc(label)}" aria-label="${esc(triLabel(label, get(p)))}"><i aria-hidden="true"></i><span>${esc(label)}</span></button>`;
  const triRow = (list) => `<div class="pills">${list.map(([p, label]) => fTri(p, label)).join('')}</div><p class="hint">${esc(t('triHint'))}</p>`;
  function turn(b) {
    const p = b.dataset.bind;
    const v = { na: true, yes: false, no: null }[said(get(p))];
    AppCore.setPath(state, p, v);
    b.className = `tri tri-${said(v)}`;
    b.setAttribute('aria-label', triLabel(b.dataset.label, v));
    aiTouch(p, b);
    changed(false);
  }
  // A long text without a language of its own, for who makes the valuation. The note of the example has its words in every language:
  // they are read in that of the app, and what the person writes takes their place.
  function fArea(p, label, o) {
    o = o || {};
    return `<label class="fld${cls(o)}"><span>${esc(I18N.soft(label))}</span><textarea data-bind="${p}" data-kind="text" rows="${o.rows || 3}">${esc(I18N.loc(get(p), uiLang))}</textarea></label>`;
  }
  function fColor(p, label, fallback) {
    const v = get(p) || fallback || '#365C76';
    return `<label class="fld"><span>${esc(I18N.soft(label))}</span><span class="color"><input type="color" data-bind="${p}" data-kind="color" value="${esc(v)}"><input type="text" data-bind="${p}" data-kind="hex" value="${esc(v)}" maxlength="7" aria-label="${esc(label)}"></span></label>`;
  }
  // ---------- parts that stay closed ----------
  // What is rare is closed, and its line says what it holds. Open or closed is remembered while the valuation is open: the page is
  // written again at every change (viewHtml writes it from here, so two texts of the same page are equal: adopt).
  const folds = new Map();
  const foldAttr = (key, open) => ` data-fold="${esc(key)}"${(folds.has(key) ? folds.get(key) : open) ? ' open' : ''}`;
  const firstWords = (v, n) => { const s = String(v == null ? '' : v).replace(/\*\*/g, '').replace(/\s+/g, ' ').trim(); return s.length > n ? `${s.slice(0, n).replace(/\s\S*$/, '')}…` : s; };
  // o: open (as it is the first time), tag (HTML after the title), cls.
  function fold(key, title, sum, body, o) {
    const x = o || {};
    return `<details class="${x.cls || 'card'} fold"${foldAttr(key, x.open)}><summary>${ic('chev')}<b>${esc(title)}</b>${x.tag || ''}<span class="sub"${x.live ? ` data-live="${x.live}"` : ''}>${esc(firstWords(sum, 140))}</span></summary><div class="fold-b">${body}</div></details>`;
  }
  const card = (title, body, sub, extra) => `<section class="card"><h3>${esc(title)}${sub ? ` <span class="sub">${esc(sub)}</span>` : ''}<span class="grow"></span>${extra || ''}</h3>${body}</section>`;
  const btn = (action, label, o) => `<button type="button" class="btn btn-sm${o && o.cls ? ' ' + o.cls : ''}" data-action="${action}"${o && o.i != null ? ` data-i="${o.i}"` : ''}${o && o.id ? ` data-id="${esc(o.id)}"` : ''}${o && o.key ? ` data-key="${esc(o.key)}"` : ''}${o && o.title ? ` title="${esc(o.title)}" aria-label="${esc(o.title)}"` : ''}>${label}</button>`;

  // ---------- chrome (topbar, menu, tabs) ----------
  // ---------- icons (interface v2) ----------
  const ICONS = {
    home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/>',
    store: '<path d="M3 9l1.5-5h15L21 9"/><path d="M4 9v11h16V9"/><path d="M3 9h18"/><path d="M9 20v-6h6v6"/>',
    box: '<path d="M3 7l9-4 9 4-9 4-9-4z"/><path d="M3 7v10l9 4 9-4V7"/><path d="M12 11v10"/>',
    briefcase: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 012-2h4a2 2 0 012 2v2"/><path d="M3 13h18"/>',
    factory: '<path d="M3 20V10l6 4V10l6 4V5h6v15z"/><path d="M7 17h2M12 17h2"/>',
    bed: '<path d="M3 19V7"/><path d="M3 14h18v5"/><path d="M21 14v-2a3 3 0 00-3-3h-7v5"/><circle cx="7" cy="11" r="2"/>',
    land: '<path d="M3 19l6-8 4 5 3-4 5 7z"/><circle cx="17" cy="6.5" r="2"/>',
    car: '<path d="M5 15l1.6-5h10.8L19 15"/><rect x="3" y="15" width="18" height="4" rx="1.5"/><path d="M7 19v1.5M17 19v1.5"/>',
    grip: '<path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01"/>',
    star: '<path d="M12 3l2.6 5.5 6 .8-4.4 4.2 1.1 6L12 16.6 6.7 19.5l1.1-6L3.4 9.3l6-.8z"/>',
    pin: '<path d="M12 21s-7-6.2-7-11a7 7 0 0114 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
    upload: '<path d="M12 16V4"/><path d="M7 9l5-5 5 5"/><path d="M4 16v4h16v-4"/>',
    file: '<path d="M14 3H6v18h12V7z"/><path d="M14 3v4h4"/><path d="M9 12h6M9 16h6"/>',
    play: '<circle cx="12" cy="12" r="9"/><path d="M10 8.5l5 3.5-5 3.5z"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
    sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15l.7 1.9 1.9.7-1.9.7-.7 1.9-.7-1.9-1.9-.7 1.9-.7z"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    alert: '<path d="M12 4l9 16H3z"/><path d="M12 10v4"/><path d="M12 17.3v.2"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3a14 14 0 010 18 14 14 0 010-18z"/>',
    download: '<path d="M12 4v11"/><path d="M7 10.5l5 5 5-5"/><path d="M4 20h16"/>',
    link: '<path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1"/>',
    db: '<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6"/><path d="M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3"/>',
    chev: '<path d="M9 6l6 6-6 6"/>',
    map: '<path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/>',
    chart: '<path d="M4 20V11M10 20V5M16 20v-6M2 20h20"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    panel: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M14 4v16"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    share: '<circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M8.3 10.8l7.4-3.6M8.3 13.2l7.4 3.6"/>',
    code: '<path d="M8 7l-5 5 5 5M16 7l5 5-5 5"/>',
    list: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>',
    trash: '<path d="M4 7h16"/><path d="M10 11v6M14 11v6"/><path d="M6 7l1 13h10l1-13"/><path d="M9 7V4h6v3"/>',
    fitw: '<path d="M3 12h18"/><path d="M7 8l-4 4 4 4M17 8l4 4-4 4"/>',
    fitp: '<rect x="6" y="3" width="12" height="18" rx="1.5"/><path d="M9 8h6M9 12h6M9 16h4"/>',
    target: '<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="8"/><path d="M12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3"/>',
    expand: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
    shrink: '<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>',
    camera: '<path d="M4 8h3.2l1.6-2.6h6.4L16.8 8H20a1.5 1.5 0 011.5 1.5V18a1.5 1.5 0 01-1.5 1.5H4A1.5 1.5 0 012.5 18V9.5A1.5 1.5 0 014 8z"/><circle cx="12" cy="13.4" r="3.6"/>',
    image: '<rect x="3" y="4.5" width="18" height="15" rx="2"/><circle cx="8.5" cy="10" r="1.6"/><path d="M4 17.5l5-4.5 3.5 3 3.5-3.5 4 4"/>',
    door: '<path d="M6 20.5v-16a1 1 0 011-1h10a1 1 0 011 1v16"/><path d="M3.5 20.5h17"/><path d="M14.5 12.5h.01"/>',
    phone: '<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M10.5 18.5h3"/>',
    save: '<path d="M4.5 4h12l3 3v13h-15z"/><path d="M8 4v5h7V4"/><path d="M8 20v-6h8v6"/>',
    printer: '<path d="M7 9V4h10v5"/><path d="M7 17H4a1 1 0 01-1-1v-6a1 1 0 011-1h16a1 1 0 011 1v6a1 1 0 01-1 1h-3"/><path d="M7 14h10v6H7z"/>',
    shield: '<path d="M12 3l7.5 2.8v5.4c0 4.6-3.1 8-7.5 9.8-4.4-1.8-7.5-5.2-7.5-9.8V5.8z"/><path d="M8.8 12l2.3 2.3 4.2-4.6"/>',
    again: '<path d="M4 12a8 8 0 108-8 8 8 0 00-6.3 3.1L4 9"/><path d="M4 4v5h5"/>',
    heart: '<path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0112 7a4.3 4.3 0 017.5 2.8C19.5 15.4 12 20 12 20z"/>',
    message: '<path d="M4 5h16v11h-8.5L7 20v-4H4z"/><path d="M8 9h8M8 12.5h5"/>',
    dots: '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3"/>',
    pen: '<path d="M4 20l1-4.5L16.5 4a1.8 1.8 0 012.6 0l.9.9a1.8 1.8 0 010 2.6L8.5 19z"/><path d="M14 6.5l3.5 3.5"/>',
    fitted: '<path d="M4 8V5h10v3M9 5v13M7 18h4"/><path d="M18 9v9M15.5 15.5L18 18l2.5-2.5"/>',
    copy: '<rect x="8.5" y="8.5" width="12" height="12" rx="1.5"/><path d="M15.5 8.5v-4a1 1 0 00-1-1h-10a1 1 0 00-1 1v10a1 1 0 001 1h4"/>',
    back: '<path d="M15 6l-6 6 6 6"/>',
    up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
    down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
    qr: '<rect x="3.5" y="3.5" width="6.5" height="6.5" rx="1"/><rect x="14" y="3.5" width="6.5" height="6.5" rx="1"/><rect x="3.5" y="14" width="6.5" height="6.5" rx="1"/><path d="M14 14h2.5v2.5M20.5 14v3M14 20.5h3M20.5 20.5h.01"/>',
  };
  const ic = (n) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ''}</svg>`;
  const langName = (l) => (I18N.LANG_NAMES && I18N.LANG_NAMES[l]) || String(l).toUpperCase();
  // The panel (preview, AI, checks) stands beside the steps on wide screens; everywhere else it opens over the page.
  const drawerMode = () => screen !== 'step' || window.matchMedia('(max-width: 1240px)').matches;
  const phoneMode = () => window.matchMedia('(max-width: 760px)').matches;
  // A label of the modules ({ it, en, es } object) in the language of the app; other languages from the packs.
  const L3 = (o) => (!o ? '' : typeof o === 'string' ? o : UI_I18N.text(o, uiLang));
  // Redrawing a part of the page must not lose the keyboard focus: the element with the same id or data-* keys gets it
  // back, with the caret where it was.
  const FOCUS_KEYS = ['bind', 'action', 'step', 'ctx', 'key', 'i', 'id', 'kind', 'f'];
  function focusKey(scope) {
    const el = document.activeElement;
    if (!el || el === document.body || !scope || !scope.contains(el)) return null;
    const ds = el.dataset || {};
    const attrs = FOCUS_KEYS.filter((k) => ds[k] != null).map((k) => `[data-${k}="${CSS.escape(ds[k])}"]`).join('');
    const sel = el.id ? `#${CSS.escape(el.id)}` : attrs ? el.tagName.toLowerCase() + attrs + (el.type === 'radio' ? `[value="${CSS.escape(el.value)}"]` : '') : null;
    if (!sel) return null;
    return { sel, caret: typeof el.selectionStart === 'number' ? [el.selectionStart, el.selectionEnd] : null };
  }
  function restoreFocus(k, scope) {
    if (!k || !scope) return;
    const el = scope.querySelector(k.sel);
    if (!el || el === document.activeElement) return;
    el.focus({ preventScroll: true });
    if (k.caret && typeof el.setSelectionRange === 'function') { try { el.setSelectionRange(k.caret[0], k.caret[1]); } catch (e) { /* not a text field */ } }
  }

  function renderChrome() {
    document.documentElement.lang = uiLang;
    document.title = t('docTitle');
    const labels = { new: ['bNew', 'tNew'], open: ['bOpen', 'tOpen'], save: ['bSave', 'tSave'], 'export-html': ['bHtml', 'tHtml'], print: ['bPdf', 'tPdf'],
      undo: ['bUndo', 'tUndo'], redo: ['bRedo', 'tRedo'], archive: ['bArchive', 'tArchive'], share: ['bShare', 'tShare'],
      privacy: ['bPrivacy', 'tPrivacy'], 'profile-export': ['profileExport', 'profileHint'], 'profile-import': ['profileImport', 'profileHint'], 'zoom-in': ['zoomIn', 'zoomIn'], 'zoom-out': ['zoomOut', 'zoomOut'],
      'layout-reset': ['layoutReset', 'layoutReset'], install: ['wbGet', 'wbText'], versions: ['verNew', 'verNew'], phone: [LINK.label, LINK.how] };
    $$('#menu [data-action], .top [data-action], .pv-toolbar [data-action]').forEach((b) => {
      const l = labels[b.dataset.action];
      if (!l) return;
      $$('.lbl', b).forEach((sp) => { sp.textContent = t(l[0]); });
      b.title = t(l[1]);
      b.setAttribute('aria-label', t(l[0]));
    });
    $$('#menu .mi[data-icon]').forEach((x) => { x.innerHTML = ic(x.dataset.icon); });
    $('#menu-btn').title = t('bMenu');
    $('#menu-btn').setAttribute('aria-label', t('bMenu'));
    [['#menu-title-file', 'menuFile'], ['#menu-title-profile', 'profileT'], ['#menu-title-lang', 'langBoth'], ['#menu-lang-hint', 'langMenuHint'],
      ['#menu-title-report', 'reportOnly'], ['#menu-title-ui', 'appOnly']]
      .forEach(([sel, k]) => { const el = $(sel); if (el) el.textContent = t(k); });
    if (window.ValestaSupport) window.ValestaSupport.relabel(); // Help: support the project, send feedback
    // Version, with the commit of the code and its date ("+": changes not committed), set by build.py.
    const bi = window.VALESTA_BUILD;
    const ver = $('#menu-version');
    ver.textContent = bi && bi.time ? t('versionBuilt')(VERSION, fmtDate(bi.time)) + (bi.commit ? ` · ${bi.commit}${bi.dirty ? '+' : ''}` : '') : `${t('version')} ${VERSION}`;
    ver.title = bi && bi.dirty ? t('buildDirty') : '';
    $('#live-badge').title = t('liveOn');
    $('#m-share').hidden = !(NATIVE || (navigator.canShare && typeof File === 'function'));
    // Menu: app and report together, the app only, the report only; each button opens the list of the 17 languages.
    [['both', uiLang, 'langBoth'], ['ui', uiLang, 'uiLang'], ['report', RL(), 'reportLang']].forEach(([key, l, k]) => {
      const b = $(`#menu [data-action="pop-lang"][data-key="${key}"]`);
      if (!b) return;
      $('.cc', b).textContent = l.toUpperCase();
      $('.lbl', b).textContent = langName(l) + (key === 'both' && RL() !== uiLang ? ` · ${RL().toUpperCase()}` : '');
      b.setAttribute('aria-label', `${t(k)}: ${langName(l)}`);
    });
    // shell v2
    $('#brand-link').setAttribute('aria-label', `Valesta · ${t('crumbHome')}`);
    $('#crumbs').setAttribute('aria-label', t('crumbHome'));
    $('#cmd-ico').innerHTML = ic('search');
    $('#cmd-ph').textContent = t('cmdPh');
    $('#cmd-btn').setAttribute('aria-label', `${t('cmdPh')} (Ctrl K)`);
    $('#cmd-btn').dataset.tip = `${t('cmdPh')} · Ctrl K`;
    $('#export-ico').innerHTML = ic('download');
    $('#export-lbl').textContent = t('bExport');
    $('#tb-export').title = t('tExport');
    $('#tb-export').setAttribute('aria-label', t('bExport'));
    $('#ctx-toggle').innerHTML = ic('eye');
    $('#ctx-toggle').title = t('tPanel');
    $('#ctx-toggle').setAttribute('aria-label', t('tPanel'));
    // The assistant has its own entry, apart from the search: it opens the AI tab of the panel.
    $('#ai-ico').innerHTML = ic('sparkle');
    $('#ai-lbl').textContent = t('ctxAI');
    $('#tb-ai').setAttribute('aria-label', t('aiBtn'));
    $('#tb-ai').dataset.tip = t('aiBtn');
    $('#ctx-close').setAttribute('aria-label', t('bClose'));
    $('#ctx').setAttribute('aria-label', t('tPanel'));
    $('#side').setAttribute('aria-label', Workflow.PHASES.map((p) => Workflow.phaseLabel(p.id, uiLang)).join(' · '));
    paintFullBtn(document.body.classList.contains('pv-full'));
    // Preview tools: icons with their name (accessible name and tooltip).
    [['#pv-fitw', 'pvFitW', 'fitw'], ['#pv-fitp', 'pvFitP', 'fitp'], ['#pv-chap', 'pvChapters', 'list'], ['#pv-follow', 'pvFollow', 'target']].forEach(([sel, k, icon]) => {
      const b = $(sel);
      if (!b) return;
      b.innerHTML = ic(icon);
      b.setAttribute('aria-label', t(k));
      b.dataset.tip = sel === '#pv-follow' ? `${t(k)} · ${t('pvFollowT')}` : t(k);
    });
    paintPvTools();
    $('#pal-ico').innerHTML = ic('search');
    $('#pal-input').setAttribute('aria-label', t('palPh'));
    $('#pal-dlg').setAttribute('aria-label', t('cmdPh')); $('#pal-x').setAttribute('aria-label', t('bClose'));
    $('#pal-foot').innerHTML = `<span><kbd>↑</kbd> <kbd>↓</kbd> ${esc(t('palNav'))}</span><span><kbd>↵</kbd> ${esc(t('palRun'))}</span><span><kbd>Esc</kbd> ${esc(t('palEsc'))}</span>`;
    $('#bottomnav').setAttribute('aria-label', $('#side').getAttribute('aria-label'));
    $('#bottomnav').innerHTML = `<button type="button" data-action="visit">${ic('camera')}<span>${esc(t('svNav'))}</span></button>` +
      Workflow.PHASES.map((p) => `<button type="button" data-phase="${p.id}">${ic(p.icon)}<span>${esc(Workflow.phaseLabel(p.id, uiLang))}</span></button>`).join('');
    updateUndoButtons();
    renderCtxTabs();
    $('#tb-phone').innerHTML = ic('phone');
    LINK.relabel();
  }

  // ---------- context panel (preview, AI, checks) ----------
  function renderCtxTabs() {
    const n = flow ? flow.issues.length : 0;
    $('#ctx-t-preview').innerHTML = `${ic('eye')}${esc(t('ctxPreview'))}`;
    const nAi = AIReview.counts(state && state.aiLog).open;
    $('#ctx-t-ai').innerHTML = `${ic('sparkle')}${esc(t('ctxAI'))}${nAi ? ` <span class="cnt ai">${nAi}</span>` : ''}`;
    $('#ctx-t-issues').innerHTML = `${ic('alert')}${esc(t('ctxIssues'))}${n ? ` <span class="cnt warn">${n}</span>` : ''}`;
    $$('#ctx-tabs [data-ctx]').forEach((b) => { const on = b.dataset.ctx === ctxTab; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); });
  }
  function setCtx(tab, open) {
    const before = ctxTab;
    ctxTab = ['preview', 'ai', 'issues'].includes(tab) ? tab : 'preview';
    $('#preview-pane').hidden = ctxTab !== 'preview';
    $('#pane-ai').hidden = ctxTab !== 'ai';
    $('#pane-issues').hidden = ctxTab !== 'issues';
    // Another tab of the panel: its content fades in (app.css), the ink of the tabs slides to it (motion.js).
    if (before !== ctxTab) replay($({ preview: '#preview-pane', ai: '#pane-ai', issues: '#pane-issues' }[ctxTab]), 'pane-enter');
    renderCtxTabs();
    if (ctxTab === 'issues') renderIssues();
    if (open) $('#ctx').classList.add('open');
    showPages();
  }
  function toggleCtx() {
    if (document.body.classList.contains('pv-full')) return setFullPreview(false);
    if ($('#ctx').classList.contains('open')) closeCtx(); else setCtx(ctxTab, true);
  }
  // The focus does not stay in a closed panel: it goes back to the button that opens it.
  function closeCtx() { const c = $('#ctx'); if (c.contains(document.activeElement)) $('#ctx-toggle').focus({ preventScroll: true }); c.classList.remove('open'); }
  function setFullPreview(on) {
    document.body.classList.toggle('pv-full', !!on);
    if (on) setCtx('preview');
    paintFullBtn(on);
    showPages();
  }
  function renderIssues() {
    const el = $('#pane-issues');
    if (!el || !flow) return;
    el.innerHTML = flow.issues.length ? flow.issues.map((x, i) => `<div class="iss ${x.level}">${ic('alert')}<div><b>${esc(L3(x.title))}</b>${L3(x.detail) ? `<p>${esc(whole(L3(x.detail)))}</p>` : ''}</div>
      <div class="iss-a"><button type="button" class="link" data-action="iss-go" data-i="${i}">${esc(t('issGo'))} · ${esc(Workflow.stepLabel(x.step, uiLang))}</button>${window.ValestaAI ? `<button type="button" class="link ai" data-action="iss-fix" data-i="${i}">${esc(t('issFix'))}</button>` : ''}</div></div>`).join('')
      : `<div class="iss ok">${ic('check')}<div><b>${esc(t('issNone'))}</b></div></div>`;
  }
  // The preview follows the step, unless "follow the step" is off: it scrolls to the report page linked to it.
  let pvStep = ''; // the step that it has followed
  function syncPreview() {
    if (!pvFollow || screen !== 'step' || !pvSeen()) return;
    pvStep = step;
    const a = Workflow.STEPS[step] && Workflow.STEPS[step].anchor;
    const el = step === 'style' ? stylePage() : a === 'cover' ? $('#report .page--cover') : a ? $('#sec-' + a) : null;
    const page = el && el.closest('.page');
    if (!page) return;
    showPage(page, el);
    page.classList.add('hl');
    setTimeout(() => page.classList.remove('hl'), 1200);
  }

  // ---------- popovers: country, property type, language, purpose ----------
  let popFrom = null; // the button of the open list: it takes the focus back
  function openPop(kind, anchor, mode) {
    const pop = $('#pop');
    popFrom = anchor;
    const T = Taxonomy;
    const cur = (state.subject.propertyType || {}).code;
    let html = '';
    if (kind === 'country') {
      html = `<div class="pop-h">${esc(t('tCountry'))}</div>` + T.countries(uiLang).map((c) => `<button type="button" class="pop-i${c.code === state.meta.country ? ' on' : ''}" role="option" data-action="set-country" data-key="${c.code}"><span class="cc">${c.code}</span><span>${esc(T.countryName(c.code, uiLang))}</span><span class="r">${c.currency}</span></button>`).join('');
    } else if (kind === 'lang') {
      // The 17 languages, for app and report together (both), the app only (ui) or the report only (report).
      const m = { both: ['langBoth', 'set-lang', 'data-lang', uiLang], ui: ['uiLang', 'set-ul', 'data-ul', uiLang], report: ['reportLang', 'set-rl', 'data-rl', RL()] }[mode] || [];
      const [title, action, attr, cur] = m.length ? m : ['langBoth', 'set-lang', 'data-lang', uiLang];
      html = `<div class="pop-h">${esc(t(title))}</div>` + AppCore.langsByName(uiLang).map((l) => `<button type="button" class="pop-i${l === cur ? ' on' : ''}" role="option" data-action="${action}" ${attr}="${l}"><span class="cc">${l.toUpperCase()}</span><span>${esc(langName(l))}</span></button>`).join('');
    } else if (kind === 'type') {
      html = T.CATEGORIES.map((c) => `<div class="pop-h">${esc(L3(c.label))}</div>` + T.typesOf(c.id).map((x) => `<button type="button" class="pop-i${x.code === cur ? ' on' : ''}" role="option" data-action="set-type" data-key="${x.code}">${ic(c.icon)}<span>${esc(L3(x.label))}</span></button>`).join('')).join('');
    } else if (kind === 'purpose') {
      html = `<div class="pop-h">${esc(t('purposeLabel'))}</div>` + T.PURPOSES.map((p) => `<button type="button" class="pop-i${p.code === state.meta.purposeCode ? ' on' : ''}" role="option" data-action="set-purpose" data-key="${p.code}"><span>${esc(L3(p.label))}</span></button>`).join('');
    }
    if (kind === 'chapters') {
      // Chapters of the report as drawn in the preview: number and title of each section (continuation pages left out).
      const secs = $$('#report .sec-head[id^="sec-"]');
      html = `<div class="pop-h">${esc(t('pvChapters'))} · ${esc(t('pages')($$('#report .page').length))}</div>` + (secs.length ? secs.map((h) => `<button type="button" class="pop-i" role="option" data-action="pv-goto" data-key="${esc(h.id)}"><span class="cc">${esc(((h.querySelector('.sec-num') || {}).textContent || '').trim())}</span><span>${esc(((h.querySelector('.sec-title') || h).textContent || '').trim())}</span></button>`).join('')
        : '<p class="hint" style="margin:6px 10px">—</p>');
    }
    if (kind === 'profile') {
      // What can be done with a profile, besides using it.
      const p = findProfile(mode);
      if (!p) return;
      const item = (action, icon, k, cls) => `<button type="button" class="pop-i${cls || ''}" role="menuitem" data-action="${action}" data-id="${esc(p.id)}">${ic(icon)}<span>${esc(t(k))}</span></button>`;
      html = `<div class="pop-h">${esc(p.label)}</div>` + (defaultProfileId() === p.id ? '' : item('prof-default', 'star', 'profMakeDefault')) + (p.builtin ? '' : item('prof-rename', 'pen', 'profRename')) +
        item('prof-dup', 'copy', 'profDup') + item('prof-export', 'download', 'profExport') + (p.builtin ? '' : item('prof-del', 'trash', 'profDel', ' pop-del'));
    }
    if (kind === 'fit') {
      // The pages whose text was made smaller, with the chapter they belong to.
      html = `<div class="pop-h">${esc(t('fitInfo')(Object.keys(lastFit).length))}</div>` + Object.keys(lastFit).map((n) => `<button type="button" class="pop-i" role="menuitem" data-action="pv-page" data-key="${esc(n)}"><span class="cc">${esc(n)}</span><span>${esc(chapterOf(n))}</span><span class="r">${PC(lastFit[n])}</span></button>`).join('');
    }
    pop.innerHTML = html;
    pop.setAttribute('role', kind === 'profile' || kind === 'fit' ? 'menu' : 'listbox');
    // Under what opens it, inside the edges of the screen. The keyboard of a phone that comes or goes changes the height of the page:
    // the list stays, in its new place (placePop, with what follows the size of the window).
    placePop.at = anchor;
    placePop();
    pop.hidden = false;
    const f = $('.pop-i.on', pop) || $('.pop-i', pop);
    if (f) { f.focus(); f.scrollIntoView({ block: 'nearest' }); }
  }
  const closePop = () => { const p = $('#pop'); if (p && !p.hidden) p.hidden = true; };
  // Closed with a choice or with Escape: the focus goes back to the button that opened the list.
  function leavePop() {
    closePop();
    if (popFrom && popFrom.isConnected) popFrom.focus({ preventScroll: true });
  }
  function onPopKey(e) {
    const items = $$('#pop .pop-i');
    const at = items.indexOf(document.activeElement);
    const to = { ArrowDown: Math.min(at + 1, items.length - 1), ArrowUp: Math.max(at - 1, 0), Home: 0, End: items.length - 1 }[e.key];
    if (at < 0 || to === undefined) return false;
    e.preventDefault();
    items[to].focus();
    return true;
  }

  // ---------- command bar ----------
  function openPalette(q) {
    $('#palette').hidden = false;
    const inp = $('#pal-input');
    inp.placeholder = t(phoneMode() || document.documentElement.dataset.letters ? 'cmdPh' : 'palPh'); // Safari cuts a long one without dots
    renderPal(inp.value = q || '');
    roomForPal();
    inp.focus();
  }
  function closePalette() { if (!$('#palette').hidden) $('#palette').hidden = true; }
  function renderPal(q) {
    const share = NATIVE || (navigator.canShare && typeof File === 'function');
    const off = GUEST ? ['go:home', 'go:new', 'go:quick', 'act:open', 'act:save', 'act:paste', 'act:phone'] : [];
    palItems = Workflow.commands(q, uiLang).filter((x) => (x.ai ? !!window.ValestaAI && !GUEST : true) && (x.id !== 'act:share' || share) && !off.includes(x.id));
    palIdx = 0;
    paintPal();
  }
  function paintPal() {
    const G = t('palGroups');
    const groups = Array.from(new Set(palItems.map((x) => x.group)));
    $('#pal-list').innerHTML = palItems.length ? groups.map((g) => `<div class="pg">${esc(G[g] || g)}</div>` + palItems.map((it, i) => (it.group !== g ? '' :
      `<button type="button" class="pi${i === palIdx ? ' on' : ''}${it.ai ? ' is-ai' : ''}" role="option" aria-selected="${i === palIdx}" data-pi="${i}">${ic(it.ai ? 'sparkle' : it.group === 'export' ? 'download' : it.group === 'go' ? 'chev' : 'check')}<span>${esc(it.label)}</span>${it.hint ? `<small>${esc(it.hint)}</small>` : ''}</button>`)).join('')).join('')
      : `<div class="pg">${esc(t('palNone'))}</div>`;
  }
  function runCmd(it) {
    if (!it) return;
    closePalette();
    const [kind, key] = it.id.split(':');
    if (kind === 'go') return key === 'home' ? goHome() : key === 'new' ? goNew() : key === 'visit' ? goVisit() : key === 'quick' ? takeWay('quick') : takeWay('steps', key);
    if (kind === 'act') {
      if (key === 'save') return saveProject();
      if (key === 'open') return $('#file-open').click();
      if (key === 'undo') return undo();
      if (key === 'redo') return redo();
      if (key === 'preview') return setFullPreview(true);
      if (key === 'phone') return LINK.open();
      if (key === 'paste') return openPaste();
      if (key === 'export-pdf') return printPdf();
      if (key === 'export-html') return exportHtml();
      if (key.startsWith('lang-')) return setLangBoth(key.slice(5));
    }
    if (kind === 'ai' && window.ValestaAI) window.ValestaAI.ask(it.text);
  }
  // The language is no word of the valuation: one in which nobody has written stays so, and the untouched example is the one of
  // the new language.
  let wordless = false;
  function reportIn(l) {
    state.meta.reportLang = l;
    wordless = true;
    try { renderChrome(); changed(true); } finally { wordless = false; }
  }
  function setLangBoth(l) {
    l = I18N.LANGS.includes(l) ? l : 'en';
    uiLang = l;
    try { localStorage.setItem(UILANG_KEY, uiLang); } catch (e) { /* ignore */ }
    if (bare && AppCore.isExample(state)) loadState(example(), { fresh: true }); else reportIn(l);
    if (window.ValestaAI) window.ValestaAI.relabel();
  }

  // ---------- sidebar: phases and steps ----------
  // State of a step for the interface, from Workflow.stepStatus (unchanged): a step with open checks shows them, even when
  // it is optional; "warn" without checks means started, with essentials still missing. Each state has its own shape.
  const ST_SVG = {
    ok: '<circle cx="8" cy="8" r="7" class="f"/><path d="M4.9 8.3l2.1 2.1 4.1-4.5" class="k"/>',
    part: '<circle cx="8" cy="8" r="6.2" class="o"/><path d="M8 1.8a6.2 6.2 0 010 12.4z" class="f"/>',
    warn: '<path d="M8 1.6l6.9 12.3H1.1z" class="f"/><path d="M8 6.3v3.4M8 11.7v.1" class="k"/>',
    todo: '<circle cx="8" cy="8" r="6.2" class="o"/>',
    opt: '<circle cx="8" cy="8" r="6.2" class="o d"/>',
  };
  function stepState(id) {
    const x = flow && flow.byStep[id];
    if (!x) return 'todo';
    if (x.issues > 0) return 'warn';
    return x.status === 'warn' ? 'part' : x.status;
  }
  const stepIcon = (id) => { const s = stepState(id); return `<svg class="st st-${s}" viewBox="0 0 16 16" aria-hidden="true">${ST_SVG[s] || ST_SVG.todo}</svg>`; };
  // A step that opens is in sight in the list, above the foot that stays there; a list that the person has moved is left as it is.
  let listAt = '';
  function inSight() {
    const side = $('#side'), on = side.querySelector('[aria-current]');
    const at = on ? on.dataset.step || on.dataset.action : '';
    if (at === listAt) return;
    listAt = at;
    if (!on) return;
    const box = side.getBoundingClientRect(), b = on.getBoundingClientRect(); // not scrollIntoView: it can move the page too
    const low = b.bottom - (box.bottom - side.querySelector('.side-foot').offsetHeight - 8), high = box.top + 8 - b.top;
    if (low > 0) side.scrollTop += low; else if (high > 0) side.scrollTop -= high;
  }
  function renderSide() {
    const f = flow;
    const st = (id) => (f ? f.byStep[id] : { status: 'todo', badge: '', issues: 0 });
    const aiSteps = new Set(Array.from(AIReview.openPaths(state && state.aiLog)).map(Workflow.stepForPath));
    const nIss = f ? f.issues.length : 0;
    const comp = f ? f.completeness : 0;
    const comps = (res && res.comps) || [];
    const keep = focusKey($('#side'));
    const here = screen === 'visit';
    $('#side').innerHTML = `<button type="button" class="btn newval" data-action="new">${ic('plus')}${esc(t('newValuation'))}</button>` +
      `<button type="button" class="step side-visit${here ? ' on' : ''}" data-action="visit"${here ? ' aria-current="page"' : ''}>${ic('camera')}<span class="step-l">${esc(t('svNav'))}</span></button>` +
      Workflow.PHASES.map((p, n) => {
        const ph = f && f.phases[p.id];
        // "2/4": steps complete without open checks, out of the steps of the phase.
        const count = ph ? `<span class="phd-c" title="${esc(t('phaseDone')(ph.done, ph.of))}"><span aria-hidden="true">${ph.done}/${ph.of}</span><span class="sr-only">${esc(t('phaseDone')(ph.done, ph.of))}</span></span>` : '';
        return `<div class="phase"><div class="phd"><span class="phd-n">${n + 1}</span><span class="phd-l">${esc(Workflow.phaseLabel(p.id, uiLang))}</span>${count}</div>` +
        p.steps.map((id) => {
          const x = st(id);
          const s = stepState(id);
          const on = screen === 'step' && id === step;
          const used = comps.filter((c) => c && c.include).length;
          const badge = !x.badge ? '' : id === 'comps' && comps.length
            ? `<span class="sbadge" title="${esc(t('compsCount')(comps.length, used))}">${esc(x.badge)}</span>`
            : `<span class="sbadge warn" title="${esc(t('vsOpen')(x.issues))}"><span aria-hidden="true">${esc(x.badge)}</span><span class="sr-only">${esc(t('vsOpen')(x.issues))}</span></span>`;
          return `<button type="button" class="step${on ? ' on' : ''}" data-step="${id}"${on ? ' aria-current="step"' : ''}>${stepIcon(id)}<span class="step-l">${esc(I18N.soft(Workflow.stepLabel(id, uiLang)))}</span><span class="sr-only"> (${esc(t('stLabel')[s] || '')})</span>${aiSteps.has(id) || badge ? `<span class="step-m">${aiSteps.has(id) ? `<span class="sbadge ai" title="${esc(t('aiqToReview'))}"><span aria-hidden="true">✦</span><span class="sr-only">${esc(t('aiqToReview'))}</span></span>` : ''}${badge}</span>` : ''}</button>`;
        }).join('') + '</div>';
      }).join('') +
      // Completeness counts the essentials filled in; the checks count the problems found: two measures, both always visible.
      `<div class="side-foot"><div class="prog-h${comp >= 100 ? ' full' : ''}"><span>${esc(comp >= 100 ? t('compFull') : t('compLabel'))}</span>${comp >= 100 ? ic('check') : `<b>${PC(comp / 100)}</b>`}</div>` +
      `<div class="prog-bar${comp >= 100 ? ' full' : ''}" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${comp}" aria-label="${esc(t('compLabel'))}"><i style="width:${comp}%"></i></div>` +
      `<button type="button" class="side-checks${nIss ? ' has' : ''}" data-ctx="issues">${ic(nIss ? 'alert' : 'check')}<span>${esc(nIss ? t('vsOpen')(nIss) : t('vsClear'))}</span>${ic('chev')}</button></div>`;
    restoreFocus(keep, $('#side'));
    inSight();
    const ph = Workflow.phaseOf(step);
    $$('#bottomnav button').forEach((b) => {
      const on = b.dataset.phase ? screen === 'step' && !!ph && ph.id === b.dataset.phase : screen === 'visit';
      b.classList.toggle('on', on);
      if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
  }

  // ---------- AI review queue: the AI proposes, the professional decides ----------
  const PATH_LABELS = { 'subject.yearBuilt': 'year', 'subject.areaBuilt': 'qkArea', 'subject.areaUseful': 'usefulShort', 'subject.areaBuiltCommon': 'builtCommon', 'subject.address': 'address',
    'subject.municipality': 'town', 'subject.condition': 'condition', 'subject.bedrooms': 'bedrooms', 'subject.bathrooms': 'bathrooms', 'subject.floor': 'floor',
    'subject.energyCert': 'energy', 'subject.energyKwh': 'consumption', 'subject.type': 'type', 'subject.zone': 'zone', 'subject.postalCode': 'postal', 'subject.province': 'province', 'subject.lat': 'lat',
    'subject.lon': 'lon', 'subject.cadastralRef': 'cadRef', 'subject.locationDesc': 'locationDesc', 'subject.environmentDesc': 'environmentDesc', 'subject.buildingDesc': 'buildingDesc',
    'subject.rooms': 'cRooms', 'meta.visitDate': 'visitDate', 'meta.valuationDate': 'valDate', 'meta.reportDate': 'reportDate', 'meta.reportNo': 'reportNo',
    'meta.purpose': 'purpose', 'meta.client.name': 'qkClient', 'meta.advisor.name': 'qkSigner', 'market.cityAvg': 'cityAvg', 'market.source': 'source',
    'market.month': 'month', 'market.yoy': 'yoy', 'market.series': 'cSeries', 'market.districts': 'cDistricts', 'market.references': 'cRefs', 'settings.negotiationDefault': 'negotiation',
    'meta.country': 'idCountry', 'meta.purposeCode': 'idPurpose', 'meta.reportLang': 'reportLang', 'subject.propertyType': 'idType', 'subject.propertyType.code': 'idType',
    'meta.client.role': 'role', 'meta.advisor.role': 'role', 'subject.floorDoor': 'floorDoor', 'subject.region': 'region', 'subject.orientation': 'orientation', 'subject.terraceM2': 'terrace',
    'subject.galleryM2': 'gallery', 'subject.communityFee': 'fees', 'subject.neighbours': 'neighbours', 'subject.annexDesc': 'annexDesc', 'subject.notes': 'notes', 'market.zoneNote': 'zoneNote',
    'subject.cadastralRefAlt': 'cadAlt', 'subject.cadastralParcel': 'parcel', 'subject.cadastralAddress': 'cadAddress', 'subject.cadastralUse': 'use', 'subject.cadastralYear': 'cadYear', 'subject.cadastralPrivate': 'cadPrivate',
    'subject.cadastralCommon': 'cadCommon', 'subject.cadastralShare': 'cadShare', 'subject.gas': 'gas', 'subject.electricity': 'electricity', 'subject.pois': 'cPois', 'subject.gardenM2': 'privGarden', 'subject.newBuild': 'newBuild',
    // Those that only a comparable has: its fields are asked with the names of the property.
    'subject.price': 'price', 'subject.source': 'sourceType', 'subject.sourceName': 'sourceName', 'subject.url': 'qkLink', 'subject.date': 'date', 'subject.description': 'description', 'subject.negotiation': 'negOpt', 'subject.include': 'inCalc' };
  const PATH_UNITS = { 'subject.energyKwh': whole('kWh/m²') };
  ['areaBuilt', 'areaBuiltCommon', 'areaUseful', 'terraceM2', 'galleryM2', 'gardenM2', 'cadastralPrivate', 'cadastralCommon'].forEach((k) => { PATH_UNITS[`subject.${k}`] = 'm²'; });
  // Values that are codes: the words that the editor shows for them.
  const named = (opts) => (v) => (opts().find((o) => String(o[0]) === String(v)) || [])[1];
  const CODE_WORDS = { 'meta.country': (v) => Taxonomy.countryName(v, uiLang), 'meta.purposeCode': (v) => Taxonomy.purposeLabel(v, uiLang), 'meta.reportLang': (v) => langName(v),
    'subject.propertyType.code': (v) => L3((Taxonomy.typeByCode(v) || {}).label), 'subject.condition': named(() => conditionOpts()), 'subject.orientation': named(() => orientOpts()), 'subject.floor': named(() => floorOpts()), 'subject.source': named(() => sourceOpts()) };
  const clip = (x) => { const s = x.trim().replace(/\s*\n\s*/g, ' · '); return s.length > 70 ? `${s.slice(0, 67)}…` : s; };
  function pathLabel(c) {
    if (/^comp-/.test(c.kind)) return `${t('tabs').comparabili} ${c.id}`;
    if (/^texts\./.test(c.path)) return (t('texts') || {})[c.path.slice(6)] || c.path.slice(6);
    const k = PATH_LABELS[c.path];
    const l = k && UI_I18N[uiLang] && UI_I18N[uiLang][k];
    if (typeof l === 'string') return curText(l).replace(/\s*\([^)]*\)$/, ''); // without what a field explains in brackets
    const eq = /^subject\.(\w+)$/.exec(c.path);
    if (eq && t('eq')[eq[1]]) return t('eq')[eq[1]];
    return c.path.split('.').pop().replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, (x) => x.toUpperCase());
  }
  const nothing = (v) => v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length) || (typeof v === 'object' && !Array.isArray(v) && !Object.values(v).some((x) => x));
  // A value in words. at: where it is, as a path of the review (text) or of sync.js (list).
  function valueText(v, at) {
    if (nothing(v)) return '—';
    const keys = Array.isArray(at) && at.filter((s) => typeof s === 'string');
    const path = !keys ? at : keys[0] === 'comparables' ? `subject.${keys[keys.length - 1]}` : keys.join('.');
    const word = CODE_WORDS[path] && CODE_WORDS[path](v);
    if (word) return String(word);
    if (typeof v === 'boolean') return t('tri')[v ? 'yes' : 'no'];
    if (typeof v === 'number' && /^subject\.(price|communityFee)$/.test(path)) return EUR(v);
    if (typeof v === 'number') return /year/i.test(path) ? String(v) : [N(v, v % 1 ? 2 : 0), PATH_UNITS[path]].filter(Boolean).join(' ');
    if (Array.isArray(v)) return t('aiqItems')(v.length);
    if (typeof v === 'object') return clip(I18N.loc(v, RL()) || '…');
    if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return new Date(`${v}T12:00:00Z`).toLocaleDateString(I18N.LOCALE[uiLang] || 'en-GB', { dateStyle: 'medium' });
    return clip(String(v));
  }
  // A comparable in one line: what it is called, the price asked, the area.
  function compLine(c, country) {
    const area = +c.areaBuilt || +c.areaUseful;
    return [c.id, [c.address || c.zone || c.sourceName, c.municipality].filter(Boolean).join(', '), c.price > 0 && moneyOf(c.price, country), area > 0 && `${N(area, area % 1 ? 1 : 0)} m²`].filter(Boolean).join(' · ');
  }
  function changeLine(c) {
    if (/^comp-(add|remove)$/.test(c.kind) && !c.big) return `${esc(compLine(c.after || c.before, state.meta.country))}: <b>${esc(t(c.after ? 'aiqAdded' : 'aiqRemoved'))}</b>`;
    if (c.kind === 'comp-add') return `${esc(pathLabel(c))}: <b>${esc(t('aiqAdded'))}</b>`;
    if (c.kind === 'comp-remove') return `${esc(pathLabel(c))}: <b>${esc(t('aiqRemoved'))}</b>`;
    if (c.kind === 'comp-replace' || c.big) return `${esc(pathLabel(c))}: <b>${esc(t('aiqChanged'))}</b>`;
    return `${esc(pathLabel(c))}: ${!nothing(c.before) ? `<s>${esc(valueText(c.before, c.path))}</s> → ` : ''}<b>${esc(valueText(c.after, c.path))}</b>`;
  }
  // What a person looks for first, then the order of the valuation. The name of the type follows its code: one line says both.
  const FIRST = ['subject.address', 'subject.municipality', 'subject.zone', 'subject.propertyType.code', 'subject.areaBuilt'];
  function inOrder(changes) {
    const at = (c) => (FIRST.indexOf(c.path) + 1 || FIRST.length + (/^meta\./.test(c.path) ? 2 : 1));
    return changes.filter((c) => c.path !== 'subject.type' || !changes.some((x) => x.path === 'subject.propertyType.code')).map((c, i) => [at(c), i, c]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((x) => x[2]);
  }
  // Called by the assistant at the end of a turn that changed the valuation: the changes become a proposal to review.
  function aiProposal(info) {
    if (!info || !info.before) return;
    const changes = AIReview.diff(info.before, JSON.parse(JSON.stringify(Object.assign({}, state, { photos: [] }))));
    if (!changes.length) return;
    if (!Array.isArray(state.aiLog)) state.aiLog = [];
    state.aiLog.push(AIReview.entry({ request: info.request, summary: info.summary, sources: info.sources, provider: info.provider, model: info.model, missing: info.missing, changes }));
    // The proposal belongs to the change that it tells: one Undo takes both away.
    AppCore.followData(state);
    afterRestore();
  }
  function renderAiQueue() {
    const el = $('#ai-queue');
    if (!el) return;
    const log = Array.isArray(state && state.aiLog) ? state.aiLog : [];
    if (!log.length) { el.hidden = true; el.innerHTML = ''; return; }
    const open = log.filter((e) => e.status === 'open');
    const n = AIReview.counts(log);
    const opened = new Set($$('details[open]', el).map((d) => d.dataset.key)); // they stay open when a field is confirmed
    el.hidden = false;
    el.innerHTML = `<div class="aiq-h">${ic('sparkle')}<b>${esc(t('aiqTitle'))}</b>${open.length ? `<span class="cnt ai">${open.length}</span>` : ''}<span class="grow"></span>${open.length > 1 ? btn('aiq-accept-all', esc(t('aiqAcceptAll')), { cls: 'btn-primary' }) : ''}</div>` +
      (open.length ? open.slice().reverse().map((e) => {
        const ch = inOrder(e.changes.filter((x) => x.state === 'open'));
        return `<article class="aip"><div class="aip-h"><span>${esc(clip(e.request || e.summary || t('mcpProposal')))}</span><small>${esc([e.provider, fmtDate(e.at)].filter(Boolean).join(' · '))}</small></div>
          <ul class="aip-ch">${ch.slice(0, 6).map((x) => `<li>${changeLine(x)}</li>`).join('')}</ul>
          ${ch.length > 6 ? `<details class="aip-more" data-key="${esc(e.id)}"${opened.has(`${e.id}`) ? ' open' : ''}><summary>${esc(t('aiqMore')(ch.length - 6))}</summary><ul class="aip-ch">${ch.slice(6).map((x) => `<li>${changeLine(x)}</li>`).join('')}</ul></details>` : ''}
          ${(e.missing || []).length ? `<details class="aip-more" data-key="${esc(e.id)} missing"${opened.has(`${e.id} missing`) ? ' open' : ''}><summary>${esc(t('pbMissingT'))} (${e.missing.length})</summary><ul class="aip-ch">${e.missing.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></details>` : ''}
          ${e.sources.length ? `<div class="aip-src">${esc(t('aiqSources'))}: ${e.sources.slice(0, 3).map((x) => `<a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${esc(x.title || x.url)}</a>`).join(' · ')}</div>` : ''}
          <div class="aip-a">${btn('aiq-accept', esc(t('aiqAccept')), { id: e.id, cls: 'btn-primary' })}${btn('aiq-edit', esc(t('aiqEdit')), { id: e.id })}${btn('aiq-reject', esc(t('aiqReject')), { id: e.id })}</div></article>`;
      }).join('') : `<p class="hint aiq-none">${esc(t('aiqNone'))}</p>`) +
      `<div class="aiq-log">${esc(t('aiqLog')(n.accepted, n.rejected))}</div>`;
  }
  // Fields filled by the AI and not yet confirmed are marked until the proposal is accepted or the field is edited.
  function markAi() {
    AIReview.openPaths(state.aiLog).forEach((p) => {
      if (p.startsWith('comparables#')) { const i = state.comparables.findIndex((c) => String(c.id) === p.slice(12)); $$(`.comp[data-i="${i}"], table.ct tr[data-i="${i}"]`).forEach((d) => d.classList.add('is-ai')); return; }
      if (p.startsWith('texts.')) { const ta = $(`textarea[data-kind="textov"][data-key="${p.slice(6)}"]`); const blk = ta && ta.closest('.txt-block'); if (blk) blk.classList.add('is-ai'); return; }
      $$(`[data-bind="${p}"], [data-bind^="${p}."]`).forEach((el) => {
        const f = el.closest('.fld') || el.closest('td') || el.closest('.tri');
        if (!f || f.classList.contains('is-ai')) return;
        f.classList.add('is-ai');
        const lab = f.querySelector(':scope > span');
        if (lab) lab.insertAdjacentHTML('beforeend', `<em class="aitag">✦${f.matches('.tri') ? '' : ` ${esc(t('aiqToReview'))}`}</em>`);
      });
    });
  }
  function aiTouch(path, el) {
    if (!Array.isArray(state.aiLog) || !state.aiLog.length) return;
    const open = AIReview.openPaths(state.aiLog);
    if (!Array.from(open).some((x) => x === path || path.startsWith(x + '.'))) return;
    AIReview.touch(state.aiLog, path);
    const f = el && (el.closest('.fld') || el.closest('td') || el.closest('.txt-block') || el.closest('.tri'));
    if (f) { f.classList.remove('is-ai'); const tag = f.querySelector('.aitag'); if (tag) tag.remove(); }
    renderAiQueue();
    renderCtxTabs();
  }

  // ---------- main area: home, start screen or the current step ----------
  // Valesta supports the valuer and does not replace them: said on the Result and Delivery steps, never in the report.
  const toolNote = () => `<p class="tool-note" role="note">${esc(Report.supportNote(uiLang))}</p>`;
  const STEP_RENDER = {
    identity: () => identityCard() + tabPratica(), features: () => tabImmobile(), areas: () => tabSuperfici(), photos: () => PHOTOGRID.view(),
    comps: () => tabComparabili(), marketdata: () => tabMercato('data'), sources: () => tabMercato('sources'),
    adjust: () => tabOmog(), methods: () => tabMetodi(), result: () => tabRisultato() + toolNote(), checks: () => tabVerifiche() + qualityCard() + robustnessCard(),
    content: () => sectionsCard() + tabTesti() + chaptersCard(), style: () => styleStep(), deliver: () => tabConsegna() + toolNote(),
  };
  function stepHeader(id) {
    const pos = Workflow.position(id);
    const ph = Workflow.PHASES.find((p) => p.id === pos.phase);
    // Strip of the phase's steps: on phones, and on wider screens when the steps are a drawer (layout.js), whose button comes first.
    const navBtn = `<button type="button" class="strip-nav" data-nav-toggle aria-controls="side" aria-expanded="false" title="${esc(t('navStepsT'))}">${ic('list')}<span>${esc(t('navSteps'))}</span></button>`;
    const strip = `<nav class="step-strip" aria-label="${esc(Workflow.phaseLabel(pos.phase, uiLang))}">${navBtn}${ph.steps.map((x) => `<button type="button" data-step="${x}" class="${x === id ? 'on' : ''}"${x === id ? ' aria-current="step"' : ''}>${stepIcon(x)}${esc(Workflow.stepLabel(x, uiLang))}</button>`).join('')}</nav>`;
    return `${strip}<div class="v-head"><div class="kick">${esc(Workflow.phaseLabel(pos.phase, uiLang))} · ${esc(t('stepOf')(pos.n, pos.of).replace(/ (?=\S+$)/, '\u00a0'))}</div><button type="button" class="link v-way" data-action="quick">${esc(t('qkShort'))}</button><h1>${esc(Workflow.stepLabel(id, uiLang))}</h1><p class="vlead">${esc(t('stepLead')[id] || '')}</p></div>`;
  }
  function stepFooter(id) {
    const all = Workflow.PHASES.reduce((acc, p) => acc.concat(p.steps), []);
    const k = all.indexOf(id);
    const prev = all[k - 1];
    const next = all[k + 1];
    const to = (x, cl, html) => `<button type="button" class="btn${cl}" data-step="${x}">${html}</button>`;
    const name = (x) => `<span>${esc(Workflow.stepLabel(x, uiLang))}</span>`;
    return `<nav class="step-nav" aria-label="${esc(t('navSteps'))}">${prev ? to(prev, '', `${ic('back')}${name(prev)}`) : '<span></span>'}${next ? to(next, ' btn-primary', `${name(next)}${ic('chev')}`) : ''}</nav>`;
  }
  // The screens where the open valuation is written: a step, the site visit, the short path.
  const inCase = () => ['step', 'visit', 'quick'].includes(screen);
  // The example says what it is where its data can be changed, with the way to a valuation of one's own next to it.
  const demoBar = () => (!AppCore.isExample(state) ? '' : `<div class="demo-bar" role="note"><p><b>${esc(t('exT'))}.</b> <span>${esc(t('exLead'))}</span></p>${bare ? '' : `<button type="button" class="link" data-action="example-again">${esc(t('exAgain'))}</button>`}<button type="button" class="btn btn-sm btn-primary" data-action="new">${esc(t('hmTry'))}</button></div>`);
  // The text of the work area, from the valuation alone: applyRemote compares it.
  function viewHtml() {
    if (screen === 'home') return HOME.view();
    if (screen === 'link') return LINK.view();
    if (screen === 'visit') return VISIT.view();
    const page = (body, bar) => `<div class="page-in">${demoBar()}${body}</div>${bar}`;
    if (screen === 'quick') return page(QUICK.view(part), QUICK.bar(part));
    return page(stepHeader(step) + (STEP_RENDER[step] || STEP_RENDER.identity)(), stepFooter(step));
  }
  function renderTab() {
    const at = screen === 'step' ? step : screen;
    if (window.ValestaSupport && !GUEST) window.ValestaSupport.view(at);
    const body = $('#tab-body');
    const main = $('#main');
    const top = main.scrollTop;
    // The shell follows the screen (layout.js, app.css). The width of the workspace follows the task (forms, comparison and
    // analysis): not "data-step", which makes a click go to a step.
    $('#app').dataset.screen = screen;
    body.dataset.view = at;
    trail.went();
    LINK.screen();
    const keep = focusKey(body);
    body.innerHTML = viewHtml();
    main.scrollTop = top;
    if (screen === 'home') HOME.drawn(body);
    if (screen === 'visit') VISIT.drawn(body);
    if (screen === 'quick') QUICK.drawn(body);
    if (screen === 'step') { stripToCurrent(body); tabToCurrent(body); mountLocationMap(); if (step === 'photos') PHOTOGRID.drawn(body); }
    if (inCase()) { refreshLive(); markAi(); } else refreshTop();
    restoreFocus(keep, body);
    if (pvSeen()) freshPages(); else needsSoon();
  }
  // The strip of the steps (phones, steps in a drawer) scrolls sideways at once, so that the current step shows whole,
  // also beside the "Steps" button, which stays at the start of the strip (app.css).
  function stripToCurrent(root) {
    const strip = root.querySelector('.step-strip');
    const cur = strip && strip.querySelector('[aria-current="step"]');
    if (!cur || strip.scrollWidth <= strip.clientWidth) return;
    const nav = strip.querySelector('.strip-nav');
    const s = strip.getBoundingClientRect(), c = cur.getBoundingClientRect();
    const start = nav && nav.offsetWidth ? nav.getBoundingClientRect().right + 6 : s.left;
    if (c.right > s.right) strip.scrollLeft += c.right - s.right + 16;
    else if (c.left < start) strip.scrollLeft -= start - c.left + 16;
  }
  // The parts of the style step on a narrow screen: the chosen one is in view.
  function tabToCurrent(root) {
    const bar = root.querySelector('.st-tabs');
    const cur = bar && bar.querySelector('[aria-selected="true"]');
    if (cur) bar.scrollLeft = cur.offsetLeft - bar.offsetLeft - (bar.clientWidth - cur.offsetWidth) / 2;
  }
  // ---------- motion of the workspace (app.css: "A step change"; docs/motion-guidelines.md) ----------
  // An animation restarted on an element: the class goes, the element is laid out, the class comes back.
  function replay(el, cls) {
    if (!el) return;
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
    if (getComputedStyle(el).animationName === 'none') el.classList.remove(cls); // less movement: there is no end to wait for
  }
  // The content moves only when the user moves: forward from the right, back from the left, other screens rise a
  // little. A redraw of the same step (typing, a check) never moves.
  function enter(kind) {
    const body = $('#tab-body');
    body.dataset.enter = kind;
    replay(body, 'entering');
  }
  function stepDir(from, to) {
    const all = Workflow.PHASES.reduce((acc, p) => acc.concat(p.steps), []);
    const d = all.indexOf(to) - all.indexOf(from);
    return !from || !d ? 'in' : d > 0 ? 'fwd' : 'back';
  }
  // Before another screen: the numbers of what has just been typed, and no comparable in which nothing is left.
  function leave() {
    const swept = screen === 'quick' && QUICK.sweep();
    if (swept) recordHistory();
    if (swept) recompute(); else numbers();
    if (swept) { pvStale = true; touched(); }
  }
  // A field that was asked for comes in view with the focus. A screen opened from inside the page (the buttons at its foot) would
  // leave the focus nowhere: it goes to the title.
  function focusAt(sel, moved) {
    const f = sel && $(sel, $('#tab-body'));
    if (f) {
      let shut = false;
      for (let d = f.closest('details'); d; d = d.parentElement.closest('details')) {
        shut = shut || !d.open;
        d.open = true;
        if (d.dataset.fold) folds.set(d.dataset.fold, true);
      }
      const look = (n) => { f.scrollIntoView({ block: 'center' }); f.focus(); if (n && f.isConnected && document.activeElement !== f) setTimeout(look, 40, n - 1); };
      look(shut ? 20 : 0); // a field of a closed part takes the focus once it has been drawn: in Safari that is later than in Chrome
      return;
    }
    if (!moved || (document.activeElement && document.activeElement !== document.body)) return;
    const h = $('.v-head h1');
    if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
  }
  function goStep(id, path) {
    leave();
    const x = Workflow.stepForTab(id) || 'identity';
    const moved = screen !== 'step' || x !== step;
    const from = screen === 'step' ? step : null;
    screen = 'step';
    step = x;
    const own = /^comparables\.(\d+)\./.exec(path || '');
    if (own && state.comparables[own[1]]) selComp = compOpen = state.comparables[own[1]].id;
    closePop();
    renderTab();
    if (moved) {
      $('#main').scrollTop = 0;
      syncPreview();
      enter(stepDir(from, x));
      // The chosen step of the sidebar settles in (its background and bar), once.
      requestAnimationFrame(() => { const s = $('#side .step.on'); if (s) s.classList.add('just'); });
    }
    if (phoneMode() || (drawerMode() && ctxTab !== 'ai')) $('#ctx').classList.remove('open');
    focusAt(path && `[data-bind="${path}"]`, moved);
  }
  // The other screens have the whole width: what is open over them is closed first.
  function clear() {
    closePop();
    setFullPreview(false);
    $('#ctx').classList.remove('open');
  }
  // The short path (quick.js). Without a number: the screen with the data of the step where one is.
  const PART_OF = { identity: 1, features: 1, areas: 1, photos: 1, comps: 2, marketdata: 2, sources: 2, adjust: 2 }; // the others: 3
  function goQuick(n, field) {
    leave();
    const was = screen === 'quick' ? part : 0;
    part = n || (screen === 'step' ? PART_OF[step] || 3 : part);
    clear();
    screen = 'quick';
    renderTab();
    if (part !== was) {
      $('#main').scrollTop = 0;
      enter(!was ? 'in' : part > was ? 'fwd' : 'back');
    }
    focusAt(field, part !== was);
  }
  // The person chooses how to work: from now on the valuations open in that way.
  let way = 'quick';
  function takeWay(w, key) {
    way = w;
    try { localStorage.setItem(WAY_KEY, w); } catch (e) { /* this visit only */ }
    if (w === 'quick') goQuick(key); else goStep(key);
  }
  // Where a valuation opens: in the short path where it needs something, in the steps on the first one. The place is set before
  // the valuation is loaded, so it is drawn once.
  function viewOf(st) {
    if (way === 'steps') return { screen: 'step', step: 'identity' };
    const need = Workflow.needs(st, MCA.compute(st));
    return { screen: 'quick', part: need.length ? need[0].part : 3 };
  }
  function setPlace(v) {
    clear();
    screen = v.screen;
    step = v.step || step;
    part = v.part || part;
  }
  function goVisit() {
    leave();
    const moved = screen !== 'visit';
    clear();
    screen = 'visit';
    renderTab();
    if (!moved) return;
    $('#main').scrollTop = 0;
    enter('in');
  }
  function goHome() {
    if (GUEST) { if (screen !== 'link') goVisit(); return; }
    leave();
    clear();
    screen = 'home';
    renderTab();
    $('#main').scrollTop = 0;
    enter('in');
  }

  // ---------- Back (browser, web app, Android app): history.js ----------
  // Closes what is on top of the screen (dialog, search, list, menu, steps, whole preview, panel): true if there was something.
  function closeTop() {
    if ($('#dlg').open) { closeDialog(); return true; }
    if (!$('#palette').hidden) { closePalette(); return true; }
    if (!$('#pop').hidden) { closePop(); return true; }
    if ($('#menu').classList.contains('open')) { closeMenu(); return true; }
    if (window.ValestaLayout && window.ValestaLayout.closeNav()) return true;
    if (document.body.classList.contains('pv-full')) { setFullPreview(false); return true; }
    if (drawerMode() && $('#ctx').classList.contains('open')) { closeCtx(); return true; }
    return false;
  }
  // A screen of another valuation: it is opened from the archive first. The example and a new valuation in which nobody has written
  // are not there: another one like it. If a valuation is no longer there, the list.
  async function showView(v) {
    if (!['step', 'visit', 'quick'].includes(v.screen)) return goHome();
    if (v.id && v.id !== state.meta.id) {
      if (await archiveLoad(v.id, v)) return undefined;
      return AppCore.isExampleId(v.id) ? openExample(v) : v.fresh ? goNew(v) : goHome();
    }
    return v.screen === 'visit' ? goVisit() : v.screen === 'quick' ? goQuick(v.part) : goStep(v.step);
  }
  const place = (v) => [v.screen, v.step, v.part].join();
  const trail = AppHistory.create({
    win: window, home: GUEST ? { screen: 'visit' } : { screen: 'home' }, close: closeTop, show: showView,
    // The empty sheet of a new valuation: its first word, or what is opened in its place, takes its entry.
    passing: (v, now) => !!v.fresh && (now.id !== v.id || place(now) === place(v)),
    view: () => Object.assign({ screen }, screen === 'step' && { step }, screen === 'quick' && { part }, inCase() && !GUEST && { id: state.meta.id },
      inCase() && bare && !AppCore.isExample(state) && { fresh: true }),
    scroll: { get: () => Math.round($('#main').scrollTop), set: (y) => { $('#main').scrollTop = y; } },
  });

  // ---------- "Prepare with your AI": the data of a chat (pastebox.js, aipaste.js) ----------
  // The valuation that they are for: the open one, or a new one when the example is open or none is on the screen.
  let sheet = null;
  function openPaste() {
    sheet = AppCore.isExample(state) || !inCase() ? emptyValuation() : null;
    PASTE.open();
  }
  const noFiles = (st) => JSON.parse(JSON.stringify(Object.assign({}, st, { photos: [], attachments: [] })));
  // What would change, on a copy. The market data of another town leave by themselves: they are no work of the AI.
  async function tryAnswer(data) {
    const st = noFiles(sheet || state);
    const before = noFiles(st);
    const out = await AIPaste.apply(data, { state: st });
    before.market = st.market;
    return { changes: inOrder(AIReview.diff(before, st)), out, state: st };
  }
  // The data enter as one proposal to review, and one Undo takes them away. Then what the valuation needs, or its value.
  async function useAnswer(seen, who) {
    const need = Workflow.needs(seen.state, MCA.compute(seen.state));
    const at = need.length ? need[0].part : 3;
    const to = way === 'steps' && screen !== 'quick' ? { screen: 'step', step: ['features', 'comps', 'result'][at - 1] } : { screen: 'quick', part: at };
    if (sheet) {
      const st = sheet;
      sheet = null;
      await replaceOpen(() => { setPlace(to); loadState(st, { fresh: true }); });
    }
    const before = JSON.parse(beginChange().json);
    await AIPaste.apply(seen.data, { state });
    before.market = state.market;
    commitChange();
    aiProposal({ before, request: t('pbT'), provider: who, missing: seen.data.missing });
    if (to.screen === 'step') goStep(to.step); else goQuick(to.part);
    toast(t('pbDone'), [[t('bUndo'), undo]]);
  }

  // ---------- a new valuation, the example ----------
  // The example for the language of the app, with the report in that language.
  function example() {
    const ex = AppCore.exampleFor(uiLang);
    ex.meta.reportLang = uiLang;
    return ex;
  }
  // A valuation that somebody made out of an example still has its id: it gets one of its own before the example is opened again.
  // Returns the example that somebody has changed, when there is one.
  async function freeExample(id) {
    const rec = storeOk ? await ValestaStore.get(id).catch(() => null) : null;
    if (!rec || AppCore.isExample(rec.state)) return rec;
    delete rec.state.meta.id;
    await ValestaStore.put(Object.assign(rec, { id: AppCore.ensureId(rec.state) }));
    await ValestaStore.del(id);
    if (lastId() === id) try { localStorage.setItem(CURRENT_KEY, rec.id); } catch (e) { /* it is in the archive */ }
    return null;
  }
  // Takes a valuation away from this device, also from the place of the last one: it would come back at the next start.
  async function forget(id) {
    if (lastId() === id) try { localStorage.removeItem(CURRENT_KEY); localStorage.removeItem(STORE_KEY); } catch (e) { /* nothing was kept there */ }
    await ValestaStore.del(id).catch(() => null);
  }
  // v: the screen (history); again: from the beginning, without what somebody had changed.
  const openExample = (v, again) => replaceOpen(async () => {
    const ex = example();
    const rec = await freeExample(ex.meta.id);
    if (again) await forget(ex.meta.id);
    const old = rec && !again && AppCore.validateState(rec.state, DEFAULT_STATE);
    setPlace(v || { screen: 'quick', part: 3 });
    if (old && old.ok) loadState(old.state, { at: Date.parse(rec.updated), link: rec.link }); else loadState(ex, { fresh: true });
    $('#main').scrollTop = 0;
    enter('in');
  });
  // The country of the last valuation, else the one where the device seems to be; the brand of the person. id: the one that it had
  // before the page was loaded again, so the screens of the history are still its own.
  function emptyValuation(id) {
    const country = AppCore.countryFor({ last: HOME.country(), langs: navigator.languages, zone: Intl.DateTimeFormat().resolvedOptions().timeZone, ui: uiLang });
    let st = AppCore.newValuation(DEFAULT_STATE, state, { country, purposeCode: 'sale', reportLang: uiLang });
    if (id) st.meta.id = id; else delete st.meta.id;
    const def = findProfile(defaultProfileId());
    if (def) { const r = AppCore.applyProfile(st, def.profile); if (r.ok) { st = r.state; st.brand.profileId = def.id; } }
    return st;
  }
  // A new valuation begins with the short path. It is kept when something is written in it.
  const goNew = (v) => replaceOpen(() => {
    setPlace(v || { screen: 'quick', part: 1 });
    loadState(emptyValuation(v && v.id), { fresh: true });
    $('#main').scrollTop = 0;
    enter('in');
    if (!window.Pointer.finger()) focusAt('[data-bind="subject.address"]');
  });
  function rulesFold(code) {
    const c = Taxonomy.country(code);
    if (!c) return '';
    return fold('rules', t('packT')(Taxonomy.countryName(c.code, uiLang)), c.std, `<div class="pack-g"><span>${esc(t('packStd'))}</span><b>${esc(c.std)}</b><span>${esc(t('packArea'))}</span><b>${esc(c.area)}</b><span>${esc(t('packDocs'))}</span><ul class="pack-docs">${c.docs.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
      <span>${esc(t('packCur'))}</span><b>${esc(c.currency === 'EUR' ? 'EUR' : t('packCurNote')(c.currency))}</b></div>`, { tag: `<span class="tag-draft">${esc(t('packDraft'))}</span>` });
  }
  const loanNote = (code, purpose) => {
    const c = Taxonomy.country(code);
    return purpose === 'loan_security' && c ? `<p class="note-warn">${esc(t('loanWarn')(Taxonomy.countryName(code, uiLang), L3(c.reserved)))}</p>` : '';
  };
  // Summary of the case: property type, country, report language and purpose, each one a button with its list; the recommended approaches.
  function identityCard() {
    const T = Taxonomy;
    const code = (state.subject.propertyType || {}).code;
    const type = T.typeByCode(code);
    const cat = T.categoryOf(code);
    const c = state.meta.country || 'ES';
    const tile = (action, label, html, key) => `<button type="button" class="sum-item" data-action="${action}"${key ? ` data-key="${key}"` : ''} aria-haspopup="listbox"><span>${esc(label)}</span><b>${html}</b>${ic('chev')}</button>`;
    return `<section class="card"><div class="sum-row">
      ${tile('pop-type', t('idType'), `${cat ? ic(cat.icon) : ''}${esc(type ? I18N.soft(L3(type.label)) : '—')}`)}
      ${tile('pop-country', t('idCountry'), `<span class="cc">${esc(c)}</span>${esc(T.countryName(c, uiLang))}`)}
      ${tile('pop-lang', t('reportLang'), esc(langName(RL())), 'report')}
      ${tile('pop-purpose', t('idPurpose'), esc(T.purposeLabel(state.meta.purposeCode || 'sale', uiLang)))}
    </div>${type ? `<div class="method">${ic('chart')}<span>${esc(t('idMethods')(type.approaches.map((x) => T.approachLabel(x, uiLang)).join(' · ')))}</span></div>` : ''}
    ${loanNote(c, state.meta.purposeCode)}</section>`;
  }
  // Document checks: status and source of each check; the report writes the positive wording.
  // ---------- technical sheet and attached documents (checks step) ----------
  let attTopic = '';
  const ATT_MAX = 15 * 1024 * 1024;
  const ATT_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
  const KIND_FOR = { energy: 'ape', installations: 'dico', seismic: 'seismic', planning: 'plan', cadastral: 'plan', title: 'deed' };
  const energyClasses = () => (state.meta.country === 'IT' ? ['A4', 'A3', 'A2', 'A1', 'B', 'C', 'D', 'E', 'F', 'G'] : state.meta.country === 'DE' ? ['A+', 'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'] : ['A', 'B', 'C', 'D', 'E', 'F', 'G']);
  const sizeText = (b) => (b >= 1048576 ? N(b / 1048576, 1) + ' MB' : N(Math.max(1, Math.round(b / 1024))) + ' kB');
  async function sha256(buf) {
    try {
      if (!(window.crypto && crypto.subtle)) return '';
      const h = await crypto.subtle.digest('SHA-256', buf);
      return Array.from(new Uint8Array(h)).map((x) => x.toString(16).padStart(2, '0')).join('');
    } catch (e) { return ''; }
  }
  const readAs = (file, how) => new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => ko(r.error); r[how](file); });
  async function addAttachments(files) {
    const list = Array.from(files || []);
    let added = 0;
    for (const f of list) {
      if (!ATT_TYPES.includes(f.type)) { toast(t('attBadType')(f.name)); continue; }
      if (f.size > ATT_MAX) { toast(t('attTooBig')(f.name)); continue; }
      const [dataUrl, buf] = await Promise.all([readAs(f, 'readAsDataURL'), readAs(f, 'readAsArrayBuffer')]);
      state.attachments = state.attachments || [];
      state.attachments.push({ id: 'att' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), topic: attTopic, kind: KIND_FOR[attTopic] || 'other',
        title: f.name.replace(/\.[^.]+$/, ''), name: f.name, mime: f.type, size: f.size, issuer: '', date: '', ref: '', include: true, sha256: await sha256(buf), dataUrl });
      added++;
    }
    if (added) { changed(true); toast(t('attAdded')(added)); }
  }
  function attChips(topic) {
    const items = (state.attachments || []).map((a, i) => (a.topic === topic ? `<span class="att-chip">${ic('file')}<span>${esc(a.title || a.name)}</span><small>${esc(sizeText(a.size || 0))}</small></span>` : '')).join('');
    return `<div class="att-row">${items}${btn('att-add', `${ic('plus')} ${esc(t('attAdd'))}`, { key: topic })}</div>`;
  }
  // What the technical data of a check say, for the line of their closed part; the names of the fields when they are empty.
  function techLine(topic) {
    const T2 = (k) => t('tech')[k];
    const x = state.technical || {};
    if (topic === 'energy') {
      const e = x.energy || {};
      return [e.class && `${T2('eClass')}: ${e.class}`, e.ep != null && whole(`${fmtIn(e.ep)} kWh/m²`), e.certifier].filter(Boolean).join(' · ') || [T2('eClass'), T2('eIndex'), T2('eBy')].join(' · ');
    }
    if (topic === 'seismic') {
      const z = x.seismic || {};
      return [z.riskClass && `${T2('sClass')}: ${z.riskClass}`, z.zone && `${T2('sZone')}: ${z.zone}`, z.structure && T2('structures')[z.structure], z.year].filter(Boolean).join(' · ') || [T2('sZone'), T2('sStructure'), T2('sYear')].join(' · ');
    }
    const sum = (x.deductions || []).reduce((a, d) => a + (d.amount || 0), 0);
    return AppCore.SYSTEMS.map((k) => { const v = ((x.systems || {})[k] || {}).status; return v && `${T2('sysNames')[k]}: ${T2('status')[v]}`; }).concat(sum ? `${T2('dedT')}: ${EUR(sum)}` : []).filter(Boolean).join(' · ') || AppCore.SYSTEMS.map((k) => T2('sysNames')[k]).join(' · ');
  }
  const techPanel = (topic) => { const body = techBody(topic); return body ? fold(`tech-${topic}`, t('tkT'), techLine(topic), body, { cls: 'tkf', live: `tech-${topic}` }) : ''; };
  function techBody(topic) {
    const T2 = (k) => t('tech')[k];
    if (topic === 'energy') {
      return `<div class="grid grid-3">${fSel('technical.energy.class', T2('eClass'), [['', '—']].concat(energyClasses().map((c) => [c, c])), { cls: 's' })}
        ${fNum('technical.energy.ep', T2('eIndex'), { unit: 'kWh/m²', cls: 'w' })}${fText('technical.energy.code', T2('eCode'))}
        ${fDate('technical.energy.issued', T2('eIssued'))}${fDate('technical.energy.validUntil', T2('eValid'))}${fText('technical.energy.certifier', T2('eBy'))}</div>
        <p class="hint">${esc(T2('eHint'))}</p>`;
    }
    if (topic === 'seismic') {
      const st = AppCore.STRUCTURES.map((k) => [k, T2('structures')[k]]);
      return `<div class="grid grid-3">${fSel('technical.seismic.zone', T2('sZone'), [['', '—'], ['1', '1'], ['2', '2'], ['3', '3'], ['4', '4']], { cls: 's' })}
        ${fSel('technical.seismic.riskClass', T2('sClass'), [['', '—']].concat(AppCore.SEISMIC_CLASSES.map((c) => [c, c])), { cls: 's' })}${fSel('technical.seismic.structure', T2('sStructure'), [['', '—']].concat(st))}
        ${fNum('technical.seismic.year', T2('sYear'), { int: true, cls: 'w' })}${fText('technical.seismic.works', T2('sWorks'), { cls: 'span-2' })}
        ${fText('technical.seismic.notes', T2('sNotes'), { cls: 'span-all' })}</div><p class="hint">${esc(T2('sHint'))}</p>`;
    }
    if (topic === 'installations') {
      const it = state.meta.country === 'IT';
      const opts = [['', '—'], ['dico', T2('status').dico]].concat(it ? [['diri', T2('status').diri]] : []).concat([['none', T2('status').none], ['na', T2('status').na]]);
      const rows = AppCore.SYSTEMS.map((k) => [k, T2('sysNames')[k]]).map(([k, name]) => `<tr><td>${esc(name)}</td><td class="w" data-l="${esc(T2('docCol'))}">${fSel(`technical.systems.${k}.status`, `${name}: ${T2('docCol')}`, opts, { cls: 'bare' })}</td>
        <td data-l="${esc(T2('dateCol'))}">${fDate(`technical.systems.${k}.date`, `${name}: ${T2('dateCol')}`, { cls: 'bare' })}</td><td data-l="${esc(T2('byCol'))}">${fText(`technical.systems.${k}.by`, `${name}: ${T2('byCol')}`, { cls: 'bare', ph: T2('byPh') })}</td></tr>`).join('');
      const ded = ((state.technical || {}).deductions || []).map((d, i) => `<tr><td>${fText(`technical.deductions.${i}.label`, T2('dedT'), { cls: 'bare', ph: T2('dedPh') })}</td>
        <td class="w">${fNum(`technical.deductions.${i}.amount`, `${T2('dedT')}, ${CURS()}`, { money: true, cls: 'bare', unit: CURS() })}</td><td class="x">${btn('ded-del', ic('trash'), { i, cls: 'btn-icon btn-del', title: t('del') })}</td></tr>`).join('');
      return `<table class="edt edt-c tech-t sys-t"><thead><tr><th>${esc(T2('sysCol'))}</th><th>${esc(T2('docCol'))}</th><th>${esc(T2('dateCol'))}</th><th>${esc(T2('byCol'))}</th></tr></thead><tbody>${rows}</tbody></table>
        <p class="hint">${esc(it ? T2('sysHintIt') : T2('sysHint'))}</p>
        <h4 class="tech-h">${esc(T2('dedT'))}</h4><p class="hint">${esc(T2('dedHint'))}</p>
        ${ded ? `<table class="edt edt-c tech-t"><tbody>${ded}</tbody></table>` : ''}<div class="row-actions">${btn('ded-add', esc(T2('dedAdd')))}</div>`;
    }
    return '';
  }
  function attCard() {
    const list = state.attachments || [];
    if (!list.length) return '';
    const kinds = AppCore.ATT_KINDS.map((k) => [k, t('attKinds')[k]]);
    const topics = [['', '—']].concat(Checks.CATALOG.map((c) => [c.topic, L3(c.label)]));
    const rows = list.map((a, i) => `<div class="att-item"><div class="att-h">${ic('file')}<b>${esc(a.name)}</b><small>${esc(sizeText(a.size || 0))}${a.sha256 ? ` · SHA-256 ${esc(a.sha256.slice(0, 12))}` : ''}</small>
        <span class="grow"></span>${btn('att-del', ic('trash'), { i, cls: 'btn-icon btn-del', title: t('del') })}</div>
      <div class="grid grid-3">${fText(`attachments.${i}.title`, t('attTitle'), { cls: 'span-2' })}${fSel(`attachments.${i}.kind`, t('attKind'), kinds)}
      ${fSel(`attachments.${i}.topic`, t('attTopic'), topics)}${fText(`attachments.${i}.issuer`, t('attIssuer'))}${fDate(`attachments.${i}.date`, t('attDate'))}
      ${fText(`attachments.${i}.ref`, t('attRef'), { cls: 's' })}</div>${fChk(`attachments.${i}.include`, t('attInclude'), true)}</div>`).join('');
    return card(t('attT'), `<p class="hint">${esc(t('attHint'))}</p>${rows}`, t('attCount')(list.length));
  }

  // ---------- other approaches (income, cost, residual) and reconciliation ----------
  function apValueHtml(k) {
    const a = res && res.approaches;
    const r = a && a[k];
    const on = state.approaches && state.approaches[k] && state.approaches[k].on;
    if (!on) return '';
    return r ? `<p class="ap-val${coded()}">${esc(t('apValue'))}: <b>${EUR(Math.round(r.value))}</b></p>` : `<p class="hint">${esc(t('apIncomplete'))}</p>`;
  }
  function apReconHtml() {
    const a = res && res.approaches;
    if (!a || !a.reconciled) return `<p class="hint">${esc(t('apReconNone'))}</p>`;
    const names = { market: t('apMarket'), income: t('apIncomeT'), cost: t('apCostT'), residual: t('apResT') };
    const vals = { market: res.marketGross, income: a.income && a.income.value, cost: a.cost && a.cost.value, residual: a.residual && a.residual.value };
    return `<table class="edt ap-all"><tbody>${a.reconciled.used.map((k) => `<tr><td>${esc(I18N.soft(names[k]))}</td><td class="num">${EUR(Math.round(vals[k]))}</td><td class="num">${PC(a.reconciled.weights[k])}</td></tr>`).join('')}
      <tr class="tot"><td><b>${esc(t('apReconciled'))}</b></td><td class="num"><b>${EUR(Math.round(a.reconciled.value))}</b></td><td></td></tr></tbody></table>`;
  }
  // A method that is not used is a line and a switch; its fields, and the weights of all the methods, come with it.
  function tabMetodi() {
    const A = state.approaches || {};
    const on = (k) => !!(A[k] && A[k].on);
    const pc = { unit: '%' };
    const cur = { money: true, unit: CURS() };
    const unit = { money: true, unit: CURS() + '/m²' };
    const F = (k, l, o) => fNum('approaches.' + k, t(l), o);
    const method = (k, title, hint, fields) => `<section class="card ap"><div class="ap-h"><div><h3>${esc(I18N.soft(t(title)))}</h3><p>${esc(t(hint))}</p></div>
        <label class="tgb"><input type="checkbox" role="switch" data-bind="approaches.${k}.on" data-kind="bool" aria-label="${esc(`${t('apUse')}: ${t(title)}`)}"${on(k) ? ' checked' : ''}><i aria-hidden="true"></i></label></div>
      ${on(k) ? `<div class="grid grid-3">${fields.join('')}</div><div data-live="ap" data-k="${k}">${apValueHtml(k)}</div>` : ''}</section>`;
    const w = (k, label) => fNum('approaches.weights.' + k, t(label), { unit: '%', ph: k === 'market' ? '100' : '0' });
    const more = [['income', 'apIncomeT'], ['cost', 'apCostT'], ['residual', 'apResT']].filter(([k]) => on(k));
    return method('income', 'apIncomeT', 'apIncomeHint', [F('income.rentMonthly', 'apRent', { money: true, unit: t('apPerMonth') }), F('income.vacancy', 'apVacancy', pc), F('income.opex', 'apOpex', pc), F('income.capRate', 'apCap', pc)]) +
      method('cost', 'apCostT', 'apCostHint', [F('cost.landValue', 'apLand', cur), F('cost.unitCost', 'apUnitCost', unit), F('cost.area', 'apArea', { unit: 'm²', ph: res && res.refArea ? N(res.refArea) : '' }),
        F('cost.fees', 'apFees', pc), F('cost.profit', 'apProfit', pc), F('cost.depreciation', 'apDep', pc)]) +
      method('residual', 'apResT', 'apResHint', [F('residual.sellArea', 'apSellArea', { unit: 'm²' }), F('residual.unitPrice', 'apUnitPrice', unit), F('residual.buildCost', 'apBuild', Object.assign({ cls: 'w' }, cur)),
        F('residual.fees', 'apFees', pc), F('residual.finance', 'apFinance', pc), F('residual.profit', 'apProfitGdv', pc), F('residual.saleCosts', 'apSale', pc)]) +
      (more.length ? card(t('apReconT'), `<p class="hint">${esc(t('apReconHint'))}</p><div class="grid grid-3">${w('market', 'apMarket')}${more.map(([k, l]) => w(k, l)).join('')}</div>
        <div data-live="ap-recon">${apReconHtml()}</div>${fArea('approaches.reason', t('apReason'), { rows: 2 })}`) : '');
  }

  function tabVerifiche() {
    const list = Checks.applicable(Checks.categoryOfCode((state.subject.propertyType || {}).code));
    const pack = Taxonomy.country(state.meta.country || 'ES');
    const docs = pack ? pack.checkDocs : [];
    const rec = (topic) => (state.checks || []).find((r) => r.topic === topic) || {};
    // A document has the name of its country: who works in another language is told so.
    const where = pack && !pack.languages.includes(uiLang) ? `${esc(t('chkDocIn')(Taxonomy.countryIn(pack.code, uiLang)))} ` : '';
    const row = (c) => {
      const r = rec(c.topic);
      const st = r.status || '';
      const doc = c.doc != null && docs[c.doc] ? docs[c.doc] : '';
      return `<div class="chk-row"><div class="chk-t"><b>${esc(L3(c.label))}</b>${doc ? `<span class="chk-doc">${where}<span${pack.languages.length === 1 ? ` lang="${pack.languages[0]}"` : ''}>${esc(doc)}</span></span>` : ''}<span class="muted">${esc(L3(c.hint))} · ${esc(t('chkWho')(L3(c.who)))}</span></div>
        <div class="seg seg-st" role="radiogroup" aria-label="${esc(L3(c.label))}">${Checks.STATUSES.map((x) => `<button type="button" class="${st === x ? 'on st-' + x : ''}" role="radio" aria-checked="${st === x}" data-action="chk-status" data-key="${c.topic}" data-st="${x}">${esc(L3(Checks.STATUS_LABEL[x]))}</button>`).join('')}</div>
        ${st === 'verified' ? `<div class="chk-src"><label class="fld"><span>${esc(t('chkSource'))}</span><input data-chk="${c.topic}" data-field="source" value="${esc(r.source || '')}" placeholder="${esc(doc)}"></label><label class="fld"><span>${esc(t('chkDate'))}</span><input type="date" data-chk="${c.topic}" data-field="date" value="${esc(r.date || '')}"></label></div>` : ''}${techPanel(c.topic)}${attChips(c.topic)}</div>`;
    };
    const groups = Checks.GROUPS.map((g) => { const rows = list.filter((c) => c.group === g.id); return rows.length ? card(L3(g.label), rows.map(row).join('')) : ''; }).join('');
    const b = Checks.reportBlock(state, RL(), docs);
    const p = Checks.progress(state);
    const preview = b ? `${b.verified.length ? `<h4 class="chk-ph">${esc(b.verifiedTitle)}</h4><ul class="chk-ok">${b.verified.map((v) => `<li>${ic('check')}<span>${esc(v.text)}</span></li>`).join('')}</ul>` : ''}` +
      `${b.advice.length ? `<h4 class="chk-ph">${esc(b.adviceTitle)}</h4>${b.advice.map((a) => `<p class="chk-box">${a.deep ? `<b>${esc(b.deepLabel)}</b> ` : ''}<b>${esc(a.label)}.</b> ${esc(a.text)}</p>`).join('')}` : ''}`
      : `<p class="hint" style="margin:0">${esc(t('chkEmpty'))}</p>`;
    return `<section class="card"><div class="chk-top"><p class="hint">${esc(t('chkLead')(Taxonomy.countryName(state.meta.country || 'ES', uiLang)))}</p><span class="sbadge">${p.done}/${p.total}</span>${p.done < p.total ? btn('chk-all-nv', esc(t('chkAllNv'))) : ''}</div></section>` +
      groups + attCard() + fold('chk-report', t('chkInReport'), b ? b.verified.map((v) => v.text).concat(b.advice.map((a) => a.label)).join(' · ') : t('chkEmpty'), preview);
  }
  // Delivery: formats, final checks and the language of this copy.
  function tabConsegna() {
    const errs = flow ? flow.issues.filter((x) => x.level === 'error').length : 0;
    const warns = flow ? flow.issues.filter((x) => x.level === 'warn').length : 0;
    const c = Taxonomy.country(state.meta.country || 'ES');
    const share = NATIVE || (navigator.canShare && typeof File === 'function');
    const opt = (action, icon, l) => `<button type="button" class="ocard${action === 'print' ? ' ocard-1' : ''}" data-action="${action}">${ic(icon)}<b>${esc(l[0])}</b><span>${esc(l[1])}</span></button>`;
    return `<section class="card"><h2 class="c-t">${esc(t('dlvFormatT'))}</h2><div class="opts">${opt('print', 'file', t('dlvPdf'))}${opt('export-html', 'code', t('dlvHtml'))}${opt('export-dossier', 'download', t('dlvZip'))}${opt('save', 'db', t('dlvJson'))}${share ? opt('share', 'share', t('dlvShare')) : ''}</div>
      <div class="row-actions"><label class="fld"><span>${esc(t('dlvLang'))}</span><select id="dlv-lang">${AppCore.langsByName(uiLang).map((l) => `<option value="${l}"${l === RL() ? ' selected' : ''}>${esc(langName(l))}</option>`).join('')}</select></label></div></section>
      <section class="card"><h2 class="c-t">${esc(t('dlvCheckT'))}</h2><ul class="ql">
      <li class="${errs ? 'err' : 'ok'}">${ic(errs ? 'alert' : 'check')}<span>${esc(t('dlvErrors')(errs))}</span></li>
      <li class="${warns ? 'warn' : 'ok'}">${ic(warns ? 'alert' : 'check')}<span>${esc(t('dlvWarns')(warns))}</span></li>
      ${c ? `<li class="warn">${ic('alert')}<span>${esc(t('dlvDraft')(Taxonomy.countryName(c.code, uiLang)))}</span></li>` : ''}
      ${(() => { const n = AIReview.counts(state.aiLog); return n.open ? `<li class="warn">${ic('alert')}<span>${esc(t('dlvAiOpen')(n.open))}</span></li>` : n.accepted ? `<li class="ok">${ic('check')}<span>${esc(t('dlvAiDecl'))}</span></li>` : ''; })()}</ul>
      ${errs || warns ? `<div class="row-actions"><button type="button" class="btn btn-sm" data-action="ctx-issues">${esc(t('dlvSeeIssues'))}</button></div>` : ''}</section>`;
  }

  // ---------- tabs ----------
  function tabPratica() {
    return card(t('cReport'), `<div class="grid">
      ${fText('meta.reportNo', t('reportNo'), { cls: 's' })}${fText('meta.internalRef', t('internalRef'), { cls: 's' })}
      ${fDate('meta.visitDate', t('visitDate'))}${fDate('meta.valuationDate', t('valDate'))}
      ${fDate('meta.reportDate', t('reportDate'))}${fNum('meta.validityMonths', t('validity'), { int: true, unit: t('months') })}
      ${fLText('meta.purpose', t('purpose'), { cls: 'span-all', area: true, rows: 3, ph: Report.autoTexts(state, res).purpose })}</div>`) +
      card(t('cClient'), `<div class="grid">${fText('meta.client.name', t('clientName'), { ph: t('clientNamePh') })}${fLText('meta.client.role', t('role'), { ph: t('rolePh') })}</div>`) +
      card(t('cAdvisor'), `<div class="grid">${fText('meta.advisor.name', t('advisorName'))}${fLText('meta.advisor.role', t('role'))}</div>`, t('advisorNote')) +
      rulesFold(state.meta.country || 'ES') + fold('guide', t('guideT'), t('guideS'), `<ol class="guide-l">${t('guide').filter((g, i) => i !== GUIDE_PHONE || LINK.how !== 'phFile').map((g) => `<li>${g}</li>`).join('')}</ol>`);
  }

  // ---------- location: map, address search, coordinates ----------
  const isNum = (v) => typeof v === 'number' && isFinite(v);
  const hasPos = (o) => !!o && isNum(o.lat) && isNum(o.lon);
  const round6 = (v) => Math.round(v * 1e6) / 1e6;
  function readJson(key) { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) { return null; } }
  function writeJson(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) { /* ignore */ } }
  const placeText = () => (hasPos(state.subject) ? Geo.format(crsNow(), state.subject.lat, state.subject.lon) : t('coordNone'));
  const geocoderCfg = () => readJson(GEO_KEY);
  const mapProvider = () => Maps.resolve(state, readJson(TILES_KEY));
  const viewKey = () => state.meta.id || '';
  const COUNTRY_VIEW = { IT: [42.4, 12.6, 6], ES: [40.2, -3.6, 6], FR: [46.6, 2.4, 6], CH: [46.8, 8.2, 8], DE: [51.1, 10.4, 6], AT: [47.6, 14.1, 7],
    NL: [52.2, 5.3, 7], BE: [50.6, 4.6, 8], PT: [39.6, -8.0, 7], GB: [54.0, -2.5, 6], IE: [53.4, -8.0, 7], PL: [52.0, 19.4, 6], CZ: [49.8, 15.5, 7],
    HU: [47.2, 19.4, 7], RO: [45.9, 24.9, 6], HR: [44.6, 16.4, 7], DK: [56.0, 10.0, 7], SE: [62.0, 15.0, 5], NO: [64.5, 12.0, 5] };
  const FIELD_LABEL = { address: 'address', postalCode: 'postal', municipality: 'town', province: 'province', region: 'region', zone: 'zone' };
  function geoServiceName(cfg) {
    if (!cfg || cfg.provider === 'off') return t('geoOff');
    return cfg.provider === 'nominatim' ? 'OpenStreetMap Nominatim' : String(cfg.url || '').replace(/^https:\/\//i, '').split(/[/?]/)[0];
  }
  function crsNow() {
    const sys = Geo.systemsFor(state.meta.country || 'ES', state.subject.lon);
    return sys.includes(geoUi.crs) ? geoUi.crs : sys[0];
  }
  function mapMarkers() {
    const S = state.subject;
    const list = [{ id: 'subject', kind: 'subject', lat: S.lat, lon: S.lon, draggable: true, title: [S.address, S.municipality].filter(Boolean).join(', ') }];
    (S.pois || []).forEach((p, i) => list.push({ id: 'poi:' + i, kind: 'poi', lat: p.lat, lon: p.lon, label: String(i + 1), draggable: true, title: I18N.loc(p.name, RL()) }));
    (state.comparables || []).forEach((c, i) => { if (hasPos(c)) list.push({ id: 'comp:' + i, kind: 'comp', lat: c.lat, lon: c.lon, label: c.id || 'C' + (i + 1), title: c.address || '' }); });
    return list;
  }
  function syncCoordInputs() {
    const S = state.subject;
    const put = (sel, v) => $$(sel).forEach((el) => { if (document.activeElement !== el) el.value = fmtIn(v); });
    put('[data-bind="subject.lat"]', S.lat);
    put('[data-bind="subject.lon"]', S.lon);
    (S.pois || []).forEach((p, i) => { put(`[data-bind="subject.pois.${i}.lat"]`, p.lat); put(`[data-bind="subject.pois.${i}.lon"]`, p.lon); });
  }
  function setPos(id, lat, lon) {
    const S = state.subject;
    if (id === 'subject') { S.lat = round6(lat); S.lon = round6(lon); }
    else if (id.startsWith('poi:')) { const p = (S.pois || [])[+id.slice(4)]; if (!p) return; p.lat = round6(lat); p.lon = round6(lon); }
    else return;
    syncCoordInputs();
    $$('[data-action="geo-place"]').forEach((b) => { b.textContent = t('geoMove'); });
    changed(false);
  }
  function syncMap() {
    if (mapView && screen === 'step' && step === 'features') mapView.setMarkers(mapMarkers());
    $$('[data-live="coord-now"]').forEach((el) => { el.textContent = placeText(); });
  }
  function mountLocationMap() {
    const el = screen === 'step' && step === 'features' ? $('[data-map="location"]') : null;
    if (!el || typeof MapView === 'undefined') { mapView = null; return; }
    const S = state.subject;
    const cv = COUNTRY_VIEW[state.meta.country] || [48, 10, 4];
    const v = geoUi.view && geoUi.view.key === viewKey() ? geoUi.view : null;
    const provider = mapProvider();
    el.classList.toggle('plain', provider === Maps.NONE);
    mapView = MapView.mount(el, {
      center: v ? [v.lat, v.lon] : hasPos(S) ? [S.lat, S.lon] : [cv[0], cv[1]], zoom: v ? v.zoom : hasPos(S) ? 18 : cv[2],
      provider, markers: mapMarkers(), lang: uiLang, ariaLabel: t('mapAria'),
      labels: { zoomIn: t('zoomIn'), zoomOut: t('zoomOut'), recenter: t('recenter'), locate: t('geoMine'), cancel: t('cancel') },
      onMarkerMove: (id, lat, lon) => setPos(id, lat, lon),
      onView: (lat, lon, zoom) => { geoUi.view = { key: viewKey(), lat, lon, zoom }; },
      onLocate: CAN_LOCATE ? locateMe : null,
    });
    syncMap();
    if (geoUi.focusPoi != null) {
      const f = $(`[data-bind="subject.pois.${geoUi.focusPoi}.name"]`);
      geoUi.focusPoi = null;
      if (f) { f.scrollIntoView({ block: 'center' }); f.focus(); }
    }
  }
  function startPick(target) {
    if (!mapView) return;
    const S = state.subject;
    const poi = target.kind === 'poi' ? (S.pois || [])[target.i] : null;
    const label = poi ? t('poiPick')(I18N.loc(poi.name, RL()) || '#' + (target.i + 1)) : t('geoPickHint');
    const box = $('[data-map="location"]');
    if (box) box.scrollIntoView({ block: 'center', behavior: 'smooth' });
    mapView.setPicking(label, (lat, lon) => {
      setPos(poi ? 'poi:' + target.i : 'subject', lat, lon);
      if (mapView) mapView.setMarkers(mapMarkers());
    });
  }
  // The position of the device, that the system gives after its own question. Never in the Windows app, nor on the page that the
  // computer shows on a phone (an address of the local network): there the button is not offered.
  const CAN_LOCATE = !!navigator.geolocation && (NATIVE || window.isSecureContext) && !window.ValestaDesktop;
  function locateMe() {
    const { meta: { id }, subject: { lat, lon } } = state;
    const go = (la, lo) => {
      if (state.meta.id !== id) return false;
      geoUi.view = { key: viewKey(), lat: la, lon: lo, zoom: 18 };
      setPos('subject', la, lo);
      if (mapView) { mapView.setMarkers(mapMarkers()); mapView.setView(la, lo, 18); }
      return true;
    };
    toast(t('geoMineWait'), null, 20000);
    position().then((p) => {
      if (!go(p.lat, p.lon)) return;
      toast(t('geoMineOk')(Math.round(p.accuracy || 0)), hasPos({ lat, lon }) ? [[t('bUndo'), () => go(lat, lon)]] : null);
    }, (e) => toast(t(e.code === 1 ? 'geoMineNo' : 'geoMineErr'), e.code === 1 && NATIVE ? [[t('mtSettings'), () => nativePlugin('ValestaSystem').settings()]] : null, 7000));
  }
  async function geoSearch(target) {
    const S = state.subject;
    target = target || { kind: 'subject' };
    const cfg = geocoderCfg();
    if (!cfg || cfg.provider === 'off' || (cfg.provider === 'custom' && !cfg.url)) { geoUi.panel = 'consent'; geoUi.after = target; return paintGeo(true); }
    const poi = target.kind === 'poi' ? (S.pois || [])[target.i] : null;
    if (poi && !I18N.loc(poi.name, RL())) return toast(t('poiNeedName'));
    if (!poi && !S.address && !S.municipality) return toast(t('geoNeedAddress'));
    const q = poi ? [I18N.loc(poi.name, RL()), S.municipality].filter(Boolean).join(', ') : Geocode.queryFor(S);
    geoUi.panel = 'busy';
    geoUi.target = target;
    paintGeo(true);
    try {
      const list = await Geocode.search(cfg, q, { country: state.meta.country, lang: uiLang, near: poi && hasPos(S) ? { lat: S.lat, lon: S.lon } : null });
      geoUi.results = list;
      geoUi.panel = 'results';
      if (list.length === 1) return useResult(0);
      paintGeo();
    } catch (e) {
      geoUi.panel = 'error';
      paintGeo();
    }
  }
  function useResult(k) {
    const r = (geoUi.results || [])[k];
    if (!r) return;
    const tg = geoUi.target || { kind: 'subject' };
    const id = tg.kind === 'poi' ? 'poi:' + tg.i : 'subject';
    const filled = id === 'subject' ? Geocode.fill(state.subject, r.address) : [];
    geoUi.panel = null;
    geoUi.results = null;
    geoUi.view = { key: viewKey(), lat: r.lat, lon: r.lon, zoom: id === 'subject' ? 18 : 17 };
    setPos(id, r.lat, r.lon);
    if (filled.length) {
      const said = t('fieldsFilled')(filled.map((f) => t(FIELD_LABEL[f])).join(', '));
      if (!settleTown(said)) toast(said);
      return changed(true);
    }
    paintGeo();
    if (mapView) { mapView.setMarkers(mapMarkers()); mapView.setView(r.lat, r.lon, geoUi.view.zoom); }
    toast(t('geoFound'));
  }
  function applyCoord() {
    const input = $('#geo-coord');
    const sel = crsNow();
    const zone = sel.startsWith('utm') ? +sel.slice(3) : state.meta.country === 'ES' ? 30 : 32;
    const p = Geo.parse(input ? input.value : '', { utmZone: zone });
    if (p && sel.startsWith('utm') && p.crs.startsWith('utm')) p.crs = sel;
    const ll = Geo.toLatLon(p);
    if (!ll) return toast(t('coordBad'));
    geoUi.view = { key: viewKey(), lat: ll.lat, lon: ll.lon, zoom: 18 };
    setPos('subject', ll.lat, ll.lon);
    if (mapView) { mapView.setMarkers(mapMarkers()); mapView.setView(ll.lat, ll.lon, 18); }
    if (input) input.value = '';
    toast(t('coordOk')(L3(Geo.label(p.crs))));
  }
  function geoSvcHtml() {
    const cfg = geocoderCfg();
    return `<span class="geo-svc">${esc(t('geoServiceLbl'))}: <b>${esc(geoServiceName(cfg))}</b> <button type="button" class="link" data-action="geo-service">${esc(t('change'))}</button>${cfg && cfg.provider === 'nominatim' ? `<small>${esc(Geocode.ATTRIBUTION)}</small>` : ''}</span>`;
  }
  function geoPanelHtml() {
    const p = geoUi.panel;
    const cfg = geocoderCfg() || {};
    if (p === 'consent' || p === 'custom') {
      return `<div class="geo-consent"><b>${esc(t('geoConsentT'))}</b><p>${esc(t('geoConsent'))}</p>
        <p class="hint">${esc(t('geoPrivacy'))} <a href="${Geocode.POLICY}" target="_blank" rel="noopener">${esc(t('geoPolicy'))}</a></p>
        ${p === 'custom' ? `<div class="geo-custom"><input id="geo-url" type="url" placeholder="${esc(t('geoCustomPh'))}" value="${esc(cfg.url || '')}">${btn('geo-custom-save', esc(t('save')), { cls: 'btn-primary' })}</div>` : ''}
        <div class="row-actions">${btn('geo-use-osm', esc(t('geoUseOsm')), { cls: 'btn-primary' })}${p === 'custom' ? '' : btn('geo-custom', esc(t('geoCustom')))}${btn('geo-off', esc(t('geoNoSearch')))}</div></div>`;
    }
    if (p === 'maps') {
      const [svc, place] = mapSvc();
      return `<div class="geo-consent"><b>${esc(t('mapsConsentT'))}</b><p>${esc(t('mapsConsent')(svc, place))}</p>
        <p class="hint">${esc(t('mapsConsentHint'))}</p>
        <div class="row-actions">${btn('maps-on', esc(t('mapsTurnOn')), { cls: 'btn-primary' })}${btn('maps-stay-off', esc(t('mapsStayOff')))}</div></div>`;
    }
    if (p === 'tiles') {
      const c = readJson(TILES_KEY) || {};
      return `<div class="geo-consent"><b>${esc(t('mapCustom'))}</b><p class="hint">${esc(t('mapCustomHint'))}</p>
        <div class="geo-custom"><input id="map-url" type="url" placeholder="https://…/{z}/{x}/{y}.png" value="${esc(c.url || '')}"><input id="map-attr" type="text" placeholder="${esc(t('mapCustomAttr'))}" value="${esc(c.attribution || '')}">${btn('map-tiles-save', esc(t('save')), { cls: 'btn-primary' })}</div></div>`;
    }
    if (p === 'busy') return `<p class="geo-msg">${esc(t('geoFinding'))}</p>`;
    if (p === 'error') return `<p class="geo-msg warn">${esc(t('geoError'))}</p>`;
    if (p === 'results') {
      const list = geoUi.results || [];
      if (!list.length) return `<p class="geo-msg warn">${esc(t('geoNone'))}</p>`;
      return `<div class="geo-res"><span class="hint">${esc(t('geoResults')(list.length))}</span>${list.map((r, k) => `<button type="button" class="geo-r" data-action="geo-result" data-i="${k}">${esc(r.label)}</button>`).join('')}</div>`;
    }
    return '';
  }
  function paintGeo(show) {
    const el = $('#geo-panel');
    if (el) el.innerHTML = geoPanelHtml();
    const svc = $('.geo-svc');
    if (svc) svc.outerHTML = geoSvcHtml();
    if (show && el) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  // The map service that outside tiles would come from, and the country where it is run.
  const regionName = (c) => { try { return new Intl.DisplayNames([uiLang], { type: 'region' }).of(c); } catch (e) { return c; } };
  const placeOf = (seat) => String(seat || '').split(' · ').filter(Boolean).map(regionName).join(', ');
  function mapSvc() {
    const b = state.map && state.map.base;
    const id = b && b !== 'none' && b !== 'custom' && Maps.get(b) ? b : Maps.defaultFor(state.meta.country || 'ES');
    const names = Maps.servicesOf(id).map((x) => Maps.labelOf(x, uiLang));
    return [new Intl.ListFormat(uiLang, { type: 'conjunction' }).format(names), placeOf((Maps.get(id) || {}).seat)];
  }
  function setMapsAllowed(on) {
    if (on) writeJson(MAPS_KEY, { accepted: new Date().toISOString() }); else { try { localStorage.removeItem(MAPS_KEY); } catch (e) { /* ignore */ } }
    Maps.setAllowed(on);
    redraw();
  }
  const geocoderOn = (cfg) => !!(cfg && cfg.provider && cfg.provider !== 'off' && (cfg.provider !== 'custom' || cfg.url));
  // Privacy and outside services: what leaves the device, to whom, and the switches (kept on this device). Every service is off
  // until somebody turns it on, here or where it is needed.
  function openPrivacy() {
    const dlg = $('#dlg');
    const [svc, place] = mapSvc();
    const maps = readJson(MAPS_KEY);
    const geo = geocoderCfg();
    const geodata = readJson(GEODATA_KEY);
    const geoOn = geocoderOn(geo);
    // The dictation of the browser is asked at the first use (assistant.js); the installed apps do not have it.
    const hears = !window.ValestaDesktop && !NATIVE && (window.SpeechRecognition || window.webkitSpeechRecognition);
    const voice = ((v) => (v && v.use === 'browser' ? v : null))(readJson(VOICE_KEY));
    const agreed = aiAgreed();
    const status = (on, when) => `<b class="priv-st${on ? ' on' : ''}">${esc(on ? t('privOn')(when ? fmtDate(when) : '—') : t('privOff'))}</b>`;
    const row = (title, desc, st, actions) => `<section class="priv-row"><div class="priv-h"><h3>${esc(title)}</h3>${st}</div><p>${esc(desc)}</p>${actions ? `<div class="row-actions">${actions}</div>` : ''}</section>`;
    const services = row(t('privMaps'), t('privMapsDesc')(svc, place), status(!!maps, maps && maps.accepted), btn('priv-maps', esc(maps ? t('privTurnOff') : t('privTurnOn')), { key: maps ? 'off' : 'on' }))
        + row(t('privGeo'), t('privGeoDesc'), status(geoOn, geo && geo.accepted), geoOn ? btn('priv-geo-off', esc(t('privTurnOff'))) : `<span class="hint">${esc(t('privGeoHow'))}</span>`)
        + row(t('privGeodata'), t('privGeodataDesc'), status(!!geodata, geodata && geodata.accepted), btn('priv-geodata', esc(geodata ? t('privTurnOff') : t('privTurnOn')), { key: geodata ? 'off' : 'on' }))
        + (hears ? row(t('privVoice'), t('privVoiceDesc'), status(voice, voice && voice.accepted), btn('priv-voice', esc(voice ? t('privTurnOff') : t('privTurnOn')), { key: voice ? 'off' : 'on' })) : '');
    dlg.setAttribute('aria-labelledby', 'dlg-title');
    dlg.innerHTML = `<div class="dlg-head"><h2 id="dlg-title">${esc(t('privT'))}</h2><button type="button" class="btn btn-icon" data-action="dlg-close" aria-label="${esc(t('bClose'))}">✕</button></div>
      <div class="dlg-body priv"><p class="hint">${esc(t('privIntro'))} <a href="https://domestone-ai.github.io/Valesta/privacy/#${uiLang === 'it' ? 'it' : 'en'}" target="_blank" rel="noopener noreferrer">${esc(t('privPolicy'))}</a></p>
      ${services}
      ${row(t('privAi'), t('privAiDesc'), agreed.length ? '' : status(false), agreed.length ? `<ul class="priv-l">${agreed.map(([id, x]) => `<li><b>${esc(x.name || id)}</b>${status(true, x.accepted)}${btn('priv-ai', esc(t('privTurnOff')), { key: id })}</li>`).join('')}</ul>` : `<span class="hint">${esc(t('privAiHow'))}</span>`)}
      ${row(t('privReports'), t('privReportsDesc'), '', '')}</div>`;
    if (!dlg.open) { if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', ''); }
  }
  const aiAgreed = () => Object.entries(readJson(AI_KEY) || {}).filter(([, x]) => x && x.accepted);
  // How many outside services are on, for the first screen.
  const servicesOn = () => [readJson(MAPS_KEY), geocoderOn(geocoderCfg()), readJson(GEODATA_KEY), (readJson(VOICE_KEY) || {}).use === 'browser'].concat(aiAgreed()).filter(Boolean).length;
  function mapBaseSelect() {
    const cc = state.meta.country || 'ES';
    const cur = (state.map && state.map.base) || Maps.defaultFor(cc);
    const opts = Maps.forCountry(cc).map((id) => [id, Maps.labelOf(id, uiLang)]).concat([['none', t('mapNone')], ['custom', t('mapCustom')]]);
    return `<label class="loc-base"><span>${esc(t('mapBase'))}</span><select id="map-base">${opts.map(([v, l]) => `<option value="${v}"${v === cur ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`;
  }
  function coordRow() {
    const sys = Geo.systemsFor(state.meta.country || 'ES', state.subject.lon);
    const cur = crsNow();
    return `<div class="loc-coords"><label class="fld"><span>${esc(t('coordSys'))}</span><select id="geo-crs">${sys.map((c) => `<option value="${c}"${c === cur ? ' selected' : ''}>${esc(L3(Geo.label(c)))}</option>`).join('')}</select></label>
      <label class="fld grow"><span>${esc(t('coordIn'))}</span><input id="geo-coord" type="text" autocomplete="off" spellcheck="false" placeholder="${esc(t('coordPh'))}"></label>${btn('coord-apply', esc(t('coordGo')))}
      <div class="loc-now"><span>${esc(t('coordNow'))}</span> <b data-live="coord-now"></b></div></div>`;
  }

  function tabImmobile() {
    const s = 'subject';
    const S = state.subject;
    const resi = ['residential', 'hospitality'].includes(category());
    const pois = (S.pois || []).map((p, i) => `<li class="poi"><span class="mv-num">${i + 1}</span>
      <div class="fld bare"><input data-bind="${s}.pois.${i}.name" data-kind="ltext" value="${esc(I18N.loc(p.name, RL()))}" aria-label="${esc(`${t('poiName')} ${i + 1}`)}" placeholder="${esc(t('poiNamePh'))}"></div>
      <div class="poi-2">${fNum(`${s}.pois.${i}.lat`, t('lat'))}${fNum(`${s}.pois.${i}.lon`, t('lon'))}${btn('poi-search', esc(t('poiFind')), { i })}${btn('poi-place', esc(t('poiPlace')), { i })}<b data-live="poi-d" data-i="${i}"></b>${btn('poi-del', ic('trash'), { i, cls: 'btn-icon btn-del', title: t('del') })}</div></li>`).join('');
    // Location in three groups: the address (and the search from it), the position on the map (the map has its own zoom,
    // centre and "my position" controls, so they are not repeated under it), the coordinates for whoever needs them.
    return card(t('cLocation'), `<div class="grid">
      ${fText(s + '.address', t('address'), { cls: 'span-all' })}${fText(s + '.floorDoor', t('floorDoor'), { cls: 's', ph: state.meta.country === 'ES' ? '3º 1ª' : '' })}${fText(s + '.postalCode', t('postal'), { cls: 's', type: 'numeric' })}
      ${fText(s + '.municipality', t('town'))}${fText(s + '.zone', t('zone'))}${fText(s + '.province', t('province'), { cls: 's' })}${fText(s + '.region', t('region'), { cls: 's' })}</div>
      <div class="loc-find">${btn('geo-search', esc(t('geoFind')), { cls: 'btn-primary' })}${geoSvcHtml()}</div>
      <div id="geo-panel" aria-live="polite">${geoPanelHtml()}</div>
      <div class="sec-t">${esc(t('locMapT'))}</div>
      <div class="loc-map${mapBig ? ' big' : ''}" data-map="location"></div>
      <div class="loc-tools">${btn('geo-place', esc(hasPos(S) ? t('geoMove') : t('geoPlace')))}<button type="button" class="btn btn-sm" data-action="map-size" aria-pressed="${mapBig}">${esc(t(mapBig ? 'mapSmaller' : 'mapBigger'))}</button><span class="grow"></span>${Maps.isAllowed() ? mapBaseSelect() : `<span class="loc-base"><span>${esc(t('mapsOffLbl'))}</span>${btn('maps-consent', esc(t('mapsTurnOn')))}</span>`}</div>
      <p class="hint">${esc(t('geoDragHint'))}</p>
      <details class="loc-adv"${foldAttr('coords')}><summary>${esc(t('locCoordT'))}</summary>${coordRow()}
      <div class="grid">${fNum(s + '.lat', t('lat'), { ph: eg('45.29750') })}${fNum(s + '.lon', t('lon'), { ph: eg('12.03670') })}</div></details>`) +
      card(t('cFeatures'), `<div class="grid grid-3">
      ${fLText(s + '.type', t('type'), { ph: Taxonomy.typeLabel((state.subject.propertyType || {}).code, RL()) })}${fSel(s + '.floor', t('floor'), floorOpts(), { cls: 's flr' })}${fNum(s + '.yearBuilt', t('year'), { int: true })}
      ${fSel(s + '.condition', t('condition'), conditionOpts())}${fNum(s + '.bedrooms', resi ? t('bedrooms') : t('roomsN'), { int: true })}${fNum(s + '.bathrooms', resi ? t('bathrooms') : t('wcN'), { int: true })}
      ${fSel(s + '.orientation', t('orientation'), orientOpts(), { cls: 's long' })}${fSel(s + '.energyCert', t('energy'), ENERGY, { cls: 's' })}${fNum(s + '.energyKwh', t('consumption'), { unit: 'kWh' })}
      ${fNum(s + '.terraceM2', t('terrace'), { unit: 'm²' })}${fNum(s + '.galleryM2', t('gallery'), { unit: 'm²' })}${fNum(s + '.communityFee', t('fees'), { money: true, unit: t('feesUnit') })}
      ${fNum(s + '.neighbours', t('neighbours'), { int: true })}${fText(s + '.electricity', t('electricity'), { ph: '230 V' })}${fText(s + '.gas', t('gas'))}
      ${fLText(s + '.buildingDesc', t('buildingDesc'), { cls: 'span-all', area: true, rows: 2 })}</div>`) +
      card(t('cEquip'), `${triRow(Object.keys(t('eq')).map((k) => [`${s}.${k}`, t('eq')[k]]))}
      ${fLText(s + '.annexDesc', t('annexDesc'), { area: true, rows: 2, cls: 'mt' })}`, t('equipNote')) +
      fold('place-texts', t('locDescT'), I18N.loc(S.locationDesc, RL()) || t('locationDesc'), `<div class="grid">${fLText(s + '.locationDesc', t('locationDesc'), { cls: 'span-all', area: true, rows: 5 })}
      ${fLText(s + '.environmentDesc', t('environmentDesc'), { cls: 'span-all', area: true, rows: 4 })}</div>`) +
      fold('pois', t('cPois'), (S.pois || []).map((p) => I18N.loc(p.name, RL())).filter(Boolean).join(' · ') || t('poisNote'), `<p class="hint">${esc(t('poisNote'))} ${langTag()}</p>${pois ? `<ol class="pois">${pois}</ol>` : ''}
      <div class="row-actions">${btn('poi-add', esc(t('addPoi')))}</div>`) +
      card(t('cNotes'), fArea(s + '.notes', t('notes'), { rows: 2 }));
  }

  function tabSuperfici() {
    const s = 'subject';
    const S = state.subject;
    const rooms = (S.rooms || []).map((r, i) => {
      const name = Rooms.name(r.name, RL());
      const side = (k, label, unit) => fNum(`${s}.rooms.${i}.${k}`, `${t(label)}: ${name || t('room')}`, { unit, cls: k === 'm2' ? 'bare' : 'bare rm-s' });
      return `<li class="rm" data-i="${i}"><div class="rm-n"><div class="fld bare"><input data-bind="${s}.rooms.${i}.name" data-kind="ltext" value="${esc(name)}" aria-label="${esc(`${t('room')} ${i + 1}`)}"></div><em class="rm-tag" data-live="rm-tag" data-i="${i}"></em></div>
      ${side('l', 'svL', 'm')}<i aria-hidden="true">×</i>${side('w', 'svW', 'm')}${side('m2', 'svM2', 'm²')}${btn('room-del', ic('trash'), { i, cls: 'btn-icon btn-del', title: t('del') })}</li>`;
    }).join('');
    const total = (key, label) => `<p data-live="rooms-${key}" hidden><span>${esc(t(label))}</span><b></b></p>`;
    return card(t('cRooms'), `<p class="hint">${esc(t('roomsHint'))}</p>
      ${rooms ? `<div class="rm-h" aria-hidden="true"><span>${esc(t('room'))} ${langTag()}</span><span>${esc(t('rmSides'))}</span><span>m²</span></div><ul class="rooms">${rooms}</ul>
      <div class="rm-tot"><p><span>${esc(t('usefulInt'))}</span><b data-live="rooms-total"></b></p>${total('out', 'rmOutT')}${total('annex', 'rmAnnexT')}</div>` : ''}
      <div class="vs-add" role="group" aria-label="${esc(t('svAddRoom'))}">${Rooms.offer(category()).concat('room').map((k) => btn('room-add', `${ic('plus')}${esc(Rooms.label(k, RL()))}`, { key: k })).join('')}</div>
      <button type="button" class="btn rm-visit" data-action="visit">${ic('camera')}${esc(t('rmVisit'))}</button>`) +
      card(t('cBuilt'), `<div class="grid">${fNum(s + '.areaBuilt', t('built'), { unit: 'm²' })}${fNum(s + '.areaBuiltCommon', t('builtCommon'), { unit: 'm²' })}</div>
      <p class="hint">${esc(t('refAreaNote'))} <b data-live="ref-area"></b></p>`) +
      fold('cadastre', t('cCadastre') + (state.meta.country === 'ES' && t('cCadastre') !== 'Catastro' ? ' · Catastro' : ''), [S.cadastralRef, S.cadastralParcel, S.cadastralYear].filter(Boolean).join(' · ') || [t('cadRef'), t('parcel'), t('cadShare')].join(' · '), `<div class="grid">
      ${fText(s + '.cadastralRef', t('cadRef'))}${fText(s + '.cadastralRefAlt', t('cadAlt'))}${fText(s + '.cadastralAddress', t('cadAddress'), { cls: 'span-all' })}
      ${fText(s + '.cadastralParcel', t('parcel'))}${fLText(s + '.cadastralUse', t('use'))}${fNum(s + '.cadastralYear', t('cadYear'), { int: true })}${fNum(s + '.cadastralShare', t('cadShare'), { unit: '%' })}
      ${fNum(s + '.cadastralPrivate', t('cadPrivate'), { unit: 'm²' })}${fNum(s + '.cadastralCommon', t('cadCommon'), { unit: 'm²' })}</div>`);
  }

  // Where each room counts, and the areas that are not part of the usable one. A garage that is the property itself is no annex.
  function roomsLive() {
    const list = state.subject.rooms || [];
    const at = list.map((r) => Rooms.where(r.name));
    const only = at.every((w) => w === 'annex');
    $$('[data-live="rm-tag"]').forEach((el) => { const w = at[+el.dataset.i]; el.textContent = w === 'in' || only ? '' : t(w === 'out' ? 'rmOut' : 'rmAnnex'); });
    ['out', 'annex'].forEach((w) => {
      const sum = list.reduce((a, r, i) => a + (at[i] === w && r.m2 > 0 ? r.m2 : 0), 0);
      const el = $(`[data-live="rooms-${w}"]`);
      el.hidden = !sum || only;
      $('b', el).textContent = `${N(sum, 2)} m²`;
    });
  }

  function compSummary(c, r) {
    return `<b>${r && r.valid ? PM2(r.unitHomog) : '—'}</b><span>${esc(EUR(c.price))}${r && r.unitAsk ? `<i> · ${PM2(r.unitAsk)}</i>` : ''}</span>`;
  }

  // Comparison view: the whole sample in one table, and below it the form of the one that is open. On a phone the cards are the
  // list. The values come from the engine (res.comps), nothing is computed here. Asking price → base (after negotiation, date and
  // annexes) → factors → adjusted value, left to right. Source and condition have a column where there is the room.
  function compTable() {
    const sign = (x) => (x > 0.0005 ? '+' : x < -0.0005 ? '−' : '');
    const rows = state.comparables.map((c, i) => {
      const r = res.comps[i] || {};
      const on = c.include !== false;
      const cond = c.condition ? (conditionOpts().find(([k]) => k === c.condition) || [])[1] : '';
      const src = MCA.SOURCES[c.source] ? L3(MCA.SOURCES[c.source]) : '';
      const gross = r.grossAdj != null ? Math.round(r.grossAdj * 100) : null;
      const net = r.valid && r.kTotal != null ? (r.kTotal - 1) * 100 : null;
      const high = on && gross != null && gross > 35;
      const km = r.distanceKm != null ? `${N(r.distanceKm, r.distanceKm < 1 ? 2 : 1)} km` : '';
      return `<tr class="${on ? '' : 'off'}${c.id === openComp() ? ' sel' : ''}" data-action="comp-open" data-i="${i}">
        <td class="ct-use">${useSwitch(c, i)}</td>
        <th scope="row"><button type="button" class="ct-id" data-action="comp-open" data-i="${i}" aria-label="${esc(t('ctOpen')(c.id || '?'))}">${esc(c.id || '?')}</button></th>
        <td class="ct-2"><span>${esc(c.address || '—')}</span><small>${esc([c.zone, km].filter(Boolean).join(' · '))}</small><small class="ct-narrow">${esc(c.sourceName || src)}</small></td>
        <td class="num ct-2n"><span>${r.price ? EUR(r.price) : '—'}</span>${r.unitAsk ? `<small>${PM2(r.unitAsk)}</small>` : ''}</td>
        <td class="num">${r.area ? `${N(r.area, r.area % 1 ? 1 : 0)} m²` : '—'}</td>
        <td class="num">${r.unitBase ? N(r.unitBase) : '—'}</td>
        <td class="num${high ? ' warn' : ''}"${gross != null ? ` title="${esc(t('ctGross')(gross))}"` : ''}>${net != null ? `${sign(net)}${PC(Math.abs(net) / 100, 1)}` : '—'}${high ? `<span class="sr-only"> (${esc(t('ctGross')(gross))})</span>` : ''}</td>
        <td class="num ct-key">${r.valid ? N(r.unitHomog) : '—'}</td>
        <td class="ct-2 ct-src ct-wide"><span>${esc(c.sourceName || src || '—')}</span>${c.sourceName && src ? `<small>${esc(src)}</small>` : ''}</td>
        <td class="ct-wide">${esc(I18N.soft(cond || '—'))}</td></tr>`;
    }).join('');
    // The adjusted value comes right after the asking values.
    const head = [[t('ctUse'), 'ct-use', true], [t('id'), 'ct-idc'], [t('ctPlace')], [t('ctAsk'), 'num'], [t('ctArea'), 'num'],
      [t('ctUnitBase'), 'num'], [t('ctFactors'), 'num'], [t('ctUnitHomog'), 'num ct-key'], [t('ctSource'), 'ct-wide'], [t('ctCond'), 'ct-wide']];
    return `<div class="ct-wrap${coded()}"><table class="ct"><caption class="sr-only">${esc(t('ctT'))}</caption><thead><tr>${head.map(([l, c, hide]) => `<th scope="col"${c ? ` class="${c}"` : ''}>${hide ? `<span class="sr-only">${esc(l)}</span>` : esc(l)}</th>`).join('')}</tr></thead>
      <tbody>${rows}</tbody></table><p class="hint ct-legend">${esc(t('ctLegend'))}</p></div>`;
  }
  // In the calculation, or only as a reference.
  const useSwitch = (c, i) => `<button type="button" class="tgl${c.include !== false ? ' on' : ''}" role="switch" aria-checked="${c.include !== false}" data-action="comp-toggle" data-i="${i}" aria-label="${esc(t('ctUseOf')(c.id || '?'))}"><i aria-hidden="true"></i></button>`;

  // The comparable whose form is open: on a phone none until one is touched, on a computer the chosen one.
  const openComp = () => (compOpen !== undefined ? compOpen : phoneMode() ? null : selComp);
  function compCard(c, i) {
    const r = res.comps[i];
    const on = openComp() === c.id;
    const off = c.include === false ? t('refOnly').replace(/^○\s*/, '') : '';
    return `<section class="comp${on ? ' open' : ''}${r && r.include ? '' : ' excluded'}" data-i="${i}"><div class="comp-h">
      <button type="button" class="comp-o" data-action="comp-open" data-key="card" data-i="${i}" aria-expanded="${on}"${on ? ` aria-controls="comp-b-${i}"` : ''}><span class="cbadge">${esc(c.id || '?')}</span><span class="comp-t"><b>${esc(c.address || t('newComp'))}</b><span>${off ? `<em>${esc(off)}</em> · ` : ''}${esc([c.zone, c.sourceName].filter(Boolean).join(' · ') || '—')}</span></span><span class="cr" data-live="comp-sum" data-i="${i}">${compSummary(c, r)}</span>${ic('chev')}</button>${useSwitch(c, i)}</div>${on ? compBody(c, i) : ''}</section>`;
  }
  function compBody(c, i) {
    const p = `comparables.${i}`;
    const url = AppCore.safeUrl(c.url);
    const act = (a, icon, title, cls) => btn(a, ic(icon), { i, cls: `btn-icon${cls || ''}`, title: t(title) });
    return `<div class="cbody" id="comp-b-${i}"><div class="row-actions comp-acts">${url ? `<a class="btn btn-sm" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${ic('link')}${esc(t('openListing'))}</a>` : ''}<span class="grow"></span>
        ${act('comp-up', 'up', 'moveUp')}${act('comp-down', 'down', 'moveDown')}${act('comp-dup', 'copy', 'duplicate')}${act('comp-del', 'trash', 'del', ' btn-del')}</div>
        ${c.include === false ? fLText(p + '.excludeReason', t('excludeReason'), { area: true, rows: 2 }) : ''}
        <div class="sec-t">${esc(t('secPrice'))}</div>
        <div class="grid grid-3">${fNum(p + '.price', t('price'), { money: true, unit: CURS(), cls: 'w' })}${fNum(p + '.areaBuilt', t('builtShort'), { unit: 'm²' })}${fNum(p + '.areaUseful', t('usefulShort'), { unit: 'm²' })}</div>
        <div class="sec-t">${esc(t('secId'))}</div>
        <div class="grid">
          ${fText(p + '.id', t('id'), { cls: 's' })}${fDate(p + '.date', t('date'))}${fText(p + '.address', t('address'), { cls: 'span-all' })}
          ${fText(p + '.zone', t('zone'))}${fSel(p + '.source', t('sourceType'), sourceOpts())}
          ${fText(p + '.sourceName', t('sourceName'))}${fNum(p + '.negotiation', t('negOpt'), { ph: t('auto'), cls: 'w' })}
          ${fText(p + '.url', t('url'), { cls: 'span-all', type: 'url' })}${fNum(p + '.lat', t('lat'))}${fNum(p + '.lon', t('lon'))}
        </div>
        <div class="row-actions">${fChk(p + '.approxLocation', t('approx'))}</div>
        <div class="sec-t">${esc(t('secChar'))}</div>
        <div class="grid grid-3">
          ${fSel(p + '.floor', t('floor'), floorOpts(), { cls: 's flr' })}${fNum(p + '.yearBuilt', t('year'), { int: true })}${fSel(p + '.condition', t('condition'), conditionOpts())}
          ${fNum(p + '.bedrooms', t('bedrooms'), { int: true })}${fNum(p + '.bathrooms', t('bathrooms'), { int: true })}${fSel(p + '.orientation', t('orientation'), orientOpts(), { cls: 's long' })}
          ${fSel(p + '.energyCert', t('energy'), ENERGY, { cls: 's' })}${fNum(p + '.energyKwh', t('consumption'), { unit: 'kWh' })}${fNum(p + '.communityFee', t('feesShort'), { money: true, unit: CURS() })}
          ${fNum(p + '.terraceM2', t('terraces'), { unit: 'm²' })}${fNum(p + '.gardenM2', t('privGarden'), { unit: 'm²' })}
        </div>
        <div class="mt">${triRow(['elevator', 'parking', 'storage', 'ac', 'heating', 'pool', 'garden'].map((k) => [`${p}.${k}`, k === 'parking' ? t('parkingInc') : k === 'storage' ? t('storageInc') : t('eq')[k]]))}${fChk(p + '.newBuild', t('newBuild'))}</div>
        <div class="sec-t">${esc(t('secDesc'))}</div>
        ${fLText(p + '.description', t('description'), { area: true, rows: 2 })}
      </div>`;
  }
  function tabComparabili() {
    const all = state.comparables;
    const add = (cls) => `<div class="row-actions${cls}">${btn('comp-add', `${ic('plus')}${esc(t('addComp').replace(/^\+\s*/, ''))}`, { cls: 'btn-primary' })}${btn('paste', `${ic('copy')}${esc(t('pbT'))}`)}</div>`;
    return card(t('sampleT'), `<p class="hint">${esc(t('sampleHint'))}</p>${all.length ? compTable() : `<div class="empty">${esc(t('noComps'))}</div>`}${add('')}`, all.length ? t('compsCount')(all.length, res.comps.filter((r) => r.include).length) : '') +
      all.map(compCard).join('') + (all.length > 2 ? add(' comp-more') : '');
  }

  // The levels of all the comparables; the head of a column, or a touch on it, chooses the comparable.
  // The factors of this kind of property, each with its place in the list: a floor and a lift mean nothing for a plot.
  const factorsHere = () => state.factors.map((f, j) => [f, j]).filter(([f]) => res.relevant.includes(f.id));
  function matrixHtml() {
    const cols = state.comparables.map((c, i) => ({ c, r: res.comps[i], i }));
    const cell = (x, html, tag) => `<${tag || 'td'} class="${x.c.id === selComp ? 'sel' : ''}" data-action="omog-sel" data-id="${esc(x.c.id)}">${html}</${tag || 'td'}>`;
    const head = cols.map((x) => cell(x, `<button type="button" data-action="omog-sel" data-key="head" data-id="${esc(x.c.id)}" aria-pressed="${x.c.id === selComp}">${esc(x.c.id)}</button>${x.r.include ? '' : '*'}`, 'th')).join('');
    const rows = factorsHere().map(([f]) => `<tr><th scope="row">${esc(factorLabel(f))}</th>${cols.map((x) => {
      const fr = x.r.factors.find((y) => y.id === f.id) || { level: 0 };
      const l = MCA.LEVELS.find((y) => y.v === fr.level) || {};
      return cell(x, `<span class="lv lv${fr.level}" title="${esc(fr.known ? L3(l) : t('lvNone'))}">${fr.known ? l.short || '' : '·'}</span>`);
    }).join('')}</tr>`).join('');
    const foot = (label, fn) => `<tr><th scope="row">${esc(label)}</th>${cols.map((x) => cell(x, fn(x))).join('')}</tr>`;
    return `<table class="mx"><thead><tr><th scope="col">${esc(t('factor'))}</th>${head}</tr></thead><tbody>${rows}</tbody><tfoot>
      ${foot(t('kTot'), (x) => N(x.r.kTotal, 3))}${foot(t('gross'), (x) => N(x.r.grossAdj * 100) + '%')}
      ${foot(t('homog'), (x) => (x.r.valid ? N(x.r.unitHomog) : '—'))}${foot(t('weight'), (x) => N(x.r.weight, 2))}</tfoot></table>`;
  }

  const uniformScale = () => state.settings.scalePreset === 'uniform10';
  // A factor of the chosen comparable: its name and weight, the level on five signs, what the sign says and who decided it.
  function levelRow(f, i) {
    const c = state.comparables[i];
    const id = f.id;
    const signs = MCA.LEVELS.slice().reverse().map((l) => `<label title="${esc(L3(l))}"><input type="radio" name="lv-${id}" value="${l.v}" data-bind="comparables.${i}.ratings.${id}" data-kind="seln" aria-label="${esc(L3(l))}"><span aria-hidden="true">${l.short}</span></label>`).join('');
    return `<div class="rate" data-f="${id}"><div class="fl" id="rate-${id}">${esc(factorLabel(f))}<small>${esc(t('perLevel')(N((uniformScale() ? 0.1 : f.delta) * 100, 1)))}</small></div>
      <div class="rate-s" role="radiogroup" aria-labelledby="rate-${id}">${signs}</div>
      <div class="rate-w"><span><b></b><small></small></span>${btn('level-auto', ic('again'), { key: id, cls: 'btn-icon', title: t('lvAuto') })}</div>
      <span class="kval" data-live="k" data-f="${id}"></span>
      <input class="rnote" data-bind="comparables.${i}.ratingNotes.${id}" aria-label="${esc(factorLabel(f) + ' · ' + t('notePh'))}" data-kind="ltext" value="${esc(I18N.loc((c.ratingNotes || {})[id], RL()))}" placeholder="${esc(t('notePh'))} · ${RL().toUpperCase()}"></div>`;
  }
  // The levels as they are now: a person, the data or the other device may have moved them.
  function levelsLive() {
    const i = state.comparables.findIndex((x) => x.id === selComp);
    const c = state.comparables[i];
    if (c) $$('.rate').forEach((row) => {
      const f = row.dataset.f;
      const none = !((res.comps[i] || { factors: [] }).factors.find((x) => x.id === f) || {}).known;
      const lv = (c.ratings || {})[f] || 0;
      const auto = !!(c.follow && c.follow[f]);
      const n = (c.ratingNotes || {})[f];
      const noted = !!String(n && typeof n === 'object' ? Object.values(n).join('') : n || '').trim();
      const on = $(`input[value="${lv}"]`, row);
      if (on && !on.checked) on.checked = true;
      row.classList.toggle('none', none);
      $('.rate-w b', row).textContent = none ? t('lvNone') : L3(MCA.LEVELS.find((l) => l.v === lv));
      $('.rate-w small', row).textContent = none ? t('lvNoneHow') : f === 'loc' ? t('lvYours') : !c.follow ? '' : t(auto ? 'lvData' : 'lvMine');
      $('[data-action="level-auto"]', row).hidden = f === 'loc' || auto || noted;
      const note = $('.rnote', row);
      note.hidden = !lv && !noted && document.activeElement !== note;
    });
  }
  function weightLive() {
    $$('[data-live="dl"]').forEach((el) => {
      const f = state.factors[+el.dataset.i];
      el.textContent = `${t('max')} ±${PC((uniformScale() ? 0.1 : f.delta) * 2, 1)} · ${MCA.factorOrigin(f) === 'default' ? t('originDefault') : t('originValuer')}`;
    });
  }

  function tabOmog() {
    if (!state.comparables.length) return `<div class="empty">${esc(t('needComps'))}</div>`;
    if (!state.comparables.some((c) => c.id === selComp)) selComp = state.comparables[0].id;
    const i = state.comparables.findIndex((c) => c.id === selComp);
    const c = state.comparables[i];
    const uniform = uniformScale();
    const pills = state.comparables.map((x, j) => `<button type="button" class="${x.id === selComp ? 'active' : ''}${res.comps[j].include ? '' : ' ref'}" data-action="omog-sel" data-key="pill" data-id="${esc(x.id)}" aria-pressed="${x.id === selComp}">${esc(x.id)}</button>`).join('');
    const deltas = factorsHere().map(([f, j]) => `<li class="dl"><div class="fl">${esc(factorLabel(f))}<small data-live="dl" data-i="${j}"></small></div>
      <div class="fld bare"><span class="unit" style="--u:1"><input data-bind="factors.${j}.delta" aria-label="${esc(`${factorLabel(f)} · ${t('deltaLevel')}`)}" data-kind="pct" inputmode="decimal" value="${esc(fmtIn(Math.round(f.delta * 10000) / 100))}"${uniform ? ' disabled' : ''}><em>%</em></span></div>
      <div class="fld bare"><input data-bind="factors.${j}.source" aria-label="${esc(`${factorLabel(f)} · ${t('deltaSource')}`)}" data-kind="text" value="${esc(f.source || '')}" placeholder="${esc(t('deltaSource'))}"></div></li>`).join('');
    return card(t('matrixT'), `<div id="mx-wrap" class="tscroll">${matrixHtml()}</div><p class="hint mt">${esc(t('matrixNote'))}${res.informed != null && res.informed < res.relevant.length ? `. ${esc(t('lvDot'))}` : ''}</p>
        <div class="row-actions">${btn('suggest-all', `${ic('again')}${esc(t('suggestAll'))}`)}</div><p class="hint">${esc(t('suggestHint'))}</p>`) +
      `<section class="card rates"><h3>${esc(t('compT')(c.id))}<span class="grow"></span><span class="sub" data-live="omog-res"></span></h3>
        <div class="comp-pills" role="group" aria-label="${esc(t('sampleT'))}">${pills}</div><p class="hint"><b>${esc([c.address, c.zone].filter(Boolean).join(' · ') || '—')}</b> — ${t('rateHint')}</p>${factorsHere().map(([f]) => levelRow(f, i)).join('')}</section>` +
      fold('weights', t('deltasT'), uniform ? t('scaleU') : t('scaleW'), `${fSel('settings.scalePreset', t('scale'), [['weighted', t('scaleW')], ['uniform10', t('scaleU')]])}
        <p class="hint mt">${esc(t('deltaLevel'))}${uniform ? ` · ${esc(t('deltasOff'))}` : ''}</p><ul class="dls">${deltas}</ul>`);
  }

  function tabMercato(part) {
    const m = 'market';
    const mk = state.market;
    const ser = (mk.series || []).map((p, i) => `<tr><td><input data-bind="${m}.series.${i}.m" aria-label="${esc(t('monthCol'))}" data-kind="text" value="${esc(p.m)}" placeholder="2026-10"></td><td class="num"><input data-bind="${m}.series.${i}.v" aria-label="${esc(CURS() + '/m² ' + (p.m || ''))}" data-kind="amount" inputmode="decimal" value="${esc(fmtAmount(p.v))}"></td><td class="x">${btn('ser-del', ic('trash'), { i, cls: 'btn-icon btn-del', title: t('del') })}</td></tr>`).join('');
    const dis = (mk.districts || []).map((d, i) => `<tr><td><input data-bind="${m}.districts.${i}.name" aria-label="${esc(t('district'))}" data-kind="text" value="${esc(d.name)}"></td><td class="num" data-l="${whole(CURS() + '/m²')}"><input data-bind="${m}.districts.${i}.v" aria-label="${esc(CURS() + '/m² ' + (d.name || ''))}" data-kind="amount" inputmode="decimal" value="${esc(fmtAmount(d.v))}"></td><td class="num" data-l="${esc(t('yoyCol'))}"><input data-bind="${m}.districts.${i}.yoy" aria-label="${esc(t('yoyCol') + ' ' + (d.name || ''))}" data-kind="pct" inputmode="decimal" value="${esc(d.yoy == null ? '' : fmtIn(Math.round(d.yoy * 1000) / 10))}"></td><td class="x">${btn('dis-del', ic('trash'), { i, cls: 'btn-icon btn-del', title: t('del') })}</td></tr>`).join('');
    const refs = (mk.references || []).map((r, i) => `<tr><td><input data-bind="${m}.references.${i}.label" aria-label="${esc(t('refLabel'))}" data-kind="ltext" value="${esc(I18N.loc(r.label, RL()))}"></td><td class="w" data-l="${esc(t('refValue'))}"><input data-bind="${m}.references.${i}.value" aria-label="${esc(t('refValue'))}" data-kind="ltext" value="${esc(I18N.loc(r.value, RL()))}"></td><td class="x">${btn('ref-del', ic('trash'), { i, cls: 'btn-icon btn-del', title: t('del') })}</td></tr>`).join('');
    const all = [card(t('cIndex'), `${(mk.loan || {}).town ? `<p class="note-warn loan-note">${esc(t('mkLoan')(mk.loan.town))}</p>` : ''}<div class="grid">
      ${fLText(m + '.source', t('source'), { cls: 'span-all' })}${fText(m + '.sourceUrl', t('sourceUrl'), { cls: 'span-all', type: 'url' })}
      ${fLText(m + '.month', t('month'), { ph: t('monthPh') })}${fNum(m + '.cityAvg', t('cityAvg'), { money: true, unit: CURS() + '/m²' })}
      ${fPct(m + '.yoy', t('yoy'))}${fPct(m + '.qoq', t('qoq'))}${fPct(m + '.mom', t('mom'))}</div>`),
      fold('series', t('cSeries'), (mk.series || []).length ? `${mk.series[0].m || '—'} – ${mk.series[mk.series.length - 1].m || '—'}` : t('monthCol'), `<table class="edt"><thead><tr><th>${esc(t('monthCol'))}</th><th class="num">${whole(CURS() + '/m²')}</th><th></th></tr></thead><tbody>${ser}</tbody></table><div class="row-actions">${btn('ser-add', esc(t('addMonth')))}</div>`),
      fold('districts', t('cDistricts'), (mk.districts || []).map((d) => d.name).filter(Boolean).join(' · ') || t('district'), `<div class="tscroll"><table class="edt edt-c"><thead><tr><th>${esc(t('district'))}</th><th class="num">${whole(CURS() + '/m²')}</th><th class="num">${esc(t('yoyCol'))}</th><th></th></tr></thead><tbody>${dis}</tbody></table></div><div class="row-actions">${btn('dis-add', esc(t('addDistrict')))}</div>`),
      card(t('cRefs'), `<div class="tscroll"><table class="edt edt-c"><thead><tr><th>${esc(t('refLabel'))} ${langTag()}</th><th>${esc(t('refValue'))}</th><th></th></tr></thead><tbody>${refs}</tbody></table></div><div class="row-actions">${btn('ref-add', esc(t('addRef')))}</div>`),
      fold('zone-notes', t('cZone'), I18N.loc(mk.zoneNote, RL()) || I18N.loc(mk.commentary, RL()) || t('zoneNote'), `${fLText(m + '.zoneNote', t('zoneNote'), { area: true, rows: 3 })}${fLText(m + '.commentary', t('commentary'), { area: true, rows: 3, cls: 'mt' })}`)];
    return part === 'sources' ? all[3] : all.filter((x, k) => k !== 3).join('');
  }

  // The value among the comparables, its figures and what each comparable counts.
  function resultLive() {
    const st = res.stats;
    const S = t('st');
    const area = res.refArea != null ? `${N(res.refArea, res.refArea % 1 ? 2 : 0)} m²` : '—';
    const cv = PC(st.cv, 1);
    const used = state.comparables.map((c, i) => ({ c, i, r: res.comps[i] })).filter((x) => x.r.include);
    const sum = used.reduce((a, x) => a + x.r.weight, 0) || 1;
    const most = Math.max(0, ...used.map((x) => x.r.weight)) || 1;
    const figs = [[t('resUnit'), PM2(res.unitValue)], [t('resListing'), EUR(res.listingPrice)], [S.refArea, area], [S.n, st.n], [S.cv, cv], [S.median, PM2(st.median)]];
    const range = res.rangeLow != null ? `${t('resRange')(Math.round((st.ciLevel || 0.95) * 100))}: ${EUR(res.rangeLow)} – ${EUR(res.rangeHigh)}` : '';
    return `<section class="card res-top"><div class="q-vl">${esc(t('resValue'))}</div><div class="q-value" style="--n:${EUR(res.total).length}">${EUR(res.total)}</div>
      ${res.total ? `<p class="res-words">${esc(I18N.currencyWords(res.total, uiLang))}</p>` : ''}<p class="q-rng${coded()}"><span>${esc(res.total ? range : QUICK.missing())}</span></p>
      ${QUICK.plot()}<dl class="figs${coded()}">${figs.map(([l, v]) => `<div class="fig"><dt>${esc(l)}</dt><dd><b>${esc(v)}</b></dd></div>`).join('')}</dl></section>
      ${res.warnings.length ? `<section class="card"><h3>${esc(t('warnings'))}</h3><ul class="warn-list">${res.warnings.map((x) => `<li>${esc(L3(x))}</li>`).join('')}</ul></section>` : ''}
      ${used.length ? `<section class="card"><h3>${esc(t('contribT'))}</h3><div class="tscroll"><table class="edt contrib"><thead><tr><th>${esc(t('ctPlace'))}</th><th class="num">${esc(t('base'))}</th><th class="num">K</th><th class="num">${esc(t('homog'))}</th><th class="num">${esc(t('weight'))}</th></tr></thead><tbody>
        ${used.map((x) => `<tr><td><button type="button" class="ct-id" data-action="comp-levels" data-i="${x.i}" title="${esc(`${t('compT')(x.c.id)} · ${t('matrixT')}`)}">${esc(x.c.id)}</button> <span class="muted">${esc(x.c.address || x.c.zone || '')}</span></td><td class="num">${N(x.r.unitBase)}</td><td class="num">${N(x.r.kTotal, 3)}</td><td class="num"><b>${N(x.r.unitHomog)}</b></td><td class="num"><span class="share" style="--w:${Math.round(x.r.weight / most * 100)}%">${PC(x.r.weight / sum, 1)}</span></td></tr>`).join('')}
      </tbody></table></div></section>` : ''}` +
      fold('stats', t('statsT'), `${S.mean} ${PM2(st.mean)} · ${S.std} ${PM2(st.std)}`, `<div class="kv-live${coded()}">${[[S.n, st.n], [S.mean, PM2(st.mean)], [S.median, PM2(st.median)], [S.trimmed, PM2(st.trimmed)], [S.weighted, PM2(st.weighted)], [S.std, PM2(st.std)], [S.cv, cv],
        [S.minmax, whole(I18N.rangeM2(st.min, st.max, uiLang))], [S.refArea, area], [S.split, `${EUR(res.dwellingValue == null ? null : Math.round(res.dwellingValue))} + ${EUR(res.annexValue)}`]].map(([l, v]) => `<span>${esc(l)}</span><b>${esc(v)}</b>`).join('')}</div>`);
  }
  // The parameters that count most, for the line of their closed part.
  function paramLine() {
    const x = state.settings;
    return [String(t('est')[x.estimator] || t('est').weighted).replace(/\s*[(（].*$/, ''), `${t('negotiation')} ${fmtIn(x.negotiationDefault)}`, `${t('rounding')} ${EUR(x.rounding)}`].join(' · ');
  }

  function qualityCard() {
    const rv = Review.run(state, res);
    const cls = { ok: 'ok', info: 'info', warn: 'warn', error: 'err' };
    const order = ['error', 'warn', 'info'];
    const issues = rv.checks.filter((c) => c.level !== 'ok').sort((a, b) => order.indexOf(a.level) - order.indexOf(b.level));
    const oks = rv.checks.filter((c) => c.level === 'ok');
    const L = L3;
    const row = (c) => `<li class="q-${cls[c.level]}"><span class="q-dot"></span><div><b>${esc(I18N.soft(L(c.title)))}</b><span class="q-area">${esc(t('areas')[c.area])} · ${esc(t('levels')[c.level])}</span>${L(c.detail) ? `<p>${esc(whole(I18N.soft(L(c.detail))))}</p>` : ''}</div>${c.level !== 'ok' && c.fix ? btn('goto-tab', esc(t('goFix')), { key: c.fix.tab }) : '<span></span>'}</li>`;
    return `<section class="card quality" id="quality"><h3>${esc(t('qualityT'))}<span class="grow"></span>${window.ValestaAI ? btn('ai-review', `<span class="ai-spark">✦</span> ${esc(t('aiReview'))}`) : ''}</h3>
      <div class="q-top"><div class="q-ring g-${rv.grade}" style="--p:${rv.score}"><b>${rv.score}</b><span>${rv.grade}</span></div>
      <div class="q-counts">${['error', 'warn', 'info', 'ok'].map((l) => `<span class="q-${cls[l]}"><i></i>${rv.counts[l]} ${esc(t('levels')[l])}</span>`).join('')}</div></div>
      ${issues.length ? `<ul class="q-list">${issues.map(row).join('')}</ul>` : ''}
      <details class="q-ok"${foldAttr('q-ok')}><summary>${esc(t('showOk')(oks.length))}</summary><ul class="q-list">${oks.map(row).join('')}</ul></details></section>`;
  }
  function robustnessCard() {
    const key = JSON.stringify([state.subject, state.comparables, state.settings, state.factors, state.meta.valuationDate]);
    if (robCache.key !== key) robCache = { key, value: res.total ? MCA.robustness(Object.assign({}, state, { photos: [] }), { n: 600 }) : null };
    const rob = robCache.value;
    if (!rob || !rob.mc || !rob.loo.length) return card(t('robT'), `<p class="hint" style="margin:0">${esc(t('robNone'))}</p>`);
    const mc = rob.mc;
    const half = res.total ? (mc.p90 - mc.p10) / 2 / res.total : 0;
    const level = rob.looMaxAbs <= 0.03 && half <= 0.05 ? 'robust' : rob.looMaxAbs <= 0.06 && half <= 0.1 ? 'moderate' : 'sensitive';
    const k = (v) => EUR(Math.round(v / 1000) * 1000);
    const pc = (v) => PC(v, 1, true);
    const label = `${t('rbT1')}: ${t('rbMid')} ${k(mc.p50)}, ${k(mc.p10)} – ${k(mc.p90)}`;
    return `<section class="card"><h3>${esc(t('robT'))}<span class="rob-badge rob-${level}">${esc(t('robLevel')[level])}</span></h3><div class="rob">
      <h4>${esc(t('rbT1'))}</h4><p class="hint">${esc(t('rbH1')(mc.n))}</p>${ValuePlot.spreadHtml(ValuePlot.spread(mc, res.total), { money: k, label, letters: LETTERS.page })}
      <dl class="figs${coded()}">${[['rbLow', k(mc.p10)], ['rbMid', k(mc.p50)], ['rbHigh', k(mc.p90)], ['robSpread', `±${PC(half, 1)}`]].map(([n, v]) => `<div class="fig"><dt>${esc(t(n))}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
      <h4>${esc(t('rbT2'))}</h4><p class="hint">${esc(t('rbH2')(N(rob.looMaxAbs * 100, 1)))}</p>${ValuePlot.withoutHtml(rob.loo, { percent: pc, name: (l) => `${l.id} · ${EUR(l.total)}` })}</div></section>`;
  }

  function tabRisultato() {
    const st = 'settings';
    const E = t('est');
    const B = t('basis');
    const w = state.settings.sourceWeights || {};
    const src = Object.keys(MCA.SOURCES);
    return `<div data-live="result">${resultLive()}</div>` +
      fold('params', t('paramsT'), paramLine(), `<div class="grid">
      ${fSel(st + '.estimator', t('estimator'), [['weighted', E.weighted], ['mean', E.mean], ['median', E.median], ['trimmed', E.trimmed]])}
      ${fSel(st + '.areaBasis', t('areaBasis'), [['built', B.built], ['builtCommon', B.builtCommon], ['useful', B.useful]])}
      ${fNum(st + '.negotiationDefault', t('negotiation'), { ph: eg('0.94') })}${fSel(st + '.rounding', t('rounding'), [100, 500, 1000, 5000, 10000, 50000, 100000].map((v) => [v, EUR(v)]), { cls: 's' })}
      ${fSel(st + '.ciLevel', t('ciLevel'), [0.8, 0.9, 0.95].map((v) => [v, PC(v)]), { cls: 's' })}${fNum(st + '.builtToUseful', t('ratio'), { ph: eg('1.18') })}
      ${fNum(st + '.annex.parking', t('parkingValue'), { money: true, unit: CURS() })}${fNum(st + '.annex.storage', t('storageValue'), { money: true, unit: CURS() })}
      ${fPct(st + '.trimPct', t('trim'))}${fPct(st + '.timeTrendAnnual', t('trend'))}${fNum(st + '.listingMarginPct', t('margin'), { unit: '%', cls: 'w' })}
      <div class="fld span-all"><span>${esc(t('options'))}</span>${fChk(st + '.timeAdjust', t('timeAdjust'))}${fChk(st + '.showListingPrice', t('showListing'))}${fChk(st + '.marketConfirmed', t('marketConfirm'))}</div>
      ${fLText(st + '.negotiationReason', t('negReason'), { area: true, rows: 2, cls: 'span-all' })}</div>`, { live: 'params' }) +
      fold('source-weights', t('weightsT'), src.map((k) => `${L3(MCA.SOURCES[k])} ${fmtIn(w[k])}`).join(' · '), `<div class="grid">${src.map((k, i) => fNum(`${st}.sourceWeights.${k}`, L3(MCA.SOURCES[k]), i === src.length - 1 && src.length % 2 ? { cls: 'w' } : {})).join('')}</div>`) +
      methodPanel() + sourcesPanel();
  }
  // How each number of the result is computed (src/js/method.js), with the section of the methodology.
  function methodPanel() {
    const MX = t('mx');
    const items = Method.explain(state.settings || {}).map((x) => `<li><span>${esc(MX[x.id])}</span><code class="mx-f">${esc(x.formula)}</code>` +
      `<span class="sub">${esc(t('mxDoc'))} docs/methodology/${esc(x.doc)}</span></li>`).join('');
    return fold('mx', t('mxTitle'), t('mxSub'), `<ul class="mx-list">${items}</ul>`);
  }
  // Methodological sources of the country of the valuation (src/js/references.js), with their verification status.
  function sourcesPanel() {
    const cc = (state.meta && state.meta.country) || 'ES';
    const V = Method.sources(cc, uiLang);
    const G = t('srcGroups');
    const S = t('srcStatus');
    const short = (u) => String(u || '').replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
    const group = (title, list) => (list.length ? `<h4>${esc(title)}</h4><ul class="src-list">${list.map((r) => `<li${r.status === 'tbv' ? ' class="tbv"' : ''}><span>${esc(r.text)}</span>` +
      `<span class="sub">${esc(S[r.status] || r.status)}${r.date ? ` ${esc(r.date)}` : ''}${r.url ? ` · <a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">${esc(short(r.url))}</a>` : ''}</span></li>`).join('')}</ul>` : '');
    return fold('srcv', t('srcTitle'), t('srcSub')(Taxonomy.countryName(cc, uiLang)),
      group(G.standards, V.standards) + group(G.eu, V.eu) + group(`${G.country} — ${Taxonomy.countryName(cc, uiLang)}`, V.country) + group(G.method, V.method));
  }

  const TEXT_KEYS = ['letter', 'pros', 'cons', 'scope', 'location', 'environment', 'building', 'dwelling', 'condition', 'annexes', 'market', 'methodIntro', 'sample', 'result', 'listing', 'hypotheses', 'declaration'];
  const hasOverride = (k) => !!I18N.loc(state.texts[k], RL()).trim() && (typeof state.texts[k] !== 'object' || state.texts[k][RL()] != null || state.texts[k]._ != null);
  const textNow = (k, auto) => (hasOverride(k) ? I18N.loc(state.texts[k], RL()) : auto[k] || '');
  // A text is a title with its first words; it opens to be read and written. How to write it ("one per line") is said there.
  function tabTesti() {
    const auto = Report.autoTexts(state, res);
    return `<section class="card txts"><h3>${esc(t('textsT'))} ${langTag()}</h3><p class="hint">${esc(t('textsHint'))}</p>` +
      TEXT_KEYS.map((k) => {
        const has = hasOverride(k);
        const val = textNow(k, auto);
        const [, title, how] = /^([^(（]*)(?:[(（](.*)[)）])?\s*$/.exec(t('texts')[k]) || [null, t('texts')[k]];
        return fold(`txt-${k}`, title.trim(), val, `${how ? `<p class="hint">${esc(how[0].toUpperCase() + how.slice(1))}</p>` : ''}<textarea data-kind="textov" data-key="${k}" aria-label="${esc(t('texts')[k])}" rows="${Math.min(14, Math.max(3, String(val).split('\n').length + 2))}">${esc(val)}</textarea>
          <div class="row-actions">${window.ValestaAI ? btn('ai-text', `✦ ${esc(t('aiImprove'))}`, { key: k, cls: 'btn-ai-soft' }) : ''}${btn('txt-reset', `${ic('again')}${esc(t('reset'))}`, { key: k })}</div>`,
        { cls: 'txt-block', live: `txt-${k}`, tag: `<span class="tag${has ? '' : ' auto'}" data-live="ttag" data-key="${k}">${esc(has ? t('custom') : t('automatic'))}</span>` });
      }).join('') + '</section>';
  }

  function logoBox(key) {
    const v = state.brand[key];
    return `<div class="logo-box ${key === 'logoDark' ? 'dark' : ''}">${v ? `<img src="${esc(v)}" alt="">` : `<span>${esc(t('coverImgNone'))}</span>`}</div>
      <div class="row-actions">${btn('logo-upload', esc(t('upload')), { key })}${v ? btn('logo-remove', esc(t('remove')), { key, cls: 'btn-danger' }) : ''}</div>`;
  }
  // ---------- agency profiles (library examples + the user's own) ----------
  const isHex = (c) => /^#[0-9a-f]{6}$/i.test(String(c || ''));
  // An included example has its badge on the card: its name does not say it again.
  const allProfiles = () => Profiles.LIST.map((p) => Object.assign({}, p, { label: p.label.replace(' · example', '') })).concat(myProfiles.map((p) => Object.assign({}, p, { builtin: false })));
  const findProfile = (id) => allProfiles().find((p) => p.id === id) || null;
  function defaultProfileId() { try { return localStorage.getItem(DEFAULT_PROFILE_KEY) || Profiles.DEFAULT_ID; } catch (e) { return Profiles.DEFAULT_ID; } }
  async function loadProfiles() {
    try { myProfiles = storeOk ? await ValestaStore.profiles.list() : JSON.parse(localStorage.getItem(PROFILE_KEY) || '[]'); } catch (e) { myProfiles = []; }
    myProfiles = (Array.isArray(myProfiles) ? myProfiles : []).filter((p) => p && p.id && AppCore.isProfile(p.profile));
  }
  async function putProfile(rec) {
    rec.updated = new Date().toISOString();
    if (storeOk) await ValestaStore.profiles.put(rec);
    else { const list = myProfiles.filter((p) => p.id !== rec.id).concat([rec]); localStorage.setItem(PROFILE_KEY, JSON.stringify(list)); }
    await loadProfiles();
  }
  async function deleteProfile(id) {
    if (storeOk) await ValestaStore.profiles.del(id);
    else localStorage.setItem(PROFILE_KEY, JSON.stringify(myProfiles.filter((p) => p.id !== id)));
    await loadProfiles();
  }
  const newProfileId = () => 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  function profileCard(p) {
    const pr = p.profile || {};
    const b = pr.brand || {};
    const d = Report.designOf({ design: pr.design || {} });
    const inUse = state.brand && state.brand.profileId === p.id;
    const isDef = defaultProfileId() === p.id;
    const primary = isHex(b.primary) ? b.primary : '#0E5A4E';
    const accent = isHex(b.accent) ? b.accent : '#1A8A47';
    // As the report shows it: the neutral profile has the logo of the app (report.js logoHtml).
    const VL = window.VALESTA_LOGO;
    const mark = b.logoMode === 'custom' && AppCore.isSafeLogo(b.logoLight) ? b.logoLight : p.id === Profiles.DEFAULT_ID && VL && VL.light;
    const logo = mark ? `<img src="${esc(mark)}" alt="">`
      : `<span class="prof-word" style="font-family:${esc(Report.FONT_STACKS[d.fontHead] || '')};color:${primary}">${esc(b.name || p.label)}</span>`;
    return `<div class="prof${inUse ? ' on' : ''}"><div class="prof-logo">${logo}</div>
      <div class="prof-meta"><b>${esc(p.label || pr.name || '')}</b><span>${esc([...new Set([d.fontHead, d.fontBody])].filter(Boolean).join(' · '))}</span>
        <span class="prof-tags"><i class="sw" style="background:${primary}"></i>${accent.toLowerCase() === primary.toLowerCase() ? '' : `<i class="sw" style="background:${accent}"></i>`}${p.builtin ? `<em>${esc(t('profBuiltin'))}</em>` : `<em class="mine">${esc(t('profMine'))}</em>`}${isDef ? `<em class="def">★ ${esc(t('profDefault'))}</em>` : ''}</span></div>
      <div class="prof-actions">${inUse ? `<span class="prof-inuse">${ic('check')}${esc(t('profInUse'))}</span>` : btn('prof-use', esc(t('profUse')), { id: p.id, cls: 'btn-primary' })}<span class="grow"></span>${btn('prof-more', ic('dots'), { id: p.id, cls: 'btn-icon', title: t('profMore')(p.label) })}</div></div>`;
  }
  // The valuation takes the look of a profile, with one touch and back with one touch.
  function wear(profile, id) {
    const r = AppCore.applyProfile(state, profile);
    if (!r.ok) { toast(t('invalidProfile')); return false; }
    state = r.state;
    state.brand.profileId = id;
    renderChrome();
    changed(true);
    toast(t('toastProfile'), [[t('bUndo'), undo]]);
    return true;
  }
  // The design as the report reads it (defaults, older font names): equal looks compare equal.
  const readDesign = (d) => Report.designOf({ design: d });
  // The profile in use, above the style step: its name, whether the valuation still looks like it, how to save it.
  // Included examples do not change: their changes are saved as a new profile.
  function profileState() {
    const p = findProfile(state.brand && state.brand.profileId);
    if (!p) return { p: null, key: 'none' };
    return { p, key: AppCore.profileChanged(state, p.profile, readDesign) ? 'dirty' : p.builtin ? 'example' : 'saved' };
  }
  const profileStateText = (key) => ({ saved: '✓ ' + t('pbSaved'), dirty: '● ' + t('pbDirty'), example: t('pbExample') }[key] || '');
  function profileBar() {
    const { p, key } = profileState();
    const own = !!p && !p.builtin;
    const main = key === 'dirty' ? (own ? 'prof-save' : 'prof-new') : '';
    return `<section class="card prof-bar" data-live="prof-bar" data-state="${key}" aria-label="${esc(t('pbInUse'))}">
      <div class="pb-main"><span class="pb-k">${esc(t('pbInUse'))}</span><b class="pb-name">${esc(p ? p.label : t('pbNone'))}</b>
        <span class="pb-state" data-live="prof-state" role="status">${esc(profileStateText(key))}</span></div>
      <div class="row-actions pb-actions">${own ? btn('prof-save', esc(t('pbSave')), { cls: main === 'prof-save' ? 'btn-primary' : '' }) : ''}${btn('prof-new', esc(t('pbSaveNew')), { cls: main === 'prof-new' ? 'btn-primary' : '' })}${own ? btn('prof-rename', esc(t('profRename')), { id: p.id }) : ''}</div>
      ${styleSec === 'profile' ? `<p class="hint pb-hint">${esc(t('pbHint'))}</p>` : ''}</section>`;
  }
  // After a change of a field (no new render): the state of the bar and its main button follow.
  function syncProfileBar() {
    const bar = $('[data-live="prof-bar"]');
    if (!bar) return;
    const { p, key } = profileState();
    if (bar.dataset.state === key) return;
    bar.dataset.state = key;
    const st = bar.querySelector('[data-live="prof-state"]');
    if (st) st.textContent = profileStateText(key);
    const main = key === 'dirty' ? (p && !p.builtin ? 'prof-save' : 'prof-new') : '';
    bar.querySelectorAll('.pb-actions .btn').forEach((b) => b.classList.toggle('btn-primary', b.dataset.action === main));
  }
  // A proposed name that no profile has yet.
  const freeLabel = (name) => (allProfiles().some((p) => p.label === name) ? t('profCopyName')(name) : name);
  const refocus = (sel) => { const el = $('#tab-body ' + sel); if (el) el.focus(); };
  // A name asked in the app's own window (the desktop app has no window.prompt). Enter or "Save" give the name, trimmed
  // and at most 80 characters; Escape, ✕, "Cancel" or a click outside give null.
  let nameWait = null;
  function askName(title, value) {
    if (nameWait) { const w = nameWait; nameWait = null; w(null); }
    const dlg = $('#dlg');
    dlg.classList.add('dlg-small');
    dlg.setAttribute('aria-labelledby', 'dlg-title');
    dlg.innerHTML = `<form class="name-form" method="dialog" data-name-form>
      <div class="dlg-head"><h2 id="dlg-title">${esc(title)}</h2><button type="button" class="btn btn-icon" data-action="dlg-close" aria-label="${esc(t('bClose'))}">✕</button></div>
      <div class="dlg-body"><label class="fld"><span>${esc(t('profNamePrompt'))}</span><input type="text" id="dlg-name" maxlength="80" autocomplete="off" required value="${esc(value || '')}"></label></div>
      <div class="dlg-foot"><span class="grow"></span><button type="button" class="btn" data-action="dlg-close">${esc(t('cancel'))}</button><button type="submit" class="btn btn-primary">${esc(t('bSave'))}</button></div></form>`;
    if (!dlg.open) { if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', ''); }
    const input = $('#dlg-name');
    input.focus();
    input.select();
    return new Promise((resolve) => { nameWait = resolve; });
  }
  // A question: resolves to the value of the chosen answer, or to null when the window is closed. answers: [value, text, main: true or a class].
  function askChoice(title, text, answers) {
    if (nameWait) { const w = nameWait; nameWait = null; w(null); }
    const dlg = $('#dlg');
    dlg.classList.add('dlg-small');
    dlg.setAttribute('aria-labelledby', 'dlg-title');
    dlg.innerHTML = `<div class="dlg-head"><h2 id="dlg-title">${esc(title)}</h2><button type="button" class="btn btn-icon" data-action="dlg-close" aria-label="${esc(t('bClose'))}">✕</button></div>
      <div class="dlg-body"><p class="dlg-text">${esc(text)}</p></div><div class="dlg-foot"><span class="grow"></span>${answers.map(([v, label, main]) => `<button type="button" class="btn${main ? ` btn-${main === true ? 'primary' : main}` : ''}" data-action="dlg-pick" data-v="${esc(v)}"${main ? ' autofocus' : ''}>${esc(label)}</button>`).join('')}</div>`;
    if (!dlg.open) { if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', ''); }
    return new Promise((resolve) => { nameWait = resolve; });
  }
  function nameSubmit(e) {
    if (!e.target.matches('[data-name-form]')) return;
    e.preventDefault();
    const input = $('#dlg-name');
    const v = input.value.trim().slice(0, 80);
    if (!v) { input.focus(); return; }
    const w = nameWait;
    nameWait = null;
    closeDialog();
    if (w) w(v);
  }
  function nameClosed() {
    if ($('#dlg').open) return; // the news of a window that another question has already taken
    $('#dlg').classList.remove('dlg-small');
    if (nameWait) { const w = nameWait; nameWait = null; w(null); }
  }

  // ---------- design tab ----------
  const FONT_LIST = [['Cormorant Garamond'], ['Literata'], ['Georgia', true], ['Inter'], ['Open Sans'], ['Montserrat'], ['Helvetica', true]];
  const SEC_TREE = [['summary'], ['toc'], ['letter'], ['scope'], ['location'], ['description', ['surfaces']], ['market'], ['method', ['methodDetail']], ['sample', ['cards']],
    ['homog', ['homogChart']], ['result', ['sensitivity', 'uncertainty']], ['photos'], ['hypotheses', ['sources']], ['certification', ['glossary']]];
  const CS_ANCHORS = ['start', 'scope', 'location', 'description', 'market', 'method', 'sample', 'homog', 'result', 'photos', 'hypotheses', 'certification', 'end'];
  // ---------- style step: six sections ----------
  // Profile · Report model · Brand · Cover · Type and spacing · Pages, as tabs (arrow keys, Home and End move between
  // them). The open section is kept on this device; the preview shows the page that the section changes.
  const STYLE_SECS = ['profile', 'model', 'brand', 'cover', 'type', 'pages'];
  const STYLE_SEC_KEY = 'valesta-style-section';
  let styleSec = (() => { try { const v = localStorage.getItem(STYLE_SEC_KEY); return STYLE_SECS.includes(v) ? v : 'profile'; } catch (e) { return 'profile'; } })();
  const STYLE_PAGES = { profile: ['cover'], model: ['toc', 'summary', 'letter'], brand: ['cover'], cover: ['cover'], type: ['letter', 'summary', 'scope'], pages: ['location', 'description', 'scope'] };
  // The report page for the open section: the cover, or the first page that has one of the sections of the list.
  function stylePage() {
    for (const s of STYLE_PAGES[styleSec] || ['cover']) {
      const el = s === 'cover' ? $('#report .page--cover') : $(`#report .page[data-sections~="${s}"]`);
      if (el) return el;
    }
    return $('#report .page--cover');
  }
  function styleStep() {
    const tabs = STYLE_SECS.map((k) => `<button type="button" role="tab" class="st-tab" id="st-tab-${k}" aria-controls="st-panel" aria-selected="${k === styleSec}" tabindex="${k === styleSec ? 0 : -1}" data-action="st-sec" data-key="${k}">${esc(t('stSecs')[k])}</button>`).join('');
    const body = { profile: profileLibrary, model: modelCard, brand: brandCards, cover: coverDesigner, type: typeCards, pages: pagesCards }[styleSec]();
    return `${profileBar()}<div class="st-tabs" role="tablist" aria-label="${esc(Workflow.stepLabel('style', uiLang))}">${tabs}</div>
      <div class="st-panel" id="st-panel" role="tabpanel" aria-labelledby="st-tab-${styleSec}"><p class="st-lead">${esc(t('stSecsLead')[styleSec])}</p>${body}</div>`;
  }
  function setStyleSec(k, focus) {
    if (!STYLE_SECS.includes(k)) return;
    styleSec = k;
    try { localStorage.setItem(STYLE_SEC_KEY, k); } catch (e) { /* this visit only */ }
    renderTab();
    if (focus) { const el = $('#st-tab-' + k); if (el) el.focus({ preventScroll: true }); }
    syncPreview();
  }
  function onStyleTabsKey(e) {
    const tab = e.target.closest && e.target.closest('.st-tabs [role="tab"]');
    if (!tab) return;
    const i = STYLE_SECS.indexOf(tab.dataset.key);
    const n = STYLE_SECS.length;
    const to = { ArrowRight: (i + 1) % n, ArrowLeft: (i + n - 1) % n, Home: 0, End: n - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    setStyleSec(STYLE_SECS[to], true);
  }
  // A row of choices (buttons with aria-pressed), its label and a sentence that says what it does. "bare": the group
  // title above already names the choice, so the label is for screen readers only.
  function segField(label, action, key, cur, opts, hint, bare) {
    const id = 'sg-' + key.replace(/[^a-z0-9]/gi, '-');
    const b = opts.map(([v, l]) => {
      const on = String(cur) === String(v);
      return `<button type="button" class="seg-btn${on ? ' on' : ''}" data-action="${action}" data-key="${key}" data-val="${esc(v)}" aria-pressed="${on}">${esc(l)}</button>`;
    }).join('');
    const head = bare ? '' : `<span class="seg-l" id="${id}">${esc(label)}</span>`;
    return `<div class="seg-field">${head}<div class="seg-row" role="group" ${bare ? `aria-label="${esc(label)}"` : `aria-labelledby="${id}"`}>${b}</div>${hint ? `<p class="hint">${esc(hint)}</p>` : ''}</div>`;
  }
  // A slider and its value, which follows the slider while it moves (onField).
  const fmtOut = (v, fmt) => (fmt === 'mm' ? `${N(v)} mm` : fmt === 'scale' ? PC(v) : fmt === 'pct' ? PC(v / 100) : fmt === 'deg' ? `${Math.round(v)}°` : N(v));
  function rangeField(id, path, label, [min, max, step], value, fmt, hint) {
    return `<div class="fld range-fld"><label for="${id}">${esc(label)}</label><div class="range-row"><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" data-bind="${path}" data-kind="num" data-fmt="${fmt}" value="${esc(value)}"><output for="${id}">${esc(fmtOut(value, fmt))}</output></div>${hint ? `<p class="hint">${esc(hint)}</p>` : ''}</div>`;
  }

  // ---------- profile, report model, brand ----------
  function profileLibrary() {
    return card(t('profLibT'), `<p class="hint">${esc(t('profLibHint'))}</p><div class="prof-grid">${allProfiles().map(profileCard).join('')}</div>
      <div class="row-actions">${btn('prof-new', esc(t('profNew')))}${btn('profile-import', esc(t('profileImport')))}</div>
      <p class="hint">${esc(t('profTrademark'))}</p>`);
  }
  // Report models: each option says what it does; the pressed one has a border, a tint and a check.
  function modelCard() {
    const preset = Report.designOf(state).preset;
    const presets = Object.keys(Report.PRESETS).map((k) => `<button type="button" class="preset-opt${preset === k ? ' on' : ''}" data-action="design-preset" data-key="${k}" aria-pressed="${preset === k}">${preset === k ? `<span class="po-check" aria-hidden="true">${ic('check')}</span>` : ''}<b>${esc(t('dPresets')[k])}</b><small>${esc(t('dPresetsDesc')[k])}</small></button>`).join('');
    return card(t('dPresetT'), `<div class="preset-grid" role="group" aria-label="${esc(t('dPresetT'))}">${presets}</div><p class="hint">${esc(t('dPresetHint'))}</p>
      <div class="row-actions">${btn('goto-step', `${esc(t('modelGo'))}${ic('chev')}`, { key: 'content' })}</div>`);
  }
  function brandCards() {
    const b = 'brand';
    const o = 'meta.office';
    const mode = state.brand.logoMode === 'custom' ? 'custom' : 'text';
    return card(t('brandT'), `<div class="grid">
      ${fText(b + '.name', t('brandName'))}${fSel(b + '.logoMode', t('logoMode'), [['text', t('logoText')], ['custom', t('logoCustom')]])}</div>
      ${mode === 'custom' ? `<div class="grid mt"><div class="fld"><span>${esc(t('logoLight'))}</span>${logoBox('logoLight')}</div><div class="fld"><span>${esc(t('logoDark'))}</span>${logoBox('logoDark')}</div></div><p class="hint" style="margin-top:8px">${esc(t('logoHint'))}</p>` : ''}
      <div class="grid mt">${fColor(b + '.primary', t('primary'))}${fColor(b + '.accent', t('accent'))}</div>
      ${fLText(b + '.tagline', t('tagline'), { area: true, rows: 2, cls: 'mt' })}
      <div class="row-actions">${fChk(b + '.showBand', t('showBand'))}<span class="grow"></span>${btn('brand-reset', esc(t('resetBrand')))}</div>`, t('colors')) +
      card(t('officeT'), `<div class="grid">
      ${fText(o + '.name', t('officeName'))}${fText(o + '.company', t('company'))}${fText(o + '.address', t('officeAddress'), { cls: 'span-all' })}
      ${fText(o + '.phone', t('phone'), { type: 'tel' })}${fText(o + '.email', t('email'), { type: 'email' })}${fText(o + '.web', t('web'), { type: 'url' })}${fText(o + '.license', t('license'))}</div>`, t('officeNote'));
  }

  // ---------- cover designer: starting points and layers ----------
  // The layers of Report.coverModel: background, shade, motif, logo and texts. A cover of 1.0.0 is shown as layers and
  // nothing is written until the user changes something; the first change writes every layer, so the other layers keep
  // their look. Colours are a brand token (they follow the brand colours) or a fixed colour.
  const CV_STARTS = {
    map: { bg: { type: 'map' }, shade: { color: 'brandDeep', opacity: 100, mode: 'frame' }, motif: { type: 'none' } },
    photo: { bg: { type: 'photo' }, shade: { color: 'brandDeep', opacity: 100, mode: 'frame' }, motif: { type: 'none' } },
    pattern: { bg: { type: 'gradient', shape: 'linear', c1: 'brandDeep', c2: 'brand', angle: 155 }, shade: { color: 'brandDeep', opacity: 0, mode: 'frame' }, motif: { type: 'lines' } },
    minimal: { bg: { type: 'solid', c1: 'white' }, shade: { color: 'brandDeep', opacity: 0, mode: 'frame' }, motif: { type: 'band' } },
  };
  const CV_TOKENS = ['brandDeep', 'brand', 'accent', 'white', 'ink'];
  const CV_NUM = ['size', 'opacity', 'angle'];
  const IMAGE_BG = ['map', 'photo'];
  function ensureLayers() {
    const d = state.design = state.design || {};
    const L = Report.coverModel(d);
    if (!L.legacy) return;
    const c = Object.assign({}, d.cover || {});
    ['bg', 'shade', 'motif', 'logo', 'text'].forEach((k) => { c[k] = Object.assign({}, L[k]); });
    d.cover = c;
  }
  // The closest 1.0.0 cover, for Valesta 1.0.0 when it opens this valuation or profile (it does not read the layers).
  function legacyCover() {
    const d = state.design;
    const c = d.cover;
    const L = Report.coverModel(d);
    delete c.pattern; delete c.fill; delete c.veil;
    if (L.bg.type === 'map' || L.bg.type === 'photo') { d.coverStyle = L.bg.type; c.veil = L.shade.opacity / 100; }
    else if (L.motif.type === 'band') d.coverStyle = 'minimal';
    else { d.coverStyle = 'pattern'; c.pattern = L.motif.type === 'grid' ? 'grid' : 'lines'; c.fill = L.bg.type === 'solid' ? 'solid' : 'gradient'; }
  }
  function setLayer(key, v) {
    ensureLayers();
    const [g, k] = key.split('.');
    const c = state.design.cover;
    // A background of the other kind (image or colour) starts with its own shade: full over a map or a photo, none over
    // a colour, so that a white background stays white.
    if (key === 'bg.type' && IMAGE_BG.includes(v) !== IMAGE_BG.includes(c.bg.type)) c.shade = Object.assign({}, c.shade, { opacity: IMAGE_BG.includes(v) ? 100 : 0 });
    c[g] = Object.assign({}, c[g], { [k]: CV_NUM.includes(k) ? Number(v) : v });
    legacyCover();
  }
  function startCover(k) {
    const s = CV_STARTS[k];
    if (!s) return;
    ensureLayers();
    const c = state.design.cover;
    c.bg = Object.assign({}, c.bg, s.bg);
    c.shade = Object.assign({}, s.shade);
    c.motif = Object.assign({}, s.motif);
    c.text = Object.assign({}, c.text, { color: 'auto' });
    legacyCover();
  }
  // Contrast of the cover texts on their background (WCAG 2.x): a note under the text colour, live while the user moves
  // a slider or picks a colour.
  function coverContrast() {
    const r = Report.coverInk(Report.coverModel(state.design || {}), Report.palette(state.brand || {}), Report.designOf(state));
    const low = r.ratio < 4.5;
    return { low, text: (low ? t('cvContrastLow') : t('cvContrastOk'))(N(r.ratio, 1)) };
  }
  function syncCoverLive() {
    const note = $('[data-live="cv-contrast"]');
    if (!note) return;
    const ink = coverContrast();
    if (note.textContent !== ink.text) note.textContent = ink.text;
    note.classList.toggle('low', ink.low);
    const L = Report.coverModel(state.design || {});
    $$('[data-live="cv-sw"]').forEach((g) => {
      const [k, f] = g.dataset.key.split('.');
      g.querySelectorAll('.cv-sw').forEach((b) => { const on = b.dataset.val === (L[k] || {})[f]; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    });
  }
  // A colour: the brand tokens as swatches, or any colour (picker and hex field).
  function cvColor(key, cur, label) {
    const P = Report.palette(state.brand || {});
    const D = Report.designOf(state);
    const id = 'cvc-' + key.replace('.', '-');
    const sw = CV_TOKENS.map((k) => {
      const on = cur === k;
      return `<button type="button" class="cv-sw${on ? ' on' : ''}" data-action="cv-set" data-key="${key}" data-val="${k}" aria-pressed="${on}" title="${esc(t('cvTokens')[k])}" aria-label="${esc(t('cvTokens')[k])}" style="--sw:${esc(Report.colorOf(k, P, D))}"></button>`;
    }).join('');
    const hex = Report.colorOf(cur, P, D);
    return `<div class="fld cv-color"><span id="${id}">${esc(label)}</span><div class="cv-sws" role="group" aria-labelledby="${id}" data-live="cv-sw" data-key="${key}">${sw}
      <span class="color"><input type="color" data-bind="design.cover.${key}" data-kind="color" value="${esc(hex)}" aria-label="${esc(t('cvColorPick'))}"><input type="text" data-bind="design.cover.${key}" data-kind="hex" value="${esc(hex)}" maxlength="7" aria-label="${esc(t('cvColorPick'))}"></span></div></div>`;
  }
  function coverDesigner() {
    const D = state.design || {};
    const L = Report.coverModel(D);
    const P = Report.palette(state.brand || {});
    const O = Report.COVER_OPTIONS;
    const img = D.coverImage;
    const auto = Report.coverTexts(state);
    const opts = (list, names) => list.map((v) => [v, names[v]]);
    const starts = Object.keys(CV_STARTS).map((k) => `<button type="button" class="cv-opt" data-action="cv-start" data-key="${k}"><span class="cv cv--${k}" aria-hidden="true"><i class="v"></i><i class="t1"></i><i class="t2"></i><i class="p"></i></span><b>${esc(t('covers')[k])}</b><small>${esc(t('coversHint')[k])}</small></button>`).join('');
    const bg = L.bg;
    const bgMore = bg.type === 'solid' ? cvColor('bg.c1', bg.c1, t('cvColor'))
      : bg.type === 'gradient' ? cvColor('bg.c1', bg.c1, t('cvFrom')) + cvColor('bg.c2', bg.c2, t('cvTo')) +
        segField(t('cvShapeT'), 'cv-set', 'bg.shape', bg.shape, opts(O.shapes, t('cvShapes'))) +
        (bg.shape === 'linear' ? rangeField('cv-angle', 'design.cover.bg.angle', t('cvAngle'), [0, 360, 5], bg.angle, 'deg') : '')
        : `<p class="hint">${esc(bg.type === 'photo' ? t('cvPhotoHint') : hasPos(state.subject) ? t('coversHint').map : t('cvMapNoPos'))}</p>`;
    const brandGo = bg.type === 'solid' || bg.type === 'gradient' ? `<div class="brand-go">${btn('goto-brand', `${esc(t('brandGo'))}${ic('chev')}`)}<span class="hint">${esc(t('cvTokensHint'))}</span></div>` : '';
    const group = (k, title, hint, body) => `<section class="cv-group" data-cv-group="${k}"><h4>${esc(title)}</h4>${hint ? `<p class="hint">${esc(hint)}</p>` : ''}${body}</section>`;
    const ink = coverContrast();
    return card(t('cvStartT'), `<p class="hint">${esc(t('cvStartHint'))}</p><div class="cv-grid" style="--cvb:${esc(P.brand)};--cvd:${esc(P.deep)};--cva:${esc(P.accent)}">${starts}</div>`) +
      card(t('dCoverT'), [
        group('bg', t('cvBgT'), t('cvBgHint'), segField(t('cvBgT'), 'cv-set', 'bg.type', bg.type, opts(O.bg, t('cvBgTypes')), '', true) + bgMore + brandGo),
        group('shade', t('cvShadeT'), t('cvShadeHint'), cvColor('shade.color', L.shade.color, t('cvColor')) +
          rangeField('cv-shade', 'design.cover.shade.opacity', t('cvOpacity'), [0, 100, 5], L.shade.opacity, 'pct') +
          segField(t('cvShadeModeT'), 'cv-set', 'shade.mode', L.shade.mode, opts(O.shades, t('cvShadeModes')))),
        group('motif', t('cvMotifT'), t('cvMotifHint'), segField(t('cvMotifT'), 'cv-set', 'motif.type', L.motif.type, opts(O.motifs, t('cvMotifs')), '', true)),
        group('logo', t('cvLogoT'), t('cvLogoHint'), rangeField('cv-logo-size', 'design.cover.logo.size', t('cvLogoSize'), [6, 30, 1], L.logo.size, 'mm') +
          segField(t('cvLogoPosT'), 'cv-set', 'logo.pos', L.logo.pos, opts(O.logoPos, t('cvLogoPos'))) +
          segField(t('cvPlateT'), 'cv-set', 'logo.plate', L.logo.plate, opts(O.plates, t('cvPlates')), t('cvPlateHint'))),
        group('text', t('cvTextT'), '', segField(t('cvTextColorT'), 'cv-set', 'text.color', L.text.color, opts(O.textColors, t('cvTextColors'))) +
          segField(t('cvAlignT'), 'cv-set', 'text.align', L.text.align, opts(['left', 'center'], t('cvAligns'))) +
          `<p class="cv-contrast${ink.low ? ' low' : ''}" data-live="cv-contrast" role="status">${esc(ink.text)}</p>`),
      ].join('')) +
      card(t('cvTextsT'), `<p class="hint">${esc(t('cvAutoHint'))}</p><div class="grid">
      ${fLText('design.cover.kicker', t('cvKicker'), { ph: auto.kicker, exact: true })}${fLText('design.cover.title', t('cvTitle'), { ph: auto.title, exact: true })}
      ${fLText('design.cover.titleEm', t('cvTitleEm'), { ph: auto.titleEm, cls: 'span-all', exact: true })}
      ${fLText('design.cover.standards', t('cvStd'), { ph: auto.standards, cls: 'span-all', exact: true })}
      ${fLText('design.cover.foot', t('cvFoot'), { ph: auto.foot, cls: 'span-all', exact: true })}</div>
      <div class="cv-flags">${fChk('design.cover.showRef', t('cvShowRef'), true)}${fChk('design.cover.showStandards', t('cvShowStd'), true)}${fChk('design.cover.showPanel', t('cvShowPanel'), true)}</div>
      <div class="row-actions">${btn('cover-reset', esc(t('cvReset')))}</div>`) +
      card(t('coverImgT'), `<div class="cv-custom"><div class="logo-box cv-img">${img ? `<img src="${esc(img)}" alt="">` : `<span>${esc(t('coverImgNone'))}</span>`}</div>
      <div><p class="hint">${esc(t('coverImgHint'))}</p><div class="row-actions">${btn('logo-upload', esc(t('upload')), { key: 'coverImage', cls: 'btn-primary' })}${img ? btn('cover-img-del', esc(t('remove')), { cls: 'btn-danger' }) : ''}</div></div></div>`);
  }

  // ---------- type and spacing ----------
  const TYPE_PAIRS = { classic: ['Cormorant Garamond', 'Inter'], modern: ['Montserrat', 'Inter'], editorial: ['Literata', 'Open Sans'], plain: ['Inter', 'Inter'] };
  // Sample of the report type on paper (white in both themes, as printed): title font, a paragraph, a figure, a small
  // table and a note, in the ink, size and spacing chosen. The figures are those of the valuation.
  function fontSample() {
    const DD = Report.designOf(state);
    const ink = isHex(DD.ink) ? `;--fi:${DD.ink}` : '';
    const lh = { compact: 1.42, normal: 1.5, airy: 1.6 }[DD.density] || 1.5;
    return `<div class="font-preview" style="--fh:${esc(Report.FONT_STACKS[DD.fontHead] || '')};--fb:${esc(Report.FONT_STACKS[DD.fontBody] || '')}${ink};--fs:${Number(DD.textScale) || 1};--flh:${lh}">
      <b>${esc(state.subject.address || 'Valesta')}</b>
      <p>${esc(t('tySampleText'))}</p>
      <p>${esc(t('kValue'))}: <strong>${esc(EUR(res.total))}</strong></p>
      <table><tbody><tr><td>${esc(t('resUnit'))}</td><td>${res.unitValue != null ? esc(PM2(res.unitValue)) : '—'}</td></tr>
      <tr><td>${esc(t('ctArea'))}</td><td>${res.refArea != null ? esc(`${N(res.refArea, res.refArea % 1 ? 2 : 0)} m²`) : '—'}</td></tr></tbody></table>
      <small>${esc(t('fsNote'))}</small></div>`;
  }
  function typeCards() {
    const DD = Report.designOf(state);
    const fontOpts = FONT_LIST.map((f) => [f[0], `${f[0]}${f[1] ? ' · ' + t('fontSystem') : ''}`]);
    const pairs = Object.keys(TYPE_PAIRS).map((k) => {
      const [h, b] = TYPE_PAIRS[k];
      const on = DD.fontHead === h && DD.fontBody === b;
      return `<button type="button" class="ty-pair${on ? ' on' : ''}" data-action="type-pair" data-key="${k}" aria-pressed="${on}">${on ? `<span class="po-check" aria-hidden="true">${ic('check')}</span>` : ''}<span class="ty-aa" aria-hidden="true"><span style="font-family:${esc(Report.FONT_STACKS[h] || '')}">Aa</span><span style="font-family:${esc(Report.FONT_STACKS[b] || '')}">Aa</span></span><b>${esc(t('tyPairs')[k])}</b><small>${esc(h === b ? h : `${h} · ${b}`)}</small></button>`;
    }).join('');
    return card(t('tyPairsT'), `<p class="hint">${esc(t('tyPairsHint'))}</p><div class="ty-pairs" role="group" aria-label="${esc(t('tyPairsT'))}">${pairs}</div>
      <div class="sec-t">${esc(t('tyOwnT'))}</div><div class="grid">${fSel('design.fontHead', t('fontHead'), fontOpts)}${fSel('design.fontBody', t('fontBody'), fontOpts)}</div>`) +
      card(t('tySizeT'), rangeField('ty-scale', 'design.textScale', t('textScale'), [0.85, 1.15, 0.05], DD.textScale, 'scale', t('tyScaleHint')) +
        segField(t('density'), 'design-set', 'density', DD.density, Object.keys(t('densities')).map((k) => [k, t('densities')[k]]), t('tyDensityHint')) +
        segField(t('radius'), 'design-set', 'radius', DD.radius, Object.keys(t('radii')).map((k) => [k, t('radii')[k]]), t('tyRadiusHint')) +
        `<div class="grid mt">${fColor('design.ink', t('ink'), DD.ink)}</div><p class="hint">${esc(t('tyInkHint'))}</p>`) +
      card(t('tySampleT'), fontSample());
  }

  // ---------- pages ----------
  function pagesCards() {
    const D = state.design || {};
    const DD = Report.designOf(state);
    const sig = state.meta.advisor && state.meta.advisor.signature;
    return card(t('pgHeadT'), segField(t('pgHeadLogoT'), 'design-set', 'headerLogo', DD.headerLogo, ['S', 'M', 'L'].map((k) => [k, t('pgHeadLogos')[k]]), t('pgHeadLogoHint')) +
      `<div class="grid mt">${fLText('design.footerNote', t('footerNote'), { cls: 'span-all' })}</div>
      <div class="checks mt" style="grid-template-columns:1fr">${fChk('design.pageNumbers', t('pageNumbers'), true)}${fChk('design.autoFit', t('autoFit'), true)}</div>`) +
      card(t('pgMarkT'), `<div class="grid">${fSel('design.watermark', t('watermark'), Object.keys(t('wms')).map((k) => [k, t('wms')[k]]))}${D.watermark === 'custom' ? fLText('design.watermarkText', t('wmText')) : '<span></span>'}</div>
      <div class="fld mt"><span>${esc(t('signature'))}</span><div class="logo-box sig">${sig ? `<img src="${esc(sig)}" alt="">` : `<span>${esc(t('coverImgNone'))}</span>`}</div>
      <div class="row-actions">${btn('logo-upload', esc(t('upload')), { key: 'signature' })}${sig ? btn('sig-remove', esc(t('remove')), { cls: 'btn-danger' }) : ''}</div>
      <p class="hint">${esc(t('signatureHint'))}</p></div>`);
  }

  // ---------- contents step: chapters of the report and own chapters ----------
  function sectionsCard() {
    const D = state.design || {};
    const secRow = (k, child) => {
      const always = k === 'result';
      const note = k === 'photos' ? t('photosAuto') : always ? t('alwaysOn') : '';
      return `<label class="chk${child ? ' sub' : ''}"><input type="checkbox" data-bind="design.sections.${k}" data-kind="bool"${always || (D.sections || {})[k] !== false ? ' checked' : ''}${always ? ' disabled' : ''}><span>${esc(t('sec')[k])}${note ? ` <em>${esc(note)}</em>` : ''}</span></label>`;
    };
    const secs = SEC_TREE.map(([k, kids]) => `<div class="sec-item">${secRow(k)}${(kids || []).map((c) => secRow(c, true)).join('')}</div>`).join('');
    return card(t('dSectionsT'), `<p class="hint">${esc(t('dSectionsHint'))}</p><div class="sec-list">${secs}</div>`);
  }
  function chaptersCard() {
    const anchorOpts = CS_ANCHORS.map((a) => [a, a === 'start' ? t('csStart') : a === 'end' ? t('csEnd') : t('csAfterSec')(t('sec')[a])]);
    const cs = (state.customSections || []).map((c, i) => {
      const p = `customSections.${i}`;
      return `<div class="cs-item"><div class="row-actions cs-head"><label class="chk"><input type="checkbox" data-bind="${p}.enabled" data-kind="bool"${c.enabled !== false ? ' checked' : ''}><span>${esc(t('csEnabled'))}</span></label><span class="grow"></span>
        ${btn('cs-up', ic('up'), { i, cls: 'btn-icon', title: t('moveUp') })}${btn('cs-down', ic('down'), { i, cls: 'btn-icon', title: t('moveDown') })}${btn('cs-del', ic('trash'), { i, cls: 'btn-icon btn-del', title: t('del') })}</div>
        <div class="grid">${fLText(p + '.title', t('csTitle'))}${fLText(p + '.kicker', t('csKicker'))}${fSel(p + '.after', t('csAfter'), anchorOpts, { cls: 'span-all' })}</div>
        ${fLText(p + '.body', t('csBody'), { area: true, rows: 7, cls: 'mt' })}</div>`;
    }).join('');
    const tpls = Object.keys(t('csTpl')).map((k) => btn('cs-tpl', esc(t('csTpl')[k]), { key: k })).join('');
    return card(t('dCustomT'), `<p class="hint">${esc(t('dCustomHint'))}</p>${cs}<div class="row-actions">${btn('cs-add', esc(t('csAdd')), { cls: 'btn-primary' })}<span class="hint" style="margin:0">${esc(t('csTemplates'))}</span>${tpls}</div>`);
  }

  // ---------- live refresh (no input re-render) ----------
  // A live part is written again only when it says something else; the focus stays in it.
  const inPlace = new WeakMap();
  function putIn(el, html) {
    if (!el || inPlace.get(el) === html) return;
    inPlace.set(el, html);
    const key = focusKey(el);
    el.innerHTML = html;
    restoreFocus(key, el);
  }
  function drawResult() {
    $$('[data-live="result"]').forEach((el) => putIn(el, resultLive()));
    $$('[data-live="params"]').forEach((el) => { el.textContent = paramLine(); });
  }
  function refreshLive() {
    syncMap();
    syncProfileBar();
    syncCoverLive();
    $$('[data-live="rooms-total"]').forEach((el) => { el.textContent = res.usefulArea != null ? N(res.usefulArea, 2) + ' m²' : '—'; });
    if ($('.rm-tot')) roomsLive();
    $$('[data-live="ref-area"]').forEach((el) => { el.textContent = res.refArea != null ? N(res.refArea, res.refArea % 1 ? 2 : 0) + ' m²' : '—'; });
    $$('[data-live="poi-d"]').forEach((el) => {
      const p = (state.subject.pois || [])[+el.dataset.i];
      const d = p ? MCA.util.distanceKm(state.subject.lat, state.subject.lon, p.lat, p.lon) : null;
      el.textContent = d == null ? '—' : d < 1 ? N(Math.round(d * 100) * 10) + ' m' : N(d, 2) + ' km';
    });
    $$('[data-live="comp-sum"]').forEach((el) => {
      const i = +el.dataset.i;
      el.innerHTML = compSummary(state.comparables[i] || {}, res.comps[i]);
      const d = el.closest('.comp');
      if (d) d.classList.toggle('excluded', !(res.comps[i] && res.comps[i].include));
    });
    if (screen === 'visit') VISIT.live();
    if (step === 'adjust' && $('#mx-wrap')) {
      putIn($('#mx-wrap'), matrixHtml());
      const r = res.comps[state.comparables.findIndex((c) => c.id === selComp)];
      $$('[data-live="k"]').forEach((el) => { const fr = r && r.factors.find((y) => y.id === el.dataset.f); el.textContent = fr ? N(fr.k, 3) : ''; });
      levelsLive();
      weightLive();
      $$('[data-live="omog-res"]').forEach((el) => { el.textContent = r && r.valid ? `K ${N(r.kTotal, 3)} · ${PM2(r.unitHomog)} · ${PC(r.grossAdj)}` : ''; });
    }
    drawResult();
    $$('[data-live="ap"]').forEach((el) => { el.innerHTML = apValueHtml(el.dataset.k); });
    ['energy', 'seismic', 'installations'].forEach((k) => $$(`[data-live="tech-${k}"]`).forEach((el) => { el.textContent = techLine(k); }));
    $$('[data-live="ap-recon"]').forEach((el) => { el.innerHTML = apReconHtml(); });
    if (step === 'content') {
      const auto = Report.autoTexts(state, res);
      $$('textarea[data-kind="textov"]').forEach((ta) => { if (!hasOverride(ta.dataset.key) && document.activeElement !== ta) ta.value = auto[ta.dataset.key] || ''; });
      TEXT_KEYS.forEach((k) => $$(`[data-live="txt-${k}"]`).forEach((el) => { el.textContent = firstWords(textNow(k, auto), 140); }));
    }
    refreshTop();
    if (screen === 'quick') QUICK.live(); // after the checks, which it shows
  }

  // The category of the property (taxonomy.js): homes until the type is known.
  const category = () => (Taxonomy.categoryOf((state.subject.propertyType || {}).code) || { id: 'residential' }).id;
  function docTitle() { const x = state.subject; return [x.address, x.floorDoor, x.municipality].filter(Boolean).join(' · ') || t('newDoc'); }
  function refreshTop() {
    rv = Review.run(state, res);
    flow = Workflow.stepStatus(state, res, rv);
    const onStep = screen === 'step';
    $('#crumbs').innerHTML = `<a href="#" data-action="go-home">${esc(t('crumbHome'))}</a>${screen !== 'home' ? `<span aria-hidden="true">/</span><b>${esc(docTitle())}</b>` : ''}`;
    const code = (state.subject.propertyType || {}).code;
    const cat = Taxonomy.categoryOf(code);
    const c = state.meta.country || 'ES';
    // Summary of the valuation under its title: country, language and type, each one opens its own choice. The first ones that have room are shown.
    $('#chips').innerHTML = onStep ? `<button type="button" class="tchip" data-action="pop-country" title="${esc(t('tCountry'))}" aria-haspopup="listbox"><span class="cc">${esc(c)}</span><span class="lbl">${esc(Taxonomy.countryName(c, uiLang))}</span></button><button type="button" class="tchip" data-action="pop-lang" data-key="both" title="${esc(t('langBoth'))}" aria-haspopup="listbox" aria-label="${esc(t('chipLang')(langName(uiLang)))}${RL() !== uiLang ? ` · ${esc(RL().toUpperCase())}` : ''}">${ic('globe')}<span class="lbl">${esc(langName(uiLang).replace(/ \(.*/, ''))}${RL() !== uiLang ? ` · ${esc(RL().toUpperCase())}` : ''}</span></button><button type="button" class="tchip" data-action="pop-type" title="${esc(t('tType'))}" aria-haspopup="listbox">${ic((cat || Taxonomy.CATEGORIES[0]).icon)}<span class="lbl">${esc(Taxonomy.typeLabel(code, uiLang) || '—')}</span></button>` : '';
    // State of the value, from the existing checks: open checks first (errors in red), then missing essentials.
    const nIss = flow.issues.length;
    const err = flow.issues.some((i) => i.level === 'error');
    const vs = !(res.total > 0) ? null : nIss ? [err ? 'err' : 'warn', t('vsOpen')(nIss), 'alert'] : flow.completeness < 100 ? ['part', t('vsIncomplete'), ''] : ['ok', t('vsClear'), 'check'];
    // A different value shows for a moment in the brand colour (app.css, "ui-ink"): a colour, never a count.
    const upd = onStep && lastTotal != null && res.total !== lastTotal;
    if (onStep) lastTotal = res.total;
    $('#tb-kpi').innerHTML = onStep ? `<button type="button" class="tkpi" data-action="goto-step" data-key="result"><span class="tkpi-l"><span class="tkpi-t">${esc(t('kValue'))}</span>${vs ? `<span class="vstate ${vs[0]}">${vs[2] ? ic(vs[2]) : ''}${esc(vs[1])}</span>` : ''}</span><b class="tkpi-v${upd ? ' upd' : ''}">${EUR(res.total)}</b></button>` +
      `<button type="button" class="tq tb-tip g-${rv.grade}" data-action="goto-step" data-key="checks" aria-label="${esc(t('qualityAria')(rv.score, rv.grade))}" data-tip="${esc(t('qualityT'))}"><span class="tkpi-l">${esc(t('quality'))}</span><span class="tq-v"><b>${rv.score}</b><small>/100</small><i>${rv.grade}</i></span></button>` : '';
    $('#tb-export').hidden = !onStep;
    renderSide();
    // The strip (phones, steps in a drawer) shows the states of the sidebar. An icon changes in its place: a strip that loses one is scrolled back by WebKit.
    $$('.step-strip [data-step]').forEach((b) => { const s = b.querySelector('svg.st'), x = stepState(b.dataset.step); if (s && !s.classList.contains(`st-${x}`)) { s.setAttribute('class', `st st-${x}`); s.innerHTML = ST_SVG[x] || ST_SVG.todo; } });
    renderCtxTabs();
    if (ctxTab === 'issues') renderIssues();
    renderAiQueue();
  }

  // ---------- compute & preview ----------
  // Amounts in the app follow the currency of the valuation (country pack or meta.currency).
  let late = false; // something has been typed and the numbers are not worked out yet
  function recompute() {
    late = false;
    AppCore.syncTechnical(state);
    I18N.setCurrency(Taxonomy.currencyOf(state));
    if (Charts.setCurrency) Charts.setCurrency(I18N.sym());
    res = MCA.compute(state);
  }
  // The pages of the report are the longest work of the app, above all with many photos: they are drawn when somebody can see
  // them, or when they are measured (atFullSize).
  let pvStale = true;
  const pvSeen = () => document.body.classList.contains('pv-full') || (ctxTab === 'preview' && (drawerMode() ? $('#ctx').classList.contains('open') : $('#app').dataset.layout !== 'compile'));
  function renderPreview() { pvStale = true; if (pvSeen()) freshPages(); else needsSoon(); }
  function redraw() { pvStale = true; renderTab(); }
  // What the pages need comes in all the same, a moment after a valuation is open: their letters, their photos and logos. A print from the menu of the
  // browser draws the pages that nobody has seen all at once: Safari counts the sheets, and when something arrives after that, the sheets stay white.
  let needsAt = 0;
  const picture = (src) => Object.assign(new Image(), { src });
  function needsSoon() {
    clearTimeout(needsAt);
    if (NATIVE || GUEST || !inCase()) return;
    needsAt = setTimeout(() => {
      const used = Report.usedFonts(state);
      if (document.fonts) document.fonts.forEach((f) => { if (f.status === 'unloaded' && used.includes(f.family.replace(/["']/g, ''))) f.load().catch(() => {}); });
      const here = needsSoon.pictures || new Map();
      needsSoon.pictures = new Map(Report.ownPictures(state).map((src) => [src, here.get(src) || picture(src)])); // as long as they are here, the pages find them at once
    }, 400);
  }
  // The panel with the pages has come on the screen, or its width has changed.
  function showPages() {
    if (!pvSeen()) return;
    freshPages();
    requestAnimationFrame(() => { applyZoom(true); if (pvStep !== step) syncPreview(); });
  }
  // A page of the report at the top of the panel; or a title of it, when its chapter begins further down than the panel shows.
  function showPage(page, title) {
    if (!page) return;
    const sc = $('#pv-scroll');
    const from = page.getBoundingClientRect().top;
    const low = title && title !== page.querySelector('.sec-head') && title.getBoundingClientRect().bottom - from > sc.clientHeight / 2;
    sc.scrollTop += (low ? title.getBoundingClientRect().top : from) - sc.getBoundingClientRect().top - 12;
  }
  // The chapter that a page belongs to: its own title, or the last one before it.
  function chapterOf(n) {
    const all = $$('#report .page');
    const own = all.findIndex((p) => p.dataset.page === String(n));
    for (let i = own; i >= 0; i--) {
      const h = [...all[i].querySelectorAll('.sec-title')].at(i === own ? 0 : -1);
      if (h) return h.firstChild.textContent.trim();
    }
    return '';
  }
  let onPress = false; // from "beforeprint" to "afterprint"
  function freshPages() {
    if (onPress) return; // a change of the phone, or of an assistant, in the middle leaves the sheets of Safari white: it is drawn after the print
    if (late) { recompute(); pvStale = true; }
    if (!pvStale) return;
    pvStale = false;
    const sc = $('#pv-scroll');
    const top = sc.scrollTop;
    const place = placeOfPages();
    const css = Report.brandCss(state, LETTERS.paper);
    if ($('#css-brand').textContent !== css) $('#css-brand').textContent = css; // each time that it is written, WebKit loads all the letters again
    $('#report').innerHTML = Report.render(state, res, { letters: LETTERS.paper });
    $('#report').setAttribute('lang', RL());
    applyZoom();
    sc.scrollTop = top;
    backTo(place);
    const pages = $$('#report .page').length;
    $('#pv-info').innerHTML = `<b>${esc(t('pages')(pages))}</b> <span>· ${esc(state.photos.length ? t('photosN')(state.photos.length) : t('noPhotos'))}</span>`;
    (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(() => (pvSeen() ? fitAndCheck() : atFullSize(fitAndCheck)));
    // First drawing: the page of the step, or, with "follow the step" off, the place where the preview was left last time.
    if (!freshPages.done) {
      freshPages.done = true;
      requestAnimationFrame(() => { if (pvFollow) syncPreview(); else if (pvPrefs.top) sc.scrollTop = pvPrefs.top; });
    }
  }
  // Shrinks the text of overflowing pages (design.autoFit) and flags what still does not fit.
  function fitAndCheck() {
    const auto = !(state.design && state.design.autoFit === false);
    lastFit = auto ? Report.fitPages($('#report'), { min: 0.8 }) : {};
    if (!auto) $$('#report .pg-body').forEach((b) => b.style.removeProperty('--fit'));
    const n = Object.keys(lastFit).length;
    const f = $('#pv-fit');
    f.hidden = !n;
    f.innerHTML = `${ic('fitted')}<span>${n}</span>`;
    f.dataset.tip = t('fitInfo')(n);
    f.setAttribute('aria-label', t('fitInfo')(n));
    return checkOverflow();
  }
  // Measures at 100 % (as printed): zoom levels round line breaks slightly differently. A page that is not laid out has no
  // height: while nobody sees them (panel closed, another tab, another screen) the pages are laid out off the screen (app.css).
  function atFullSize(fn) {
    freshPages();
    const place = placeOfPages();
    const rep = $('#report');
    rep.classList.remove('spread');
    rep.style.setProperty('--zoom', 1);
    document.body.classList.toggle('measuring', !pvSeen());
    try { return fn(); } finally { document.body.classList.remove('measuring'); applyZoom(); backTo(place); }
  }
  // The pages as they are now, with their fonts: before they are exported or printed.
  async function pagesReady() {
    atFullSize(() => $('#report').offsetHeight);
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
  }
  const picturesOf = () => [...new Set($$('#report img, #report image').map((x) => x.getAttribute('src') || x.getAttribute('href')))];
  // And with their pictures. Those of the maps come from outside when a map shows: if nobody has seen the report, now. A slow service has its time; when no
  // picture has come for PATIENCE, those that miss stay away.
  const PATIENCE = 8000;
  async function picturesReady() {
    let said = false;
    const say = setTimeout(() => { said = true; toast(t('pdfMaking'), null, 180000); }, 300);
    await new Promise((ok) => {
      const missing = new Set(picturesOf());
      let end = 0;
      const wait = () => { clearTimeout(end); if (missing.size) end = setTimeout(ok, PATIENCE); else ok(); };
      const come = (src) => { missing.delete(src); wait(); };
      wait();
      [...missing].forEach((src) => { const x = picture(src); if (x.complete) come(src); else x.onload = x.onerror = () => come(src); });
    });
    clearTimeout(say);
    if (said) toastBox().classList.remove('show');
  }
  function checkOverflow() {
    const over = [];
    $$('#report .page').forEach((p) => {
      const b = p.querySelector('.pg-body');
      const o = b && b.scrollHeight > b.clientHeight + 1;
      p.classList.toggle('overflow', !!o);
      if (o) over.push(p.dataset.page);
    });
    $('#pv-ovf').textContent = over.length ? t('overflow')(over.join(', ')) : '';
    $('#pv-ovf').dataset.key = over[0] || '';
    return over;
  }
  // The numbers and the screens follow what is typed after a pause. A number that somebody writes slowly is not a number yet: it
  // waits longer, or until its field is left.
  const PAUSE = 260;
  const NUMBER_PAUSE = 1200;
  let drawing = 0;     // the timer of the next drawing
  let down = false;    // the mouse or a finger is down: what moves in this moment would not get the click
  let pressed = false; // it is down on a button
  // What another device says is drawn when the button is up again: one that is new under the finger does not get the tap. True: fn comes later.
  const later = new Set();
  function pressing(fn) {
    if (pressed && !later.has(fn)) { later.add(fn); setTimeout(() => { later.delete(fn); fn(); }, 20); }
    return pressed;
  }
  const schedule = (ms) => { clearTimeout(drawing); drawing = setTimeout(follow, ms); };
  function follow() { if (pressed) schedule(50); else drawNow(); }
  function drawNow() {
    clearTimeout(drawing);
    drawing = 0;
    recompute(); renderPreview(); refreshLive();
  }
  // The numbers of the valuation, with what has just been typed.
  function numbers() { if (late) recompute(); return res; }
  // field: the input of one line in which it is being written, if any.
  function changed(structural, field) {
    recordHistory(field);
    AppCore.followData(state);
    if (structural) { recompute(); redraw(); } else { late = true; schedule(field && isNumber(field) ? NUMBER_PAUSE : PAUSE); }
    touched();
  }
  const isNumber = (el) => (el.type === 'date' || ['num', 'int', 'pct', 'amount'].includes(el.dataset.kind)) && !/^(design|brand)\./.test(el.dataset.bind || '');
  // The first word of a person, or of an assistant: from now on the valuation is kept.
  function written() { if (bare && !wordless) { bare = false; trail.went(); } }
  // The valuation changed here: it is saved, and the other places that have it open are told.
  function touched() {
    editedAt = Date.now();
    unsaved = true;
    scheduleSave();
    liveSchedulePush();
    LINK.changed();
  }

  // ---------- undo / redo (snapshots; photos are shared, not copied) ----------
  // `at`: how many changes of the other device had come (applyRemote). An older snapshot gets the later ones when it comes back,
  // so Undo goes back over the work done here and not over that of the phone.
  const remote = [];
  function snap() {
    return { at: remote.length, attachments: (state.attachments || []).map((a) => Object.assign({}, a)), json: JSON.stringify(Object.assign({}, state, { photos: [], attachments: [] })), photos: (state.photos || []).map((p) => Object.assign({}, p, { caption: AppCore.clone(p.caption == null ? '' : p.caption) })) };
  }
  function restoreSnap(sn) {
    const st = JSON.parse(sn.json);
    st.photos = sn.photos.map((p) => Object.assign({}, p));
    st.attachments = (sn.attachments || []).map((a) => Object.assign({}, a));
    state = remote.length > sn.at ? Sync.patch(st, Sync.copy([].concat(...remote.slice(sn.at)))) : st;
  }
  // One step for a pause of 700 ms, and one for a field of one line as long as it keeps the focus: a number written slowly leaves no
  // halves of itself.
  function recordHistory(field) {
    written();
    if (field || hist.field ? field !== hist.field : !hist.timer) {
      hist.undo.push(hist.last || snap());
      if (hist.undo.length > 80) hist.undo.shift();
      hist.redo = [];
    }
    hist.field = field || null;
    clearTimeout(hist.timer);
    hist.timer = setTimeout(() => { hist.timer = null; hist.last = snap(); }, 700);
    updateUndoButtons();
  }
  function settleHistory() { clearTimeout(hist.timer); hist.timer = null; hist.field = null; }
  // What comes next is a step of its own.
  function closeStep() { if (hist.timer) hist.last = snap(); settleHistory(); }
  // The field is left: its step is closed, and the numbers do not wait any longer. With the keyboard they are on the screen at
  // once, because the next key would put them off again; the pages of the report, the longest work, wait for the pause.
  function fieldLeft(el) {
    if (hist.field === el) closeStep();
    if (!drawing) return;
    schedule(PAUSE);
    const due = drawing;
    if (!down) setTimeout(() => { if (drawing === due) { recompute(); refreshLive(); } });
  }
  function updateUndoButtons() {
    const u = $('#b-undo');
    const r = $('#b-redo');
    if (u) u.disabled = !hist.undo.length;
    if (r) r.disabled = !hist.redo.length;
  }
  function afterRestore() {
    if (!state.comparables.some((c) => c.id === selComp)) selComp = state.comparables[0] && state.comparables[0].id;
    hist.last = snap();
    recompute();
    renderChrome();
    redraw();
    touched();
  }
  function undo() {
    settleHistory();
    if (!hist.undo.length) return toast(t('toastNothing'));
    hist.redo.push(snap());
    restoreSnap(hist.undo.pop());
    afterRestore();
    toast(t('toastUndo'));
  }
  function redo() {
    settleHistory();
    if (!hist.redo.length) return;
    hist.undo.push(snap());
    restoreSnap(hist.redo.pop());
    afterRestore();
    toast(t('toastRedo'));
  }
  // Replaces the whole case (archive, file, MCP): history starts again. o: at (when it was changed the last time), link (what it
  // agreed with the computers), fresh (nobody has written in it yet), msg (for the person).
  function loadState(st, o) {
    const { at, link, fresh, msg } = o || {};
    settleHistory();
    state = st;
    bare = !!fresh;
    held = link || null;
    AppCore.ensureId(state);
    hist.undo = [];
    hist.redo = [];
    remote.length = 0;
    folds.clear();
    compOpen = undefined;
    selComp = state.comparables[0] && state.comparables[0].id;
    QUICK.reset();
    afterRestore();
    if (at) editedAt = at;
    if (msg) toast(msg);
  }

  // ---------- the other device (phone.js, mobile.js) ----------
  // The changes of the other device wait for a pause in the typing, and for a button that is down, at most 8 seconds.
  let typedAt = 0;
  const quiet = () => new Promise((resolve) => {
    const from = Date.now();
    const look = () => { if ((!pressed && Date.now() - typedAt > 900) || Date.now() - from > 8000) resolve(); else setTimeout(look, 120); };
    look();
  });
  const validated = (st) => { const v = AppCore.validateState(st, DEFAULT_STATE); if (!v.ok) throw new Error('not a valuation'); return v.state; };
  // The open valuation as the other device left it. Only what is different is drawn: a field in use stays as it is when its
  // step did not change. link: what is agreed now, saved together. Resolves when the valuation is saved.
  function applyRemote(st, link) {
    const next = validated(st);
    const ops = Sync.diff(state, next);
    if (link) held = Object.assign({}, held, link);
    if (!ops.length) return link ? saveNow() : Promise.resolve(true);
    settleHistory();
    remote.push(ops);
    return adopt(next);
  }
  // Draws the open valuation as somebody else left it, only where it is different, and saves it.
  function adopt(next) {
    written();
    AppCore.followData(next);
    const shown = viewHtml();
    state = next;
    if (!state.comparables.some((c) => c.id === selComp)) selComp = state.comparables[0] && state.comparables[0].id;
    hist.last = snap();
    editedAt = Date.now();
    recompute();
    if (viewHtml() !== shown) renderTab(); else if (inCase()) refreshLive(); else refreshTop();
    PHOTOS.refresh();
    renderPreview();
    updateUndoButtons();
    return saveNow();
  }
  // The name of a value for the person, from its place in the valuation (a path of sync.js).
  function pathName(path, st) {
    const keys = path.filter((s) => typeof s === 'string');
    const item = path.find((s) => Array.isArray(s) && s.length);
    const last = keys[keys.length - 1];
    if (keys[0] === 'comparables') return [item && item[0], last === 'comparables' ? '' : pathLabel({ path: `subject.${last}` })].filter(Boolean).join(' · ');
    if (keys[0] === 'photos') return `${t('photosT')}${last === 'photos' ? '' : ` · ${pathLabel({ path: last })}`}`;
    if (keys[1] === 'rooms') { const r = item && (st.subject.rooms || []).find((x) => x.id === item[0]); return [t('cRooms'), r && Rooms.name(r.name, RL())].filter(Boolean).join(' · '); }
    return pathLabel({ path: path.map((s) => (Array.isArray(s) ? s[0] || '' : s)).join('.') });
  }
  // One change (sync.js) chosen by the person, on the open valuation.
  function putChange(op) {
    state = Sync.patch(state, [op]);
    changed(true);
  }

  // Where the device is: { lat, lon, accuracy }; the code 1 when the person has refused. In the iPhone app iOS says it, with one question only.
  const position = () => (NATIVE && CAP.getPlatform() === 'ios' ? nativePlugin('ValestaSystem').position().catch((e) => Promise.reject({ code: e.code === 'noPermission' ? 1 : 2 })) : new Promise((resolve, reject) => { navigator.geolocation.getCurrentPosition((p) => resolve({ lat: p.coords.latitude, lon: p.coords.longitude, accuracy: p.coords.accuracy }), reject, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }); }));
  function placePop() {
    const pop = $('#pop');
    const r = placePop.at.getBoundingClientRect();
    pop.style.left = `max(8px + var(--safe-l), min(${r.left}px, 100vw - 8px - var(--pop-w) - var(--safe-r)))`;
    pop.style.top = Math.max(8, Math.min(r.bottom + 6, window.innerHeight - 240)) + 'px';
    pop.style.maxHeight = `max(200px, ${window.innerHeight - Math.min(r.bottom + 6, window.innerHeight - 240) - 16}px - var(--safe-b))`;
  }
  // Safari, and Chrome on Android, lay the keyboard over the page, and only here they tell what is left of it: the commands that are found
  // end above the keyboard. (Not offsetTop: in Safari it counts from the window while that is still rising into its place.)
  function roomForPal() {
    const v = window.visualViewport, l = $('#pal-list');
    if (v && !$('#palette').hidden) l.style.maxHeight = v.scale > 1.01 ? '' : `min(52vh, ${Math.max(120, Math.floor(v.offsetTop + v.height - l.getBoundingClientRect().top - 12))}px)`;
  }
  // The page at the top of the panel, and which part of it is above the edge: the place where a person is reading.
  function placeOfPages() {
    if (!pvSeen()) return null;
    const at = $('#pv-scroll').getBoundingClientRect().top + 12;
    const page = $$('#report .page').find((p) => p.getBoundingClientRect().bottom > at);
    const r = page && page.getBoundingClientRect();
    return r && r.height ? { n: page.dataset.page, part: (at - r.top) / r.height } : null;
  }
  // The same place, after the pages have been drawn again or have another size.
  function backTo(place) {
    const page = place && $(`#report .page[data-page="${place.n}"]`);
    if (!page) return;
    const sc = $('#pv-scroll');
    const r = page.getBoundingClientRect();
    sc.scrollTop += r.top + place.part * r.height - sc.getBoundingClientRect().top - 12;
  }
  // keep: the panel or the zoom has changed, the page that is being read stays where it is.
  function applyZoom(keep) {
    const sc = $('#pv-scroll');
    const rep = $('#report');
    const place = keep ? placeOfPages() : null;
    const avail = sc.clientWidth - (window.innerWidth < 700 ? 16 : 44);
    const spread = zoom === 'fit' && avail >= 2 * 794 * 0.78 + 28;
    rep.classList.toggle('spread', spread);
    let z = zoom;
    if (zoom === 'fit') z = spread ? Math.min(1.1, (avail - 28) / (2 * 794)) : Math.max(0.25, Math.min(1.25, avail / 794));
    // Whole page: an A4 page (794 × 1123 px at 100 %) fits both the width and the height of the panel.
    else if (zoom === 'page') z = Math.max(0.25, Math.min(1.25, avail / 794, (sc.clientHeight - 36) / 1123));
    rep.style.setProperty('--zoom', z);
    backTo(place);
    const pct = PC(z);
    $('#zoom-label').textContent = pct;
    $('#zoom-label').setAttribute('aria-label', `${pct} · ${t('pvFitW')}`);
    paintPvTools();
  }
  // Pressed state of the preview tools: fit to width, fit to page, follow the step.
  function paintPvTools() {
    const set = (sel, on) => { const b = $(sel); if (b) { b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); } };
    set('#pv-fitw', zoom === 'fit');
    set('#pv-fitp', zoom === 'page');
    set('#pv-follow', pvFollow);
  }
  function paintFullBtn(on) {
    const b = $('#pv-full');
    if (!b) return;
    const l = on ? t('pvClose') : t('pvFull');
    b.innerHTML = ic(on ? 'shrink' : 'expand');
    b.setAttribute('aria-label', l);
    b.dataset.tip = l;
  }
  const currentZoom = () => parseFloat(getComputedStyle($('#report')).getPropertyValue('--zoom')) || 1;

  // ---------- events ----------
  // A field that cannot be read says why, under it. The message is the field's description (aria-describedby) and the field
  // is marked invalid (aria-invalid); it stays out of the label's text (aria-hidden) so the name of the field does not change.
  // Both go away as soon as the value can be read.
  let errSeq = 0;
  function fieldError(el, fld, msg) {
    if (!fld) return;
    let m = fld.querySelector(':scope > .fld-err');
    const ids = (el.getAttribute('aria-describedby') || '').split(' ').filter((x) => x && (!m || x !== m.id));
    if (!msg) {
      el.removeAttribute('aria-invalid');
      if (m) m.remove();
      if (ids.length) el.setAttribute('aria-describedby', ids.join(' ')); else el.removeAttribute('aria-describedby');
      return;
    }
    if (!m) { m = document.createElement('small'); m.className = 'fld-err'; m.id = `fld-err-${++errSeq}`; m.setAttribute('aria-hidden', 'true'); fld.appendChild(m); }
    m.textContent = msg;
    el.setAttribute('aria-invalid', 'true');
    el.setAttribute('aria-describedby', ids.concat(m.id).join(' '));
  }
  function onField(e) {
    typedAt = Date.now();
    const el = e.target;
    const line = el.matches('input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"])') ? el : null;
    if (el.dataset.kind === 'textov') {
      const k = el.dataset.key;
      const auto = Report.autoTexts(state, res)[k] || '';
      if (el.value.trim() === auto.trim() || el.value.trim() === '') clearLoc(state.texts, k, RL());
      else { if (state.texts[k] == null) state.texts[k] = {}; I18N.setLoc(state.texts, k, RL(), el.value); }
      aiTouch('texts.' + k, el);
      const tag = $(`[data-live="ttag"][data-key="${k}"]`);
      if (tag) { const has = hasOverride(k); tag.textContent = has ? t('custom') : t('automatic'); tag.classList.toggle('auto', !has); }
      return changed(false);
    }
    let p = el.dataset.bind;
    if (!p) return;
    if (p.startsWith('market.')) ownMarket();
    const kind = el.dataset.kind;
    let v;
    if (['num', 'int', 'pct', 'amount'].includes(kind)) {
      v = AppCore.parseNum(el.value, kind === 'amount', uiLang);
      const bad = el.value.trim() !== '' && v == null;
      const fld = el.closest('.fld') || el.closest('td');
      if (fld) fld.classList.toggle('invalid', bad);
      fieldError(el, fld, bad ? t(kind === 'int' ? 'errInt' : 'errNum') : '');
      if (bad) return;
      if (v != null && kind === 'int') v = Math.round(v);
      if (v != null && kind === 'pct') v = v / 100;
    } else if (kind === 'bool') v = el.checked;
    else if (kind === 'seln') v = el.value === '' ? null : Number(el.value);
    else if (kind === 'ltext') { I18N.setLoc(state, p, RL(), el.value); aiTouch(p, el); return changed(false, line); }
    else if (kind === 'ltextx') {
      const cur = get(p);
      AppCore.setPath(state, p, Object.assign(cur && typeof cur === 'object' && !Array.isArray(cur) ? cur : {}, { [RL()]: el.value }));
      return changed(false, line);
    }
    else if (kind === 'color' || kind === 'hex') {
      if (!/^#[0-9a-f]{6}$/i.test(el.value)) return;
      v = el.value;
      const twin = $$(`[data-bind="${p}"]`).find((x) => x !== el);
      if (twin) twin.value = v;
    } else v = el.value;
    // In the short path the first thing written in an empty card makes a comparable.
    if (screen === 'quick') { p = QUICK.place(p, el, v); if (!p) return; }
    const layer = /^design\.cover\.(bg|shade|motif|logo|text)\./.test(p);
    if (layer) ensureLayers();
    if (el.type === 'range') { const o = $(`output[for="${el.id}"]`); if (o) o.textContent = fmtOut(v, el.dataset.fmt); }
    // Two sides give the area of a room; an area written by hand takes its sides away: the other fields follow.
    const room = /^(subject\.rooms\.(\d+)\.)(l|w|m2)$/.exec(p);
    if (room) {
      const r = Rooms.measure(state.subject.rooms[room[2]], room[3], v);
      ['l', 'w', 'm2'].forEach((k) => { const x = k !== room[3] && $(`[data-bind="${room[1]}${k}"]`); if (x) x.value = fmtIn(r[k]); });
    } else AppCore.setPath(state, p, v);
    const source = /^(comparables\.(\d+)\.)source$/.exec(p);
    if (source) {
      const c = state.comparables[source[2]], x = $(`[data-bind="${source[1]}date"]`);
      AppCore.settleDay(c);
      if (x) x.value = c.date;
    }
    if (/^comparables\.\d+\.rating/.test(p)) { AppCore.setByHand(state, p); levelsLive(); } // the level no longer follows the data
    if (layer) legacyCover();
    aiTouch(p, el);
    if (/^design\.sections\./.test(p)) state.design.preset = '';
    const structural = /^comparables\.\d+\.(id|include)$/.test(p) || /^(settings\.scalePreset|brand\.logoMode|design\.(watermark|fontHead|fontBody)|design\.sections\.\w+|approaches\.\w+\.on|technical\.systems\.\w+\.status|design\.cover\.show\w+)$/.test(p);
    if (/^comparables\.\d+\.id$/.test(p)) selComp = compOpen = v;
    changed(structural, line);
  }
  function clearLoc(obj, k, lang) {
    const cur = obj[k];
    if (cur && typeof cur === 'object') { delete cur[lang]; if (!Object.keys(cur).some((x) => x !== '_' && cur[x] != null) && cur._ == null) delete obj[k]; }
    else delete obj[k];
  }

  function putType(code) { AppCore.setPropertyType(state, code); changed(true); }
  // Another country: the message says the currency and the market data that left with the town.
  function putCountry(code) {
    const was = Taxonomy.currencyOf(state);
    const market = state.market;
    const town = AppCore.setCountry(state, code);
    const now = Taxonomy.currencyOf(state);
    const name = Taxonomy.countryName(code, uiLang);
    marketLeft(town, market, now !== was ? t('toastCountryCur')(name, now) : t('toastCountry')(name));
    changed(true);
  }

  // To the head of the form of a comparable, which has just been written.
  function toComp(i) {
    const head = $(`.comp[data-i="${i}"] .comp-o`);
    if (!head) return;
    head.scrollIntoView({ block: 'start' });
    head.focus({ preventScroll: true });
  }
  // Something leaves a list without a question: it comes back with one touch, where it was.
  function removeFrom(of, i, name) {
    const id = state.meta.id;
    const [x] = of().splice(i, 1);
    changed(true);
    toast(t('svDelDone')(name || '—'), [[t('bUndo'), () => {
      if (state.meta.id !== id || of().includes(x)) return;
      of().splice(Math.min(i, of().length), 0, x);
      changed(true);
    }]]);
  }
  function removeComp(i) {
    const c = state.comparables[i];
    if (compOpen === c.id) compOpen = undefined;
    if (selComp === c.id) { const by = state.comparables[i + 1] || state.comparables[i - 1]; selComp = by && by.id; }
    removeFrom(() => state.comparables, i, [c.id, c.address].filter(Boolean).join(' · '));
  }
  function swap(arr, i, j) { if (j < 0 || j >= arr.length) return false; const x = arr[i]; arr[i] = arr[j]; arr[j] = x; return true; }

  function onAction(e) {
    const b = e.target.closest('[data-action]');
    if (!b) return;
    const a = b.dataset.action;
    const i = b.dataset.i != null ? +b.dataset.i : null;
    if (b.closest('#pop')) leavePop();
    const S = state.subject;
    const M = state.market;
    if (a !== 'menu') closeMenu();
    if (LINK.act(a, b) || WEB.act(a) || PHOTOS.act(a, b) || PHOTOGRID.act(a, b) || VISIT.act(a, b) || QUICK.act(a, b) || PASTE.act(a, b)) return;
    if (/^(ser|dis|ref)-(add|del)$/.test(a)) ownMarket();
    switch (a) {
      case 'visit': return goVisit();
      case 'tri': return turn(b);
      case 'menu': return toggleMenu();
      case 'phone': return LINK.open();
      case 'paste': return openPaste();
      case 'dlg-pick': { const w = nameWait; nameWait = null; closeDialog(); if (w) w(b.dataset.v); return; }
      case 'new': return goNew();
      case 'open': return $('#file-open').click();
      case 'save': return saveProject();
      case 'export-html': return exportHtml();
      case 'export-dossier': return exportDossier();
      case 'print': return printPdf();
      case 'support': case 'feedback': return window.ValestaSupport && window.ValestaSupport.open(a, b);
      case 'set-lang': return setLangBoth(b.dataset.lang);
      case 'set-rl': if (I18N.LANGS.includes(b.dataset.rl)) reportIn(b.dataset.rl); return;
      case 'set-ul': setUiLang(b.dataset.ul); return;
      case 'view-edit': return setView('edit');
      case 'view-preview': return setView('preview');
      case 'go-home': e.preventDefault(); return goHome();
      case 'goto-step': return goStep(b.dataset.key);
      case 'palette': return $('#palette').hidden ? openPalette() : closePalette();
      case 'ctx-toggle': return toggleCtx();
      case 'ctx-issues': return setCtx('issues', true);
      case 'preview-full': return setFullPreview(!document.body.classList.contains('pv-full'));
      // From the menu (closed by now) the list opens under the menu button.
      case 'pop-country': case 'pop-type': case 'pop-lang': case 'pop-purpose': return openPop(a.slice(4), b.closest('#menu') ? $('#menu-btn') : b, b.dataset.key);
      case 'set-country': closePop(); return putCountry(b.dataset.key);
      case 'set-type': {
        closePop();
        const ty = Taxonomy.typeByCode(b.dataset.key);
        if (!ty) return;
        putType(ty.code);
        toast(t('toastType')(L3(ty.label)), [[t('bUndo'), undo]]);
        return;
      }
      case 'aiq-accept': AIReview.accept(state.aiLog, b.dataset.id); toast(t('aiqAccepted')); return changed(true);
      case 'aiq-accept-all': AIReview.acceptAll(state.aiLog); toast(t('aiqAccepted')); return changed(true);
      case 'aiq-reject': {
        const r = AIReview.reject(state, state.aiLog, b.dataset.id);
        const v = AppCore.validateState(state, DEFAULT_STATE);
        if (v.ok) state = v.state;
        toast(r.conflicts ? t('aiqRejectedKept')(r.conflicts) : t('aiqRejected'));
        return changed(true);
      }
      case 'aiq-edit': {
        const en = (state.aiLog || []).find((x) => x.id === b.dataset.id);
        const ch = en && en.changes.find((x) => x.state === 'open');
        if (ch) goStep(Workflow.stepForPath(ch.path), ch.kind === 'value' ? ch.path : null);
        return;
      }
      case 'ai-text': if (window.ValestaAI) window.ValestaAI.ask(t('aiImprovePrompt')(t('texts')[b.dataset.key] || b.dataset.key, b.dataset.key)); return;
      case 'chk-status': {
        if (!Array.isArray(state.checks)) state.checks = [];
        const r = state.checks.find((x) => x.topic === b.dataset.key);
        if (r) r.status = b.dataset.st; else state.checks.push({ topic: b.dataset.key, status: b.dataset.st, source: '', date: '', note: '' });
        return changed(true);
      }
      case 'chk-all-nv': {
        if (!Array.isArray(state.checks)) state.checks = [];
        Checks.applicable(Checks.categoryOfCode((state.subject.propertyType || {}).code)).forEach((c) => {
          if (!state.checks.some((x) => x.topic === c.topic)) state.checks.push({ topic: c.topic, status: 'not_verified', source: '', date: '', note: '' });
        });
        return changed(true);
      }
      case 'st-sec': return setStyleSec(b.dataset.key, true);
      case 'cv-set': setLayer(b.dataset.key, b.dataset.val); changed(true); return refocus(`[data-action="cv-set"][data-key="${b.dataset.key}"][data-val="${b.dataset.val}"]`);
      case 'cv-start': startCover(b.dataset.key); changed(true); return refocus(`[data-action="cv-start"][data-key="${b.dataset.key}"]`);
      case 'design-set': {
        const k = b.dataset.key;
        if (!['density', 'radius', 'headerLogo'].includes(k)) return;
        state.design = Object.assign({}, state.design, { [k]: b.dataset.val });
        changed(true);
        return refocus(`[data-action="design-set"][data-key="${k}"][data-val="${b.dataset.val}"]`);
      }
      case 'type-pair': {
        const pair = TYPE_PAIRS[b.dataset.key];
        if (!pair) return;
        state.design = Object.assign({}, state.design, { fontHead: pair[0], fontBody: pair[1] });
        changed(true);
        return refocus(`[data-action="type-pair"][data-key="${b.dataset.key}"]`);
      }
      case 'cover-img-del': state.design = Object.assign({}, state.design, { coverImage: null }); return changed(true);
      case 'att-add': attTopic = b.dataset.key || ''; return $('#file-att').click();
      case 'att-del': return removeFrom(() => state.attachments, i, state.attachments[i].title || state.attachments[i].name);
      case 'ded-add': state.technical = state.technical || {}; (state.technical.deductions = state.technical.deductions || []).push({ label: '', amount: null }); return changed(true);
      case 'ded-del': state.technical.deductions.splice(i, 1); return changed(true);
      case 'cover-reset': {
        const c = Object.assign({}, state.design.cover);
        ['kicker', 'title', 'titleEm', 'standards', 'foot', 'veil', 'showRef', 'showStandards', 'showPanel'].forEach((k) => delete c[k]);
        state.design = Object.assign({}, state.design, { cover: c });
        return changed(true);
      }
      case 'set-purpose': closePop(); state.meta.purposeCode = b.dataset.key; return changed(true);
      case 'iss-go': { const x = flow && flow.issues[i]; if (x) goStep(x.step, x.path); return; }
      case 'iss-fix': { const x = flow && flow.issues[i]; if (x && window.ValestaAI) window.ValestaAI.ask(t('issFixPrompt')(L3(x.title), L3(x.detail))); return; }
      case 'home-demo': return openExample();
      case 'example-again': return openExample(null, true);
      case 'zoom-in': zoom = Math.min(1.6, (typeof zoom === 'number' ? zoom : currentZoom()) + 0.1); savePv(); return applyZoom(true);
      case 'zoom-out': zoom = Math.max(0.25, (typeof zoom === 'number' ? zoom : currentZoom()) - 0.1); savePv(); return applyZoom(true);
      case 'zoom-fit': zoom = 'fit'; savePv(); return applyZoom(true);
      case 'zoom-page': zoom = 'page'; savePv(); return applyZoom(true);
      case 'pv-follow': pvFollow = !pvFollow; savePv(); paintPvTools(); if (pvFollow) syncPreview(); return;
      case 'pv-chapters': return openPop('chapters', b);
      case 'pv-goto': { const sec = document.getElementById(b.dataset.key); return showPage(sec && sec.closest('.page'), sec); }
      case 'pv-fit': return openPop('fit', b);
      case 'pv-ovf': case 'pv-page': return showPage($(`#report .page[data-page="${b.dataset.key}"]`));
      case 'map-size': {
        mapBig = !mapBig;
        try { localStorage.setItem('valesta-map-big', mapBig ? '1' : ''); } catch (e) { /* this visit only */ }
        const m = $('.loc-map');
        if (m) m.classList.toggle('big', mapBig);
        b.textContent = t(mapBig ? 'mapSmaller' : 'mapBigger');
        b.setAttribute('aria-pressed', String(mapBig));
        return;
      }
      case 'goto-result': return goStep('result');
      case 'poi-add': (S.pois = S.pois || []).push({ name: '', lat: null, lon: null }); geoUi.focusPoi = S.pois.length - 1; return changed(true);
      case 'poi-search': return geoSearch({ kind: 'poi', i });
      case 'poi-place': return startPick({ kind: 'poi', i });
      case 'geo-search': return geoSearch({ kind: 'subject' });
      case 'geo-result': return useResult(i);
      case 'geo-use-osm': writeJson(GEO_KEY, { provider: 'nominatim', accepted: new Date().toISOString() }); geoUi.panel = null; paintGeo(); return geoUi.after ? geoSearch(geoUi.after) : null;
      case 'geo-custom': geoUi.panel = 'custom'; return paintGeo();
      case 'geo-custom-save': {
        const u = (($('#geo-url') || {}).value || '').trim();
        if (!/^https:\/\/\S+$/i.test(u)) return toast(t('geoUrlBad'));
        writeJson(GEO_KEY, { provider: 'custom', url: u });
        geoUi.panel = null;
        paintGeo();
        return geoUi.after ? geoSearch(geoUi.after) : null;
      }
      case 'geo-off': writeJson(GEO_KEY, { provider: 'off' }); geoUi.panel = null; return paintGeo();
      case 'maps-consent': geoUi.panel = 'maps'; return paintGeo(true);
      case 'maps-on': geoUi.panel = null; return setMapsAllowed(true);
      case 'maps-stay-off': geoUi.panel = null; return paintGeo();
      case 'privacy': closeMenu(); return openPrivacy();
      case 'priv-maps': setMapsAllowed(b.dataset.key === 'on'); return openPrivacy();
      case 'priv-geo-off': writeJson(GEO_KEY, { provider: 'off' }); if ($('#geo-panel')) paintGeo(); return openPrivacy();
      case 'priv-geodata':
        if (b.dataset.key === 'on') writeJson(GEODATA_KEY, { accepted: new Date().toISOString() }); else { try { localStorage.removeItem(GEODATA_KEY); } catch (e) { /* ignore */ } }
        return openPrivacy();
      case 'priv-ai': {
        const left = Object.fromEntries(aiAgreed().filter(([id]) => id !== b.dataset.key));
        if (Object.keys(left).length) writeJson(AI_KEY, left); else { try { localStorage.removeItem(AI_KEY); } catch (e) { /* ignore */ } }
        return openPrivacy();
      }
      case 'priv-voice':
        if (b.dataset.key === 'on') writeJson(VOICE_KEY, { use: 'browser', accepted: new Date().toISOString() }); else { try { localStorage.removeItem(VOICE_KEY); } catch (e) { /* ignore */ } }
        return openPrivacy();
      case 'geo-service': geoUi.panel = 'consent'; geoUi.after = null; return paintGeo(true);
      case 'geo-place': return startPick({ kind: 'subject' });
      case 'geo-locate': return locateMe();
      case 'coord-apply': return applyCoord();
      case 'map-tiles-save': {
        const cfg = { url: (($('#map-url') || {}).value || '').trim(), attribution: (($('#map-attr') || {}).value || '').trim() };
        if (!Maps.custom(cfg)) return toast(t('mapUrlBad'));
        writeJson(TILES_KEY, cfg);
        state.map = Object.assign({}, state.map, { base: 'custom' });
        geoUi.panel = null;
        return changed(true);
      }
      case 'poi-del': S.pois.splice(i, 1); return changed(true);
      case 'room-add': VISIT.addRoom(b.dataset.key); changed(true); return focusAt(`[data-bind="subject.rooms.${S.rooms.length - 1}.m2"]`);
      case 'room-del': return VISIT.removeRoom(S.rooms[i].id);
      case 'ser-add': (M.series = M.series || []).push({ m: '', v: null }); return changed(true);
      case 'ser-del': M.series.splice(i, 1); return changed(true);
      case 'dis-add': (M.districts = M.districts || []).push({ name: '', v: null, yoy: null }); return changed(true);
      case 'dis-del': M.districts.splice(i, 1); return changed(true);
      case 'ref-add': (M.references = M.references || []).push({ label: '', value: '', url: '' }); return changed(true);
      case 'ref-del': M.references.splice(i, 1); return changed(true);
      case 'comp-add': { const c = AppCore.newComparable(state); state.comparables.push(c); selComp = compOpen = c.id; step = 'comps'; changed(true); return focusAt(`[data-bind="comparables.${state.comparables.length - 1}.price"]`); }
      case 'comp-dup': { const c = AppCore.clone(state.comparables[i]); c.id = AppCore.newComparable(state).id; state.comparables.splice(i + 1, 0, c); selComp = compOpen = c.id; changed(true); return toComp(i + 1); }
      case 'comp-del': return removeComp(i);
      case 'comp-up': case 'comp-down':
        if (swap(state.comparables, i, i + (a === 'comp-up' ? -1 : 1))) { changed(true); $(`.comp.open [data-action="${a}"]`).focus({ preventScroll: true }); }
        return;
      case 'comp-toggle': { const c = state.comparables[i]; c.include = c.include === false; selComp = c.id; return changed(true); }
      // Style and brand: the colours of the report are set in the agency card further down the same page.
      case 'goto-brand': return setStyleSec('brand', true);
      // From the table to the form of a comparable, in view and with the focus on its title; the title itself opens and closes it.
      case 'comp-open': {
        const c = state.comparables[i];
        if (!c) return;
        const own = b.dataset.key === 'card';
        const top = b.getBoundingClientRect().top;
        compOpen = own && openComp() === c.id ? null : c.id;
        selComp = c.id;
        renderTab();
        if (!own) return toComp(i);
        const head = $(`.comp[data-i="${i}"] .comp-o`);
        $('#main').scrollTop += head.getBoundingClientRect().top - top; // it stays under the finger, also when another one has closed
        return head.focus({ preventScroll: true });
      }
      case 'level-auto': if (AppCore.followAgain(state, selComp, b.dataset.key)) { changed(true); const x = $(`.rate[data-f="${b.dataset.key}"] input:checked`); if (x) x.focus({ preventScroll: true }); } return;
      case 'suggest-all': {
        const [id, was] = [state.meta.id, state.comparables.map((c) => AppCore.clone({ id: c.id, ratings: c.ratings, follow: c.follow }))];
        const n = AppCore.applySuggestions(state);
        changed(true);
        return toast(t('toastSuggestAll')(n), [[t('bUndo'), () => {
          if (state.meta.id !== id) return;
          was.forEach((x) => { const c = state.comparables.find((y) => y.id === x.id); if (c) Object.assign(c, { ratings: x.ratings, follow: x.follow }); });
          changed(true);
        }]]);
      }
      case 'omog-sel': selComp = b.dataset.id; return renderTab();
      // From what a comparable counts to its levels.
      case 'comp-levels': {
        if (!state.comparables[i]) return;
        selComp = state.comparables[i].id;
        goStep('adjust');
        const box = $('.rates');
        box.scrollIntoView({ block: 'start' });
        return $('.comp-pills .active', box).focus({ preventScroll: true });
      }
      case 'photo-add': return PHOTOS.pick();
      case 'txt-reset': clearLoc(state.texts, b.dataset.key, RL()); return changed(true);
      case 'logo-upload': logoTarget = b.dataset.key; return $('#file-logo').click();
      case 'logo-remove': state.brand[b.dataset.key] = null; return changed(true);
      case 'undo': return undo();
      case 'redo': return redo();
      case 'assistant': if (window.ValestaAI) window.ValestaAI.toggle(); return;
      case 'ai-review': if (window.ValestaAI) window.ValestaAI.ask(t('aiQuick')[3][1]); return;
      case 'archive': return goHome();
      case 'dlg-close': return closeDialog();
      case 'arch-open': return archiveOpen(b.dataset.id);
      case 'arch-dup': return archiveDuplicate(b.dataset.id);
      case 'arch-del': return archiveDelete(b.dataset.id);
      case 'share': return shareReport();
      case 'profile-export': return exportProfile();
      case 'profile-import': return $('#file-profile').click();
      case 'goto-tab': return goStep(b.dataset.key);
      case 'design-preset': {
        const k = b.dataset.key;
        state.design = state.design || {};
        state.design.preset = k;
        state.design.sections = Object.assign({}, Report.DEFAULT_DESIGN.sections, Report.PRESETS[k] || {});
        return changed(true);
      }
      case 'cs-add':
        (state.customSections = state.customSections || []).push({ id: 'cs' + Date.now().toString(36), enabled: true, after: 'end', title: { [RL()]: t('csNew') }, kicker: '', body: '' });
        changed(true);
        focusAt(`[data-bind="customSections.${state.customSections.length - 1}.title"]`);
        return document.activeElement.select && document.activeElement.select();
      case 'cs-tpl': {
        const c = Report.chapter(b.dataset.key, state);
        if (!c) return;
        (state.customSections = state.customSections || []).push({ id: 'cs' + Date.now().toString(36), enabled: true, after: b.dataset.key === 'about' ? 'certification' : b.dataset.key === 'planning' ? 'description' : 'end', title: { [RL()]: c.title }, kicker: '', body: { [RL()]: c.body } });
        return changed(true);
      }
      case 'cs-up': if (swap(state.customSections, i, i - 1)) changed(true); return;
      case 'cs-down': if (swap(state.customSections, i, i + 1)) changed(true); return;
      case 'cs-del': return removeFrom(() => state.customSections, i, I18N.loc(state.customSections[i].title, RL()));
      case 'sig-remove': state.meta.advisor.signature = null; return changed(true);
      case 'brand-reset': return wear(Profiles.get(Profiles.DEFAULT_ID).profile, Profiles.DEFAULT_ID);
      case 'prof-more': return openPop('profile', b, b.dataset.id);
      case 'prof-use': { const p = findProfile(b.dataset.id); if (p) wear(p.profile, p.id); return; }
      case 'prof-default': {
        const p = findProfile(b.dataset.id);
        if (!p) return;
        try { localStorage.setItem(DEFAULT_PROFILE_KEY, p.id); } catch (e) { /* ignore */ }
        renderTab();
        return toast(t('toastProfDefault')(p.label));
      }
      case 'prof-dup': {
        const p = findProfile(b.dataset.id);
        if (!p) return;
        askName(t('dlgDupT')(p.label), freeLabel(t('profCopyName')(p.label))).then((label) => label && putProfile({ id: newProfileId(), label, profile: Object.assign(AppCore.clone(p.profile), { name: label }) })
          .then(() => { renderTab(); refocus(`[data-action="prof-more"][data-id="${p.id}"]`); toast(t('toastProfSaved')); }));
        return;
      }
      case 'prof-rename': {
        const p = findProfile(b.dataset.id);
        if (!p || p.builtin) return;
        askName(t('dlgRenameT')(p.label), p.label).then((label) => label && label !== p.label && putProfile({ id: p.id, label, profile: Object.assign(AppCore.clone(p.profile), { name: label }) })
          .then(() => { renderTab(); refocus('.prof-bar [data-action="prof-rename"]'); toast(t('toastProfRenamed')); }));
        return;
      }
      case 'prof-del': {
        const p = findProfile(b.dataset.id);
        if (!p || p.builtin) return;
        const first = defaultProfileId() === p.id;
        const mark = (on) => { try { if (on) localStorage.setItem(DEFAULT_PROFILE_KEY, p.id); else localStorage.removeItem(DEFAULT_PROFILE_KEY); } catch (e) { /* ignore */ } };
        if (first) mark(false);
        deleteProfile(p.id).then(() => {
          renderTab();
          toast(t('svDelDone')(p.label), [[t('bUndo'), () => putProfile({ id: p.id, label: p.label, profile: p.profile }).then(() => { if (first) mark(true); renderTab(); })]]);
        });
        return;
      }
      case 'prof-export': {
        const p = findProfile(b.dataset.id);
        if (p) download(new Blob([JSON.stringify(Object.assign({}, p.profile, { name: p.label }), null, 1)], { type: 'application/json' }), `${t('profileFile')}_${AppCore.slug(p.label) || 'agency'}.valesta-profile.json`);
        return;
      }
      case 'prof-new': {
        const cur = findProfile(state.brand.profileId);
        askName(t('dlgNewT'), freeLabel(state.brand.name || (cur && cur.label) || '')).then((label) => {
          if (!label) return null;
          const id = newProfileId();
          state.brand.profileId = id;
          return putProfile({ id, label, profile: Object.assign(AppCore.makeProfile(state), { name: label }) })
            .then(() => { changed(true); refocus('.prof-bar [data-action="prof-new"]'); toast(t('toastProfSaved')); });
        });
        return;
      }
      case 'prof-save': {
        const p = findProfile(state.brand.profileId);
        if (!p || p.builtin) return;
        putProfile({ id: p.id, label: p.label, profile: Object.assign(AppCore.makeProfile(state), { name: p.label }) }).then(() => { renderTab(); refocus('.prof-bar [data-action="prof-save"]'); toast(t('toastProfSaved')); });
        return;
      }
      default:
    }
  }

  // ---------- menu & views ----------
  function toggleMenu() { const m = $('#menu'); const open = !m.classList.contains('open'); m.classList.toggle('open', open); $('#menu-btn').setAttribute('aria-expanded', open); }
  function closeMenu() { const m = $('#menu'); if (m.classList.contains('open')) { m.classList.remove('open'); $('#menu-btn').setAttribute('aria-expanded', 'false'); } }
  function setView(v) {
    if (v === 'preview') { if (phoneMode()) setFullPreview(true); else setCtx('preview', true); } else setFullPreview(false);
  }
  function setUiLang(l) {
    uiLang = I18N.LANGS.includes(l) ? l : 'en';
    try { localStorage.setItem(UILANG_KEY, uiLang); } catch (e) { /* ignore */ }
    renderChrome();
    redraw();
    if (window.ValestaAI) window.ValestaAI.relabel();
  }

  // ---------- files ----------
  const blobToBase64 = (blob) => new Promise((resolve, reject) => { const r = new FileReader(); r.onload = () => resolve(String(r.result).split(',')[1] || ''); r.onerror = reject; r.readAsDataURL(blob); });
  async function nativeFile(blob, name) {
    const fs = nativePlugin('Filesystem');
    if (!fs) throw new Error('Filesystem plugin missing');
    return fs.writeFile({ path: name, data: await blobToBase64(blob), directory: 'CACHE' });
  }
  // The system asks where to save a file of the cache (Downloads, Drive, Files, …).
  const nativeSave = async (path, name, type) => !!(await nativePlugin('ValestaSystem').saveAs({ path, name, type })).saved;
  const nativeSaveFile = async (blob, name) => nativeSave((await nativeFile(blob, name)).uri, name, String(blob.type || 'application/octet-stream').split(';')[0]);
  // A file or a link opened with Valesta from another app: at the start, and while the app is running.
  async function nativeOpened() {
    const sys = nativePlugin('ValestaSystem');
    if (!sys) return;
    const take = async () => {
      try {
        const x = await sys.opened();
        if (x && x.link) LINK.join(x.link);
        else if (x && x.path) {
          const r = await fetch(CAP.convertFileSrc(x.path));
          openProject(new File([await r.blob()], x.name || 'valesta.json'));
          nativePlugin('Filesystem').deleteFile({ path: 'opened/file.json', directory: 'CACHE' }).catch(() => null);
        }
      } catch (e) { toast(t('invalidProject')); }
    };
    sys.addListener('opened', take);
    await take();
  }
  // A file to save or to share, the PDF, and on an iPhone each photo that iOS gives to the page leave a copy in the folders of the app: the archive
  // does not know it, and nobody else takes it away. It goes after an hour. Before, another app can still be reading it, and a window or a
  // message here can still give it. (The photos of the camera of Android: MainActivity.java.)
  const LEFT = [['CACHE', '', /\.(json|html|zip)$/], ['CACHE', 'report', /\.pdf$/], ['TEMPORARY', '', /^WK(WebFileUpload|FileUploadPanel|VideoUpload)-/]];
  async function nativeTidy() {
    const fs = nativePlugin('Filesystem');
    if (!fs || $('#dlg').open || $('#toast').classList.contains('show')) return;
    for (const [directory, folder, ours] of LEFT) {
      const { files = [] } = await fs.readdir({ path: folder, directory }).catch(() => ({}));
      for (const f of files) {
        if (!ours.test(f.name) || !(Date.now() - f.mtime > 3600000)) continue;
        const at = { path: folder ? `${folder}/${f.name}` : f.name, directory };
        await (f.type === 'directory' ? fs.rmdir(Object.assign({ recursive: true }, at)) : fs.deleteFile(at)).catch(() => null);
      }
    }
  }
  // true once shared, false if the user cancelled the share sheet
  async function nativeShare(path, title) {
    const sh = nativePlugin('Share');
    if (!sh) throw new Error('Share plugin missing');
    try { await sh.share({ title, dialogTitle: title, files: [path] }); return true; } catch (e) { if (!/cancel/i.test(String(e && e.message))) throw e; return false; }
  }
  const nativeShareFile = async (blob, name, title) => nativeShare((await nativeFile(blob, name)).uri, title || name);
  // In the Windows app a window of Windows asks where a file goes, and Windows can take many seconds to open it. Until it is answered the
  // page says so, and another touch opens no other window (after a minute it does: a window that never came stops nothing).
  let filing = 0;
  const isFiling = () => !!FILES && Date.now() - filing < 60000;
  async function whereTo(ask) {
    const words = t('fileWhere');
    filing = Date.now();
    toast(words, null, 600000);
    try { return await ask(); } finally {
      filing = 0;
      if ($('#toast').textContent === words) $('#toast').classList.remove('show');
    }
  }
  // Hands the file over. Resolves to true when the browser received the download (it does not tell whether the file
  // was then saved) or, in the Android and iOS apps, when the file is saved; false when cancelled or failed.
  function download(blob, name) {
    if (NATIVE) return nativeSaveFile(blob, name).then((saved) => { if (saved) toast(t('nativeSaved')(name)); return saved; }, (e) => { toast(t('aiError')(e.message || e)); return false; });
    if (isFiling()) return Promise.resolve(false);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
    return FILES ? whereTo(FILES.saved) : Promise.resolve(true);
  }
  // With a message when the file is there. (A browser does not say whether its window was closed without saving.)
  function handOver(blob, name, message) {
    const done = download(blob, name);
    done.then((ok) => { if (ok && !NATIVE) toast(message); });
    return done;
  }
  // A report was exported (support.js counts only exports that ended well).
  const reportExported = (done) => { if (window.ValestaSupport) window.ValestaSupport.exported(done); return done; };
  function saveProject() {
    handOver(new Blob([JSON.stringify(state, null, 1)], { type: 'application/json' }), AppCore.fileName(state, 'json'), t('toastSaved'));
  }
  const reportName = (ext) => `${Report.fileTitle(RL())}_${AppCore.fileName(state, ext)}`;
  // Standalone report: only the fonts it uses, fit factors measured at 100 %, no scripts.
  // Exported reports carry their map images inside the file, so whoever opens them contacts no outside service.
  async function fetchDataUrl(url) {
    const r = await fetch(url, { mode: 'cors', credentials: 'omit', referrerPolicy: 'no-referrer' });
    if (!r.ok) return null;
    const blob = await r.blob();
    if (!/^image\//.test(blob.type)) return null;
    return new Promise((resolve) => { const fr = new FileReader(); fr.onload = () => resolve(String(fr.result)); fr.onerror = () => resolve(null); fr.readAsDataURL(blob); });
  }
  async function exportReportHtml() {
    await pagesReady();
    const html = buildReportHtml();
    return Maps.isAllowed() ? Report.inlineImages(html, fetchDataUrl) : html;
  }
  function buildReportHtml() {
    atFullSize(fitAndCheck);
    const pages = Report.render(state, res, { fit: lastFit });
    const fonts = Report.filterFontCss(document.getElementById('css-fonts').textContent, Report.usedFonts(state), pages);
    const css = fonts + '\n' + document.getElementById('css-report').textContent + '\n' + Report.brandCss(state);
    return Report.documentHtml(pages, css, Report.documentTitle(state), RL());
  }
  // Digital file: the report (HTML) and the attached documents with an index, in one ZIP archive.
  async function exportDossier() {
    const enc = new TextEncoder();
    const files = [{ name: reportName('html'), data: enc.encode(await exportReportHtml()) }];
    const ext = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
    const lines = [];
    (state.attachments || []).forEach((a, i) => {
      const b64 = String(a.dataUrl || '').split(',')[1] || '';
      const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
      const n = String(i + 1).padStart(2, '0');
      const name = `${t('attFolder')}/${n} ${String(a.title || a.name || 'doc').replace(/[\\/:*?"<>|]+/g, '-').slice(0, 80)}.${ext[a.mime] || 'bin'}`;
      files.push({ name, data: bytes });
      lines.push([n, a.title || a.name, (t('attKinds') || {})[a.kind] || a.kind, a.issuer || '', a.date || '', a.ref || '', 'SHA-256 ' + (a.sha256 || '-')].join('\t'));
    });
    if (lines.length) files.push({ name: `${t('attFolder')}/${t('attIndexFile')}`, data: enc.encode(lines.join('\r\n') + '\r\n') });
    reportExported(handOver(new Blob([Zip.build(files)], { type: 'application/zip' }), reportName('zip'), t('dossierDone')(files.length - (lines.length ? 2 : 1))));
  }
  async function exportHtml() {
    reportExported(handOver(new Blob([await exportReportHtml()], { type: 'text/html;charset=utf-8' }), reportName('html'), t('toastHtml')));
  }
  async function shareReport() {
    const html = await exportReportHtml();
    if (NATIVE) return reportExported(nativeShareFile(new Blob([html], { type: 'text/html' }), reportName('html'), Report.documentTitle(state)).catch((e) => { toast(t('aiError')(e.message || e)); return false; }));
    const file = new File([html], reportName('html'), { type: 'text/html' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: Report.documentTitle(state) }); reportExported(true); } catch (e) { /* cancelled */ }
    } else exportHtml();
  }
  function exportProfile() {
    download(new Blob([JSON.stringify(AppCore.makeProfile(state), null, 1)], { type: 'application/json' }), `${t('profileFile')}_${AppCore.slug(state.brand && state.brand.name) || 'agenzia'}.valesta-profile.json`);
  }
  function applyProfileObject(obj) {
    if (!AppCore.isProfile(obj)) return toast(t('invalidProfile'));
    const label = String(obj.name || obj.brand.name || 'Profile').slice(0, 80);
    const id = newProfileId();
    if (!wear(obj, id)) return;
    // An imported profile joins the library (validated copy: only safe logos and images).
    putProfile({ id, label, profile: Object.assign(AppCore.makeProfile(state), { name: label }) }).then(() => { if (step === 'style') renderTab(); }).catch(() => null);
  }
  function importProfile(file) {
    const rd = new FileReader();
    rd.onload = () => { let obj; try { obj = JSON.parse(rd.result); } catch (e) { obj = null; } applyProfileObject(obj); };
    rd.readAsText(file);
  }
  let printTitle = null;
  // While the PDF is made a photo that its frame cuts is drawn whole, behind the frame: the web views and the browsers of 2025 and before put
  // in the file the part in sight without the compression of the photo, up to seven times as heavy.
  function wholePhotos(on) {
    for (const img of $$('#report .photo-grid img, #report img.cover-photo')) {
      img.removeAttribute('style');
      if (!on || !img.naturalWidth) continue;
      const box = img.parentElement.getBoundingClientRect();
      const wide = (img.naturalWidth / img.naturalHeight) / (box.width / box.height);
      if (!wide || !isFinite(wide)) continue;
      const [x, y] = getComputedStyle(img).objectPosition.split(' ').map(parseFloat);
      const [w, h] = [100 * Math.max(1, wide), 100 * Math.max(1, 1 / wide)];
      img.style.cssText = `position:relative;object-fit:fill;max-width:none;width:${w}%;height:${h}%;left:${(100 - w) * x / 100}%;top:${(100 - h) * y / 100}%`;
    }
  }
  // The menu of a browser waits for nobody. A picture of a map that comes in the middle of a print leaves the sheets of Safari white: one that is still on
  // its way is not in this print, and then it is in its place again. (A drawing does not say if its picture is there: another picture with its address does.)
  const away = [];
  function leaveOut() {
    $$('#report image[href^="https:"]').forEach((x) => {
      if (picture(x.getAttribute('href')).complete) return;
      const place = document.createComment('');
      x.replaceWith(place);
      away.push(() => place.replaceWith(x));
    });
  }
  function beforePrint(e) {
    onPress = false;
    if (drawing) drawNow(); // what has just been typed: not in the middle of the print
    if (ctxTab !== 'preview') setCtx('preview');
    // A print takes the pages as they are in this moment: in the middle of the fade of the panel the sheets would be pale, and moved.
    for (let x = $('#report'); x; x = x.parentElement) if (x.getAnimations) x.getAnimations().forEach((a) => a.finish());
    if (printTitle == null) { printTitle = document.title; document.title = reportName('pdf').replace(/\.pdf$/, ''); }
    document.body.classList.add('printing');
    atFullSize(fitAndCheck);
    if (/^Apple/.test(navigator.vendor)) leaveOut();
    const rep = $('#report');
    rep.classList.remove('spread');
    rep.style.setProperty('--zoom', 1);
    wholePhotos(true);
    onPress = !!e; // the browser has begun
  }
  function afterPrint() {
    onPress = false;
    if (printTitle != null) { document.title = printTitle; printTitle = null; }
    document.body.classList.remove('printing');
    wholePhotos(false);
    applyZoom();
    away.splice(0).forEach((back) => back());
    if (pvStale) renderPreview(); // what came in the meantime
  }
  // In the Windows app the window writes the PDF by itself: the person says only where.
  async function writePdf() {
    if (isFiling() || !await whereTo(() => FILES.choose(reportName('pdf')))) return;
    filing = Date.now();
    toast(t('pdfMaking'), null, 60000);
    beforePrint();
    let name = '';
    try { name = await FILES.write(); } catch (e) { /* no file: the message says it */ }
    afterPrint();
    filing = 0;
    reportExported(!!name);
    if (name) toast(t('nativeSaved')(name), [[t('bOpen'), () => FILES.open()]]);
    else toast(t('pdfLocked'), null, 9000);
  }
  // In the Android app the page becomes a PDF without the print window: on a phone that never printed, that window has no button until a
  // printer is chosen. Then the person says where the file goes, as iOS asks. The print window stays for an Android that makes no PDF.
  const MAKING = 180000; // after this time a PDF that never came stops nothing
  let making = 0;
  async function phonePdf(printer) {
    if (Date.now() - making < MAKING) return toast(t('pdfMaking'), null, MAKING);
    making = Date.now();
    const name = reportName('pdf');
    let path = '';
    const say = () => toast(t('pdfMaking'), null, MAKING);
    say();
    try {
      if (!await sheetsReady()) return;
      say(); // again: a question on the pages can have come between
      beforePrint();
      try { ({ path } = await printer.pdf({ name: name.replace(/\.pdf$/, '') })); } catch (e) { /* the print window, below */ }
      afterPrint();
    } finally {
      making = 0;
      $('#toast').classList.remove('show');
    }
    if (path) return handPdf(path, name);
    if (await sayHow('pdfPrinter')) printWindow(printer);
  }
  // Who goes back from the window of the system finds the question again.
  async function handPdf(path, name) {
    const send = () => nativeShare(path, Report.documentTitle(state)).catch((e) => { toast(t('aiError')(e.message || e)); return null; });
    const save = () => nativeSave(path, name, 'application/pdf').catch((e) => { toast(t('aiError')(e.message || e)); return null; });
    for (let done = false; done === false;) {
      const to = await askChoice(t('pdfReadyT'), t('pdfReady'), [['share', t('pbShare')], ['save', t('bSave'), true]]);
      if (!to) return;
      done = await (to === 'save' ? save() : send());
      if (done) reportExported(true);
      if (done && to === 'save') toast(t('nativeSaved')(name), [[t('pbShare'), send]]);
    }
  }
  // The print window hides the page: what to choose in it is said before.
  const sayHow = async (key) => await askChoice(t('bPdf'), t(key), [['go', t('mtGoOn'), true]]) === 'go';
  function printWindow(printer) {
    if (!printer || typeof printer.print !== 'function') { toast(t('nativePrintNo')); shareReport(); return; }
    beforePrint();
    printer.print({ name: reportName('pdf').replace(/\.pdf$/, '') }).catch(() => shareReport()).finally(() => setTimeout(afterPrint, 600));
  }
  // The pages are complete, and the person knows of a text that does not fit in its page.
  let readying = false;
  async function sheetsReady() {
    if (readying) return false; // the first one goes on
    readying = true;
    try { await pagesReady(); await picturesReady(); } finally { readying = false; }
    const over = atFullSize(fitAndCheck);
    if (!over.length) return true;
    const what = await askChoice(t('ovT'), t('confirmOverflow')(over.join(', ')), [['go', t('ovGo')], ['see', t('ovSee'), true]]);
    if (what === 'see') { setView('preview'); showPage($(`#report .page[data-page="${over[0]}"]`)); }
    return what === 'go';
  }
  async function printPdf() {
    if (isFiling()) return;
    const printer = NATIVE && nativePlugin('ValestaPrint');
    if (printer && printer.pdf) return phonePdf(printer);
    const how = window.ValestaMobile.apple() ? 'mtPdfIos' : window.ValestaMobile.android() ? 'pdfPrinter' : '';
    const hint = () => { if (!NATIVE && !FILES && !how) toast(t('toastPrint'), null, 7000); };
    hint();
    if (!await sheetsReady()) return;
    if (FILES) return writePdf();
    if (NATIVE) return printWindow(printer);
    if (how && !await sayHow(how)) return;
    if (!toastBox().classList.contains('show')) hint(); // the message of a wait has taken its place
    onPaper();
  }
  function onPaper() {
    readying = true; // until the window is open: Ctrl+P once more is not another print
    beforePrint();
    setTimeout(() => { try { window.print(); } finally { readying = false; } }, 80);
  }
  function openProject(file) {
    const rd = new FileReader();
    rd.onload = () => {
      let obj;
      try { obj = JSON.parse(rd.result); } catch (e) { obj = null; }
      if (AppCore.isProfile(obj)) return applyProfileObject(obj);
      const v = AppCore.validateState(obj, DEFAULT_STATE);
      if (!v.ok) return toast(t('invalidProject'));
      return openFile(v.state, file.name);
    };
    rd.readAsText(file);
  }
  // A file does not take the place of another version of the same valuation without asking. An example or a new valuation in which
  // nobody has written is no version: only the archive can have one.
  async function openFile(st, name) {
    await replaced;
    const id = AppCore.ensureId(st);
    const rec = id === state.meta.id && !bare ? recordOf(AppCore.clone(state), null, editedAt, held) : storeOk ? await ValestaStore.get(id).catch(() => null) : null;
    const old = rec && AppCore.validateState(rec.state, DEFAULT_STATE);
    if (old && old.ok && !Sync.same(old.state, st)) {
      const answer = await askChoice(t('fileT'), t('fileLead')(rec.title, fmtDate(rec.updated)), [['replace', t('fileReplace')], ['copy', t('fileCopy'), true]]);
      if (!answer) return;
      if (answer === 'copy') delete st.meta.id;
    }
    await replaceOpen(() => {
      setPlace(viewOf(st));
      loadState(st, { msg: t('toastOpened')(st.subject.address || name), link: rec && st.meta.id === id ? rec.link : null });
      $('#main').scrollTop = 0;
    });
  }

  // ---------- images ----------
  function loadImage(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => resolve({ img, url });
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error(file.name)); };
      img.src = url;
    });
  }
  async function compressImage(file, maxSide, quality, png) {
    const { img, url } = await loadImage(file);
    const r = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * r));
    const h = Math.max(1, Math.round(img.naturalHeight * r));
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    if (!png) { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); }
    g.drawImage(img, 0, 0, w, h);
    URL.revokeObjectURL(url);
    return c.toDataURL(png ? 'image/png' : 'image/jpeg', quality);
  }
  async function addLogo(file) {
    if (!file) return;
    if (logoTarget === 'coverImage') {
      let img;
      try { img = await compressImage(file, 2200, 0.86, false); } catch (e) { img = null; }
      if (!AppCore.isSafeImage(img)) return toast(t('invalidImage'));
      state.design = Object.assign({}, state.design, { coverImage: img });
      if (['gradient', 'solid', 'blueprint', 'minimal'].includes(state.design.coverStyle)) state.design.coverStyle = 'fullbleed';
      toast(t('coverImgDone'));
      return changed(true);
    }
    if (logoTarget === 'signature') {
      let sig;
      try { sig = await compressImage(file, 900, 0.92, true); } catch (e) { sig = null; }
      if (!AppCore.isSafeImage(sig)) return toast(t('invalidImage'));
      state.meta.advisor = Object.assign({}, state.meta.advisor || {}, { signature: sig });
      return changed(true);
    }
    let data;
    try {
      if (file.type === 'image/svg+xml' || /\.svg$/i.test(file.name)) {
        data = await new Promise((resolve, reject) => { const rd = new FileReader(); rd.onload = () => resolve(rd.result); rd.onerror = reject; rd.readAsDataURL(file); });
        if (!/^data:image\/svg\+xml;base64,/.test(data)) data = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(await file.text())));
      } else data = await compressImage(file, 1400, 0.92, true);
    } catch (e) { data = null; }
    if (!AppCore.isSafeLogo(data)) return toast(t('invalidImage'));
    state.brand[logoTarget] = data;
    if (state.brand.logoMode !== 'custom') state.brand.logoMode = 'custom';
    changed(true);
  }

  // ---------- archive (IndexedDB) ----------
  const fmtDate = (iso) => { try { return new Date(iso).toLocaleString(I18N.LOCALE[uiLang] || 'en-GB', { dateStyle: 'medium', timeStyle: 'short' }); } catch (e) { return iso || ''; } };
  function closeDialog() { const d = $('#dlg'); if (d.open && d.close) d.close(); else d.removeAttribute('open'); }
  // Loads a valuation of the archive in place of the open one (saved first), on the screen `v` or where it opens; null when it
  // cannot be read.
  const archiveLoad = (id, v) => replaceOpen(async () => {
    const rec = storeOk ? await ValestaStore.get(id).catch(() => null) : null;
    const x = rec && AppCore.validateState(rec.state, DEFAULT_STATE);
    if (!x || !x.ok) return null;
    setPlace(v || viewOf(x.state));
    loadState(x.state, { at: Date.parse(rec.updated), link: rec.link });
    return rec;
  });
  // v: the screen where it opens; without it, the way in which the person works.
  async function archiveOpen(id, v) {
    if (id === state.meta.id) { // it is in memory: on from where it is
      closeDialog();
      if (v) showView(v); else if (way === 'steps') goStep(step); else goQuick(viewOf(state).part);
      return true;
    }
    const rec = await archiveLoad(id, v);
    if (!rec) { toast(t('archUnavailable')); return false; }
    closeDialog();
    toast(t('toastOpened')(rec.title));
    $('#main').scrollTop = 0;
    return true;
  }
  const archiveDuplicate = (id) => replaceOpen(async () => {
    const rec = id === state.meta.id ? { state: AppCore.clone(state) } : await ValestaStore.get(id).catch(() => null);
    const v = rec && AppCore.validateState(rec.state, DEFAULT_STATE);
    if (!v || !v.ok) return;
    delete v.state.meta.id;
    delete v.state.meta.copy;
    closeDialog();
    setPlace(viewOf(v.state));
    loadState(v.state, { msg: t('toastDup') });
    $('#main').scrollTop = 0;
    await saveNow();
  });
  const homeAgain = debounce(() => { if (screen === 'home') HOME.refresh(); }, 400); // the link wrote in the archive
  // The archive for the link: the valuations that are not on the screen. link: what is agreed with a computer (mobile.js).
  const linkArchive = {
    list: () => (storeOk ? saveRest().then(() => ValestaStore.list(HOME.describe)) : Promise.resolve([])),
    async get(id) {
      const rec = storeOk ? await ValestaStore.get(id) : null;
      const v = rec && AppCore.validateState(rec.state, DEFAULT_STATE);
      return v && v.ok ? { state: v.state, updated: Date.parse(rec.updated) || 0, link: rec.link } : null;
    },
    // In one step: a valuation that is opened in the meantime is read before or after, whole.
    put(st, link) {
      const x = validated(st);
      const rec = recordOf(x, MCA.compute(x).total, Date.now());
      return ValestaStore.change(rec.id, (old) => Object.assign(rec, { link: Object.assign({}, old && old.link, link) })).then(homeAgain);
    },
    mark: (id, link) => ValestaStore.change(id, (rec) => rec && Object.assign(rec, { link: Object.assign({}, rec.link, link) })).then(homeAgain),
    // A copy of a valuation before two versions of it are joined.
    copy(st) {
      const x = Sync.copy(st);
      delete x.meta.id;
      x.meta.copy = t('cfCopy')(fmtDate(new Date().toISOString()));
      return ValestaStore.put(recordOf(x, MCA.compute(x).total, Date.now()));
    },
  };
  // The open valuation can be deleted too: the example takes its place in the memory, and nothing brings it back at the next start.
  async function archiveDelete(id) {
    if (await askChoice(t('profDel'), t('confirmArchDel')(HOME.title(id)), [['no', t('cancel')], ['yes', t('profDel'), 'danger']]) !== 'yes') return;
    if (id === state.meta.id) await replaceOpen(() => loadState(example(), { fresh: true }));
    await forget(id);
    HOME.drop(id);
    HOME.refresh();
  }

  // ---------- live link with the Valesta MCP server (app served by it on localhost) ----------
  // LIVE.synced: the valuation as this window and the server had it together the last time. What changed since then on the two
  // sides is joined (sync.js); where both changed the same field, the person who writes here is right. The archive keeps it too, with
  // the valuation and without its pictures (held.mcp): so what was done here while the server was closed, and there while this page
  // was, is joined at the next start.
  function agree(st) {
    LIVE.synced = st;
    if (st.meta.id === state.meta.id) held = Object.assign({}, held, { mcp: { base: Sync.slim(st, LIVE.names).state, at: Date.now() } });
  }
  function joinLive(base, mine, theirs, prefer) {
    const next = Sync.merge(base, mine, theirs, { prefer }).state;
    // A proposal that grew while the person was deciding it is still to review.
    const log = (st, id) => ((st && st.aiLog) || []).find((e) => e.id === id);
    next.aiLog = (next.aiLog || []).map((e) => { const s = log(theirs, e.id), b = log(base, e.id); return s && b && s.status === 'open' && !Sync.same(s.changes, b.changes) ? s : e; });
    return next;
  }
  // own: this valuation as this browser has it, { state, link, updated }. Without a version that both had, the newer one is right.
  function joinKept(own, theirs, updated) {
    if (!own || Sync.same(own.state, theirs)) return theirs;
    const base = own.link && own.link.mcp && own.link.mcp.base;
    const a = Sync.slim(own.state, LIVE.names), b = Sync.slim(theirs, LIVE.names);
    return Sync.fat(joinLive(base || null, a.state, b.state, base || own.updated >= updated ? 'mine' : 'theirs'), (k) => a.assets.get(k) || b.assets.get(k));
  }
  async function liveDetect() {
    if (!/^https?:$/.test(location.protocol) || !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) return;
    try {
      const r = await fetch('api/version', { cache: 'no-store' });
      if (!r.ok) return;
      const v = await r.json();
      if (!v || v.app !== 'valesta') return;
      LIVE.on = true;
      $('#live-badge').hidden = false;
      if (v.version > 0) await livePull(true); else await livePush();
      LIVE.timer = setInterval(livePoll, 1500);
    } catch (e) { /* not served by the MCP server */ }
  }
  async function livePoll() {
    if (!LIVE.on || LIVE.busy) return;
    try {
      const r = await fetch('api/version', { cache: 'no-store' });
      const v = await r.json();
      if (LIVE.failures >= 3) { $('#live-badge').hidden = false; }
      const back = LIVE.failures > 0;
      LIVE.failures = 0;
      if (v.version !== LIVE.version && !LIVE.pushTimer) await livePull(false); else if (back) liveSchedulePush(); // what was written in the meantime
    } catch (e) {
      LIVE.failures++;
      if (LIVE.failures === 3) { $('#live-badge').hidden = true; toast(t('liveLost')); }
    }
  }
  async function livePull(initial) {
    LIVE.busy = true;
    try {
      if (!initial) await quiet();
      const r = await fetch('api/project', { cache: 'no-store' });
      const data = await r.json();
      const v = data && AppCore.validateState(data.state, DEFAULT_STATE);
      if (!v || !v.ok) return;
      const base = LIVE.synced;
      const id = v.state.meta.id;
      const theirs = Sync.copy(v.state);
      LIVE.version = data.version;
      if (!base || base.meta.id !== id || id !== state.meta.id) {
        // The first time, or another valuation: opened by the assistant, it takes the place of the open one, which stays in the archive.
        const kept = id === state.meta.id ? null : await linkArchive.get(id);
        await replaceOpen(() => {
          const own = id === state.meta.id ? { state, link: held, updated: editedAt } : kept;
          if (screen === 'home') setPlace({ screen: 'step', step: 'identity' }); // what the assistant works on is shown
          loadState(joinKept(own, v.state, data.updated || 0), { link: own && own.link, msg: initial || (own && own.state === state) ? '' : t('liveUpdated') });
          agree(theirs);
        });
        return liveSchedulePush();
      }
      if (!data.logged) { // an older server does not write the AI log
        const prop = AIReview.fromExternal(base, v.state, { provider: 'MCP', summary: t('mcpProposal') });
        if (prop) v.state.aiLog = (v.state.aiLog || []).concat([prop]);
      }
      const next = joinLive(base, state, v.state, 'mine');
      const ai = !Sync.same(v.state.aiLog || [], base.aiLog || []);
      settleHistory();
      hist.undo.push(snap());
      hist.redo = [];
      agree(theirs);
      adopt(next);
      if (ai) toast(t('liveUpdated'));
      liveSchedulePush();
    } finally { LIVE.busy = false; }
  }
  function liveSchedulePush() {
    if (!LIVE.on) return;
    clearTimeout(LIVE.pushTimer);
    LIVE.pushTimer = setTimeout(() => { LIVE.pushTimer = null; livePush(); }, 600);
  }
  // Sends the valuation when the server has another one. What is typed during the sending goes with the next one.
  async function livePush() {
    if (LIVE.busy) return liveSchedulePush();
    if (LIVE.synced && !Sync.diff(LIVE.synced, state).length) return;
    LIVE.busy = true;
    let late = false;
    try {
      const sent = Sync.copy(state);
      const r = await fetch('api/project', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ base: LIVE.version, state: sent }) });
      const d = await r.json().catch(() => null);
      late = r.status === 409;
      if (r.ok && d && d.version) { LIVE.version = d.version; agree(sent); if (!unsaved) saveNow(); }
    } catch (e) { /* offline: the next change tries again */ } finally { LIVE.busy = false; }
    if (late) await livePull(false).catch(() => null);
  }

  // ---------- API for the assistant module ----------
  // A change that comes from outside the fields (the assistant, the answer of a chat): beginChange keeps what was there for Undo.
  function beginChange() {
    settleHistory();
    const sn = snap();
    hist.undo.push(sn);
    if (hist.undo.length > 80) hist.undo.shift();
    hist.redo = [];
    return sn;
  }
  function commitChange() { written(); afterRestore(); }
  function exposeApi() {
    window.Valesta = {
      get state() { return state; }, get result() { return numbers(); }, t, uiLang: () => uiLang, reportLang: () => RL(), toast, esc, compressImage, version: VERSION,
      snapshot: snap,
      beginChange, commitChange,
      restore: (sn) => { settleHistory(); hist.undo.push(snap()); hist.redo = []; restoreSnap(sn); afterRestore(); },
      openTab: (tab) => { const x = Workflow.stepForTab(tab); if (x) goStep(x); },
      openStep: (x) => goStep(x),
      setView,
      aiProposal,
    };
  }

  // ---------- init ----------
  function bindGlobal() {
    document.addEventListener('click', (e) => {
      if (!e.target.closest('#pop') && !e.target.closest('[data-action^="pop-"]')) closePop();
      if (e.target === $('#palette')) return closePalette();
      const pi = e.target.closest('[data-pi]');
      if (pi) return runCmd(palItems[+pi.dataset.pi]);
      const sb = e.target.closest('[data-step]');
      if (sb) { e.preventDefault(); return takeWay('steps', sb.dataset.step); }
      const pb = e.target.closest('[data-phase]');
      if (pb) {
        const ph = Workflow.PHASES.find((p) => p.id === pb.dataset.phase);
        const next = ph && (ph.steps.find((x) => flow && flow.byStep[x].status !== 'ok') || ph.steps[0]);
        return next && takeWay('steps', next);
      }
      const cb = e.target.closest('[data-ctx]');
      if (cb) { if (cb.dataset.ctx === 'ai' && window.ValestaAI) return window.ValestaAI.open(); return setCtx(cb.dataset.ctx); }
      const tb = e.target.closest('[data-tab]');
      if (tb) { e.preventDefault(); return goStep(tb.dataset.tab); }
      if (e.target.closest('[data-action]')) return onAction(e);
      if (!e.target.closest('#menu')) closeMenu();
    });
    const body = $('#tab-body');
    body.addEventListener('input', onField);
    body.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target && e.target.id === 'geo-coord') { e.preventDefault(); applyCoord(); } });
    body.addEventListener('keydown', onStyleTabsKey);
    body.addEventListener('change', (e) => { if (e.target.matches('select, input[type=checkbox], input[type=date], input[type=color]')) onField(e); else if (e.target.dataset.bind === 'subject.municipality') settleTown(); });
    const onUi = (e) => {
      const el = e.target;
      if (el.dataset && el.dataset.chk) {
        const r = (state.checks || []).find((x) => x.topic === el.dataset.chk);
        if (r && ['source', 'date'].includes(el.dataset.field)) { r[el.dataset.field] = el.value; changed(false); }
        return;
      }
      if (!el.id) return;
      if (el.id === 'home-q' && e.type === 'input') return HOME.search(el.value);
      if (el.id === 'q-find' && e.type === 'input') return QUICK.search(el.value);
      if (el.id === 'q-country' && e.type === 'change') return putCountry(el.value);
      if (el.id === 'dlv-lang' && e.type === 'change') return reportIn(el.value);
      if (el.id === 'geo-crs' && e.type === 'change') { geoUi.crs = el.value; return syncMap(); }
      if (el.id === 'map-base' && e.type === 'change') {
        if (el.value === 'custom' && !Maps.custom(readJson(TILES_KEY) || {})) { geoUi.panel = 'tiles'; return paintGeo(true); }
        state.map = Object.assign({}, state.map, { base: el.value });
        changed(true);
      }
    };
    body.addEventListener('input', onUi);
    body.addEventListener('change', onUi);
    $('#pal-input').addEventListener('input', (e) => renderPal(e.target.value));
    // A screen change has moved once: the class goes, so a later redraw does not move again.
    body.addEventListener('animationend', (e) => { if (e.target === body) body.classList.remove('entering'); });
    // Where the preview is, kept on the device (used when "follow the step" is off).
    const pvSc = $('#pv-scroll');
    if (pvSc) pvSc.addEventListener('scroll', debounce(() => { pvPrefs.top = Math.round(pvSc.scrollTop); savePv(); }, 400), { passive: true });
    body.addEventListener('toggle', (e) => {
      const d = e.target;
      if (d.dataset && d.dataset.fold) folds.set(d.dataset.fold, d.open);
    }, true);
    $('#file-open').addEventListener('change', (e) => { if (e.target.files[0]) openProject(e.target.files[0]); e.target.value = ''; });
    $('#file-logo').addEventListener('change', (e) => { addLogo(e.target.files[0]); e.target.value = ''; });
    $('#file-att').addEventListener('change', (e) => { addAttachments(e.target.files).catch(() => toast(t('attError'))); e.target.value = ''; });
    $('#file-profile').addEventListener('change', (e) => { if (e.target.files[0]) importProfile(e.target.files[0]); e.target.value = ''; });
    $('#dlg').addEventListener('click', (e) => { if (e.target === e.currentTarget) closeDialog(); });
    ['dragenter', 'dragover'].forEach((ev) => document.addEventListener(ev, (e) => {
      if (!e.dataTransfer || !Array.from(e.dataTransfer.types || []).includes('Files')) return;
      e.preventDefault();
      const dz = $('#dropzone'); if (dz) dz.classList.add('over');
    }));
    ['dragleave', 'drop'].forEach((ev) => document.addEventListener(ev, () => { const dz = $('#dropzone'); if (dz) dz.classList.remove('over'); }));
    document.addEventListener('drop', (e) => {
      if (!e.dataTransfer || !e.dataTransfer.files.length) return;
      e.preventDefault();
      const f = e.dataTransfer.files;
      if (f.length === 1 && /\.json$/i.test(f[0].name)) return openProject(f[0]);
      if (inCase()) PHOTOS.add(f);
    });
    window.addEventListener('beforeprint', beforePrint);
    window.addEventListener('afterprint', afterPrint);
    // Who touches the page or writes in it is not in front of the window of the print any more, also when the browser has not said so.
    ['pointerdown', 'keydown'].forEach((x) => window.addEventListener(x, () => { if (onPress) afterPrint(); }, true));
    // The keyboard of a phone that comes or goes changes only the height: a list stays, in its new place. In a page of another width it closes.
    let wide = window.innerWidth;
    window.addEventListener('resize', debounce(() => {
      if (window.innerWidth === wide && !$('#pop').hidden && placePop.at.isConnected) placePop(); else closePop();
      wide = window.innerWidth;
      applyZoom(true);
    }, 120));
    window.addEventListener('resize', () => { if (pvStale) showPages(); }); // the panel is back beside the steps
    window.addEventListener('valesta-letters', redraw); // the person has changed the size of the letters of the iPhone (layout.js)
    if (window.visualViewport) for (const ev of ['resize', 'scroll']) window.visualViewport.addEventListener(ev, roomForPal);
    // The page goes behind another one, or is closed: what has just been typed is saved now.
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') saveRest(); });
    const amount = (e, show) => {
      const el = e.target;
      if (!el.matches || !el.matches('input[data-kind="amount"]') || el.closest('.invalid')) return false;
      const v = show(get(el.dataset.bind));
      if (el.value === v) return false;
      el.value = v;
      return true;
    };
    // An amount is chosen whole when one comes in it. In Safari the end of the same click would leave the cursor in it, and the digits
    // of before would stay in front of the new ones.
    let come = null;
    document.addEventListener('focusin', (e) => { come = amount(e, (v) => fmtIn(v, 2)) ? e.target : null; if (come) come.select(); });
    document.addEventListener('mouseup', (e) => { if (come && e.target === come) e.preventDefault(); });
    document.addEventListener('click', (e) => { if (e.target === come && come.selectionStart === come.selectionEnd) come.select(); come = null; });
    document.addEventListener('focusout', (e) => { amount(e, fmtAmount); fieldLeft(e.target); });
    // The menu of the right button (on a Mac also with Control) can keep the end of the click for itself: only the first button holds.
    document.addEventListener('pointerdown', (e) => { down = true; pressed = !e.button && !e.ctrlKey && !!e.target.closest('button, a, summary, [data-action]'); }, true);
    ['pointerup', 'pointercancel', 'dragstart'].forEach((k) => document.addEventListener(k, () => { setTimeout(() => { down = pressed = false; }); }, true)); // Safari says nothing more after a drag
    // Undo inside a field of one line is that of Valesta, a step for each field: the list of the browser holds single keys, and
    // writes them again over an amount that meanwhile has its thousands or has lost them. Also from the menu of the right button.
    const oneLine = (el) => !!el.matches && el.matches('input[data-bind], select[data-bind]') && !el.closest('dialog');
    document.addEventListener('beforeinput', (e) => {
      if (!/^history(Undo|Redo)$/.test(e.inputType) || !oneLine(e.target)) return;
      e.preventDefault();
      if (e.inputType === 'historyUndo') undo(); else redo();
    });
    document.addEventListener('keydown', (e) => {
      const mod = e.ctrlKey || e.metaKey;
      const typing = e.target.closest && e.target.closest('input, textarea, select, [contenteditable="true"]');
      if (mod && e.key.toLowerCase() === 's') { e.preventDefault(); saveProject(); }
      if (mod && e.key.toLowerCase() === 'p' && !e.shiftKey && !e.altKey && !NATIVE && !GUEST && inCase()) { e.preventDefault(); sheetsReady().then((ok) => { if (ok) onPaper(); }); }
      const ours = mod && (!typing || oneLine(typing));
      if (ours && e.key.toLowerCase() === 'z' && !e.shiftKey) { e.preventDefault(); undo(); }
      if (ours && (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey))) { e.preventDefault(); redo(); }
      if (mod && e.key.toLowerCase() === 'k') { e.preventDefault(); return $('#palette').hidden ? openPalette() : closePalette(); }
      if (e.key === '/' && !typing && $('#palette').hidden) { e.preventDefault(); return openPalette(); }
      if (!$('#palette').hidden) {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault();
          if (!palItems.length) return;
          palIdx = (palIdx + (e.key === 'ArrowDown' ? 1 : -1) + palItems.length) % palItems.length;
          paintPal();
          const on = $('.pi.on');
          if (on) on.scrollIntoView({ block: 'nearest' });
          return;
        }
        if (e.key === 'Enter') { e.preventDefault(); return runCmd(palItems[palIdx]); }
        if (e.key === 'Escape') { e.preventDefault(); return closePalette(); }
        return;
      }
      if (!$('#pop').hidden && onPopKey(e)) return;
      if (e.key === 'Escape') {
        closeMenu();
        if (!$('#pop').hidden) return leavePop();
        if (document.body.classList.contains('pv-full')) return setFullPreview(false);
        if (drawerMode()) closeCtx();
      }
    });
  }

  // ---------- start ----------
  // The valuation to open: the one of the screen where the page is loaded again, else the last one of this device, else its copy.
  async function lastState(id) {
    for (const x of [id, lastId()]) {
      const rec = storeOk && x ? await ValestaStore.get(x).catch(() => null) : null;
      const v = AppCore.validateState(rec && rec.state, DEFAULT_STATE);
      if (v.ok) { editedAt = Date.parse(rec.updated) || editedAt; held = rec.link || null; return v.state; }
    }
    return AppCore.validateState(AppCore.loadLocal(storage(), STORE_KEY), DEFAULT_STATE).state;
  }
  // The app begins with the first screen. A page loaded again shows the screen that it had (was); the example and a new valuation
  // without a word in it are not in the archive: another one like it.
  async function firstPlace(was) {
    const own = !!state && !AppCore.isExample(state);
    try { way = localStorage.getItem(WAY_KEY) || (own ? 'steps' : 'quick'); } catch (e) { /* the short path */ }
    if (!state) { state = example(); bare = true; }
    if (!own) await HOME.load(); // are there other valuations on this device?
    if (!was || !['step', 'visit', 'quick'].includes(was.screen)) return;
    if (was.id !== state.meta.id) {
      if (AppCore.isExampleId(was.id)) state = example(); else if (was.fresh) state = emptyValuation(was.id); else return;
      bare = true;
      held = null;
    }
    setPlace(was);
  }

  async function init() {
    storeOk = !GUEST && !!window.ValestaStore && await window.ValestaStore.available();
    Maps.setAllowed(!!readJson(MAPS_KEY));
    if (!GUEST) await loadProfiles();
    if (NATIVE) document.body.classList.add('native');
    if (GUEST) document.body.classList.add('guest');
    // The language of the app: the one chosen, else the browser's. The browser's is not stored, so the app keeps
    // following the browser until the user chooses.
    let ul;
    try { ul = localStorage.getItem(UILANG_KEY); } catch (e) { ul = null; }
    uiLang = AppCore.uiLangFor(ul, [].concat(navigator.languages || [], navigator.language || []));
    HOME.mount({
      t, ic, state: () => state, result: () => res, untouched: () => bare, record, ui: () => uiLang, langName, money: moneyOf, date: fmtDate, chip: LINK.chip, archive: () => storeOk, phone: () => LINK.label, phoneHow: () => LINK.how, web: WEB,
      saveRest, draw: renderTab, pressing, outside: servicesOn, toolNote, paper: () => LETTERS.paper,
    });
    QUICK.mount({
      t, ic, state: () => state, result: () => res, flow: () => flow, category, ui: () => uiLang, label: L3, phone: linkLabel, N, cur: CURS, get, money: EUR, perM2: PM2, whole, pct: PC, soft: I18N.soft, short: shortMoney, loanNote, langName, toolNote,
      letters: () => LETTERS.page, screen: () => screen, drawResult, go: goQuick, take: (n) => takeWay('quick', n), steps: (id) => takeWay('steps', id), detour: goStep, setType: putType, draw: renderTab, changed, toast,
      fields: { card, fText, fNum, fSel, fDate, triRow, fmtIn, fmtAmount, conditionOpts, floorOpts, orientOpts, sourceOpts, energyOpts: ENERGY },
    });
    if (GUEST) { state = AppCore.blankState(DEFAULT_STATE); state.meta.reportLang = uiLang; screen = 'link'; } else {
      const was = trail.last();
      state = await lastState(was && was.id);
      if (state) recompute(); // for its record in the archive
      await firstPlace(was);
    }
    AppCore.ensureId(state);
    selComp = state.comparables[0] && state.comparables[0].id;
    recompute();
    hist.last = snap();
    exposeApi();
    bindGlobal();
    // Help menu: the optional invitation to support the project and the feedback form (support.js).
    if (window.ValestaSupport && !GUEST) {
      window.ValestaSupport.mount({ t, esc, ic, closeDialog, lang: () => uiLang, native: NATIVE && typeof CAP.getPlatform === 'function' ? CAP.getPlatform() : '',
        version: () => { const bi = window.VALESTA_BUILD; return `Valesta ${VERSION}${bi && bi.commit ? ` (${bi.commit}${bi.dirty ? '+' : ''})` : ''}`; } });
    }
    window.ValestaShell = {
      showAI: () => setCtx('ai', true),
      hideAI: () => { if (ctxTab === 'ai') setCtx('preview'); if (drawerMode()) closeCtx(); },
      aiVisible: () => ctxTab === 'ai' && (!drawerMode() || $('#ctx').classList.contains('open')),
    };
    PASTE.mount({
      t, ic, state: () => sheet || state, ui: () => uiLang, native: NATIVE, closeDialog, pathName: (path) => pathLabel({ path }), changeLine, compLine, valueText, tryAnswer, useAnswer,
      settings: () => window.ValestaAI.settings(),
      // The list of the apps of the phone: the chat is one of them.
      canShare: () => (NATIVE ? !!nativePlugin('Share') : !!navigator.share && window.Pointer.finger()),
      shareText: (text) => (NATIVE ? nativePlugin('Share').share({ text, dialogTitle: t('pbShare') }) : navigator.share({ text })).then(() => true, (e) => /abort|cancel/i.test(`${e && e.name} ${e && e.message}`)),
    });
    PHOTOS.mount({
      t, plugin: nativePlugin, ic, langTag, toast, closeDialog, changed, state: () => state, lang: RL, category, compress: compressImage, addRoom: VISIT.addRoom,
      // A photo is in: on the screen and saved at once, without drawing the report.
      added: () => { recordHistory(); if (screen !== 'visit') setPlace({ screen: 'step', step: 'photos' }); renderTab(); touched(); },
    });
    PHOTOGRID.mount({ t, ic, card, toast, changed, closeStep, state: () => state, lang: RL, draw: renderTab });
    VISIT.mount({
      t, ic, N, langTag, soft: I18N.soft, toast, changed, state: () => state, lang: RL, category, title: titleOf, draw: renderTab, place: placeText, here: CAN_LOCATE ? locateMe : null, appWay: () => (window.ValestaMobile.on ? window.ValestaMobile.way() : ''), appCard: () => (window.ValestaMobile.on ? window.ValestaMobile.card() : ''),
      fields: { card, fNum, fSel, fDate, triRow, fArea, fmtIn, conditionOpts, floorOpts, orientOpts, energyOpts: ENERGY },
    });
    // A phone can close the page any time after it goes behind another one, without a word.
    document.addEventListener('visibilitychange', () => { if (document.hidden) saveRest(); else if (NATIVE) nativeTidy(); });
    LINK.mount({
      t, ic, toast, closeDialog, version: VERSION, plugin: nativePlugin, state: () => state, title: titleOf, edited: () => editedAt, settled: () => replaced, quiet, pressing, apply: applyRemote,
      lines: (list) => list.map((x) => `<li><span>${esc(x).replace(/Wi-Fi/g, '<span class="nowrap">$&</span>')}</span></li>`).join(''),
      pathName, valueText, put: putChange, inStep: inCase, openArchived: archiveOpen,
      open: (st) => { screen = 'visit'; loadState(validated(st)); },
      links: () => held || {},
      keep: (link) => { held = Object.assign({}, held, link); return saveNow().then(homeAgain); },
      archive: linkArchive,
    });
    renderChrome();
    WEB.mount({ t, toast, ui: () => uiLang, save: saveRest, changed: () => { if (screen === 'home') renderTab(); }, version: VERSION }, NATIVE ? CAP.getPlatform() : GUEST);
    renderTab();
    setCtx('preview');
    if (window.ValestaAI) window.ValestaAI.init();
    if (!GUEST) liveDetect().then(() => WEB.known(LIVE.on));
    $('#dlg').addEventListener('close', HOME.services); // the privacy window can have changed them
    $('#dlg').addEventListener('close', nameClosed);
    $('#dlg').addEventListener('close', () => { if ($('#dlg #toast')) toastBox(); }); // the message goes on without the window
    $('#dlg').addEventListener('submit', nameSubmit);
    trail.start();
    window.ValestaBack = trail.back; // the Back button of the Android app (MainActivity.java)
    if (NATIVE) { nativeOpened(); nativeTidy(); }
    window.__valesta = { get state() { return state; }, get result() { return numbers(); }, get fit() { return lastFit; }, get step() { return step; }, get part() { return part; }, get screen() { return screen; }, checkOverflow, fitAndCheck, nameOf: (path) => pathLabel({ path }), setView, setUiLang, undo, redo, buildReportHtml, goStep, goQuick, goVisit, goHome, goNew: () => goNew(), openPalette, phone: LINK };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
