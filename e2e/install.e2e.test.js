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
// The page that installs Valesta (dist/Web/install/), in a real browser: each device finds its own way first, every button
// does something, the web app starts without a network afterwards, and no text is cut in any of the 17 languages. The words and the
// rules of the device: tests/install.test.js. Needs "npm install" and a build (python -I build.py). Run: npm run test:e2e
const { test } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { DIST, COMPUTER, PHONE, address, network, visitor, ready, soon, overflow } = require('./page-kit.js');
const { TEXTS, WORDS } = require('../src/install/texts.js');
const QR = require('../src/js/qr.js');
const VERSION = require('../package.json').version;

const FOLDER = path.join(DIST, 'install');
const html = () => fs.readFileSync(path.join(FOLDER, 'index.html'), 'utf8');
const IT = TEXTS.it;
const said = (s, words) => s.replace(/\{(\w+)\}/g, (m, k) => (words || WORDS.it)[k] || '');
const UA = {
  android: 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36',
  samsung: 'Mozilla/5.0 (Linux; Android 16; SM-S928B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36',
  instagram: 'Mozilla/5.0 (Linux; Android 16; SM-S928B; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/143.0.0.0 Mobile Safari/537.36 Instagram 361.0.0.46.88 Android',
  iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1',
  iphoneIn: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [LinkedInApp]/9.30',
  windows: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0',
  mac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Safari/605.1.15',
};
const phone = (ua, o) => Object.assign({}, PHONE, { userAgent: ua }, o);
const computer = (ua, o) => Object.assign({}, COMPUTER, { userAgent: ua }, o);
async function open(t, o, where) {
  const page = await visitor(t, o);
  await page.goto(`${address()}install/${where || ''}`);
  return page;
}
const text = (page, sel) => page.$eval(sel, (el) => el.textContent.replace(/\s+/g, ' ').trim());
const way = (page) => page.getAttribute('[role="tab"][aria-selected="true"]', 'data-way');
const link = (page, sel) => page.getAttribute(sel, 'href');

test('the built page is small, whole and closed: its own scripts only, nothing from another server', () => {
  const page = html();
  assert.doesNotMatch(page, /\/\*@|<!--@|@[A-Z_]+@/, 'every part is in its place');
  assert.ok(page.length < 220 * 1024, `the page weighs ${Math.round(page.length / 1024)} KB`);
  const files = fs.readdirSync(FOLDER).sort();
  assert.deepEqual(files, ['index.html', 'inter-cyrillic.woff2', 'inter-latin-ext.woff2', 'inter.woff2', 'literata-cyrillic.woff2', 'literata-latin-ext.woff2', 'literata.woff2']);
  for (const f of files.filter((x) => x.endsWith('.woff2'))) assert.equal(fs.readFileSync(path.join(FOLDER, f)).subarray(0, 4).toString(), 'wOF2', f);
  const policy = /http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(page)[1];
  const hash = (s) => `'sha256-${crypto.createHash('sha256').update(s, 'utf8').digest('base64')}'`;
  const scripts = Array.from(page.matchAll(/<script>([\s\S]*?)<\/script>/g), (m) => hash(m[1]));
  const rule = Object.fromEntries(policy.split('; ').map((x) => [x.split(' ')[0], x.split(' ').slice(1)]));
  assert.deepEqual(rule['default-src'], ["'none'"]);
  assert.deepEqual(rule['script-src'].slice().sort(), scripts.sort(), 'the scripts of this page, by their hash');
  assert.doesNotMatch(policy, /https?:|unsafe-eval|\*/, 'no other server');
  assert.doesNotMatch(page, /<(script|img|iframe|link)[^>]+(src|href)="https?:(?!\/\/domestone-ai\.github\.io\/Valesta\/install\/")/, 'nothing comes from outside');
});

test('every language has the letters of the app, never two fonts in a word, and no file that its page does not show', { skip: !!process.env.VALESTA_ENGINE && 'only Chrome says which font draws a letter' }, async (t) => {
  const needless = { it: /literata-/, pl: /literata-cyr/, ru: /literata-lat/, zh: /-(lat|cyr)/ }; // tests/fonts.test.js has the letters of all the languages
  for (const [lang, no] of Object.entries(needless)) {
    const page = await visitor(t, computer(UA.windows, { locale: lang }));
    const got = [];
    page.on('request', (r) => { if (r.url().endsWith('.woff2')) got.push(r.url().split('/').pop()); });
    await page.goto(`${address()}install/`);
    assert.equal(await page.evaluate(() => document.fonts.ready.then(() => document.documentElement.lang)), lang);
    assert.deepEqual(got.filter((f) => no.test(f)), [], lang);
    if (lang === 'zh') continue; // the fonts of the system, for the whole text
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('DOM.enable');
    await cdp.send('CSS.enable');
    const { root } = await cdp.send('DOM.getDocument');
    const { nodeIds } = await cdp.send('DOM.querySelectorAll', { nodeId: root.nodeId, selector: 'body *' });
    const drawn = (await Promise.all(nodeIds.map((nodeId) => cdp.send('CSS.getPlatformFontsForNode', { nodeId })))).flatMap((x) => x.fonts.map((f) => f.familyName));
    assert.ok(drawn.length > 20, lang);
    assert.deepEqual([...new Set(drawn)].filter((f) => !/^(Inter|Literata)/.test(f)), [], `${lang}: the fonts of the app only`);
  }
});

test('who comes from the app reads if there is a new version, and that the valuations stay', async (t) => {
  const fill = (s, have) => s.replace('{have}', have).replace('{v}', VERSION);
  for (const [o, way1, file] of [[computer(UA.windows), 'windows', `Valesta-Setup-${VERSION}.exe`], [phone(UA.android), 'android', `Valesta-${VERSION}.apk`]]) {
    const old = await open(t, o, `?lang=it#${way1},1.0`);
    assert.equal(await text(old, '#update'), fill(IT.upNew, '1.0'), way1);
    assert.equal(await way(old), way1);
    assert.ok((await link(old, '#panel a.get')).endsWith(`/${file}`), 'the file to install is on the same page');
    assert.ok((await old.locator('#update').boundingBox()).y < (await old.locator('#panel a.get').boundingBox()).y, 'said before the file');
    const last = await open(t, o, `?lang=it#${way1},${VERSION.replace(/\.0$/, '')}`);
    assert.equal(await text(last, '#update'), fill(IT.upLast, VERSION.replace(/\.0$/, '')), `${way1}: nothing to do`);
  }
  // Who only looks for the program, or another device, reads nothing of a version.
  for (const where of ['?lang=it', '?lang=it#windows', '?lang=it#windows,<b>1.0</b>']) assert.equal(await (await open(t, computer(UA.windows), where)).locator('#update').count(), 0, where);
});

test('each device finds its own way first, with the file of this version', async (t) => {
  const base = `https://github.com/domestone-ai/Valesta/releases/download/v${VERSION}/`;
  for (const [name, o, title, href] of [
    ['android', phone(UA.android), 'appT', `${base}Valesta-${VERSION}.apk`],
    ['ios', phone(UA.iphone), 'iosT', null],
    ['windows', computer(UA.windows), 'winT', `${base}Valesta-Setup-${VERSION}.exe`],
    ['mac', computer(UA.mac), 'macT', null],
  ]) {
    const page = await open(t, o);
    assert.equal(await way(page), name);
    assert.equal(await text(page, 'h1'), IT.title);
    assert.equal(await text(page, '#panel h2'), IT[title], name);
    assert.equal(await page.isVisible('#inside'), false, `${name}: a real browser`);
    if (href) assert.equal(await link(page, '#panel a.get'), href);
    else assert.equal(await page.$$eval('#panel a[href*="/releases/download/"]', (l) => l.length), 0, `${name}: no file to download`);
    assert.equal(await link(page, '#panel a.open'), '../', `${name}: Valesta in the browser`);
  }
});

test('the ways are tabs: a click and the arrows change them, and the address keeps the one on the screen', async (t) => {
  const page = await open(t, computer(UA.windows));
  assert.equal(await page.$$eval('[role="tab"]', (l) => l.map((x) => x.dataset.way).join()), 'android,ios,windows,mac');
  await page.click('[data-way="android"]');
  assert.equal(await text(page, '#panel h2'), IT.appT);
  assert.equal(new URL(page.url()).hash, '#android');
  await page.keyboard.press('ArrowRight');
  assert.equal(await way(page), 'ios');
  assert.equal(await page.evaluate(() => document.activeElement.dataset.way), 'ios', 'the focus goes with the choice');
  await page.keyboard.press('End');
  assert.equal(await way(page), 'mac');
  await page.keyboard.press('ArrowRight');
  assert.equal(await way(page), 'android', 'round');
  assert.equal(await page.$$eval('[role="tab"][tabindex="0"]', (l) => l.length), 1);
  assert.equal(await page.getAttribute('#panel', 'aria-labelledby'), await page.getAttribute('[role="tab"][aria-selected="true"]', 'id'));
  const other = await open(t, computer(UA.windows), '#ios');
  assert.equal(await way(other), 'ios', 'a link to one way');
});

test('the language is the one of the browser; another one, chosen here, is the one of Valesta too', async (t) => {
  const page = await open(t, phone(UA.android));
  assert.equal(await page.getAttribute('html', 'lang'), 'it');
  assert.equal(await page.$$eval('#lang option', (l) => l.length), 17);
  await page.selectOption('#lang', 'de');
  assert.equal(await page.getAttribute('html', 'lang'), 'de');
  assert.equal(await text(page, 'h1'), TEXTS.de.title);
  assert.equal(await page.title(), TEXTS.de.title);
  await page.click('#panel a.open');
  await ready(page);
  assert.equal(await page.getAttribute('html', 'lang'), 'de', 'Valesta opens in that language');
  const asked = await open(t, phone(UA.android), '?lang=fr');
  assert.equal(await text(asked, 'h1'), TEXTS.fr.title, 'the language of the link');
  assert.equal(await asked.evaluate(() => localStorage.getItem('valesta-ui-lang')), null, 'a link chooses nothing for Valesta');
});

test('the page follows the browser that changes its language, until the person chooses one here', async (t) => {
  const page = await open(t, phone(UA.android));
  const now = (...list) => page.evaluate((l) => { Object.defineProperty(navigator, 'languages', { configurable: true, get: () => l }); window.dispatchEvent(new Event('languagechange')); }, list);
  await now('fr-FR', 'en');
  assert.deepEqual([await page.getAttribute('html', 'lang'), await text(page, 'h1'), await page.inputValue('#lang')], ['fr', TEXTS.fr.title, 'fr']);
  await page.selectOption('#lang', 'de');
  await now('es-ES');
  assert.equal(await page.getAttribute('html', 'lang'), 'de', 'the choice of the person stays');
});

test('Android: the names of the buttons as the phone writes them, and what to do when nothing happens', async (t) => {
  const page = await open(t, phone(UA.android));
  const steps = await page.$$eval('#panel ol.st > li > p', (l) => l.map((x) => x.textContent.replace(/\s+/g, ' ').trim()));
  assert.deepEqual(steps, [said(IT.aOpen), said(IT.aAllow), said(IT.aInstall)]);
  assert.equal(await page.$$eval('#panel ol.st > li > .pic[aria-hidden="true"]', (l) => l.length), 3, 'a drawing for each step');
  assert.equal(await page.getAttribute('#nothing', 'open'), null, 'closed on another phone');
  await page.click('#nothing summary');
  assert.ok((await text(page, '#nothing')).includes(said(IT.no1)));
  assert.ok((await text(page, '#nothing')).includes(said(IT.noOld)), 'and what to do with version 1.0 or 1.1, that this one cannot replace');
  const samsung = await open(t, phone(UA.samsung));
  await soon(samsung, () => document.getElementById('nothing').open);
  assert.ok(await samsung.isVisible('#nothing ol'), 'open on a Samsung, where it happens');
});

test('Android: what the browser can say of the file is told under the button, before the person presses it', async (t) => {
  const page = await open(t, phone(UA.android));
  const at = (sel) => page.$eval(sel, (el) => Math.round(el.getBoundingClientRect().top));
  assert.equal(await text(page, '#before'), IT.appWarn);
  assert.ok(await at('#panel a.get') < await at('#before') && await at('#before') < await at('#panel ol.st'), 'between the button and the steps');
  await page.click('[data-way="windows"]');
  assert.equal(await page.$('#before'), null, 'the way of Windows has it in its first step');
});

// Smart App Control of Windows 11 stops an app without a signature, and its notice has no button to go on.
test('Windows: what to do when the notice does not have the button of the second step', async (t) => {
  const page = await open(t, { userAgent: UA.windows });
  const steps = await page.$$eval('#panel ol.st > li > p', (l) => l.map((x) => x.textContent.replace(/\s+/g, ' ').trim()));
  assert.equal(steps[1], said(IT.w2));
  assert.equal(await text(page, '#panel .tip'), said(IT.wNo));
  assert.ok((await text(page, '#panel .tip')).includes('Controllo intelligente delle app'), 'as Windows calls it');
  assert.ok(await page.isVisible('#panel .card.web a.open'), 'the way out is on the same screen');
});

test('the download starts and the first step comes into view', async (t) => {
  const page = await open(t, phone(UA.android, { viewport: { width: 360, height: 560 } }));
  await page.evaluate(() => document.addEventListener('click', (e) => { if (e.target.closest('a.get')) e.preventDefault(); }));
  assert.equal(await page.$eval('#panel ol.st > li', (li) => li.getBoundingClientRect().bottom < innerHeight), false, 'below the edge of a small screen');
  await page.click('a.get');
  await soon(page, () => { const r = document.querySelector('#panel ol.st > li').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight + 1; });
});

test('iPhone: the App Store is the first way as soon as it has Valesta; until then the steps of the web app are', async (t) => {
  const page = await open(t, phone(UA.iphone, { locale: 'it-IT' }));
  assert.equal(await way(page), 'ios');
  assert.equal(await page.locator('#panel a.get').count(), 0, 'nothing that cannot be installed');
  const later = await visitor(t, phone(UA.iphone, { locale: 'it-IT' }));
  await later.context().addInitScript(() => { let r; Object.defineProperty(window, 'VALESTA_RELEASE', { get: () => r, set: (x) => { r = Object.assign(x, { store: 'https://apps.apple.com/app/id1' }); } }); });
  await later.goto(`${address()}install/`);
  assert.equal(await link(later, '#panel a.get'), 'https://apps.apple.com/app/id1');
  assert.equal(await text(later, '#panel a.get'), IT.iosStore);
});

test('inside another app: the way out on Android, the address to copy everywhere', async (t) => {
  const page = await open(t, phone(UA.instagram, { permissions: ['clipboard-read', 'clipboard-write'] }));
  assert.equal(await text(page, '#inside h2'), IT.inT);
  assert.match(await link(page, '#inside a.btn'), /^intent:\/\/127\.0\.0\.1:\d+\/install\/\?lang=it#Intent;scheme=http;.*;end$/);
  await page.click('#copy');
  await soon(page, (s) => document.getElementById('copy').textContent.trim() === s, IT.inCopied);
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), 'https://domestone-ai.github.io/Valesta/install/?lang=it');
  const iphone = await open(t, phone(UA.iphoneIn));
  assert.equal(await iphone.$$eval('#inside a.btn', (l) => l.length), 0, 'an iPhone has no such address');
  await iphone.evaluate(() => { Object.defineProperty(navigator, 'clipboard', { value: undefined }); });
  await iphone.click('#copy');
  assert.equal(await iphone.evaluate(() => getSelection().toString()), 'https://domestone-ai.github.io/Valesta/install/?lang=it', 'without the clipboard the address is selected, to copy by hand');
});

// What Chrome and Edge send when a site can be installed.
const offer = (page, outcome) => page.evaluate((o) => {
  const e = new Event('beforeinstallprompt', { cancelable: true });
  e.prompt = () => { window.__asked = (window.__asked || 0) + 1; return Promise.resolve({ outcome: o }); };
  e.userChoice = Promise.resolve({ outcome: o });
  window.dispatchEvent(e);
}, outcome);

test('the web app: one button when the browser can install it, the words of the menu when it cannot', async (t) => {
  const page = await open(t, phone(UA.android));
  assert.equal(await page.isVisible('#web-go'), false);
  assert.equal(await text(page, '.web .menu'), said(IT.webMenu));
  await offer(page, 'dismissed');
  assert.equal(await text(page, '#web-go'), IT.webGo);
  await page.click('#web-go');
  await soon(page, () => window.__asked === 1);
  await soon(page, () => !document.getElementById('web-go'));
  assert.equal(await page.isVisible('#installed'), false, 'refused: nothing is installed');
  for (const [name, ua] of [['windows', UA.windows], ['mac', UA.mac]]) {
    const other = await open(t, computer(ua));
    await offer(other, 'accepted');
    assert.equal(await text(other, '#web-go'), IT.webGo, name);
  }
});

test('the installed web app opens without a network; the installation page always comes from the network', async (t) => {
  const page = await open(t, phone(UA.android));
  await offer(page, 'accepted');
  await page.click('#web-go');
  await soon(page, () => { const el = document.getElementById('installed'); return el && !el.hidden; });
  assert.equal(await text(page, '#installed h2'), IT.okT);
  assert.equal(await link(page, '#installed a.btn'), '../');
  await soon(page, async () => { const r = await navigator.serviceWorker.getRegistration('../'); return !!(r && r.active); });
  const again = await page.goto(`${address()}install/`);
  assert.equal(again.fromServiceWorker(), false, 'a new version of the page is seen at once');
  await network(page, false);
  const app = await page.goto(address());
  await ready(page);
  assert.equal(app.fromServiceWorker(), true);
  assert.equal(await text(page, '.hm-hero h1').then((s) => s.length > 0), true, 'Valesta, without a network');
  await network(page, true);
});

test('the app that Safari puts in the Dock or on the Home Screen begins without the work done in Safari: the page says it', async (t) => {
  for (const [ua, screen, says] of [[UA.mac, computer, true], [UA.mac.replace(/Version.*$/, 'Chrome/143.0.0.0 Safari/537.36'), computer, false], [UA.iphone, phone, true]]) {
    const page = await open(t, screen(ua));
    assert.equal((await page.$$eval('#panel .tip', (l) => l.map((x) => x.textContent.replace(/\s+/g, ' ').trim()))).includes(said(IT.iosKeep)), says, ua);
  }
});

test('in the window of the installed web app the page says so and goes back to Valesta', async (t) => {
  const page = await visitor(t, phone(UA.android));
  await page.addInitScript(() => { const real = window.matchMedia.bind(window); window.matchMedia = (q) => (/display-mode: standalone/.test(q) ? Object.assign(Object.create(null), { matches: true, addEventListener() {} }) : real(q)); });
  await page.goto(`${address()}install/`);
  assert.equal(await text(page, '#installed h2'), IT.okT);
});

test('on a computer the code opens this page on the phone', async (t) => {
  const page = await open(t, computer(UA.windows));
  const drawn = (s) => / d="([^"]+)"/.exec(s)[1];
  const code = await page.$eval('#panel svg.qr path', (p) => p.getAttribute('d'));
  assert.equal(code, drawn(QR.svg('https://domestone-ai.github.io/Valesta/install/?lang=it')));
  await page.click('[data-way="android"]');
  assert.equal(await page.isVisible('#panel svg.qr'), true, 'for the way of the phone too');
  const onPhone = await open(t, phone(UA.android));
  assert.equal(await onPhone.$$eval('svg.qr', (l) => l.length), 0, 'not on the phone itself');
});

test('on a phone the way of the computer is an address to open there, with room around its button', async (t) => {
  const page = await open(t, phone(UA.android, { permissions: ['clipboard-read', 'clipboard-write'] }), '#windows');
  const says = await page.$eval('#panel .here', (e) => e.innerText);
  assert.ok(says.startsWith(IT.pcHere), `what to do with the address comes first: ${says}`);
  assert.equal(await page.$$eval('#panel a.get', (l) => l.length), 0, 'the file for the computer is of no use on a phone');
  const gap = await page.evaluate(() => document.querySelector('#panel .here .btn').getBoundingClientRect().top - document.querySelector('#panel .here .addr').getBoundingClientRect().bottom);
  assert.ok(gap >= 8, `the button stands ${gap} px under the address`);
  await page.click('#panel .here .btn');
  await soon(page, (s) => document.querySelector('#panel .here .btn').textContent.trim() === s, IT.inCopied);
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), 'https://domestone-ai.github.io/Valesta/install/?lang=it');
});

test('without JavaScript the page still gives the files and the web app', async (t) => {
  const page = await open(t, computer(UA.windows, { javaScriptEnabled: false }));
  for (const end of ['.apk', '.exe']) assert.equal(await page.isVisible(`noscript a[href$="${end}"], a[href$="${end}"]`), true, end);
  assert.equal(await page.isVisible('a[href="../"]'), true);
});

test('no text is cut, no word of a drawing is in two pieces and nothing goes past the edge, in 17 languages, four ways and four sizes; controls are big enough for a finger', async (t) => {
  const wrong = [];
  await Promise.all([[320, 568], [384, 752], [820, 1180], [1280, 800]].map(async ([width, height], n) => {
    const small = width < 760;
    const page = await open(t, Object.assign({}, small ? PHONE : COMPUTER, { userAgent: small ? UA.samsung : UA.windows, viewport: { width, height }, colorScheme: n % 2 ? 'dark' : 'light' }));
    for (const lang of Object.keys(TEXTS)) {
      await page.selectOption('#lang', lang);
      for (const w of ['android', 'ios', 'windows', 'mac']) {
        await page.click(`[data-way="${w}"]`);
        const out = await page.evaluate((finger) => {
          const bad = [];
          document.querySelectorAll('details').forEach((d) => { d.open = true; });
          const shown = (el) => el.getClientRects().length > 0;
          for (const el of document.querySelectorAll('h1, h2, h3, p, li, a, button, summary, option, .pic, .pic *')) {
            if (!shown(el) || el.closest('svg')) continue;
            if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).display !== 'inline') bad.push(`cut: ${el.className || el.tagName} «${el.textContent.trim().slice(0, 40)}» ${el.scrollWidth} > ${el.clientWidth}`);
          }
          for (const d of document.querySelectorAll('.w svg')) if (!d.parentElement.textContent.trim() && !d.parentElement.getAttribute('aria-label')) bad.push('a drawing without a name in «' + d.closest('li, p, h3').textContent.trim().slice(0, 40) + '»');
          for (const pic of document.querySelectorAll('.pic')) {
            const box = pic.getBoundingClientRect();
            for (const el of pic.querySelectorAll('.say, .hit')) {
              const r = el.getBoundingClientRect();
              if (r.left < box.left - 0.5 || r.right > box.right + 0.5 || r.top < box.top - 0.5 || r.bottom > box.bottom + 0.5) bad.push(`outside its drawing: «${el.textContent.trim().slice(0, 40)}»`);
            }
          }
          // In a drawing a word stays whole; Chinese has no spaces, and can go to a new line after any sign.
          for (const say of document.querySelectorAll('.pic .say, .pic .hit')) {
            const texts = document.createTreeWalker(say, NodeFilter.SHOW_TEXT);
            for (let n = texts.nextNode(); n; n = texts.nextNode()) for (const m of n.data.matchAll(/[\p{L}\p{N}’]{2,}/gu)) {
              if (/\p{Script=Han}/u.test(m[0])) continue;
              const r = document.createRange();
              r.setStart(n, m.index);
              r.setEnd(n, m.index + m[0].length);
              if (new Set([...r.getClientRects()].filter((x) => x.width > 0).map((x) => Math.round(x.top))).size > 1) bad.push(`a word in two pieces in a drawing: ${m[0]}`);
            }
          }
          if (finger) for (const el of document.querySelectorAll('.btn, [role="tab"], select, summary')) if (shown(el) && el.getBoundingClientRect().height < 44) bad.push(`small: «${el.textContent.trim().slice(0, 30)}» ${el.getBoundingClientRect().height}`);
          return bad;
        }, small);
        const past = await overflow(page);
        if (past > 0) out.push(`${past} px past the edge`);
        if (out.length) wrong.push(`${lang} ${w} ${width}: ${out.slice(0, 3).join(' | ')}`);
      }
    }
  }));
  assert.deepEqual(wrong, []);
});
