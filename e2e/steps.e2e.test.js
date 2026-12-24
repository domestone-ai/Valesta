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
// The fourteen steps, on a computer and on a phone: nothing goes out of the page, the short fields stand side by side, what is
// rare is closed, and the next step is at hand. Run: node --test e2e/   (after a build: python -I build.py)
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { PHONE, first, is, state, soon, put, next, overflow, property, comparables } = require('./page-kit.js');
const { EN, TEXTS } = require('../src/js/data_langs.js');

const STEPS = ['identity', 'features', 'areas', 'photos', 'comps', 'marketdata', 'sources', 'adjust', 'methods', 'result', 'checks', 'content', 'style', 'deliver'];
// The example (an invented flat in Modena), open at one step.
async function example(t, step, o) {
  const page = await first(t, o);
  await page.click('[data-action="home-demo"]');
  await is(page, 'quick 3');
  await go(page, step);
  return page;
}
// A step, still: it comes in from the side.
const go = async (page, step) => { await page.evaluate((s) => window.__valesta.goStep(s), step); await soon(page, () => !document.querySelector('.entering')); };
// Every closed part of the page, open.
const unfold = (page) => page.evaluate(async () => {
  document.querySelectorAll('#tab-body details').forEach((d) => { d.open = true; });
  for (let i = 0; i < 2; i++) await new Promise((ok) => requestAnimationFrame(ok)); // their content is drawn a moment later
});
const box = (page, sel) => page.locator(sel).first().boundingBox();
// Two fields side by side: measured together, because the map above them may still be coming.
const sideBySide = (page, a, b) => page.evaluate((names) => {
  const [x, y] = names.map((n) => document.querySelector(`[data-bind="${n}"]`).getBoundingClientRect());
  return Math.abs(x.top - y.top) <= 1 && y.left >= x.right;
}, [a, b]);

// ---------- sizes ----------
for (const [name, o] of [['a small phone', { ...PHONE, viewport: { width: 360, height: 740 } }], ['a phone', PHONE], ['a tablet', { viewport: { width: 800, height: 1100 } }],
  ['a small laptop', { viewport: { width: 1100, height: 760 } }], ['a computer', { viewport: { width: 1440, height: 900 } }]]) {
  test(`steps: on ${name} nothing goes out of the page and no name is cut`, async (t) => {
    const page = await example(t, 'identity', o);
    for (const step of STEPS) {
      await go(page, step);
      await unfold(page);
      const seen = await page.evaluate(() => {
        const main = document.getElementById('main');
        const out = [];
        // A place taken from the map has six decimals.
        document.querySelectorAll('#tab-body .pois [data-bind$=".lon"]').forEach((x) => { x.value = '-70,648270'; });
        if (main.scrollWidth > main.clientWidth) out.push(`the page is ${main.scrollWidth - main.clientWidth} px too wide`);
        // The matrix of the levels has a column for each comparable: it alone may scroll in its own box.
        document.querySelectorAll('#tab-body table').forEach((x) => { const b = x.parentElement; if (!x.matches('.mx') && x.offsetWidth && x.offsetWidth > b.clientWidth + 1) out.push(`${x.className}: ${x.offsetWidth} in ${b.clientWidth}`); });
        document.querySelectorAll('#tab-body :is(table, .pois) input').forEach((x) => { if (x.offsetWidth && x.clientWidth < 200 && x.scrollWidth > x.clientWidth + 1) out.push(`cut: ${x.value}`); });
        return out;
      });
      assert.deepEqual(seen, [], step);
    }
    assert.ok(await overflow(page) <= 0);
  });
}

test('steps: in the header the title has its room, and under it country, language and type are whole or not there', async (t) => {
  const page = await example(t, 'identity', { viewport: { width: 800, height: 1000 } });
  const found = [];
  for (const lang of ['it', 'de', 'ru', 'hu', 'pt', 'nb']) { // the longest names of a country, of a language and of the figures
    await page.evaluate((x) => { window.__valesta.setUiLang(x); window.__valesta.goStep('identity'); }, lang);
    await page.waitForFunction((x) => document.documentElement.lang === x && document.querySelectorAll('.tchip').length === 3, lang);
    for (const width of [768, 820, 920, 1024, 1180, 1250, 1341, 1366, 1440, 1536, 1600, 1720, 1920]) {
      await page.setViewportSize({ width, height: 1000 });
      const seen = await page.evaluate(async (w) => {
        await new Promise((r) => { requestAnimationFrame(() => requestAnimationFrame(r)); });
        const line = document.querySelector('.chips').getBoundingClientRect();
        const chips = [...document.querySelectorAll('.tchip')].filter((x) => x.getBoundingClientRect().top < line.bottom - 1);
        const title = document.querySelector('.crumbs b');
        const out = chips.filter((x) => x.getBoundingClientRect().right > line.right + 1 || x.querySelector('.lbl').scrollWidth > x.querySelector('.lbl').clientWidth + 1).map((x) => `cut: ${x.innerText}`);
        if (w >= 1024 && chips.length < 2) out.push('no language');
        if (title.scrollWidth > title.clientWidth + 1 && (w >= 920 || title.clientWidth < 110)) out.push(`title: ${title.clientWidth} of ${title.scrollWidth}`);
        return out;
      }, width);
      found.push(...seen.map((x) => `${lang} ${width}: ${x}`));
    }
  }
  assert.deepEqual(found, []);
});

test('steps: where the header has only the title of the valuation, the title stands in the middle', async (t) => {
  const page = await example(t, 'identity', { viewport: { width: 1366, height: 900 } });
  for (const [name, go_] of [['quick', () => window.__valesta.goQuick(1)], ['visit', () => window.__valesta.goVisit()]]) {
    await page.evaluate(go_);
    await page.waitForFunction((x) => document.getElementById('app').dataset.screen === x, name);
    for (const width of [1366, 820]) {
      await page.setViewportSize({ width, height: 900 });
      const off = await page.evaluate(() => {
        const [title, menu] = ['.crumbs b', '#menu-btn'].map((x) => document.querySelector(x).getBoundingClientRect());
        return Math.abs(title.top + title.height / 2 - menu.top - menu.height / 2);
      });
      assert.ok(off <= 2, `${name}, ${width} px: ${off} px from the middle`);
    }
  }
});

// ---------- fields ----------
test('steps: on a phone the short fields stand two by two, the long ones take the line', async (t) => {
  const page = await example(t, 'identity', PHONE);
  const pairs = { identity: [['meta.reportNo', 'meta.internalRef'], ['meta.visitDate', 'meta.valuationDate']], features: [['subject.floorDoor', 'subject.postalCode'], ['subject.floor', 'subject.yearBuilt'], ['subject.bedrooms', 'subject.bathrooms']],
    areas: [['subject.areaBuilt', 'subject.areaBuiltCommon']],
    comps: [['areaBuilt', 'areaUseful'], ['id', 'date'], ['lat', 'lon'], ['floor', 'yearBuilt'], ['bedrooms', 'bathrooms'], ['energyCert', 'energyKwh'], ['communityFee', 'terraceM2']].map((p) => p.map((k) => `comparables.0.${k}`)),
    result: [['settings.negotiationDefault', 'settings.rounding']] };
  const lines = { identity: ['meta.client.name'], features: ['subject.address', 'subject.municipality', 'subject.condition'], comps: ['comparables.0.condition', 'comparables.0.orientation'], result: ['settings.estimator'] };
  for (const step of Object.keys(pairs)) {
    await go(page, step);
    if (step === 'comps') await page.click('.comp [data-action="comp-open"]');
    await unfold(page);
    const wide = (await box(page, '#tab-body .grid')).width;
    for (const [a, b] of pairs[step]) assert.ok(await sideBySide(page, a, b), `${a} and ${b} on one line`);
    for (const f of lines[step] || []) assert.ok((await box(page, `[data-bind="${f}"]`)).width > wide * 0.9, `${f} takes the line`);
  }
});
test('steps: the name of a field on two lines does not push its box under the others', async (t) => {
  const page = await example(t, 'methods', { viewport: { width: 1440, height: 900 } });
  await page.click('[data-bind="approaches.income.on"]');
  const tops = await page.$$eval('[data-bind^="approaches.income."]:not([type="checkbox"])', (els) => els.slice(0, 3).map((x) => Math.round(x.getBoundingClientRect().top)));
  assert.equal(new Set(tops).size, 1, String(tops));
});

// ---------- the summary of the case ----------
test('steps: type, country, language and purpose are four buttons, one under the other on a phone, two by two beside the preview', async (t) => {
  const page = await example(t, 'identity', PHONE);
  const tiles = page.locator('.sum-row > button');
  assert.equal(await tiles.count(), 4);
  assert.match(await tiles.nth(0).innerText(), /Tipologia\s+Appartamento in condominio/);
  const rows = () => page.$$eval('.sum-row > button', (els) => new Set(els.map((x) => Math.round(x.getBoundingClientRect().top))).size);
  assert.equal(await rows(), 4, 'no word is broken in a narrow button');
  await tiles.nth(3).click();
  await page.click('#pop [data-action="set-purpose"][data-key="purchase"]');
  assert.equal((await state(page)).meta.purposeCode, 'purchase');
  assert.match(await tiles.nth(3).innerText(), /Acquisto/);
  await page.setViewportSize({ width: 1440, height: 900 });
  await soon(page, () => window.innerWidth === 1440 && document.querySelector('.app').dataset.nav === 'side'); // the columns come with the event of the window
  assert.equal(await rows(), 2);
});
test('steps: what is rare is closed and says what it holds; it stays open when the page is written again', async (t) => {
  const page = await example(t, 'identity');
  const rules = page.locator('details[data-fold="rules"]');
  assert.equal(await rules.evaluate((d) => d.open), false);
  assert.match(await rules.locator('summary').innerText(), /Regole: Italia/);
  await rules.locator('summary').click();
  await page.waitForSelector('details[data-fold="rules"] >> text=DPR 138/98');
  await page.click('.sum-row > button >> nth=3');
  await page.click('#pop [data-action="set-purpose"][data-key="purchase"]');
  assert.equal(await rules.evaluate((d) => d.open), true, 'still open after a change');
  await go(page, 'areas');
  const land = page.locator('details[data-fold="cadastre"]');
  assert.equal(await land.evaluate((d) => d.open), false);
  assert.match(await land.locator('summary').innerText(), /Catasto[\s\S]*Fg\. 000/);
  // A field that is asked for opens the part where it is.
  await page.evaluate(() => window.__valesta.goStep('areas', 'subject.cadastralParcel'));
  await soon(page, () => document.activeElement && document.activeElement.dataset.bind === 'subject.cadastralParcel');
  assert.equal(await land.evaluate((d) => d.open), true);
});

// ---------- the next step ----------
test('steps: on a phone the next step is at hand all the time and covers nothing', async (t) => {
  const page = await example(t, 'identity', PHONE);
  for (const [i, step] of STEPS.entries()) {
    await is(page, `step ${step}`);
    const nav = await box(page, '.step-nav');
    if (i === 0) assert.deepEqual([(await box(page, '.step-nav .btn-primary')).x, (await box(page, '.step-nav .btn-primary')).width].map(Math.round), [(await box(page, '#tab-body .card')).x, (await box(page, '#tab-body .card')).width].map(Math.round), 'alone, it is as wide as the cards');
    assert.ok(nav.y + nav.height <= PHONE.viewport.height, `${step}: on the screen`);
    await page.evaluate(() => { const m = document.getElementById('main'); m.scrollTop = m.scrollHeight; });
    const last = await page.evaluate(() => { const n = document.querySelector('.step-nav'); return [n.previousElementSibling.getBoundingClientRect().bottom, n.getBoundingClientRect().top]; });
    assert.ok(last[0] <= last[1] + 1, `${step}: the end of the page is free (${last})`);
    if (i < STEPS.length - 1) await page.click('.step-nav .btn-primary');
  }
});

// ---------- areas ----------
const row = (n) => `.rm[data-i="${n}"]`;
test('steps: the list has the step of the page in sight, in a low window too, and stays where the person moves it', async (t) => {
  const page = await example(t, 'identity', { viewport: { width: 1440, height: 700 } });
  const seen = () => page.evaluate(() => {
    const b = document.querySelector('#side [aria-current="step"]').getBoundingClientRect();
    return [b.top + 2, b.bottom - 2].every((y) => !!document.elementFromPoint(b.left + 40, y).closest('[aria-current="step"]'));
  });
  for (const step of STEPS.concat('identity')) { await go(page, step); assert.equal(await seen(), true, step); }
  const top = () => page.evaluate(() => document.getElementById('side').scrollTop);
  await page.evaluate(() => { document.getElementById('side').scrollTop = 900; });
  const at = await top();
  assert.ok(at > 0);
  await put(page, 'meta.internalRef', 'A-7');
  await soon(page, () => window.__valesta.state.meta.internalRef === 'A-7');
  assert.equal(await top(), at, 'who looks at the end of the list while a field is written stays there');
});

test('steps: the note of the example speaks the language of the app; what a person writes there takes its place', async (t) => {
  for (const [locale, words] of [['en-GB', EN.note], ['de-DE', TEXTS.de.note]]) {
    const page = await example(t, 'features', { viewport: { width: 1440, height: 900 }, locale });
    const note = page.locator('#tab-body [data-bind="subject.notes"]');
    assert.equal(await note.inputValue(), words);
    await note.fill('Chiavi dal portiere');
    assert.equal((await state(page)).subject.notes, 'Chiavi dal portiere');
    await go(page, 'areas');
    await go(page, 'features');
    assert.equal(await note.inputValue(), 'Chiavi dal portiere', locale);
  }
});

test('steps: a room has its name, its sides and its area; on a phone the name keeps the room of the sides', async (t) => {
  const page = await example(t, 'areas', { viewport: { width: 1440, height: 900 } });
  const total = () => page.innerText('[data-live="rooms-total"]');
  assert.equal(await total(), '78,00 m²');
  await put(page, 'subject.rooms.2.l', '4');
  await put(page, 'subject.rooms.2.w', '3,5');
  assert.equal(await page.inputValue('[data-bind="subject.rooms.2.m2"]'), '14', 'two sides give the area');
  await soon(page, () => document.querySelector('[data-live="rooms-total"]').innerText === '81,00 m²');
  const [name, area] = [await box(page, '[data-bind="subject.rooms.2.name"]'), await box(page, '[data-bind="subject.rooms.2.m2"]')];
  assert.ok(name.width > area.width * 2, 'the name is the wide field');
  const phone = await example(t, 'areas', PHONE);
  assert.equal(await phone.locator('[data-bind="subject.rooms.2.l"]').isVisible(), false);
  assert.ok(await phone.$eval('[data-bind="subject.rooms.3.name"]', (x) => x.scrollWidth <= x.clientWidth), 'Camera matrimoniale is whole');
});
test('steps: a balcony and a garage are not part of the usable area, and the page says where they are', async (t) => {
  const page = await example(t, 'areas');
  await page.click('[data-action="room-add"][data-key="balcony"]');
  await soon(page, () => document.activeElement.dataset.bind === 'subject.rooms.7.m2');
  await page.keyboard.type('6,5');
  await page.click('[data-action="room-add"][data-key="garage"]');
  await soon(page, () => document.activeElement.dataset.bind === 'subject.rooms.8.m2');
  await page.keyboard.type('15');
  await soon(page, () => /15,00/.test(document.querySelector('.rm-tot').innerText));
  assert.equal(await page.inputValue('[data-bind="subject.rooms.7.name"]'), 'Balcone');
  assert.match(await page.innerText(row(7)), /esterno/i);
  assert.match(await page.innerText(row(8)), /pertinenza/i);
  assert.doesNotMatch(await page.innerText(row(1)), /esterno|pertinenza/i);
  assert.match(await page.innerText('.rm-tot'), /Superficie utile interna\s+78,00 m²[\s\S]*Esterni\s+6,50 m²[\s\S]*Pertinenze\s+15,00 m²/);
  await page.click(`${row(8)} [data-action="room-del"]`);
  assert.equal((await state(page)).subject.rooms.length, 8);
  assert.doesNotMatch(await page.innerText('.rm-tot'), /Pertinenze/);
});

// ---------- photos ----------
const DOT = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const shots = (...names) => names.map((n) => ({ name: `${n}.png`, mimeType: 'image/png', buffer: DOT }));
const captions = (page) => page.evaluate(() => window.__valesta.state.photos.map((p) => I18N.loc(p.caption, 'it')));
async function withPhotos(t, o) {
  const page = await example(t, 'photos', o);
  await page.setInputFiles('#file-photos', shots('Uno', 'Due', 'Tre', 'Quattro', 'Cinque'));
  await soon(page, () => window.__valesta.state.photos.length === 5 && document.querySelectorAll('.ft-card img[src]').length === 5);
  return page;
}
async function chooser(page, selector) {
  const [c] = await Promise.all([page.waitForEvent('filechooser'), page.click(selector)]);
  return c.element().evaluate((el) => [el.getAttribute('capture'), el.multiple]);
}
test('steps: photos come from the camera and the gallery on a phone, from a folder or from the phone on a computer', async (t) => {
  const phone = await example(t, 'photos', PHONE);
  assert.deepEqual(await chooser(phone, '#tab-body [data-action="ft-shoot"]'), ['environment', false]);
  assert.deepEqual(await chooser(phone, '#tab-body [data-action="photo-add"]'), [null, true]);
  assert.doesNotMatch(await phone.innerText('#tab-body'), /[Tt]rascina/, 'nothing is dropped on a phone');
  const page = await example(t, 'photos');
  assert.deepEqual(await chooser(page, '#dropzone [data-action="photo-add"]'), [null, true]);
  assert.match(await page.innerText('#dropzone'), /Trascina qui le foto/);
  await page.click('#dropzone [data-action="phone"]');
  await page.waitForSelector('#dlg[open]');
});
test('steps: a photo shows its number, its place and its caption; the star is the cover, a touch opens it', async (t) => {
  const page = await withPhotos(t);
  assert.ok(await page.evaluate(() => !document.querySelector('#tab-body').innerHTML.includes(window.__valesta.state.photos[0].dataUrl)), 'small pictures only');
  const card = page.locator('.ft-card').nth(1);
  assert.match(await card.innerText(), /2[\s\S]*Senza ambiente/);
  assert.equal(await card.locator('input').inputValue(), 'Due');
  await card.locator('[data-action="ft-cover"]').click();
  assert.deepEqual((await state(page)).photos.map((p) => !!p.cover), [false, true, false, false, false]);
  assert.equal(await page.locator('.ft-card').nth(1).locator('[data-action="ft-cover"]').getAttribute('aria-pressed'), 'true');
  await page.locator('.ft-card').nth(3).locator('.ft-img').click();
  await page.waitForSelector('#dlg.dlg-view[open]');
  assert.match(await page.innerText('#dlg-title'), /Foto 4 di 5/);
  await page.click('#dlg [data-action="vw-put"][data-key="r3"]');
  await page.click('#dlg .btn-primary');
  await soon(page, () => /Cucina abitabile/.test(document.querySelectorAll('.ft-card')[3].innerText));
});
test('steps: on a small phone a photo with a long name of the place stays in its card', async (t) => {
  const page = await withPhotos(t, { ...PHONE, viewport: { width: 360, height: 740 } });
  await page.locator('.ft-card').nth(0).locator('.ft-img').click();
  await page.click('#dlg [data-action="vw-put"][data-key="r4"]');
  await page.click('#dlg .btn-primary');
  await soon(page, () => /Camera matrimoniale/.test(document.querySelector('.ft-card').innerText));
  assert.deepEqual(await page.$$eval('.ft-card', (cards) => cards.map((c) => Math.max(...Array.from(c.children, (x) => x.getBoundingClientRect().right)) <= c.getBoundingClientRect().right)), [true, true, true, true, true]);
  assert.equal(new Set(await page.$$eval('.ft-card', (cards) => cards.map((c) => Math.round(c.offsetWidth)))).size, 1, 'one width');
});
test('steps: photos change places with the mouse, with a finger and with the arrows', async (t) => {
  const page = await withPhotos(t, { viewport: { width: 1440, height: 900 } });
  const grip = (p, n) => p.locator('.ft-card').nth(n).locator('[data-action="ft-grip"]');
  const mid = async (l) => { const b = await l.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  await grip(page, 3).scrollIntoViewIfNeeded();
  await page.mouse.move(...await mid(grip(page, 3)));
  await page.mouse.down();
  await page.mouse.move(...await mid(page.locator('.ft-card').nth(1)), { steps: 8 });
  await page.mouse.move(...await mid(page.locator('.ft-card').nth(0)), { steps: 8 });
  await page.mouse.up();
  assert.deepEqual(await captions(page), ['Quattro', 'Uno', 'Due', 'Tre', 'Cinque']);
  await page.click('#b-undo');
  assert.deepEqual(await captions(page), ['Uno', 'Due', 'Tre', 'Quattro', 'Cinque'], 'one step back');
  // The keyboard: the focus goes with the photo, a voice says where it is.
  await grip(page, 0).focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  assert.deepEqual(await captions(page), ['Due', 'Tre', 'Uno', 'Quattro', 'Cinque']);
  await soon(page, () => /3 di 5/.test(document.getElementById('ft-say').textContent));
  await page.keyboard.press('Home');
  assert.deepEqual(await captions(page), ['Uno', 'Due', 'Tre', 'Quattro', 'Cinque']);
  // A finger, on a phone.
  const phone = await withPhotos(t, PHONE);
  await grip(phone, 1).scrollIntoViewIfNeeded();
  const [from, to] = [await mid(grip(phone, 1)), await mid(phone.locator('.ft-card').nth(0))];
  const cdp = await phone.context().newCDPSession(phone);
  const touch = (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p[0], y: p[1] }] : [] });
  await touch('touchStart', from);
  for (let i = 1; i <= 6; i++) await touch('touchMove', [from[0] + (to[0] - from[0]) * i / 6, from[1] + (to[1] - from[1]) * i / 6]);
  await touch('touchEnd');
  assert.deepEqual((await captions(phone)).slice(0, 2), ['Due', 'Uno']);
});
test('steps: photos without a place are put in order one after the other, then all by room', async (t) => {
  const page = await withPhotos(t);
  assert.match(await page.innerText('[data-action="ft-loose"]'), /5 foto senza ambiente/);
  await page.click('[data-action="ft-loose"]');
  await page.waitForSelector('#dlg.dlg-view[open]');
  for (const key of ['r6', 'r3', 'facade', 'r2', 'r1']) await page.click(`#dlg [data-action="vw-put"][data-key="${key}"]`);
  await soon(page, () => !document.getElementById('dlg').open);
  assert.equal(await page.locator('[data-action="ft-loose"]').count(), 0);
  await page.click('[data-action="ft-sort"]');
  assert.deepEqual(await captions(page), ['Tre', 'Cinque', 'Quattro', 'Due', 'Uno'], 'the front, then the rooms in their order');
  assert.equal(await page.locator('[data-action="ft-sort"]').count(), 0, 'already in order');
});

// ---------- comparables ----------
const visible = (page, sel) => page.$$eval(sel, (els) => els.filter((e) => e.offsetWidth).map((e) => e.dataset.i));
test('steps: on a computer a row of the table opens its form; on a phone each comparable is a card', async (t) => {
  const page = await example(t, 'comps', { viewport: { width: 1440, height: 900 } });
  assert.deepEqual(await visible(page, '.comp'), ['0'], 'the form of the chosen one, and no other');
  await page.click('table.ct tbody tr:nth-child(3) td.ct-key');
  await soon(page, () => document.querySelector('.comp.open[data-i="2"]'));
  assert.deepEqual(await visible(page, '.comp'), ['2']);
  assert.equal(await page.evaluate(() => document.activeElement.closest('.comp').dataset.i), '2', 'the focus goes with it');
  // A phone: the list first, all closed.
  const phone = await example(t, 'comps', PHONE);
  assert.equal(await phone.locator('table.ct').isVisible(), false);
  const cards = phone.locator('.comp');
  assert.equal(await cards.count(), (await state(phone)).comparables.length);
  assert.equal(await phone.locator('.comp .cbody').count(), 0);
  const head = cards.nth(1).locator('[data-action="comp-open"]');
  await cards.nth(1).locator('.tgl').click();
  assert.equal((await state(phone)).comparables[1].include, false);
  assert.match(await cards.nth(1).innerText(), /Solo riferimento/);
  assert.equal(await phone.locator('.comp .cbody').count(), 0, 'the switch opens nothing');
  await head.click();
  await phone.waitForSelector('.comp.open[data-i="1"] [data-bind="comparables.1.excludeReason"]');
  assert.equal(await head.getAttribute('aria-expanded'), 'true');
  await head.click();
  assert.equal(await phone.locator('.comp .cbody').count(), 0, 'closed again');
  assert.equal(await phone.evaluate(() => document.activeElement.dataset.action), 'comp-open', 'the focus stays on it');
});
test('steps: a new comparable is ready to be filled in; one that is removed comes back with one touch', async (t) => {
  const page = await example(t, 'comps', PHONE);
  let asked = 0;
  page.on('dialog', (d) => { asked += 1; d.dismiss(); });
  const list = async () => (await state(page)).comparables;
  const were = await list();
  await page.click('#tab-body [data-action="comp-add"]');
  await soon(page, () => document.activeElement.dataset.bind === `comparables.${window.__valesta.state.comparables.length - 1}.price`);
  const field = await box(page, ':focus');
  assert.ok(field.y > 0 && field.y + field.height < PHONE.viewport.height, 'on the screen');
  await page.click('.comp.open [data-action="comp-del"]');
  assert.deepEqual((await list()).map((c) => c.id), were.map((c) => c.id));
  await page.click('.comp[data-i="2"] [data-action="comp-open"]');
  await page.click('.comp.open [data-action="comp-del"]');
  assert.equal((await list()).length, were.length - 1);
  await page.click('.toast.show button');
  assert.deepEqual(await list(), were, 'the same data at the same place');
  assert.equal(asked, 0, 'no window of the browser');
});
test('steps: a copy, an answer of a chat and a field of a closed card are one touch away', async (t) => {
  const page = await example(t, 'comps', PHONE);
  const n = (await state(page)).comparables.length;
  // A path of a field, as the checks have it, opens the card where it is.
  await page.evaluate(() => window.__valesta.goStep('comps', 'comparables.3.condition'));
  await soon(page, () => document.activeElement.dataset.bind === 'comparables.3.condition');
  assert.deepEqual(await page.$$eval('.comp.open', (els) => els.map((e) => e.dataset.i)), ['3']);
  await page.click('.comp.open [data-action="comp-dup"]');
  await page.waitForSelector('.comp.open[data-i="4"]');
  const all = (await state(page)).comparables;
  assert.equal(all.length, n + 1);
  assert.equal(all[4].price, all[3].price);
  assert.notEqual(all[4].id, all[3].id);
  await page.click('#tab-body [data-action="paste"]');
  await page.waitForSelector('#dlg.dlg-paste[open]');
});

// ---------- levels ----------
const level = (page, f) => page.locator(`.rate[data-f="${f}"]`);
test('steps: a level is a touch on one of five signs; it says whether it follows the data and can follow them again', async (t) => {
  const page = await example(t, 'adjust');
  const cond = level(page, 'cond');
  const of = async () => { const c = (await state(page)).comparables[0]; return [c.ratings.cond, !!c.follow.cond]; };
  const [was] = await of();
  assert.deepEqual(await of(), [was, true]);
  assert.match(await cond.innerText(), /automatico/);
  assert.equal(await cond.locator('input[type="radio"]').count(), 5);
  await cond.locator('label', { hasText: '++' }).click();
  await soon(page, () => window.__valesta.state.comparables[0].ratings.cond === 2);
  assert.deepEqual(await of(), [2, false]);
  assert.match(await cond.innerText(), /Molto migliore/);
  assert.match(await cond.innerText(), /scelto da te/);
  assert.equal(await cond.locator('.rnote').isVisible(), true, 'a reason can be written');
  await cond.locator('[data-action="level-auto"]').click();
  await soon(page, () => window.__valesta.state.comparables[0].follow.cond === true);
  assert.deepEqual(await of(), [was, true]);
  assert.match(await cond.innerText(), /automatico/);
  // The location belongs to the valuer; the arrows of the keyboard move the level.
  const loc = level(page, 'loc');
  assert.doesNotMatch(await loc.innerText(), /automatico/);
  await loc.locator('input:checked').focus();
  await page.keyboard.press('ArrowRight');
  await soon(page, () => window.__valesta.state.comparables[0].ratings.loc === 1);
  assert.ok(await loc.locator('input:checked').evaluate((x) => x === document.activeElement), 'the focus stays');
});
test('steps: a factor that nobody gave data for says so and is not called equal; a plot has only the factors of a plot', async (t) => {
  const page = await example(t, 'adjust');
  // In the example no listing tells the orientation.
  const orient = level(page, 'orient');
  const cell = () => page.locator('.mx tbody tr', { hasText: 'Orientamento' }).locator('td').first().innerText();
  assert.match(await orient.innerText(), /Senza dati\s+nessun aggiustamento/);
  assert.equal((await cell()).trim(), '·');
  assert.match(await page.locator('#mx-wrap + .hint').innerText(), /Punto: senza dati/);
  // A person who has seen both can say it: from then on it is a level like the others.
  await orient.locator('input[value="1"]').check({ force: true });
  await soon(page, () => window.__valesta.state.comparables[0].ratings.orient === 1);
  await soon(page, () => /Migliore/.test(document.querySelector('.rate[data-f="orient"]').innerText));
  assert.match(await orient.innerText(), /scelto da te/);
  assert.equal((await cell()).trim(), '+');
  // The factors of a building make no sense for a plot: neither in the table, nor in the levels, nor among the weights.
  const shown = () => page.evaluate(() => [[...document.querySelectorAll('.rate')].map((r) => r.dataset.f), document.querySelectorAll('.mx tbody tr').length]);
  assert.deepEqual([(await shown())[0].length, (await shown())[1]], [12, 12]);
  await page.evaluate(() => {
    const st = window.__valesta.state;
    const plot = (x) => { for (const [k, v] of Object.entries(x)) if (typeof v === 'boolean' || (typeof v === 'number' && !/^(areaBuilt|price|lat|lon)$/.test(k)) || /^(condition|energyCert|orientation)$/.test(k)) x[k] = k === 'include' ? v : typeof v === 'string' ? '' : null; };
    plot(st.subject);
    st.subject.propertyType = { code: 'LND.AGRICULTURAL' };
    st.comparables.forEach((c) => { plot(c); c.ratings = {}; c.ratingNotes = {}; delete c.kOverride; });
    window.AppCore.applySuggestions(st);
  });
  await go(page, 'areas');
  await put(page, 'subject.areaBuilt', 120);
  await soon(page, () => window.__valesta.result.relevant.length === 3);
  await go(page, 'adjust');
  assert.deepEqual(await shown(), [['loc', 'size', 'orient'], 3]);
  await page.locator('details[data-fold="weights"] summary').click();
  assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('.dl input[data-kind="pct"]')].map((x) => x.dataset.bind)), ['factors.0.delta', 'factors.1.delta', 'factors.7.delta'], 'each with its own place in the list');
});
test('steps: the heads of the table of the levels choose the comparable; what is rare waits in a closed part', async (t) => {
  const page = await example(t, 'adjust', PHONE);
  await page.click('.mx thead button >> nth=2');
  assert.match(await page.innerText('.rates h3'), /T3/);
  assert.match(await page.innerText('.rates'), /Via del Ginepro 14/);
  assert.equal(await level(page, 'cond').locator('input').first().getAttribute('data-bind'), 'comparables.2.ratings.cond');
  const weights = page.locator('details[data-fold="weights"]');
  assert.equal(await weights.evaluate((d) => d.open), false);
  await weights.locator('summary').click();
  await page.waitForSelector('[data-bind="factors.0.delta"]');
  assert.equal(await weights.locator('[data-bind="settings.scalePreset"]').isVisible(), true);
  // All the levels from the data, and back.
  let asked = 0;
  page.on('dialog', (d) => { asked += 1; d.dismiss(); });
  const of = async () => (await state(page)).comparables.map((c) => [c.id, c.ratings, c.follow]);
  await level(page, 'cond').locator('label', { hasText: '−−' }).click();
  await soon(page, () => window.__valesta.state.comparables[2].ratings.cond === -2);
  const mine = await of();
  await page.click('[data-action="suggest-all"]');
  assert.notDeepEqual(await of(), mine);
  await page.click('.toast.show button');
  assert.deepEqual(await of(), mine);
  assert.equal(asked, 0);
});

// ---------- amounts ----------
test('steps: an amount has its thousands and is read with them, in every step and in the way of each language', async (t) => {
  for (const [locale, typed, shown] of [['it-IT', '12.500', '12.500'], ['en-GB', '12,500', '12,500']]) {
    const page = await example(t, 'comps', { locale });
    const price = '[data-bind="comparables.0.price"]';
    assert.equal(await page.inputValue(price), locale === 'it-IT' ? '245.000' : '579,000');
    for (const [step, path] of [['comps', 'comparables.0.price'], ['marketdata', 'market.cityAvg'], ['marketdata', 'market.series.0.v'], ['marketdata', 'market.districts.0.v'],
      ['methods', 'approaches.cost.landValue'], ['methods', 'approaches.residual.buildCost'], ['result', 'settings.annex.parking']]) {
      await go(page, step);
      if (step === 'methods') await page.evaluate((k) => { const x = document.querySelector(`[data-bind="approaches.${k}.on"]`); if (!x.checked) x.click(); }, path.split('.')[1]);
      await unfold(page);
      const field = page.locator(`[data-bind="${path}"]`);
      await field.fill(typed);
      await field.blur();
      const [v, now] = [await page.evaluate((p) => p.split('.').reduce((o, k) => o[k], window.__valesta.state), path), await field.inputValue()];
      assert.deepEqual([v, now], [12500, shown], `${locale} ${path}`);
    }
  }
});

// ---------- the other methods ----------
test('steps: a method that is not used is a line and a switch; its fields and the weights come with it', async (t) => {
  const page = await example(t, 'methods', PHONE);
  assert.equal(await page.locator('#tab-body input:not([type="checkbox"])').count(), 0);
  assert.equal(await page.locator('#tab-body input[type="checkbox"]').count(), 3);
  assert.equal(await page.locator('[data-live="ap-recon"]').count(), 0, 'nothing to put together yet');
  const on = page.locator('[data-bind="approaches.income.on"]');
  await on.focus(); // with the keyboard: in Safari a switch that is clicked does not take the focus
  await page.keyboard.press('Space');
  await page.waitForSelector('[data-bind="approaches.income.rentMonthly"]');
  assert.ok(await on.evaluate((x) => x === document.activeElement), 'the focus stays on the switch');
  assert.equal(await page.locator('[data-bind^="approaches.cost."]').count(), 1);
  assert.deepEqual(await page.$$eval('[data-bind^="approaches.weights."]', (e) => e.map((x) => x.dataset.bind.split('.')[2])), ['market', 'income']);
  await page.fill('[data-bind="approaches.income.rentMonthly"]', '950');
  await page.fill('[data-bind="approaches.income.capRate"]', '5');
  await soon(page, () => /€/.test(document.querySelector('[data-live="ap"][data-k="income"]').textContent));
  await on.uncheck();
  await soon(page, () => !document.querySelector('[data-bind="approaches.income.rentMonthly"]'));
  assert.equal((await state(page)).approaches.income.rentMonthly, 950, 'what was written is kept');
});

// ---------- result ----------
test('steps: the result draws the value among the comparables; a point says what its comparable gives', async (t) => {
  for (const o of [PHONE, { viewport: { width: 1440, height: 900 } }]) {
    const page = await example(t, 'result', o);
    const used = (await state(page)).comparables.filter((c) => c.include !== false).length;
    assert.match(await page.innerText('.res-top'), /227\.000\u00a0€/);
    assert.equal(await page.locator('.res-top .vp-dot').count(), used);
    await page.click('.res-top .vp-dot >> nth=0');
    await soon(page, () => /Peso|peso/.test(document.querySelector('.res-top .q-point').textContent));
    // The figures under the drawing: each one a title and a number, on one line each.
    const tiles = await page.$$eval('.res-top .fig', (els) => els.map((e) => { const b = e.querySelector('b'); return [b.textContent, b.offsetHeight / parseFloat(getComputedStyle(b).lineHeight)]; }));
    assert.ok(tiles.length >= 5, JSON.stringify(tiles));
    assert.deepEqual(tiles.filter(([, lines]) => lines > 1.3), []);
    // What each comparable weighs is all in view, and leads to its levels.
    await page.click('.contrib tbody tr:nth-child(2) button');
    await soon(page, () => window.__valesta.step === 'adjust' && /T2/.test(document.querySelector('.rates h3').textContent));
  }
});
test('steps: the parameters of the result are closed and say which ones count; the line follows them', async (t) => {
  const page = await example(t, 'result', PHONE);
  const part = page.locator('details[data-fold="params"]');
  assert.equal(await part.evaluate((d) => d.open), false);
  const line = async () => (await part.locator('summary .sub').textContent()).replace(/\s+/g, ' ');
  assert.match(await line(), /Media ponderata/);
  assert.match(await line(), /0,9\d?/);
  await part.locator('summary').click();
  await page.selectOption('[data-bind="settings.estimator"]', 'median');
  await soon(page, () => /Mediana/.test(document.querySelector('details[data-fold="params"] .sub').textContent));
  for (const k of ['source-weights', 'mx', 'srcv']) assert.equal(await page.locator(`details[data-fold="${k}"]`).evaluate((d) => d.open), false, k);
  // A path of a parameter, as a check has it, opens the part.
  await go(page, 'comps');
  await page.evaluate(() => window.__valesta.goStep('result', 'settings.negotiationDefault'));
  await soon(page, () => document.activeElement.dataset.bind === 'settings.negotiationDefault');
});

// ---------- checks ----------
test('steps: a check has its four answers in one piece, two by two on a phone', async (t) => {
  for (const [o, columns, rows] of [[PHONE, 2, 2], [{ viewport: { width: 1440, height: 900 } }, 4, 1]]) {
    const page = await example(t, 'checks', o);
    const cells = await page.$$eval('.chk-row .seg-st', (els) => els.map((e) => [...e.children].map((b) => { const r = b.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.height)]; })));
    assert.ok(cells.length >= 8);
    cells.forEach((c) => assert.deepEqual([new Set(c.map((x) => x[0])).size, new Set(c.map((x) => x[1])).size], [columns, rows], JSON.stringify(c)));
    if (columns === 2) assert.ok(cells.flat().every((x) => x[2] >= 40), 'the size of a finger');
  }
});
test('steps: a document keeps the name of its country; who reads another language is told so', async (t) => {
  const page = await example(t, 'checks', { locale: 'en-GB' });
  const doc = page.locator('.chk-row', { hasText: 'Planning and building permits' }).locator('.chk-doc');
  assert.equal((await doc.textContent()).trim(), 'Document in Spain: Certificado catastral · cédula de habitabilidad');
  assert.equal(await doc.locator('[lang]').getAttribute('lang'), 'es');
  const home = await example(t, 'checks');
  assert.equal((await home.locator('.chk-doc').first().textContent()).trim(), 'Ispezioni ipotecarie');
});
test('steps: the technical data of a check are closed and say what they hold', async (t) => {
  const page = await example(t, 'checks', PHONE);
  const sheet = page.locator('details[data-fold="tech-energy"]');
  const line = async () => (await sheet.locator('summary .sub').textContent()).trim();
  for (const k of ['energy', 'seismic', 'installations']) assert.equal(await page.locator(`details[data-fold="tech-${k}"]`).evaluate((d) => d.open), false, k);
  await sheet.locator('summary').click();
  await page.selectOption('[data-bind="technical.energy.class"]', 'B');
  await page.fill('[data-bind="technical.energy.ep"]', '68');
  await sheet.locator('summary').click();
  await soon(page, () => /\bB\b.*68 kWh/.test(document.querySelector('details[data-fold="tech-energy"] .sub').textContent));
  assert.match(await line(), /B/);
  // On a phone each system is a small card: every field has its name and its room.
  await page.locator('details[data-fold="tech-installations"] summary').click();
  await soon(page, () => document.querySelector('[data-bind="technical.systems.electrical.by"]').getBoundingClientRect().width > 110);
  assert.match(await page.locator('.tech-t tr', { has: page.locator('[data-bind="technical.systems.electrical.by"]') }).evaluate((tr) => [...tr.querySelectorAll('[data-l]')].map((x) => getComputedStyle(x, '::before').content).join(' ')), /Documentazione.*Data.*Ditta/);
});

// ---------- texts and chapters ----------
test('steps: the texts of the report are a list of titles with their first words; one is written and goes back', async (t) => {
  const page = await example(t, 'content', PHONE);
  assert.equal(await page.locator('#tab-body section.card').first().locator('[data-bind^="design.sections."]').count() > 10, true, 'the chapters first');
  assert.equal(await page.locator('details.txt-block').count(), 17);
  assert.equal(await page.locator('details.txt-block[open]').count(), 0);
  const lines = await page.$$eval('details.txt-block summary .sub', (els) => els.map((e) => e.textContent.trim()));
  assert.ok(lines.every((x) => x.length > 15 && !/[*]{2}/.test(x)), JSON.stringify(lines));
  const letter = page.locator('details[data-fold="txt-letter"]');
  assert.match(await letter.locator('summary').innerText(), /Lettera di presentazione\s*automatico/);
  await letter.locator('summary').click();
  const field = letter.locator('textarea');
  const auto = await field.inputValue();
  await field.fill('Gentile cliente, ecco la stima della casa.');
  await soon(page, () => /personalizzato/.test(document.querySelector('details[data-fold="txt-letter"] summary').textContent));
  await letter.locator('summary').click();
  await soon(page, () => /^Gentile cliente, ecco/.test(document.querySelector('details[data-fold="txt-letter"] .sub').textContent.trim()));
  await letter.locator('summary').click();
  await letter.locator('[data-action="txt-reset"]').click();
  await soon(page, () => /automatico/.test(document.querySelector('details[data-fold="txt-letter"] summary').textContent));
  assert.equal(await field.inputValue(), auto);
  assert.equal(await letter.evaluate((d) => d.open), true, 'it stays open');
});
test('steps: a chapter of one\'s own is ready to be written, and comes back when it was removed by mistake', async (t) => {
  const page = await example(t, 'content', PHONE);
  let asked = 0;
  page.on('dialog', (d) => { asked += 1; d.dismiss(); });
  await page.click('[data-action="cs-add"]');
  await soon(page, () => document.activeElement.dataset.bind === 'customSections.0.title');
  await page.keyboard.type('Urbanistica');
  await page.fill('[data-bind="customSections.0.body"]', 'Zona B del piano.');
  await page.click('[data-action="cs-del"]');
  assert.equal((await state(page)).customSections.length, 0);
  await page.click('.toast.show button');
  assert.deepEqual((await state(page)).customSections.map((c) => [c.title.it || c.title, c.body.it || c.body]), [['Urbanistica', 'Zona B del piano.']]);
  assert.equal(asked, 0);
});

// ---------- style ----------
test('steps: the six parts of the style are one line; on a phone it moves and the chosen part is in view', async (t) => {
  for (const o of [{ ...PHONE, viewport: { width: 360, height: 640 } }, { viewport: { width: 1440, height: 900 } }]) {
    const page = await example(t, 'style', o);
    const bar = page.locator('.st-tabs');
    assert.ok((await bar.boundingBox()).height < 58, 'one line');
    await page.locator('#st-tab-profile').focus();
    await page.keyboard.press('End');
    await soon(page, () => { const b = document.querySelector('.st-tabs').getBoundingClientRect(); const x = document.querySelector('#st-tab-pages').getBoundingClientRect(); return document.activeElement.id === 'st-tab-pages' && x.left >= b.left - 1 && x.right <= b.right + 1; });
  }
});
test('steps: a profile has one button and a list of what else can be done; to use one asks nothing and can be undone', async (t) => {
  const page = await example(t, 'style', PHONE);
  let asked = 0;
  page.on('dialog', (d) => { asked += 1; d.dismiss(); });
  const heights = await page.$$eval('.prof-actions', (els) => els.map((e) => new Set([...e.children].map((b) => Math.round(b.getBoundingClientRect().top + b.getBoundingClientRect().height / 2))).size));
  assert.deepEqual(new Set(heights), new Set([1]), 'the buttons of a card are on one line');
  const word = () => page.evaluate(() => [window.Valesta.state.brand.name, window.Valesta.state.brand.profileId]);
  await page.locator('.prof', { hasText: 'Mirador' }).locator('[data-action="prof-use"]').click();
  assert.deepEqual(await word(), ['Mirador Estates', 'example-mirador']);
  await page.click('.toast.show button');
  assert.deepEqual(await word(), ['Valesta', 'valesta']);
  // The other actions: words in a list, with the keyboard too.
  const card = page.locator('.prof', { hasText: 'Nordic' });
  await card.locator('[data-action="prof-more"]').click();
  assert.deepEqual(await page.$$eval('#pop .pop-i', (els) => els.map((e) => e.textContent.trim())), ['Rendi predefinito', 'Duplica', 'Esporta']);
  await page.keyboard.press('Escape');
  assert.equal(await page.evaluate(() => document.querySelector('#pop').hidden), true);
  await card.locator('[data-action="prof-more"]').click();
  await page.click('#pop [data-action="prof-default"]');
  await soon(page, () => /Predefinito/.test([...document.querySelectorAll('.prof')].find((x) => /Nordic/.test(x.textContent)).textContent));
  // A profile of one's own that was deleted comes back with one touch.
  await page.click('.prof-bar [data-action="prof-new"]');
  await page.fill('#dlg-name', 'Studio di prova');
  await page.keyboard.press('Enter');
  const mine = page.locator('.prof', { hasText: 'Studio di prova' });
  await mine.waitFor();
  await mine.locator('[data-action="prof-more"]').click();
  await page.click('#pop [data-action="prof-del"]');
  await soon(page, () => ![...document.querySelectorAll('.prof')].some((x) => /Studio di prova/.test(x.textContent)));
  await page.click('.toast.show button');
  await mine.waitFor();
  assert.equal(asked, 0);
});

// ---------- preview ----------
test('steps: the bar of the preview counts the pages with smaller text and leads to them', async (t) => {
  const page = await example(t, 'style', { viewport: { width: 1440, height: 900 } });
  const fit = page.locator('#pv-fit');
  await soon(page, () => /^\d+$/.test(document.querySelector('#pv-fit').textContent.trim()));
  const b = await fit.boundingBox();
  assert.ok(b.width >= 30 && b.width < 80, String(b.width));
  assert.match(await fit.getAttribute('aria-label'), /testo adattato in \d+ pag/);
  await fit.click();
  const items = await page.$$eval('#pop .pop-i', (els) => els.map((e) => [e.dataset.key, e.textContent.trim()]));
  assert.equal(String(items.length), (await fit.textContent()).trim());
  assert.match(items[0][1], /\d+\s*%/);
  await page.locator('#pop .pop-i').first().click();
  await soon(page, (n) => { const sc = document.querySelector('#pv-scroll').getBoundingClientRect(); const p = document.querySelector(`#report .page[data-page="${n}"]`).getBoundingClientRect(); return Math.abs(p.top - sc.top) < 30; }, items[0][0]);
  // The chapters say how many pages the report has.
  await page.click('#pv-chap');
  assert.match(await page.locator('#pop .pop-h').innerText(), /\d+ pagine A4/i);
});
test('steps: the preview opens on the page of the step and stays there when the panel changes its width', async (t) => {
  const page = await example(t, 'features', { viewport: { width: 1440, height: 900 } });
  const at = () => page.evaluate(() => { const sc = document.querySelector('#pv-scroll').getBoundingClientRect(); return Math.round(document.querySelector('#sec-description').closest('.page').getBoundingClientRect().top - sc.top); });
  await page.waitForTimeout(700);
  assert.ok(Math.abs(await at()) < 30, String(await at()));
  await page.setViewportSize({ width: 1700, height: 900 });
  await page.waitForTimeout(600);
  assert.ok(Math.abs(await at()) < 30, String(await at()));
});

test('steps: the preview shows the chapter of the step also when it begins half-way down a page', async (t) => {
  const page = await first(t, { viewport: { width: 1440, height: 900 } });
  await page.click('.hm-hero [data-action="new"]');
  await is(page, 'quick 1');
  await property(page);
  await next(page);
  await is(page, 'quick 2');
  await comparables(page);
  const at = (sel) => page.evaluate((x) => Math.round(document.querySelector(x).getBoundingClientRect().top - document.querySelector('#pv-scroll').getBoundingClientRect().top), sel);
  const near = (n) => n >= 0 && n < 60;
  const seen = async (sel) => { const y = await at(sel); return y >= 0 && y < await page.evaluate(() => document.querySelector('#pv-scroll').clientHeight / 2); };
  await go(page, 'adjust');
  await page.waitForTimeout(700);
  assert.equal(await page.evaluate(() => document.querySelector('#sec-homog').closest('.page') === document.querySelector('#sec-sample').closest('.page')), true, 'with few data the two chapters share a page');
  assert.ok(await seen('#sec-homog'), `the title of the adjustments at ${await at('#sec-homog')}`);
  // The same from the list of the chapters; the first chapter of a page shows the page from its top.
  await page.click('#pv-chap');
  await page.click('#pop [data-key="sec-sample"]');
  assert.ok(near(await at('.page:has(#sec-sample)')), `the page of the sample at ${await at('.page:has(#sec-sample)')}`);
  await page.click('#pv-chap');
  await page.click('#pop [data-key="sec-homog"]');
  assert.ok(await seen('#sec-homog'));
  // In a low panel the title comes to the top, and it is still there when the page is drawn again.
  await page.setViewportSize({ width: 1700, height: 560 });
  await page.waitForTimeout(600);
  await page.click('#pv-chap');
  await page.click('#pop [data-key="sec-homog"]');
  assert.ok(near(await at('#sec-homog')), `the title of the adjustments at ${await at('#sec-homog')}`);
  const drawn = await page.evaluateHandle(() => document.querySelector('#sec-homog'));
  await page.locator('.rate[data-f="loc"] label', { hasText: '++' }).click();
  await soon(page, (old) => document.querySelector('#sec-homog') !== old, drawn);
  assert.ok(near(await at('#sec-homog')), `after a change the title is at ${await at('#sec-homog')}`);
});

test('steps: the preview breaks the lines as the paper does, however small it is', async (t) => {
  const page = await example(t, 'sources', { viewport: { width: 1440, height: 900 }, locale: 'en-GB' });
  await soon(page, () => document.querySelectorAll('#report .page').length > 10);
  await page.waitForTimeout(600);
  // The sizes of the texts and of the pages, as the layout has them, when the pages are drawn at a quarter, a half and full size.
  const at = (z) => page.evaluate((zoom) => {
    document.querySelector('#report').style.setProperty('--zoom', zoom);
    const pages = [...document.querySelectorAll('#report .page')];
    return { texts: pages.map((p) => [...p.querySelectorAll('p, li, td')].reduce((n, x) => n + x.offsetHeight, 0)), cut: pages.filter((p) => { const b = p.querySelector('.pg-body'); return b && b.scrollHeight > b.clientHeight + 1; }).map((p) => p.dataset.page),
      page: Math.round(pages[1].getBoundingClientRect().width), step: Math.round(pages[3].getBoundingClientRect().top - pages[2].getBoundingClientRect().top), wide: Math.round(document.querySelector('#report').getBoundingClientRect().width),
      after: Math.round(document.querySelector('#pv-scroll').scrollHeight - document.querySelector('#pv-scroll').scrollTop - (pages.at(-1).getBoundingClientRect().bottom - document.querySelector('#pv-scroll').getBoundingClientRect().top)) };
  }, z);
  const full = await at(1);
  assert.deepEqual(full.cut, []);
  assert.ok(full.after >= 0 && full.after < 90, `nothing under the last page: ${full.after}`);
  for (const z of [0.5, 0.25]) {
    const small = await at(z);
    assert.deepEqual(small.texts, full.texts, `the same lines at ${z}`);
    assert.deepEqual(small.cut, [], `no page cut at ${z}`);
    assert.ok(small.after >= 0 && small.after < 90, `nothing under the last page at ${z}: ${small.after}`);
    // The pages take the room that they show.
    for (const k of ['page', 'step', 'wide']) assert.ok(Math.abs(small[k] - full[k] * z) <= 2, `${k} at ${z}: ${small[k]} for ${full[k]}`);
  }
});

// ---------- position ----------
test('steps: without outside maps the drawing of the position is low; with them it is a map', async (t) => {
  for (const o of [PHONE, { viewport: { width: 1920, height: 1300 } }]) {
    const page = await example(t, 'features', o);
    const h = (await box(page, '.loc-map')).height;
    assert.ok(h >= 160 && h <= 230, String(h));
  }
});

// ---------- titles and hints ----------
test('steps: the map stays in its frame when the browser brings one of its buttons in sight', async (t) => {
  const page = await example(t, 'features', PHONE);
  await page.waitForSelector('.mv-mk--subject svg');
  const seen = await page.evaluate(() => {
    const [map, button] = ['.mv', '[data-mv="locate"], [data-mv="center"]'].map((s) => document.querySelector(s));
    const at = () => [map.scrollLeft, map.scrollTop, button.getBoundingClientRect().top - map.getBoundingClientRect().top];
    const before = at();
    button.scrollIntoView({ block: 'center', inline: 'center' }); // as a reading voice does; the places far away are drawn out of the frame
    return [before, at()];
  });
  assert.deepEqual(seen[1], seen[0]);
});

test('steps: a title that takes the focus shows no frame; a hint never touches what is above it', async (t) => {
  const page = await example(t, 'identity', { viewport: { width: 1440, height: 900 } });
  await page.locator('#side [data-step="features"]').focus();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  const f = await page.evaluate(() => { const a = document.activeElement; const c = getComputedStyle(a); return [a.tagName, c.outlineStyle, c.boxShadow]; });
  if (/^H/.test(f[0])) assert.deepEqual(f.slice(1), ['none', 'none']);
  const close = [];
  for (const s of ['identity', 'features', 'areas', 'photos', 'comps', 'marketdata', 'sources', 'adjust', 'methods', 'result', 'checks', 'content', 'deliver']) {
    await go(page, s);
    await unfold(page);
    close.push(...await page.evaluate((step) => [...document.querySelectorAll('#tab-body .hint')].filter((h) => h.offsetHeight && h.previousElementSibling && h.previousElementSibling.offsetHeight).map((h) => {
      const up = h.previousElementSibling; const gap = h.getBoundingClientRect().top + parseFloat(getComputedStyle(h).paddingTop) - up.getBoundingClientRect().bottom;
      return gap < (/^H\d$/.test(up.tagName) ? 1.9 : 5.5) && h.getBoundingClientRect().left < up.getBoundingClientRect().right && getComputedStyle(h.parentElement).display !== 'flex' ? `${step}: ${up.className || up.tagName} ${Math.round(gap)} "${h.textContent.slice(0, 30)}"` : null;
    }).filter(Boolean), s));
  }
  for (const k of ['profile', 'model', 'brand', 'cover', 'type', 'pages']) {
    if (k === 'profile') await go(page, 'style');
    await page.click(`#st-tab-${k}`);
    close.push(...await page.evaluate((step) => [...document.querySelectorAll('#tab-body .hint')].filter((h) => h.offsetHeight && h.previousElementSibling && h.previousElementSibling.offsetHeight).map((h) => {
      const up = h.previousElementSibling; const gap = h.getBoundingClientRect().top + parseFloat(getComputedStyle(h).paddingTop) - up.getBoundingClientRect().bottom;
      return gap < (/^H\d$/.test(up.tagName) ? 1.9 : 3.5) && getComputedStyle(h.parentElement).display !== 'flex' ? `style ${step}: ${up.className || up.tagName} ${Math.round(gap)} "${h.textContent.slice(0, 30)}"` : null;
    }).filter(Boolean), k));
  }
  assert.deepEqual(close, []);
});

// ---------- how solid the value is ----------
test('steps: the drawings of the solidity can be read on a phone and in the dark, and no word stands on a bar', async (t) => {
  for (const o of [Object.assign({ colorScheme: 'dark' }, PHONE), { viewport: { width: 1440, height: 900 }, colorScheme: 'dark' }, PHONE]) {
    const page = await example(t, 'checks', o);
    const card = page.locator('#tab-body .rob');
    await card.waitFor();
    const words = await card.evaluate((root) => {
      const lum = (c) => { const [r, g, b] = c.match(/[\d.]+/g).slice(0, 3).map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
      const back = lum(getComputedStyle(root.closest('.card')).backgroundColor);
      return [...root.querySelectorAll('*')].filter((e) => e.offsetHeight && [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim())).map((e) => {
        const c = getComputedStyle(e); const l = lum(c.color); const r = e.getBoundingClientRect();
        return { text: e.textContent.trim(), size: parseFloat(c.fontSize), ratio: (Math.max(l, back) + 0.05) / (Math.min(l, back) + 0.05), r: [r.left, r.top, r.right, r.bottom] };
      });
    });
    assert.deepEqual(words.filter((w) => w.size < 12 || w.ratio < 4.5).map((w) => w.text), []);
    const bars = await card.evaluate((root) => [...root.querySelectorAll('.vp-bar, .wo-bar')].map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }));
    assert.ok(bars.length > 8, String(bars.length));
    const over = words.filter((w) => bars.some((b) => Math.min(b[2], w.r[2]) - Math.max(b[0], w.r[0]) > 1 && Math.min(b[3], w.r[3]) - Math.max(b[1], w.r[1]) > 1));
    assert.deepEqual(over.map((w) => w.text), []);
    // No two prices of the line touch each other.
    const line = await card.evaluate((root) => [...root.querySelectorAll('.vp-axis .vp-tick')].map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.right]; }));
    line.slice(1).forEach((x, i) => assert.ok(x[0] > line[i][1] + 4, JSON.stringify(line)));
    // Each comparable has its line with its number.
    assert.deepEqual(await card.evaluate((root) => [...root.querySelectorAll('.wo li')].map((e) => e.firstElementChild.textContent)), ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']);
    assert.match(await card.locator('.wo li').nth(2).innerText(), /[+−]?\d,\d\s?%/);
  }
});

// ---------- text boxes, delivery ----------
test('steps: a text box is as high as its text', async (t) => {
  const page = await example(t, 'features', PHONE);
  const cut = () => page.$$eval('#tab-body textarea', (els) => els.filter((e) => e.offsetHeight && e.scrollHeight > e.clientHeight + 2).map((e) => e.dataset.bind));
  await unfold(page);
  assert.deepEqual(await cut(), []);
  // It grows while somebody writes, and an empty one keeps room for some lines.
  const notes = page.locator('[data-bind="subject.notes"]');
  const empty = (await notes.boundingBox()).height;
  assert.ok(empty >= 60, String(empty));
  await notes.fill('Una riga.\n'.repeat(12));
  assert.ok((await notes.boundingBox()).height > empty + 100);
  assert.deepEqual(await cut(), []);
});
test('steps: the delivery starts with the PDF, and no tile cuts its words', async (t) => {
  for (const o of [{ viewport: { width: 1440, height: 900 } }, PHONE]) {
    const page = await example(t, 'deliver', o);
    const tiles = await page.$$eval('#tab-body .ocard', (els) => els.map((e) => { const r = e.getBoundingClientRect(); return { a: e.dataset.action, x: r.left, y: r.top, right: r.right, cut: e.scrollHeight > e.clientHeight + 1 }; }));
    assert.deepEqual(tiles.filter((x) => x.cut), []);
    const seen = tiles.slice().sort((a, b) => a.y - b.y || a.x - b.x).map((x) => x.a);
    assert.equal(seen[0], 'print');
    assert.deepEqual(seen, tiles.map((x) => x.a), 'the order on the screen is the order of the keyboard');
  }
});
test('steps: the bar of the profile explains itself only in the part of the profiles', async (t) => {
  const page = await example(t, 'style', PHONE);
  assert.equal(await page.locator('.prof-bar .pb-hint').isVisible(), true);
  await page.click('#st-tab-cover');
  assert.equal(await page.locator('.prof-bar .pb-hint').count(), 0);
  assert.equal(await page.locator('.prof-bar .pb-name').innerText(), 'Valesta');
  // The examples say once that they are examples.
  await page.click('#st-tab-profile');
  assert.deepEqual(await page.$$eval('.prof-meta b', (els) => els.map((e) => e.textContent)), ['Valesta', 'Casa Aurora', 'Mirador Estates', 'Nordic Homes']);
});

// Safari on a Mac makes a grey button of a list of choices: here it is a field like the ones near it, also in the dark, and its arrow is on it.
test('steps: a list of choices looks like the other fields, in every browser', async (t) => {
  const page = await example(t, 'features', { viewport: { width: 1360, height: 860 }, deviceScaleFactor: 2 });
  await page.locator('[data-bind="subject.floor"]').scrollIntoViewIfNeeded();
  // The colours of a part of a field, as they are on the screen: x and w from the left or, less than zero, from the right.
  const colours = async (name, x, w) => {
    const b = await box(page, `[data-bind="${name}"]`);
    const shot = await page.screenshot({ clip: { x: x < 0 ? b.x + b.width + x : b.x + x, y: b.y + 4, width: w, height: b.height - 8 } });
    return page.evaluate(async (png) => {
      const img = new Image();
      img.src = `data:image/png;base64,${png}`;
      await img.decode();
      const c = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height }).getContext('2d');
      c.drawImage(img, 0, 0);
      const { data } = c.getImageData(0, 0, img.width, img.height);
      return [...new Set(Array.from({ length: data.length / 4 }, (_, i) => data.slice(i * 4, i * 4 + 3).join()))];
    }, shot.toString('base64'));
  };
  // The figures of a number have one width, a name does not: its hyphen would stand apart (Emilia - Romagna).
  const figures = (name) => page.locator(`[data-bind="${name}"]`).first().evaluate((e) => getComputedStyle(e).fontVariantNumeric);
  assert.deepEqual(await Promise.all(['subject.region', 'subject.orientation', 'subject.yearBuilt'].map(figures)), ['normal', 'normal', 'tabular-nums']);
  for (const theme of ['light', 'dark']) {
    await page.evaluate((x) => { document.documentElement.dataset.theme = x; }, theme);
    await page.waitForTimeout(300);
    assert.deepEqual(await colours('subject.floor', 4, 6), await colours('subject.yearBuilt', 4, 6), `${theme}: the ground`);
    assert.ok((await colours('subject.floor', -24, 22)).length > 1, `${theme}: the arrow`);
  }
});

// ---------- questions ----------
test('steps: the app asks in its own window before it deletes a valuation or prints a page that is cut', async (t) => {
  const page = await example(t, 'deliver', { viewport: { width: 1440, height: 900 } });
  let native = 0;
  page.on('dialog', (d) => { native += 1; d.dismiss(); });
  await page.evaluate(() => { window.printed = 0; window.print = () => { window.printed += 1; }; });
  await page.evaluate(() => { const V = window.Valesta; V.beginChange(); V.state.design = Object.assign({}, V.state.design, { autoFit: false }); V.state.texts = Object.assign({}, V.state.texts, { location: { it: 'Una frase lunga che riempie la pagina. '.repeat(400) } }); V.commitChange(); });
  await page.waitForTimeout(600);
  await page.click('[data-action="print"]:visible');
  await soon(page, () => document.querySelector('#dlg').open);
  assert.match(await page.locator('#dlg .dlg-body').innerText(), /\d/);
  await page.click('#dlg [data-action="dlg-pick"][data-v="see"]');
  await soon(page, () => { const p = document.querySelector('#report .page.overflow'); const sc = document.querySelector('#pv-scroll').getBoundingClientRect(); return !!p && Math.abs(p.getBoundingClientRect().top - sc.top) < 30; });
  assert.equal(await page.evaluate(() => window.printed), 0);
  await page.click('[data-action="print"]:visible');
  await page.click('#dlg [data-action="dlg-pick"][data-v="go"]');
  await soon(page, () => window.printed === 1);
  assert.equal(native, 0);
});
