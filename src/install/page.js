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
/* The page that installs Valesta. It finds the device (device.js), shows that way first and writes every step with the names that the
 * buttons have on that system and in that language (texts.js). One tab for each way: a person can read the steps of the phone on
 * the computer, and open the page on the phone with the code. The page sends nothing and asks nothing of other servers; RELEASE
 * (version, addresses and sizes of the files) is written by build.py. */
(function () {
  'use strict';
  const RELEASE = window.VALESTA_RELEASE;
  const { TEXTS, WORDS } = InstallTexts;
  const SITE = 'https://domestone-ai.github.io/Valesta/install/';
  const REPO = 'https://github.com/domestone-ai/Valesta';
  const KEPT = 'valesta-ui-lang'; // the language chosen in Valesta (editor.js)
  const WAYS = ['android', 'ios', 'windows', 'mac'];

  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const media = (q) => typeof window.matchMedia === 'function' && window.matchMedia(q).matches;
  const kept = () => { try { return localStorage.getItem(KEPT); } catch (e) { return null; } };

  const device = Device.of(navigator);
  const handheld = device === 'android' || device === 'ios';
  const fromAddress = () => { const w = location.hash.slice(1).split(',')[0]; return WAYS.includes(w) ? w : ''; };
  const app = Device.from(location.hash); // the app that opened this page, with its version
  const old = !!app && Device.older(app.version, RELEASE.version);
  let way = fromAddress() || device;
  const spoken = () => Device.language({ query: location.search, kept: kept(), list: navigator.languages }, Object.keys(TEXTS));
  let lang = spoken();
  let offer = null; // what Chrome and Edge give when the web app can be installed
  let picked = false; // the person chose the language here
  let installed = media('(display-mode: standalone)') || navigator.standalone === true;
  let samsung = Device.samsung(navigator.userAgent, '');
  let [T, W] = [TEXTS[lang], WORDS[lang]];

  // The address of this page for another device; a trial on this computer gives the public one.
  const local = /^(localhost|127\.|\[::1\])/.test(location.hostname);
  const here = () => `${location.origin}${location.pathname}?lang=${lang}`;
  const address = () => (local ? `${SITE}?lang=${lang}` : here());

  // ---------- small drawings ----------
  const PATHS = {
    phone: '<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M10.5 18.5h3"/>',
    tablet: '<rect x="2.5" y="3.5" width="13" height="17" rx="2"/><path d="M8 17.5h2"/><rect x="13.5" y="9.5" width="8" height="12" rx="2" class="f"/><path d="M16.8 18.7h1.4"/>',
    desktop: '<rect x="2.5" y="4" width="19" height="12.5" rx="2"/><path d="M12 16.5V20M8 20h8"/>',
    laptop: '<rect x="4.5" y="4.5" width="15" height="11" rx="1.8"/><path d="M2 19.5h20"/>',
    down: '<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 20h14"/>',
    share: '<path d="M12 15V3.5M8 7l4-3.8L16 7M7.5 10.5H6a1.5 1.5 0 0 0-1.5 1.5v7A1.5 1.5 0 0 0 6 20.5h12a1.5 1.5 0 0 0 1.5-1.5v-7a1.5 1.5 0 0 0-1.5-1.5h-1.5"/>',
    plus: '<rect x="4" y="4" width="16" height="16" rx="3.5"/><path d="M12 8.5v7M8.5 12h7"/>',
    bar: '<path d="M20.5 12.5v3a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2H11M9 20.5h6M16.5 3.5v7M13.5 8l3 3 3-3"/>',
    shield: '<path d="M12 3l7 2.6v5.2c0 4.6-3 8-7 10.2-4-2.2-7-5.6-7-10.2V5.6z"/><path d="m9 12 2.2 2.2L15.2 10"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>', warn: '<path d="M12 4 2.8 19.5h18.4z"/><path d="M12 10v4.5M12 17.2v.1"/>',
    back: '<path d="M14.5 6 8.5 12l6 6"/>', copy: '<rect x="8.5" y="8.5" width="11" height="11.5" rx="2"/><path d="M15.5 8.5V6a2 2 0 0 0-2-2H6.500a2 2 0 0 0-2 2v7.500a2 2 0 0 0 2 2h2"/>', close: '<path d="M7 7l10 10M17 7 7 17"/>',
    file: '<path d="M7 3.500h7l4 4v13H7z"/><path d="M14 3.500v4h4"/>', globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>', out: '<path d="M13 5h6v6M19 5l-8.5 8.500M10 6H6a1.5 1.5 0 0 0-1.5 1.500v10A1.5 1.5 0 0 0 6 19h10a1.5 1.5 0 0 0 1.5-1.500V14"/>',
  };
  // The computer and the phone on the same valuation: the report with its value on one, the photos on the other.
  const ART = `<svg class="art" viewBox="0 0 400 216" aria-hidden="true" focusable="false">
    <rect class="a-line" x="42" y="12" width="256" height="160" rx="12"/><rect class="a-in" x="49" y="19" width="242" height="146" rx="6"/><path class="a-foot" d="M18 176h304c0 7-5 12-12 12H30c-7 0-12-5-12-12z"/>
    <rect class="a-page" x="64" y="32" width="88" height="120" rx="3"/><rect class="a-green" x="72" y="41" width="26" height="5" rx="2.5"/><rect class="a-photo" x="72" y="53" width="72" height="42" rx="3"/>
    <path class="a-roof" d="M86 88V73l22-13 22 13v15zM102 88V77h12v11"/><path class="a-text" d="M72 106h48M72 115h72M72 124h64M72 133h70M72 142h38"/>
    <path class="a-text" d="M170 42h34"/><path class="a-big" d="M170 60h84"/><path class="a-axis" d="M170 104h104"/><path class="a-range" d="M196 104h50"/>
    <g class="a-dots"><circle cx="178" cy="104" r="4"/><circle cx="193" cy="104" r="4"/><circle cx="207" cy="104" r="4"/><circle cx="238" cy="104" r="4"/><circle cx="262" cy="104" r="4"/></g><path class="a-value" d="M221 82v44"/><circle class="a-pin" cx="221" cy="82" r="5.5"/>
    <path class="a-text" d="M170 142h58"/>
    <rect class="a-line" x="290" y="62" width="80" height="144" rx="14"/><rect class="a-in" x="296" y="68" width="68" height="132" rx="9"/><path class="a-text" d="M304 80h28"/>
    <rect class="a-photo" x="303" y="90" width="25" height="25" rx="4"/><rect class="a-photo two" x="332" y="90" width="25" height="25" rx="4"/><rect class="a-photo two" x="303" y="119" width="25" height="25" rx="4"/><rect class="a-photo" x="332" y="119" width="25" height="25" rx="4"/>
    <path class="a-text" d="M304 156h40M304 165h26"/><rect class="a-button" x="303" y="176" width="54" height="14" rx="5"/>
    <path class="a-link" d="M312 52c-3-16-10-24-22-28"/><circle class="a-ok" cx="330" cy="40" r="13"/><path class="a-tick" d="m324.5 40.5 4 4 7.5-8"/></svg>`;
  const ic = (n, cls) => `<svg class="i${cls ? ` ${cls}` : ''}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${PATHS[n]}</svg>`;
  const mark = () => `<span class="mark">${$('.brand .mark').innerHTML}</span>`;

  // A sentence: the names of the buttons stand out as buttons, {dots}, {phone} and {bar} are drawings.
  const say = (s) => esc(s).replace(/\{(\w+)\}/g, (m, k) => {
    if (k === 'v') return esc(RELEASE.version);
    if (k === 'have') return esc(app.version);
    if (k === 'dots') return '<b class="w">⋯</b>';
    if (k === 'phone' || k === 'bar') return `<b class="w" role="img" aria-label="${esc(W[k === 'bar' ? 'installApp' : k])}">${ic(k)}</b>`;
    return `<b class="w">${k === 'share' ? ic('share', 'lead-i') : ''}${esc(W[k])}</b>`;
  });

  // ---------- the pieces of screen of each step: what to look for, with the thing to press in a ring ----------
  const line = (n) => `<i class="ln ln-${n}"></i>`;
  const row = (html, cls) => `<div class="row${cls ? ` ${cls}` : ''}">${html}</div>`;
  const told = (s, cls) => `<span class="say${cls ? ` ${cls}` : ''}">${esc(s)}</span>`;
  const press = (s, cls) => `<span class="hit${cls ? ` ${cls}` : ''}">${s}</span>`;
  const toggle = (on) => `<i class="sw${on ? ' on' : ''}"></i>`;
  const phoneTop = (html) => `<div class="ph">${row(`${line(2)}<span class="sp"></span><i class="dot"></i><i class="dot"></i>`, 'sys')}${html}</div>`;
  const phoneEnd = (html) => `<div class="ph ph-end">${html}</div>`;
  const windowTop = (html, bar) => `<div class="wn">${row(bar || `<i class="dot"></i><i class="dot"></i><i class="dot"></i>${line(4)}<span class="sp"></span>`, 'sys')}${html}</div>`;
  const name = (file) => esc(file).replace(/-/g, '-<wbr>');
  const DRAW = {
    aOpen: () => phoneTop(row(`${ic('down')}<span class="say two"><b>${name(RELEASE.apk.name)}</b><small>${esc(size(RELEASE.apk.mb))}</small></span>${press(esc(W.open))}`, 'pop') + row(line(6)) + row(line(4))),
    aAllow: () => phoneTop(row(ic('back') + line(3)) + row(told(W.allow) + press(toggle(true), 'round'), 'pop') + row(line(5))),
    aInstall: () => phoneTop(`<div class="pop box">${row(`${mark()}<b>Valesta</b>`)}${told(W.question)}${row(`<span class="sp"></span>${line(1)}${press(esc(W.install))}`)}</div>`),
    blocker: () => phoneTop(row(ic('back') + told(W.security, 'soft')) + row(told(W.blocker) + press(toggle(false), 'round'), 'pop') + row(line(5))),
    i1: () => phoneEnd(row(line(6)) + row(line(5)) + row(`${ic('back')}<span class="url">${ic('globe')}${line(4)}</span>${press(ic('share'), 'round')}<b class="ds">⋯</b>`, 'pop')),
    i2: () => phoneEnd(`<div class="pop box list">${row(`${line(3)}<span class="sp"></span>${ic('copy')}`)}${press(`${told(W.iosHome)}<span class="sp"></span>${ic('plus')}`, 'wide')}${row(`${line(4)}<span class="sp"></span>${ic('file')}`)}</div>`),
    i3: () => phoneEnd(`<div class="pop box list">${row(`${ic('close')}<span class="sp"></span>${press(esc(W.iosAdd))}`)}${row(`${mark()}<b>Valesta</b>`)}${row(told(W.iosWeb) + toggle(true))}</div>`),
    w1: () => windowTop(row(press(`${ic('file')}<span class="say two"><b>${name(RELEASE.exe.name)}</b><small>${esc(size(RELEASE.exe.mb))}</small></span>`, 'wide'), 'pop right') + row(line(5))),
    w2: () => `<div class="wn blue"><b class="say">${esc(W.protect)}</b>${line(6)}<span class="say"><u class="hit bare">${esc(W.more)}</u></span><div class="row">${line(2)}<span class="sp"></span>${press(esc(W.run))}</div></div>`,
    w3: () => windowTop(row(`${line(3)}<span class="sp"></span>${line(2)}`) + row(line(6)) + row(line(5)), `${mark()}<b>Valesta</b><span class="sp"></span>${press(ic('phone'), 'round')}${line(1)}`),
    m1: () => windowTop(`<div class="pop box list drop">${row(line(4))}${press(told(W.dock), 'wide')}${row(line(3))}</div>`, `<b class="say on">${esc(W.file)}</b>${line(1)}${line(1)}${line(1)}<span class="sp"></span>`),
    m2: () => windowTop(row(line(6)) + row(line(5)) + row(line(6)), `${ic('back')}<span class="url">${ic('globe')}${line(4)}<span class="sp"></span>${press(ic('bar'), 'round')}</span><b class="ds">⋮</b>`),
    m3: () => windowTop(row(line(3), 'big') + row(line(6)) + row(line(5)), `<span class="url">${mark()}<b>Valesta</b><span class="sp"></span></span>${line(1)}`),
  };

  // ---------- the parts of the page ----------
  const size = (mb) => new Intl.NumberFormat(lang, { style: 'unit', unit: 'megabyte' }).format(mb);
  const step = (k) => `<li><div class="pic" aria-hidden="true">${DRAW[k]()}</div><p>${say(T[k])}</p></li>`;
  const steps = (keys) => `<ol class="st">${keys.map(step).join('')}</ol>`;
  const get = (file, text) => `<div class="acts"><a class="btn btn-primary get" href="${esc(file.url)}">${ic('down')}${esc(text)}</a><span class="ver">${say(T.version)} · ${esc(size(file.mb))}</span></div>`;
  const code = () => (handheld ? '' : `<figure class="code">${QR.svg(address(), { title: address() })}<figcaption><b>${esc(T.qrT)}</b><span>${esc(T.qrL)}</span></figcaption></figure>`);
  const browser = () => `<a class="btn open" href="../">${esc(T.webOpen)}</a>`;
  const webGo = () => `<button type="button" class="btn btn-primary" id="web-go">${ic('plus')}${esc(T.webGo)}</button>`;
  // The page of the computer, seen on a phone: its address, to send to the computer.
  const send = () => (handheld ? `<div class="here"><p>${esc(T.pcHere)}</p><code class="addr">${esc(address())}</code><div class="acts"><button type="button" class="btn" data-act="copy">${ic('copy')}<span>${esc(T.inCopy)}</span></button></div></div>` : '');
  const web = (text, menu, note) => `<section class="card web"><div><h2>${esc(T.webT)}</h2><p>${esc(text)}</p>${note ? `<p class="soft">${esc(note)}</p>` : ''}</div>
    <div><div class="acts">${offer ? webGo() : ''}${browser()}</div>${offer ? '' : `<p class="menu">${say(menu)}</p>`}</div></section>`;
  const nothing = () => `<details id="nothing"${samsung ? ' open' : ''}><summary>${esc(T.noT)}</summary><div class="no"><div class="no-a"><p>${say(T.no0)}</p><p>${say(T.noL)}</p></div><div class="pic" aria-hidden="true">${DRAW.blocker()}</div>
    <div class="no-b"><ol>${[T.no1, T.no2, T.no3].map((x) => `<li>${say(x)}</li>`).join('')}</ol><p class="soft">${esc(T.noW)}</p><p class="soft">${say(T.noOld)}</p></div></div></details>`;
  const card = (title, text, acts, rest, side) => `<section class="card"><div class="head"><div><h2>${esc(title)}</h2><p>${esc(text)}</p>${acts}</div>${side || ''}</div>${rest}</section>`;

  const PANEL = {
    android: () => card(T.appT, T.appL, `${get(RELEASE.apk, T.appGet)}<p class="soft" id="before">${esc(T.appWarn)}</p>`, steps(['aOpen', 'aAllow', 'aInstall']) + nothing(), code()) + web(T.webA, T.webMenu),
    ios: () => card(T.iosT, T.iosL, RELEASE.store ? `<div class="acts"><a class="btn btn-primary get" href="${esc(RELEASE.store)}">${esc(T.iosStore)}</a></div>` : '',
      `${steps(['i1', 'i2', 'i3'])}<p class="tip">${say(T.iosKeep)}</p><div class="acts">${browser()}</div>`, code()),
    windows: () => card(T.winT, T.winL, send() || get(RELEASE.exe, T.winGet), `${steps(['w1', 'w2', 'w3'])}<p class="tip">${say(T.wNo)}</p>`, code()) + web(T.macL, T.m2, T.macNote),
    mac: () => card(T.macT, T.macL, send() || (offer ? `<div class="acts">${webGo()}</div>` : ''),
      `<ul class="st plain">${['m1', 'm2', 'm3'].map(step).join('')}</ul>${Device.safari(navigator.userAgent) ? `<p class="tip">${say(T.iosKeep)}</p>` : ''}<p class="tip">${esc(T.macNote)}</p><div class="acts">${browser()}</div>`, code()),
  };
  const TABS = { android: ['phone', 'Android'], ios: ['tablet', 'iPhone, iPad'], windows: ['desktop', 'Windows'], mac: ['laptop', 'Mac, Linux'] };

  // Opened inside another app, or already in the window of the installed web app: that comes before everything.
  const inside = Device.inApp(navigator.userAgent);
  const notes = () => `${app ? `<section class="note${old ? '' : ' ok'}" id="update" role="status">${ic(old ? 'down' : 'check')}<div><p>${say(old ? T.upNew : T.upLast)}</p></div></section>` : ''}
    <section class="note warn" id="inside"${inside ? '' : ' hidden'}>${ic('warn')}<div><h2>${esc(T.inT)}</h2><p>${esc(T.inL)}</p><code class="addr">${esc(address())}</code>
    <div class="acts">${device === 'android' ? `<a class="btn btn-primary" href="${esc(Device.outside(here()))}">${ic('out')}${esc(T.inGo)}</a>` : ''}<button type="button" class="btn" id="copy" data-act="copy">${ic('copy')}<span>${esc(T.inCopy)}</span></button></div></div></section>
    <section class="note ok" id="installed" role="status"${installed ? '' : ' hidden'}>${ic('check')}<div><h2>${esc(T.okT)}</h2><p>${esc(T.okL)}</p><div class="acts"><a class="btn btn-primary" href="../">${esc(T.okGo)}</a></div></div></section>`;
  const foot = () => `<footer><p class="notice">${ic('shield')}<span>${esc(T.support)}</span></p>
    <nav><a href="${REPO}/releases/latest">${esc(T.files)}</a><a href="${REPO}">${esc(T.source)}</a><a href="${REPO}/blob/main/LICENSE">${esc(T.licence)}</a><a href="../privacy/#${lang === 'it' ? 'it' : 'en'}">${esc(T.privacy)}</a><span>© 2026 Domestone S.r.l.</span></nav></footer>`;

  function panel() {
    const el = $('#panel');
    el.innerHTML = PANEL[way]();
    el.setAttribute('aria-labelledby', `way-${way}`);
    document.querySelectorAll('[role="tab"]').forEach((b) => {
      const on = b.dataset.way === way;
      b.setAttribute('aria-selected', String(on));
      b.tabIndex = on ? 0 : -1;
    });
  }
  function draw() {
    [T, W] = [TEXTS[lang], WORDS[lang]];
    document.documentElement.lang = lang;
    document.title = T.title;
    $('#lang-t').textContent = T.lang;
    $('#main').innerHTML = `<div class="hero"><div><h1>${esc(T.title)}</h1><p class="lead">${esc(T.lead)}</p></div>${ART}</div>${notes()}
      <div class="ways" role="tablist" aria-label="${esc(T.devices)}">${WAYS.map((w) => `<button type="button" role="tab" id="way-${w}" data-way="${w}" aria-controls="panel">${ic(TABS[w][0])}<span>${TABS[w][1]}</span></button>`).join('')}</div>
      <div id="panel" role="tabpanel"></div>${foot()}`;
    panel();
  }
  function choose(w, focus) {
    way = w;
    panel();
    try { history.replaceState(null, '', `${location.pathname}${location.search}#${w}`); } catch (e) { /* the page works without it */ }
    if (focus) $(`#way-${w}`).focus();
  }

  // ---------- what the person does ----------
  async function copy(b) {
    const box = b.closest('section, .here').querySelector('.addr');
    try {
      await navigator.clipboard.writeText(address());
      b.lastElementChild.textContent = T.inCopied;
    } catch (e) { getSelection().selectAllChildren(box); } // the address is selected: the phone offers to copy it
  }
  // Valesta is kept on the device at once, so that its icon opens it also without a network.
  const keep = () => ('serviceWorker' in navigator ? navigator.serviceWorker.register('../sw.js', { scope: '../' }).catch(() => {}) : null);
  function done() {
    offer = null;
    installed = true;
    keep();
    draw();
    $('#installed').scrollIntoView({ block: 'center', behavior: 'smooth' });
  }
  async function install() {
    const now = offer;
    offer = null; // the browser accepts one question for each offer
    now.prompt();
    const { outcome } = await now.userChoice;
    if (outcome === 'accepted') done(); else panel();
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button, a');
    if (!b) return;
    if (b.dataset.way) choose(b.dataset.way);
    else if (b.dataset.act === 'copy') copy(b);
    else if (b.id === 'web-go') install();
    else if (b.classList.contains('get')) { const first = $('#panel .st li'); if (first) first.scrollIntoView({ block: 'nearest', behavior: media('(prefers-reduced-motion: reduce)') ? 'auto' : 'smooth' }); }
  });
  document.addEventListener('keydown', (e) => {
    if (!e.target.dataset || !e.target.dataset.way) return;
    const to = { ArrowRight: WAYS.indexOf(way) + 1, ArrowLeft: WAYS.indexOf(way) - 1, Home: 0, End: WAYS.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    choose(WAYS[(to + WAYS.length) % WAYS.length], true);
  });
  $('#lang').addEventListener('change', (e) => {
    lang = e.target.value;
    picked = true;
    try { localStorage.setItem(KEPT, lang); } catch (err) { /* the choice lasts for this visit */ }
    draw();
  });
  // Chrome on a phone whose language has changed knows the new one only after the page is open.
  window.addEventListener('languagechange', () => { if (picked || spoken() === lang) return; lang = $('#lang').value = spoken(); draw(); });
  window.addEventListener('hashchange', () => { const w = fromAddress(); if (w && w !== way) choose(w); });
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); offer = e; panel(); });
  window.addEventListener('appinstalled', done);

  const byName = Object.keys(TEXTS).sort((a, b) => TEXTS[a].name.localeCompare(TEXTS[b].name, lang));
  $('#lang').innerHTML = byName.map((l) => `<option value="${l}" lang="${l}"${l === lang ? ' selected' : ''}>${esc(TEXTS[l].name)}</option>`).join('');
  $('label.lang').hidden = false;
  draw();
  // Chrome tells the model only when it is asked.
  const agent = navigator.userAgentData;
  if (device === 'android' && !samsung && agent && agent.getHighEntropyValues) {
    agent.getHighEntropyValues(['model']).then(({ model }) => { samsung = Device.samsung('', model); if (samsung && $('#nothing')) $('#nothing').open = true; }).catch(() => {});
  }
})();
