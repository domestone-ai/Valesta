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
// For the few things that a test asks to Chrome alone, the nearest one in the page of another engine (webkit.js, firefox.js).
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
module.exports = async (page) => ({ send: (name, x) => ONLY_CHROME[name](page, x) });
