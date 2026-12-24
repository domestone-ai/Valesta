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
/* ValestaQuick — the short path: three screens for a value and its report. The property; the comparables; the value and the PDF.
 * The data are the same as in the fourteen steps, which stay one click away: nothing here blocks, what is missing is said and a
 * button brings to it. The valuation belongs to editor.js, what a value needs is worked out by workflow.js. */
(function () {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = (s) => String(s === null || s === undefined ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const CARDS = 3; // the cards of the comparables shown at the start
  const SHOWN = 5; // the open checks shown under the value
  const COMMON = ['RES.APARTMENT', 'RES.DETACHED_HOUSE', 'RES.TERRACED_HOUSE', 'RES.VILLA', 'RET.HIGH_STREET_SHOP', 'OFF.OFFICE_UNIT', 'ACC.GARAGE', 'LND.BUILDABLE_RESIDENTIAL'];
  let ed = null; // the functions of the editor (mount)
  let t = (k) => k;
  let f = null; // the builders of the fields
  let find = null; // what is searched among the types; null while the list is closed
  let point = null; // the comparable chosen on the drawing of the value: its id
  const open = new Set(); // comparables with all their data in view
  const S = () => ed.state().subject;
  const comps = () => ed.state().comparables;
  const has = (v) => v !== null && v !== undefined && v !== '';
  const isHome = () => ['residential', 'hospitality'].includes(ed.category());
  const needs = () => Workflow.needs(ed.state(), ed.result());
  const needText = (x) => (x.n ? t('qkNeed').comps(x.n) : t('qkNeed')[x.key]);

  // ---------- 1. the property ----------
  const typeOf = () => (S().propertyType || {}).code || '';
  const typeIcon = (code) => ed.ic((Taxonomy.categoryOf(code) || {}).icon || 'home');
  const typeName = (code) => Taxonomy.typeLabel(code, ed.ui());
  function types() {
    const now = typeOf();
    const list = (now && !COMMON.includes(now) ? [now] : []).concat(COMMON);
    const chip = (code, i) => `<button type="button" class="q-type" role="radio" aria-checked="${code === now}" tabindex="${code === now || (!now && !i) ? 0 : -1}" data-action="q-type" data-key="${code}">${typeIcon(code)}<span>${esc(ed.soft(typeName(code)))}</span></button>`;
    return `<div class="q-types"><div class="q-chips" role="radiogroup" aria-label="${esc(t('idType'))}">${list.map(chip).join('')}</div>
      <button type="button" class="q-type q-other" data-action="q-types" aria-expanded="${find !== null}">${ed.ic('search')}<span>${esc(t('qkOther'))}</span></button></div>
      ${find === null ? '' : `<div class="q-finder"><input type="search" id="q-find" value="${esc(find)}" autocomplete="off" placeholder="${esc(asks())}" aria-label="${esc(t('qkFind'))}"><div id="q-found" aria-live="polite">${found()}</div></div>`}`;
  }
  // Its examples are there only where every language has the room for them: Safari cuts a long question without dots.
  const asks = () => (window.matchMedia('(min-width: 1000px)').matches && !document.documentElement.dataset.letters ? t('typePh') : t('typePh').replace(/\s*[:：].*$/, ''));
  const fold = (x) => String(x).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  // What the words describe first, then the types with those words in their name; without words, all of them.
  function found() {
    const words = fold(find).split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 1);
    const chip = (code) => `<button type="button" class="q-type" data-action="q-type" data-key="${code}" aria-pressed="${code === typeOf()}">${typeIcon(code)}<span>${esc(ed.soft(typeName(code)))}</span></button>`;
    const all = Taxonomy.CATEGORIES.map((c) => ({ name: ed.label(c.label), codes: Taxonomy.typesOf(c.id).map((x) => x.code) }));
    const guess = find.trim().length > 2 && Taxonomy.classifyType(find);
    const hits = !words.length ? [] : all.flatMap((c) => c.codes.filter((x) => { const name = fold(`${c.name} ${typeName(x)}`); return words.every((w) => name.includes(w)); }));
    const list = Array.from(new Set((guess ? [guess.code] : []).concat(hits)));
    if (list.length) return `<div class="q-chips">${list.map(chip).join('')}</div>`;
    return (words.length ? `<p class="hint">${esc(t('typeUnsure'))}</p>` : '') + all.map((c) => `<div class="q-cat">${esc(c.name)}</div><div class="q-chips">${c.codes.map(chip).join('')}</div>`).join('');
  }
  // The data of the property or of the listings that are already somewhere: in a chat, in a document, on the phone.
  function ways(question) {
    const phone = question === 'qkWays' && ed.phone();
    const way = (what, icon, label) => `<button type="button" class="btn btn-sm" ${what}>${ed.ic(icon)}${esc(label)}</button>`;
    return `<div class="q-ways"><span>${esc(t(question))}</span>${way('data-action="paste"', 'copy', t('pbT'))}${window.ValestaAI && window.ValestaAI.ready() ? way('data-ctx="ai"', 'sparkle', t('qkTell')) : ''}${phone ? way('data-action="phone"', 'phone', t(phone === 'phLink' ? 'qkPhone' : phone)) : ''}</div>`;
  }
  // What the site visit has given so far, also from a phone that is working now: here nothing else shows it.
  function visited() {
    const [photos, list] = [ed.state().photos.length, S().rooms || []];
    return photos || list.length ? `<button type="button" class="q-visit" data-action="visit">${ed.ic('camera')}<span><b>${esc(t('svT'))}</b><small>${esc(t('svSum')(photos, list.filter((r) => r.m2 > 0).length, list.length))}</small></span>${ed.ic('chev')}</button>` : '';
  }
  // Data that make the comparison finer: those that the kind of property has.
  function finer() {
    const cat = ed.category();
    if (cat === 'land') return '';
    const s = 'subject';
    const small = cat === 'accessory';
    const eq = t('eq');
    return f.card(t('qkMoreT'), `<p class="hint q-lead">${esc(t('qkMoreLead'))}</p><div class="grid grid-3 pair">${f.fSel(`${s}.floor`, t('floor'), f.floorOpts(), { cls: 'flr' })}${f.fNum(`${s}.yearBuilt`, t('year'), { int: true })}${f.fSel(`${s}.condition`, t('condition'), f.conditionOpts(), { cls: 'long' })}
      ${small ? '' : `${f.fNum(`${s}.bedrooms`, t(isHome() ? 'bedrooms' : 'roomsN'), { int: true })}${f.fNum(`${s}.bathrooms`, t(isHome() ? 'bathrooms' : 'wcN'), { int: true })}${f.fSel(`${s}.orientation`, t('orientation'), f.orientOpts(), { cls: 'long' })}${f.fNum(`${s}.terraceM2`, t('terrace'), { unit: 'm²' })}${f.fSel(`${s}.energyCert`, t('energy'), f.energyOpts)}`}</div>
      ${small ? '' : f.triRow(['elevator', 'parking', 'storage', 'ac', 'heating'].map((k) => [`${s}.${k}`, eq[k]]))}`);
  }
  function property() {
    const s = 'subject';
    const cc = ed.state().meta.country || 'ES';
    const std = (Taxonomy.country(cc) || {}).area;
    return `${ways('qkWays')}<div data-live="q-visit">${visited()}</div>` + f.card(t('qkWhere'), `<div class="grid">${f.fText(`${s}.address`, t('address'), { cls: 'span-all' })}${f.fText(`${s}.municipality`, t('town'))}
      <label class="fld"><span>${esc(t('tCountry'))}</span><select id="q-country">${Taxonomy.countries(ed.ui()).map((c) => `<option value="${c.code}"${c.code === cc ? ' selected' : ''}>${esc(Taxonomy.countryName(c.code, ed.ui()))}</option>`).join('')}</select></label></div>`)
      + f.card(t('qkWhat'), `${types()}<label class="fld q-m2"><span>${esc(t('qkArea'))}</span><span class="unit" style="--u:2"><input type="text" inputmode="decimal" data-bind="${s}.areaBuilt" data-kind="num" value="${esc(f.fmtIn(S().areaBuilt))}"><em>m²</em></span>${std ? `<small>${esc(t('qkAreaStd')(std))}</small>` : ''}</label>`)
      + finer();
  }

  // ---------- 2. the comparables ----------
  // A card is a place for a comparable: an empty one, always the last, becomes a comparable with the first thing written in it.
  const field = (p, label, kind, unit, cls, more) => `<label class="fld ${cls}"><span>${esc(label)}</span>${unit ? `<span class="unit" style="--u:${unit.length}">` : ''}<input type="text"${kind === 'text' ? '' : ' inputmode="decimal"'}${more || ''} autocomplete="off" data-bind="${p}" data-kind="${kind}" value="${esc((kind === 'amount' ? f.fmtAmount : f.fmtIn)(ed.get(p)))}">${unit ? `<em>${esc(unit)}</em></span>` : ''}</label>`;
  const median = (list) => { const l = list.slice().sort((a, b) => a - b); return l.length ? (l[Math.floor((l.length - 1) / 2)] + l[Math.ceil((l.length - 1) / 2)]) / 2 : 0; };
  // The price per square metre, or what is missing to have it. A figure far from the others is often a slip of the keyboard.
  function unit(i) {
    const c = comps()[i];
    if (!c) return esc(t('qkNew'));
    const all = (ed.result() || {}).comps || [];
    const r = all[i] || {};
    const miss = [!(c.price > 0) && 'price', !(r.area > 0) && 'area'].filter(Boolean);
    if (miss.length) return `<span class="qc-miss">${esc(miss.map((k) => t('qkMiss')[k]).join(', '))}</span>`;
    if (!(r.unitAsk > 0)) return '';
    const mid = median(all.filter((x, n) => n !== i && x.unitAsk > 0).map((x) => x.unitAsk));
    const odd = all.filter((x) => x.unitAsk > 0).length > 2 && (r.unitAsk > mid * 2.5 || r.unitAsk < mid * 0.4);
    return `${esc(ed.perM2(r.unitAsk))}${odd && c.include !== false ? ` <span class="qc-odd">${ed.ic('alert')}${esc(t('qkOdd'))}</span>` : ''}${c.include === false ? ` <button type="button" class="qc-out" data-action="comp-toggle" data-i="${i}">${esc(t('refOnly'))}</button>` : ''}`;
  }
  const word = (opts, v) => (has(v) ? (opts.find((o) => String(o[0]) === String(v)) || [])[1] || '' : '');
  // The data of a closed card in a few words.
  const said = (c) => (c ? [word(f.floorOpts(), c.floor), word(f.conditionOpts(), c.condition), c.yearBuilt].filter(has).join(' · ') : '');
  function data(i) {
    const p = `comparables.${i}`;
    const land = ed.category() === 'land';
    const eq = t('eq');
    return `${land ? '' : `<div class="grid grid-3 pair">${f.fSel(`${p}.floor`, t('floor'), f.floorOpts(), { cls: 'flr' })}${f.fNum(`${p}.yearBuilt`, t('year'), { int: true })}${f.fSel(`${p}.condition`, t('condition'), f.conditionOpts(), { cls: 'long' })}
      ${f.fNum(`${p}.bedrooms`, t(isHome() ? 'bedrooms' : 'roomsN'), { int: true })}${f.fNum(`${p}.bathrooms`, t(isHome() ? 'bathrooms' : 'wcN'), { int: true })}${f.fSel(`${p}.orientation`, t('orientation'), f.orientOpts(), { cls: 'long' })}${f.fNum(`${p}.terraceM2`, t('terrace'), { unit: 'm²' })}</div>
      ${f.triRow(['elevator', 'parking', 'storage', 'ac', 'heating'].map((k) => [`${p}.${k}`, k === 'parking' ? t('parkingInc') : k === 'storage' ? t('storageInc') : eq[k]]))}`}
      <div class="grid grid-3 pair mt">${f.fSel(`${p}.source`, t('sourceType'), f.sourceOpts(), { cls: 'long' })}${f.fText(`${p}.sourceName`, t('sourceName'))}${f.fDate(`${p}.date`, t('date'))}</div>`;
  }
  const coded = () => (ed.cur().length > 1 ? ' long' : ''); // a currency without a sign: its amounts need more room (app.css)
  function item(i) {
    const c = comps()[i];
    const p = `comparables.${i}`;
    const on = !!c && open.has(c.id);
    return `<li class="qc${c ? '' : ' qc-new'}${coded()}" data-i="${i}"><div class="qc-h"><span class="cbadge">${esc(c ? c.id : i + 1)}</span><b class="qc-u">${unit(i)}</b><span class="grow"></span>
      <button type="button" class="btn btn-icon btn-del qc-del" data-action="q-del" data-i="${i}" title="${esc(t('qkDel')(c ? c.id : ''))}" aria-label="${esc(t('qkDel')(c ? c.id : ''))}">${ed.ic('trash')}</button></div>
      <div class="qc-f">${field(`${p}.price`, t('price'), 'amount', ed.cur(), 'qc-p')}${field(`${p}.areaBuilt`, t('qkArea'), 'num', 'm²', 'qc-m')}${field(`${p}.address`, t('qkAddr'), 'text', '', 'qc-a')}${field(`${p}.url`, t('qkLink'), 'text', '', 'qc-l', ' inputmode="url"')}</div>
      <button type="button" class="qc-more" data-action="q-more" data-i="${i}" aria-expanded="${on}">${ed.ic('chev')}<span>${esc(t('qkData'))}</span><small class="qc-said">${esc(ed.soft(said(c)))}</small></button>
      <div class="qc-b"${on ? '' : ' hidden'}>${on ? data(i) : ''}</div></li>`;
  }
  const places = () => Math.max(CARDS, comps().length + 1);
  const sample = () => `${ways('qkWaysC')}<ol class="q-comps">${Array.from({ length: places() }, (_, i) => item(i)).join('')}</ol>`;
  // The cards have the order of the comparables: every number written in them is the place of the card.
  function number() {
    $$('.qc').forEach((li, i) => {
      if (li.dataset.i === String(i)) return;
      li.dataset.i = i;
      $$('[data-i]', li).forEach((x) => { x.dataset.i = i; });
      $$('[data-bind]', li).forEach((x) => { x.dataset.bind = x.dataset.bind.replace(/^comparables\.\d+/, `comparables.${i}`); });
    });
  }
  /* The path of a value that a field is about to write; null when there is nothing to write. A field of an empty card makes the
   * comparable first; the card takes the first free place, and the empty ones before it go after it. */
  function place(path, el, v) {
    const m = /^comparables\.(\d+)\.(.+)$/.exec(path);
    if (!m || +m[1] < comps().length) return path;
    if (!has(v)) return null; // something typed and taken away at once
    const li = el.closest('.qc');
    const at = comps().length;
    comps().push(AppCore.newComparable(ed.state()));
    if (li && +m[1] > at) {
      const y = li.getBoundingClientRect().top;
      $$('.qc').slice(at, +m[1]).reverse().forEach((x) => li.after(x));
      number();
      $('#main').scrollTop += li.getBoundingClientRect().top - y;
    }
    return `comparables.${at}.${m[2]}`;
  }
  // The cards as the data are now, without writing the fields again: somebody is typing in one of them.
  function cards() {
    const ol = $('.q-comps');
    if (!ol) return;
    for (let i = ol.children.length; i < places(); i++) ol.insertAdjacentHTML('beforeend', item(i));
    $$('.qc', ol).forEach((li, i) => {
      const c = comps()[i];
      li.classList.toggle('qc-new', !c);
      put($('.cbadge', li), esc(c ? c.id : i + 1));
      put($('.qc-u', li), unit(i));
      put($('.qc-said', li), esc(ed.soft(said(c))));
      const del = $('.qc-del', li);
      if (c && del.title !== t('qkDel')(c.id)) { del.title = t('qkDel')(c.id); del.setAttribute('aria-label', del.title); }
    });
  }
  // A comparable in which nothing is written any more is not one: it goes when the screen is left.
  const GIVEN = ['price', 'areaBuilt', 'areaUseful', 'address', 'url', 'sourceName', 'description', 'lat', 'floor', 'condition', 'yearBuilt', 'bedrooms', 'bathrooms', 'orientation', 'terraceM2', 'elevator', 'parking', 'storage', 'ac', 'heating'];
  function sweep() {
    const left = comps().filter((c) => GIVEN.some((k) => has(c[k])));
    if (left.length === comps().length) return false;
    ed.state().comparables = left;
    return true;
  }

  // ---------- 3. the value and the report ----------
  // One point of the drawing in words: the price asked, what was corrected, the value that comes from it, how much it counts.
  function detail(m) {
    const p = m.points.find((x) => x.id === point);
    if (!p) return `<p class="hint">${esc(t('qkPlotHow'))}</p>`;
    const c = comps()[p.i];
    const r = ed.result().comps[p.i];
    const sum = m.points.reduce((a, x) => a + (x.weight || 0), 0);
    const cell = (label, v) => `<div><dt>${esc(label)}</dt><dd>${esc(v)}</dd></div>`;
    return `<div class="q-pd"><b>${esc([c.id, c.address || c.zone].filter(Boolean).join(' · '))}</b><dl>${cell(t('qkAsk'), `${ed.money(c.price)} · ${ed.N(r.area, r.area % 1 ? 1 : 0)} m²`)}${cell(t('qkAdj'), ed.pct(r.unitHomog / r.unitAsk - 1, 1, true))}${cell(t('qkGives'), ed.money(Math.round(p.v / 100) * 100))}${sum > 0 ? cell(t('qkWeight'), ed.pct(p.weight / sum)) : ''}</dl></div>`;
  }
  // The value among the comparables, with what the chosen point says: here and in the step of the result.
  function plot() {
    const m = ValuePlot.model(ed.state(), ed.result());
    if (!m) return '';
    return `<h4 class="q-pt">${esc(t('qkPlot'))}</h4>${ValuePlot.html(m, { letters: ed.letters(), money: ed.short, name: (p) => `${p.id}: ${ed.money(Math.round(p.v / 100) * 100)}`, label: t('qkPlot'), action: 'q-point', on: (m.points.find((x) => x.id === point) || {}).i })}<div class="q-point" aria-live="polite">${detail(m)}</div>`;
  }
  const missing = () => `${t('qkNeedT')}: ${needs().map(needText).join(', ')}`;
  function value() {
    const need = needs();
    const res = ed.result();
    if (need.length) return `<h3>${esc(t('qkNeedT'))}</h3><div class="q-need">${need.map((x) => `<button type="button" class="btn btn-lg" data-action="q-need" data-key="${x.key}"><span>${esc(needText(x))}</span>${ed.ic('chev')}</button>`).join('')}</div>`;
    const range = res.rangeLow > 0 && res.rangeHigh > res.rangeLow ? t('qkRange')(ed.money(res.rangeLow), ed.money(res.rangeHigh)) : '';
    return `<div class="q-vl">${esc(t('kValue'))}</div><div class="q-value" style="--n:${ed.money(res.total).length}">${esc(ed.money(res.total))}</div><p class="q-rng${coded()}">${[range, ed.perM2(res.unitValue)].filter(Boolean).map((x) => `<span>${esc(x)}</span>`).join(' ')}</p>
      ${plot()}`;
  }
  // Where a check is answered: in one of the three screens, or in a step.
  const HERE = { 'subject.address': 1, 'subject.municipality': 1, 'subject.propertyType.code': 1, 'subject.areaBuilt': 1, 'subject.yearBuilt': 1, 'subject.condition': 1, 'subject.floor': 1, 'meta.client.name': 3, 'meta.advisor.name': 3, 'meta.visitDate': 3, 'meta.valuationDate': 3 };
  const partOf = (x) => (x.path ? HERE[x.path] : x.step === 'comps' ? 2 : 0) || 0;
  function solid() {
    const all = ((ed.flow() || {}).issues || []).map((x, i) => ({ x, i }));
    if (!all.length || needs().length) return '';
    const order = (o) => (o.x.level === 'error' ? 0 : 2) + (partOf(o.x) ? 0 : 1);
    const list = all.slice().sort((a, b) => order(a) - order(b) || a.i - b.i).slice(0, SHOWN);
    return `<section class="card q-solid"><h3>${esc(t('qkSolid'))}</h3><ul>${list.map(({ x, i }) => `<li><button type="button" class="${x.level === 'error' ? 'err' : 'warn'}" data-action="q-fix" data-i="${i}">${ed.ic('alert')}<span><b>${esc(ed.label(x.title))}</b><small>${esc(ed.whole(ed.label(x.detail)))}</small></span>${ed.ic('chev')}</button></li>`).join('')}</ul>
      ${all.length > list.length ? `<button type="button" class="link" data-action="ctx-issues">${esc(t('qkChecks')(all.length))}</button>` : ''}</section>`;
  }
  const loan = () => ed.loanNote(ed.state().meta.country || 'ES', ed.state().meta.purposeCode);
  const waiting = () => { const n = AIReview.counts(ed.state().aiLog).open; return n ? `<p class="note-warn q-ai"><span>${esc(t('dlvAiOpen')(n))}</span> <button type="button" class="link" data-ctx="ai">${esc(t('issGo'))}</button></p>` : ''; };
  function report() {
    const meta = ed.state().meta;
    return f.card(t('qkReport'), `<div class="grid">${f.fText('meta.client.name', t('qkClient'), { ph: t('clientNamePh') })}${f.fText('meta.advisor.name', t('qkSigner'), { ph: t('clientNamePh') })}${f.fDate('meta.visitDate', t('visitDate'))}${f.fDate('meta.valuationDate', t('valDate'))}
      ${f.fSel('meta.purposeCode', t('purposeLabel'), Taxonomy.PURPOSES.map((p) => [p.code, ed.label(p.label)]))}<label class="fld"><span>${esc(t('reportLang'))}</span><select id="dlv-lang">${AppCore.langsByName(ed.ui()).map((l) => `<option value="${l}"${l === meta.reportLang ? ' selected' : ''}>${esc(ed.langName(l))}</option>`).join('')}</select></label></div>
      <div data-live="q-loan">${loan()}</div><button type="button" class="link q-brand" data-action="q-brand">${esc(t('qkBrand'))} · ${esc((ed.state().brand || {}).name || '')}</button>`);
  }
  const result = () => `<div data-live="q-ai">${waiting()}</div><section class="card q-res" data-live="q-res">${value()}</section><div data-live="q-solid">${solid()}</div>${report()}${ed.toolNote()}`;

  // ---------- the frame: where one is, what the value is, where one goes ----------
  function stepper(n) {
    const need = needs();
    const done = (k) => (k < 3 ? !need.some((x) => x.part === k) : false);
    return t('qkParts').map((label, i) => `<button type="button" data-action="quick" data-key="${i + 1}" class="${[i + 1 === n && 'on', done(i + 1) && 'done'].filter(Boolean).join(' ')}"${i + 1 === n ? ' aria-current="step"' : ''}><i>${done(i + 1) && i + 1 !== n ? ed.ic('check') : i + 1}</i><span>${esc(label)}</span></button>`).join('');
  }
  function sum() {
    const need = needs();
    const n = ed.result().comps.filter((c) => c.include && c.valid).length;
    return need.length ? `<span class="q-left">${esc(missing())}</span>` : `<b style="--n:${ed.money(ed.result().total).length}">${esc(ed.money(ed.result().total))}</b><span>${esc(t(AIReview.counts(ed.state().aiLog).open ? 'pbDraft' : 'qkNow'))}<span class="q-n"> · ${esc(t('qkN')(n))}</span></span>`;
  }
  function bar(n) {
    const pdf = !needs().length;
    return `<div class="q-bar${pdf && ed.money(ed.result().total).length > 10 ? ' long' : coded()}"><div class="q-sum" data-live="q-sum">${sum()}</div><div class="q-go">${n > 1 ? `<button type="button" class="btn btn-lg btn-icon q-back" data-action="quick" data-key="${n - 1}" title="${esc(t('qkParts')[n - 2])}" aria-label="${esc(t('qkParts')[n - 2])}">${ed.ic('back')}</button>` : ''}
      ${n < 3 ? `<button type="button" class="btn btn-lg btn-primary q-next" data-action="quick" data-key="${n + 1}">${esc(t('qkNext')[n - 1])}</button>`
        : `<button type="button" class="btn btn-lg q-see" data-action="preview-full">${ed.ic('eye')}<span>${esc(t('qkSee'))}</span></button><button type="button" class="btn btn-lg btn-primary" data-action="print"${pdf ? '' : ' disabled'}>${esc(t('qkPdf'))}</button>`}</div></div>`;
  }
  let part = 1;
  function view(n) {
    part = n;
    return `<div class="q-head"><nav class="q-nav" aria-label="${esc(t('qkShort'))}">${stepper(n)}</nav><button type="button" class="link" data-action="q-steps">${esc(t('qkAll'))}</button></div>
      <div class="v-head"><h1>${esc(t('qkParts')[n - 1])}</h1><p class="vlead">${esc(t('qkLeads')[n - 1])}</p></div>
      <div class="q-in">${[property, sample, result][n - 1]()}</div>`;
  }
  // A part of the screen is written again only when it says something else: the focus and the reader stay where they are.
  const last = new WeakMap();
  function put(el, html) {
    if (!el || last.get(el) === html) return;
    last.set(el, html);
    const key = el.contains(document.activeElement) && ['action', 'key', 'i'].filter((k) => k in document.activeElement.dataset).map((k) => `[data-${k}="${CSS.escape(document.activeElement.dataset[k])}"]`).join('');
    el.innerHTML = html;
    const back = key && $(key, el);
    if (back) back.focus({ preventScroll: true });
  }
  function live() {
    const at = (k) => $(`[data-live="${k}"]`);
    put(at('q-sum'), sum());
    put($('.q-nav'), stepper(part));
    if (part === 1) put(at('q-visit'), visited());
    if (part === 2) cards();
    if (part !== 3) return;
    put(at('q-ai'), waiting());
    put(at('q-res'), value());
    put(at('q-solid'), solid());
    put(at('q-loan'), loan());
    const pdf = $('.q-bar [data-action="print"]');
    if (pdf) pdf.disabled = needs().length > 0;
  }

  // ---------- what the person does ----------
  function onKey(e) {
    const el = e.target;
    const chips = el.closest('.q-chips[role="radiogroup"]');
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (el.id === 'q-find' && e.key === 'Escape') { e.preventDefault(); find = null; ed.draw(); $('[data-action="q-types"]').focus(); return; }
    if (chips && step) { e.preventDefault(); const all = $$('[role="radio"]', chips); all[(all.indexOf(el) + step + all.length) % all.length].focus(); return; }
    if (e.key !== 'Enter' || !el.matches('.q-in input:not([type="checkbox"])')) return;
    e.preventDefault();
    if (el.id === 'q-find') { const first = $('#q-found [data-action="q-type"]'); if (first) first.click(); return; }
    // The next thing to write; an empty card is the end when there are enough comparables. The type is asked when it is missing.
    const all = $$('.q-in input:not([type="checkbox"]), .q-in [role="radio"][tabindex="0"]').filter((x) => x.offsetParent && (x === el || x.matches('input') || !typeOf()));
    const next = !el.value.trim() && el.closest('.qc-new') && !needs().some((x) => x.key === 'comps') ? null : all[all.indexOf(el) + 1];
    if (next) { next.focus(); if (next.select) next.select(); } else if (part < 3) ed.go(part + 1, part === 1 ? '.qc-new [data-bind$=".price"]' : ''); else el.blur();
  }
  const actions = {
    quick: (b) => ed.take(+b.dataset.key || 0),
    'q-steps': () => ed.steps(['features', 'comps', 'result'][part - 1]),
    'q-type': (b) => { find = null; ed.setType(b.dataset.key); },
    // The search goes to the top: under it there is room for what is found, also above the keyboard of a phone.
    'q-types': () => { find = find === null ? '' : null; ed.draw(); const el = $('#q-find'); if (el) { el.focus({ preventScroll: true }); $('.q-finder').scrollIntoView({ block: 'start' }); } },
    'q-more': (b) => {
      const c = comps()[+b.dataset.i];
      if (!c) return;
      const on = !open.has(c.id);
      if (on) open.add(c.id); else open.delete(c.id);
      const box = $('.qc-b', b.closest('.qc'));
      box.innerHTML = on ? data(+b.dataset.i) : '';
      box.hidden = !on;
      b.setAttribute('aria-expanded', String(on));
    },
    'q-del': (b) => {
      const i = +b.dataset.i;
      const c = comps()[i];
      if (!c) return;
      const id = ed.state().meta.id;
      comps().splice(i, 1);
      ed.changed(true);
      ed.toast(t('qkDelDone')([c.id, c.address].filter(Boolean).join(' · ')), [[t('bUndo'), () => {
        if (ed.state().meta.id !== id || comps().some((x) => x.id === c.id)) return;
        comps().splice(Math.min(i, comps().length), 0, c);
        ed.changed(true);
      }]]);
    },
    'q-need': (b) => {
      const key = b.dataset.key;
      if (key !== 'comps') { ed.go(1, key === 'type' ? '.q-types [role="radio"]' : '[data-bind="subject.areaBuilt"]'); return; }
      const bad = comps().findIndex((c, i) => !(ed.result().comps[i] || {}).valid);
      const c = comps()[bad];
      ed.go(2, `[data-bind="comparables.${bad < 0 ? comps().length : bad}.${c && c.price > 0 ? 'areaBuilt' : 'price'}"]`);
    },
    'q-fix': (b) => {
      const x = ((ed.flow() || {}).issues || [])[+b.dataset.i];
      if (!x) return;
      const n = partOf(x);
      if (n) ed.go(n, x.path ? `[data-bind="${x.path}"]` : `[data-bind="comparables.${comps().length}.price"]`); else ed.detour(x.step, x.path);
    },
    'q-point': (b) => { const c = comps()[+b.dataset.i]; point = c && c.id !== point ? c.id : null; if (ed.screen() === 'quick') live(); else ed.drawResult(); },
    'q-brand': () => ed.detour('style'),
  };
  window.ValestaQuick = {
    mount(functions) {
      ed = functions;
      t = ed.t;
      f = ed.fields;
      $('#tab-body').addEventListener('keydown', onKey);
    },
    act(name, b) { if (!actions[name]) return false; actions[name](b); return true; },
    view, bar, live, place, sweep, plot, missing,
    // After the screen is written: the key at the bottom right of the keyboard of a phone goes to the next field.
    drawn(root) { $$('.q-in input', root).forEach((x) => { x.enterKeyHint = 'next'; }); },
    search(text) { find = text; const el = $('#q-found'); if (el) { el.innerHTML = found(); $('.q-finder').scrollIntoView({ block: 'nearest' }); } },
    // Another valuation is open: nothing of the last one stays chosen.
    reset() { find = null; point = null; open.clear(); },
  };
})();
