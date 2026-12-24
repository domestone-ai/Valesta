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
/* A finger or a mouse. The styles and the programs ask the browser with (pointer: coarse) and (hover: none), and some phones answer
   wrong. Many Samsung phones report a mouse that is not there, and Chrome before version 149 believed them
   (https://crbug.com/41445959): the words of a tool would stay on the screen after a touch. Other phones, as the virtual one of Google
   with Android 7, report the screen itself as a mouse: the button of a photo would open the gallery and not the camera, and the
   buttons would be small. So the device decides: the app of a phone, and an Android, an iPhone or an iPad with a touch screen, are
   used with a finger. A computer stays a computer, also with a touch screen. */
(function () {
  'use strict';
  const FINGER = /\((?:pointer: coarse|hover: none)\)/g;
  const MOUSE = /\((?:pointer: fine|hover: hover)\)/g;
  const says = (q) => window.matchMedia(q).matches;
  const cap = window.Capacitor;
  const hand = !!(cap && typeof cap.isNativePlatform === 'function' && cap.isNativePlatform())
    || (navigator.maxTouchPoints > 0 && /Android|iPhone|iPad|iPod/.test(navigator.userAgent));

  // Where the browser answers wrong, the rules for a finger always hold and those for a mouse never do.
  function mend(rules) {
    for (const r of rules) {
      if (r.media) r.media.mediaText = r.media.mediaText.replace(FINGER, '(min-width: 0px)').replace(MOUSE, '(max-width: 0px)');
      if (r.cssRules) mend(r.cssRules);
    }
  }
  if (hand && !(says('(pointer: coarse)') && says('(hover: none)'))) for (const s of document.styleSheets) mend(s.cssRules);

  window.Pointer = { finger: () => hand || says('(pointer: coarse)') };
})();
