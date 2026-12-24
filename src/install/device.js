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
/* Device — what the installation page understands of the device that opens it. Pure functions; the page (page.js) and the tests
 * use the same ones. A browser says little on purpose: when it is not sure, the page shows every way and the person chooses. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make();
  else root.Device = make();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // The four ways to install. An iPad says that it is a Mac, but a Mac has no touch screen.
  function of({ userAgent, maxTouchPoints }) {
    const ua = userAgent || '';
    if (/Android/i.test(ua)) return 'android';
    if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && maxTouchPoints > 1)) return 'ios';
    if (/Windows NT/i.test(ua)) return 'windows';
    return 'mac';
  }

  // Samsung Internet says it; Chrome only tells the model (navigator.userAgentData), and theirs begin with SM-.
  const samsung = (ua, model) => /SamsungBrowser/i.test(ua || '') || /^SM-/i.test(model || '') || /\bSM-[A-Z]\d/i.test(ua || '');

  // Safari on a Mac: the app that it puts in the Dock does not have the work done in the browser.
  const safari = (ua) => /Macintosh.* Version\/[\d.]+ .*Safari\//.test(ua || '') && !/Chrom|Edg/.test(ua || '');

  // A page opened inside a chat or a social app: there the installation does not start.
  const INSIDE = /\bFBA[NV]\b|FB_IAB|Instagram|LinkedInApp|\bLine\/|musical_ly|BytedanceWebview|Snapchat|Pinterest\/|Twitter|MicroMessenger|; wv\)/i;
  const inApp = (ua) => INSIDE.test(ua || '');

  // The language of the page: the one in the address (?lang=it), the one chosen in Valesta on this device, those of the browser.
  const NORWEGIAN = { no: 'nb', nn: 'nb' };
  function language({ query, kept, list }, langs) {
    const asked = (/[?&]lang=([a-z]{2})\b/i.exec(query || '') || [])[1];
    const known = (tag) => {
      const l = String(tag || '').toLowerCase().split(/[-_]/)[0];
      return langs.includes(NORWEGIAN[l] || l) ? NORWEGIAN[l] || l : '';
    };
    for (const tag of [asked, kept].concat(Array.isArray(list) ? list : [])) if (known(tag)) return known(tag);
    return 'en';
  }

  // The app for Windows or for Android says which one it is and its version (#windows,1.2). The part after # stays in the browser.
  function from(hash) {
    const [, way, version] = /^#(android|windows),(\d+(?:\.\d+){1,2})$/.exec(hash || '') || [];
    return way ? { way, version } : null;
  }
  // Of two versions, 1.2 is the same as 1.2.0.
  function older(a, b) {
    const [x, y] = [a, b].map((v) => v.split('.').map(Number));
    const k = [0, 1, 2].find((i) => (x[i] || 0) !== (y[i] || 0));
    return k !== undefined && (x[k] || 0) < (y[k] || 0);
  }

  // Android: an address that leaves the other app and opens the browser of the phone.
  const outside = (href) => `intent://${href.replace(/^https?:\/\//, '')}#Intent;scheme=${/^http:/.test(href) ? 'http' : 'https'};action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;end`;

  return { of, samsung, safari, inApp, language, from, older, outside };
});
