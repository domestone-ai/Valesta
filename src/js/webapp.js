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
/* ValestaWebApp — Valesta opened in a browser from its address (docs/architecture.md, "The web app"): how it is installed, what the
 * browser is asked to keep, the message when a new version is ready. The apps for Windows, Android and iPhone, the single file and
 * the page that a computer gives to a phone have none of this; the page of the MCP server is not offered as an app. */
(function () {
  'use strict';
  const PUBLIC = 'https://domestone-ai.github.io/Valesta/install/'; // the page that installs Valesta
  const DONE_KEY = 'valesta-installed'; // installed from this browser: the first screen does not offer it again
  const ua = navigator.userAgent;
  let ed = null; // the functions of the editor (mount)
  let on = false; // the web app: a page with a manifest and a service worker
  let ready = false; // it is known that this is not the page of the MCP server
  let question = null; // the question of the browser, kept until the person asks for the installation
  let copy = ''; // the app for Windows or for Android: it does not change by itself
  const shows = (mode) => window.matchMedia(`(display-mode: ${mode})`).matches;
  const own = navigator.standalone === true || ['standalone', 'minimal-ui', 'window-controls-overlay'].some(shows); // in a window of its own
  const stored = () => { try { return localStorage.getItem(DONE_KEY) === '1'; } catch (e) { return false; } };
  const store = () => { try { localStorage.setItem(DONE_KEY, '1'); } catch (e) { /* offered again */ } };

  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); question = e; });
  window.addEventListener('appinstalled', () => {
    question = null;
    store();
    if (!on) return;
    ed.toast(ed.t('wbDone'));
    paint();
  });

  const can = () => on && ready && !own;
  const offered = () => can() && !stored();
  let shown = false; // what the first screen offers: it is written again only when this changes
  function paint() {
    const el = document.getElementById('m-install');
    if (el) el.hidden = !can();
    if (offered() === shown) return;
    shown = !shown;
    ed.changed();
  }
  // The installation page, in the language of the app: the one beside the web app, or the public one (the MCP server has none).
  const page = (way) => `${on && ready ? new URL('install/', location.href).href : PUBLIC}?lang=${ed.ui()}${way ? `#${way}` : ''}`;
  function install() {
    const e = question;
    question = null; // the browser takes one answer
    if (e) Promise.resolve(e.prompt()).catch(() => {}); else window.open(page(), '_blank', 'noopener');
  }

  function start() {
    document.head.appendChild(Object.assign(document.createElement('link'), { rel: 'manifest', href: 'manifest.webmanifest' }));
    document.head.appendChild(Object.assign(document.createElement('link'), { rel: 'apple-touch-icon', href: 'icons/apple-touch-icon.png' }));
    const sw = navigator.serviceWorker;
    if (!sw) return;
    // Another version has taken the place of the one that this page comes from. The first one is not a new version.
    let had = !!sw.controller;
    sw.addEventListener('controllerchange', () => {
      if (had) ed.toast(ed.t('wbNew'), [[ed.t('wbReload'), () => ed.save().then(() => location.reload())]], 20000);
      had = true;
    });
    sw.register('sw.js').catch(() => {});
  }

  // A browser can delete what a site keeps when the disk is full, or after some time without a visit: it is asked to keep it when
  // there is work to keep. Firefox would put a question on the screen.
  let asked = false;
  function keep() {
    const s = navigator.storage;
    if (asked || !on || !s || !s.persist || /Firefox/.test(ua)) return;
    asked = true;
    s.persisted().then((yes) => yes || s.persist()).catch(() => {});
  }

  window.ValestaWebApp = {
    mount(functions, app) {
      ed = functions;
      on = !app && !window.ValestaDesktop && /^https?:$/.test(location.protocol) && /\/(index\.html)?$/.test(location.pathname);
      ready = location.protocol === 'https:'; // on this computer the MCP server has the same page: known a moment later
      if (on && own) store();
      if (on) start();
      copy = window.ValestaDesktop ? 'windows' : app === 'android' ? app : '';
      document.getElementById('m-versions').hidden = !copy;
      shown = offered(); // the first screen is not written yet
      paint();
    },
    // The page of the MCP server follows a project of the assistant: it is no app to install.
    known(live) { if (ready !== !live) { ready = !live; paint(); } },
    act(name) {
      if (name === 'install') install();
      else if (name === 'versions') window.open(page(`${copy},${ed.version}`), '_blank', 'noopener'); // the page says which one is the last
      else return false;
      return true;
    },
    offered, page, keep,
    // For another device: the address of this web app, if another device can open it.
    get code() { return location.protocol === 'https:' && on ? page() : `${PUBLIC}?lang=${ed.ui()}`; },
    windows: /Windows NT/.test(ua),
    phone: !/Windows NT/.test(ua) && window.Pointer.finger(),
    // Safari, and every browser of an iPhone: what a site keeps goes after seven days of use without a visit.
    // An iPad says that it is a Mac, but a Mac has no touch screen.
    clears: /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && (navigator.maxTouchPoints > 1 || (/Version\/[\d.]+ .*Safari\//.test(ua) && !/Chrom|Edg/.test(ua)))),
  };
})();
