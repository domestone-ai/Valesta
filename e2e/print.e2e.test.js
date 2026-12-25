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
