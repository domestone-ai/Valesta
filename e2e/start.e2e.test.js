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
// The start of the app and the short path: the first visit, the example, a value and its report in three screens, the list of
// the valuations. On a computer and on a phone.
// Run: node --test e2e/   (after a build: python -I build.py)
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { DIST, COMPUTER, PHONE, COMPS, address, visitor, first, ready, is, state, kept, soon, next, put, overflow, property, comparables } = require('./page-kit.js');

for (const [where, screen] of [['computer', COMPUTER], ['phone', PHONE]]) {
  test(`first visit on a ${where}: what Valesta is, two ways to begin and the notice; no window on top, nothing kept`, async (t) => {
    const page = await first(t, screen);
    await is(page, 'home');
    assert.equal(await page.locator('#dlg[open]').count(), 0, 'no window opens by itself');
    assert.match(await page.innerText('.hm-hero [data-action="new"]'), /Prova con il tuo immobile/);
    assert.match(await page.innerText('.hm-hero [data-action="home-demo"]'), /Guarda l’esempio/);
    assert.ok(await page.isVisible('.hm-hero [data-action="new"]'));
    const text = await page.innerText('#tab-body');
    assert.match(text, /Valesta è uno strumento di supporto e non sostituisce il valutatore immobiliare\. Spetta al valutatore verificare, rettificare o correggere/);
    assert.match(text, /i servizi esterni sono spenti/i);
    assert.equal(await page.locator('#home-list').count(), 0, 'no empty list');
    assert.equal(await page.isVisible('#side'), false);
    assert.ok(await overflow(page) <= 0, 'nothing wider than the screen');
    const main = await page.evaluate(() => { const r = document.querySelector('.hm-hero [data-action="new"]').getBoundingClientRect(); return r.bottom <= innerHeight; });
    assert.ok(main, 'the first button is on the screen without scrolling');
    assert.deepEqual(await kept(page), [], 'the example is not kept as a valuation of the person');
  });

  test(`short path on a ${where}: nine data in three screens give the value and the report`, async (t) => {
    const page = await first(t, screen);
    await page.click('.hm-hero [data-action="new"]');
    await is(page, 'quick 1');
    assert.equal(await page.isVisible('#side'), false, 'no steps beside it');
    assert.equal(await page.inputValue('#q-country'), 'IT', 'the country of the person, not that of the example');
    await property(page);
    await next(page);
    await is(page, 'quick 2');
    await comparables(page);
    await soon(page, () => /3 confronti/.test(document.querySelector('.q-bar').textContent) && /€/.test(document.querySelector('.q-bar').innerText));
    assert.ok(await overflow(page) <= 0, 'nothing wider than the screen');
    await next(page);
    await is(page, 'quick 3');
    const total = await page.evaluate(() => window.__valesta.result.total);
    assert.ok(total > 150000 && total < 260000, String(total));
    const digits = (x) => x.replace(/\D/g, '');
    assert.ok(digits(await page.innerText('.q-value')).startsWith(String(total)), await page.innerText('.q-value'));
    assert.match(await page.innerText('#tab-body'), /Valesta è uno strumento di supporto/);
    await page.click('#tab-body [data-action="print"]');
    // In the browser of an Android phone, or of an iPhone, Valesta says first what to choose in the print window.
    if (await page.evaluate(() => window.ValestaMobile.android() || window.ValestaMobile.apple())) await page.click('#dlg [data-v="go"]');
    await soon(page, () => !!window.__printed);
    assert.match(await page.evaluate(() => window.__printed), /Via dei Tigli 4/);
    const pages = await page.locator('#report .page').count();
    assert.ok(pages > 10, String(pages));
    if (!process.env.VALESTA_ENGINE) { // the paper of the other browsers: print.e2e.test.js
      const pdf = (await page.pdf({ preferCSSPageSize: true, printBackground: true })).toString('latin1');
      assert.equal(pdf.match(/\/Type\s*\/Page[^s]/g).length, pages, 'every page is on paper, with the panel of the report closed too');
    }
    assert.deepEqual(await kept(page), ['Via dei Tigli 4']);
  });
}

test('the two pages of the example stay in their place on the first screen, at every width', async (t) => {
  for (const width of [1440, 1180, 820, 384]) {
    const page = await first(t, width > 760 ? { viewport: { width, height: 900 } } : PHONE);
    await page.waitForSelector('.hm-pg .page');
    const [place, ...pages] = await page.$$eval('.hm-pic, .hm-pg .page', (l) => l.map((x) => { const r = x.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }));
    assert.equal(pages.length, 2);
    const turned = 12; // a page is turned by two degrees: its corners pass the edge by a few points
    for (const p of pages) assert.ok(p[0] > place[0] - turned && p[1] > place[1] - turned && p[2] < place[2] + turned && p[3] < place[3] + turned, `${width}: ${p.map(Math.round)} in ${place.map(Math.round)}`);
    assert.ok(pages[0][2] - pages[0][0] > 200, `${width}: a page is large enough to be seen`);
  }
});

// When the screen is written again its two pages went away, and came back a moment later. The single file is as the apps: not on the web.
test('the first screen is written once when Valesta opens; when it is written again, its two pages do not go away', async (t) => {
  const page = await visitor(t, PHONE);
  await page.addInitScript(() => {
    window.__times = 0;
    const has = (n) => n.nodeType === 1 && (n.matches('.hm-hero') || !!n.querySelector('.hm-hero'));
    new MutationObserver((l) => { for (const m of l) window.__times += [...m.addedNodes].filter(has).length; }).observe(document, { childList: true, subtree: true });
  });
  await page.goto(pathToFileURL(path.join(DIST, '..', 'Valesta.html')).href);
  await page.waitForSelector('.hm-pg .page');
  await page.waitForTimeout(500);
  assert.equal(await page.evaluate(() => window.__times), 1);
  assert.equal(await page.evaluate(() => { window.__valesta.goHome(); return document.querySelectorAll('.hm-pg .page').length; }), 2);
});

test('the example is in the country of the language, opens on its value and says that it is invented', async (t) => {
  const page = await first(t);
  await page.click('.hm-hero [data-action="home-demo"]');
  await is(page, 'quick 3');
  assert.equal((await state(page)).subject.municipality, 'Modena');
  assert.ok(await page.evaluate(() => window.__valesta.result.comps.filter((c) => c.include).length) >= 5);
  assert.match(await page.innerText('.demo-bar'), /esempio inventato/i);
  await page.click('.demo-bar [data-action="new"]');
  await is(page, 'quick 1');
  const s = await state(page);
  assert.deepEqual([s.subject.address, s.subject.municipality, s.comparables.length, s.market.source, s.meta.advisor.name], ['', '', 0, '', '']);
  const en = await first(t, { locale: 'en-GB' });
  await en.click('.hm-hero [data-action="home-demo"]');
  await is(en, 'quick 3');
  assert.equal((await state(en)).subject.municipality, 'Castelldefels');
});

test('the icons of the header are in the middle of their buttons; on a phone the names of the buttons stay on one line', async (t) => {
  const page = await first(t);
  await page.click('.hm-hero [data-action="home-demo"]');
  await is(page, 'quick 3');
  const off = () => page.$$eval('.top > button, .top .lay-seg button', (all) => all.filter((b) => b.offsetWidth).map((b) => {
    const [a, i] = [b, b.querySelector('svg')].map((x) => x && x.getBoundingClientRect());
    return [b.id || b.dataset.layoutMode, i ? Math.round(a.top + a.height / 2 - i.top - i.height / 2) : 'no icon'];
  }).filter(([, d]) => d));
  assert.deepEqual(await off(), []);
  await page.evaluate(() => window.__valesta.goStep('adjust'));
  await page.waitForSelector('#tb-export');
  assert.deepEqual(await off(), [], 'with all the steps');
  for (const locale of ['it-IT', 'en-GB', 'es-ES', 'de-DE']) {
    const phone = await first(t, { ...PHONE, viewport: { width: 390, height: 800 }, locale });
    const broken = (q) => phone.$$eval(q, (all) => all.filter((b) => b.offsetWidth).filter((b) => {
      const words = document.createRange();
      words.selectNodeContents(b.querySelector('span') || b.lastChild);
      return new Set(Array.from(words.getClientRects(), (r) => Math.round(r.top))).size !== 1;
    }).map((b) => b.innerText));
    await phone.click('.hm-hero [data-action="home-demo"]');
    await is(phone, 'quick 3');
    assert.deepEqual(await broken('.q-bar .btn-primary'), [], locale);
    await phone.evaluate(() => window.__valesta.goVisit());
    await phone.click('.vs-item [data-action="vs-open"]');
    assert.equal(await phone.locator('.vs-item.open .vs-acts .btn').count(), 2);
    assert.deepEqual(await broken('.vs-item.open .vs-acts .btn'), [], locale);
  }
});

test('a new valuation with nothing written is not kept; with one word it is', async (t) => {
  const page = await first(t);
  await page.click('.hm-hero [data-action="new"]');
  await page.evaluate(() => window.__valesta.goHome());
  await page.waitForSelector('.hm-hero');
  assert.deepEqual(await kept(page), []);
  await page.click('.hm-hero [data-action="new"]');
  await put(page, 'subject.address', 'Via Nuova 1');
  await page.evaluate(() => window.__valesta.goHome());
  await page.waitForSelector('#home-list [data-id]');
  assert.deepEqual(await kept(page), ['Via Nuova 1']);
  assert.equal(await page.locator('.hm-hero').count(), 0, 'the introduction leaves the place to the work');
});

test('the page loaded again shows the same screen with its data; a new start shows the list', async (t) => {
  const page = await first(t);
  const again = async () => { await page.waitForTimeout(900); await page.reload(); await ready(page); };
  await page.click('.hm-hero [data-action="new"]');
  await property(page);
  await next(page);
  await put(page, 'comparables.0.price', 205000);
  await again();
  await is(page, 'quick 2');
  assert.equal(await page.inputValue('[data-bind="comparables.0.price"]'), '205.000');
  await page.evaluate(() => window.__valesta.goStep('photos'));
  await again();
  await is(page, 'step photos');
  await page.goBack({ waitUntil: 'commit' }).catch(() => null);
  await soon(page, () => window.__valesta.screen === 'quick');
  const other = await page.context().newPage();
  await other.goto(address());
  await ready(other);
  await is(other, 'home');
  assert.match(await other.innerText('#home-list li:first-child'), /Via dei Tigli 4/);
});

for (const [where, screen, room] of [['computer', COMPUTER, 860], ['phone', PHONE, 452]]) test(`on a ${where} the types that are found are in sight while one writes: not behind the bar, not under the keyboard`, async (t) => {
  const page = await first(t, screen);
  await page.click('.hm-hero [data-action="new"]');
  await soon(page, () => !!document.querySelector('.q-types') && !document.querySelector('.entering')); // as a person, who presses what stands still
  await page.click('[data-action="q-types"]');
  const hidden = (y) => ['#q-find', '#q-found [data-action="q-type"]'].filter((s) => {
    const el = document.querySelector(s);
    const r = el.getBoundingClientRect();
    return r.bottom > y || ![r.top + 4, r.bottom - 4].every((at) => el.contains(document.elementFromPoint(r.left + r.width / 2, at)));
  });
  assert.equal(await page.evaluate(() => document.activeElement.id), 'q-find', 'one writes at once');
  assert.deepEqual(await page.evaluate(hidden, room), []);
  await page.keyboard.type('negozio con vetrina', { delay: 5 });
  await soon(page, () => /negozio/i.test(document.querySelector('#q-found [data-action="q-type"]').innerText));
  assert.deepEqual(await page.evaluate(hidden, room), []);
});

test('the type of the property is found by writing what it is, with one click', async (t) => {
  const page = await first(t);
  await page.click('.hm-hero [data-action="new"]');
  await page.click('[data-action="q-types"]');
  await page.click('#q-find');
  await page.keyboard.type('negozio con vetrina', { delay: 5 });
  await page.waitForSelector('#q-found [data-action="q-type"]');
  // As a person does: the button of the mouse goes down in one place and up after a moment.
  const box = await page.locator('#q-found [data-action="q-type"]').first().boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(60);
  await page.mouse.up();
  await soon(page, () => /^RET\./.test(window.__valesta.state.subject.propertyType.code));
  assert.match(await page.innerText('.q-types [aria-checked="true"]'), /negozio/i);
});

// On a Mac the menu of the right button opens when the button goes down, and the page does not hear when it goes up. Safari does not
// say it either when a link has been dragged.
test('after the menu of the right button, or after a link was dragged, the report goes on following what is typed', async (t) => {
  const page = await first(t);
  await page.click('[data-action="home-demo"]');
  await is(page, 'quick 3');
  await page.evaluate(() => window.__valesta.goStep('identity'));
  const over = async (sel) => { const r = await page.locator(sel).boundingBox(); const at = [r.x + r.width / 2, r.y + r.height / 2]; await page.mouse.move(...at); return at; };
  await over('.step-nav .btn-primary');
  await page.mouse.down({ button: 'right' });
  await put(page, 'meta.client.name', 'Ada Bianchi');
  await soon(page, () => /Ada Bianchi/.test(document.getElementById('report').textContent));
  await page.mouse.up({ button: 'right' });
  const [x, y] = await over('a.brand');
  await page.mouse.down();
  for (let i = 1; i <= 10; i++) await page.mouse.move(x + i * 8, y + i * 6);
  await page.mouse.up();
  await put(page, 'meta.client.name', 'Carla Neri');
  await soon(page, () => /Carla Neri/.test(document.getElementById('report').textContent));
});

test('the levels of the comparables follow the data, until a person sets one', async (t) => {
  const page = await first(t);
  await page.click('.hm-hero [data-action="new"]');
  await property(page);
  await page.selectOption('[data-bind="subject.condition"]', 'reformado');
  await next(page);
  await comparables(page);
  await page.click('.qc[data-i="0"] [data-action="q-more"]');
  await page.selectOption('[data-bind="comparables.0.condition"]', 'a_reformar');
  await soon(page, () => window.__valesta.state.comparables[0].ratings.cond === 2);
  await page.selectOption('[data-bind="comparables.0.condition"]', 'reformado');
  await soon(page, () => window.__valesta.state.comparables[0].ratings.cond === 0);
  // The person changes a level in the steps: from then on it is theirs.
  await page.evaluate(() => window.__valesta.goStep('adjust'));
  await page.click('.rate[data-f="cond"] input[value="1"]');
  await page.evaluate(() => window.__valesta.goQuick(2));
  await page.selectOption('[data-bind="comparables.0.condition"]', 'a_reformar');
  await page.waitForTimeout(500);
  assert.equal((await state(page)).comparables[0].ratings.cond, 1);
});

test('the last screen says what a value still needs and brings to the field; the steps are one click away', async (t) => {
  const page = await first(t);
  await page.click('.hm-hero [data-action="new"]');
  await put(page, 'subject.address', 'Via dei Tigli 4');
  await page.click('[data-action="quick"][data-key="3"]');
  const need = await page.innerText('.q-need');
  assert.match(need, /tipo/i);
  assert.match(need, /superficie/i);
  assert.match(need, /3 confronti/i);
  assert.equal(await page.isEnabled('#tab-body [data-action="print"]').catch(() => false), false, 'no report without a value');
  await page.click('.q-need [data-key="area"]');
  await is(page, 'quick 1');
  assert.equal(await page.evaluate(() => document.activeElement.dataset.bind), 'subject.areaBuilt');
  await page.click('[data-action="q-steps"]');
  await is(page, 'step features', 'the step of the same data');
  await page.click('#tab-body [data-action="quick"]');
  await is(page, 'quick 1');
});

test('home: the last valuation first, with its value and what it needs; the others as cards that a search finds', async (t) => {
  const page = await first(t);
  await page.click('.hm-hero [data-action="new"]');
  await property(page);
  await next(page);
  await comparables(page);
  await page.waitForTimeout(400);
  await page.evaluate(() => window.__valesta.goHome());
  await page.waitForSelector('#home-list li');
  await page.click('.home-top [data-action="new"]');
  await put(page, 'subject.address', 'Corso Canalgrande 20');
  await put(page, 'subject.municipality', 'Modena');
  await page.evaluate(() => window.__valesta.goHome());
  await soon(page, () => document.querySelectorAll('#home-list li[data-id]').length === 2);
  const [last, other] = await page.$$eval('#home-list li[data-id]', (els) => els.map((e) => e.innerText));
  assert.match(last, /Corso Canalgrande 20/);
  assert.match(last, /mancano|serve|servono/i);
  assert.match(other, /Via dei Tigli 4/);
  assert.match(other, /€/);
  await page.fill('#home-q', 'tigli');
  await soon(page, () => document.querySelectorAll('#home-list li[data-id]').length === 1);
  await page.click('#home-list [data-action="arch-open"]');
  await soon(page, () => window.__valesta.state.subject.address === 'Via dei Tigli 4');
  await is(page, 'quick 3', 'a valuation of the short path opens where it is');
});

test('the report can be seen from the short path, up to date, and Back returns to it', async (t) => {
  const page = await first(t, PHONE);
  await page.click('.hm-hero [data-action="home-demo"]');
  assert.equal(await page.evaluate(() => document.querySelectorAll('#report .page').length), 0, 'the pages are not drawn while nobody sees them');
  await page.click('#tab-body [data-action="preview-full"]');
  await soon(page, () => document.querySelectorAll('#report .page').length > 10);
  assert.match(await page.innerText('#report'), /Magnolie/);
  await page.goBack({ waitUntil: 'commit' }).catch(() => null);
  await soon(page, () => !document.body.classList.contains('pv-full'));
  await is(page, 'quick 3');
});

test('an exported report is the same from every screen: the text of the long pages is made to fit', async (t) => {
  const page = await first(t);
  await page.click('.hm-hero [data-action="home-demo"]');
  await is(page, 'quick 3');
  const from = async () => page.evaluate(() => (window.__valesta.buildReportHtml().match(/--fit: ?[\d.]+/g) || []).join(' '));
  await page.evaluate(() => window.__valesta.goStep('comps'));
  await soon(page, () => document.querySelectorAll('#report .page').length > 10);
  const seen = await from();
  assert.match(seen, /--fit/, 'at least one page of the example is long');
  await page.click('#layout-seg [data-layout-mode="compile"]');
  await page.waitForTimeout(80);
  assert.equal(await from(), seen, 'without the preview');
  await page.click('#layout-seg [data-layout-mode="split"]');
  await page.click('#ctx-t-issues');
  assert.equal(await from(), seen, 'with another tab of the panel');
  await page.evaluate(() => window.__valesta.goHome());
  await page.waitForTimeout(80);
  assert.equal(await from(), seen, 'from the list');
});

test('the price of a comparable shows its thousands, and is a plain number while it is written; one left out of the calculation says it', async (t) => {
  const page = await first(t, COMPUTER);
  await page.click('.hm-hero [data-action="home-demo"]');
  await is(page, 'quick 3');
  await page.evaluate(() => window.__valesta.goQuick(2));
  const price = page.locator('[data-bind="comparables.0.price"]');
  assert.equal(await price.inputValue(), '245.000');
  await price.focus();
  assert.equal(await price.inputValue(), '245000');
  await page.keyboard.type('1250000'); // it was all selected
  await page.keyboard.press('Tab');
  assert.equal(await price.inputValue(), '1.250.000');
  assert.equal(await page.evaluate(() => window.__valesta.state.comparables[0].price), 1250000);
  await price.fill('mille');
  await page.keyboard.press('Tab');
  assert.equal(await price.inputValue(), 'mille', 'what cannot be read stays, with its message');
  const out = page.locator('.qc').nth(7);
  assert.match(await out.innerText(), /Solo riferimento/);
  await out.locator('[data-action="comp-toggle"]').click();
  await soon(page, () => window.__valesta.state.comparables[7].include === true);
  assert.equal(await out.locator('[data-action="comp-toggle"]').count(), 0);
});
test('Enter goes from one field to the next, and from the last one to the next screen', async (t) => {
  const page = await first(t);
  await page.click('.hm-hero [data-action="new"]');
  await page.click('[data-action="quick"][data-key="2"]');
  await page.click('[data-bind="comparables.0.price"]');
  await page.keyboard.type('205.000');
  await page.keyboard.press('Enter');
  await page.keyboard.type('88');
  await page.keyboard.press('Enter');
  await soon(page, () => window.__valesta.state.comparables.length === 1 && window.__valesta.state.comparables[0].areaBuilt === 88);
  assert.equal(await page.evaluate(() => document.activeElement.dataset.bind), 'comparables.0.address');
  assert.equal((await state(page)).comparables[0].price, 205000);
});

test('menu and steps: every entry has a drawn icon, the site visit is in the steps of the computer', async (t) => {
  const page = await first(t, { viewport: { width: 1500, height: 900 } });
  await page.click('#menu-btn');
  const bare = await page.$$eval('#menu .menu-sec > button .mi', (els) => els.filter((e) => !e.querySelector('svg')).length);
  assert.equal(bare, 0);
  await page.keyboard.press('Escape');
  await page.click('.hm-hero [data-action="home-demo"]');
  await page.click('[data-action="q-steps"]');
  await page.click('#side [data-action="visit"]');
  await is(page, 'visit');
});

test('header on a phone: what is open and its value, the assistant, the report and the menu, on one line', async (t) => {
  const page = await first(t, PHONE);
  await page.click('.hm-hero [data-action="home-demo"]');
  await page.click('[data-action="q-steps"]');
  const top = await page.evaluate(() => {
    const r = (s) => { const e = document.querySelector(s); const b = e && e.getBoundingClientRect(); return b && b.width > 0 ? [Math.round(b.left), Math.round(b.right)] : null; };
    return { title: document.querySelector('#crumbs').innerText, value: document.querySelector('#tb-kpi').innerText, ai: r('#tb-ai'), eye: r('#ctx-toggle'), menu: r('#menu-btn'), search: r('#cmd-btn'), width: innerWidth };
  });
  assert.match(top.title, /Magnolie/);
  assert.match(top.value, /€/);
  assert.equal(top.search, null, 'the search is in the menu');
  for (const k of ['ai', 'eye', 'menu']) assert.ok(top[k] && top[k][1] <= top.width, `${k}: ${top[k]}`);
});

// The list that the screen makes for itself at the start is over: it would make some of the cards in the place of the test.
const calm = (page) => page.evaluate(() => window.ValestaHome.refresh());

test('the list of the valuations is light: a valuation is read once, and again only when it changes', async (t) => {
  const page = await first(t);
  await calm(page);
  const steps = await page.evaluate(async () => {
    const S = window.ValestaStore;
    const rec = (id, title, day) => ({ id, updated: `2026-12-0${day}T10:00:00.000Z`, title, state: { text: 'x'.repeat(1000) } });
    const read = [];
    for (const k of ['get', 'getAll']) {
      const real = IDBObjectStore.prototype[k];
      IDBObjectStore.prototype[k] = function (...a) { if (this.name === 'projects') read.push(k === 'get' ? a[0] : 'all'); return real.apply(this, a); };
    }
    const list = async () => {
      read.length = 0;
      const l = await S.list((r) => ({ size: r.state.text.length }));
      return [l.map((x) => [x.title, x.size, 'state' in x].join(' ')).join(', '), read.slice().sort().join(', ')];
    };
    const out = [];
    await S.put(rec('vfirst0001', 'A', 1));
    await S.put(rec('vsecond001', 'B', 2));
    out.push(await list(), await list());
    await S.put(rec('vfirst0001', 'A2', 3));
    out.push(await list());
    await S.change('vsecond001', (r) => Object.assign(r, { title: 'B2' }));
    out.push(await list());
    await S.del('vfirst0001');
    out.push(await list());
    return out;
  });
  assert.deepEqual(steps, [
    ['B 1000 false, A 1000 false', 'vfirst0001, vsecond001'],
    ['B 1000 false, A 1000 false', ''],
    ['A2 1000 false, B 1000 false', 'vfirst0001'],
    ['A2 1000 false, B2 1000 false', 'vsecond001'],
    ['B2 1000 false', ''],
  ]);
});

test('a valuation written while a list is being made: the next list shows what was written', async (t) => {
  const page = await first(t);
  await calm(page);
  const titles = await page.evaluate(async () => {
    const S = window.ValestaStore;
    const rec = (title) => ({ id: 'vfirst0001', updated: '2026-12-01T10:00:00.000Z', title, state: {} });
    await S.put(rec('before'));
    let go = null;
    const wait = new Promise((resolve) => { go = resolve; });
    let reading = null;
    const started = new Promise((resolve) => { reading = resolve; });
    const slow = S.list((r) => { reading(); return wait.then(() => ({ text: r.title })); });
    await started;
    await S.put(rec('after'));
    go();
    await slow;
    return (await S.list((r) => ({ text: r.title }))).map((x) => [x.title, x.text]);
  });
  assert.deepEqual(titles, [['after', 'after']]);
});

test('without the place of the cards the list still shows every valuation', async (t) => {
  const page = await first(t);
  await page.context().addInitScript(() => {
    const real = IDBFactory.prototype.open;
    IDBFactory.prototype.open = function (name, v) { if (name === 'valesta-cards') throw new DOMException('no more space', 'QuotaExceededError'); return real.call(this, name, v); };
  });
  await page.reload();
  await ready(page);
  const out = await page.evaluate(async () => {
    const S = window.ValestaStore;
    await S.put({ id: 'vfirst0001', updated: '2026-12-01T10:00:00.000Z', title: 'A', state: {} });
    return (await S.list(() => ({ size: 3 }))).map((x) => [x.title, x.size]);
  });
  assert.deepEqual(out, [['A', 3]]);
});

test('who writes without a pause sees every comparable as soon as its field is left, and never half a number', async (t) => {
  const page = await first(t);
  await page.click('.hm-hero [data-action="new"]');
  await is(page, 'quick 1');
  await property(page);
  await next(page);
  await is(page, 'quick 2');
  await page.evaluate(() => {
    window.__units = [];
    new MutationObserver(() => { const u = document.querySelector('.qc-u').textContent.trim(); if (/\d/.test(u)) window.__units.push(u); }).observe(document.querySelector('.q-comps'), { childList: true, subtree: true, characterData: true });
  });
  const said = [];
  const write = async (v) => { await page.waitForTimeout(40); await page.keyboard.type(String(v), { delay: 40 }); }; // as fast as a hand
  for (const [i, [price, area]] of COMPS.entries()) {
    await page.focus(`[data-bind="comparables.${i}.price"]`);
    await write(String(price).slice(0, 2));
    said.push(await page.evaluate(() => Number((/\d/.exec(document.querySelector('.q-sum').textContent) || [])[0]))); // the next number is being written
    await write(String(price).slice(2));
    await page.keyboard.press('Tab');
    await write(area);
  }
  assert.deepEqual(said, COMPS.map((x, i) => 3 - i), 'how many comparables the value still needs');
  await soon(page, () => /\d{3}\.\d{3}/.test((document.querySelector('.q-sum b') || {}).textContent || ''));
  assert.equal(new Set(await page.evaluate(() => window.__units)).size, 1, 'the price per square metre comes once, with the whole numbers');
});

test('a number written slowly is one step of Undo, and the value does not jump while it is written', async (t) => {
  const page = await first(t);
  await page.click('.hm-hero [data-action="new"]');
  await is(page, 'quick 1');
  await property(page);
  await next(page);
  await is(page, 'quick 2');
  await comparables(page);
  await soon(page, () => /\d{3}\.\d{3}/.test((document.querySelector('.q-sum b') || {}).textContent || ''));
  const before = await state(page);
  // Six fields written in a moment are six steps, not one.
  await page.click('#b-undo');
  await soon(page, () => window.__valesta.state.comparables[2].areaBuilt === null);
  assert.equal((await state(page)).comparables[2].price, COMPS[2][0]);
  await page.click('#b-redo');
  await soon(page, (area) => window.__valesta.state.comparables[2].areaBuilt === area, COMPS[2][1]);
  await page.evaluate(() => {
    window.__seen = [];
    new MutationObserver(() => { const b = document.querySelector('.q-sum b'); if (b) window.__seen.push(b.textContent); }).observe(document.querySelector('.q-bar'), { childList: true, subtree: true, characterData: true });
  });
  await page.click('[data-bind="comparables.0.price"]');
  await page.keyboard.press('Control+a');
  await page.keyboard.type('251000', { delay: 600 });
  await soon(page, () => window.__seen.length > 0); // it comes without leaving the field
  const seen = await page.evaluate(() => window.__seen.map((x) => Number(x.replace(/\D/g, ''))));
  assert.equal(new Set(seen).size, 1, `the values shown: ${seen}`);
  assert.ok(seen[0] > 150000);
  await page.click('#b-undo');
  await soon(page, (price) => window.__valesta.state.comparables[0].price === price, before.comparables[0].price);
  await page.click('#b-redo');
  await soon(page, () => window.__valesta.state.comparables[0].price === 251000);
  // The same field again is another step.
  await page.click('[data-bind="comparables.0.price"]');
  await page.keyboard.press('Control+a');
  await page.keyboard.type('249000');
  await page.click('h1, h2');
  await page.waitForTimeout(900);
  await page.click('#b-undo');
  await soon(page, () => window.__valesta.state.comparables[0].price === 251000);
});

test('Undo and Redo with the keys inside a field are those of Valesta: the same data as with the buttons', async (t) => {
  const page = await first(t);
  await page.click('.hm-hero [data-action="new"]');
  await is(page, 'quick 1');
  await property(page);
  await next(page);
  await is(page, 'quick 2');
  for (const [i, [price, area]] of COMPS.entries()) {
    for (const [k, v] of [['price', price], ['areaBuilt', area]]) {
      await page.click(`[data-bind="comparables.${i}.${k}"]`);
      await page.keyboard.type(String(v), { delay: 60 });
    }
  }
  await page.keyboard.press('Tab');
  const data = () => page.evaluate(() => window.__valesta.state.comparables.map((c) => [c.price, c.areaBuilt]));
  assert.deepEqual(await data(), COMPS);
  const total = () => page.evaluate(() => window.__valesta.result.total);
  const value = await total();
  for (let i = 0; i < 5; i++) { await page.keyboard.press('Control+z'); await page.waitForTimeout(120); }
  assert.deepEqual((await data())[0], [COMPS[0][0], null], 'five fields back: only the first price is left');
  for (let i = 0; i < 5; i++) { await page.keyboard.press(i ? 'Control+y' : 'Control+Shift+z'); await page.waitForTimeout(120); }
  assert.deepEqual([await data(), await total()], [COMPS, value]);
  // The menu of the right button and the keyboards of the phones do the same: the browser says it before.
  await page.click('[data-bind="comparables.0.price"]');
  await page.keyboard.type('310500');
  assert.equal((await data())[0][0], 310500);
  await page.evaluate(() => document.execCommand('undo'));
  assert.deepEqual(await data(), COMPS);
  // A long text keeps the Undo of the browser, word by word.
  await page.evaluate(() => window.__valesta.goStep('features'));
  await page.click('[data-bind="subject.notes"]');
  await page.keyboard.type('Infissi nuovi');
  await page.keyboard.press('Control+z');
  assert.notEqual(await page.inputValue('[data-bind="subject.notes"]'), 'Infissi nuovi');
  assert.deepEqual(await data(), COMPS);
});

test('the same case has the same value with the app in Italian and in English', async (t) => {
  const totals = [];
  for (const locale of ['it-IT', 'en-GB']) {
    const page = await first(t, { locale });
    await page.click('.hm-hero [data-action="new"]');
    await is(page, 'quick 1');
    await page.selectOption('#q-country', 'IT');
    await property(page);
    await next(page);
    await is(page, 'quick 2');
    await comparables(page);
    totals.push(await page.evaluate(() => window.__valesta.result.total));
  }
  assert.ok(totals[0] > 100000);
  assert.equal(totals[0], totals[1]);
});

test('the bar with the value and the next step is at the foot of the window also when the page is short, from edge to edge and no wider', async (t) => {
  const atFoot = () => { const [m, b] = ['#main', '.q-bar, .step-nav'].map((s) => document.querySelector(s).getBoundingClientRect()); return !document.querySelector('.entering') && Math.abs(m.bottom - b.bottom) < 1; };
  for (const o of [{ viewport: { width: 1500, height: 1500 } }, { viewport: { width: 1360, height: 640 } }, Object.assign({}, PHONE, { viewport: { width: 384, height: 1400 } }), PHONE]) {
    const page = await first(t, o);
    const empty = await page.context().newPage();
    await page.bringToFront();
    // The colours of a strip as wide as the window, in the places x: red, green, blue of each.
    const colours = async (y, x) => empty.evaluate(async ([data, width, places]) => {
      const strip = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
      const c = Object.assign(document.createElement('canvas'), { width: strip.width, height: 1 }).getContext('2d');
      c.drawImage(strip, 0, 0);
      return places.map((n) => [...c.getImageData(Math.round(n * strip.width / width), 0, 1, 1).data].slice(0, 3));
    }, [(await page.screenshot({ clip: { x: 0, y, width: o.viewport.width, height: 2 } })).toString('base64'), o.viewport.width, x]);
    const foot = async (what) => {
      await soon(page, atFoot);
      assert.equal(await overflow(page), 0, `${what} on ${o.viewport.width} × ${o.viewport.height}: nothing is wider than the work`);
      // One colour at the two ends of the work and in the bar: beside a page that moves up and down the work ends at the bar of the scrolling.
      const at = await page.evaluate(() => {
        const main = document.querySelector('#main');
        const [m, b] = [main, document.querySelector('.q-bar, .step-nav')].map((x) => x.getBoundingClientRect());
        const right = m.right - (main.scrollHeight > main.clientHeight ? main.offsetWidth - main.clientWidth : 0);
        return { y: 2 * Math.round(b.bottom / 2 - 3), x: [m.left + 2, b.left + 2, right - 12] }; // y: a whole number of dots, on a phone too
      });
      const dots = await colours(at.y, at.x);
      assert.ok(dots.every((d) => d.every((n, i) => Math.abs(n - dots[1][i]) < 3)), `${what} on ${o.viewport.width} × ${o.viewport.height}: the bar ends at both edges, ${JSON.stringify(dots)}`);
    };
    await page.click('.hm-hero [data-action="new"]');
    await is(page, 'quick 1');
    for (const n of [1, 2, 3]) { await page.evaluate((x) => window.__valesta.goQuick(x), n); await foot(`quick ${n}`); }
    for (const s of ['photos', 'marketdata', 'methods']) { await page.evaluate((x) => window.__valesta.goStep(x), s); await foot(s); }
  }
});

test('what has just been written is in the paper and in the list at once; a button pressed meanwhile does its work', async (t) => {
  const page = await first(t, { viewport: { width: 1500, height: 900 } });
  await page.click('.hm-hero [data-action="home-demo"]');
  await is(page, 'quick 3');
  await page.evaluate(() => window.__valesta.goQuick(2));
  await is(page, 'quick 2');
  await put(page, 'comparables.0.price', 253000);
  assert.ok(await page.evaluate(() => { window.dispatchEvent(new Event('beforeprint')); const ok = document.querySelector('#report').textContent.includes('253.000'); window.dispatchEvent(new Event('afterprint')); return ok; }), 'Ctrl+P straight after the last figure');
  await page.click('[data-action="q-steps"]');
  await is(page, 'step comps');
  await page.evaluate(() => window.__valesta.goStep('features'));
  await put(page, 'subject.yearBuilt', 1981);
  const to = await page.locator('#side [data-step="adjust"]').boundingBox();
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(1600); // longer than any pause: the lists beside are drawn again after the release
  await page.mouse.up();
  await is(page, 'step adjust');
});

test('a comparable has the day on which it is seen; when a person says that it is a sale, the day is left to write, and it stays when it is written', async (t) => {
  const page = await first(t, Object.assign({}, COMPUTER, { viewport: { width: 1500, height: 900 } }));
  const today = await page.evaluate(() => AppCore.today());
  const day = async () => { const shown = await page.inputValue('[data-bind="comparables.0.date"]'); assert.equal((await state(page)).comparables[0].date, shown, 'what is shown is what is kept'); return shown; };
  await page.click('.hm-hero [data-action="new"]');
  await is(page, 'quick 1');
  await property(page);
  await next(page);
  await is(page, 'quick 2');
  await put(page, 'comparables.0.price', 205000);
  await page.click('.qc[data-i="0"] [data-action="q-more"]');
  const see = async () => {
    const source = '[data-bind="comparables.0.source"]';
    assert.equal(await day(), today);
    await page.selectOption(source, 'registro');
    assert.equal(await day(), '');
    await page.selectOption(source, 'portal');
    assert.equal(await day(), today);
    await put(page, 'comparables.0.date', '2026-10-12');
    await page.selectOption(source, 'cierre');
    assert.equal(await day(), '2026-10-12');
    await put(page, 'comparables.0.date', today);
    await page.selectOption(source, 'portal');
  };
  await see();
  await page.evaluate(() => window.__valesta.goStep('comps'));
  await is(page, 'step comps');
  assert.match(await page.innerText('.main'), /1 comparabile · 0 nel calcolo/, 'its area is missing');
  await page.click('[data-action="comp-open"]:visible');
  await see();
});
