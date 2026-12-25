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
/* ValestaMobile — the phone's side of the link with the computer, in the page (docs/architecture.md, "Phone and computer").
 * - The page that the computer shows in the browser of a phone: one valuation, the one open on the computer. Nothing stays on
 *   the phone but what has not reached the computer yet.
 * - The app for Android, iPhone and iPad: it has an archive of its own. With the code of the computer the valuations of the two are joined; then each
 *   device goes on alone, also without a network, until they meet again.
 * The messages and the union of the changes are in link.js, the computer's side is phone.js, the valuation belongs to editor.js. */
(function () {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s === null || s === undefined ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const cap = window.Capacitor;
  const app = !!cap && typeof cap.isNativePlatform === 'function' && cap.isNativePlatform();
  const near = location.protocol === 'http:' && Link.isLocal(location.host);
  const page = near ? Link.parse(location.href) : null; // this page comes from the computer, with the key of the code
  const bare = near && !page && +location.port >= Link.PORT && +location.port < Link.PORT + 10; // the same page without the code
  const DEVICE_KEY = 'valesta-guest'; // the name of this phone for the computer: a random text
  const LAST_KEY = 'valesta-link-last'; // the last computer of the app: while its link is open the app finds it by itself
  const LAST_DAYS = 30;
  const INSTALL = 'https://domestone-ai.github.io/Valesta/install/'; // where the button of the app goes on a phone that does not have it
  const android = () => /Android/.test(navigator.userAgent);
  let ed = null; // the functions of the editor (mount)
  let t = (k) => k;
  const stored = (key) => { try { return localStorage.getItem(key); } catch (e) { return null; } };
  const store = (key, v) => { try { if (v === null) localStorage.removeItem(key); else localStorage.setItem(key, v); } catch (e) { /* this visit only */ } };
  const btn = (action, label, cls, id) => `<button type="button" class="btn${cls ? ` ${cls}` : ''}" data-action="${action}"${id ? ` data-id="${esc(id)}"` : ''}>${esc(label)}</button>`;
  function deviceId() {
    let id = stored(DEVICE_KEY);
    if (!id) { id = Sealed.toText(Sealed.newKey()).slice(0, 16); store(DEVICE_KEY, id); }
    return id;
  }

  // ---------- the page of the computer ----------
  // What has not reached the computer yet. This page has a store of its own on the phone (another address, another store).
  let opened = null;
  function db() {
    opened = opened || new Promise((resolve, reject) => {
      const r = indexedDB.open('valesta-link', 1);
      r.onupgradeneeded = () => { r.result.createObjectStore('pending', { keyPath: 'id' }); };
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    return opened;
  }
  const tx = (mode, fn) => db().then((d) => new Promise((resolve, reject) => {
    const x = d.transaction('pending', mode);
    const r = fn(x.objectStore('pending'));
    x.oncomplete = () => resolve(r.result);
    x.onabort = () => reject(x.error);
    x.onerror = () => reject(x.error);
  }));
  const pending = {
    load: (id) => tx('readonly', (s) => s.get(id)).then((r) => r || null, () => null),
    save: (id, rec) => tx('readwrite', (s) => s.put(Object.assign({ id }, rec))),
    done: (id) => tx('readwrite', (s) => s.delete(id)),
    all: () => tx('readonly', (s) => s.getAll()).catch(() => []),
  };
  let guest = null;
  let status = null;
  let started = false; // the valuation is on the screen
  const TAB = Math.random().toString(36).slice(2);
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
      onStatus: (s) => { status = s; heard(); },
    });
    guest.start();
    window.addEventListener('hashchange', () => location.reload()); // a new code in the same tab
    // The same phone in two tabs: the last one opened goes on.
    if (typeof BroadcastChannel === 'function') {
      const all = new BroadcastChannel('valesta-link');
      all.onmessage = (e) => { if (e.data !== TAB && guest) { guest.stop(); guest = null; status = Object.assign({}, status, { phase: 'refused', why: 'tab' }); heard(); } };
      all.postMessage(TAB);
    }
  }
  // Work on other valuations that did not reach the computer the last time: it goes now, out of sight.
  async function others(current, me) {
    for (const r of (await pending.all()).filter((x) => x.id !== current)) {
      let state = null;
      await new Promise((resolve) => {
        const g = Link.guest({ key: page.key, app: ed.version, me, send: post, store: pending, want: r.id, read: () => state, write: (s) => { state = s; },
          onStatus: (s) => { if (still(s) || over(s)) setTimeout(() => { g.stop(); resolve(); }, 0); } });
        g.start();
      });
    }
  }
  const still = (s) => s.phase === 'on' && !s.changes && !s.sending; // both sides have the same
  const over = (s) => ['lost', 'refused', 'ended'].includes(s.phase);

  // ---------- the app: the computer of the code ----------
  let mate = null; // { address, key, name, device, current, items, phase (connecting, on, lost, refused), why, caller, send, me }
  let here = []; // the valuations of this phone, for the list
  let live = null; // the open valuation while it is on the link: { id, status, lost, touched, guest, read, end() }
  let job = null; // one that is not on the screen, while it is joined: { id, end() }
  let line = Promise.resolve(); // these go one after the other
  let turns = 0;
  const work = new Map(); // id → 'work', 'done' or 'lost', for the list
  const isOpen = (id) => ed.state().meta.id === id;
  const known = (id) => !!mate && mate.items.some((x) => x.id === id);
  const toText = (b) => { let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode.apply(null, b.subarray(i, i + 8192)); return btoa(s); };
  const toBytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const carrier = (address) => async (bytes, o) => {
    const r = await ed.plugin('ValestaLink').post({ address, body: toText(bytes), timeout: o.long ? 30000 : 60000 }).catch((e) => { throw e.code === 'noPermission' ? Wire.error(e.code) : e; });
    if (r.status === 403) return null;
    if (r.status !== 200) throw new Error(String(r.status));
    return toBytes(r.body);
  };

  // One valuation of this phone for Link.guest: in the editor when it is open, else in its record of the archive. What was agreed
  // with the computer is written together with the valuation: a phone that stops never has one without the other.
  function place(m, id) {
    let state = null; // the valuation as this phone has it
    let link = null; // what was agreed, for its record
    let at = 0; // when both sides had the same
    let waiting = 0; // versions on their way to the archive
    let writes = Promise.resolve();
    const read = () => { if (!waiting && isOpen(id)) state = ed.state(); return state; };
    const agree = (l, equal) => { if (equal) at = Date.now(); link = { [m.device]: { base: l.base, sent: l.sent, note: l.note, theirs: l.theirs, name: m.name, at } }; };
    // In the editor at once. In the archive after an opening that is going on: it could have read the record before this change.
    function file(whole) {
      const now = () => (isOpen(id) ? (whole ? ed.apply(state, link) : ed.keep(link)) : (whole ? ed.archive.put(state, link) : ed.archive.mark(id, link)));
      if (!waiting && isOpen(id)) { writes = now(); return writes; }
      waiting += 1;
      writes = writes.catch(() => {}).then(() => ed.settled()).then(() => { waiting -= 1; return now(); });
      return writes;
    }
    return {
      read,
      written: () => writes.catch(() => {}),
      options: {
        key: m.key, app: ed.version, me: m.me, send: m.send, want: id, read, ready: () => (isOpen(id) ? ed.quiet() : null), pace: { retry: [1000, 2000, 4000, 8000, 15000, 30000, 60000] },
        write: (st, info) => {
          state = st;
          agree(info.link, false);
          file(true);
          if (info.conflicts.length) ed.toast(t('cfPhone')(info.conflicts.length));
        },
        store: {
          load: async () => {
            await ed.settled();
            const rec = isOpen(id) ? { state: ed.state(), updated: ed.edited(), link: ed.links() } : await ed.archive.get(id);
            if (!rec) return null;
            state = rec.state;
            const l = (rec.link || {})[m.device] || {};
            at = l.at || 0;
            return { base: l.base || null, sent: l.sent, note: l.note, updated: rec.updated, device: m.device };
          },
          save: (x, l) => { agree(l, false); return file(false); },
          done: (x, l) => { agree(l, true); return file(false); },
        },
      },
    };
  }

  // A code read by the camera of the app, or opened with the app from outside.
  async function join(code) {
    const c = Link.parse(code);
    if (!c) { ed.toast(t('mtNotOurs')); return; }
    await leave(false);
    pair({ address: c.host, key: c.key });
    show();
    await meet(mate);
  }
  function pair(o) {
    mate = Object.assign({ name: '', device: '', current: null, items: [], phase: 'connecting', why: '', caller: null, send: carrier(o.address), me: { id: deviceId(), name: deviceName() } }, o);
    work.clear();
  }
  // Who the computer is, and what it has now: true when it answers.
  async function ask(m) {
    try {
      if (!m.caller) {
        const own = await ed.plugin('ValestaLink').device().catch(() => null);
        if (own && own.name) m.me.name = own.name;
        m.caller = Link.caller({ key: m.key, app: ed.version, me: m.me, send: m.send });
      }
      const h = await m.caller.hello();
      const items = await m.caller.list();
      if (m !== mate) return false;
      Object.assign(m, { name: h.computer, device: h.device, current: h.current, items, phase: 'on' });
      return true;
    } catch (e) {
      if (m === mate) lost(e.code);
      return false;
    }
  }
  function lost(why) {
    mate.why = why || 'net';
    mate.phase = ['key', 'ended', 'version', 'busy'].includes(why) ? 'refused' : 'lost';
    if (['key', 'ended'].includes(why)) store(LAST_KEY, null); // only a new code opens it again
  }
  const shut = (m) => m.phase === 'lost' && m.why === 'noPermission'; // the system keeps the local network closed for Valesta
  // The computer and the phone meet: the valuations that they have already joined are joined again. quiet: nobody asked for it.
  function meet(m, quiet) {
    m.meeting = m.meeting || meetNow(m, quiet).finally(() => { m.meeting = null; });
    return m.meeting;
  }
  async function meetNow(m, quiet) {
    const before = m.phase !== 'on';
    if (before) m.phase = 'connecting';
    paint();
    const there = await ask(m);
    if (m !== mate) return;
    if (there) {
      store(LAST_KEY, JSON.stringify({ address: m.address, key: Sealed.toText(m.key), name: m.name, device: m.device, at: Date.now() }));
      if (quiet && before && !live) ed.toast(t('lkOn')(m.name));
      await reload();
    }
    paint();
    if (!there) return;
    await follow();
    for (const r of here) {
      const l = r.link && r.link[m.device];
      const item = m.items.find((x) => x.id === r.id);
      if (!l || !item || isOpen(r.id)) continue;
      if (!l.open && l.at >= Date.parse(r.updated) && l.theirs === item.updated) work.set(r.id, 'done'); else await align(r.id);
    }
    paint();
  }
  const reload = async () => { here = await ed.archive.list(); };
  // Joins a valuation that is not on the screen: what changed here goes to the computer, what changed there comes here. give: the
  // computer can have none, and gets it.
  function align(id, give) {
    work.set(id, 'work');
    paint();
    const p = line.then(() => alignNow(mate, id, give)).catch(() => false);
    line = p;
    return p.then(async (ok) => {
      work.set(id, ok ? 'done' : 'lost');
      await reload();
      paint();
      return ok;
    });
  }
  async function alignNow(m, id, give) {
    if (live && live.id === id) return true;
    if (!m || m.phase !== 'on') return false;
    const x = place(m, id);
    let ended = null;
    const ok = await new Promise((resolve) => {
      const g = Link.guest(Object.assign(x.options, { give: !!give, onStatus: (s) => { if (still(s) || over(s)) setTimeout(resolve, 0, still(s)); if (over(s) && s.phase !== 'lost' && s.why !== 'none' && m === mate) lost(s.phase === 'ended' ? 'ended' : s.why); } }));
      job = { id, end: () => { resolve(false); ended = ended || Promise.resolve(g.stop()).then(x.written); return ended; } };
      g.start();
    });
    const mine = job;
    await mine.end();
    if (job === mine) job = null;
    return ok;
  }
  // The open valuation goes on the link when the two have joined it already. want: the person asks for it now.
  async function follow(want) {
    const turn = ++turns;
    const id = ed.state().meta.id;
    const old = live;
    if (old && old.id !== id) {
      live = null;
      await old.end();
      if (old.touched) align(old.id); // its last change did not leave yet
    }
    if (job && job.id === id) await job.end();
    if (turn !== turns || live) return;
    if (!mate || mate.phase !== 'on' || !(want || (known(id) && ed.links()[mate.device]))) { paint(); return; }
    const x = place(mate, id);
    const l = live = { id, status: { phase: 'connecting' }, lost: 0, touched: false, guest: null, read: x.read, end: () => Promise.resolve(l.guest.stop()).then(x.written) };
    l.guest = Link.guest(Object.assign(x.options, { give: !!want, onStatus: (s) => { if (live === l) moved(l, s); } }));
    l.guest.start();
  }
  const HIDE = 20000; // without the computer the bar goes after a while: the visit goes on alone
  function moved(l, s) {
    l.status = s;
    if (s.phase === 'on') {
      l.lost = 0;
      if (still(s)) l.touched = false;
      if (!known(l.id)) mate.items.push({ id: l.id, title: s.title, updated: 0 });
      if (mate.phase === 'lost') meet(mate); // and the other valuations
    }
    if (s.phase === 'lost') { mate.phase = 'lost'; mate.why = s.why; if (!l.lost) { l.lost = Date.now(); setTimeout(paint, HIDE + 100); } }
    if (s.phase === 'refused' || s.phase === 'ended') {
      live = null;
      l.end();
      if (s.why === 'none' && s.phase === 'refused') mate.items = mate.items.filter((x) => x.id !== l.id);
      else { lost(s.phase === 'ended' ? 'ended' : s.why); ed.toast(t(WHY[mate.why] || 'lkEnded')); }
    }
    paint();
  }
  async function leave(forget) {
    const m = mate;
    const old = live;
    mate = null;
    live = null;
    turns += 1;
    if (forget) store(LAST_KEY, null);
    if (old) await old.end();
    if (job) await job.end();
    if (m && m.caller && m.phase === 'on') m.caller.bye().catch(() => {});
    paint();
  }
  // The person asks: the valuation is on both sides, equal. In the editor it stays on the link.
  const bring = (id) => (isOpen(id) ? follow(true) : align(id, true));
  // It opens on the site visit, what this device is linked for; who is already working on it stays there.
  async function take(id) {
    const ok = await bring(id);
    if (!isOpen(id) && !ok && !here.some((r) => r.id === id)) return;
    if ((!isOpen(id) || !ed.inStep()) && !await ed.openArchived(id, { screen: 'visit' })) return;
    ed.closeDialog();
  }

  // ---------- the app: the code with the camera ----------
  let camera = null;
  let noCamera = false;
  const NOTHING = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'; // without it Android draws a large play button
  const SEEN = 0.86; // how much of the square on the screen is read: the frame and a little around it
  function stopCamera() {
    if (!camera) return;
    camera.over = true;
    if (camera.stream) camera.stream.getTracks().forEach((x) => x.stop());
    camera = null;
  }
  async function scan() {
    stopCamera();
    const c = camera = { over: false, stream: null };
    draw();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
      if (c.over) { stream.getTracks().forEach((x) => x.stop()); return; }
      c.stream = stream;
      const video = $('#mt-video');
      video.srcObject = stream;
      await video.play();
      const picture = document.createElement('canvas');
      const paper = picture.getContext('2d', { willReadFrequently: true });
      // Android has a reader too, a part of Google Play Services. Where it is absent it finds nothing and does not say it.
      const other = typeof BarcodeDetector === 'function' ? new BarcodeDetector({ formats: ['qr_code'] }) : null;
      while (!c.over) {
        const [w, h] = [video.videoWidth, video.videoHeight];
        const side = Math.round(Math.min(w, h) * SEEN);
        const size = Math.min(900, side);
        if (picture.width !== size) picture.width = picture.height = size;
        paper.drawImage(video, (w - side) / 2, (h - side) / 2, side, side, 0, 0, size, size);
        let code = QRRead.read(paper.getImageData(0, 0, size, size).data, size, size);
        if (!code && other) code = ((await other.detect(picture).catch(() => []))[0] || {}).rawValue;
        if (c.over) return;
        if (code && Link.parse(code)) { stopCamera(); await join(code); return; }
        if (code) $('#mt-hint').textContent = t('mtNotOurs');
        await new Promise((r) => setTimeout(r, 90));
      }
    } catch (e) {
      if (c.over) return;
      stopCamera();
      noCamera = true;
      draw();
    }
  }

  // ---------- the app: the window ----------
  let poll = null;
  let asking = false;
  const dlg = () => $('#dlg');
  const shown = () => dlg().dataset.phone === '1';
  let drawn = ''; // what the window says: the same words are not written again, so a button stays under its finger and a screen reader in its place
  function show() {
    const d = dlg();
    if (d.open && !shown()) { d.addEventListener('close', show, { once: true }); return; } // after the window that is there now
    d.dataset.phone = '1';
    drawn = '';
    d.classList.add('dlg-phone');
    d.setAttribute('aria-labelledby', 'dlg-title');
    draw();
    if (!d.open) d.showModal();
    clearInterval(poll);
    // What is open on the computer can change while the list is on the screen.
    poll = setInterval(async () => {
      if (!mate || !['on', 'lost'].includes(mate.phase) || shut(mate) || asking || camera || document.hidden) return;
      asking = true;
      if (mate.phase === 'lost') await meet(mate); else { await ask(mate); paint(); }
      asking = false;
    }, 4000);
  }
  function open() {
    noCamera = false;
    show();
    if (mate && ['on', 'lost'].includes(mate.phase)) meet(mate);
  }
  function closed() {
    const d = dlg();
    if (!shown() || d.open) return;
    delete d.dataset.phone;
    d.classList.remove('dlg-phone');
    clearInterval(poll);
    stopCamera();
  }
  function draw() {
    if (!shown() || (camera && $('#mt-video'))) return;
    const m = mate;
    const on = !camera && m && m.phase === 'on';
    const body = camera ? scanning() : on ? list(m) : m && m.phase === 'connecting' ? looking(m) : start(m);
    const at = document.activeElement && dlg().contains(document.activeElement) ? document.activeElement.dataset : {};
    const top = on && $('#mt-list') ? $('#mt-list').scrollTop : 0;
    const now = `<div class="dlg-head"><h2 id="dlg-title">${on ? `<i class="lk-dot"></i>${esc(m.name)}` : esc(t('mtLink'))}</h2><button type="button" class="btn btn-icon" data-action="dlg-close" aria-label="${esc(t('bClose'))}">✕</button></div>${body}`;
    if (now === drawn) return;
    dlg().innerHTML = drawn = now;
    if (top) $('#mt-list').scrollTop = top;
    const again = at.action && [...dlg().querySelectorAll(`[data-action="${at.action}"]`)].find((b) => b.dataset.id === at.id);
    if (again) again.focus();
  }
  // Not connected: what to do, and why the last time did not work.
  function start(m) {
    if (m && shut(m)) {
      return `<div class="dlg-body ph"><div class="note-warn mt-why" role="status"><b>${esc(t('mtNoNet'))}</b></div><ol class="ph-steps">${ed.lines(t('mtNoNetHow'))}</ol></div>
      <div class="dlg-foot mt-foot">${btn('mt-retry', t('lkRetry'))}<span class="grow"></span>${btn('mt-settings', t('mtSettings'), 'btn-primary btn-lg')}</div>`;
    }
    const why = m ? (m.phase === 'lost' ? t('mtLost')(m.name) : t(m.why === 'version' ? 'mtVersion' : WHY[m.why] || 'lkEnded')) : '';
    return `<div class="dlg-body ph">${why ? `<div class="note-warn mt-why" role="status"><b>${esc(why)}</b>${m.phase === 'lost' ? `<ul>${ed.lines(t('mtHelp'))}</ul>` : ''}</div>` : `<p class="ph-lead">${esc(t('mtLead'))}</p>`}
      ${noCamera ? `<p class="note-warn mt-why" role="status">${esc(t('mtNoCam'))}</p>` : ''}
      <ol class="ph-steps">${ed.lines(t('mtSteps'))}</ol></div>
      <div class="dlg-foot mt-foot">${m && m.phase === 'lost' ? btn('mt-retry', t('lkRetry')) : ''}${noCamera ? btn('mt-settings', t('mtSettings')) : ''}<span class="grow"></span><button type="button" class="btn btn-primary btn-lg" data-action="mt-scan">${ed.ic('qr')}${esc(t('mtScan'))}</button></div>`;
  }
  const looking = (m) => `<div class="dlg-body ph mt-look"><span class="lk-ic work">${ed.ic('phone')}</span><p class="ph-lead" role="status">${esc(m.name ? t('mtTry')(m.name) : t('lkConnecting'))}</p></div>`;
  const scanning = () => `<div class="dlg-body ph"><div class="mt-scan"><video id="mt-video" playsinline muted poster="${NOTHING}"></video><i></i></div><p class="ph-lead" id="mt-hint" role="status">${esc(t('mtScanHint'))}</p></div>
      <div class="dlg-foot"><span class="grow"></span>${btn('mt-noscan', t('cancel'))}</div>`;
  // The valuation open on the computer, those of this phone, the others of the computer.
  function list(m) {
    const mine = new Map(here.filter((r) => !AppCore.isExampleId(r.id) || known(r.id)).map((r) => [r.id, r]));
    const kind = (id) => (!mine.has(id) ? 'there' : !known(id) ? 'here' : (mine.get(id).link || {})[m.device] || (live && live.id === id) ? 'joined' : 'both');
    const doing = (id) => (live && live.id === id && !over(live.status) ? (still(live.status) ? 'done' : 'work') : work.get(id));
    const text = (id) => ({ work: t('mtWork'), lost: t('mtFail') }[doing(id)] || { here: t('mtOnlyHere'), both: t('mtBoth'), there: t('mtOnlyThere'), joined: t(doing(id) === 'done' ? 'mtDone' : 'mtTodo') }[kind(id)]);
    const button = (id) => {
      const k = kind(id);
      if (doing(id) === 'work') return '<i class="lk-dot busy"></i>';
      return k === 'joined' && doing(id) === 'done' ? btn('mt-take', t(isOpen(id) ? 'mtGoOn' : 'mtOpen'), 'btn-sm', id) : btn('mt-join', t({ here: 'mtSend', there: 'mtCopy' }[k] || 'mtJoin'), 'btn-sm', id);
    };
    const row = (id, title) => `<li data-row="${esc(id)}"><div><b>${esc(title)}</b><small class="${doing(id) || kind(id)}">${esc(text(id))}</small></div>${button(id)}</li>`;
    const c = m.current;
    const rows = [...mine.values()].filter((r) => !c || r.id !== c.id);
    const rest = m.items.filter((x) => !mine.has(x.id) && (!c || x.id !== c.id));
    return `<div class="dlg-body ph" id="mt-list">${c ? `<section class="mt-now"><small>${esc(t('mtNow'))}</small><b>${esc(c.title)}</b><p>${esc(text(c.id))}</p>
      ${doing(c.id) === 'work' ? '<i class="lk-dot busy"></i>' : btn('mt-take', t(isOpen(c.id) ? 'mtGoOn' : 'mtTake'), 'btn-primary btn-lg', c.id)}</section>` : ''}
      ${rows.length ? `<h3 class="mt-h">${esc(t('mtMine'))}</h3><ul class="mt-rows">${rows.map((r) => row(r.id, r.title)).join('')}</ul>` : ''}
      ${rest.length ? `<h3 class="mt-h">${esc(t('mtTheirs'))}</h3><ul class="mt-rows">${rest.map((x) => row(x.id, x.title)).join('')}</ul>` : ''}</div>
      <div class="dlg-foot">${btn('mt-leave', t('phStop'), 'btn-danger')}<span class="grow"></span>${btn('dlg-close', t('phDone'))}</div>`;
  }

  // ---------- the state on the page ----------
  const WHY = { key: 'lkKey', version: 'lkVersion', none: 'lkNone', busy: 'lkBusy', tab: 'lkTab', bare: 'lkBare', ended: 'lkEnded' };
  function words(s) {
    if (s.phase === 'connecting') return [t('lkConnecting'), ''];
    if (s.phase === 'loading') return [s.total ? t('lkLoading')(s.done, s.total) : t('lkConnecting'), ''];
    if (s.phase === 'on') return [s.sending ? t('lkSending')(s.sending) : t('lkOn')(s.computer), ''];
    if (s.phase === 'lost') return [t('lkLost'), s.sending ? t('lkStay')(s.sending) : s.changes ? t('lkStay')(0) : ''];
    if (s.phase === 'ended') return [t('lkEnded'), t('lkAgain')];
    return [t(WHY[s.why] || 'lkKey'), ['key', 'bare', 'none'].includes(s.why) ? t('lkAgain') : ''];
  }
  const action = (s) => (s.phase === 'lost' ? ['lk-retry', t('lkRetry')] : s.phase === 'refused' && s.why === 'tab' ? ['lk-here', t('lkHere')] : s.phase === 'refused' && s.why === 'version' ? ['lk-here', t('lkReload')] : null);
  // What the bar says, or null: { phase, text: [text, more], busy, button: [action, label, id] }.
  function news() {
    if (!app) return started ? { phase: status.phase, text: words(status), busy: status.changes || status.sending, button: action(status) } : null;
    if (live) return live.lost && Date.now() - live.lost >= HIDE ? null : { phase: live.status.phase, text: words(live.status), busy: live.status.changes || live.status.sending, button: action(live.status) };
    const id = ed.state().meta.id;
    if (!mate || mate.phase !== 'on' || !ed.inStep() || (AppCore.isExampleId(id) && !known(id))) return null;
    return { phase: 'on', text: [t(known(id) ? 'mtBarBoth' : 'mtBarHere'), ''], button: ['mt-join', t(known(id) ? 'mtJoin' : 'mtSend'), id] };
  }
  function bar() {
    const el = $('#link-bar');
    if (!el) return;
    const n = news();
    el.hidden = !n;
    el.dataset.phase = n ? n.phase : status ? status.phase : '';
    el.innerHTML = n ? `<i class="lk-dot${n.phase === 'on' ? '' : ' wait'}${n.busy ? ' busy' : ''}"></i><span class="lk-t"><b>${esc(n.text[0])}</b>${n.text[1] ? ` <small>${esc(n.text[1])}</small>` : ''}</span>${n.button ? btn(n.button[0], n.button[1], 'btn-sm', n.button[2]) : ''}` : '';
    const v = $('#link-view');
    if (v) v.outerHTML = view();
  }
  function heard() { if (!ed.pressing(heard)) bar(); }
  function paint() {
    if (ed.pressing(paint)) return;
    bar();
    const b = $('#tb-phone');
    const on = !!mate && mate.phase === 'on';
    const tip = on ? t('lkOn')(mate.name) : t('mtLink');
    b.classList.toggle('on', on);
    b.dataset.tip = tip;
    b.setAttribute('aria-label', tip);
    draw();
  }
  // The whole screen of the page of the computer, until the valuation is there.
  function view() {
    const s = status || { phase: 'refused', why: 'bare' };
    const [text, hint] = words(s);
    const a = action(s);
    const busy = ['connecting', 'loading'].includes(s.phase);
    return `<div class="lk-view" id="link-view" role="status"><span class="lk-ic${busy ? ' work' : ''}">${ed.ic(busy || s.phase === 'lost' ? 'phone' : 'qr')}</span><h1>${esc(text)}</h1>${hint ? `<p>${esc(hint)}</p>` : ''}
      ${s.total ? `<div class="prog-bar"><i style="width:${Math.round((s.done / s.total) * 100)}%"></i></div>` : ''}${a ? btn(a[0], a[1], 'btn-primary') : ''}</div>`;
  }

  // ---------- for the editor ----------
  const actions = {
    'lk-retry': () => { if (guest) guest.retry(); else if (live) live.guest.retry(); },
    'lk-here': () => location.reload(),
    'mt-scan': scan,
    'mt-noscan': () => { stopCamera(); draw(); },
    'mt-settings': () => { ed.plugin('ValestaSystem').settings(); },
    'mt-retry': () => meet(mate),
    'mt-leave': () => { ed.closeDialog(); leave(true); },
    'mt-take': (b) => take(b.dataset.id),
    'mt-join': (b) => bring(b.dataset.id),
  };
  // Out of sight, and back from the camera or from another app; the network gone or back.
  let away = false;
  function look() {
    const g = guest || (live && live.guest);
    away = document.hidden;
    if (away) { if (camera) { stopCamera(); draw(); } if (g) g.sleep(); return; }
    if (g) g.wake();
    if (mate && ['on', 'lost'].includes(mate.phase)) meet(mate, true);
  }
  // The keyboard takes its part of the screen, at once or little by little: the field where one writes stays in sight. On iOS the event of
  // the window comes before the page has its new shape: so it is the page that is watched.
  function shorter() {
    const el = document.activeElement;
    if (el && el.matches('input, textarea, [contenteditable]')) (el.closest('.q-finder') || el).scrollIntoView({ block: 'nearest' }); // the search of the type with what is found
  }
  let last = null; // the valuation that was open the last time
  window.ValestaMobile = {
    on: app || !!page || bare, // this page is on a phone that has a side in the link
    label: 'mtLink',
    how: 'mtLead',
    guest: () => !!page || bare,
    apple: () => !app && /^iP/.test(deviceName()), // Safari on an iPhone or iPad
    android: () => !app && android(), // a browser on an Android phone or tablet
    mount(functions) {
      ed = functions;
      t = ed.t;
      dlg().addEventListener('close', closed);
      document.addEventListener('visibilitychange', look);
      ['focus', 'pageshow', 'pointerdown'].forEach((name) => window.addEventListener(name, () => { if (away && !document.hidden) look(); }, true)); // a phone that does not say that the page is back
      window.addEventListener('offline', look);
      window.addEventListener('online', look);
      if (navigator.connection && navigator.connection.addEventListener) navigator.connection.addEventListener('change', look); // from the mobile network to the Wi-Fi
      if (page) connect();
      if (!app) return;
      new ResizeObserver(shorter).observe($('.app'));
      last = ed.state().meta.id;
      let was = null;
      try { was = JSON.parse(stored(LAST_KEY)); } catch (e) { /* none */ }
      const key = was && Sealed.fromText(String(was.key));
      if (key && Link.isLocal(String(was.address)) && Date.now() - was.at < LAST_DAYS * 86400000) { pair({ address: was.address, key, name: String(was.name), device: String(was.device) }); meet(mate, true); }
    },
    relabel() { if (!ed) return; if (app) paint(); else bar(); },
    screen() { if (ed && app) bar(); }, // another screen of the app
    // For the list of the home: does the last computer have all the work of this valuation?
    chip(r) {
      const l = app && Object.values(r.link || {}).sort((a, b) => b.at - a.at)[0];
      if (!l) return '';
      const done = !l.open && l.at >= Date.parse(r.updated);
      return `<span class="lk-chip${done ? '' : ' todo'}">${ed.ic(done ? 'check' : 'phone')}${esc(t(done ? 'mtChipDone' : 'mtChipTodo')(l.name))}</span>`;
    },
    // On the page of the computer, on an Android phone: the app with one touch, over the title of the visit, for who has it and scanned the
    // code with the camera. A phone without the app opens the page that installs it.
    way() { return page && android() ? `<a class="link" href="${esc(Link.intentUrl(page.host, page.key, INSTALL))}">${esc(t('mtAppOpen'))}</a>` : ''; },
    // The same at the end of the visit, with what the app is for: it works without a network too. On an iPhone only when the App Store has
    // it (build.py); Safari cannot tell whether the app is on the phone, so the way to get it is always in sight.
    card() {
      const apple = /^iP/.test(deviceName());
      if (!page || !(apple ? (window.VALESTA_BUILD || {}).store : android())) return '';
      const href = apple ? Link.appUrl(page.host, page.key) : Link.intentUrl(page.host, page.key, INSTALL);
      return `<section class="card vs-app">${ed.ic('phone')}<div><h3>${esc(t('mtAppT'))}</h3><p>${esc(t('mtAppLead'))}</p></div><a class="btn" href="${esc(href)}">${esc(t('mtAppOpen'))}</a>${apple ? `<a class="hint" href="${INSTALL}">${esc(t('mtAppGet'))}</a>` : ''}</section>`;
    },
    open,
    join,
    view,
    act(name, b) { if (!actions[name]) return false; actions[name](b); return true; },
    // The open valuation changed on this phone, or another one is open now.
    changed() {
      if (guest) guest.changed();
      if (!app) return;
      const id = ed.state().meta.id;
      if (live && live.id === id) { live.read(); live.touched = true; live.guest.changed(); } else if (id !== last) follow();
      last = id;
    },
    get url() { return ''; },
    get status() { return app ? (live ? live.status : mate && { phase: mate.phase, why: mate.why }) : status; },
  };
})();
