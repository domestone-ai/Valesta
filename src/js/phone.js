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
/* ValestaPhone — the phone and the computer on one valuation, in the page (docs/architecture.md, "Phone and computer").
 * On the computer: the window with the QR code, the mark in the header, the valuation given to the phone. On the phone: the bar
 * with the state of the link, and the store of what has not reached the computer yet. The messages and the union of the changes
 * are in link.js, the server is desktop/hub.js, the valuation belongs to editor.js. */
(function () {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = (s) => String(s === null || s === undefined ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const bridge = (window.ValestaDesktop && window.ValestaDesktop.link) || null;
  const near = location.protocol === 'http:' && Link.isLocal(location.host);
  const page = near ? Link.parse(location.href) : null; // this page comes from the computer, with the key of the code
  const bare = near && !page && +location.port >= Link.PORT && +location.port < Link.PORT + 10; // the same page without the code
  const NET_KEY = 'valesta-link-net'; // the network chosen on this computer
  const DEVICE_KEY = 'valesta-guest'; // the name of this phone for the computer: a random text
  const HELP_AFTER = 25000;
  const FAREWELL = 900; // the phones read that the link is closed before the server goes
  const DOWNLOADS = 'https://github.com/domestone-ai/Valesta/releases/latest';
  const WEB_APP = 'https://domestone-ai.github.io/Valesta/';
  let ed = null; // the functions of the editor (mount)
  let t = (k) => k;
  const stored = (key) => { try { return localStorage.getItem(key); } catch (e) { return null; } };
  const store = (key, v) => { try { localStorage.setItem(key, v); } catch (e) { /* this visit only */ } };

  // ---------- the computer: the server, the phones, the valuations ----------
  let host = null; // { link, key, port, addresses, firewall }
  let peers = [];
  let came = false; // a phone came since the server started
  let failed = false;
  let address = '';
  let turn = Promise.resolve();
  const inTurn = (job) => { const p = turn.then(job); turn = p.catch(() => {}); return p; };
  const isOpen = (id) => id === ed.state().meta.id;

  async function read(id) {
    await ed.settled();
    if (isOpen(id)) return { state: ed.state(), updated: ed.edited() };
    const rec = await ed.archive.get(id);
    return rec ? { state: rec.state, updated: Date.parse(rec.updated) || 0 } : null;
  }
  async function write(id, state, info) {
    await ed.settled();
    const open = isOpen(id);
    const old = new Set(((open ? ed.state() : ((await ed.archive.get(id)) || { state: {} }).state).photos || []).map((p) => p.id));
    const added = (state.photos || []).filter((p) => !old.has(p.id)).length;
    if (open) await ed.apply(state); else await ed.archive.put(state);
    if (added) arrived(added);
    if (info.conflicts.length) collisions(id, state, info.conflicts);
  }
  // Photos often come one after the other: one message for all of them.
  let count = 0;
  let countTimer = null;
  function arrived(n) {
    count += n;
    clearTimeout(countTimer);
    ed.toast(t('phPhotos')(count));
    countTimer = setTimeout(() => { count = 0; }, 6000);
  }
  function onPeers(list) {
    const had = peers.some((p) => p.on);
    if (list.some((p) => !peers.some((q) => q.id === p.id))) again = false;
    peers = list;
    if (list.length) came = true;
    if (!had && list.some((p) => p.on) && !shown()) ed.toast(t('phOn')(names()));
    paint();
  }
  const begin = () => inTurn(async () => {
    if (host) return;
    const key = Sealed.newKey();
    const o = { key, app: ed.version, name: '', current: () => ed.state().meta.id, title: ed.title, read, write, keep: (id, state) => ed.archive.copy(state), onPeers, ready: (id) => (isOpen(id) ? ed.quiet() : null) };
    const link = Link.host(o);
    try {
      const r = await bridge.start((bytes) => link.answer(bytes));
      o.name = r.name;
      host = { link, key, port: r.port, addresses: r.addresses, firewall: r.firewall };
      address = (r.addresses.find((a) => a.name === stored(NET_KEY)) || r.addresses[0] || { address: '' }).address;
      failed = false;
    } catch (e) { link.stop(); failed = true; }
    peers = [];
    came = false;
    paint();
  });
  const finish = () => inTurn(async () => {
    if (!host) return;
    const old = host;
    const there = peers.length > 0;
    host = null;
    peers = [];
    old.link.stop();
    paint();
    if (there) await new Promise((r) => setTimeout(r, FAREWELL));
    await bridge.stop();
  });
  const url = () => (host && address ? Link.url(`${address}:${host.port}`, host.key) : '');
  const names = () => (peers.filter((p) => p.on).length ? peers.filter((p) => p.on) : peers).map((p) => p.name).join(', ');

  // ---------- the computer: the window ----------
  let again = false; // the code is shown for one more phone
  let help = false;
  let helpTimer = null;
  let fire = '';
  const dlg = () => $('#dlg');
  const shown = () => dlg().open && dlg().dataset.phone === '1';
  function open() {
    const d = dlg();
    d.dataset.phone = '1';
    d.classList.add('dlg-phone');
    d.setAttribute('aria-labelledby', 'dlg-title');
    again = false;
    help = false;
    fire = '';
    draw();
    if (!d.open) d.showModal();
    if (bridge && !host) begin();
    clearTimeout(helpTimer);
    helpTimer = setTimeout(() => { if (shown() && !came) { help = true; draw(); } }, HELP_AFTER);
  }
  function closed() {
    const d = dlg();
    if (d.dataset.phone !== '1') return;
    delete d.dataset.phone;
    d.classList.remove('dlg-phone');
    clearTimeout(helpTimer);
    if (!came) finish();
  }
  const btn = (action, label, cls) => `<button type="button" class="btn${cls ? ` ${cls}` : ''}" data-action="${action}">${esc(label)}</button>`;
  function draw() {
    const on = peers.length > 0 && !again;
    const body = !bridge ? noServer() : failed ? broken() : on ? linked() : waiting();
    const focus = document.activeElement && dlg().contains(document.activeElement) ? document.activeElement.id : '';
    dlg().innerHTML = `<div class="dlg-head"><h2 id="dlg-title">${esc(t('phLink'))}</h2><button type="button" class="btn btn-icon" data-action="dlg-close" aria-label="${esc(t('bClose'))}">✕</button></div>${body}`;
    if (focus && $(`#${focus}`)) $(`#${focus}`).focus();
    const d = $('#ph-help');
    if (d) d.addEventListener('toggle', () => { help = d.open; });
    const net = $('#ph-net');
    if (net) net.addEventListener('change', () => { address = net.value; const a = host.addresses.find((x) => x.address === address); if (a) store(NET_KEY, a.name); draw(); });
  }
  function waiting() {
    const code = url();
    const nets = host ? host.addresses : [];
    const kind = (a) => (a.kind === 'real' ? '' : ` · ${t('phNetKind')[a.kind]}`);
    return `<div class="dlg-body ph"><p class="ph-lead">${esc(t('phLead'))}</p>
      <div class="ph-main"><div class="ph-qr">${code ? QR.svg(code, { title: t('phQr') }) : '<span class="ph-qr-wait"></span>'}</div>
      <div class="ph-side"><ol class="ph-steps">${t('phSteps').map((x) => `<li>${esc(x)}</li>`).join('')}</ol>
      <p class="ph-state" id="ph-state" role="status"><i class="lk-dot wait"></i>${esc(!host ? t('phStarting') : code ? t('phWait') : t('phNoNet'))}</p></div></div>
      ${nets.length > 1 ? `<label class="fld ph-net"><span>${esc(t('phNet'))}</span><select id="ph-net">${nets.map((a) => `<option value="${esc(a.address)}"${a.address === address ? ' selected' : ''}>${esc(`${a.name} · ${a.address}${kind(a)}`)}</option>`).join('')}</select></label>` : ''}
      <details class="ph-help" id="ph-help"${help ? ' open' : ''}><summary>${esc(t('phHelpT'))}</summary><ul>${t('phHelp').map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
      ${host && host.firewall ? `<div class="row-actions">${btn('ph-firewall', t('phFw'), 'btn-sm')}<span id="ph-fw" role="status">${esc(fire)}</span></div>` : ''}</details>
      <p class="hint ph-safe">${esc(t('phSafe'))}</p></div>`;
  }
  function linked() {
    const list = peers.map((p) => `<li><i class="lk-dot${p.on ? '' : ' wait'}"></i><span>${esc(p.on ? t('phOn')(p.name) : t('phAway')(p.name))}</span></li>`).join('');
    return `<div class="dlg-body ph"><div class="ph-ok">${ed.ic('check')}</div><ul class="ph-peers" id="ph-state" role="status">${list}</ul><p class="ph-lead">${esc(t('phOnText'))}</p></div>
      <div class="dlg-foot">${btn('ph-stop', t('phStop'), 'btn-danger')}<span class="grow"></span>${btn('ph-again', t('phAnother'))}${btn('dlg-close', t('phDone'), 'btn-primary')}</div>`;
  }
  const broken = () => `<div class="dlg-body ph"><p class="ph-lead" id="ph-state" role="status">${esc(t('phFail'))}</p><div class="row-actions">${btn('ph-retry', t('lkRetry'), 'btn-primary')}</div></div>`;
  // The web app and the single file have no server: what they can do instead.
  const noServer = () => `<div class="dlg-body ph"><section class="ph-none"><h3>${esc(t('phNoneT'))}</h3><p>${esc(t('phNone'))}</p><div class="row-actions"><a class="btn btn-primary" href="${DOWNLOADS}" target="_blank" rel="noopener noreferrer">${esc(t('phNoneGet'))}</a></div></section>
      <section class="ph-none ph-web"><div class="ph-qr">${QR.svg(WEB_APP, { title: t('phWebT') })}</div><div><h3>${esc(t('phWebT'))}</h3><p>${esc(t('phWeb'))}</p></div></section></div>`;
  function paint() {
    const b = $('#tb-phone');
    if (b) {
      const on = peers.some((p) => p.on);
      b.classList.toggle('on', on);
      b.classList.toggle('away', !on && peers.length > 0);
      const tip = !peers.length ? t('phLink') : on ? t('phOn')(names()) : t('phAway')(names());
      b.dataset.tip = tip;
      b.setAttribute('aria-label', tip);
    }
    if (shown()) draw();
  }

  // ---------- values changed on both sides while the phone was away ----------
  let clash = null; // { id, list }
  function collisions(id, state, list) {
    const next = { id, list: list.map((c) => ({ path: c.path, name: ed.pathName(c.path, state), kept: c.kept === 'mine' ? c.mine : c.theirs, other: c.kept === 'mine' ? c.theirs : c.mine, used: false })) };
    const d = dlg();
    const show = () => {
      clash = next;
      drawClash();
      delete d.dataset.phone;
      d.classList.remove('dlg-phone');
      if (!d.open) d.showModal();
    };
    // Another window or another valuation in use is not interrupted.
    if (isOpen(id) && (!d.open || shown())) show(); else ed.toast(t('cfT')(list.length), [[t('cfSee'), show]], 20000);
  }
  // The other value in the place of the one that stayed, or back.
  async function put(id, path, value) {
    const op = value === undefined ? [path] : [path, Sync.copy(value)];
    if (isOpen(id)) { ed.put(op); return true; }
    const rec = await ed.archive.get(id);
    if (!rec) return false;
    await ed.archive.put(Sync.patch(rec.state, [op]));
    if (host) host.link.changed(id);
    return true;
  }
  function drawClash() {
    const rows = clash.list.map((c, i) => `<li><b>${esc(c.name)}</b><span class="cf-v"><span class="${c.used ? 'cf-out' : 'cf-in'}">${esc(ed.valueText(c.kept))}</span><span class="${c.used ? 'cf-in' : 'cf-out'}">${esc(ed.valueText(c.other))}</span></span>
      <button type="button" class="btn btn-sm" data-action="ph-use" data-i="${i}">${esc(c.used ? t('cfBack') : t('cfUse'))}</button></li>`).join('');
    dlg().setAttribute('aria-labelledby', 'dlg-title');
    dlg().innerHTML = `<div class="dlg-head"><h2 id="dlg-title">${esc(t('cfT')(clash.list.length))}</h2><button type="button" class="btn btn-icon" data-action="dlg-close" aria-label="${esc(t('bClose'))}">✕</button></div>
      <div class="dlg-body"><p class="hint">${esc(t('cfLead'))}</p><ul class="cf">${rows}</ul></div><div class="dlg-foot"><span class="grow"></span>${btn('dlg-close', t('phDone'), 'btn-primary')}</div>`;
  }

  // ---------- the phone: what has not reached the computer yet ----------
  // The page of the computer has an archive of its own on the phone (another address, another store): only the valuation in work,
  // and only until the computer has everything.
  let opened = null;
  function db() {
    opened = opened || new Promise((resolve, reject) => {
      const r = indexedDB.open('valesta-link', 1);
      r.onupgradeneeded = () => { ['pending', 'links'].forEach((s) => r.result.createObjectStore(s, { keyPath: 'id' })); };
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    return opened;
  }
  const tx = (name, mode, fn) => db().then((d) => new Promise((resolve, reject) => {
    const x = d.transaction(name, mode);
    const r = fn(x.objectStore(name));
    x.oncomplete = () => resolve(r.result);
    x.onabort = () => reject(x.error);
    x.onerror = () => reject(x.error);
  }));
  const pending = {
    load: (id) => tx('pending', 'readonly', (s) => s.get(id)).then((r) => r || null, () => null),
    save: (id, rec) => tx('pending', 'readwrite', (s) => s.put(Object.assign({ id }, rec))),
    done: (id) => tx('pending', 'readwrite', (s) => s.delete(id)),
    all: () => tx('pending', 'readonly', (s) => s.getAll()).catch(() => []),
  };

  // ---------- the phone: the link ----------
  let guest = null;
  let status = null;
  let started = false; // the valuation is on the screen
  const TAB = Math.random().toString(36).slice(2);
  function deviceId() {
    let id = stored(DEVICE_KEY);
    if (!id) { id = Sealed.toText(Sealed.newKey()).slice(0, 16); store(DEVICE_KEY, id); }
    return id;
  }
  function deviceName() {
    const ua = navigator.userAgent;
    if (/iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'iPad';
    if (/iPhone/.test(ua)) return 'iPhone';
    const m = /Android [\d.]+; ([^;)]+?)(?: Build\/[^;)]*)?[;)]/.exec(ua);
    return m && m[1] !== 'K' ? m[1] : /Android/.test(ua) ? 'Android' : t('phThis');
  }
  async function post(bytes, o) {
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), o.long ? 30000 : 60000);
    try {
      const r = await fetch('/link', { method: 'POST', body: bytes, signal: stop.signal, cache: 'no-store' });
      if (r.status === 403) return null;
      if (!r.ok) throw new Error(String(r.status));
      return new Uint8Array(await r.arrayBuffer());
    } finally { clearTimeout(timer); }
  }
  const session = (v) => { try { if (v === undefined) return sessionStorage.getItem('valesta-link-id'); sessionStorage.setItem('valesta-link-id', v); } catch (e) { /* this page only */ } return null; };
  function connect() {
    status = { phase: 'connecting' };
    const me = { id: deviceId(), name: deviceName() };
    guest = Link.guest({
      key: page.key, app: ed.version, me, send: post, store: pending, want: session() || undefined, ready: ed.quiet, read: () => ed.state(),
      write: (state, info) => {
        if (started) ed.apply(state); else { started = true; session(state.meta.id); ed.open(state); others(state.meta.id, me); }
        if (info.conflicts.length) ed.toast(t('cfPhone')(info.conflicts.length));
      },
      onStatus: (s) => { status = s; bar(); },
    });
    guest.start();
    // Back from the camera or from another app, network gone or back: a new start tells at once how things are.
    const look = () => { if (!document.hidden && guest && ['on', 'lost'].includes(status.phase)) guest.start(); };
    document.addEventListener('visibilitychange', look);
    window.addEventListener('offline', look);
    window.addEventListener('online', look);
    window.addEventListener('hashchange', () => location.reload()); // a new code in the same tab
    // The same phone in two tabs: the last one opened goes on.
    if (typeof BroadcastChannel === 'function') {
      const all = new BroadcastChannel('valesta-link');
      all.onmessage = (e) => { if (e.data !== TAB && guest) { guest.stop(); guest = null; status = Object.assign({}, status, { phase: 'refused', why: 'tab' }); bar(); } };
      all.postMessage(TAB);
    }
  }
  // Work on other valuations that did not reach the computer the last time: it goes now, out of sight.
  async function others(current, me) {
    const left = (await pending.all()).filter((r) => r.id !== current);
    for (const [i, r] of left.entries()) {
      let state = null;
      await new Promise((resolve) => {
        const g = Link.guest({ key: page.key, app: ed.version, me: { id: `${me.id}-${i}`, name: me.name }, send: post, store: pending, want: r.id, read: () => state, write: (s) => { state = s; },
          onStatus: (s) => { if ((s.phase === 'on' && !s.changes && !s.sending) || ['lost', 'refused', 'ended'].includes(s.phase)) setTimeout(() => { g.stop(); resolve(); }, 0); } });
        g.start();
      });
    }
  }
  const WHY = { key: 'lkKey', version: 'lkVersion', none: 'lkNone', busy: 'lkBusy', tab: 'lkTab', bare: 'lkBare' };
  function words(s) {
    if (s.phase === 'connecting') return [t('lkConnecting'), ''];
    if (s.phase === 'loading') return [s.total ? t('lkLoading')(s.done, s.total) : t('lkConnecting'), ''];
    if (s.phase === 'on') return [s.sending ? t('lkSending')(s.sending) : t('lkOn')(s.computer), ''];
    if (s.phase === 'lost') return [t('lkLost'), s.sending ? t('lkStay')(s.sending) : s.changes ? t('lkStay')(0) : ''];
    if (s.phase === 'ended') return [t('lkEnded'), t('lkAgain')];
    return [t(WHY[s.why] || 'lkKey'), ['key', 'bare', 'none'].includes(s.why) ? t('lkAgain') : ''];
  }
  const action = (s) => (s.phase === 'lost' ? ['lk-retry', t('lkRetry')] : s.phase === 'refused' && s.why === 'tab' ? ['lk-here', t('lkHere')] : s.phase === 'refused' && s.why === 'version' ? ['lk-here', t('lkReload')] : null);
  function bar() {
    const el = $('#link-bar');
    if (!el || !status) return;
    const [text, hint] = words(status);
    const a = action(status);
    el.dataset.phase = status.phase;
    el.hidden = !started;
    el.innerHTML = `<i class="lk-dot${status.phase === 'on' ? '' : ' wait'}${status.changes || status.sending ? ' busy' : ''}"></i><span class="lk-t"><b>${esc(text)}</b>${hint ? ` <small>${esc(hint)}</small>` : ''}</span>${a ? btn(a[0], a[1], 'btn-sm') : ''}`;
    const v = $('#link-view');
    if (v) v.outerHTML = view();
  }
  // The whole screen of the phone, until the valuation is there.
  function view() {
    const s = status || { phase: 'refused', why: 'bare' };
    const [text, hint] = words(s);
    const a = action(s);
    const work = ['connecting', 'loading'].includes(s.phase);
    return `<div class="lk-view" id="link-view" role="status"><span class="lk-ic${work ? ' work' : ''}">${ed.ic(work || s.phase === 'lost' ? 'phone' : 'qr')}</span><h1>${esc(text)}</h1>${hint ? `<p>${esc(hint)}</p>` : ''}
      ${s.total ? `<div class="prog-bar"><i style="width:${Math.round((s.done / s.total) * 100)}%"></i></div>` : ''}${a ? btn(a[0], a[1], 'btn-primary') : ''}</div>`;
  }

  // ---------- for the editor ----------
  const actions = {
    'ph-stop': () => { ed.closeDialog(); finish(); ed.toast(t('phStopped')); },
    'ph-again': () => { again = true; draw(); },
    'ph-retry': () => { failed = false; draw(); begin(); },
    'ph-firewall': async () => { fire = '…'; draw(); fire = (await bridge.firewall().catch(() => false)) ? t('phFwOk') : t('phFwNo'); if (shown()) draw(); },
    'ph-use': async (b) => {
      const c = clash.list[+b.dataset.i];
      if (!await put(clash.id, c.path, c.used ? c.kept : c.other)) return;
      c.used = !c.used;
      drawClash();
    },
    'lk-retry': () => guest && guest.retry(),
    'lk-here': () => location.reload(),
  };
  let soon = null;
  window.ValestaPhone = {
    guest: () => !!page || bare,
    mount(functions) {
      ed = functions;
      t = ed.t;
      dlg().addEventListener('close', closed);
      paint();
      if (page) connect();
    },
    relabel() { if (ed) { paint(); bar(); } },
    open,
    view,
    act(name, b) { if (!actions[name]) return false; actions[name](b); return true; },
    // The open valuation changed on this device.
    changed() {
      if (guest) guest.changed();
      if (!host || soon) return;
      soon = setTimeout(() => { soon = null; if (host) host.link.changed(ed.state().meta.id); }, 250);
    },
    get url() { return url(); },
    get status() { return status; },
  };
})();
