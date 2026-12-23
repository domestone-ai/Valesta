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
/* Valesta — AI assistant (chat panel). Depends on Providers, AITools and the window.Valesta API of the editor.
 * It fills in the valuation with the AITools tools, attaches documents (PDF, images, Word, text), takes voice
 * dictation, uses the web search of the service, and undoes the changes of a turn with one click.
 * Nobody is chosen for the person: the services in the cloud and the programs on this computer are shown together. Before the
 * first sending to a service the person reads who receives what, and agrees; a program on this computer sends nothing to anybody.
 */
(function () {
  'use strict';
  const V = () => window.Valesta;
  const t = (k) => V().t(k);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const $ = (s, r) => (r || document).querySelector(s);
  const REPO = 'https://github.com/domestone-ai/Valesta';
  const SKEY = 'valesta-ai';
  const KKEY = 'valesta-ai-keys';
  const CKEY = 'valesta-ai-consent'; // { service: { name, accepted, names } }: also in the privacy window
  const S = Providers.SERVICES;
  const IC = {
    gear: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
    plus: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    close: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    clip: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21.4 11.1l-9.2 9.2a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5"/></svg>',
    mic: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M19 10a7 7 0 0 1-14 0M12 17v5"/></svg>',
    send: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h13M12 5l7 7-7 7"/></svg>',
    chev: '<svg class="i" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
    stop: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/></svg>',
  };

  const load = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
  const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } };
  const drop = (k) => { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } };
  let keys = load(KKEY) || {};
  let settings = Object.assign({ v: 2, provider: '', models: {}, urls: {}, effort: 'medium', web: true, redact: true, remember: false }, fromOld(load(SKEY)));
  if (!settings.remember) keys = {};
  const sessionKeys = {};
  // Version 1.1 had one entry for all the addresses, and a service that was there before anybody chose it: that one stays only
  // where the person has kept a key for it.
  function fromOld(old) {
    if (!old || old.v === 2) return old;
    const url = String(old.baseUrl || '').trim();
    const who = Providers.receiver({ provider: 'other', baseUrl: url });
    const port = (/:(\d+)(\/|$)/.exec(url) || [])[1];
    const own = !who || who.seat !== 'local' ? 'other' : port === '11434' ? 'ollama' : port === '1234' ? 'lmstudio' : 'local';
    const slot = own === 'other' && who ? who.id : own;
    const models = Object.assign({}, old.models);
    if (models.compatible) models[slot] = models.compatible;
    if (keys.compatible) keys[slot] = keys.compatible;
    delete models.compatible;
    delete keys.compatible;
    const chosen = old.provider === 'compatible' ? own : old.provider === 'anthropic' && !(old.remember && keys.anthropic) ? '' : old.provider;
    return Object.assign({}, old, { v: 2, provider: S[chosen] ? chosen : '', models, urls: url ? { [own]: url } : {}, baseUrl: undefined });
  }

  let panel = null;
  let history = [];
  let busy = false;
  let ctrl = null;
  let pending = [];
  let rec = null;
  let view = 'chat';
  let typingTimer = null;
  let choosing = false; // the choice of the service is open again
  let writing = false;  // the name of the model is written by hand
  let more = false;     // the other options are open
  let waiting = null;   // a request that waits for the consent, while the field holds other words of the person
  let answer = null;    // what the program on this computer said: { of, state: 'looking' | 'ok' | 'empty' | 'off' | 'error', n, text }
  const offered = {};   // the models that each service has said to have, for this session

  // ---------- configuration ----------
  // Each address has its own key and its own model: the key of one service never goes to another.
  const addressOf = (p) => String(settings.urls[p] != null ? settings.urls[p] : S[p].url || '').trim();
  const slotOf = (p) => (p !== 'other' ? p : (Providers.receiver({ provider: p, baseUrl: addressOf(p) }) || { id: p }).id);
  function cfg() {
    const p = S[settings.provider] ? settings.provider : '';
    if (!p) return { provider: '', apiKey: '', model: '', baseUrl: '' };
    const slot = slotOf(p);
    return { provider: p, apiKey: sessionKeys[slot] || keys[slot] || '', model: String(settings.models[slot] || '').trim() || S[p].models[0] || '', baseUrl: S[p].company ? '' : addressOf(p), effort: settings.effort };
  }
  // The page may reach every https address, and http only on this computer (the policy that build.py writes).
  const reachable = (url) => /^https:\/\/[^\s/]+/i.test(url) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(url);
  const isLocal = (c) => { const who = Providers.receiver(c); return who ? who.seat === 'local' : !!S[c.provider] && S[c.provider].group === 'local'; };
  function configured() {
    const c = cfg();
    if (!c.provider) return false;
    return S[c.provider].company ? !!c.apiKey : !!c.model && reachable(c.baseUrl);
  }
  // The name that people know: at the top of the panel and, for what the AI has written, in the statement of the report.
  function nameOf(c) {
    const own = S[c.provider].label;
    if (own) return own.replace(/ \(.*$/, '');
    const who = Providers.receiver(c);
    return who && who.seat !== 'local' ? who.name : '';
  }
  function saveSettings() { store(SKEY, settings); if (settings.remember) store(KKEY, keys); else drop(KKEY); }
  // What this device is: how to dictate, how to set a program, whether a local AI can run on it.
  function device() {
    const ua = navigator.userAgent;
    const mac = /Macintosh/.test(ua);
    return /Android|iPhone|iPad/.test(ua) || (mac && navigator.maxTouchPoints > 1) ? 'phone' : /Windows/.test(ua) ? 'win' : mac ? 'mac' : 'other';
  }

  // WebKit (Safari on a Mac) lets no https page use a program of the same computer: its bug 171934. Chrome, Edge and Firefox do.
  const shut = () => location.protocol === 'https:' && /AppleWebKit\/(?!537\.36)/.test(navigator.userAgent);

  // ---------- markdown-lite ----------
  function inline(s) {
    return s.replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/(^|[^*\w])\*([^*\n]+)\*(?!\w)/g, '$1<i>$2</i>')
      .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>')
      .replace(/(^|[\s(])(https?:\/\/[^\s<)]+)/g, '$1<a href="$2" target="_blank" rel="noopener noreferrer">$2</a>');
  }
  function md(text) {
    const lines = esc(text).split('\n');
    let html = '';
    let list = null;
    let para = [];
    let table = [];
    const flushPara = () => { if (para.length) { html += `<p>${inline(para.join('<br>'))}</p>`; para = []; } };
    const flushList = () => { if (list) { html += `<${list.tag}>${list.items.map((i) => `<li>${inline(i)}</li>`).join('')}</${list.tag}>`; list = null; } };
    const flushTable = () => {
      if (!table.length) return;
      const rows = table.filter((r) => !/^\|?\s*:?-{2,}/.test(r)).map((r) => r.replace(/^\||\|$/g, '').split('|').map((c) => inline(c.trim())));
      html += `<div class="tscroll"><table class="edt">${rows.map((r, i) => `<tr>${r.map((c) => (i ? `<td>${c}</td>` : `<th>${c}</th>`)).join('')}</tr>`).join('')}</table></div>`;
      table = [];
    };
    lines.forEach((ln) => {
      const l = ln.trimEnd();
      if (/^\s*\|.*\|\s*$/.test(l)) { flushPara(); flushList(); table.push(l.trim()); return; }
      flushTable();
      const ul = /^\s*[-*•]\s+(.*)$/.exec(l);
      const ol = /^\s*\d+[.)]\s+(.*)$/.exec(l);
      if (ul || ol) {
        flushPara();
        const tag = ul ? 'ul' : 'ol';
        if (!list || list.tag !== tag) { flushList(); list = { tag, items: [] }; }
        list.items.push((ul || ol)[1]);
        return;
      }
      if (/^#{1,4}\s+/.test(l)) { flushPara(); flushList(); html += `<p><b>${inline(l.replace(/^#{1,4}\s+/, ''))}</b></p>`; return; }
      if (!l.trim()) { flushPara(); flushList(); return; }
      flushList();
      para.push(l);
    });
    flushPara();
    flushList();
    flushTable();
    return html;
  }

  // ---------- DOM ----------
  function build() {
    panel = $('#ai-panel');
    const scrim = document.createElement('div');
    scrim.className = 'ai-scrim';
    scrim.addEventListener('click', close);
    document.body.appendChild(scrim);
    panel.setAttribute('role', 'dialog');
    panel.innerHTML = `<div class="ai-head"><h2><span class="ai-spark">✦</span> <span data-t="aiT"></span></h2><span class="ai-model" id="ai-model"></span><span class="grow"></span>
      <button type="button" class="btn btn-sm btn-icon" data-ai="new">${IC.plus}</button><button type="button" class="btn btn-sm btn-icon" data-ai="settings">${IC.gear}</button><button type="button" class="btn btn-sm btn-icon" data-ai="close">${IC.close}</button></div>
      <div class="ai-body" id="ai-body" aria-live="polite"></div><div class="ai-settings" id="ai-settings" hidden></div>
      <div class="ai-quick" id="ai-quick"></div><div class="ai-files" id="ai-files"></div><div class="ai-ask" id="ai-ask" role="group" aria-labelledby="ai-ask-t" tabindex="-1" hidden></div>
      <div class="ai-compose" id="ai-compose"><button type="button" class="btn btn-icon" data-ai="attach">${IC.clip}</button><button type="button" class="btn btn-icon" data-ai="mic">${IC.mic}</button>
      <textarea id="ai-input" rows="1"></textarea><button type="button" class="btn btn-primary btn-icon" data-ai="send">${IC.send}</button></div>`;
    panel.addEventListener('click', onClick);
    const input = $('#ai-input');
    input.addEventListener('input', autosize);
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); } });
    input.addEventListener('paste', (e) => { const files = Array.from((e.clipboardData && e.clipboardData.files) || []); if (files.length) { e.preventDefault(); addFiles(files); } });
    ['dragover', 'drop'].forEach((ev) => panel.addEventListener(ev, (e) => {
      if (!e.dataTransfer || !Array.from(e.dataTransfer.types || []).includes('Files')) return;
      e.preventDefault();
      e.stopPropagation();
      if (ev === 'drop') addFiles(e.dataTransfer.files);
    }));
    $('#file-ai').addEventListener('change', (e) => { addFiles(e.target.files); e.target.value = ''; });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.body.classList.contains('ai-open') && window.innerWidth < 1500) close(); });
  }
  function labels() {
    if (!panel) return;
    panel.setAttribute('aria-label', t('aiT'));
    panel.querySelectorAll('[data-t]').forEach((el) => { el.textContent = t(el.dataset.t); });
    const tips = { new: 'aiNewChat', settings: 'aiSettings', close: 'bClose', attach: 'aiAttach', mic: 'aiMic', send: busy ? 'aiStop' : 'aiSend' };
    panel.querySelectorAll('[data-ai]').forEach((b) => { const k = tips[b.dataset.ai]; if (k) { b.title = t(k); b.setAttribute('aria-label', t(k)); } });
    $('#ai-input').placeholder = t('aiPlaceholder');
    const c = cfg();
    $('#ai-model').textContent = configured() ? `${nameOf(c) || t('aiLocalName')} · ${c.model}` : '—';
    $('#ai-quick').innerHTML = (t('aiQuick') || []).map((q, i) => `<button type="button" class="ai-chip" data-ai="quick" data-i="${i}">${esc(q[0])}</button>`).join('');
    $('#ai-quick').hidden = view !== 'chat' || !configured() || !$('#ai-ask').hidden;
    $('#ai-model').title = $('#ai-model').textContent;
  }
  function question(html) {
    const ask = $('#ai-ask');
    ask.innerHTML = html;
    ask.hidden = !html;
    labels();
    if (html) { ask.scrollTop = 0; ask.focus(); }
  }
  function autosize() { const a = $('#ai-input'); a.style.height = 'auto'; a.style.height = Math.min(160, a.scrollHeight) + 'px'; a.style.overflowY = a.scrollHeight > 160 ? 'auto' : 'hidden'; }
  const body = () => $('#ai-body');
  function scrollEnd() { const b = body(); b.scrollTop = b.scrollHeight; }
  function addBubble(cls, html) {
    const el = document.createElement('div');
    el.className = 'ai-msg ' + cls;
    el.innerHTML = html;
    const typing = $('.ai-typing', body());
    body().insertBefore(el, typing || null);
    scrollEnd();
    return el;
  }
  const addSys = (text) => addBubble('sys', esc(text));
  const addErr = async (e) => { const text = await inWords(e, cfg()); addBubble('err', inline(esc(text))); };
  // An error in words that say what to do. The names of the switches are those of the programs.
  const NETWORK = /Failed to fetch|NetworkError|Load failed|fetch not available/i;
  const CAUSES = [[/does not support tools|tools? (use |calling )?(is |are )?not supported/i, 'aiNoTools'], [/^401\b|api key not valid|(invalid|incorrect) (x-)?api[- ]key/i, 'aiKeyBad'],
    [/quota|credit balance|billing|payment required|^402\b/i, 'aiNoCredit'], [/^(429|503|529)\b|overloaded/i, 'aiBusy'], [/context (length|size|window)|maximum context|n_ctx/i, 'aiTooLong']];
  async function inWords(e, c) {
    const m = String((e && e.message) || e);
    if (isLocal(c) && (NETWORK.test(m) || /^403\b/.test(m))) return noAnswer(c, /^403\b/.test(m) || await runs(c));
    if (NETWORK.test(m)) return t('aiError')(`${m} — ${t('aiNetHint')}`);
    const cause = (CAUSES.find(([re]) => re.test(m)) || [])[1];
    return cause ? `${t(cause === 'aiTooLong' && isLocal(c) ? 'aiNoRoom' : cause)} (${m})` : t('aiError')(m);
  }
  // A program that does not answer is closed, or does not accept this page: a request whose answer nobody can read says which.
  async function runs(c) { try { await window.fetch(c.baseUrl, { mode: 'no-cors', cache: 'no-store' }); return true; } catch (e) { return false; } }
  function noAnswer(c, on) {
    const own = c.provider === 'ollama' || c.provider === 'lmstudio' ? c.provider : 'local';
    const web = location.protocol === 'https:';
    if (!on) return shut() ? t('aiLocalSafari') : [t('aiOff')[own], web ? t('aiOffWeb') : ''].filter(Boolean).join(' ');
    // A page opened from a file has no address that Ollama can accept, and to accept every site is no advice to give.
    const page = /^https?:/.test(location.origin) ? location.origin : '';
    if (!page && own !== 'lmstudio') return t('aiRefusesFile')(nameOf(c));
    const how = { win: `setx OLLAMA_ORIGINS "${page}"`, mac: `launchctl setenv OLLAMA_ORIGINS "${page}"` }[device()] || `OLLAMA_ORIGINS="${page}" ollama serve`;
    return t('aiRefuses')[own](own === 'ollama' ? how : page);
  }
  function showTyping() {
    if ($('.ai-typing', body())) return;
    const el = document.createElement('div');
    el.className = 'ai-typing';
    const t0 = Date.now();
    el.innerHTML = `<i></i><i></i><i></i><span></span>`;
    body().appendChild(el);
    const upd = () => { const s = Math.round((Date.now() - t0) / 1000); el.querySelector('span').textContent = `${t('aiThinking')}${s > 2 ? ` ${s} s` : ''}`; };
    upd();
    typingTimer = setInterval(upd, 1000);
    scrollEnd();
  }
  function hideTyping() { clearInterval(typingTimer); const el = $('.ai-typing', body()); if (el) el.remove(); }
  function welcome() {
    if (configured()) { body().innerHTML = ''; addBubble('bot', `<p>${esc(t('aiWelcome'))}</p>`); return; }
    // Without a service there is nobody to write to: the two ways to have one.
    const way = (title, text, button) => `<section class="ai-way"><b>${esc(title)}</b><p>${esc(text)}</p>${button}</section>`;
    body().innerHTML = `<div class="ai-ways"><h3>${esc(t('aiWays'))}</h3>${way(t('aiWay1'), t('pbLead'), `<button type="button" class="btn btn-primary" data-action="paste">${esc(t('pbT'))}</button>`)}${way(t('aiWay2'), t('aiWay2L'), `<button type="button" class="btn" data-ai="settings">${esc(t('aiConnect'))}</button>`)}${ownApp()}</div>`;
  }
  // The third way, on a computer: the program of the AI connects to Valesta, where the service allows it.
  const ownApp = () => (device() === 'phone' ? '' : `<p class="hint">${esc(t('aiSubHint'))} <a href="${REPO}/blob/main/docs/ai/README.md#6-your-ai-program-connected-to-valesta" target="_blank" rel="noopener noreferrer">${esc(t('aiSubHow'))}</a></p>`);
  function updateComposer() {
    const b = panel.querySelector('[data-ai="send"]');
    b.innerHTML = busy ? IC.stop : IC.send;
    b.classList.toggle('btn-danger', busy);
    labels();
  }

  // ---------- settings view ----------
  // Where the service is based, so the person knows when data leave the European Economic Area.
  const EEA = ['AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'IE', 'IT', 'LV', 'LT', 'LU', 'MT', 'NL', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE', 'IS', 'LI', 'NO'];
  function seatOf(who) {
    if (who.seat === 'local') return t('aiSeatLocal');
    if (!who.seat) return t('aiSeatUnknown');
    let place = who.seat;
    try { place = new Intl.DisplayNames([V().uiLang()], { type: 'region' }).of(who.seat); } catch (e) { /* keep the code */ }
    return t('aiSeat')(place, !EEA.includes(who.seat));
  }
  const opt = (v, l, sel) => `<option value="${esc(v)}"${sel ? ' selected' : ''}>${esc(l)}</option>`;
  const act = (a, label, cls, key) => `<button type="button" class="btn btn-sm${cls ? ` ${cls}` : ''}" data-ai="${a}"${key ? ` data-key="${esc(key)}"` : ''}>${esc(label)}</button>`;
  const field = (k, label, value, o) => `<label class="fld"><span>${label}</span><input type="${(o || {}).type || 'text'}" data-set="${k}" value="${esc(value)}" placeholder="${esc((o || {}).ph || '')}" autocomplete="off" autocapitalize="off" spellcheck="false"></label>`;
  const check = (k, on, label, note) => `<label class="chk"><input type="checkbox" data-set="${k}"${on ? ' checked' : ''}><span>${esc(label)}${note ? ` <em>${esc(note)}</em>` : ''}</span></label>`;
  // The two groups together, with the same weight, and nobody chosen for the person.
  function choiceView() {
    const group = (g, other) => {
      const away = g === 'cloud' ? '' : device() === 'phone' ? 'aiLocalPhone' : shut() ? 'aiLocalSafari' : ''; // no program of this kind runs on a phone
      const names = Object.keys(S).filter((k) => S[k].group === g).map((k) => `<button type="button" class="btn" data-ai="use" data-key="${k}"${k === settings.provider ? ' aria-current="true"' : ''}>${esc(S[k].label || other)}</button>`);
      return `<section class="ai-group"><h3>${esc(t(g === 'cloud' ? 'aiCloudT' : 'aiLocalT'))}</h3><p>${esc(t(away || (g === 'cloud' ? 'aiCloudL' : 'aiLocalL')))}</p>${away ? '' : `<div class="ai-pick">${names.join('')}</div>`}</section>`;
    };
    return `<h2 class="ai-h">${esc(t('aiWhich'))}</h2>${group('cloud', t('aiOther'))}${group('local', t('aiOtherLocal'))}${ownApp()}`;
  }
  function chosenView(c) {
    const s = S[c.provider];
    const ph = s.group === 'local' ? 'http://localhost:8080/v1' : 'https://…/v1';
    const address = field('url', esc(t('aiBaseUrl')), c.baseUrl, { type: 'url', ph });
    const known = (s.addresses || []).map((x) => act('address', x.name, '', x.name)).join('');
    const none = Providers.searchMode(c.provider) === 'none';
    return `<div class="ai-chosen"><b>${esc(s.label || t(s.group === 'cloud' ? 'aiOther' : 'aiOtherLocal'))}</b>${act('other-ai', t('aiChange'))}</div>
      ${s.label ? '' : `${known ? `<div class="row-actions">${known}</div>` : ''}${address}${s.group === 'local' ? `<p class="ai-note">${esc(t('aiAddressHow'))}</p>` : ''}`}
      <div class="ai-dep" id="ai-dep"></div>
      <details class="ai-more"${more ? ' open' : ''}><summary>${IC.chev}${esc(t('aiMore'))}</summary>
        ${s.effort ? `<label class="fld"><span>${esc(t('aiEffort'))}</span><select data-set="effort">${['low', 'medium', 'high'].map((k) => opt(k, t('aiEfforts')[k], settings.effort === k)).join('')}</select></label>` : ''}
        ${none ? '' : check('web', settings.web, t('aiWeb'))}
        ${check('geodata', !!load('valesta-geodata'), t('aiGeodata'))}<p class="ai-note">${esc(t('aiGeodataHint'))}</p>
        ${s.label && !s.company ? address : ''}</details>`;
  }
  // What depends on the address: where the service is, the key, the model, the test.
  function paintDep() {
    const box = $('#ai-dep');
    const c = cfg();
    if (!box || !c.provider) return;
    const who = Providers.receiver(c);
    const local = isLocal(c);
    const bad = c.baseUrl && !reachable(c.baseUrl);
    if (!S[c.provider].company && (!c.baseUrl || bad)) { box.innerHTML = bad ? `<p class="ai-note warn" role="alert">${esc(t('aiAddressBad'))}</p>` : ''; return; }
    const known = (S.other.addresses || []).find((x) => who && who.name === x.name);
    const link = S[c.provider].keyUrl || (known && known.keyUrl);
    const key = `${esc(t('aiKey'))}${link ? ` · <a href="${esc(link)}" target="_blank" rel="noopener noreferrer">${esc(t('aiKeyGet'))}</a>` : ''}`;
    box.innerHTML = `<p class="${local ? 'hint' : 'ai-note'}">${esc(seatOf(who))}${local ? '' : ` ${esc(t('aiSeatMore'))}`}</p>
      ${local ? '<div id="ai-look" role="status"></div>' : `${field('key', key, c.apiKey, { type: 'password' })}${check('remember', settings.remember, t('aiRemember'), t('aiRememberNote'))}`}
      <div id="ai-model-box"></div>
      ${local ? '' : check('redact', settings.redact, t('aiRedact'))}
      <div class="row-actions">${act('test', t('aiTest'))}<span class="grow"></span>${act('done', 'OK', 'btn-primary')}</div>
      <p id="ai-test" class="ai-note" role="status" hidden></p>
      ${local ? '' : `<p class="hint">${esc(t('aiPrivacy'))}</p>`}`;
    paintModel();
    paintLook();
  }
  function paintModel(focus) {
    const box = $('#ai-model-box');
    if (!box) return;
    const c = cfg();
    const list = (offered[slotOf(c.provider)] || S[c.provider].models).slice();
    if (c.model && !list.includes(c.model)) list.push(c.model);
    box.innerHTML = writing ? `${field('model', esc(t('aiModel')), c.model)}${list.length ? `<button type="button" class="link" data-ai="model-list">${esc(t('aiModelList'))}</button>` : ''}`
      : `<label class="fld"><span>${esc(t('aiModel'))}</span><select data-set="model">${c.model ? '' : opt('', t(list.length ? 'aiModelPick' : 'aiModelsLater'), true)}${list.map((m) => opt(m, m, m === c.model)).join('')}${opt('…', t('aiOtherModel'))}</select></label>`;
    if (focus) $('[data-set="model"]', box).focus();
  }
  function paintLook() {
    const box = $('#ai-look');
    if (!box) return;
    const a = answer && answer.of === cfg().baseUrl ? answer : null;
    const none = !cfg().model && !!a && a.state !== 'ok' && a.state !== 'error';
    $('#ai-model-box').hidden = none;
    $('#ai-dep [data-ai="test"]').hidden = none;
    box.innerHTML = !a ? '' : a.state === 'looking' ? `<p class="ai-note">${esc(t('aiLooking'))}</p>` : a.state === 'ok' ? `<p class="ai-note ok">${esc(t('aiFound')(a.n))}</p>`
      : `<div class="ai-note warn">${inline(esc(a.text))}<div class="row-actions">${act('look', t('lkRetry'))}</div></div>`;
  }
  function say(html, cls) {
    const out = $('#ai-test');
    if (!out) return;
    out.hidden = !html;
    out.className = `ai-note${cls ? ` ${cls}` : ''}`;
    out.innerHTML = html;
    out.scrollIntoView({ block: 'nearest' });
  }
  const online = (c) => Object.assign({}, c, { fetch: window.fetch.bind(window) });
  // The program on this computer: is it open, does it accept this page, which models has it.
  async function look() {
    const c = cfg();
    if (!isLocal(c) || !reachable(c.baseUrl)) return;
    answer = { of: c.baseUrl, state: 'looking' };
    paintLook();
    let now;
    try {
      const list = await Providers.models(online(c));
      offered[slotOf(c.provider)] = list;
      now = list.length ? { state: 'ok', n: list.length } : { state: 'empty', text: t('aiNoModels')(nameOf(c)) };
      if (!c.model && list.length) settings.models[slotOf(c.provider)] = list[0];
    } catch (e) { now = { state: NETWORK.test(e.message) || /^403\b/.test(e.message) ? 'off' : 'error', text: await inWords(e, c) }; }
    if (cfg().provider !== c.provider || cfg().baseUrl !== c.baseUrl) return; // the person has gone on
    answer = Object.assign({ of: c.baseUrl }, now);
    saveSettings();
    paintLook();
    paintModel();
    labels();
  }
  function renderSettings() {
    const box = $('#ai-settings');
    const c = cfg();
    box.innerHTML = c.provider && !choosing ? chosenView(c) : choiceView();
    box.scrollTop = 0;
    const folded = $('.ai-more', box);
    if (folded) folded.addEventListener('toggle', () => { more = folded.open; });
    paintDep();
    box.oninput = box.onchange = onSet;
    box.onkeydown = (e) => { if (e.key === 'Enter' && e.target.matches('input:not([type="checkbox"])')) { e.preventDefault(); testConnection(); } };
  }
  function onSet(e) {
    const el = e.target;
    const k = el.dataset.set;
    if (!k) return;
    const p = settings.provider;
    const slot = slotOf(p);
    if (k === 'model' && el.value === '…') { writing = true; return paintModel(true); }
    if (k === 'key') { sessionKeys[slot] = el.value.trim(); if (settings.remember) keys[slot] = el.value.trim(); }
    else if (k === 'remember') { settings.remember = el.checked; keys = el.checked ? Object.assign({}, keys, sessionKeys) : {}; }
    else if (k === 'model') settings.models[slot] = el.value.trim();
    else if (k === 'url') {
      if (addressOf(p) !== el.value.trim()) { settings.urls[p] = el.value.trim(); history = []; answer = null; paintDep(); }
      if (e.type === 'change') look();
    }
    else if (k === 'effort') settings.effort = el.value;
    else if (k === 'web' || k === 'redact') settings[k] = el.checked;
    else if (k === 'geodata') { if (el.checked) store('valesta-geodata', { accepted: new Date().toISOString() }); else drop('valesta-geodata'); }
    saveSettings();
    labels();
  }
  function use(p) {
    if (settings.provider !== p) history = [];
    settings.provider = p;
    choosing = writing = more = false;
    answer = null;
    saveSettings();
    renderSettings();
    labels();
    const first = $('#ai-settings input:not([type="checkbox"])');
    if (first && window.innerWidth > 700) first.focus();
    look();
  }
  function showView(v) {
    view = v;
    $('#ai-settings').hidden = v !== 'settings';
    body().hidden = v !== 'chat';
    if (v === 'chat' && !history.length) welcome();
    $('#ai-compose').hidden = v !== 'chat' || !configured();
    $('#ai-files').hidden = v !== 'chat';
    $('#ai-ask').hidden = true;
    if (v === 'settings') { renderSettings(); if (!choosing) look(); }
    labels();
  }
  // The test sends no data of the valuation: it asks for the models of the service and for one word.
  async function testConnection() {
    const c = cfg();
    if (!c.provider || (!S[c.provider].company && !reachable(c.baseUrl))) return;
    const p = c.provider;
    const slot = slotOf(p);
    const same = () => cfg().provider === p && cfg().baseUrl === c.baseUrl;
    say(esc(t('aiTesting')));
    try {
      let list = [];
      if (isLocal(c)) {
        await look();
        if (!same()) return;
        if (!answer || (answer.state !== 'ok' && !c.model) || /^(off|empty)$/.test(answer.state)) return say(''); // the note above says what to do
        list = offered[slot] || [];
      } else {
        // A service of the other addresses may have no list: then the name of the model is written by hand.
        try { list = await Providers.models(online(c)); } catch (e) { if (p !== 'other' || NETWORK.test(e.message) || /^40[13]\b/.test(e.message)) throw e; }
        if (!same()) return;
      }
      if (list.length) {
        offered[slot] = p === 'other' ? list.sort((a, b) => a.localeCompare(b)) : list;
        // A model that the person chose stays; the one of the app gives its place when the service does not have it any more.
        if (!settings.models[slot] && !list.includes(c.model)) settings.models[slot] = S[p].models.find((m) => list.includes(m)) || (p !== 'other' || list.length === 1 ? list[0] : '');
        saveSettings();
        paintModel();
        labels();
      }
      if (!cfg().model) {
        if (!list.length) { writing = true; paintModel(); }
        say(esc(list.length ? t('aiPick')(list.length) : t('aiNoList')), 'ok');
        return $('#ai-model-box [data-set="model"]').focus();
      }
      await Providers.call(online(cfg()), { system: 'Reply with the single word OK.', messages: [{ role: 'user', parts: [{ type: 'text', text: 'ping' }] }], tools: [] });
      if (same()) say(esc(t('aiTestOk')), 'ok');
    } catch (e) { const text = await inWords(e, c); if (same()) say(inline(esc(text)), 'warn'); }
  }

  // ---------- attachments ----------
  const b64 = (file) => new Promise((resolve, reject) => { const rd = new FileReader(); rd.onload = () => resolve(String(rd.result).split(',')[1] || ''); rd.onerror = reject; rd.readAsDataURL(file); });
  async function docxText(buf) {
    const u8 = new Uint8Array(buf);
    const dv = new DataView(buf);
    let eocd = -1;
    for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) throw new Error('not a zip file');
    const count = dv.getUint16(eocd + 10, true);
    let p = dv.getUint32(eocd + 16, true);
    const dec = new TextDecoder();
    for (let k = 0; k < count && dv.getUint32(p, true) === 0x02014b50; k++) {
      const method = dv.getUint16(p + 10, true);
      const csize = dv.getUint32(p + 20, true);
      const nlen = dv.getUint16(p + 28, true);
      const elen = dv.getUint16(p + 30, true);
      const clen = dv.getUint16(p + 32, true);
      const lho = dv.getUint32(p + 42, true);
      const name = dec.decode(u8.subarray(p + 46, p + 46 + nlen));
      if (name === 'word/document.xml') {
        const start = lho + 30 + dv.getUint16(lho + 26, true) + dv.getUint16(lho + 28, true);
        const data = u8.subarray(start, start + csize);
        let xml;
        if (method === 0) xml = dec.decode(data);
        else if (typeof DecompressionStream === 'function') xml = dec.decode(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
        else throw new Error('DecompressionStream not supported');
        return xml.replace(/<w:tab\/>/g, '\t').replace(/<w:br\/>/g, '\n').replace(/<\/w:p>/g, '\n').replace(/<[^>]+>/g, '')
          .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, '\'').replace(/&amp;/g, '&').replace(/\n{3,}/g, '\n\n').trim();
      }
      p += 46 + nlen + elen + clen;
    }
    throw new Error('word/document.xml not found');
  }
  async function addFiles(list) {
    for (const f of Array.from(list || [])) {
      const name = f.name || 'file';
      try {
        if (/^image\//.test(f.type) || /\.(jpe?g|png|webp|gif)$/i.test(name)) {
          const url = await V().compressImage(f, 1600, 0.85, false);
          pending.push({ kind: 'image', name, mime: 'image/jpeg', data: url.split(',')[1], dataUrl: url });
        } else if (f.type === 'application/pdf' || /\.pdf$/i.test(name)) {
          if (f.size > 25e6) { V().toast(t('aiFileTooBig')(name)); continue; }
          pending.push({ kind: 'file', name, mime: 'application/pdf', data: await b64(f) });
        } else {
          let text = null;
          if (/\.docx$/i.test(name)) text = await docxText(await f.arrayBuffer());
          else if (/^text\//.test(f.type) || /\.(txt|md|csv|tsv|json|xml|html?|eml)$/i.test(name)) {
            text = await f.text();
            if (/\.html?$/i.test(name)) text = text.replace(/<(script|style)[\s\S]*?<\/\1>/gi, '').replace(/<[^>]+>/g, ' ').replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, '\n');
          }
          if (text == null) { V().toast(t('aiFileRead')(name)); continue; }
          if (text.length > 150000) { V().toast(t('aiFileTooBig')(name)); continue; }
          pending.push({ kind: 'text', name, text });
        }
      } catch (e) { V().toast(t('aiFileRead')(name)); }
    }
    renderPending();
  }
  function renderPending() {
    $('#ai-files').innerHTML = pending.map((p, i) => `<span class="ai-file">${p.kind === 'image' ? '🖼' : p.kind === 'file' ? '📄' : '📝'} ${esc(p.name)}<button type="button" data-ai="unfile" data-i="${i}" aria-label="${esc(t('del'))}">✕</button></span>`).join('');
  }

  // ---------- voice ----------
  // The browser writes what it hears. When it does it on the device nothing leaves it; else it sends the audio to a service of
  // its maker, so the person chooses first (kept in VKEY, and in the privacy window). Where the browser cannot do it, the
  // app says how the system does it, with the text field ready.
  const VKEY = 'valesta-voice';
  const native = !!(window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform());
  const recognition = () => (window.ValestaDesktop || native ? null : window.SpeechRecognition || window.webkitSpeechRecognition || null); // the installed apps give no page the microphone
  function systemVoice(why) {
    V().toast([why, t('aiMicHow')[device()]].filter(Boolean).join(' '));
    $('#ai-input').focus();
  }
  async function onDevice(SR, lang) {
    if (typeof SR.available !== 'function') return false;
    try { return (await SR.available({ langs: [lang], processLocally: true })) === 'available'; } catch (e) { return false; }
  }
  async function toggleMic() {
    if (rec) { rec.stop(); return; }
    const SR = recognition();
    if (!SR) return systemVoice();
    const lang = (window.I18N && I18N.LOCALE && I18N.LOCALE[V().uiLang()]) || 'en-GB';
    const choice = load(VKEY);
    if (choice && choice.use === 'system') return systemVoice();
    const local = await onDevice(SR, lang);
    if (local || choice) return listen(SR, lang, local);
    question(`<b id="ai-ask-t">${esc(t('privVoice'))}</b><p>${esc(t('privVoiceDesc'))}</p><div class="row-actions"><button type="button" class="btn btn-sm btn-primary" data-ai="voice-browser">${esc(t('aiVoiceBrowser'))}</button><button type="button" class="btn btn-sm" data-ai="voice-system">${esc(t('aiVoiceSystem'))}</button></div>`);
  }
  function chooseVoice(use) {
    store(VKEY, { use, accepted: new Date().toISOString() });
    question('');
    return toggleMic();
  }
  function listen(SR, lang, local) {
    const btn = panel.querySelector('[data-ai="mic"]');
    const input = $('#ai-input');
    const base = input.value ? input.value.replace(/\s*$/, ' ') : '';
    rec = new SR();
    rec.lang = lang;
    if (local) rec.processLocally = true;
    rec.interimResults = true;
    rec.continuous = true;
    rec.onresult = (e) => {
      let text = '';
      for (let i = 0; i < e.results.length; i++) text += e.results[i][0].transcript;
      input.value = base + text;
      autosize();
    };
    rec.onerror = (e) => {
      if (e.error === 'aborted') return;
      if (e.error === 'no-speech' || e.error === 'audio-capture') return V().toast(t('aiMicSilent'));
      systemVoice(t(e.error === 'not-allowed' ? 'aiMicDenied' : 'aiMicFail'));
    };
    rec.onend = () => { rec = null; btn.classList.remove('rec'); input.placeholder = t('aiPlaceholder'); };
    try { rec.start(); btn.classList.add('rec'); input.placeholder = t('aiListening'); } catch (e) { rec = null; systemVoice(t('aiMicFail')); }
  }

  // ---------- consent ----------
  // Before the first sending to a service the person reads who receives what, and agrees. The consent is of one service, stays on
  // this device and is taken back in the privacy window. When the names are included it is another question.
  function agreed(who) { const x = (load(CKEY) || {})[who.id]; return !!x && (settings.redact || !!x.names); }
  function askConsent(who) {
    const gets = t('aiAskData').concat(settings.redact ? [] : [t('aiAskNames')]);
    question(`<b id="ai-ask-t">${esc(t('aiAskT')(who.name))}</b>${waiting ? `<p class="ai-held">${esc(waiting)}</p>` : ''}<p>${esc(seatOf(who))}</p><p>${esc(t('aiAskGets'))}</p><ul>${gets.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
      <p>${settings.redact ? `${esc(t('aiAskNot'))} ` : ''}${esc(t('aiAskHow'))}</p><div class="row-actions">${act('agree', t('aiAgree'), 'btn-primary')}${act('agree-no', t('supNotNow'))}</div>`);
  }
  function consent(yes) {
    const who = Providers.receiver(cfg());
    const held = waiting;
    waiting = null;
    question('');
    if (!yes || !who) return $('#ai-input').focus();
    store(CKEY, Object.assign({}, load(CKEY), { [who.id]: { name: who.name, accepted: new Date().toISOString(), names: !settings.redact } }));
    return send(held);
  }

  // ---------- conversation ----------
  function send(preset) {
    if (busy) { if (ctrl) ctrl.abort(); return; }
    if (rec) rec.stop();
    const input = $('#ai-input');
    let text = (preset != null ? preset : input.value).trim();
    if (!text && !pending.length) return;
    if (!configured()) { showView('settings'); return; }
    const who = Providers.receiver(cfg());
    waiting = null;
    if (who.seat !== 'local' && !agreed(who)) {
      // What waits is in the field, where the person reads it; words that were there already stay, and it is kept apart.
      if (preset != null && input.value.trim() && input.value.trim() !== text) waiting = text; else { input.value = text; autosize(); }
      return askConsent(who);
    }
    question('');
    if (!text) text = t('aiQuick')[0][1];
    const files = pending;
    pending = [];
    renderPending();
    if (preset == null || input.value.trim() === text) { input.value = ''; autosize(); } // other words of the person stay
    const parts = [];
    files.forEach((f) => {
      if (f.kind === 'image') parts.push({ type: 'image', mime: f.mime, data: f.data });
      else if (f.kind === 'file') parts.push({ type: 'file', mime: f.mime, name: f.name, data: f.data });
      else parts.push({ type: 'text', text: `--- ${f.name} ---\n${f.text}` });
    });
    parts.push({ type: 'text', text });
    const imgs = files.filter((f) => f.kind === 'image');
    const el = addBubble('user', md(text) + (files.length ? `<div class="ai-att">📎 ${files.map((f) => esc(f.name)).join(' · ')}</div>` : ''));
    if (imgs.length) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn btn-sm';
      b.style.marginTop = '6px';
      b.textContent = `＋ ${t('tabs').foto}`;
      b.onclick = () => {
        V().beginChange();
        imgs.forEach((im) => V().state.photos.push({ id: 'p' + Date.now() + Math.random().toString(36).slice(2, 6), dataUrl: im.dataUrl, caption: im.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '), cover: false }));
        V().commitChange();
        b.disabled = true;
      };
      el.appendChild(b);
    }
    runTurn(parts, text);
  }

  async function runTurn(parts, request) {
    const c = cfg();
    busy = true;
    ctrl = new AbortController();
    updateComposer();
    const signal = ctrl.signal;
    const fetchFn = (u, init) => window.fetch(u, Object.assign({}, init || {}, { signal }));
    const pc = Object.assign({}, c, { fetch: fetchFn });
    const web = !!settings.web && Providers.searchMode(c.provider) !== 'none';
    const env = { state: V().state, lang: V().reportLang(), uiLang: V().uiLang(), fetch: fetchFn, redact: settings.redact, geocoder: load('valesta-geocoder'), geodata: !!load('valesta-geodata'), search: (q) => Providers.search(pc, q) };
    const system = AITools.systemPrompt({ currency: window.I18N && I18N.currency ? I18N.currency() : 'EUR', uiLang: V().uiLang(), reportLang: V().reportLang(), today: new Date().toISOString().slice(0, 10), search: web ? Providers.searchMode(c.provider) : 'none' });
    const turn = { snap: null, changes: 0, tools: [], sources: [], foot: null, request: request || '', lastText: '' };
    history.push({ role: 'user', parts });
    try {
      for (let step = 0; step < 18; step++) {
        showTyping();
        const out = await Providers.call(pc, { system, messages: history, tools: AITools.TOOLS, webSearch: web });
        history.push(out.message);
        hideTyping();
        (out.message.sources || []).forEach((s) => turn.sources.push(s));
        if (out.message.text) { turn.lastText = out.message.text; addBubble('bot', md(out.message.text)); }
        if (out.stop === 'pause') continue;
        if (out.stop === 'refusal') { addSys(t('aiRefusal')); break; }
        if (!out.message.toolCalls.length) { if (out.stop === 'length') addSys(t('aiTruncated')); break; }
        const results = [];
        for (const call of out.message.toolCalls) {
          if (signal.aborted) { results.push({ id: call.id, name: call.name, content: '{"error":"stopped by the user"}', isError: true }); continue; }
          if (AITools.WRITES.has(call.name) && !turn.snap) turn.snap = V().beginChange();
          env.state = V().state;
          env.lang = V().reportLang();
          const r = await AITools.execute(call.name, call.args, env);
          if (r.changed) {
            turn.changes += call.name === 'update_fields' || call.name === 'update_comparable' ? (r.result.applied || []).length : 1;
            V().commitChange();
          }
          turn.tools.push({ name: call.name, ok: r.ok });
          results.push({ id: call.id, name: call.name, content: JSON.stringify(r.result), isError: !r.ok });
          renderFoot(turn);
        }
        history.push({ role: 'tool', results });
        if (signal.aborted) throw new DOMException('aborted', 'AbortError');
      }
    } catch (e) {
      hideTyping();
      const last = history[history.length - 1];
      if (last && last.role === 'assistant' && last.toolCalls && last.toolCalls.length) {
        history.push({ role: 'tool', results: last.toolCalls.map((tc) => ({ id: tc.id, name: tc.name, content: '{"error":"interrupted"}', isError: true })) });
      }
      if (signal.aborted || (e && e.name === 'AbortError')) addSys(t('aiStopped')); else addErr(e);
    } finally {
      hideTyping();
      busy = false;
      ctrl = null;
      updateComposer();
      if (turn.snap && turn.changes && V().aiProposal) {
        V().aiProposal({ before: JSON.parse(turn.snap.json), request: turn.request, summary: turn.lastText, sources: turn.sources, provider: nameOf(c) || c.model, model: c.model });
      }
      renderFoot(turn, true);
    }
  }
  function renderFoot(turn, final) {
    if (!turn.tools.length && !(final && turn.sources.length)) return;
    if (!turn.foot) turn.foot = addBubble('bot foot', '');
    else if (final) body().appendChild(turn.foot);
    const names = t('aiTools') || {};
    const seen = {};
    const chips = turn.tools.filter((x) => { const k = x.name + x.ok; if (seen[k]) { seen[k]++; return false; } seen[k] = 1; return true; })
      .map((x) => `<span class="ai-tool ${x.ok ? 'ok' : 'ko'}">${esc(names[x.name] || x.name)}${seen[x.name + x.ok] > 1 ? ` ×${seen[x.name + x.ok]}` : ''}</span>`).join('');
    const urls = [];
    turn.sources.forEach((s) => { if (s.url && !urls.some((u) => u.url === s.url)) urls.push(s); });
    turn.foot.innerHTML = `<div class="ai-tools">${chips}</div>` +
      (final && turn.changes && turn.snap ? `<div class="ai-undo"><span class="hint" style="margin:0">${esc(t('aiChangesReview')(turn.changes))}</span></div>` : '') +
      (final && urls.length ? `<div class="ai-sources"><b>${esc(t('aiSources'))}</b>${urls.slice(0, 8).map((s) => `<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.title || s.url)}</a>`).join('')}</div>` : '');
    scrollEnd();
  }

  // ---------- events ----------
  function onClick(e) {
    const b = e.target.closest('[data-ai]');
    if (!b) return;
    const a = b.dataset.ai;
    if (a === 'close') return close();
    if (a === 'settings') { choosing = false; return showView(view === 'settings' ? 'chat' : 'settings'); }
    if (a === 'use') return use(b.dataset.key);
    if (a === 'other-ai') { choosing = true; return renderSettings(); }
    if (a === 'address') { settings.urls.other = S.other.addresses.find((x) => x.name === b.dataset.key).url; history = []; saveSettings(); renderSettings(); return labels(); }
    if (a === 'model-list') { writing = false; return paintModel(true); }
    if (a === 'look') return look();
    if (a === 'agree' || a === 'agree-no') return consent(a === 'agree');
    if (a === 'done') return showView('chat');
    if (a === 'new') { if (busy && ctrl) ctrl.abort(); history = []; pending = []; renderPending(); return showView('chat'); }
    if (a === 'attach') return $('#file-ai').click();
    if (a === 'mic') return toggleMic();
    if (a === 'voice-browser' || a === 'voice-system') return chooseVoice(a.slice(6));
    if (a === 'send') return send();
    if (a === 'quick' && busy) return;
    if (a === 'quick') { const q = t('aiQuick')[+b.dataset.i]; if (q && (+b.dataset.i === 0) && !pending.length) { $('#ai-input').value = q[1]; autosize(); $('#file-ai').click(); return; } return send(q ? q[1] : ''); }
    if (a === 'unfile') { pending.splice(+b.dataset.i, 1); return renderPending(); }
    if (a === 'test') return testConnection();
  }
  // In the v2 shell the assistant lives in the AI tab of the context panel (window.ValestaShell).
  function open() {
    if (!panel) return;
    if (window.ValestaShell) window.ValestaShell.showAI(); else document.body.classList.add('ai-open');
    panel.setAttribute('aria-hidden', 'false');
    document.querySelectorAll('.mobile-bar [data-action="assistant"]').forEach((x) => x.classList.add('on'));
    labels();
    if (view === 'chat') showView('chat'); // as the settings are now
    window.dispatchEvent(new Event('resize'));
    setTimeout(() => { const i = $('#ai-input'); if (i && view === 'chat' && window.innerWidth > 700) i.focus(); }, 60);
  }
  function close() {
    if (window.ValestaShell) window.ValestaShell.hideAI(); else document.body.classList.remove('ai-open');
    if (panel) panel.setAttribute('aria-hidden', 'true');
    document.querySelectorAll('.mobile-bar [data-action="assistant"]').forEach((x) => x.classList.remove('on'));
    window.dispatchEvent(new Event('resize'));
  }
  const toggle = () => ((window.ValestaShell ? window.ValestaShell.aiVisible() : document.body.classList.contains('ai-open')) ? close() : open());
  function ask(text) { open(); if (configured()) send(text); }

  window.ValestaAI = {
    init() { build(); labels(); welcome(); },
    open, close, toggle, ask,
    ready: () => configured(),
    settings() { open(); showView('settings'); },
    relabel() { labels(); if (!history.length && panel) welcome(); },
    _md: md,
  };
})();
