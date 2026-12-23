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
/* ValestaPasteBox — the window "Prepare with your AI": the instruction to copy, what to do in the chat, the answer to paste. What
 * the answer holds is shown before it enters: it is tried on a copy of the valuation. The reading, the writing and the
 * instruction are in aipaste.js; the valuation belongs to editor.js. */
(function () {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s === null || s === undefined ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const LINES = 60; // what the answer says is missing: at most
  let ed = null; // the functions of the editor (mount)
  let t = (k) => k;
  let found = null; // { data, changes, out }: what the answer holds
  let turn = 0;
  let busy = false;
  const dlg = () => $('#dlg');
  const shown = () => dlg().open && dlg().dataset.paste === '1';
  const btn = (action, label, cls, icon) => `<button type="button" class="btn${cls ? ` ${cls}` : ''}" data-action="${action}">${icon ? ed.ic(icon) : ''}${esc(label)}</button>`;
  const today = () => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-'); };
  const instruction = () => AIPaste.prompt({ state: ed.state(), t, lang: ed.ui(), today: today() });
  const touch = () => window.matchMedia('(pointer: coarse)').matches;
  // Only where the browser can give the clipboard: in the Android app and in the Windows app the person pastes by hand.
  const canPaste = () => touch() && !ed.native && !!(navigator.clipboard && navigator.clipboard.readText);

  function open() {
    const d = dlg();
    found = null;
    busy = false;
    d.dataset.paste = '1';
    d.classList.add('dlg-paste');
    d.setAttribute('aria-labelledby', 'dlg-title');
    d.innerHTML = `<div class="dlg-head"><h2 id="dlg-title">${esc(t('pbT'))}</h2><button type="button" class="btn btn-icon" data-action="dlg-close" aria-label="${esc(t('bClose'))}">✕</button></div>
      <div class="dlg-body pst"><p class="pst-lead">${esc(t('pbLead'))}</p>
      <ol class="pst-steps">
        <li><h3>${esc(t('pbCopyT'))}</h3><p>${esc(t('pbCopyL'))}</p>
          <div class="row-actions">${btn('pb-copy', t('pbCopy'), 'btn-primary', 'copy').replace('<button', '<button autofocus')}${ed.canShare() ? btn('pb-share', t('pbShare'), '', 'share') : ''}<span class="pst-done" id="pb-done" role="status"></span></div>
          <details id="pb-see"><summary>${esc(t('pbSee'))}</summary><textarea id="pb-text" class="pst-text" readonly rows="9" spellcheck="false" aria-label="${esc(t('pbSee'))}"></textarea></details></li>
        <li><h3>${esc(t('pbChatT'))}</h3><ul>${t('pbChat').map((x) => `<li>${esc(x)}</li>`).join('')}</ul><p class="pst-priv">${ed.ic('shield')}<span>${esc(t('pbPriv'))}</span></p></li>
        <li><h3>${esc(t('pbBackT'))}</h3><div id="pb-back"></div></li>
      </ol><button type="button" class="link pst-key" data-action="pb-key">${esc(t('pbKey'))}</button></div>
      <div class="dlg-foot" id="pb-foot" hidden></div>`;
    $('#pb-see').addEventListener('toggle', () => { if (!$('#pb-text').value) $('#pb-text').value = instruction(); });
    box();
    if (!d.open) d.showModal();
  }
  function closed() {
    const d = dlg();
    if (d.dataset.paste !== '1' || d.open) return;
    delete d.dataset.paste;
    d.classList.remove('dlg-paste', 'has-found');
    found = null;
    turn += 1;
  }

  // ---------- 1. the instruction ----------
  // The clipboard of the browser; where a page has none (a page of the computer opened from the phone) the old command.
  async function toClipboard(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) { /* the old way */ }
    const a = document.createElement('textarea');
    a.value = text;
    a.readOnly = true;
    a.className = 'pst-hidden';
    dlg().appendChild(a);
    a.select();
    a.setSelectionRange(0, text.length); // on an iPhone select() leaves out a field that cannot be written
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { /* by hand */ }
    a.remove();
    return ok;
  }
  async function copy() {
    const ok = await toClipboard(instruction());
    if (!shown()) return;
    $('#pb-done').textContent = ok ? t('pbCopied') : t('pbByHand');
    $('#pb-done').classList.toggle('bad', !ok);
    if (ok) return;
    $('#pb-text').value = instruction();
    $('#pb-see').open = true;
    // What has just been opened takes the focus only after it is drawn: in Safari that is later than in Chrome.
    for (let i = 0; i < 20 && shown() && document.activeElement !== $('#pb-text'); i++) {
      await new Promise((r) => setTimeout(r, 30));
      if (shown()) $('#pb-text').focus();
    }
    if (shown()) $('#pb-text').setSelectionRange(0, $('#pb-text').value.length);
  }

  // ---------- 3. the answer ----------
  function box(message, text) {
    found = null;
    dlg().classList.remove('has-found');
    $('#pb-foot').hidden = true;
    $('#pb-back').innerHTML = `${message ? `<p class="pst-bad" role="alert">${ed.ic('alert')}<span>${esc(message)}</span></p>` : ''}<textarea id="pb-in" rows="4" spellcheck="false" placeholder="${esc(t('pbPh'))}" aria-label="${esc(t('pbPh'))}"></textarea>${canPaste() ? `<div class="row-actions">${btn('pb-paste', t('pbPaste'), '', 'copy')}</div>` : ''}`;
    if (text) $('#pb-in').value = text;
  }
  async function take(text) {
    const n = turn += 1;
    const data = AIPaste.read(text);
    if (data.error) {
      if (data.error === 'empty') { box(); return; }
      box(t('pbErr')[data.error], data.error === 'long' ? '' : text);
      $('#pb-in').focus();
      return;
    }
    const seen = await ed.tryAnswer(data);
    if (n !== turn || !shown()) return;
    found = Object.assign(seen, { data });
    show();
  }
  const listingsOf = (changes) => changes.filter((c) => c.kind !== 'value');
  function show() {
    const { data, changes, out, state } = found;
    const own = changes.filter((c) => c.kind === 'value');
    const list = listingsOf(changes);
    const comp = (c) => {
      const x = c.after;
      const miss = [!(x.price > 0) && 'price', !(x.areaBuilt > 0 || x.areaUseful > 0) && 'area'].filter(Boolean).map((k) => t('qkMiss')[k]);
      const age = x.date ? MCA.util.monthsBetween(x.date, today()) : 0;
      if (age > 12 || age < 0) miss.push(t('pbOdd'));
      return `<li>${esc([ed.compLine(x, state.meta.country), x.date && ed.valueText(x.date).replace(/ /g, '\u00a0')].filter(Boolean).join(' · '))}${miss.length ? ` <em>${ed.ic('alert')}${esc(miss.join(', '))}</em>` : ''}</li>`;
    };
    const name = (r) => { const m = /^comparables\.(\d+)\.(.+)$/.exec(r.path); return m ? `${t('pbListing')(+m[1] + 1)}, ${ed.pathName(`subject.${m[2]}`)}` : ed.pathName(r.path); };
    const value = (v) => { const s = typeof v === 'string' ? v : JSON.stringify(v); return s.length > 60 ? `${s.slice(0, 57)}…` : s; };
    const lines = own.map((c) => ed.changeLine(c));
    $('#pb-back').innerHTML = `<div class="pst-found" tabindex="-1"><h4>${ed.ic(changes.length ? 'check' : 'alert')}<span>${esc(changes.length ? t('pbFound') : t('pbSame'))}</span></h4>
      ${data.cut ? `<p class="pst-bad">${ed.ic('alert')}<span>${esc(t('pbCut'))}</span></p>` : ''}
      ${own.length ? `<section><b>${esc(t('pbProperty'))}</b>${lines.some((x) => x.includes('<s>')) ? `<p class="hint">${esc(t('pbReplace'))}</p>` : ''}<ul class="pst-own">${lines.map((x) => `<li>${x}</li>`).join('')}</ul></section>` : ''}
      ${list.length ? `<section><b>${esc(t('pbListings')(list.length))}</b><ul>${list.map(comp).join('')}</ul></section>` : ''}
      ${out.refused.length ? `<section class="pst-no"><b>${esc(t('pbRefused'))}</b><ul>${out.refused.map((r) => `<li>${esc(name(r))}: ${esc(value(r.value))}</li>`).join('')}</ul></section>` : ''}
      ${data.missing.length ? `<details class="pst-miss"><summary>${esc(t('pbMissingT'))} (${data.missing.length})</summary><ul>${data.missing.slice(0, LINES).map((x) => `<li>${esc(x)}</li>`).join('')}</ul></details>` : ''}
      ${changes.length ? `<label class="fld pst-who"><span>${esc(t('pbService'))}</span><input type="text" id="pb-who" maxlength="60" autocomplete="off" value="${esc(data.assistant)}"><small>${esc(t('pbServiceL'))}</small></label>` : ''}
      </div>`;
    $('#pb-foot').innerHTML = `<button type="button" class="btn" data-action="pb-again">${esc(t('pbAgain'))}</button><span class="grow"></span>${changes.length ? btn('pb-use', t('pbUse'), 'btn-primary') : ''}`;
    $('#pb-foot').hidden = false;
    dlg().classList.add('has-found');
    dlg().scrollTop = 0;
    $('#pb-back .pst-found').focus({ preventScroll: true });
  }

  const actions = {
    'pb-copy': copy,
    'pb-share': async () => { if (!await ed.shareText(instruction())) await copy(); },
    'pb-paste': async () => {
      let text = '';
      try { text = await navigator.clipboard.readText(); } catch (e) { /* the person said no, or the page cannot */ }
      if (!shown()) return;
      if (text.trim()) { await take(text); return; }
      box(t('pbHold'));
      $('#pb-in').focus();
    },
    'pb-again': () => { box(); $('#pb-in').focus(); },
    'pb-key': () => { ed.closeDialog(); ed.settings(); },
    'pb-use': async () => {
      if (!found || busy) return;
      busy = true;
      const seen = found;
      const who = $('#pb-who').value.trim();
      ed.closeDialog();
      await ed.useAnswer(seen, who);
    },
  };
  window.ValestaPasteBox = {
    mount(functions) {
      ed = functions;
      t = ed.t;
      dlg().addEventListener('close', closed);
      dlg().addEventListener('input', (e) => { if (e.target.id === 'pb-in') take(e.target.value); });
    },
    open,
    act(name, b) { if (!actions[name]) return false; actions[name](b); return true; },
  };
})();
