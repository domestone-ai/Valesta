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
'use strict';
// The same tests in Firefox (.github/workflows/webkit.yml):
//   npx playwright-core install firefox
//   node --require ./e2e/firefox.js --test e2e/start.e2e.test.js
// The tests start Chrome; here they get Firefox. It does not play a phone: only the size of the screen, the finger and the name are there.
const { chromium, firefox } = require('playwright-core');
const onlyChrome = require('./only-chrome.js');

process.env.VALESTA_ENGINE = 'Firefox'; // the name that the app gives to it
const KNOWN = ['geolocation', 'notifications', 'persistent-storage']; // what this Firefox can allow; for the rest there are its settings
const SETTINGS = {
  'dom.events.testing.asyncClipboard': true,
  'media.navigator.permission.disabled': true,
  'media.navigator.streams.fake': true,
};
const chrome = chromium.launch.bind(chromium);
// The computer of the tests of the link stays Chrome, or the Chromium of the image of Playwright, that has no Chrome.
chromium.chrome = () => chrome({ channel: 'chrome', headless: true }).catch(() => chrome({ headless: true }));
chromium.launch = async () => {
  const browser = await firefox.launch({ firefoxUserPrefs: SETTINGS });
  const create = browser.newContext.bind(browser);
  browser.newContext = async (o = {}) => {
    const options = Object.assign({}, o);
    delete options.isMobile;
    if (options.permissions) options.permissions = options.permissions.filter((p) => KNOWN.includes(p));
    const context = await create(options);
    const grant = context.grantPermissions.bind(context);
    context.grantPermissions = (list, x) => grant(list.filter((p) => KNOWN.includes(p)), x);
    context.newCDPSession = onlyChrome;
    return context;
  };
  return browser;
};
module.exports = { KNOWN, SETTINGS };
