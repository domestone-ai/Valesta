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
// out of the sides. For the page in Chrome (iphone.e2e.test.js) and for the real app in the simulator (ios.e2e.test.js).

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
  for (const el of on.querySelectorAll('.card > *, .card .tscroll')) {
    const [r, card] = [el, el.parentElement.closest('.card')].map((x) => x.getBoundingClientRect());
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
  }
  await page.evaluate(clear);
  return found;
}

module.exports = { wrong, walk, SCREENS };
