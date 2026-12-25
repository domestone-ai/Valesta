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
/* ValestaPhone — the computer's side of the link with the phone, in the page (docs/architecture.md, "Phone and computer"): the
 * window with the QR code, the mark in the header, the valuations given to the phones and the changes that come from them. The
 * messages and the union of the changes are in link.js, the server is desktop/hub.js, the phone's side is mobile.js, the
 * valuation belongs to editor.js. */
(function () {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s === null || s === undefined ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const bridge = (window.ValestaDesktop && window.ValestaDesktop.link) || null;
  const NET_KEY = 'valesta-link-net'; // the network chosen on this computer
  const DEVICE_KEY = 'valesta-link-device'; // this computer, for the phones that have the app: a random text
  const SEEN_KEY = 'valesta-link-seen'; // the last exchange with every phone (link.js), kept when the link closes
  const KEEP_KEY = 'valesta-link-keep'; // the key of the code, while the computer remembers its phones
  const HELP_AFTER = 25000;
  const LOOK = 3000;
  const FAREWELL = 900; // the phones read that the link is closed before the server goes
  const web = window.ValestaWebApp;
  const label = !bridge && web.phone ? 'mtLink' : 'phLink'; // the browser of a phone: the code is on the computer
  // What this device can do with the other one: only Valesta for Windows has the server, and on a Mac there is no app for it.
  const how = bridge ? 'phLead' : web.phone ? 'phHere' : web.windows ? 'phNone' : 'phFile';
  // On an iPhone and an iPad only the app of the App Store joins the valuations, when it is there (build.py): the web app does not.
  const inStore = () => !!(window.VALESTA_BUILD || {}).store;
  let ed = null; // the functions of the editor (mount)
  let t = (k) => k;
  const stored = (key) => { try { return localStorage.getItem(key); } catch (e) { return null; } };
  const store = (key, v) => { try { if (v === null) localStorage.removeItem(key); else localStorage.setItem(key, v); } catch (e) { /* this visit only */ } };

  // ---------- the server, the phones, the valuations ----------
  let host = null; // { link, key, port, addresses, firewall }
  let peers = [];
  let came = false; // a phone came since the server started
  let failed = false;
  let address = '';
  let met = ''; // the address while a phone was here the last time
  let turn = Promise.resolve();
  const inTurn = (job) => { const p = turn.then(job); turn = p.catch(() => {}); return p; };
  const isOpen = (id) => id === ed.state().meta.id;
  // The address of the code: on the network that the person chose, or else on the first one, which is the best (hub.js).
  const choose = (all) => (all.find((a) => a.name === stored(NET_KEY)) || all[0] || { address: '' }).address;
  const keptKey = () => Sealed.fromText(stored(KEEP_KEY) || '');
  function deviceId() {
    let id = stored(DEVICE_KEY);
    if (!id) { id = Sealed.toText(Sealed.newKey()).slice(0, 16); store(DEVICE_KEY, id); }
    return id;
  }
  const seen = {
    all: null,
    get(k) {
      if (!seen.all) { try { seen.all = new Map(JSON.parse(stored(SEEN_KEY)) || []); } catch (e) { seen.all = new Map(); } }
      return seen.all.get(k);
    },
    set(k, v) {
      seen.get(k);
      seen.all.delete(k);
      seen.all.set(k, v);
      if (seen.all.size > 300) seen.all.delete(seen.all.keys().next().value);
      store(SEEN_KEY, JSON.stringify([...seen.all]));
    },
  };

  async function read(id) {
    await ed.settled();
    return isOpen(id) ? { state: ed.state(), updated: ed.edited() } : ed.archive.get(id);
  }
  // The valuations of this computer, for the app of the phone. The example and the copies made before a union are not work.
  async function list() {
    await ed.settled();
    const now = { id: ed.state().meta.id, title: ed.title(ed.state()), updated: ed.edited() };
    const all = (await ed.archive.list()).filter((r) => r.id !== now.id && !AppCore.isExampleId(r.id) && !r.copy);
    return [now].concat(all.map((r) => ({ id: r.id, title: r.title, updated: Date.parse(r.updated) || 0 })));
  }
  async function write(id, state, info) {
    await ed.settled();
    // Nothing waits between this look and the write: the valuation can be opened or closed at any time.
    const open = isOpen(id);
    const old = new Set(open ? ed.state().photos.map((p) => p.id) : []);
    const added = state.photos.filter((p) => !old.has(p.id)).length;
    await (open ? ed.apply(state) : ed.archive.put(state));
    if (!open) passed(id, ed.title(state), info.made); else if (added) arrived(added);
    if (info.conflicts.length) collisions(id, state, info.conflicts);
  }
  // A valuation that is not on the screen: a message opens it, or the window with the code when it is there.
  let fresh = []; // { id, title, made }
  function passed(id, title, made) {
    const old = fresh.find((x) => x.id === id);
    const x = { id, title, made: made || (!!old && old.made) };
    fresh = [x].concat(fresh.filter((y) => y !== old)).slice(0, 4);
    if (shown()) paint(); else ed.toast(freshText(x), [[t('archOpen'), () => openFresh(id)]]);
  }
  const freshText = (x) => t(x.made ? 'phNew' : 'phWork')(x.title);
  function openFresh(id) { fresh = fresh.filter((x) => x.id !== id); ed.openArchived(id); }
  // Photos often come one after the other: one message for all of them.
  let count = 0;
  let countTimer = null;
  function arrived(n) {
    count += n;
    clearTimeout(countTimer);
    ed.toast(t('phPhotos')(count));
    countTimer = setTimeout(() => { count = 0; }, 6000);
  }
  function onPeers(now) {
    const had = peers.some((p) => p.on);
    if (now.some((p) => !peers.some((q) => q.id === p.id))) again = false;
    peers = now;
    if (now.length) came = true;
    if (now.some((p) => p.on)) met = address;
    if (!had && now.some((p) => p.on) && !shown()) ed.toast(t('phOn')(names()));
    paint();
  }
  const begin = () => inTurn(async () => {
    if (host) return;
    const key = keptKey() || Sealed.newKey();
    const o = { key, app: ed.version, name: '', device: deviceId(), current: () => ed.state().meta.id, title: ed.title, list, read, write, seen,
      keep: (id, state) => ed.archive.copy(state), onPeers, ready: (id) => (isOpen(id) ? ed.quiet() : null) };
    const link = Link.host(o);
    try {
      const r = await bridge.start((bytes) => link.answer(bytes));
      o.name = r.name;
      host = { link, key, port: r.port, addresses: r.addresses, firewall: r.firewall };
      address = choose(r.addresses);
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
  // While the server runs a laptop can go to another network, or the Wi-Fi can come on: the code has the address of now. The phones
  // of before look for the computer where it was: they need the code again.
  const moved = () => !peers.some((p) => p.on) && !host.addresses.some((a) => a.address === met);
  async function look() {
    const here = host;
    if (!here) return;
    const all = await bridge.addresses();
    if (host !== here || JSON.stringify(all) === JSON.stringify(here.addresses)) return;
    here.addresses = all;
    address = choose(all);
    paint();
  }
  const url = () => (host && address ? Link.url(`${address}:${host.port}`, host.key) : '');
  const names = () => (peers.filter((p) => p.on).length ? peers.filter((p) => p.on) : peers).map((p) => p.name).join(', ');

  // ---------- the window ----------
  let again = false; // the code is shown for one more phone
  let help = false;
  let helpTimer = null;
  let lookTimer = null;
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
    clearInterval(lookTimer);
    if (bridge) { look(); lookTimer = setInterval(look, LOOK); }
    clearTimeout(helpTimer);
    helpTimer = setTimeout(() => { if (shown() && !came) { help = true; paint(); } }, HELP_AFTER);
  }
  function closed() {
    const d = dlg();
    if (d.dataset.phone !== '1' || d.open) return;
    delete d.dataset.phone;
    d.classList.remove('dlg-phone');
    clearTimeout(helpTimer);
    clearInterval(lookTimer);
    if (!came && !keptKey()) finish();
  }
  const btn = (action, label, cls, id) => `<button type="button" class="btn${cls ? ` ${cls}` : ''}" data-action="${action}"${id ? ` data-id="${esc(id)}"` : ''}>${esc(label)}</button>`;
  function draw() {
    const on = peers.length > 0 && !again && !moved();
    const body = !bridge ? noServer() : failed ? broken() : on ? linked() : waiting();
    const focus = document.activeElement && dlg().contains(document.activeElement) ? document.activeElement.id : '';
    dlg().innerHTML = `<div class="dlg-head"><h2 id="dlg-title">${esc(t(label))}</h2><button type="button" class="btn btn-icon" data-action="dlg-close" aria-label="${esc(t('bClose'))}">✕</button></div>${body}`;
    if (focus && $(`#${focus}`)) $(`#${focus}`).focus();
    const d = $('#ph-help');
    if (d) d.addEventListener('toggle', () => { help = d.open; });
    const net = $('#ph-net');
    if (net) net.addEventListener('change', () => { address = net.value; const a = host.addresses.find((x) => x.address === address); if (a) store(NET_KEY, a.name); draw(); });
    const keep = $('#ph-keep');
    if (keep) keep.addEventListener('change', () => store(KEEP_KEY, keep.checked && host ? Sealed.toText(host.key) : null));
  }
  function waiting() {
    const code = url();
    const nets = host ? host.addresses : [];
    const kind = (a) => (a.kind === 'real' ? '' : ` · ${t('phNetKind')[a.kind]}`);
    return `<div class="dlg-body ph"><p class="ph-lead">${esc(t('phLead'))}</p>
      <div class="ph-main"><div class="ph-qr">${code ? QR.svg(code, { title: t('phQr') }) : '<span class="ph-qr-wait"></span>'}</div>
      <div class="ph-side"><ol class="ph-steps">${ed.lines(t('phSteps'))}</ol>
      <p class="ph-state" id="ph-state" role="status"><i class="lk-dot wait"></i>${esc(!host ? t('phStarting') : code ? t('phWait') : t('phNoNet'))}</p></div></div>
      <p class="ph-app">${ed.ic('phone')}<span>${inStore() ? '' : '<b>Android</b> · '}${esc(t('phApp'))}</span></p>
      ${nets.length > 1 ? `<label class="fld ph-net"><span>${esc(t('phNet'))}</span><select id="ph-net">${nets.map((a) => `<option value="${esc(a.address)}"${a.address === address ? ' selected' : ''}>${esc(`${a.name} · ${a.address}${kind(a)}`)}</option>`).join('')}</select></label>` : ''}
      <details class="ph-help" id="ph-help"${help ? ' open' : ''}><summary>${esc(t('phHelpT'))}</summary><ul>${ed.lines(t('phHelp'))}</ul>
      ${host && host.firewall ? `<div class="row-actions">${btn('ph-firewall', t('phFw'), 'btn-sm')}<span id="ph-fw" role="status">${esc(fire)}</span></div>` : ''}</details>
      <p class="hint ph-safe">${esc(t('phSafe'))}</p></div>`;
  }
  function linked() {
    const all = peers.map((p) => `<li><i class="lk-dot${p.on ? '' : ' wait'}"></i><span>${esc(p.on ? t('phOn')(p.name) : t('phAway')(p.name))}</span></li>`).join('');
    return `<div class="dlg-body ph"><div class="ph-ok">${ed.ic('check')}</div><ul class="ph-peers" id="ph-state" role="status">${all}</ul><p class="ph-lead">${esc(t('phOnText'))}</p>
      ${fresh.length ? `<ul class="mt-rows ph-fresh">${fresh.map((x) => `<li><span>${esc(freshText(x))}</span>${btn('ph-open', t('archOpen'), 'btn-sm', x.id)}</li>`).join('')}</ul>` : ''}
      <label class="chk ph-keep"><input type="checkbox" id="ph-keep"${keptKey() ? ' checked' : ''}><span><b>${esc(t('phKeep'))}</b><small>${esc(t('phKeepText'))}</small></span></label></div>
      <div class="dlg-foot">${btn('ph-stop', t('phStop'), 'btn-danger')}<span class="grow"></span>${btn('ph-again', t('phAnother'))}${btn('dlg-close', t('phDone'), 'btn-primary')}</div>`;
  }
  const broken = () => `<div class="dlg-body ph"><p class="ph-lead" id="ph-state" role="status">${esc(t('phFail'))}</p><div class="row-actions">${btn('ph-retry', t('lkRetry'), 'btn-primary')}</div></div>`;
  // The web app and the single file have no server: the code comes from Valesta for Windows. What this device can do.
  function noServer() {
    const part = (title, text, href, name, cls) => `<section class="ph-none"><h3>${esc(t(title))}</h3><p>${esc(text)}</p>${href ? `<div class="row-actions"><a class="btn${cls}" href="${esc(href)}" target="_blank" rel="noopener">${esc(t(name))}</a></div>` : ''}</section>`;
    const file = part('phFileT', web.windows || web.phone ? t('phFile') : `${t('phFile')} ${t('phFileOnly')}`);
    if (web.phone) {
      const steps = t('mtSteps').slice(0, 2).concat(t('phSteps').slice(1));
      const app = !window.ValestaMobile.apple() || inStore() ? part('mtAppT', t('mtAppLead'), web.page(), 'mtAppGet', '') : '';
      return `<div class="dlg-body ph"><p class="ph-lead">${esc(t('phHere'))}</p><ol class="ph-steps">${ed.lines(steps)}</ol>${app}${file}</div>`;
    }
    return `<div class="dlg-body ph">${web.windows ? part('phNoneT', t('phNone'), web.page('windows'), 'phNoneGet', ' btn-primary') : ''}
      <section class="ph-none ph-web"><div class="ph-qr">${QR.svg(web.code, { title: t('phWebT') })}</div><div><h3>${esc(t('phWebT'))}</h3><p>${esc(t('phWeb'))}</p></div></section>${file}</div>`;
  }
  function paint() {
    if (ed.pressing(paint)) return;
    const b = $('#tb-phone');
    if (b) {
      const on = peers.some((p) => p.on);
      b.classList.toggle('on', on);
      b.classList.toggle('away', !on && peers.length > 0);
      const tip = !peers.length ? t(label) : on ? t('phOn')(names()) : t('phAway')(names());
      b.dataset.tip = tip;
      b.setAttribute('aria-label', tip);
    }
    if (shown()) draw();
  }

  // ---------- values changed on both sides while the phone was away ----------
  let clash = null; // { id, list }
  function collisions(id, state, found) {
    const all = found.filter((c) => !AppCore.derived(state, c.path)); // every device works these out by itself
    if (!all.length) return;
    const next = { id, list: all.map((c) => ({ path: c.path, name: ed.pathName(c.path, state), kept: c.kept === 'mine' ? c.mine : c.theirs, other: c.kept === 'mine' ? c.theirs : c.mine, used: false })) };
    const d = dlg();
    const show = () => {
      clash = next;
      drawClash();
      delete d.dataset.phone;
      d.classList.remove('dlg-phone');
      if (!d.open) d.showModal();
    };
    // Another window or another valuation in use is not interrupted.
    if (isOpen(id) && (!d.open || shown())) show(); else ed.toast(t('cfT')(all.length), [[t('cfSee'), show]], 20000);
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
    const rows = clash.list.map((c, i) => `<li><b>${esc(c.name)}</b><span class="cf-v"><span class="${c.used ? 'cf-out' : 'cf-in'}">${esc(ed.valueText(c.kept, c.path))}</span><span class="${c.used ? 'cf-in' : 'cf-out'}">${esc(ed.valueText(c.other, c.path))}</span></span>
      <button type="button" class="btn btn-sm" data-action="ph-use" data-i="${i}">${esc(c.used ? t('cfBack') : t('cfUse'))}</button></li>`).join('');
    dlg().setAttribute('aria-labelledby', 'dlg-title');
    dlg().innerHTML = `<div class="dlg-head"><h2 id="dlg-title">${esc(t('cfT')(clash.list.length))}</h2><button type="button" class="btn btn-icon" data-action="dlg-close" aria-label="${esc(t('bClose'))}">✕</button></div>
      <div class="dlg-body"><p class="hint">${esc(t('cfLead'))}</p><ul class="cf">${rows}</ul></div><div class="dlg-foot"><span class="grow"></span>${btn('dlg-close', t('phDone'), 'btn-primary')}</div>`;
  }

  // ---------- for the editor ----------
  const actions = {
    'ph-stop': () => { store(KEEP_KEY, null); ed.closeDialog(); finish(); ed.toast(t('phStopped')); },
    'ph-again': () => { again = true; draw(); },
    'ph-open': (b) => openFresh(b.dataset.id),
    'ph-retry': () => { failed = false; draw(); begin(); },
    'ph-firewall': async () => { fire = '…'; draw(); fire = (await bridge.firewall().catch(() => false)) ? t('phFwOk') : t('phFwNo'); if (shown()) draw(); },
    'ph-use': async (b) => {
      const c = clash.list[+b.dataset.i];
      if (!await put(clash.id, c.path, c.used ? c.kept : c.other)) return;
      c.used = !c.used;
      drawClash();
    },
  };
  let soon = null;
  window.ValestaPhone = {
    label,
    how,
    guest: () => false,
    mount(functions) {
      ed = functions;
      t = ed.t;
      dlg().addEventListener('close', closed);
      paint();
      if (bridge && keptKey()) begin(); // the phones that this computer remembers find it again
    },
    relabel() { if (ed) paint(); },
    screen() {},
    chip: () => '',
    open,
    act(name, b) { if (!actions[name]) return false; actions[name](b); return true; },
    // The open valuation changed on this computer, or another one is open.
    changed() {
      if (!host || soon) return;
      soon = setTimeout(() => { soon = null; if (host) host.link.changed(ed.state().meta.id); }, 250);
    },
    get url() { return url(); },
    get status() { return null; },
  };
})();
