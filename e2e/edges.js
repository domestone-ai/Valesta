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
// out of the sides, a text out of its button or of its box, a number or a word broken on too many lines, a value of the program in
// the place of a text, a control without a name for a reading voice or too small for a finger, a field that makes iOS enlarge the
// page, goes over the one beside it, or has no room for its number or for the height of its letters.
// For the page in Chrome (iphone.e2e.test.js, sizes.e2e.test.js) and for the real app in the simulator (ios.e2e.test.js).

// In the page. edges: the room of the system on the four sides, as in CSS: top, right, bottom, left.
const wrong = ([top, right, bottom, left]) => {
  const out = [];
  const all = document.scrollingElement;
  if (all.scrollWidth > innerWidth + 1) out.push(`the page is ${all.scrollWidth} wide on a screen of ${innerWidth}`);
  // What moves up and down does not move to the sides too: something in it would be wider than the screen. A table does, in a box of its own.
  for (const el of document.querySelectorAll('.app *:not(#report *), dialog[open], dialog[open] *, #menu, #pop')) {
    if (el.scrollWidth <= el.clientWidth + 1 || !el.clientWidth || (el.scrollHeight <= el.clientHeight + 1 && el.clientHeight < 200) || el.matches('.tscroll, .pv-scroll, pre, :has(> table.edt)')) continue;
    if (/auto|scroll/.test(getComputedStyle(el).overflowX) && el.checkVisibility({ visibilityProperty: true })) out.push(`${el.localName}.${el.className || el.id}: what is in it is wider by ${el.scrollWidth - el.clientWidth}`);
  }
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
  // Out of sight on purpose: a bar shows what it has room for, the rest is in a line below that nobody sees.
  const away = (el) => {
    const r = el.getBoundingClientRect();
    for (let e = el.parentElement; e; e = e.parentElement) {
      const [{ overflowY }, c] = [getComputedStyle(e), e.getBoundingClientRect()];
      if (/auto|scroll/.test(overflowY)) return false; // a finger brings it in sight
      if (overflowY !== 'visible' && (r.top > c.bottom - 2 || r.bottom < c.top + 2)) return true;
    }
    return false;
  };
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
      if (!/[\p{L}\p{N}]/u.test(text.data)) [u, d] = [box.top, box.bottom]; // a sign alone («✕») comes from another font, whose lines are higher than what one sees
      const over = Math.max(cut, r - l < 2 ? 0 : Math.max(box.left - l, r - box.right, box.top - u, d - box.bottom));
      if (over > 1) out.push(`${el.localName} ${el.dataset.action || el.id || el.className}: «${text.data.trim().slice(0, 30)}» goes out of it by ${Math.round(over)}`);
    }
  }
  // A person reads words and numbers, never what a program writes when it has something else in its hands.
  const INNER = /\[object |\bundefined\b|\bNaN\b/;
  for (const el of on.querySelectorAll('input, select, textarea')) if (INNER.test(el.value)) out.push(`${el.localName} ${el.dataset.bind || el.id}: holds «${el.value.slice(0, 40)}»`);
  const inner = INNER.exec((on === document ? document.body : on).innerText);
  if (inner) out.push(`a value of the program: «${inner.input.slice(Math.max(0, inner.index - 40), inner.index + 40).trim()}»`);
  // A reading voice says what every control is: with words, not only with a number or a sign.
  for (const el of on.querySelectorAll('button, summary, a[href], input, select, textarea, [role="button"], [role="tab"], [role="listbox"]')) {
    if (!el.checkVisibility({ visibilityProperty: true }) || el.closest('#report, [aria-hidden="true"], [inert]')) continue;
    const by = (el.getAttribute('aria-labelledby') || '').split(/\s+/).map((id) => id && document.getElementById(id)).filter(Boolean).map((x) => x.getAttribute('aria-label') || x.textContent);
    const names = [el.getAttribute('aria-label'), ...by, ...[...el.labels || []].map((x) => { const c = x.cloneNode(true); c.querySelectorAll('select').forEach((y) => y.remove()); return x.innerText && c.textContent; }), el.matches('input, select, textarea, [role="listbox"]') ? '' : el.innerText, el.title, el.placeholder, ...[...el.querySelectorAll('img')].map((x) => x.alt)];
    if (!names.some((x) => /\p{L}/u.test(x || ''))) out.push(`${el.localName} ${el.dataset.action || el.dataset.bind || el.id || el.className}: no name for a reading voice (${names.filter(Boolean).join(' ').trim()})`);
  }
  // A finger finds every control: what answers, with the room that the style adds around it, is at least 32 dots high and wide.
  const FINGER = 32;
  if (matchMedia('(pointer: coarse)').matches) for (const el of on.querySelectorAll('button:enabled, summary, a[href], input[type="checkbox"], input[type="radio"]')) {
    if (!el.checkVisibility({ visibilityProperty: true, opacityProperty: true }) || el.closest('#report') || (el.localName === 'a' && getComputedStyle(el).display === 'inline') || away(el)) continue;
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
  // On an iPhone, not on an iPad, iOS enlarges the page around a field with letters smaller than 16 dots.
  if (matchMedia('(pointer: coarse)').matches) for (const el of on.querySelectorAll('input:not([type="checkbox"], [type="radio"], [type="range"], [type="file"], [type="color"]), select, textarea')) {
    const size = parseFloat(getComputedStyle(el).fontSize);
    if (size < 16 && Math.min(screen.width, screen.height) < 600 && el.checkVisibility({ visibilityProperty: true })) out.push(`${el.localName} ${el.dataset.bind || el.id || el.className}: letters of ${size}, iOS enlarges the page`);
  }
  // A field has the room that the page gives it: iOS by itself makes a date wider.
  for (const el of on.querySelectorAll('input:not([type="checkbox"], [type="radio"], [type="file"]), select, textarea')) {
    if (!el.checkVisibility({ visibilityProperty: true, opacityProperty: true }) || el.closest('#report')) continue;
    const [r, room] = [el, el.parentElement].map((x) => x.getBoundingClientRect());
    if (r.width && room.width && (r.left < room.left - 1 || r.right > room.right + 1)) out.push(`${el.localName} ${el.dataset.bind || el.id || el.className}: ${Math.round(r.left)} to ${Math.round(r.right)}, its place ${Math.round(room.left)} to ${Math.round(room.right)}`);
  }
  // A number is on one line (not the one of an address), a word on two at most, and what a number is measured in stands beside it.
  const words = document.createTreeWalker(on === document ? document.querySelector('.app') : on, NodeFilter.SHOW_TEXT);
  const forVoice = (e) => { for (; e && e !== document.body; e = e.parentElement) if (e.clientWidth < 3 && getComputedStyle(e).overflowX === 'hidden') return true; return false; }; // hidden for the eye only
  while (words.nextNode()) {
    const text = words.currentNode;
    const p = text.parentElement;
    if (!text.data.trim() || p.closest('a, svg, #report, .hm-rep, textarea, option') || !p.checkVisibility({ visibilityProperty: true, opacityProperty: true }) || forVoice(p)) continue;
    const range = document.createRange();
    const lines = (m) => { range.setStart(text, m.index + (text.data[m.index - 1] === '\u00ad' ? 1 : 0)); range.setEnd(text, m.index + m[0].length); return new Set([...range.getClientRects()].filter((r) => r.width > 1).map((r) => Math.round(r.top / 4))).size; };
    const say = (m, n) => out.push(`«${m[0]}» is on ${n} lines in ${p.localName}.${p.className || p.parentElement.className}`);
    for (const m of text.data.matchAll(/(?<![\w./-])\d[\d.,’'\u00a0\u202f]*\d(?![\w/-])/g)) if (lines(m) > 1) say(m, lines(m));
    for (const m of text.data.matchAll(/(?:\d[\u00a0\u202f])?(?:[€£]|(?<!\p{L})\p{Lu}{3}(?!\p{L}))\/\u2060?m²|\d[\u00a0\u202f](?:[€£]|\p{Lu}{3}(?!\p{L})|m²)/gu)) if (lines(m) > 1) say(m, lines(m));
    // After a slash Safari and Firefox can go to a new line, and Chrome does not: there a word joiner keeps «€/m²» whole (editor.js, whole).
    if (/\/[mм]²/.test(text.data) && getComputedStyle(p).whiteSpace !== 'nowrap') out.push(`«${text.data.trim().slice(0, 40)}» can be divided after its slash in ${p.localName}.${p.className || p.parentElement.className}`);
    const run = (m) => /\S*$/.exec(text.data.slice(0, m.index))[0].length + /^\S*/.exec(text.data.slice(m.index))[0].length; // what a browser with a dictionary counts: all that stands between two spaces
    for (const m of text.data.matchAll(/(?:(?!\p{Script=Han})\p{L}){2,}/gu)) if (lines(m) > (run(m) < (innerWidth < 360 ? 9 : 12) ? 1 : 2)) say(m, lines(m)); // a short word stays whole; Chinese goes to a new line after any sign
    // It is in its box, which is the nearest thing around it with a line or a colour of its own, and nothing cuts it but the dots.
    range.selectNodeContents(text);
    let { left, right, top: high, bottom: low } = range.getBoundingClientRect();
    if (right - left < 2) continue;
    // It is in its own place too, not over what stands beside it.
    let own = p;
    while (own !== on && /^(inline|contents)$/.test(getComputedStyle(own).display)) own = own.parentElement;
    const [place, look] = [own.getBoundingClientRect(), getComputedStyle(own)];
    if (place.width > 3 && look.overflowX === 'visible' && (place.left - left > 4 || right - place.right > 4)) out.push(`«${text.data.trim().slice(0, 30)}» is wider than its place, ${own.localName}.${own.className}, by ${Math.round(Math.max(place.left - left, right - place.right))}`);
    for (let e = p; e && e !== on; e = e.parentElement) {
      const s = getComputedStyle(e);
      if (s.display === 'inline' || s.display === 'contents') continue;
      const c = e.getBoundingClientRect();
      if (/auto|scroll/.test(s.overflowX) || s.webkitLineClamp > 0 || c.width < 3) break;
      if (s.overflowY !== 'visible' && (high > c.bottom - 2 || low < c.top + 2)) break; // hidden whole, where there is no room for it
      if (s.textOverflow === 'ellipsis') { [left, right] = [Math.max(left, c.left), Math.min(right, c.right)]; continue; } // shortened with dots, which must be in sight
      const lined = [s.borderLeftWidth, s.borderRightWidth].every((x) => parseFloat(x) > 0);
      if (!lined && s.overflowX === 'visible' && s.backgroundColor === 'rgba(0, 0, 0, 0)') continue;
      const ink = 0.12 * parseFloat(getComputedStyle(p).fontSize); // above and below the letters a line has some room
      const rolls = /auto|scroll/.test(s.overflowY); // a list that goes on under its edge
      const over = Math.max(c.left - left, right - c.right, ...(rolls ? [] : [c.top - high - ink, low - c.bottom - ink]));
      if (over > 1) out.push(`«${text.data.trim().slice(0, 30)}» goes out of ${e.localName}.${e.className} by ${Math.round(over)}`);
      break;
    }
  }
  // An icon stands at the height of the words beside it: of all of them, of one text or of one line.
  const letters = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--letters')) || 1;
  const middle = (r) => (r.top + r.bottom) / 2;
  for (const icon of on.querySelectorAll('svg.i')) {
    const box = icon.closest('button, a, summary, label, h2, h3, li, p') || icon.parentElement;
    if (box.closest('#report') || !icon.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
    if (getComputedStyle(icon.parentElement).position === 'absolute') continue; // a mark in the corner of a card
    const [i, range, lines, texts] = [icon.getBoundingClientRect(), document.createRange(), [], []];
    const all = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
    while (all.nextNode()) {
      if (!all.currentNode.data.trim() || forVoice(all.currentNode.parentElement)) continue;
      range.selectNodeContents(all.currentNode);
      lines.push(...[...range.getClientRects()].filter((r) => r.width > 1));
      texts.push(range.getBoundingClientRect());
    }
    if (!i.width || !lines.some((r) => (r.right < i.left + 2 || r.left > i.right - 2) && r.bottom > i.top && r.top < i.bottom)) continue; // over or under them
    const whole = { top: Math.min(...lines.map((r) => r.top)), bottom: Math.max(...lines.map((r) => r.bottom)) };
    const off = Math.min(...[whole, ...texts, ...lines].map((r) => Math.abs(middle(r) - middle(i))));
    if (off > 1.7 * letters) out.push(`${box.localName} ${box.dataset.action || box.id || box.className}: its icon is ${off.toFixed(1)} from the middle of its words`);
  }
  // A number that counts what a word names is not larger than the word.
  for (const n of on.querySelectorAll('.cnt, .sbadge')) {
    const [own, word] = [n, n.parentElement].map((x) => parseFloat(getComputedStyle(x).fontSize));
    if (own > word + 0.5 && !n.closest('#report') && n.checkVisibility({ visibilityProperty: true, opacityProperty: true })) out.push(`«${n.parentElement.innerText.trim().replace(/\s+/g, ' ')}»: the number is of ${own}, the word of ${word}`);
  }
  // A title, and the small line over it, never leave one number or one letter alone on their last line.
  for (const el of on.querySelectorAll('.kick, h1')) {
    const text = [...el.childNodes].reverse().find((n) => n.nodeType === 3 && n.data.trim());
    const m = text && /(\S+)(\s+)(\S{1,2})\s*$/.exec(text.data);
    if (!m || el.closest('#report') || !el.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
    const top = (from, to) => { const range = document.createRange(); range.setStart(text, from); range.setEnd(text, to); return range.getBoundingClientRect().bottom; };
    const last = m.index + m[1].length + m[2].length;
    if (top(last, last + m[3].length) > top(m.index, m.index + m[1].length) + 4) out.push(`${el.localName}.${el.className}: «${m[3]}» is alone on its last line`);
  }
  // Who works on a valuation reads which one it is.
  const title = on === document && document.querySelector('.crumbs b');
  if (title && title.checkVisibility({ visibilityProperty: true }) && title.scrollWidth > title.clientWidth + 1 && title.clientWidth < 110) out.push(`the title of the valuation has ${title.clientWidth} of ${title.scrollWidth}`);
  const pen = document.createElement('canvas').getContext('2d');
  for (const field of on.querySelectorAll('input:not([type="checkbox"], [type="radio"], [type="range"], [type="file"], [type="color"]), select')) {
    if (!field.checkVisibility({ visibilityProperty: true, opacityProperty: true }) || field.closest('#report')) continue;
    const s = getComputedStyle(field);
    const high = field.getBoundingClientRect().height - [s.paddingTop, s.paddingBottom, s.borderTopWidth, s.borderBottomWidth].reduce((n, x) => n + parseFloat(x), 0);
    if (high < parseFloat(s.fontSize) * 1.1) out.push(`${field.localName} ${field.dataset.bind || field.id || field.className}: letters of ${Math.round(parseFloat(s.fontSize))} in ${Math.round(high)}`);
    pen.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
    const frame = field.getBoundingClientRect(); // clientWidth of a field is with its padding in one engine, without it in another
    // What a field asks for is whole while the person is in it: there Safari cuts it without dots.
    if (field === document.activeElement && field.placeholder && !field.value && letters === 1) {
      const [asks, has] = [pen.measureText(field.placeholder).width, frame.width - [s.paddingLeft, s.paddingRight, s.borderLeftWidth, s.borderRightWidth].reduce((n, x) => n + parseFloat(x), 0)];
      if (asks > has + 1) out.push(`${field.dataset.bind || field.id || field.className}: «${field.placeholder}» needs ${Math.round(asks)}, its field has ${Math.round(has)}`);
    }
    if (!/^(?=.*\d)[\d.,\s/\u2212-]+$/.test(field.value) || field.matches('select, [type="date"]')) continue; // a number, also with spaces in it, or a month is whole; a text can go on
    // The digits of a table are all as wide as the widest, a little more than those of a canvas.
    const [need, room] = [pen.measureText(field.value.replace(/\d/g, '0')).width * (/tabular/.test(s.fontVariantNumeric) ? 1.04 : 1) + (parseFloat(s.letterSpacing) || 0) * field.value.length, frame.width - [s.paddingLeft, s.paddingRight, s.borderLeftWidth, s.borderRightWidth].reduce((n, x) => n + parseFloat(x), 0)];
    if (need > room + 1) out.push(`${field.dataset.bind}: «${field.value}» needs ${Math.round(need)}, its field has ${Math.round(room)}`);
    const em = field.parentElement.querySelector('.unit > em');
    if (!em || s.textAlign === 'right' || !em.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
    const over = frame.left + parseFloat(s.paddingLeft) + Math.min(need, room) - em.getBoundingClientRect().left;
    if (over > 1) out.push(`${field.dataset.bind}: «${em.textContent}» is over «${field.value}» by ${Math.round(over)}`);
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
  // What is closed until somebody opens it: the room with the longest measure, the list of the types, the sections of the style, the checks in the panel.
  ['room', () => { window.__valesta.goVisit(); const size = (x) => document.querySelector(`.vs-item[data-id="${x.id}"] .vs-n`).innerText.length; const long = [...window.__valesta.state.subject.rooms].sort((a, b) => size(b) - size(a))[0]; const b = long && document.querySelector(`.vs-item[data-id="${long.id}"] .vs-open[aria-expanded="false"]`); if (b) b.click(); }],
  ['types', () => { window.__valesta.goQuick(1); if (!document.getElementById('q-find')) document.querySelector('#tab-body [data-action="q-types"]').click(); }],
  ...STEPS.map((x) => [x, step, x]),
  ...['model', 'brand', 'cover', 'type', 'pages', 'profile'].map((k) => [`style-${k}`, (x) => { window.__valesta.goStep('style'); document.querySelector(`[data-action="st-sec"][data-key="${x}"]`).click(); }, k]),
  ['issues', () => { window.__valesta.goStep('deliver'); document.querySelector('.ctx-tabs [data-ctx="issues"]').click(); }],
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
const drawn = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); // what has just changed begins to move only now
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
    await page.evaluate(drawn);
    await page.waitForFunction(still);
    const id = `${String(i + 1).padStart(2, '0')}-${name}`;
    if (see) await see(id);
    let out = await page.evaluate(wrong, edges);
    if (out.length) { await new Promise((r) => setTimeout(r, 600)); out = await page.evaluate(wrong, edges); } // Safari moves its bars when it wants
    out.forEach((x) => found.push(`${id}: ${x}`));
    if (!await page.evaluate(unfold)) continue;
    await new Promise((r) => setTimeout(r, 100));
    await page.evaluate(drawn);
    await page.waitForFunction(still);
    (await page.evaluate(wrong, edges)).filter((x) => !out.includes(x)).forEach((x) => found.push(`${id}, unfolded: ${x}`));
  }
  await page.evaluate(clear);
  return found;
}

// The room of the system on the four sides, as in CSS: top, right, bottom, left. p: the app of link-kit.js.
async function room(p, [top, right, bottom, left]) {
  const chrome = await p.context.newCDPSession(p.page);
  await chrome.send('Emulation.setSafeAreaInsetsOverride', { insets: { top, topMax: top, right, rightMax: right, bottom, bottomMax: bottom, left, leftMax: left } });
}

// In the page: the example in the language of the interface, as the button of the first screen opens it.
const openExample = () => { const b = document.createElement('button'); b.dataset.action = 'home-demo'; document.body.append(b); b.click(); b.remove(); };

// For addInitScript: what iOS tells a page about its letters. Its text style "body" is 17 px when they have the usual size; window.__body()
// changes it, as the person does in the settings. Chrome on a phone enlarges the letters of a page as WebKit on an iPhone does.
const appleLetters = (size) => {
  const was = CSS.supports.bind(CSS);
  CSS.supports = (...x) => /touch-callout|apple-system-body/.test(x.join(' ')) || was(...x);
  const sheet = new CSSStyleSheet();
  window.__body = (px) => sheet.replaceSync(`.letters-ios { font: ${px}px/1 sans-serif !important; }`);
  window.__body(size);
  document.adoptedStyleSheets = [sheet];
  if (was('-webkit-text-size-adjust', '150%')) return;
  // WebKit takes the percentage only on the devices of Apple. On Linux and on Windows the sizes of the style sheet are multiplied, as larger()
  // does (page-kit.js); those of the report are in another style sheet.
  const set = CSSStyleDeclaration.prototype.setProperty;
  let plain = '';
  CSSStyleDeclaration.prototype.setProperty = function (name, value, ...x) {
    if (name !== '-webkit-text-size-adjust') return set.call(this, name, value, ...x);
    const css = document.getElementById('css-app');
    plain = plain || css.textContent;
    const k = parseFloat(value) / 100;
    css.textContent = plain.replace(/\b(font|font-size|line-height):([^;{}]*)/g, (rule, what, v) => `${what}:${v.replace(/([\d.]+)(px|vw|cqw|cqi)\b/g, (y, n, unit) => `${n * k}${unit}`)}`);
    return undefined;
  };
};

module.exports = { wrong, walk, room, SCREENS, openExample, appleLetters };
