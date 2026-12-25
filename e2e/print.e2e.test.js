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
const example = async (t) => {
  const page = await first(t);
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
  const eye = new MutationObserver((list) => list.forEach((m) => found.push(`${m.type} ${m.attributeName || ''} of ${m.target.className || m.target.nodeName}`)));
  eye.observe(document.querySelector('#report'), { subtree: true, childList: true, attributes: true, characterData: true });
  document.fonts.addEventListener('loading', () => found.push('letters that come later'));
  await new Promise((r) => setTimeout(r, 1500));
  eye.disconnect();
  window.dispatchEvent(new Event('afterprint'));
  return found;
});
const calm = async (page) => { await page.waitForTimeout(1500); await page.waitForFunction(() => document.fonts.status === 'loaded'); }; // the person reads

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
  const said = execFileSync('swift', [PRINTER, page, file], { encoding: 'utf8', timeout: 150000 });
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
test('safari: the command of the browser prints a valuation with photos that has just been opened, every sheet of it', { skip: onMac }, async (t) => {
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
  const file = results('menu.pdf');
  const valuation = file.replace(/pdf$/, 'json');
  fs.writeFileSync(valuation, await page.evaluate(() => JSON.stringify({ ...window.__valesta.state, meta: { ...window.__valesta.state.meta, id: 'vmenu00001' } })));
  t.after(() => fs.rmSync(valuation));
  const said = execFileSync('swift', [PRINTER, HTML, file, valuation, '4'], { encoding: 'utf8', timeout: 270000 }).trim().split('\n').map(Number);
  const prints = said.map((pages, i) => {
    const pdf = fs.readFileSync(file.replace(/\.pdf$/, `-${i + 1}.pdf`));
    const whole = pdf.toString('latin1').split(/\bendobj\b/).filter((x) => /\/Subtype\s*\/Image\b/.test(x) && /\/Width\s+(1800|1350)\b/.test(x)).length;
    return { pages, sheets: sheets(pdf).count, white: bare(pdf).length, photos: whole, bytes: pdf.length };
  });
  prints.forEach((x) => t.diagnostic(JSON.stringify(x)));
  assert.equal(prints.length, 4);
  assert.ok(prints.every((x) => x.pages > 5 && x.sheets === x.pages && x.white === 0 && x.photos >= photos.length));
});
