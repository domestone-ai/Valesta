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
// End-to-end tests of the main flows in a real browser: the installed Chrome or Edge, driven by playwright-core (no
// browser download). They need a build (python -I build.py). Every request to an outside service is stopped and
// recorded, so the tests also check that nothing leaves the device without the user's choice.
// Run: node --test e2e/
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { chromium } = require('playwright-core');

const DIST = path.join(__dirname, '..', 'dist');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.png': 'image/png', '.svg': 'image/svg+xml' };
let server = null;
let browser = null;
let base = '';

before(async () => {
  assert.ok(fs.existsSync(path.join(DIST, 'Valesta.html')), 'build first: python -I build.py');
  server = http.createServer((req, res) => {
    const rel = decodeURIComponent(new URL(req.url, 'http://local').pathname).replace(/^\/+/, '');
    const file = path.resolve(DIST, rel);
    if (!file.startsWith(DIST + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
  for (const channel of ['chrome', 'msedge']) {
    try { browser = await chromium.launch({ channel, headless: true, ignoreDefaultArgs: ['--hide-scrollbars'] }); break; } catch (e) { /* try the next browser */ }
  }
  assert.ok(browser, 'Chrome or Edge not found');
});

after(async () => {
  if (browser) await browser.close();
  if (server) server.close();
});

// A fresh browser profile in Italian; outside requests are aborted and recorded, script errors and CSP violations kept.
async function session(t, file) {
  const context = await browser.newContext({ locale: 'it-IT', acceptDownloads: true, viewport: { width: 1360, height: 900 } });
  const outside = [];
  await context.route((url) => !/^http:\/\/127\.0\.0\.1:\d+\//.test(url.href), (route) => { outside.push(route.request().url()); return route.abort(); });
  await context.addInitScript(() => {
    if (!localStorage.getItem('valesta-ui-lang')) localStorage.setItem('valesta-ui-lang', 'it');
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('page error: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|Cross-Origin Request Blocked/.test(m.text())) errors.push(m.text()); });
  await page.goto(`${base}/${file || 'Valesta.html'}`);
  await page.waitForFunction(() => !!window.__valesta);
  await page.evaluate(() => { if (window.__valesta.screen !== 'step') window.__valesta.goStep('identity'); }); // the first screen has tests of its own (start.e2e.test.js)
  await page.waitForSelector('#side [data-step]', { state: 'attached' });
  t.after(() => context.close());
  return { page, outside, errors };
}

// At this width (1360 px) the form and the document share the screen and the steps are a drawer (layout.js), opened from
// the strip at the top of the step, as a user does.
const openSteps = async (page) => {
  // After a change of the window size the layout settles in the next frame: wait two frames before reading it.
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  if (await page.evaluate(() => document.getElementById('app').dataset.nav === 'drawer' && !document.getElementById('side').classList.contains('open'))) {
    await page.click('.step-strip [data-nav-toggle]');
    await page.waitForSelector('#side.open [data-step]');
  }
};
const goStep = async (page, step) => {
  await openSteps(page);
  await page.click(`#side [data-step="${step}"]`);
  await page.waitForSelector(`#side [data-step="${step}"][aria-current="step"]`, { state: 'attached' });
};
// A new valuation of an apartment, as a person begins it, then in its steps.
const newValuation = async (page, country) => {
  await openSteps(page);
  await page.click('#side [data-action="new"]');
  if (country) await page.selectOption('#q-country', country);
  await page.click('[data-action="q-type"][data-key="RES.APARTMENT"]');
  await page.click('[data-action="q-steps"]');
  await page.waitForSelector('#side [data-step="features"][aria-current="step"]', { state: 'attached' });
};
const topValue = (page) => page.textContent('.top [data-action="goto-step"][data-key="result"]');

for (const file of ['Valesta.html', 'Web/index.html']) {
  test(`${file}: every step opens with no script error, no CSP violation and no request to outside services`, async (t) => {
    const { page, outside, errors } = await session(t, file);
    const steps = await page.$$eval('#side [data-step]', (els) => els.map((e) => e.dataset.step));
    assert.ok(steps.length >= 12, `${steps.length} steps`);
    for (const s of steps) await goStep(page, s);
    assert.deepEqual(errors, []);
    assert.deepEqual(outside, []);
  });
}

test('layout: three modes, a divider moved with the keyboard, reset from the menu, the steps as a drawer when space is short', async (t) => {
  const { page, errors } = await session(t);
  const lay = () => page.evaluate(() => ({ mode: document.getElementById('app').dataset.layout, nav: document.getElementById('app').dataset.nav,
    ctx: Math.round(document.getElementById('ctx').getBoundingClientRect().width), now: Number(document.getElementById('ctx-resizer').getAttribute('aria-valuenow')) }));
  // 1360 px: form and document side by side, the steps in a drawer opened from the strip; Escape gives the focus back.
  assert.deepEqual((({ mode, nav }) => ({ mode, nav }))(await lay()), { mode: 'split', nav: 'drawer' });
  await page.click('.step-strip [data-nav-toggle]');
  await page.waitForSelector('#side.open [data-step][aria-current="step"]');
  assert.equal(await page.getAttribute('.step-strip [data-nav-toggle]', 'aria-expanded'), 'true');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.getElementById('side').classList.contains('open'));
  const back = await page.evaluate(() => ({ ok: document.activeElement.hasAttribute('data-nav-toggle'), el: document.activeElement.outerHTML.slice(0, 90) }));
  assert.ok(back.ok, `focus back on the button, not on ${back.el}`);
  // 1440 px: three columns; the divider moves by 24 px with the arrows, Enter restores the width chosen by the app.
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForFunction(() => document.getElementById('app').dataset.nav === 'side');
  const start = await lay();
  assert.ok(start.ctx >= 400 && start.now === start.ctx, JSON.stringify(start));
  await page.focus('#ctx-resizer');
  await page.keyboard.press('ArrowLeft');
  assert.equal((await lay()).now, start.now + 24);
  await page.keyboard.press('Enter');
  assert.equal((await lay()).now, start.now);
  // Document review: the steps go into the drawer and the document gets most of the width; the menu resets the layout.
  await page.click('[data-layout-mode="review"]');
  const review = await lay();
  assert.ok(review.mode === 'review' && review.nav === 'drawer' && review.ctx > start.ctx, JSON.stringify(review));
  await page.click('#menu-btn');
  await page.click('#menu [data-action="layout-reset"]');
  assert.deepEqual((({ mode, nav }) => ({ mode, nav }))(await lay()), { mode: 'split', nav: 'side' });
  assert.equal(JSON.parse(await page.evaluate(() => localStorage.getItem('valesta-layout'))).mode, 'split');
  assert.deepEqual(errors, []);
});

test('preview toolbar: the tools stay on one line on laptop screens; the status texts get shorter instead', async (t) => {
  const { page, errors } = await session(t);
  // A row is a group of tools whose vertical centres are less than 10 px apart.
  const rows = () => page.$$eval('.pv-toolbar > button, .pv-toolbar > .seg', (els) => els.filter((b) => b.offsetWidth).map((b) => { const r = b.getBoundingClientRect(); return Math.round(r.top + r.height / 2); })
    .sort((a, b) => a - b).filter((y, i, all) => i === 0 || y - all[i - 1] >= 10));
  for (const width of [1360, 1440, 1600]) {
    await page.setViewportSize({ width, height: 900 });
    await goStep(page, 'result');
    await page.waitForTimeout(400);
    assert.equal((await rows()).length, 1, `${width} px: ${JSON.stringify(await rows())}`);
  }
  assert.deepEqual(errors, []);
});

test('step strip: the current step shows whole, also at the end of a phase, on a phone and in document review', async (t) => {
  const { page, errors } = await session(t);
  // Whole: inside the strip and not under the "Steps" button, which stays at the start of the strip.
  const whole = () => page.evaluate(() => {
    const s = document.querySelector('.step-strip');
    const nav = s.querySelector('.strip-nav');
    const a = s.getBoundingClientRect(), b = s.querySelector('[aria-current="step"]').getBoundingClientRect();
    const start = nav && nav.offsetWidth ? nav.getBoundingClientRect().right : a.left;
    return b.left >= start - 1 && b.right <= a.right + 1 && (!nav || !nav.offsetWidth || nav.getBoundingClientRect().left >= a.left - 1);
  });
  for (const [width, height] of [[390, 844], [1440, 900]]) {
    await page.setViewportSize({ width, height });
    if (width > 760) await page.click('[data-layout-mode="review"]');
    for (const s of ['result', 'checks', 'deliver']) {
      await page.evaluate((x) => window.__valesta.goStep(x), s);
      await page.waitForTimeout(300);
      assert.ok(await whole(), `${width} px, ${s}`);
    }
  }
  assert.deepEqual(errors, []);
});

test('header and steps: the value has a state, the quality check is named, every step state has its own shape and name', async (t) => {
  const { page, errors } = await session(t);
  const head = await page.evaluate(() => ({ state: document.querySelector('.tkpi .vstate').textContent.trim(), quality: document.querySelector('.tq').getAttribute('aria-label'),
    search: document.getElementById('cmd-btn').getAttribute('aria-label'), ai: document.getElementById('tb-ai').getAttribute('aria-label') }));
  assert.match(head.state, /controll[oi] apert[oi]|Nessun controllo aperto|Dati incompleti/, head.state);
  assert.match(head.quality, /^Controllo di qualità: \d{1,3} su 100, classe [A-E]$/, head.quality);
  assert.doesNotMatch(head.search, /\bIA\b/, 'search and assistant are two different entries');
  assert.match(head.ai, /assistente IA/);
  const steps = await page.$$eval('#side .step[data-step]', (els) => els.map((b) => ({ shape: b.querySelector('svg.st').getAttribute('class'), name: b.querySelector('.sr-only').textContent })));
  assert.ok(steps.every((s) => /st-(ok|part|warn|todo|opt)/.test(s.shape) && s.name.trim().length > 3), JSON.stringify(steps));
  assert.ok(steps.some((s) => /st-ok/.test(s.shape)) && steps.some((s) => /st-warn/.test(s.shape)), 'the demo has complete steps and steps with open checks');
  assert.deepEqual(errors, []);
});

test('comparison view, field errors and preview tools: changes are undone, the value comes back, the choices are kept', async (t) => {
  const { page, errors } = await session(t);
  const value = async () => (await topValue(page)).replace(/\s+/g, ' ');
  const start = await value();
  // Comparison view: one row per comparable; the switch takes a comparable out of the calculation and back.
  await goStep(page, 'comps');
  assert.equal(await page.$$eval('table.ct tbody tr', (r) => r.length), await page.evaluate(() => window.__valesta.state.comparables.length));
  const sw = 'table.ct tbody tr:first-child .tgl';
  await page.click(sw);
  await page.waitForFunction((s) => document.querySelector(s).getAttribute('aria-checked') === 'false', sw);
  await page.click(sw);
  await page.waitForFunction((s) => document.querySelector(s).getAttribute('aria-checked') === 'true', sw);
  await page.waitForFunction((v) => document.querySelector('.top [data-action="goto-step"][data-key="result"]').textContent.replace(/\s+/g, ' ') === v, start);
  await page.click('table.ct [data-action="comp-open"][data-i="1"]');
  assert.ok(await page.evaluate(() => !!document.querySelector('.comp.open[data-i="1"] .cbody')), 'the card of the comparable is open');
  // A number that cannot be read: the field says why and is marked invalid, until the value is right again.
  await goStep(page, 'features');
  const year = '[data-bind="subject.yearBuilt"]';
  const before = await page.inputValue(year);
  await page.fill(year, '19x9');
  assert.equal(await page.getAttribute(year, 'aria-invalid'), 'true');
  assert.match(await page.evaluate((s) => document.getElementById(document.querySelector(s).getAttribute('aria-describedby')).textContent, year), /numero intero/);
  await page.fill(year, before);
  assert.equal(await page.getAttribute(year, 'aria-invalid'), null);
  // Preview: fit to the page is kept on the device; the chapters list the sections of the report.
  await page.click('#pv-fitp');
  assert.equal(await page.getAttribute('#pv-fitp', 'aria-pressed'), 'true');
  assert.equal(JSON.parse(await page.evaluate(() => localStorage.getItem('valesta-preview'))).zoom, 'page');
  await page.click('#pv-chap');
  assert.ok(await page.$$eval('#pop [data-action="pv-goto"]', (b) => b.length) >= 5, 'chapters of the report');
  await page.keyboard.press('Escape');
  await page.click('#pv-fitw');
  assert.equal(await value(), start, 'the value is unchanged');
  assert.deepEqual(errors, []);
});

test('motion: a step change slides from the side it comes from, indicators follow the choice, reduced motion moves nothing', async (t) => {
  const { page, errors } = await session(t);
  await goStep(page, 'features');
  assert.equal(await page.getAttribute('#tab-body', 'data-enter'), 'fwd', 'forward: from the right');
  await goStep(page, 'identity');
  assert.equal(await page.getAttribute('#tab-body', 'data-enter'), 'back', 'back: from the left');
  // The thumb of the layout modes sits under the chosen mode and moves with it.
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForFunction(() => document.getElementById('app').dataset.nav === 'side');
  const thumb = () => page.evaluate(() => { const g = document.getElementById('layout-seg'); return [g.style.getPropertyValue('--m-x'), `${g.querySelector(':scope > button.on').offsetLeft}px`]; });
  let [x, want] = await thumb();
  assert.equal(x, want);
  await page.click('[data-layout-mode="review"]');
  [x, want] = await thumb();
  assert.equal(x, want);
  await page.click('[data-layout-mode="split"]');
  // With reduced motion the content changes in place: no animation, no sliding.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await goStep(page, 'areas');
  assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('tab-body')).animationName), 'none');
  assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('#layout-seg > .m-ind')).transitionDuration), '0s');
  assert.deepEqual(errors, []);
});

test('changing the estimator changes the value at once', async (t) => {
  const { page, errors } = await session(t);
  await goStep(page, 'result');
  const before = (await topValue(page)).trim();
  await page.click('details[data-fold="params"] > summary');
  await page.selectOption('[data-bind="settings.estimator"]', 'median');
  await page.waitForFunction((v) => document.querySelector('.top [data-action="goto-step"][data-key="result"]').textContent.trim() !== v, before);
  assert.match(await topValue(page), /€/);
  assert.deepEqual(errors, []);
});

test('a report in another language carries no draft label; the report and its file follow it and contact no outside service', async (t) => {
  const { page, outside, errors } = await session(t);
  await page.click('#tab-body [data-action="pop-lang"][data-key="report"]');
  await page.click('#pop [data-rl="fr"]');
  await page.waitForFunction(() => /Français/.test(document.querySelector('#tab-body').textContent));
  assert.ok(!/Français \(bozza\)/.test(await page.textContent('#tab-body')), 'no draft label next to the language');
  await page.waitForFunction(() => document.querySelector('.report') && document.querySelector('.report').textContent.includes('Rapport d’évaluation'));
  await goStep(page, 'deliver');
  assert.ok(!/testi in bozza/.test(await page.textContent('#tab-body')), 'no draft warning on the language before sending');
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('#tab-body [data-action="export-html"]')]);
  assert.match(download.suggestedFilename(), /^Rapport_Evaluation_Valesta_.+\.html$/);
  const html = fs.readFileSync(await download.path(), 'utf8');
  assert.match(html, /<html lang="fr">/);
  assert.ok(html.includes('Rapport d’évaluation'));
  assert.ok(!/<(?:image|img)\b[^>]*?(?:href|src)="https?:/.test(html), 'no outside image in the file');
  assert.deepEqual(outside, []);
  assert.deepEqual(errors, []);
});

test('outside maps wait for the user’s choice, exported reports keep no outside address, the privacy panel turns them off', async (t) => {
  const { page, outside, errors } = await session(t);
  await goStep(page, 'features');
  await page.waitForSelector('[data-action="maps-consent"]');
  assert.deepEqual(outside, [], 'nothing before the choice');
  await page.click('[data-action="maps-consent"]');
  assert.match(await page.textContent('#geo-panel'), /da Mappa stradale \(BKG TopPlusOpen\) e Catasto \(Agenzia delle Entrate\) \(Germania, Italia\)/, 'the services that receive the requests');
  await page.click('[data-action="maps-on"]');
  await page.waitForFunction(() => window.Maps && Maps.isAllowed());
  await page.waitForTimeout(800);
  assert.ok(outside.some((u) => /^https:\/\/sgx\.geodatenzentrum\.de\//.test(u)), 'tiles requested only after the choice');
  assert.ok(await page.evaluate(() => !!localStorage.getItem('valesta-maps-consent')));
  await goStep(page, 'deliver');
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('#tab-body [data-action="export-html"]')]);
  const html = fs.readFileSync(await download.path(), 'utf8');
  assert.ok(!/<(?:image|img)\b[^>]*?(?:href|src)="https?:/.test(html), 'tiles that cannot be embedded are left out, never linked');
  await page.click('#menu-btn');
  await page.click('#menu [data-action="privacy"]');
  await page.waitForSelector('#dlg[open] .priv-row');
  assert.equal(await page.$$eval('#dlg .priv-row', (r) => r.length), await page.evaluate(() => !!(window.SpeechRecognition || window.webkitSpeechRecognition)) ? 6 : 5, 'the voice only where the browser hears');
  await page.click('#dlg [data-action="priv-maps"]');
  assert.equal(await page.evaluate(() => Maps.isAllowed()), false);
  assert.equal(await page.evaluate(() => localStorage.getItem('valesta-maps-consent')), null);
  assert.deepEqual(errors, []);
});

test('the assistant keeps the geodata services off and the names out, and shows where the AI service is based', async (t) => {
  const { page, outside, errors } = await session(t);
  await page.click('[data-ctx="ai"]');
  await page.click('.ai-head [data-ai="settings"]');
  await page.click('#ai-settings [data-ai="use"][data-key="openai"]');
  await page.waitForSelector('#ai-settings [data-set="geodata"]', { state: 'attached' });
  assert.equal(await page.isChecked('#ai-settings [data-set="geodata"]'), false);
  assert.equal(await page.isChecked('#ai-settings [data-set="redact"]'), true);
  assert.match(await page.textContent('#ai-settings'), /Sede del servizio: Stati Uniti, fuori dallo Spazio economico europeo/);
  assert.deepEqual(outside, []);
  assert.deepEqual(errors, []);
});

test('a new valuation from the steps begins in the short path, with nothing of the one before; its steps are one click away', async (t) => {
  const { page, outside, errors } = await session(t);
  await openSteps(page);
  await page.click('#side [data-action="new"]');
  await page.waitForFunction(() => window.__valesta.screen === 'quick');
  assert.equal(await page.inputValue('[data-bind="subject.address"]'), '');
  assert.equal(await page.locator('[data-action="q-type"][aria-checked="true"]').count(), 0, 'the type is asked, not supposed');
  await page.click('[data-action="q-type"][data-key="RES.APARTMENT"]');
  await page.click('[data-action="q-steps"]');
  await page.waitForSelector('#side [data-step="features"][aria-current="step"]', { state: 'attached' });
  assert.equal(await page.inputValue('[data-bind="subject.address"]'), '', 'blank property');
  assert.deepEqual(outside, []);
  assert.deepEqual(errors, []);
});

test('a feature is not stated, yes or no; a condition that nobody stated shows as empty', async (t) => {
  const { page, errors } = await session(t);
  await newValuation(page);
  await goStep(page, 'features');
  assert.equal(await page.inputValue('[data-bind="subject.condition"]'), '');
  const lift = page.locator('button[data-bind="subject.elevator"]');
  const seen = [];
  for (let i = 0; i < 4; i++) { seen.push(await lift.getAttribute('aria-label')); await lift.click(); }
  assert.deepEqual(seen, ['Ascensore: non indicato', 'Ascensore: sì', 'Ascensore: no', 'Ascensore: non indicato']);
  assert.equal(await lift.getAttribute('aria-label'), 'Ascensore: sì');
  // With the keyboard the focus stays on the button. (In Safari on a Mac a click does not give it.)
  await lift.focus();
  for (let i = 0; i < 3; i++) await page.keyboard.press('Space');
  assert.equal(await lift.getAttribute('aria-label'), 'Ascensore: sì');
  assert.ok(await lift.evaluate((b) => b === document.activeElement), 'the focus stays on the button');
  // The same for a comparable; a new building stays a box.
  await goStep(page, 'comps');
  await page.click('[data-action="comp-add"]');
  const park = page.locator('.comp button[data-bind="comparables.0.parking"]');
  assert.match(await park.getAttribute('aria-label'), /: non indicato$/);
  await park.press('Enter');
  assert.match(await park.getAttribute('aria-label'), /: sì$/);
  assert.equal(await page.inputValue('.comp [data-bind="comparables.0.condition"]'), '');
  assert.equal(await page.isChecked('.comp [data-bind="comparables.0.newBuild"]'), false);
  // Going back and forth between the steps keeps the answers.
  await goStep(page, 'features');
  assert.equal(await lift.getAttribute('aria-label'), 'Ascensore: sì');
  assert.deepEqual(errors, []);
});

// What the open valuation holds.
const held = (page, path) => page.evaluate((p) => p.split('.').reduce((o, k) => (o == null ? o : o[k]), window.Valesta.state), path);

test('market data of the previous valuation stay only in its town; a message says that they left and can give them back', async (t) => {
  const { page, errors } = await session(t);
  // The data of the example are invented: with a source of their own they are real, and the next valuation gets them on loan.
  await page.evaluate(() => { window.Valesta.state.market.source = 'Osservatorio comunale'; });
  await newValuation(page, 'IT');
  await goStep(page, 'marketdata');
  assert.match(await page.textContent('.loan-note'), /Modena/, 'the step says where the data come from');
  assert.ok(await held(page, 'market.cityAvg') > 0);

  const town = async (v) => { await goStep(page, 'features'); await page.fill('[data-bind="subject.municipality"]', v); await page.press('[data-bind="subject.municipality"]', 'Tab'); };
  await town('Modena');
  assert.ok(await held(page, 'market.cityAvg') > 0, 'the same town');
  await town('Carpi');
  await page.waitForSelector('#toast.show button');
  assert.match(await page.textContent('#toast span'), /Modena/);
  assert.equal(await held(page, 'market.cityAvg'), null);
  await page.click('#toast button');
  assert.ok(await held(page, 'market.cityAvg') > 0, 'given back');
  assert.equal(await held(page, 'subject.municipality'), 'Carpi', 'the town that the person wrote stays');
  await goStep(page, 'marketdata');
  assert.equal(await page.locator('.loan-note').count(), 0, 'now they belong to this valuation');
  await town('Sassuolo');
  assert.ok(await held(page, 'market.cityAvg') > 0);

  // Another country: the same, with the same way back. Data that the person edits are theirs.
  await newValuation(page, 'IT');
  await page.click('#chips [data-action="pop-country"]');
  await page.click('#pop [data-key="ES"]');
  assert.match(await page.textContent('#toast span'), /Spagna.*Sassuolo/);
  assert.deepEqual([await held(page, 'meta.country'), await held(page, 'market.cityAvg')], ['ES', null]);
  await page.click('#toast button');
  assert.ok(await held(page, 'market.cityAvg') > 0);
  await newValuation(page, 'ES');
  await goStep(page, 'marketdata');
  assert.equal(await page.locator('.loan-note').count(), 0, 'a valuation without a town has nothing to lend');
  assert.deepEqual(errors, []);
});

test('the words of the editor follow the country: the Spanish ones only in Spain', async (t) => {
  const { page, errors } = await session(t);
  await newValuation(page, 'IT');
  // The purpose and the role of the client are what the report writes by itself, until the person writes something else.
  await goStep(page, 'identity');
  assert.match(await page.getAttribute('[data-bind="meta.purpose"]', 'placeholder'), /valore di mercato/i);
  await goStep(page, 'features');
  assert.equal(await page.getAttribute('[data-bind="subject.type"]', 'placeholder'), 'Appartamento in condominio', 'the property type');
  assert.doesNotMatch((await page.getAttribute('[data-bind="subject.floorDoor"]', 'placeholder')) || '', /3º/);
  await goStep(page, 'areas');
  const cadastre = page.locator('details[data-fold="cadastre"] > summary');
  assert.doesNotMatch(await cadastre.textContent(), /Catastro/);
  const chapters = async () => {
    await goStep(page, 'content');
    for (const k of ['planning', 'legal']) await page.click(`[data-action="cs-tpl"][data-key="${k}"]`);
    return JSON.stringify(await held(page, 'customSections'));
  };
  const italian = await chapters();
  assert.doesNotMatch(italian, /ECO\/805|c[eé]dula/i);
  assert.match(italian, /GDPR/);

  await newValuation(page, 'ES');
  await goStep(page, 'features');
  assert.match(await page.getAttribute('[data-bind="subject.floorDoor"]', 'placeholder'), /3º/);
  await goStep(page, 'areas');
  assert.match(await cadastre.textContent(), /Catastro/);
  assert.match(await chapters(), /ECO\/805.*[cC][eé]dula|[cC][eé]dula.*ECO\/805/);
  assert.deepEqual(errors, []);
});

test('the proposals of the AI are named in words, not in codes', async (t) => {
  const { page, errors } = await session(t);
  await page.evaluate(() => {
    const V = window.Valesta;
    const before = JSON.parse(JSON.stringify(Object.assign({}, V.state, { photos: [] })));
    V.state.meta.country = 'ES'; V.state.meta.purposeCode = 'inheritance'; V.state.meta.reportLang = 'fr';
    V.state.subject.propertyType.code = 'RES.VILLA'; V.state.subject.condition = 'muy_bueno'; V.state.subject.orientation = 'S'; V.state.subject.elevator = false;
    V.aiProposal({ before, request: 'Prova' });
  });
  await page.waitForSelector('#ai-queue .aip', { state: 'attached' });
  const lines = await page.$$eval('#ai-queue .aip-ch li', (els) => els.map((e) => e.textContent));
  const all = lines.join(' | ');
  assert.match(all, /Paese: Italia → Spagna/);
  assert.match(all, /Lingua del report: Italiano → Français/);
  assert.match(all, /Scopo: Vendita → Successione/);
  assert.match(all, /Tipologia: Appartamento[^|]* → Villa/);
  assert.match(all, /Stato di conservazione: Ristrutturato → Ottimo stato/);
  assert.doesNotMatch(all, /muy_bueno|reformado|RES\.|inheritance/);
  assert.deepEqual(errors, []);
});

test('a file with a valuation of the archive never replaces it in silence: both can stay, or the file takes its place', async (t) => {
  const { page, errors } = await session(t);
  const list = () => page.evaluate(() => window.ValestaStore.list().then((l) => l.map((r) => [r.id, r.title.split(' · ')[0]])));
  const address = () => page.evaluate(() => window.__valesta.state.subject.address);
  const write = async (x) => { await page.evaluate(() => window.__valesta.goStep('features')); await page.fill('[data-bind="subject.address"]', x); };
  const open = (text) => page.setInputFiles('#file-open', { name: 'valutazione.json', mimeType: 'application/json', buffer: Buffer.from(text) });
  const pick = (v) => page.click(`#dlg [data-action="dlg-pick"][data-v="${v}"]`);

  await write('Via Uno 1');
  const file = await page.evaluate(() => JSON.stringify(window.__valesta.state));
  const id = JSON.parse(file).meta.id;
  await open(file);
  await page.waitForFunction(() => /Via Uno 1/.test(document.querySelector('#toast').innerText));
  assert.equal(await page.locator('#dlg[open]').count(), 0, 'the same content: no question');

  await write('Via Due 2');
  await open(file);
  await page.waitForSelector('#dlg[open] [data-action="dlg-pick"]');
  assert.match(await page.innerText('#dlg'), /Via Due 2/);
  await page.click('#dlg [data-action="dlg-close"]');
  assert.equal(await address(), 'Via Due 2', 'closed without an answer: nothing changes');

  await open(file);
  await pick('copy');
  await page.waitForFunction(() => window.__valesta.state.subject.address === 'Via Uno 1');
  await page.waitForFunction(() => window.ValestaStore.list().then((l) => l.length === 2));
  assert.deepEqual((await list()).find((r) => r[0] === id), [id, 'Via Due 2']);

  await open(file);
  await pick('replace');
  await page.waitForFunction((x) => window.__valesta.state.meta.id === x, id);
  await page.waitForFunction(() => window.ValestaStore.list().then((l) => l.length === 2 && l.every((r) => /Via Uno 1/.test(r.title))));
  assert.deepEqual(errors, []);
});

test('the untouched example on the screen is not a version to keep: a file that began from it opens at once', async (t) => {
  const { page, errors } = await session(t);
  // In the earlier versions a person could write over the example: the file has the identity of the example.
  const file = await page.evaluate(() => { const st = JSON.parse(JSON.stringify(window.__valesta.state)); st.subject.address = 'Via Uno 1'; return JSON.stringify(st); });
  await page.setInputFiles('#file-open', { name: 'valutazione.json', mimeType: 'application/json', buffer: Buffer.from(file) });
  await page.waitForFunction(() => window.__valesta.state.subject.address === 'Via Uno 1' || !!document.querySelector('#dlg[open]'));
  assert.equal(await page.locator('#dlg[open]').count(), 0, 'nobody has written in the example: no question');
  assert.equal(await page.evaluate(() => window.__valesta.state.meta.id), JSON.parse(file).meta.id);
  await page.waitForFunction(() => window.ValestaStore.list().then((l) => l.length === 1 && /Via Uno 1/.test(l[0].title)));

  // The untouched example on the screen, and in the archive a version of it with the work of a person: here the question is right.
  const { page: other, errors: more } = await session(t);
  await other.evaluate((x) => { const st = JSON.parse(x); return window.ValestaStore.put({ id: st.meta.id, updated: new Date().toISOString(), title: st.subject.address, municipality: '', reportLang: 'it', state: st }); }, file);
  await other.setInputFiles('#file-open', { name: 'valutazione.json', mimeType: 'application/json', buffer: Buffer.from(file.replace('Via Uno 1', 'Via Tre 3')) });
  await other.waitForSelector('#dlg[open] [data-action="dlg-pick"]');
  assert.match(await other.innerText('#dlg'), /Via Uno 1/);
  assert.deepEqual(more, []);
  assert.deepEqual(errors, []);
});

test('until the user picks a language, the interface and the example report follow the browser; a choice is kept', async (t) => {
  const errors = [];
  // [language of the page, report language of the example, stored choice] at the first start in a browser of `locale`.
  const firstStart = async (locale, chosen) => {
    const context = await browser.newContext({ locale });
    t.after(() => context.close());
    await context.route((url) => !/^http:\/\/127\.0\.0\.1:\d+\//.test(url.href), (route) => route.abort());
    if (chosen) await context.addInitScript((l) => localStorage.setItem('valesta-ui-lang', l), chosen);
    const page = await context.newPage();
    page.on('pageerror', (e) => errors.push('page error: ' + e.message));
    await page.goto(`${base}/Valesta.html`);
    await page.waitForFunction(() => !!window.__valesta);
    return page.evaluate(() => [document.documentElement.lang, window.__valesta.state.meta.reportLang, localStorage.getItem('valesta-ui-lang')]);
  };
  assert.deepEqual(await firstStart('es-ES'), ['es', 'es', null], 'Spanish browser: Spanish; nothing stored until the user chooses');
  assert.deepEqual(await firstStart('de-DE'), ['de', 'de', null], 'German browser: German (draft)');
  assert.deepEqual(await firstStart('ja-JP'), ['en', 'en', null], 'a language the interface does not have: English');
  assert.deepEqual(await firstStart('es-ES', 'it'), ['it', 'it', 'it'], 'a language chosen before is kept, and the example follows it');
  assert.deepEqual(errors, []);
});

test('one language button sets app and report in any of the 17 languages; the menu sets them apart', async (t) => {
  const { page, outside, errors } = await session(t);
  const all = await page.evaluate(() => I18N.LANGS.length);
  const langs = () => page.evaluate(() => [document.documentElement.lang, window.__valesta.state.meta.reportLang]);
  await page.click('.top [data-action="pop-lang"][data-key="both"]');
  await page.waitForSelector('#pop:not([hidden]) [data-lang="fr"]');
  assert.equal(await page.$$eval('#pop [data-lang]', (els) => els.length), all);
  assert.equal(await page.$$eval('#pop [data-lang] .r', (els) => els.length), 0, 'no language is marked as a draft');
  assert.deepEqual(await page.$$eval('#pop [data-lang]', (els) => els.map((e) => e.dataset.lang)),
    ['cs', 'da', 'de', 'en', 'es', 'fr', 'hr', 'it', 'hu', 'nl', 'nb', 'pl', 'pt', 'ro', 'sv', 'ru', 'zh'], 'in alphabetical order of their names');
  await page.click('#pop [data-lang="fr"]');
  await page.waitForFunction(() => document.documentElement.lang === 'fr');
  assert.deepEqual(await langs(), ['fr', 'fr']);
  const ui = await page.evaluate(() => ({
    newBtn: document.querySelector('#side [data-action="new"]').textContent.trim(), fr: UI_I18N.fr.newValuation, en: UI_I18N.en.newValuation,
    step: document.querySelector('#side [data-step="features"]').textContent.trim(), stepFr: UI_I18N.text(Workflow.STEPS.features.label, 'fr'),
  }));
  assert.ok(ui.fr !== ui.en && ui.newBtn.includes(ui.fr), `${ui.newBtn} · ${ui.fr}`);
  assert.ok(ui.stepFr !== 'Features' && ui.step.includes(ui.stepFr), `${ui.step} · ${ui.stepFr}`);
  // The menu: the report alone in German (the app stays in French), then the app alone in Portuguese.
  await page.click('#menu-btn');
  await page.click('#menu [data-action="pop-lang"][data-key="report"]');
  await page.waitForSelector('#pop:not([hidden]) [data-rl="de"]');
  assert.equal(await page.$$eval('#pop [data-rl]', (els) => els.length), all);
  await page.click('#pop [data-rl="de"]');
  assert.deepEqual(await langs(), ['fr', 'de']);
  await page.click('#menu-btn');
  await page.click('#menu [data-action="pop-lang"][data-key="ui"]');
  await page.waitForSelector('#pop:not([hidden]) [data-ul="pt"]');
  await page.click('#pop [data-ul="pt"]');
  await page.waitForFunction(() => document.documentElement.lang === 'pt');
  assert.deepEqual(await langs(), ['pt', 'de']);
  assert.deepEqual(outside, []);
  assert.deepEqual(errors, []);
});

test('the example opens with the report in the language of the app; what a person wrote in it stays, until they ask for the first one', async (t) => {
  const { page, outside, errors } = await session(t);
  const reportLang = () => page.evaluate(() => window.__valesta.state.meta.reportLang);
  assert.equal(await reportLang(), 'it', 'first start');
  await goStep(page, 'identity');
  await page.click('#tab-body [data-action="pop-lang"][data-key="report"]');
  await page.click('#pop [data-rl="fr"]');
  assert.equal(await reportLang(), 'fr');
  await page.click('#brand-link');
  await page.click('[data-action="home-demo"]');
  await page.waitForFunction(() => window.__valesta.screen === 'quick' && window.__valesta.part === 3); // the example opens on its value
  assert.equal(await reportLang(), 'it', 'nobody has written in it');
  const client = () => page.inputValue('[data-bind="meta.client.name"]');
  await page.fill('[data-bind="meta.client.name"]', 'Bruno Prova');
  await page.click('#brand-link');
  await page.click('[data-action="home-demo"]');
  assert.equal(await client(), 'Bruno Prova', 'what the person wrote in the example stays');
  await page.click('[data-action="example-again"]');
  await page.waitForFunction(() => window.__valesta.state.meta.client.name === 'Mario Esempio');
  assert.equal(await client(), 'Mario Esempio');
  assert.equal(await page.locator('[data-action="example-again"]').count(), 0);
  assert.deepEqual(outside, []);
  assert.deepEqual(errors, []);
});

test('the menu shows the version, when the app was built and from which code', async (t) => {
  const { page, errors } = await session(t);
  let commit = '';
  try { commit = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: path.join(__dirname, '..'), encoding: 'utf8' }).trim(); } catch (e) { /* not a git checkout: date only */ }
  await page.click('#menu-btn');
  const text = await page.textContent('#menu-version');
  assert.match(text, /^Versione \d+\.\d+, compilata il \d{1,2} \S+ \d{4}, \d{2}:\d{2}/);
  if (commit) assert.ok(text.includes(` · ${commit}`), text);
  assert.deepEqual(errors, []);
});

test('at the first start every outside service is off and no window asks; each one is turned on by itself, from the first screen too', async (t) => {
  const context = await browser.newContext({ locale: 'it-IT', viewport: { width: 1360, height: 900 } });
  t.after(() => context.close());
  const outside = [];
  const errors = [];
  await context.route((url) => !/^http:\/\/127\.0\.0\.1:\d+\//.test(url.href), (route) => { outside.push(route.request().url()); return route.abort(); });
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push('page error: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|Cross-Origin Request Blocked/.test(m.text())) errors.push(m.text()); });
  await page.goto(`${base}/Valesta.html`);
  await page.waitForFunction(() => !!window.__valesta);
  const on = () => page.evaluate(() => ['valesta-maps-consent', 'valesta-geocoder', 'valesta-geodata', 'valesta-voice'].filter((k) => { const x = JSON.parse(localStorage.getItem(k) || 'null'); return x && x.provider !== 'off' && x.use !== 'system'; }));
  const said = () => page.innerText('.hm-priv');
  assert.equal(await page.evaluate(() => document.querySelector('#dlg').open), false, 'no window');
  assert.deepEqual(await on(), []);
  assert.match(await said(), /i servizi esterni sono spenti/);

  // The maps alone, from the window that the first screen opens; closing it turns on nothing else.
  await page.click('.hm-priv .link');
  assert.match(await page.textContent('#dlg h2'), /Privacy e servizi esterni/);
  assert.equal(await page.locator('#dlg .priv-st.on').count(), 0);
  await page.click('#dlg [data-action="priv-maps"]');
  await page.click('#dlg [data-action="dlg-close"]');
  await page.waitForFunction(() => !document.querySelector('#dlg').open);
  assert.deepEqual(await on(), ['valesta-maps-consent']);
  assert.match(await said(), /Servizi esterni accesi da te: 1/, 'the first screen says what is on');
  assert.deepEqual(outside, [], 'nothing is asked before a map is shown');
  await page.evaluate(() => window.__valesta.goStep('features'));
  await page.waitForTimeout(800);
  assert.ok(outside.length && outside.every((u) => /^https:\/\/(sgx\.geodatenzentrum\.de|wms\.cartografia\.agenziaentrate\.gov\.it)\//.test(u)), 'the map of the step, from the two services that were named: ' + outside[0]);

  // Off again: the page loaded again asks nothing and contacts nobody.
  await page.click('#menu-btn');
  await page.click('#menu [data-action="privacy"]');
  await page.click('#dlg [data-action="priv-maps"]');
  await page.click('#dlg [data-action="dlg-close"]');
  outside.length = 0;
  await page.reload();
  await page.waitForFunction(() => !!window.__valesta);
  await page.waitForTimeout(500);
  assert.equal(await page.evaluate(() => document.querySelector('#dlg').open), false);
  assert.deepEqual([await on(), outside, errors], [[], [], []]);
});

test('the Result and Delivery steps say that Valesta supports the valuer and does not replace them; the report does not', async (t) => {
  const { page, errors } = await session(t);
  const note = 'Valesta è uno strumento di supporto e non sostituisce il valutatore immobiliare. Spetta al valutatore verificare, rettificare o correggere i dati adottati e pubblicati, di cui resta responsabile.';
  for (const step of ['result', 'deliver']) {
    await goStep(page, step);
    assert.equal((await page.textContent('#tab-body .tool-note')).trim(), note, step);
  }
  await goStep(page, 'identity');
  assert.equal(await page.$('#tab-body .tool-note'), null, 'only on the Result and Delivery steps');
  const report = await page.evaluate(() => window.__valesta.buildReportHtml());
  assert.ok(!report.includes('strumento di supporto') && !report.includes('tool-note'), 'never in the report');
  assert.deepEqual(errors, []);
});

// A browser whose speech recognition is played by the test. o: { gone, local, desktop, ua }.
async function voice(t, o) {
  const context = await browser.newContext(Object.assign({ locale: 'it-IT', viewport: { width: 1360, height: 900 } }, o.ua ? { userAgent: o.ua } : {}));
  t.after(() => context.close());
  await context.route((url) => !/^http:\/\/127\.0\.0\.1:\d+\//.test(url.href), (route) => route.abort());
  await context.addInitScript((x) => {
    localStorage.setItem('valesta-ui-lang', 'it');
    localStorage.setItem('valesta-ai', JSON.stringify({ provider: 'compatible', baseUrl: 'http://localhost:11434/v1', models: { compatible: 'gemma4:e4b' } }));
    window.heard = [];
    class SR { start() { window.heard.push({ lang: this.lang, local: !!this.processLocally }); window.mic = this; } stop() { this.onend(); } }
    if (x.local != null) SR.available = async (q) => (q.processLocally && q.langs[0] === 'it-IT' ? x.local : 'unavailable');
    for (const k of ['SpeechRecognition', 'webkitSpeechRecognition']) Object.defineProperty(window, k, { value: x.gone ? undefined : SR, configurable: true });
    if (x.desktop) window.ValestaDesktop = {};
  }, { gone: !!o.gone, local: o.local, desktop: !!o.desktop });
  const page = await context.newPage();
  await page.goto(`${base}/Valesta.html`);
  await page.waitForFunction(() => !!window.__valesta);
  await page.evaluate(() => { window.__valesta.goStep('identity'); window.ValestaAI.open(); });
  const mic = () => page.click('#ai-panel [data-ai="mic"]');
  const says = async (re) => { await page.waitForFunction((x) => new RegExp(x).test((document.querySelector('#toast') || {}).textContent || ''), re.source); };
  return { page, mic, says, heard: () => page.evaluate(() => window.heard), field: () => page.evaluate(() => document.activeElement.id) };
}
const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';

test('dictation: before the voice goes to a service of the browser the person chooses, and an error says how to do it with the system', async (t) => {
  const v = await voice(t, { ua: WINDOWS });
  await v.mic();
  await v.page.waitForSelector('#ai-ask:not([hidden])');
  assert.deepEqual(await v.heard(), [], 'nothing is heard before the choice');
  assert.match(await v.page.textContent('#ai-ask'), /servizio online.*Valesta non riceve/s);
  await v.page.click('#ai-ask [data-ai="voice-browser"]');
  await v.page.waitForFunction(() => window.heard.length === 1);
  assert.deepEqual(await v.heard(), [{ lang: 'it-IT', local: false }]);
  assert.equal(await v.page.isVisible('#ai-ask'), false);
  await v.page.evaluate(() => window.mic.onresult({ results: [[{ transcript: 'bilocale a Modena' }]] }));
  assert.equal(await v.page.inputValue('#ai-input'), 'bilocale a Modena');
  // The service does not answer: the text stays, the field is ready, and the words say what to press on this computer.
  await v.page.evaluate(() => { window.mic.onerror({ error: 'network' }); window.mic.onend(); });
  await v.says(/non risponde.*Windows \+ H/);
  assert.equal(await v.field(), 'ai-input');
  assert.equal(await v.page.inputValue('#ai-input'), 'bilocale a Modena');
  // Chosen once: the next time it listens at once. Silence is not an error of the service.
  await v.mic();
  await v.page.waitForFunction(() => window.heard.length === 2);
  await v.page.evaluate(() => { window.mic.onerror({ error: 'no-speech' }); window.mic.onend(); });
  await v.says(/Non ho sentito nulla/);
  await v.mic();
  await v.page.evaluate(() => { window.mic.onerror({ error: 'not-allowed' }); window.mic.onend(); });
  await v.says(/non può usare il microfono.*Windows \+ H/);
  // The choice is with the others in the privacy window, and can be taken back.
  await v.page.evaluate(() => window.ValestaAI.close());
  await v.page.click('.top [data-action="menu"]');
  await v.page.click('#menu [data-action="privacy"]');
  const row = v.page.locator('.priv-row', { hasText: 'Dettatura vocale' });
  assert.match(await row.textContent(), /Attiv/);
  await row.locator('[data-action="priv-voice"]').click();
  assert.equal(await v.page.evaluate(() => localStorage.getItem('valesta-voice')), null);
});

test('dictation: with the system chosen, on the device, in the Windows app and without recognition', async (t) => {
  // The person prefers the dictation of the system: from then on the button prepares the field and says how.
  const sys = await voice(t, { ua: WINDOWS });
  await sys.mic();
  await sys.page.click('#ai-ask [data-ai="voice-system"]');
  await sys.says(/Windows \+ H/);
  assert.equal(await sys.field(), 'ai-input');
  await sys.mic();
  assert.equal(await sys.page.isVisible('#ai-ask'), false);
  assert.deepEqual(await sys.heard(), []);
  // Recognition on the device: no question, because nothing leaves it.
  const local = await voice(t, { local: 'available' });
  await local.mic();
  await local.page.waitForFunction(() => window.heard.length === 1);
  assert.deepEqual(await local.heard(), [{ lang: 'it-IT', local: true }]);
  // The Windows app and a phone without recognition: no attempt that fails, the way of the system at once.
  const app = await voice(t, { ua: WINDOWS, desktop: true });
  await app.mic();
  await app.says(/Windows \+ H/);
  assert.deepEqual([await app.field(), await app.heard()], ['ai-input', []]);
  const phone = await voice(t, { gone: true, ua: 'Mozilla/5.0 (Linux; Android 16; SM-S928B) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/140.0.0.0 Mobile Safari/537.36' });
  await phone.mic();
  await phone.says(/microfono sulla tastiera/);
  assert.equal(await phone.field(), 'ai-input');
  const mac = await voice(t, { gone: true, ua: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.0 Safari/605.1.15' });
  await mac.mic();
  await mac.says(/Avvia dettatura/);
});
