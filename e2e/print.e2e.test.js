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
// The report on paper, printed by the browsers that a test cannot ask for a PDF: Firefox with its "Save to PDF" (e2e/firefox.js), Safari on
// a Mac (native/ios/print-mac.swift). Safari of an iPhone and of an iPad is in ios-touch.e2e.test.js. And the words that a PDF gives back.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { firefox } = require('playwright-core');
const { DIST, address, first, ready } = require('./page-kit.js');
const { sheets, bare, letters, written, missing, bookmarks } = require('./pdf-kit.js');

const installed = process.env.VALESTA_PRINTERS === 'real'; // e2e/firefox-installed.js: a computer with its printers
const inFirefox = process.env.VALESTA_ENGINE === 'Firefox' && !installed ? false : 'only in Firefox (e2e/firefox.js)';
const inWebKit = process.env.VALESTA_ENGINE === 'Safari' ? false : 'only in the engine of Safari (e2e/webkit.js)';
const inChrome = process.env.VALESTA_ENGINE ? 'only Chrome makes a PDF for a test' : false;
const onMac = process.platform === 'darwin' ? false : 'only on a Mac';
const asItIs = process.env.VALESTA_ENGINE === 'Firefox' ? 'Firefox prints a copy of the page, made at once' : false;
const results = (name) => path.join(process.env.VALESTA_RESULTS || process.env.VALESTA_SHOTS || fs.mkdtempSync(path.join(os.tmpdir(), 'valesta-')), name);

// Two signs with one drawing in a font (’ and ʼ in Inter) are one sign in a PDF: a client who looks for a word, or copies it, gets the other.
// And the bookmarks, that the Windows app asks for: Chrome joins the last word of a line and the first of the next one if the space between
// them is not kept.
test('the words of the PDF are the ones of the report, and its bookmarks are the titles, in every language', { skip: inChrome }, async (t) => {
  const page = await first(t);
  await page.click('[data-action="home-demo"]');
  await page.waitForFunction(() => window.__valesta.screen === 'quick' && window.__valesta.part === 3);
  const wrong = {};
  const line = (x) => x.replace(/\s+/g, ' ').trim();
  for (const lang of await page.evaluate(() => window.I18N.LANGS)) {
    await page.evaluate((l) => {
      window.__valesta.goStep('identity');
      document.querySelector('#tab-body [data-action="pop-lang"][data-key="report"]').click();
      document.querySelector(`#pop [data-rl="${l}"]`).click();
      window.__valesta.goStep('deliver');
    }, lang);
    await page.waitForFunction((l) => document.getElementById('report').lang === l, lang);
    const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true, tagged: true, outline: true });
    const words = await page.evaluate(written);
    const lost = missing(words, pdf);
    const other = [...letters(pdf)].filter((c) => !words.normalize('NFKC').includes(c) && c !== '✓'); // ✓ is of the style
    const marks = bookmarks(pdf).map(line);
    const titles = (await page.evaluate(() => Array.from(document.querySelectorAll('#report :is(h1, h2, h3, h4, h5, h6)'), (x) => x.textContent))).map(line);
    assert.ok(marks.length > 20);
    const joined = titles.filter((x, i) => x !== marks[i]).concat(marks.slice(titles.length));
    if (lost.length + other.length + joined.length) wrong[lang] = { lost: lost.join(''), other: other.join(''), joined };
    if (lang === 'it') assert.equal(marks[0], 'Valore di mercato dell’abitazione');
  }
  assert.deepEqual(wrong, {});
});

// The web views and the browsers of 2025 and before put in a PDF the part of a photo that its frame shows, without the compression of the
// photo: up to seven times as heavy. A photo that is drawn whole, behind its frame, keeps the compression.
test('while the PDF is made a photo that its frame cuts is drawn whole behind the frame, in the same place', async (t) => {
  const page = await first(t);
  await page.click('[data-action="home-demo"]');
  await page.waitForFunction(() => window.__valesta.screen === 'quick' && window.__valesta.part === 3);
  const files = await page.evaluate(() => [[800, 600], [600, 800], [1200, 400]].map(([w, h]) => {
    const c = Object.assign(document.createElement('canvas'), { width: w, height: h });
    const g = c.getContext('2d');
    g.fillStyle = '#7a8'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff'; g.fillRect(w / 4, h / 4, w / 2, h / 2);
    return c.toDataURL('image/jpeg').split(',')[1];
  }));
  await page.evaluate(() => { window.__valesta.state.design.coverStyle = 'photo'; window.__valesta.goStep('photos'); });
  await page.setInputFiles('#file-photos', files.map((x, i) => ({ name: `${i}.jpg`, mimeType: 'image/jpeg', buffer: Buffer.from(x, 'base64') })));
  await page.waitForFunction(() => window.__valesta.state.photos.length === 3 && document.querySelectorAll('.ft-card img[src]').length === 3);
  await page.locator('.ft-card').first().locator('[data-action="ft-cover"]').click();
  await page.evaluate(() => window.__valesta.goStep('deliver'));
  await page.waitForFunction(() => { const l = document.querySelectorAll('#report .photo-grid img, #report img.cover-photo'); return l.length === 4 && Array.from(l).every((x) => x.complete && x.naturalWidth); });
  // Where each photo is behind its frame, in hundredths of the frame: as the browser puts it by itself (object-fit: cover), and as it is now.
  const look = () => page.evaluate(() => Array.from(document.querySelectorAll('#report .photo-grid img, #report img.cover-photo'), (img) => {
    const [a, b] = [img.getBoundingClientRect(), img.parentElement.getBoundingClientRect()];
    const k = Math.max(b.width / img.naturalWidth, b.height / img.naturalHeight);
    const [x, y] = getComputedStyle(img).objectPosition.split(' ').map((v) => parseFloat(v) / 100);
    const [w, h] = [img.naturalWidth * k, img.naturalHeight * k];
    const part = (...v) => [v[0] / b.width, v[1] / b.height, v[2] / b.width, v[3] / b.height].map((n) => Math.round(100 * n));
    return { want: part((b.width - w) * x, (b.height - h) * y, w, h), is: part(a.left - b.left, a.top - b.top, a.width, a.height), style: img.getAttribute('style') };
  }));
  const before = await look();
  assert.ok(before.every((p) => p.is.join() === '0,0,100,100' && p.style === null));
  assert.ok(before.some((p) => p.want[2] > 150) && before.some((p) => p.want[3] > 110), 'photos that their frame cuts, wide and high');
  await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
  const now = await look();
  assert.deepEqual(now.map((p) => p.is), now.map((p) => p.want));
  await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
  assert.deepEqual((await look()).map((p) => p.is), now.map((p) => p.want), 'also when the browser says it a second time');
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  assert.deepEqual((await look()).map((p) => [p.is.join(), p.style]), before.map(() => ['0,0,100,100', null]), 'and then as it was');
});

// With Ctrl+P, or from the menu of the browser, a print can begin while nobody looks at the report. The browser says "beforeprint", and then it takes
// the pages as they are.
const example = async (t, o) => {
  const page = await first(t, o);
  await page.click('[data-action="home-demo"]');
  await page.waitForFunction(() => window.__valesta.screen === 'quick' && window.__valesta.part === 3);
  return page;
};
// What changes in the pages after that: Safari has counted the sheets, and draws them white.
const late = (page) => page.evaluate(async () => {
  const found = [];
  window.dispatchEvent(new Event('beforeprint'));
  for (let i = 0; i < 5; i += 1) await null; // what the page does at once
  if (document.fonts.status !== 'loaded') found.push('letters that are not there yet');
  const there = (src) => { const i = new Image(); i.src = src; return i.complete && i.naturalWidth > 0; }; // a drawing of a map does not say it
  const away = [...document.querySelectorAll('#report img, #report image')].filter((x) => !(x.localName === 'img' ? x.complete && x.naturalWidth : there(x.getAttribute('href'))));
  if (away.length) found.push(`${away.length} pictures that are not there yet`);
  const eye = new MutationObserver((list) => list.forEach((m) => found.push(`${m.type} ${m.attributeName || ''} of ${m.target.className || m.target.nodeName}`)));
  eye.observe(document.querySelector('#report'), { subtree: true, childList: true, attributes: true, characterData: true });
  document.fonts.addEventListener('loading', () => { if (document.fonts.status === 'loading') found.push('letters that come later'); }); // Safari also says so of those that it has just read again
  await new Promise((r) => setTimeout(r, 1500));
  eye.disconnect();
  window.dispatchEvent(new Event('afterprint'));
  return found;
});
const calm = async (page) => { // the person reads, until nothing comes any more
  const here = () => page.evaluate(() => (document.fonts.status === 'loaded' ? [...document.fonts].filter((f) => f.status === 'loaded').length : -1));
  for (let one = -2, two = await here(); one !== two || two < 0;) { one = two; await page.waitForTimeout(1500); two = await here(); }
};

test('a print from the menu of the browser with the panel of the report closed: no page is longer than its sheet', async (t) => {
  const page = await example(t);
  const layout = (mode) => page.evaluate((m) => document.querySelector(`[data-layout-mode="${m}"]`).click(), mode);
  await layout('compile');
  await page.evaluate(() => window.__valesta.goStep('identity'));
  await calm(page);
  assert.equal(await page.locator('#ctx').isVisible(), false);
  await late(page);
  await layout('split');
  await page.waitForSelector('#report .page');
  assert.deepEqual(await page.evaluate(() => window.__valesta.checkOverflow()), [], 'the pages that are longer than their sheet');
  assert.ok(await page.evaluate(() => Object.keys(window.__valesta.fit).length), 'the example has a page with smaller letters');
});

test('a print from the menu of the browser before anybody has seen the report: nothing changes in its pages after the print has begun', { skip: asItIs }, async (t) => {
  const page = await example(t);
  await calm(page);
  assert.equal(await page.locator('#report .page').count(), 0, 'nobody has seen it');
  assert.deepEqual(await late(page), []);
  assert.ok(await page.locator('#report .page').count() > 5);
});

test('the same for a valuation that comes from a file with letters of its own', { skip: asItIs }, async (t) => {
  const page = await example(t);
  const file = await page.evaluate(() => {
    const v = JSON.parse(JSON.stringify(window.__valesta.state));
    v.meta.id = 'vletters1';
    Object.assign(v.design, { fontHead: 'Literata', fontBody: 'Montserrat' });
    return JSON.stringify(v);
  });
  await page.setInputFiles('#file-open', { name: 'letters.json', mimeType: 'application/json', buffer: Buffer.from(file) });
  await page.waitForFunction(() => window.__valesta.state.meta.id === 'vletters1');
  await calm(page);
  assert.equal(await page.locator('#report .page').count(), 0, 'nobody has seen it');
  assert.deepEqual(await late(page), []);
});

test('the same for a valuation with its photos, a logo, a signature, an annex and the maps of the program', { skip: asItIs }, async (t) => {
  const page = await example(t, { locale: 'es-ES' }); // the example with two maps in the program
  const file = await page.evaluate(() => {
    const paint = (n, type, w, h) => {
      const c = Object.assign(document.createElement('canvas'), { width: w, height: h });
      const g = c.getContext('2d');
      for (let i = 0; i < 2000; i += 1) { g.fillStyle = `hsl(${(n * 40 + i) % 360} 60% ${30 + (i % 50)}%)`; g.fillRect((i * 97) % w, (i * 61) % h, 40, 30); }
      return c.toDataURL(type, 0.8);
    };
    const v = JSON.parse(JSON.stringify(window.__valesta.state));
    v.meta.id = 'vpictures1';
    v.design.coverStyle = 'photo';
    v.meta.advisor.signature = paint(20, 'image/png', 300, 100);
    Object.assign(v.brand, { name: 'Casa de prueba', logoMode: 'custom', logoLight: paint(21, 'image/png', 320, 90), logoDark: paint(22, 'image/png', 320, 90) });
    v.photos = [1, 2, 3, 4, 5, 6].map((n) => ({ id: `p${n}`, dataUrl: paint(n, 'image/jpeg', 1600, 1200), caption: '', cover: n === 2 }));
    v.attachments = [{ id: 'a1', kind: 'other', title: 'Plano', name: 'plano.jpg', mime: 'image/jpeg', include: true, dataUrl: paint(23, 'image/jpeg', 1200, 1600) }];
    return JSON.stringify(v);
  });
  await page.setInputFiles('#file-open', { name: 'pictures.json', mimeType: 'application/json', buffer: Buffer.from(file) });
  await page.waitForFunction(() => window.__valesta.state.meta.id === 'vpictures1');
  await calm(page);
  assert.equal(await page.locator('#report .page').count(), 0, 'nobody has seen it');
  assert.deepEqual(await late(page), []);
  const n = await page.evaluate(() => ['.photo-grid img', '.cover-photo', '.brand-logo img', '.sign-img', '.annex-img img', 'image'].map((x) => document.querySelectorAll(`#report ${x}`).length));
  assert.ok(n.every((x) => x > 0), `photos, cover, logos, signature, annex, maps: ${n}`);
});

// The pages follow what is typed after a pause, that is longer for a number. A print that begins in the meantime has it, and nothing comes in the middle of it.
test('a print from the menu a moment after a number has been typed: the number is in the pages, that do not change after the print has begun', { skip: asItIs }, async (t) => {
  const page = await example(t);
  await page.evaluate(() => { document.querySelector('[data-layout-mode="split"]').click(); window.__valesta.goStep('features'); });
  await page.waitForSelector('#report .page');
  await calm(page);
  await page.fill('#tab-body [data-bind="subject.yearBuilt"]', '1987');
  assert.deepEqual(await late(page), []);
  assert.match(await page.textContent('#report'), /1987/);
});

// The pictures of the maps come from outside, when a map shows: with the report closed, that is when the PDF is made. In a browser, and with Ctrl+P.
const SQUARE = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGM4ceIEAATMAmWM4CkXAAAAAElFTkSuQmCC', 'base64');
async function withMaps(t, answer, keep = 'max-age=600') {
  const page = await first(t, { serviceWorkers: 'block' });
  await page.context().route((u) => u.protocol === 'https:', async (r) => {
    if (await answer() === false) return;
    await r.fulfill({ status: 200, contentType: 'image/png', headers: { 'cache-control': keep }, body: SQUARE }).catch(() => {});
  });
  await page.evaluate(() => localStorage.setItem('valesta-maps-consent', '{"accepted":"2026-12-01T00:00:00.000Z"}'));
  await page.reload();
  await ready(page);
  await page.click('[data-action="home-demo"]');
  await page.waitForFunction(() => window.__valesta.screen === 'quick' && window.__valesta.part === 3);
  await page.evaluate(() => {
    window.print = () => {
      const here = new Set(performance.getEntriesByType('resource').map((x) => x.name)); // a picture is in this list when it has come
      window.__maps = [...document.querySelectorAll('#report image')].map((x) => x.getAttribute('href'));
      window.__holes = window.__maps.filter((x) => !here.has(x));
      window.__said = [...document.querySelectorAll('#toast.show')].map((x) => x.textContent).join();
      window.dispatchEvent(new Event('afterprint'));
    };
  });
  return { page };
}
const looksAtPages = async (page) => { await page.evaluate(() => window.__valesta.goStep('deliver')); await page.waitForSelector('#report .page'); };
const printed = async (page) => { await page.waitForFunction(() => !!window.__maps); return page.evaluate(() => window.__maps); };

const PRINT_KEY = process.platform === 'darwin' ? 'Meta+p' : 'Control+p';
const atService = () => { let come; const wait = new Promise((ok) => { come = ok; }); return { come, wait }; };
// The pictures stay at their service until the program says that it waits for them: then the print has not begun. When they come, it has all of them.
async function waits(page, service, start) {
  await start(page);
  await page.waitForFunction(() => [...document.querySelectorAll('#toast.show')].some((x) => x.textContent === 'Preparo il PDF…'));
  const asked = await page.evaluate(() => (window.__maps ? 'the print has begun' : [...document.querySelectorAll('#report image')].map((x) => x.getAttribute('href'))));
  assert.ok(Array.isArray(asked) && asked.length > 8, String(asked).slice(0, 200));
  service.come();
  assert.deepEqual(await printed(page), asked);
  assert.deepEqual(await page.evaluate(() => window.__holes), [], 'a map with a hole');
  return asked;
}

for (const [how, said, start] of [
  ['Create the PDF', 'Nella finestra di stampa scegli «Salva come PDF» (A4, margini: nessuno).', (page) => page.click('.q-bar [data-action="print"], #tab-body [data-action="print"]')],
  ['Ctrl+P', '', (page) => page.keyboard.press(PRINT_KEY)],
]) {
  test(`the print waits for the pictures of the maps: ${how}`, async (t) => {
    const service = atService();
    const { page } = await withMaps(t, () => service.wait);
    await waits(page, service, start);
    assert.equal(await page.evaluate(() => window.__said), said, 'what to do in the window of the print is said when that window comes');
  });
}

test('the print waits for the maps of the place that has just been typed, not for those of the place before', async (t) => {
  const service = atService();
  const { page } = await withMaps(t, () => service.wait);
  await looksAtPages(page);
  const before = await page.evaluate(() => [...document.querySelectorAll('#report image')].map((x) => x.getAttribute('href')));
  await page.evaluate(() => { window.__valesta.goStep('features'); document.querySelector('#tab-body [data-bind="subject.lat"]').closest('details').open = true; });
  const lat = page.locator('#tab-body [data-bind="subject.lat"]');
  const old = Number((await lat.inputValue()).replace(',', '.'));
  const asked = await waits(page, service, async () => { await lat.fill(String(old + 0.2)); await page.keyboard.press(PRINT_KEY); });
  assert.ok(asked.some((x) => !before.includes(x)), 'the maps are of the new place');
});

test('a map that never comes does not stop the print: a message says that the work goes on, and there is one print', async (t) => {
  const { page } = await withMaps(t, () => false);
  await page.evaluate(() => { const print = window.print; window.__prints = 0; window.print = () => { window.__prints += 1; print(); }; });
  await page.keyboard.press(PRINT_KEY);
  await page.waitForFunction(() => document.querySelector('#toast.show'));
  assert.equal(await page.textContent('#toast'), 'Preparo il PDF…');
  await page.keyboard.press(PRINT_KEY);
  const maps = await printed(page);
  if (inWebKit) assert.ok(maps.length > 8); else assert.deepEqual(maps, [], 'one that comes in the middle of the print would leave the sheets white');
  assert.equal(await page.locator('#toast.show').count(), 0);
  await page.waitForTimeout(500);
  assert.equal(await page.evaluate(() => window.__prints), 1);
  await looksAtPages(page);
  assert.ok(await page.locator('#report image').count() > 8, 'on the screen the maps have their places again');
});

// A brand that is only a name, no photos, no maps: there is no picture to wait for.
test('a report without a picture is printed at once', async (t) => {
  const page = await example(t);
  const file = await page.evaluate(() => {
    const v = JSON.parse(JSON.stringify(window.__valesta.state));
    v.meta.id = 'vnopictures1';
    Object.assign(v.brand, { name: 'Studio di prova', logoMode: 'text', logoLight: null, logoDark: null, profileId: 'prova' });
    return JSON.stringify(v);
  });
  await page.setInputFiles('#file-open', { name: 'words.json', mimeType: 'application/json', buffer: Buffer.from(file) });
  await page.waitForFunction(() => window.__valesta.state.meta.id === 'vnopictures1');
  await page.evaluate(() => {
    window.__said = [];
    const box = document.querySelector('#toast');
    box.classList.remove('show');
    new MutationObserver(() => { if (box.classList.contains('show')) window.__said.push(box.textContent); }).observe(box, { attributes: true, attributeFilter: ['class'] });
    window.print = () => { window.__pictures = document.querySelectorAll('#report img, #report image').length; window.dispatchEvent(new Event('afterprint')); };
  });
  await page.keyboard.press(PRINT_KEY);
  await page.waitForFunction(() => window.__pictures !== undefined);
  assert.equal(await page.evaluate(() => window.__pictures), 0);
  assert.deepEqual(await page.evaluate(() => window.__said), [], 'the message of a wait');
});

// The menu of a browser waits for nobody.
const fromMenu = (page) => page.evaluate(() => {
  window.dispatchEvent(new Event('beforeprint'));
  const here = new Set(performance.getEntriesByType('resource').map((x) => x.name));
  const maps = [...document.querySelectorAll('#report image')].map((x) => x.getAttribute('href'));
  window.dispatchEvent(new Event('afterprint'));
  return { maps, holes: maps.filter((x) => !here.has(x)) };
});
const come = (page, part) => page.waitForFunction((k) => {
  const here = new Set(performance.getEntriesByType('resource').map((x) => x.name));
  const all = [...document.querySelectorAll('#report image')].map((x) => x.getAttribute('href'));
  return all.length > 8 && all.filter((x) => here.has(x)).length >= all.length * k;
}, part);
for (const [what, before, least] of [
  ['nobody has seen the pages', () => {}, 0], // the first screen can have some of them, in its picture of a report
  ['the pages are on the screen', async (page) => { await looksAtPages(page); await come(page, 0.3); }, 3],
]) {
  test(`safari: a map that comes in the middle of a print from the menu stays out of it, and is in the next one: ${what}`, { skip: inWebKit }, async (t) => {
    const service = atService();
    let n = 0;
    const { page } = await withMaps(t, () => (n++ % 2 ? service.wait : null)); // one of two is slow
    await before(page);
    const one = await fromMenu(page);
    assert.deepEqual(one.holes, [], 'it would leave the sheets white');
    assert.ok(one.maps.length >= least, 'those that are there are in the print');
    service.come();
    await come(page, 1);
    const two = await fromMenu(page);
    assert.ok(two.maps.length > one.maps.length, `${one.maps.length}, then ${two.maps.length}`);
    assert.deepEqual(two.holes, []);
    await page.evaluate(() => { document.querySelector('#report .page').dataset.same = ''; });
    assert.equal((await fromMenu(page)).maps.length, two.maps.length);
    assert.equal(await page.locator('#report .page[data-same]').count(), 1, 'nothing was left out: the pages are not drawn again');
  });
}

test('safari: the maps on the screen are in the print, also when their service lets nobody keep them', { skip: inWebKit }, async (t) => {
  const { page } = await withMaps(t, () => null, 'no-store');
  await looksAtPages(page);
  await come(page, 1);
  const all = await page.locator('#report image').count();
  const { maps, holes } = await fromMenu(page);
  assert.equal(maps.length, all);
  assert.deepEqual(holes, []);
});

test('what comes from the phone or from an assistant during a print from the menu waits for its end', { skip: asItIs }, async (t) => {
  const page = await example(t);
  await page.evaluate(() => window.__valesta.goStep('identity'));
  await page.waitForSelector('#report .page');
  await calm(page);
  const field = '#tab-body [data-bind="meta.client.name"]';
  const changes = await page.evaluate(async (sel) => {
    let n = 0;
    window.dispatchEvent(new Event('beforeprint'));
    for (let i = 0; i < 5; i += 1) await null;
    const eye = new MutationObserver((l) => { n += l.length; });
    eye.observe(document.querySelector('#report'), { subtree: true, childList: true, attributes: true, characterData: true });
    const f = document.querySelector(sel);
    f.value = 'Luca Esempio Nuovo';
    f.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise((r) => setTimeout(r, 1500));
    eye.disconnect();
    window.dispatchEvent(new Event('afterprint'));
    return n;
  }, field);
  assert.equal(changes, 0, 'changes in the pages during the print');
  await page.waitForFunction(() => document.querySelector('#report').textContent.includes('Luca Esempio Nuovo'), null, { timeout: 5000 });
});

test('a browser that never says that the print has ended: from the first touch or key the pages follow again', async (t) => {
  const page = await example(t);
  await page.evaluate(() => window.__valesta.goStep('identity'));
  await page.waitForSelector('#report .page');
  await calm(page);
  const field = '#tab-body [data-bind="meta.client.name"]';
  await page.evaluate(() => { window.dispatchEvent(new Event('beforeprint')); });
  await page.click(field);
  await page.fill(field, 'Luca Esempio Nuovo');
  await page.waitForFunction(() => document.querySelector('#report').textContent.includes('Luca Esempio Nuovo'), null, { timeout: 6000 });
  assert.equal(await page.evaluate(() => document.body.classList.contains('printing')), false);
});

test('Ctrl+P pressed again while the window of the print is about to open: one print', async (t) => {
  const page = await example(t);
  await calm(page);
  await page.evaluate((mac) => {
    window.__prints = 0;
    window.print = () => { window.__prints += 1; };
    const eye = new MutationObserver(() => {
      if (!document.body.classList.contains('printing')) return;
      eye.disconnect();
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'p', ctrlKey: !mac, metaKey: mac, bubbles: true, cancelable: true }));
    });
    eye.observe(document.body, { attributes: true });
  }, process.platform === 'darwin');
  await page.keyboard.press(PRINT_KEY);
  await page.waitForFunction(() => window.__prints > 0);
  await page.waitForTimeout(1500);
  assert.equal(await page.evaluate(() => window.__prints), 1);
});

// A tab of the panel comes in with a fade. The pages come back for the print, and the print does not wait for the end of the fade. In a
// panel that was closed the fade would begin on the paper.
for (const tab of ['issues', 'ai', 'closed']) {
  const where = tab === 'closed' ? 'the panel is closed, after another tab was on it,' : `the panel shows another tab (${tab})`;
  test(`${where} when the print begins: the pages are not pale and not moved, and there is no sheet more`, async (t) => {
    const page = await example(t);
    await page.evaluate(() => window.__valesta.goStep('deliver'));
    await page.waitForSelector('#report .page');
    const on = async (x) => { await page.click(`#ctx-tabs [data-ctx="${x}"]`); await page.waitForTimeout(600); };
    const away = async () => {
      await on(tab === 'closed' ? 'issues' : tab);
      if (tab === 'closed') { await on('preview'); await page.click('[data-layout-mode="compile"]'); await page.waitForTimeout(600); }
      assert.equal(await page.locator('#preview-pane').isVisible(), false);
    };
    await away();
    if (!installed) { // the installed Firefox cannot show a page as on paper
      await page.emulateMedia({ media: 'print' });
      const odd = await page.evaluate(() => {
        window.dispatchEvent(new Event('beforeprint'));
        const out = [];
        for (let x = document.querySelector('#report'); x; x = x.parentElement) {
          const s = getComputedStyle(x);
          if (s.opacity !== '1' || s.transform !== 'none' || s.animationName !== 'none') out.push(`${x.id || x.className || x.localName}: opacity ${s.opacity}, ${s.transform}, ${s.animationName}`);
        }
        window.dispatchEvent(new Event('afterprint'));
        return out;
      });
      await page.emulateMedia({ media: null });
      assert.deepEqual(odd, []);
      if (inChrome) return; // the other browsers cannot make a PDF
      if (tab === 'closed') await page.click('[data-layout-mode="split"]');
      await away();
    }
    const pdf = await page.pdf({ format: 'A4', printBackground: true });
    assert.equal(sheets(pdf).count, await page.locator('#report .page').count(), 'sheets');
  });
}

test('firefox: the report is printed on as many sheets as its pages', { skip: inFirefox }, async (t) => {
  const file = results('firefox.pdf');
  // The settings of its print window as they are the first time, without the window.
  const browser = await firefox.launch({ firefoxUserPrefs: {
    'print.always_print_silent': true,
    print_printer: 'Mozilla Save to PDF',
    'print.printer_Mozilla_Save_to_PDF.print_to_file': true,
    'print.printer_Mozilla_Save_to_PDF.print_to_filename': file,
  } });
  t.after(() => browser.close());
  const page = await (await browser.newContext({ locale: 'it-IT', viewport: { width: 1360, height: 860 } })).newPage();
  await page.goto(address());
  await ready(page);
  await page.click('[data-action="home-demo"]');
  await page.waitForFunction(() => window.__valesta.screen === 'quick' && window.__valesta.part === 3); // the example opens on its value
  await page.evaluate(() => { window.__valesta.goStep('deliver'); window.addEventListener('beforeprint', () => { window.__pages = document.querySelectorAll('#report .page').length; }); });
  await page.click('#tab-body [data-action="print"]');
  await page.waitForFunction(() => window.__pages > 5);
  const pages = await page.evaluate(() => window.__pages);
  let pdf = Buffer.alloc(0);
  for (let i = 0; i < 100 && !/%%EOF\s*$/.test(pdf.toString('latin1').slice(-32)); i++) { await page.waitForTimeout(200); if (fs.existsSync(file)) pdf = fs.readFileSync(file); }
  const paper = sheets(pdf);
  t.diagnostic(`${pages} pages; ${paper.count} sheets of ${paper.size}; ${pdf.length} bytes`);
  assert.equal(paper.count, pages);
  assert.ok(paper.a4, `A4, not ${paper.size}`);
});

test('firefox: the PDF of the installed one has a sheet for each page of the report', { skip: installed ? false : 'only in the installed Firefox (e2e/firefox-installed.js)' }, async (t) => {
  const page = await first(t);
  await page.click('[data-action="home-demo"]');
  await page.waitForFunction(() => window.__valesta.screen === 'quick' && window.__valesta.part === 3);
  await page.evaluate(() => { window.__valesta.goStep('deliver'); window.__valesta.buildReportHtml(); });
  const pages = await page.locator('#report .page').count();
  assert.ok(pages > 5);
  const paper = sheets(await page.pdf({ format: 'A4', printBackground: true }));
  assert.equal(paper.count, pages);
  assert.ok(paper.a4, `A4, not ${paper.size}`);
});

const PRINTER = path.join(__dirname, '..', 'native/ios/print-mac.swift');
const HTML = path.join(DIST, '..', 'Valesta.html');
const printedOnMac = (t, page, name) => {
  const file = results(name);
  const said = execFileSync('swift', [PRINTER, page, file], { encoding: 'utf8', timeout: 240000 });
  const pages = Number(said.trim());
  assert.ok(pages > 5, said);
  const pdf = fs.readFileSync(file);
  const paper = sheets(pdf);
  t.diagnostic(`${pages} pages; ${paper.count} sheets of ${paper.size}; ${pdf.length} bytes`);
  assert.equal(paper.count, pages);
  assert.ok(paper.a4, `A4, not ${paper.size}`);
  assert.deepEqual(bare(pdf), [], 'nothing is drawn on these sheets');
};

test('safari: the report is printed on as many sheets as its pages', { skip: onMac }, (t) => printedOnMac(t, HTML, 'mac.pdf'));

test('safari: also where the paper keeps its own margins, as on an iPhone, on an iPad and on a Mac before Safari 18.2', { skip: onMac }, (t) => {
  const change = (html, from, to) => { assert.ok(html.includes(from), from); return html.replace(from, to); };
  let html = fs.readFileSync(HTML, 'utf8').replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, '');
  html = change(html, '@page { size: A4; margin: 0; }', '@page { size: A4; }');
  html = change(html, '@supports (-webkit-touch-callout: none) or ((font: -apple-system-body) and (not (scrollbar-width: auto))) {', '@supports (color: red) {');
  const page = results('margins.html');
  fs.writeFileSync(page, html);
  t.after(() => fs.rmSync(page));
  printedOnMac(t, page, 'mac-margins.pdf');
});

// Who opens a valuation and prints with the command of Safari has not seen the report: the page hears of it when the print begins, and can
// wait for nothing. WebKit draws nothing on a page that still changes after that: as many sheets as the pages, and all of them white.
test('safari: the command of the browser prints a valuation that has just been opened, every sheet of it, with photos, logo and signature', { skip: onMac }, async (t) => {
  const page = await first(t);
  await page.click('[data-action="home-demo"]');
  await page.waitForFunction(() => window.__valesta.screen === 'quick' && window.__valesta.part === 3);
  const photos = await page.evaluate(() => Array.from({ length: 6 }, (_, i) => {
    const [w, h] = [[1800, 1350], [1350, 1800]][i % 2];
    const c = Object.assign(document.createElement('canvas'), { width: w, height: h });
    const g = c.getContext('2d');
    for (let n = 0; n < 9000; n += 1) { g.fillStyle = `hsl(${60 * i + 40 * Math.random()} 45% ${35 + 35 * Math.random()}%)`; g.fillRect(w * Math.random() - 20, h * Math.random() - 20, 40, 40); }
    return c.toDataURL('image/jpeg', 0.9).split(',')[1];
  }));
  await page.setInputFiles('#file-photos', photos.map((x, i) => ({ name: `${i}.jpg`, mimeType: 'image/jpeg', buffer: Buffer.from(x, 'base64') })));
  await page.waitForFunction((n) => window.__valesta.state.photos.length === n, photos.length);
  const valuation = results('menu.json');
  fs.writeFileSync(valuation, await page.evaluate(() => {
    const picture = (w, h, colour) => {
      const c = Object.assign(document.createElement('canvas'), { width: w, height: h });
      const g = c.getContext('2d');
      g.fillStyle = colour; g.fillRect(0, 0, w, h);
      g.fillStyle = '#fff'; g.fillRect(w / 4, h / 4, w / 2, h / 2);
      return c.toDataURL('image/png');
    };
    const v = JSON.parse(JSON.stringify(window.__valesta.state));
    v.meta.id = 'vmenu00001';
    Object.assign(v.brand, { logoMode: 'custom', logoLight: picture(900, 300, '#246'), logoDark: picture(901, 300, '#468') });
    v.meta.advisor = Object.assign(v.meta.advisor || {}, { signature: picture(600, 200, '#112') });
    return JSON.stringify(v);
  }));
  t.after(() => fs.rmSync(valuation));
  const right = (x) => x.pages > 5 && x.sheets === x.pages && x.white === 0 && x.photos >= photos.length && x.own === 'logo, logo of the cover, signature';
  const print = (name, times, seconds, html = HTML) => {
    const file = results(name);
    const said = execFileSync('swift', [PRINTER, html, file, valuation, String(times), String(seconds)], { encoding: 'utf8', timeout: 130000 * times + 60000 });
    return said.trim().split('\n').map((line) => line.split(' ').map(Number)).map(([pages, asked], i) => {
      const one = file.replace(/\.pdf$/, `-${i + 1}.pdf`);
      const pdf = fs.readFileSync(one);
      const wide = pdf.toString('latin1').split(/\bendobj\b/).filter((x) => /\/Subtype\s*\/Image\b/.test(x)).map((x) => Number((/\/Width\s+(\d+)/.exec(x) || [])[1]));
      const own = [[900, 'logo'], [901, 'logo of the cover'], [600, 'signature']].filter(([w]) => wide.includes(w)).map(([, x]) => x).join(', ');
      const x = { pages, sheets: sheets(pdf).count, white: bare(pdf).length, photos: wide.filter((w) => w === 1800 || w === 1350).length, own, asked, maps: wide.filter((w) => w === 256).length, bytes: pdf.length };
      t.diagnostic(`${path.basename(one)}, ${seconds} s after the valuation is open: ${JSON.stringify(x)}`);
      if (i && right(x)) fs.rmSync(one); // one that is right is enough to look at
      return x;
    });
  };
  const prints = print('menu.pdf', 8, 4);
  // The same at once, when the page could not ask for its letters and pictures yet. It is written and not judged: white sheets here say that this
  // trial sees them, and none say that the prints above prove little.
  try {
    const early = print('menu-at-once.pdf', 4, 0);
    t.diagnostic(`printed at once: ${early.filter((x) => x.white).length} of ${early.length} with white sheets`);
  } catch (e) { t.diagnostic(`printed at once: ${e.message}`); }
  // With the maps on and the report on the screen, a moment after it is there: the pictures of the maps are on their way, and one that comes in the
  // middle of the print would leave the sheets white. They come from the service that the program uses: few prints. `asked` says how many the pages
  // have, `maps` how many are in the PDF.
  const maps = results('menu-maps.html');
  const show = (id) => {
    localStorage.setItem('valesta-maps-consent', '{"accepted":"2026-12-01T00:00:00.000Z"}');
    const wait = setInterval(() => {
      if (!window.__valesta || !window.__valesta.state || window.__valesta.state.meta.id !== id) return;
      clearInterval(wait);
      window.__valesta.goStep('deliver');
    }, 10);
  };
  const plain = fs.readFileSync(HTML, 'utf8').replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, '');
  assert.ok(plain.includes('<head>'));
  fs.writeFileSync(maps, plain.replace('<head>', () => `<head><script>(${show})('vmenu00001');</script>`));
  t.after(() => fs.rmSync(maps));
  const onScreen = print('menu-maps.pdf', 4, 0.3, maps);
  assert.equal(prints.length, 8);
  assert.ok(prints.every(right));
  assert.equal(onScreen.length, 4);
  assert.ok(onScreen.every((x) => x.asked > 8), 'the maps were on');
  assert.ok(onScreen.every(right), 'with the maps on');
});
