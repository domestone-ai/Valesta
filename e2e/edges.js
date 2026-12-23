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
// The screens and the windows of the app one after the other, and what is wrong at their edges: under the clock, over the home bar,
// out of the sides, a text out of its button, a control without a name for a reading voice or too small for a finger, a field that
// makes iOS enlarge the page or goes over the one beside it.
// For the page in Chrome (iphone.e2e.test.js) and for the real app in the simulator (ios.e2e.test.js).

// In the page. edges: the room of the system on the four sides, as in CSS: top, right, bottom, left.
const wrong = ([top, right, bottom, left]) => {
  const out = [];
  const all = document.scrollingElement;
  if (all.scrollWidth > innerWidth + 1) out.push(`the page is ${all.scrollWidth} wide on a screen of ${innerWidth}`);
  // How far the scrolling of what is around a control can bring it: down, up, to the right, to the left.
  const reach = (el) => {
    const by = { down: 0, up: 0, right: 0, left: 0 };
    let [free, freeX] = [true, true]; // up and down, to the sides: what is held at an edge does not move with the rest
    for (let e = el; e; e = e.parentElement) {
      const s = getComputedStyle(e);
      if (free && e !== el && /auto|scroll/.test(s.overflowY)) { by.down += e.scrollTop; by.up += Math.max(0, e.scrollHeight - e.clientHeight - e.scrollTop); }
      if (freeX && e !== el && /auto|scroll/.test(s.overflowX)) { by.right += e.scrollLeft; by.left += Math.max(0, e.scrollWidth - e.clientWidth - e.scrollLeft); }
      if (s.position === 'fixed' || e.localName === 'dialog') break;
      if (s.position === 'sticky') { free = free && s.top === 'auto' && s.bottom === 'auto'; freeX = freeX && s.left === 'auto' && s.right === 'auto'; }
    }
    return by;
  };
  const on = document.querySelector('dialog[open], #palette:not([hidden]), #pop:not([hidden]), #menu.open') || document;
  for (const el of on.querySelectorAll('button, a[href], input, select, textarea, h1, h2')) {
    if (!el.checkVisibility({ visibilityProperty: true, opacityProperty: true }) || el.closest('#report')) continue;
    const r = el.getBoundingClientRect();
    const by = reach(el);
    const [x, y] = [r.left + r.width / 2, r.top + r.height / 2];
    if (!r.width || !r.height || y + by.down < 0 || y - by.up > innerHeight || x + by.right < 0 || x - by.left > innerWidth) continue; // it belongs to a panel that is closed
    const name = `${el.localName} ${el.dataset.action || el.id || el.innerText.trim().slice(0, 30)}`;
    if (r.top + by.down < top - 1) out.push(`${name}: under the clock (${Math.round(r.top + by.down)} < ${top})`);
    if (r.bottom - by.up > innerHeight - bottom + 1) out.push(`${name}: on the home bar (${Math.round(r.bottom - by.up)} > ${innerHeight - bottom})`);
    if (r.left + by.right < left - 1 || r.right - by.left > innerWidth - right + 1) out.push(`${name}: out of the side (${Math.round(r.left + by.right)} to ${Math.round(r.right - by.left)})`);
  }
  // The text of a button is in it, and whole: what is shortened on purpose ends with dots.
  for (const el of on.querySelectorAll('button, a.btn, summary')) {
    if (!el.checkVisibility({ visibilityProperty: true, opacityProperty: true }) || el.closest('#report')) continue;
    const box = el.getBoundingClientRect();
    const all = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    while (all.nextNode()) {
      const text = all.currentNode;
      const range = document.createRange();
      range.selectNodeContents(text);
      let { left: l, right: r, top: u, bottom: d } = range.getBoundingClientRect();
      if (r - l < 2) continue;
      let cut = 0;
      for (let e = text.parentElement; e && el.contains(e); e = e.parentElement) {
        const s = getComputedStyle(e);
        if (s.overflowX === 'visible') continue;
        const c = e.getBoundingClientRect();
        if (s.textOverflow !== 'ellipsis' && !(s.webkitLineClamp > 0) && c.width > 2) cut = Math.max(cut, c.left - l, r - c.right);
        [l, r, u, d] = [Math.max(l, c.left), Math.min(r, c.right), Math.max(u, c.top), Math.min(d, c.bottom)];
      }
      const over = Math.max(cut, r - l < 2 ? 0 : Math.max(box.left - l, r - box.right, box.top - u, d - box.bottom));
      if (over > 1) out.push(`${el.localName} ${el.dataset.action || el.id || el.className}: «${text.data.trim().slice(0, 30)}» goes out of it by ${Math.round(over)}`);
    }
  }
  // A reading voice says what every control is: with words, not only with a number or a sign.
  for (const el of on.querySelectorAll('button, summary, a[href], input, select, textarea, [role="button"], [role="tab"]')) {
    if (!el.checkVisibility({ visibilityProperty: true }) || el.closest('#report, [aria-hidden="true"], [inert]')) continue;
    const by = (el.getAttribute('aria-labelledby') || '').split(/\s+/).map((id) => id && document.getElementById(id)).filter(Boolean).map((x) => x.textContent);
    const names = [el.getAttribute('aria-label'), ...by, ...[...el.labels || []].map((x) => { const c = x.cloneNode(true); c.querySelectorAll('select').forEach((y) => y.remove()); return x.innerText && c.textContent; }), el.matches('input, select, textarea') ? '' : el.innerText, el.title, el.placeholder, ...[...el.querySelectorAll('img')].map((x) => x.alt)];
    if (!names.some((x) => /\p{L}/u.test(x || ''))) out.push(`${el.localName} ${el.dataset.action || el.dataset.bind || el.id || el.className}: no name for a reading voice (${names.filter(Boolean).join(' ').trim()})`);
  }
  // A finger finds every control: what answers, with the room that the style adds around it, is at least 32 dots high and wide.
  const FINGER = 32;
  if (matchMedia('(pointer: coarse)').matches) for (const el of on.querySelectorAll('button:enabled, summary, a[href], input[type="checkbox"], input[type="radio"]')) {
    if (!el.checkVisibility({ visibilityProperty: true, opacityProperty: true }) || el.closest('#report') || (el.localName === 'a' && getComputedStyle(el).display === 'inline')) continue;
    const same = el.parentElement.closest('[data-action]'); // the cell around a button that does the same
    const r = (el.localName === 'input' && el.closest('label') || (same && same.dataset.action === el.dataset.action && same.dataset.id === el.dataset.id && same) || el).getBoundingClientRect();
    let [l, u, w, h] = [r.left, r.top, r.right, r.bottom];
    for (const x of ['::before', '::after']) {
      const s = getComputedStyle(el, x);
      if (s.content === 'none' || s.position !== 'absolute' || s.pointerEvents === 'none') continue;
      const [left, top, width, height] = [s.left, s.top, s.width, s.height].map(parseFloat);
      if (![left, top, width, height].every(Number.isFinite)) continue;
      [l, u] = [Math.min(l, r.left + left), Math.min(u, r.top + top)];
      [w, h] = [Math.max(w, r.left + left + width), Math.max(h, r.top + top + height)];
    }
    for (let e = el.parentElement; e; e = e.parentElement) { // what hides its own overflow hides the area too
      const { overflowY } = getComputedStyle(e);
      if (/auto|scroll/.test(overflowY)) break;
      if (overflowY !== 'hidden') continue;
      const c = e.getBoundingClientRect();
      if (c.height) [u, h] = [Math.max(u, c.top), Math.min(h, c.bottom)];
    }
    if (r.width && r.height && (w - l < FINGER - 0.5 || h - u < FINGER - 0.5)) out.push(`${el.localName} ${el.dataset.action || el.id || el.className || el.innerText.trim().slice(0, 30)}: ${Math.round(w - l)} x ${Math.round(h - u)}, too small for a finger`);
  }
  // iOS enlarges the page around a field with letters smaller than 16 dots.
  if (matchMedia('(pointer: coarse)').matches) for (const el of on.querySelectorAll('input:not([type="checkbox"], [type="radio"], [type="range"], [type="file"], [type="color"]), select, textarea')) {
    const size = parseFloat(getComputedStyle(el).fontSize);
    if (size < 16 && el.checkVisibility({ visibilityProperty: true })) out.push(`${el.localName} ${el.dataset.bind || el.id || el.className}: letters of ${size}, iOS enlarges the page`);
  }
  // A field has the room that the page gives it: iOS by itself makes a date wider.
  for (const el of on.querySelectorAll('input:not([type="checkbox"], [type="radio"], [type="file"]), select, textarea')) {
    if (!el.checkVisibility({ visibilityProperty: true, opacityProperty: true }) || el.closest('#report')) continue;
    const [r, room] = [el, el.parentElement].map((x) => x.getBoundingClientRect());
    if (r.width && room.width && (r.left < room.left - 1 || r.right > room.right + 1)) out.push(`${el.localName} ${el.dataset.bind || el.id || el.className}: ${Math.round(r.left)} to ${Math.round(r.right)}, its place ${Math.round(room.left)} to ${Math.round(room.right)}`);
  }
  for (const el of on.querySelectorAll('.card > *, .card .tscroll')) {
    const [r, card] = [el, el.parentElement.closest('.card')].map((x) => x.getBoundingClientRect());
    const more = el.clientHeight && el.scrollHeight - el.clientHeight; // a table without a row has no height
    if (el.matches('.tscroll') && more > 0 && more < 40) out.push(`${el.localName}.${el.className}: a table that moves up and down by ${more}`);
    if (r.width && (r.left < card.left - 1 || r.right > card.right + 1)) out.push(`${el.localName}.${el.className}: ${Math.round(r.left)} to ${Math.round(r.right)}, its card ${Math.round(card.left)} to ${Math.round(card.right)}`);
  }
  return out;
};

const STEPS = ['identity', 'features', 'areas', 'photos', 'comps', 'marketdata', 'sources', 'adjust', 'methods', 'result', 'checks', 'content', 'style', 'deliver'];
const step = (x) => window.__valesta.goStep(x);
const press = (x) => document.querySelector(`[data-action="${x}"]`).click(); // also from a menu that is closed
// [name, what opens it (in the page), with what]
const SCREENS = [
  ['home', () => window.__valesta.goHome()], ...[1, 2, 3].map((n) => [`quick-${n}`, (x) => window.__valesta.goQuick(x), n]), ['visit', () => window.__valesta.goVisit()],
  ...STEPS.map((x) => [x, step, x]),
  ['find', () => window.__valesta.openPalette()], ['menu', press, 'menu'], ['countries', () => { window.__valesta.goStep('identity'); document.querySelector('#tab-body [data-action="pop-country"]').click(); }], ['report', press, 'preview-full'], ['panel', press, 'ctx-toggle'], ['assistant', () => document.querySelector('#tb-ai').click()],
  ['privacy', press, 'privacy'], ['link', () => window.__valesta.phone.open()], ['support', press, 'support'], ['feedback', press, 'feedback'],
  ['paste', () => { window.__valesta.goQuick(1); document.querySelector('#tab-body [data-action="paste"]').click(); }], ['new', () => window.__valesta.goNew()],
];
// Closes what is on top of the screen, as the person does.
const clear = async () => {
  for (let i = 0; i < 4; i++) {
    const d = document.querySelector('dialog[open]');
    if (d) d.querySelector('.dlg-head button').click(); else document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await new Promise((r) => setTimeout(r, 40));
  }
};

// The movements have ended; one without an end, as a ring that turns, does not count.
const still = () => document.getAnimations().every((a) => a.playState !== 'running' || a.effect.getComputedTiming().endTime === Infinity);

// What the screen keeps folded is opened: how many parts there were.
const unfold = () => { const all = [...document.querySelectorAll('#main details:not([open]), dialog[open] details:not([open]), #ctx details:not([open])')].filter((x) => x.checkVisibility({ visibilityProperty: true })); all.forEach((x) => { x.open = true; }); return all.length; };
// see(name): what the test does on every screen, for example a picture.
async function walk(page, edges, see) {
  const found = [];
  for (const [i, [name, go, with_]] of SCREENS.entries()) {
    await page.evaluate(clear);
    await page.evaluate(go, with_);
    await new Promise((r) => setTimeout(r, 350));
    await page.waitForFunction(still);
    const id = `${String(i + 1).padStart(2, '0')}-${name}`;
    if (see) await see(id);
    let out = await page.evaluate(wrong, edges);
    if (out.length) { await new Promise((r) => setTimeout(r, 600)); out = await page.evaluate(wrong, edges); } // Safari moves its bars when it wants
    out.forEach((x) => found.push(`${id}: ${x}`));
    if (!await page.evaluate(unfold)) continue;
    await new Promise((r) => setTimeout(r, 100));
    await page.waitForFunction(still);
    (await page.evaluate(wrong, edges)).filter((x) => !out.includes(x)).forEach((x) => found.push(`${id}, unfolded: ${x}`));
  }
  await page.evaluate(clear);
  return found;
}

module.exports = { wrong, walk, SCREENS };
