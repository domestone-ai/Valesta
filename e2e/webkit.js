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

process.env.VALESTA_WEBKIT = '1';
const ONLY_CHROME = {
  // The room of the clock and of the home bar: given as Capacitor does on Android.
  'Emulation.setSafeAreaInsetsOverride': (page, { insets }) => page.evaluate((all) => all.forEach(([side, x]) => document.documentElement.style.setProperty(`--safe-area-inset-${side}`, `${x}px`)), ['top', 'right', 'bottom', 'left'].map((side) => [side, insets[side]])),
  // A finger: the events that the page listens to. The browser does not know this finger, so nothing can hold it.
  'Input.dispatchTouchEvent': (page, { type, touchPoints: [at] }) => page.evaluate(([name, x, y]) => {
    if (x !== null) window.__finger = [x, y];
    Element.prototype.setPointerCapture = () => {};
    const [a, b] = window.__finger;
    (document.elementFromPoint(a, b) || document.body).dispatchEvent(new PointerEvent(name, { bubbles: true, pointerType: 'touch', isPrimary: true, clientX: a, clientY: b }));
  }, [{ touchStart: 'pointerdown', touchMove: 'pointermove', touchEnd: 'pointerup' }[type], at ? at.x : null, at ? at.y : null]),
};
// The camera of the tests is a canvas that becomes a video: WebKit on Linux now and then stays at its first picture. The reader gets the
// canvas; Chrome and the simulator (native/ios/try.sh) read the video.
const camera = () => {
  const { captureStream } = HTMLCanvasElement.prototype;
  const { drawImage } = CanvasRenderingContext2D.prototype;
  let scene = null;
  HTMLCanvasElement.prototype.captureStream = function (...a) { scene = this; return captureStream.apply(this, a); };
  CanvasRenderingContext2D.prototype.drawImage = function (from, ...a) { return drawImage.call(this, scene && from instanceof HTMLVideoElement ? scene : from, ...a); };
};
const chrome = chromium.launch.bind(chromium);
chromium.chrome = () => chrome({ channel: 'chrome', headless: true });
chromium.launch = async () => {
  const browser = await webkit.launch();
  const create = browser.newContext.bind(browser);
  browser.newContext = async (o) => {
    const context = await create(o);
    await context.addInitScript(camera);
    const grant = context.grantPermissions.bind(context);
    context.grantPermissions = (list, x) => grant(list.filter((p) => p !== 'clipboard-write'), x);
    context.newCDPSession = async (page) => ({ send: (name, x) => ONLY_CHROME[name](page, x) });
    return context;
  };
  return browser;
};
