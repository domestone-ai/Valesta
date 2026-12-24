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
// "Prepare with your AI": the instruction copied, the answer of a chat pasted, the data that enter as proposals. On a computer and
// on a phone, with the real answers of tests/fixtures.
// Run: node --test e2e/   (after a build: python -I build.py)
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { COMPUTER, PHONE, first, is, state, soon, put, overflow } = require('./page-kit.js');

const answer = (n) => fs.readFileSync(path.join(__dirname, '..', 'tests', 'fixtures', `chat-answer-${n}.txt`), 'utf8');
const CLIPBOARD = { permissions: ['clipboard-read', 'clipboard-write'] };
const text = (page) => page.innerText('#dlg');
const open = (page) => page.isVisible('#dlg.dlg-paste');
const use = (page) => page.click('#dlg [data-action="pb-use"]');
const paste = (page, s) => page.fill('#pb-in', s);
// A new valuation with the window open.
async function begin(page) {
  await page.click('.hm-hero [data-action="new"]');
  await is(page, 'quick 1');
  await page.click('.q-ways [data-action="paste"]');
  await page.waitForSelector('#dlg.dlg-paste[open]');
}

for (const [where, screen] of [['computer', COMPUTER], ['phone', PHONE]]) {
  test(`with a chat on a ${where}: copy the instruction, paste the answer, see what it holds, and the value and the report are there`, async (t) => {
    const page = await first(t, Object.assign({}, screen, CLIPBOARD));
    await begin(page);
    assert.match(await page.innerText('#dlg-title'), /Prepara con la tua IA/);
    assert.ok(await overflow(page) <= 0, 'nothing wider than the screen');
    assert.ok(await page.evaluate(() => { const d = document.querySelector('#dlg'); return d.scrollWidth <= d.clientWidth; }), 'nothing wider than the window');
    await page.click('[data-action="pb-copy"]');
    await soon(page, () => /incollala nella tua chat/.test(document.querySelector('#pb-done').textContent));
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    assert.match(copied, /"valesta": 1/);
    assert.match(copied, /Paese: Italia\. Importi in EUR/);
    assert.equal(await page.isVisible('#pb-foot'), false, 'nothing to use yet');

    await paste(page, `Ecco i dati che ho trovato.\n\n${answer(4)}`);
    await page.waitForSelector('.pst-found');
    const seen = await page.innerText('.pst-found');
    assert.match(seen, /via delle Magnolie 12/);
    assert.match(seen, /Indirizzo.*\n.*Comune.*\n.*Zona.*\n.*Tipo.*\n.*Superficie: 92 m²/, 'first what a person looks for');
    assert.match(seen, /Anno di costruzione: 1978/, 'a year has no thousands');
    assert.match(seen, /Consumo: 142 kWh\/\u2060?m²/);
    assert.match(seen, /Data del sopralluogo: 22 dic 2026/);
    assert.match(seen, /Ambienti: 6 elementi/);
    assert.equal(await page.inputValue('#pb-who'), 'Claude', 'the name that the chat gives itself, to correct when it is wrong');
    assert.match(seen, /6 annunci/);
    assert.match(seen, /via dei Tigli.*238\.000.*2026/, 'the date of the listing is there to be checked');
    assert.match(seen, /via Olmo.*2018\s*controlla la data/, 'a date that cannot be right is marked');
    assert.equal(await page.isVisible('[data-action="pb-copy"]'), false, 'what the answer holds takes the place of the steps');
    assert.match(seen, /Che cosa manca, secondo la tua IA/);
    assert.equal((await state(page)).comparables.length, 0, 'nothing is written before the person says so');
    await use(page);
    await is(page, 'quick 3');
    assert.equal(await open(page), false);
    const st = await state(page);
    assert.equal(st.subject.areaBuilt, 92);
    assert.equal(st.comparables.length, 6);
    assert.equal(st.subject.rooms.length, 6);
    assert.equal(st.aiLog.length, 1, 'one proposal to review');
    assert.equal(st.aiLog[0].provider, 'Claude');
    const total = await page.evaluate(() => window.__valesta.result.total);
    assert.ok(total > 205000 && total < 235000, String(total));
    assert.match(await page.innerText('.q-bar'), /bozza da controllare/);
    await page.waitForTimeout(400);
    assert.ok(await page.evaluate(() => document.querySelector('#toast').getBoundingClientRect().bottom <= document.querySelector('.q-bar').getBoundingClientRect().top), 'the notice does not cover the value');
    assert.ok(await overflow(page) <= 0);
    const report = await page.evaluate(() => window.__valesta.buildReportHtml());
    assert.match(report, /\(Claude\)/, 'the report says that an AI was used, and which one');
    await soon(page, () => window.ValestaStore.list().then((l) => l.length === 1)); // the valuation is kept

    await page.click('#toast button');
    await soon(page, () => window.__valesta.state.comparables.length === 0 && !window.__valesta.state.subject.address);
  });
}

test('an answer that holds no data says why and what to do; the window stays as it is', async (t) => {
  const page = await first(t);
  await begin(page);
  for (const [given, says] of [['Certo! Dimmi pure dove si trova l’immobile.', /non ci sono dati per Valesta/], ['x'.repeat(300001), /troppo lungo/]]) {
    await paste(page, given);
    await page.waitForSelector('.pst-bad');
    assert.match(await page.innerText('.pst-bad'), says);
    assert.equal(await page.isVisible('#pb-foot'), false);
  }
  await page.click('#pb-see summary');
  await soon(page, () => document.querySelector('#pb-text').value.length > 1000);
  await paste(page, await page.inputValue('#pb-text'));
  await soon(page, () => /Questa è l’istruzione, non la risposta/.test((document.querySelector('.pst-bad') || {}).textContent || ''));
  await paste(page, '');
  await page.waitForSelector('.pst-bad', { state: 'detached' });
});

test('an answer cut in the middle gives the part that is complete, and says it; a listing without its price is marked', async (t) => {
  const page = await first(t);
  await begin(page);
  const whole = answer(1);
  await paste(page, whole.slice(0, whole.indexOf('"address":"via Betulla"')));
  await page.waitForSelector('.pst-found');
  assert.match(await text(page), /La risposta finisce a metà/);
  assert.match(await text(page), /4 annunci/);
  await page.click('[data-action="pb-again"]');
  await paste(page, '{"valesta":1,"fields":{"subject.colour":"rosso"},"comparables":[{"address":"Via Uno 1","areaBuilt":80}]}');
  await page.waitForSelector('.pst-found');
  assert.match(await text(page), /Via Uno 1.*\s+manca il prezzo/);
  assert.match(await text(page), /Valesta non li riconosce[\s\S]*rosso/);
  await use(page);
  await is(page, 'quick 1', 'the first thing that is missing');
  assert.match(await page.innerText('.q-bar'), /tipo di immobile/);
});

test('what the person had written is replaced only where the answer says something else, and the preview shows it; the same answer twice is nothing new', async (t) => {
  const page = await first(t);
  await page.click('.hm-hero [data-action="new"]');
  await is(page, 'quick 1');
  await put(page, 'subject.address', 'Via Vecchia 3');
  await page.click('.q-ways [data-action="paste"]');
  await paste(page, answer(5));
  await page.waitForSelector('.pst-found');
  assert.match(await page.innerText('.pst-own'), /Via Vecchia 3 → /);
  assert.equal(await page.locator('.pst-own s').count(), 1, 'only what was there is struck through');
  await use(page);
  await is(page, 'quick 3');
  await page.click('.q-nav [data-key="2"]');
  await page.click('[data-action="paste"]');
  await paste(page, answer(5));
  await page.waitForSelector('.pst-found');
  assert.match(await text(page), /Questi dati ci sono già tutti/);
  assert.equal(await page.isVisible('[data-action="pb-use"]'), false);
});

test('from the example, and from the list, the data go in a valuation of their own', async (t) => {
  const page = await first(t);
  await page.click('.hm-hero [data-action="home-demo"]');
  await is(page, 'quick 3');
  const example = (await state(page)).meta.id;
  await page.click('.q-nav [data-key="1"]');
  await page.click('.q-ways [data-action="paste"]');
  await paste(page, answer(4));
  await page.waitForSelector('.pst-found');
  assert.equal(await page.locator('.pst-own s').count(), 0, 'nothing of the example is replaced');
  await use(page);
  await is(page, 'quick 3');
  const own = await state(page);
  assert.notEqual(own.meta.id, example);
  assert.equal(own.comparables.length, 6, 'not those of the example');
  await page.evaluate(() => window.__valesta.goHome());
  await is(page, 'home');
  await page.keyboard.press('Control+k');
  await page.fill('#pal-input', 'prepara con');
  await page.keyboard.press('Enter');
  await page.waitForSelector('#dlg.dlg-paste[open]');
  await paste(page, answer(5));
  await page.waitForSelector('.pst-found');
  await use(page);
  await is(page, 'quick 3');
  assert.notEqual((await state(page)).meta.id, own.meta.id);
  await soon(page, () => window.ValestaStore.list().then((l) => l.length === 2));
});

test('where the page cannot copy or paste, the way by hand is ready', async (t) => {
  const page = await first(t, PHONE);
  await page.evaluate(() => { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: () => Promise.reject(new Error('no')), readText: () => Promise.reject(new Error('no')) } }); document.execCommand = () => false; });
  await begin(page);
  await page.click('[data-action="pb-copy"]');
  await soon(page, () => /copialo a mano/.test(document.querySelector('#pb-done').textContent));
  await soon(page, () => { const a = document.activeElement; return a.id === 'pb-text' && a.selectionStart === 0 && a.selectionEnd === a.value.length && a.value.length > 1000; });
  await page.click('[data-action="pb-paste"]');
  await soon(page, () => /scegli «Incolla»/.test((document.querySelector('.pst-bad') || {}).textContent || ''));
  assert.equal(await page.evaluate(() => document.activeElement.id), 'pb-in');
});

test('the assistant without a service shows the two ways; from the steps the data bring to the result', async (t) => {
  const page = await first(t);
  await page.click('.hm-hero [data-action="new"]');
  await is(page, 'quick 1');
  await page.click('[data-action="q-steps"]');
  await is(page, 'step features');
  await page.click('.rail-btn[data-ctx="ai"], [data-ctx="ai"]');
  await page.waitForSelector('#ai-panel [data-action="paste"]');
  assert.ok(await page.isVisible('#ai-panel .ai-ways [data-ai="settings"]'), 'and the way with a key or a local AI');
  await page.click('#ai-panel [data-action="paste"]');
  await paste(page, answer(4));
  await page.waitForSelector('.pst-found');
  await use(page);
  await is(page, 'step result');
});

test('the proposal shows every change: address, price and area of each listing, all the lines on request; a refusal takes them all back', async (t) => {
  const page = await first(t);
  await begin(page);
  await paste(page, answer(4));
  await page.waitForSelector('.pst-found');
  await use(page);
  await is(page, 'quick 3');
  await page.click('.q-ai [data-ctx="ai"]');
  await page.waitForSelector('.aip');
  assert.equal(await page.isVisible('.aip-more li'), false);
  await page.click('.aip-more summary');
  await page.waitForSelector('.aip-more li'); // drawn with the next frame
  const said = await page.innerText('.aip');
  assert.match(said, /via Acero.*262\.000.*108 m²/);
  assert.match(said, /Consumo: 142/);
  assert.doesNotMatch(said, /Energy|Kwh/);
  assert.match(said, /Che cosa manca, secondo la tua IA/);
  await page.click('[data-action="aiq-reject"]');
  await soon(page, () => window.__valesta.state.comparables.length === 0 && !window.__valesta.state.subject.address);
  assert.match(await page.innerText('.q-need'), /tipo di immobile/);
});

test('every datum of the property and of a comparable has a name in the language of the app, also in the proposals', async (t) => {
  const page = await first(t);
  const bad = await page.evaluate(() => {
    const own = Object.keys(AppCore.BLANK_SUBJECT).filter((k) => k !== 'gas').concat('locationDesc', 'environmentDesc', 'buildingDesc', 'annexDesc', 'energyKwh', 'areaUseful', 'price', 'source', 'sourceName', 'url', 'date', 'description', 'gardenM2', 'newBuild', 'include', 'negotiation');
    return own.filter((k) => window.__valesta.nameOf(`subject.${k}`).toLowerCase().replace(/ /g, '') === k.toLowerCase());
  });
  assert.deepEqual(bad, []);
});

test('the day of a sale that the answer does not say is marked and left empty; a listing without its day is seen today', async (t) => {
  const page = await first(t, COMPUTER);
  await begin(page);
  const today = await page.evaluate(() => AppCore.today());
  await paste(page, JSON.stringify({ valesta: 1, assistant: 'x', fields: {}, comparables: [
    { price: 231000, areaBuilt: 97, address: 'Via Tevere 9', source: 'cierre', description: 'Venduto a ottobre 2026.' }, { price: 228000, areaBuilt: 92, address: 'Via Verdi 3', source: 'portal' }] }));
  await page.waitForSelector('.pst-found');
  const seen = await page.innerText('.pst-found');
  assert.match(seen, /Via Tevere 9.*97 m²\s+controlla la data/);
  assert.doesNotMatch(seen, /Via Verdi 3.*controlla la data/);
  await use(page);
  await page.waitForFunction(() => !document.querySelector('#dlg[open]'));
  assert.deepEqual((await state(page)).comparables.map((c) => c.date), ['', today]);
});
