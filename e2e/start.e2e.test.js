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
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright-core');

const DIST = path.join(__dirname, '..', 'dist', 'Web');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };
const COMPUTER = { viewport: { width: 1360, height: 860 } };
const PHONE = { viewport: { width: 384, height: 752 }, deviceScaleFactor: 2.5, isMobile: true, hasTouch: true };
let server = null;
let browser = null;
let base = '';

before(async () => {
  assert.ok(fs.existsSync(path.join(DIST, 'index.html')), 'build first: python -I build.py');
  server = http.createServer((req, res) => {
    const rel = decodeURIComponent(new URL(req.url, 'http://local').pathname).replace(/^\/+/, '') || 'index.html';
    const file = path.resolve(DIST, rel);
    if (!file.startsWith(DIST + path.sep) || !fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}/`;
  for (const channel of ['chrome', 'msedge']) {
    try { browser = await chromium.launch({ channel, headless: true }); break; } catch (e) { /* try the next browser */ }
  }
  assert.ok(browser, 'Chrome or Edge not found');
});
after(async () => { if (browser) await browser.close(); if (server) server.close(); });

// The app as somebody finds it the first time: nothing stored, the language of the browser.
async function first(t, o) {
  const context = await browser.newContext(Object.assign({ locale: 'it-IT' }, COMPUTER, o));
  t.after(() => context.close());
  const outside = [];
  await context.route((u) => /^https?:$/.test(u.protocol) && !u.href.startsWith(base), (r) => { outside.push(r.request().url()); return r.abort(); });
  await context.addInitScript(() => { window.print = () => { window.__printed = document.getElementById('report').textContent; window.dispatchEvent(new Event('afterprint')); }; });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
  await page.goto(base);
  await ready(page);
  t.after(() => { assert.deepEqual(errors, [], 'no errors in the page'); assert.deepEqual(outside, [], 'nothing leaves the device'); });
  return page;
}
const ready = (page) => page.waitForFunction(() => !!window.__valesta);
const at = (page) => page.evaluate(() => { const v = window.__valesta; return [v.screen, v.screen === 'step' ? v.step : v.screen === 'quick' ? v.part : ''].filter(Boolean).join(' '); });
// The screen that a click opens: the valuation that leaves is saved first.
const is = async (page, where, why) => { for (let i = 0; i < 60 && await at(page) !== where; i++) await page.waitForTimeout(50); assert.equal(await at(page), where, why); };
const state = (page) => page.evaluate(() => window.__valesta.state);
const kept = (page) => page.evaluate(() => window.ValestaStore.list().then((l) => l.map((r) => r.title)));
const soon = async (page, f, arg) => { for (let i = 0; i < 60; i++) { if (await page.evaluate(f, arg)) return; await page.waitForTimeout(50); } assert.fail(`not in time: ${f}`); };
const next = (page) => page.click('.q-next');
const put = (page, bind, value) => page.fill(`[data-bind="${bind}"]`, String(value));
const overflow = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

// The nine data of a value: address, type, area, and price and area of three comparables.
const COMPS = [[205000, 88], [231000, 97], [189000, 84]];
async function property(page) {
  await put(page, 'subject.address', 'Via dei Tigli 4');
  await page.click('[data-action="q-type"][data-key="RES.APARTMENT"]');
  await put(page, 'subject.areaBuilt', 92);
}
async function comparables(page) {
  for (const [i, [price, area]] of COMPS.entries()) {
    await put(page, `comparables.${i}.price`, price);
    await put(page, `comparables.${i}.areaBuilt`, area);
  }
}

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
    await soon(page, () => /3/.test(document.querySelector('.q-bar').innerText) && /€/.test(document.querySelector('.q-bar').innerText));
    assert.ok(await overflow(page) <= 0, 'nothing wider than the screen');
    await next(page);
    await is(page, 'quick 3');
    const total = await page.evaluate(() => window.__valesta.result.total);
    assert.ok(total > 150000 && total < 260000, String(total));
    const digits = (x) => x.replace(/\D/g, '');
    assert.ok(digits(await page.innerText('.q-value')).startsWith(String(total)), await page.innerText('.q-value'));
    assert.match(await page.innerText('#tab-body'), /Valesta è uno strumento di supporto/);
    await page.click('#tab-body [data-action="print"]');
    await soon(page, () => !!window.__printed);
    assert.match(await page.evaluate(() => window.__printed), /Via dei Tigli 4/);
    const pdf = (await page.pdf({ preferCSSPageSize: true, printBackground: true })).toString('latin1');
    const pages = await page.locator('#report .page').count();
    assert.ok(pages > 10, String(pages));
    assert.equal(pdf.match(/\/Type\s*\/Page[^s]/g).length, pages, 'every page is on paper, with the panel of the report closed too');
    assert.deepEqual(await kept(page), ['Via dei Tigli 4']);
  });
}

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
  assert.equal((await state(en)).subject.municipality, 'Castelldefels');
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
  await other.goto(base);
  await ready(other);
  await is(other, 'home');
  assert.match(await other.innerText('#home-list li:first-child'), /Via dei Tigli 4/);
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
  await page.selectOption('[data-bind="comparables.0.ratings.cond"]', '1');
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

test('the list of the valuations is light: a valuation is read once, and again only when it changes', async (t) => {
  const page = await first(t);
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
