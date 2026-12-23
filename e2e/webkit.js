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
// The same tests in WebKit, the engine of Safari on a Mac, an iPhone and an iPad (.github/workflows/webkit.yml):
//   npx playwright-core install webkit
//   node --require ./e2e/webkit.js --test e2e/phone.e2e.test.js
// The tests start Chrome; here they get WebKit, and for the few things that only Chrome can do the nearest one.
const { chromium, webkit } = require('playwright-core');
const onlyChrome = require('./only-chrome.js');

process.env.VALESTA_ENGINE = 'Safari'; // the name that the app gives to it
// The camera of the tests is a canvas that becomes a video: WebKit on Linux now and then stays at its first picture. The reader gets the
// canvas; Chrome and the simulator (native/ios/try.sh) read the video.
const camera = () => {
  const { captureStream } = HTMLCanvasElement.prototype;
  const { drawImage } = CanvasRenderingContext2D.prototype;
  let scene = null;
  HTMLCanvasElement.prototype.captureStream = function (...a) { scene = this; return captureStream.apply(this, a); };
  CanvasRenderingContext2D.prototype.drawImage = function (from, ...a) { return drawImage.call(this, scene && from instanceof HTMLVideoElement ? scene : from, ...a); };
};
const known = (list) => list.filter((p) => p !== 'clipboard-write');
const chrome = chromium.launch.bind(chromium);
// The computer of the tests of the link stays Chrome, or the Chromium of the image of Playwright, that has no Chrome.
chromium.chrome = () => chrome({ channel: 'chrome', headless: true }).catch(() => chrome({ headless: true }));
chromium.launch = async () => {
  const browser = await webkit.launch();
  const create = browser.newContext.bind(browser);
  browser.newContext = async (o = {}) => {
    const context = await create(o.permissions ? Object.assign({}, o, { permissions: known(o.permissions) }) : o);
    await context.addInitScript(camera);
    const grant = context.grantPermissions.bind(context);
    context.grantPermissions = (list, x) => grant(known(list), x);
    context.newCDPSession = onlyChrome;
    return context;
  };
  return browser;
};
