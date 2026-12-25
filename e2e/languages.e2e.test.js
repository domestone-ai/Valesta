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
// Every screen in its place, in every language: the app never leaves the window, and no word is cut, out of its button or over
// another one, on a phone and on a computer. Run: node --test e2e/   (after a build: python -I build.py)
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { PHONE, COMPUTER, address, serve, visitor, first, ready, is, soon, larger } = require('./page-kit.js');
const I18N = require('../src/js/i18n.js');

const STEPS = ['identity', 'features', 'areas', 'photos', 'comps', 'marketdata', 'sources', 'adjust', 'methods', 'result', 'checks', 'content', 'style', 'deliver'];
const SCREENS = ['quick 1', 'quick 2', 'quick 3', 'visit', ...STEPS.map((s) => `step ${s}`)];
const SMALL = { ...PHONE, viewport: { width: 360, height: 740 } };
// The example, with no movement on the screen.
async function example(t, o) {
  const page = await first(t, { reducedMotion: 'reduce', ...o });
  await page.click('[data-action="home-demo"]');
  await is(page, 'quick 3');
  return page;
}
// One screen of the example, with everything that can be opened in it open.
async function show(page, where) {
  const [kind, key] = where.split(' ');
  await page.evaluate(([k, x]) => { const v = window.__valesta; if (k === 'quick') v.goQuick(Number(x)); else if (k === 'visit') v.goVisit(); else v.goStep(x); }, [kind, key]);
  await soon(page, () => !document.querySelector('.entering'));
  await page.evaluate(async () => {
    document.querySelectorAll('#tab-body details').forEach((d) => { d.open = true; });
    for (let i = 0; i < 2; i++) await new Promise((ok) => requestAnimationFrame(ok)); // their content is drawn a moment later
  });
}

// ---------- the app and its window ----------
for (const [name, o] of [['a phone', SMALL], ['a small laptop', { viewport: { width: 1100, height: 760 } }], ['a computer', COMPUTER]]) {
  test(`languages: on ${name} the app fills the window and never leaves it, also at the end of a page`, async (t) => {
    const page = await example(t, o);
    const { width, height } = o.viewport;
    const longer = [];
    for (const where of SCREENS) {
      await show(page, where);
      const more = await page.evaluate(() => document.documentElement.scrollHeight - document.documentElement.clientHeight);
      if (more > 0) longer.push(`${where}: ${more} px`);
    }
    assert.deepEqual(longer, [], 'a part that is not seen makes the page longer than the window');
    await show(page, 'step checks');
    await page.evaluate(() => { const m = document.getElementById('main'); m.scrollTop = m.scrollHeight; });
    await page.mouse.move(width / 2, height / 2);
    if (process.env.VALESTA_ENGINE !== 'Safari' || !o.isMobile) await page.mouse.wheel(0, 3000); // the WebKit of the tests has no wheel on a phone
    await page.waitForTimeout(300);
    assert.equal(await page.evaluate(() => Math.round(document.querySelector('header').getBoundingClientRect().top)), 0, 'the bar of the app is still at the top');
  });
}

// ---------- the numbers in the fields ----------
test('languages: the fields write and read their numbers as the language does', async (t) => {
  for (const [locale, start, typed] of [['en-GB', '0.94', '1,250'], ['it-IT', '0,95', '1.250']]) {
    const page = await example(t, { ...COMPUTER, locale });
    await show(page, 'step result');
    assert.equal(await page.inputValue('[data-bind="settings.negotiationDefault"]'), start, locale);
    await show(page, 'step areas');
    const area = page.locator('.main [data-bind="subject.areaBuilt"]').first();
    await area.fill(typed);
    await area.press('Tab');
    assert.equal(await page.evaluate(() => window.__valesta.state.subject.areaBuilt), 1250, `${locale}: ${typed} m² are one thousand two hundred and fifty`);
  }
});

// ---------- the words on the screen ----------
// What a person sees as wrong: a page wider than the window, a word that is cut or comes out of its box, a choice that does not
// show its whole name, a number that is not whole in its field, a value of the program in the place of a text, two controls on the
// same place. Cut with dots only what the person has written (the title of a valuation, the place of a comparable) and the kind of
// property in the bar at the top, which has its whole name as a title.
const wrong = (own) => {
  const out = new Set();
  const W = window.innerWidth;
  const style = (e) => getComputedStyle(e);
  const seen = (e) => e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
  const heard = (e) => { for (let a = e; a; a = a.parentElement) if (style(a).clip !== 'auto') return true; return false; }; // only for a screen reader
  const name = (e) => e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + [...e.classList].slice(0, 2).map((c) => '.' + c).join('');
  const layer = document.querySelector('dialog[open]') || document.body;
  for (const e of [document.documentElement, document.querySelector('.main'), layer]) if (seen(e) && e.scrollWidth > e.clientWidth + 1) out.add('wider than the window: ' + name(e) + ' ' + (e.scrollWidth - e.clientWidth) + ' px');
  const texts = document.createTreeWalker(layer, NodeFilter.SHOW_TEXT);
  for (let n = texts.nextNode(); n; n = texts.nextNode()) {
    const p = n.parentElement;
    const word = n.data.trim().slice(0, 60);
    if (!word || p.closest('script, style, svg, select, .report, .page, .mv, .cv, [aria-hidden="true"], [inert]') || p.closest(own) || !seen(p) || heard(p)) continue;
    const r = document.createRange();
    r.selectNodeContents(n);
    const b = r.getBoundingClientRect();
    if (!b.width || b.left >= W || b.right <= 0) continue;
    let cut = ''; // the box that cuts it
    let away = false; // not on the screen at all: under the line of the bar at the top, or in a closed part
    let strip = false; // a row that a finger moves to the side
    for (let a = p; a; a = a.parentElement) {
      const c = style(a);
      const q = a.getBoundingClientRect();
      if (/hidden|clip/.test(c.overflowY) && (b.top >= q.bottom - 1 || b.bottom <= q.top + 1)) { away = true; break; }
      if (!cut && /hidden|clip/.test(c.overflowX) && (b.right > q.right + 1 || b.left < q.left - 1)) cut = name(a);
      if (!cut && /hidden|clip/.test(c.overflowY) && (b.bottom > q.bottom + 1.5 || b.top < q.top - 1.5)) cut = name(a);
      if (/auto|scroll/.test(c.overflowX) && a.scrollWidth > a.clientWidth + 1 && !a.matches('.main')) strip = true;
      if (/auto|scroll/.test(c.overflowX + c.overflowY)) break;
    }
    if (away) continue;
    if (cut) { out.add('cut: ' + cut + ' «' + word + '»'); continue; }
    // A browser with the dictionary of the language also divides the words that have room in the next line. This one may have no dictionary.
    if (style(p).hyphens === 'auto') out.add('left to the browser to divide: ' + name(p.closest('button, label') || p) + ' «' + word + '»');
    // A word that goes on in the next line without a hyphen (a Chinese text goes to a new line anywhere).
    if (r.getClientRects().length > 1 && !p.closest('pre, code')) {
      for (const m of n.data.matchAll(/[\p{L}\p{M}\u00ad]{4,}/gu)) {
        if (/[\u2e80-\u9fff]/.test(m[0])) continue;
        let line = null;
        for (let i = 0; i < m[0].length; i++) {
          r.setStart(n, m.index + i);
          r.setEnd(n, m.index + i + 1);
          const q = [...r.getClientRects()].pop();
          if (!q || m[0][i] === '\u00ad') continue;
          if (line != null && q.top > line + 4 && m[0][i - 1] !== '\u00ad') out.add('broken: ' + name(p.closest('button, label') || p) + ' «' + m[0].slice(0, i) + '|' + m[0].slice(i) + '»');
          line = q.top;
        }
      }
    }
    const box = p.closest('button, .btn, .chip, .pill, summary, th, td, label, .sbadge');
    const q = box && style(box).display !== 'inline' && box.getBoundingClientRect();
    if (q && (b.right > q.right + 1 || b.left < q.left - 1)) out.add('out of its box: ' + name(box) + ' «' + word + '»');
    else if (!strip && (b.right > W + 1 || b.left < -1)) out.add('out of the window: ' + name(p) + ' «' + word + '»');
  }
  // Words and numbers, never what a program writes when it has something else in its hands: in the fields and on the page.
  const INNER = /\[object |\bundefined\b|\bNaN\b/;
  for (const e of layer.querySelectorAll('input, select, textarea')) if (INNER.test(e.value)) out.add('a value of the program: ' + (e.dataset.bind || name(e)) + ' «' + e.value.slice(0, 40) + '»');
  const inner = INNER.exec((layer === document.body ? document.querySelector('.app') : layer).innerText);
  if (inner) out.add('a value of the program: «' + inner.input.slice(Math.max(0, inner.index - 40), inner.index + 40).trim() + '»');
  for (const e of layer.querySelectorAll('select')) {
    if (!e.options.length || !seen(e) || !e.clientWidth) continue;
    const one = e.cloneNode(true); // as wide as its longest choice needs
    ['id', 'name', 'data-bind'].forEach((a) => one.removeAttribute(a));
    const c = style(e);
    one.style.cssText = 'position:absolute;visibility:hidden;width:auto;min-width:0;max-width:none;font:' + c.font + ';padding:' + c.padding;
    e.after(one);
    if (one.offsetWidth > e.offsetWidth + 1 && !(e.dataset.bind || '').startsWith('settings.')) {
      const long = [...e.options].map((o) => o.text).filter((text) => { one.replaceChildren(new Option(text)); return one.offsetWidth > e.offsetWidth + 1; });
      if (long.length) out.add('cut: ' + (e.dataset.bind || name(e)).replace(/\.\d+\./, '.*.') + ' «' + long.join('», «') + '»');
    }
    one.remove();
  }
  const ruler = document.body.appendChild(document.createElement('span'));
  ruler.style.cssText = 'position:absolute;visibility:hidden;white-space:pre';
  for (const e of layer.querySelectorAll('input:is([data-kind="int"], [data-kind="num"], [data-kind="amount"], [data-kind="pct"])')) {
    if (!e.value || !seen(e)) continue;
    const c = style(e);
    ['fontFamily', 'fontSize', 'fontWeight', 'fontVariantNumeric'].forEach((k) => { ruler.style[k] = c[k]; });
    ruler.textContent = e.value;
    const room = ['paddingLeft', 'paddingRight', 'borderLeftWidth', 'borderRightWidth'].reduce((w, k) => w - parseFloat(c[k]), e.offsetWidth);
    if (ruler.getBoundingClientRect().width > room) out.add('cut: ' + e.dataset.bind + ' «' + e.value + '»');
  }
  // A date with its button: as wide as its ten signs, the air between them (6 px) and the button (16 px).
  for (const e of layer.querySelectorAll('input[type="date"]')) {
    if (!e.value || !seen(e)) continue;
    const c = style(e);
    ['fontFamily', 'fontSize', 'fontWeight', 'fontVariantNumeric', 'letterSpacing'].forEach((k) => { ruler.style[k] = c[k]; });
    ruler.textContent = new Date(e.value).toLocaleDateString('en-GB');
    const room = ['paddingLeft', 'paddingRight', 'borderLeftWidth', 'borderRightWidth'].reduce((w, k) => w - parseFloat(c[k]), e.offsetWidth);
    if (ruler.getBoundingClientRect().width + 22 > room) out.add('cut: ' + (e.dataset.bind || name(e)) + ' «' + ruler.textContent + '»');
  }
  ruler.remove();
  const zone = (e) => e.closest('.menu, dialog, .ctx, .side-checks, .vside, header, .q-bar, .step-nav, .bottomnav, .toast, .main');
  const hands = [...layer.querySelectorAll('button, a[href], select, input:not([type="hidden"])')].filter((e) => seen(e) && !heard(e) && !e.closest('.mv, .report, .page, [inert]'))
    .map((e) => [e, e.getBoundingClientRect(), zone(e)]).filter(([, r]) => r.width > 3 && r.height > 3 && r.left < W && r.right > 0);
  hands.forEach(([x, a, in1], i) => hands.slice(i + 1).forEach(([y, b, in2]) => {
    if (in1 !== in2 || x.contains(y) || y.contains(x)) return;
    if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1.5 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1.5) out.add('one over the other: ' + name(x) + ' «' + x.textContent.trim().slice(0, 30) + '» and ' + name(y) + ' «' + y.textContent.trim().slice(0, 30) + '»');
  }));
  return [...out];
};
const OWN = '.crumbs, #chips .c-type .lbl, .comp-t';
const OPEN = { menu: '[data-action="menu"]', privacy: '[data-action="privacy"]', paste: '[data-action="paste"]', phone: '[data-action="phone"]', assistant: '#tb-ai' };
// The languages with the longest words. VALESTA_LANGS=1: all of them, and more windows (before a release, some minutes).
const ALL = !!process.env.VALESTA_LANGS;
const LANGS = ALL ? I18N.LANGS : ['de', 'nl', 'fr', 'ro', 'ru', 'it']; // Italian: its example has the certificates, with their dates
const size = (width, height) => ({ viewport: { width, height } });
const touch = (width, height) => ({ ...PHONE, ...size(width, height) });
const WINDOWS = { 'a phone': SMALL, 'a computer': COMPUTER, 'a laptop': size(1440, 900), ...(ALL ? { 'the narrow screen of a phone that folds': touch(344, 700), 'a tablet': touch(768, 1024), 'a tablet on its side': touch(1180, 820), 'a small laptop': size(1100, 760), 'a low screen': size(1280, 720), 'a larger laptop': size(1536, 864), 'a large screen': size(1920, 1080) } : {}) };
for (const lang of LANGS) {
  for (const [name, o] of Object.entries(WINDOWS)) {
    test(`languages: ${lang} on ${name}, every word is whole and in its place`, async (t) => {
      const page = await visitor(t, { reducedMotion: 'reduce', ...o });
      await page.addInitScript((l) => { if (!localStorage.getItem('valesta-ui-lang')) localStorage.setItem('valesta-ui-lang', l); }, lang);
      await page.goto(address());
      await ready(page);
      const found = [];
      const look = async (where) => { for (const x of await page.evaluate(wrong, OWN)) found.push(`${where}: ${x}`); };
      assert.match(await page.evaluate(() => document.documentElement.lang), new RegExp(`^${lang}`));
      await look('home');
      await page.click('.hm-hero [data-action="new"]');
      await is(page, 'quick 1');
      for (const n of [1, 2, 3]) { await show(page, `quick ${n}`); await look(`new ${n}`); }
      await page.evaluate(() => window.__valesta.goHome());
      await is(page, 'home');
      await look('home again');
      await page.locator('[data-action="home-demo"]').filter({ visible: true }).first().click();
      await is(page, 'quick 3');
      for (const where of SCREENS) { await show(page, where); await look(where); }
      for (const [what, button] of Object.entries(OPEN)) {
        await show(page, 'quick 1');
        const there = page.locator(button).filter({ visible: true }).first();
        if (!await there.count()) await page.locator(OPEN.menu).filter({ visible: true }).first().click(); // what is not on the screen is in the menu
        await there.click();
        await page.waitForTimeout(80);
        await look(what);
        if (what === 'assistant') break;
        await page.keyboard.press('Escape');
        await soon(page, () => !document.querySelector('dialog[open], .menu.open'));
      }
      assert.deepEqual([...new Set(found)], []);
    });
  }
}

// ---------- the column of the steps ----------
// Beside the name of a step stand the sign of what an AI proposes and a number: where they leave no room for a whole word, they
// go under the name. On a tablet the column comes in from the side; there with letters twice as large.
const propose = (n) => {
  const s = window.__valesta.state;
  const before = JSON.parse(JSON.stringify({ ...s, photos: [] }));
  if (!n) { // something in each step, and an address and an area that are not there any more
    s.subject.propertyType.code = 'RES.VILLA';
    s.subject.address = '';
    s.subject.areaBuilt = null;
    s.market.cityAvg += 100;
    s.market.references = [];
    s.factors[0].delta += 0.01;
    s.settings.negotiationDefault = 0.9;
    s.checks[0].note = 'x';
  }
  s.comparables[0].price += 1000;
  for (let i = 0; i < n; i++) s.comparables.push({ ...structuredClone(s.comparables[i]), id: `T${i}` });
  window.Valesta.aiProposal({ before, request: 'Test' });
};
const rows = (l) => l.map((b) => {
  b.classList.add('on'); // each one as the step on the screen: its name is bold
  const box = b.getBoundingClientRect();
  const [icon, words, ...marks] = [b.querySelector('svg'), b.querySelector('.step-l'), ...b.querySelectorAll('.sbadge')].map((e) => e.getBoundingClientRect());
  const middle = (r) => (r.top + r.bottom) / 2;
  const bad = [];
  if (words.left < icon.right || Math.abs(middle(icon) - middle(words)) > 1) bad.push('the icon is not beside the name');
  if (marks.some((m) => m.left < box.left || m.bottom > box.bottom || Math.abs(middle(m) - middle(marks[0])) > 1)) bad.push('the marks are not on one line of the button');
  if (marks.length && Math.abs(box.right - parseFloat(getComputedStyle(b).paddingRight) - marks[marks.length - 1].right) > 1) bad.push('the last mark is not under the others');
  if (marks.some((m) => m.left < words.right - 1 && m.top < words.bottom - 1)) bad.push('a mark is over the name');
  const heard = b.cloneNode(true); // what a screen reader says
  heard.querySelectorAll('[aria-hidden="true"]').forEach((e) => e.remove());
  if (b.querySelector('.ai') && !heard.textContent.includes(window.Valesta.t('aiqToReview'))) bad.push('the sign of the AI has no words');
  return [b.dataset.step, [...b.querySelectorAll('.sbadge')].map((e) => e.firstChild.textContent).join(' '), bad.join(', ')];
});
for (const [name, o, k] of [['a computer', size(1440, 900), 1], ['a tablet with letters at 200 %', touch(820, 1180), 2]]) {
  test(`languages: on ${name} the name of a step stays whole beside the sign of the AI and its number`, async (t) => {
    if (k > 1) serve(t, 'index.html', larger(k));
    const page = await example(t, o);
    await show(page, 'step comps');
    const found = [];
    for (const [more, count] of [[0, '✦ 7/8'], [4, '✦ 11/12']]) {
      await page.evaluate(propose, more);
      if (k > 1) await page.click('.strip-nav');
      for (const lang of I18N.LANGS) {
        await page.evaluate((l) => window.__valesta.setUiLang(l), lang);
        assert.ok(await page.isVisible('#side .step[data-step="comps"]'), 'the column is on the screen');
        const all = await page.$$eval('#side .step[data-step]', rows);
        assert.equal(all.find(([step]) => step === 'comps')[1], count, lang);
        assert.ok(all.filter(([, marks]) => /^✦ \d/.test(marks)).length > 2, `${lang}: ${all.map((x) => x.join(' ')).join(', ')}`);
        for (const [step, , bad] of all) if (bad) found.push(`${lang} ${step} ${count}: ${bad}`);
        for (const x of await page.evaluate(wrong, OWN)) {
          const long = k > 1 && (/^left/.test(x) || /«[^»]{13,}»/.test(x)); // with large letters a browser may divide a word of twelve letters, with a hyphen
          if (/button\.step\b/.test(x) && !long) found.push(`${lang} ${count}: ${x}`);
        }
      }
      if (k > 1) await page.keyboard.press('Escape');
    }
    assert.deepEqual(found, []);
  });
}
