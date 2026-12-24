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
const { sheets, letters, written, missing, bookmarks } = require('./pdf-kit.js');

const inFirefox = process.env.VALESTA_ENGINE === 'Firefox' ? false : 'only in Firefox (e2e/firefox.js)';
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

const printedOnMac = (t, page, name) => {
  const file = results(name);
  const said = execFileSync('swift', [path.join(__dirname, '..', 'native/ios/print-mac.swift'), page, file], { encoding: 'utf8', timeout: 150000 });
  const pages = Number(said.trim());
  assert.ok(pages > 5, said);
  const paper = sheets(fs.readFileSync(file));
  t.diagnostic(`${pages} pages; ${paper.count} sheets of ${paper.size}`);
  assert.equal(paper.count, pages);
  assert.ok(paper.a4, `A4, not ${paper.size}`);
};

test('safari: the report is printed on as many sheets as its pages', { skip: onMac }, (t) => printedOnMac(t, path.join(DIST, '..', 'Valesta.html'), 'mac.pdf'));

test('safari: also where the paper keeps its own margins, as on an iPhone, on an iPad and on a Mac before Safari 18.2', { skip: onMac }, (t) => {
  const change = (html, from, to) => { assert.ok(html.includes(from), from); return html.replace(from, to); };
  let html = fs.readFileSync(path.join(DIST, '..', 'Valesta.html'), 'utf8').replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, '');
  html = change(html, '@page { size: A4; margin: 0; }', '@page { size: A4; }');
  html = change(html, '@supports (-webkit-touch-callout: none) or ((font: -apple-system-body) and (not (scrollbar-width: auto))) {', '@supports (color: red) {');
  const page = results('margins.html');
  fs.writeFileSync(page, html);
  t.after(() => fs.rmSync(page));
  printedOnMac(t, page, 'mac-margins.pdf');
});
