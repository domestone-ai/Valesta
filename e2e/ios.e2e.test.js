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
// The real app on a simulated iPhone or iPad, on a Mac (native/ios/try.sh): what only iOS can show — the page in its safe place, the
// screens between the clock and the home bar, the colours around them, files and addresses from other apps, the PDF, the position,
// the app behind another one. The link with the computer has the tests of the Android app (app-link.e2e.test.js).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const { pathToFileURL } = require('node:url');
const { app, simctl, results, pause, DEVICE, ID } = require('./ios-kit.js');
const { wrong, walk } = require('./edges.js');
const { computer, make, filed, note, phase, soon, until } = require('./link-kit.js');
const { letters, written, missing } = require('./pdf-kit.js');

const skip = process.env.VALESTA_IOS ? false : 'only in a simulator, on a Mac (native/ios/try.sh)';
const show = (p, fn, a) => p.page.evaluate(fn, a);
const act = (p, action) => show(p, (x) => document.querySelector(`[data-action="${x}"]`).click(), action); // also from a menu that is closed
const over = (p, name) => soon(async () => (await p.look()).window === name, `iOS shows ${name}`);
// Where the first page of a PDF is drawn: its first rectangle, in points from the corner below.
const area = (pdf) => {
  const all = pdf.toString('latin1');
  const stream = /\/Contents (\d+) 0 R/.exec(all);
  const from = all.indexOf('stream', all.search(new RegExp(`(^|\\s)${stream[1]} 0 obj`))) + 7;
  return /([-\d.]+) ([-\d.]+) ([-\d.]+) ([-\d.]+) re/.exec(zlib.inflateSync(pdf.subarray(from), { finishFlush: zlib.constants.Z_SYNC_FLUSH }).toString('latin1')).slice(1).map(Number);
};

test('ios: the page is in a safe place and has what it needs', { skip }, async (t) => {
  const p = await app(t);
  const has = await show(p, async () => ({
    platform: window.Capacitor.getPlatform(), address: location.href, safe: isSecureContext, crypto: !!(window.crypto && crypto.subtle), camera: !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia),
    archive: await window.ValestaStore.available(), stays: await navigator.storage.persisted().catch(String), room: await navigator.storage.estimate().catch(String), language: navigator.language, page: document.documentElement.lang,
    photo: await window.Capacitor.Plugins.ValestaSystem.camera(), screen: [innerWidth, innerHeight, devicePixelRatio], agent: navigator.userAgent,
  }));
  t.diagnostic(JSON.stringify(Object.assign({ name: p.name, start: `${p.started} ms` }, await p.look(), has)));
  assert.deepEqual([has.platform, has.safe, has.crypto, has.camera, has.archive], ['ios', true, true, true, true]);
  assert.deepEqual(has.photo, { allowed: true }, 'iOS has not asked yet: nobody has refused the camera');
  assert.match(has.language, /^it/);
  assert.equal(has.page, 'it');
});

test('ios: at the very first start, and on every screen, all is inside the edges', { skip }, async (t) => {
  const p = await app(t);
  await soon(async () => !(await p.look()).covered, 'the launch picture goes');
  t.diagnostic(`the page is seen after ${Date.now() - p.at} ms`);
  const { edges, room } = await p.look();
  await p.page.waitForSelector('.hm-hero');
  await pause(350);
  await p.page.screenshot('00-first');
  const found = (await show(p, wrong, edges)).map((x) => `00-first: ${x}`);
  // The page has the whole screen; only where a person writes the keyboard takes its part.
  const see = async (id) => {
    await p.page.screenshot(id);
    const now = await p.look();
    if (now.room[1] !== room[1] && !await show(p, () => document.activeElement.matches('input, textarea'))) found.push(`${id}: the page is ${now.room[1]} high and not ${room[1]} (${now.keyboard})`);
  };
  assert.deepEqual((await walk(p.page, edges, see)).concat(found), []);
});

test('ios: a field under the finger does not enlarge the page, and the keyboard moves nothing but its field', { skip }, async (t) => {
  const p = await app(t);
  await show(p, () => window.__valesta.goStep('features'));
  const look = () => show(p, () => {
    const [top, main, field] = ['.top', '#main', '[data-bind="subject.notes"]'].map((s) => document.querySelector(s).getBoundingClientRect());
    return { scale: visualViewport.scale, moved: Math.round(visualViewport.pageTop), header: Math.round(top.top), field: field.top >= main.top && field.bottom <= main.bottom, height: innerHeight, seen: Math.round(visualViewport.height) };
  });
  const { height } = await look();
  await p.page.click('[data-bind="subject.notes"]');
  await pause(1200);
  const open = await look();
  await p.page.screenshot('40-field');
  t.diagnostic(JSON.stringify([height, open]));
  assert.ok(open.height < height - 150, 'the keyboard is open');
  assert.deepEqual(open, { scale: 1, moved: 0, header: 0, field: true, height: open.height, seen: open.height });
  // From a field to another one the page does not move.
  await show(p, () => { window.__heights = []; addEventListener('resize', () => window.__heights.push(innerHeight)); });
  await p.page.click('[data-bind="subject.address"]');
  await pause(900);
  assert.deepEqual(await show(p, () => window.__heights.filter((x) => x > 700)), [], 'the keyboard stays');
  await show(p, () => { window.__heights = []; document.activeElement.blur(); });
  await soon(async () => (await look()).height === height, 'the page has its room back');
  await pause(900);
  assert.deepEqual(await show(p, () => window.__heights.filter((x, i, all) => x !== all[i - 1])), [height], 'in one step');
});

test('ios: what is around the page has the colour of the theme, also of the one of iOS', { skip }, async (t) => {
  t.after(() => simctl('ui', DEVICE, 'appearance', 'light'));
  const p = await app(t);
  const as = (dark, what) => soon(async () => {
    const now = await p.look();
    return now.bars === (dark ? 'light' : 'dark') && now.around === await show(p, () => getComputedStyle(document.documentElement).getPropertyValue('--ui-panel').trim().toUpperCase());
  }, what);
  const choose = (x) => show(p, (y) => document.querySelector(`[data-theme-choice="${y}"]`).click(), x);
  await choose('dark');
  await as(true, 'dark, chosen');
  await p.page.screenshot('41-dark');
  await choose('light');
  await as(false, 'light, chosen');
  await choose('auto');
  await simctl('ui', DEVICE, 'appearance', 'dark');
  await as(true, 'dark, as iOS');
});

test('ios: who has larger letters has them here too, also when they change while Valesta is open; the report stays the same', { skip }, async (t) => {
  const letters = (size) => simctl('ui', DEVICE, 'content_size', size);
  t.after(() => letters('large')); // the usual size
  const p = await app(t, { prepare: () => letters('extra-extra-extra-large') });
  const now = () => show(p, () => ({ asks: document.body.style.getPropertyValue('-webkit-text-size-adjust'), gets: document.documentElement.style.getPropertyValue('--letters'), text: getComputedStyle(document.body).fontSize, agent: navigator.userAgent, wide: innerWidth }));
  const paper = () => show(p, () => {
    window.__valesta.buildReportHtml();
    const all = [...document.querySelectorAll('#report .page')];
    return { fit: window.__valesta.fit, sizes: all.map((x) => { const y = x.querySelector('.pg-body p, .pg-body td, .cv-title, h1'); return y ? getComputedStyle(y).fontSize : ''; }), svg: [...document.querySelectorAll('#report svg text')].slice(0, 40).map((x) => Math.round(x.getBBox().height * 10) / 10) };
  });
  t.diagnostic(JSON.stringify(await now()));
  assert.deepEqual([(await now()).asks, (await now()).gets, (await now()).text], ['135%', '1.35', '18.9px']);
  const { edges } = await p.look();
  assert.deepEqual(await walk(p.page, edges, (id) => p.page.screenshot(`letters-135-${id}`)), []);
  const large = await paper();
  await letters('accessibility-extra-extra-extra-large');
  await soon(async () => (await now()).gets === '2', 'the letters of iOS have changed, the page follows them up to 200 %');
  assert.deepEqual(await walk(p.page, edges, (id) => p.page.screenshot(`letters-200-${id}`)), []);
  assert.deepEqual(await paper(), large);
  await letters('large');
  await soon(async () => (await now()).text === '14px', 'the usual size again');
  assert.deepEqual(await paper(), large, 'the pages have the sizes of the paper with every size of the letters');
});

test('ios: a valuation from another app opens; iOS asks where to save it', { skip }, async (t) => {
  const p = await app(t);
  const x = await p.state((s) => s);
  x.meta.id = 'vfile0001';
  x.subject.address = 'Via Del File 1';
  const file = path.join((await p.look()).home, 'Documents', 'Inbox', 'Casa di prova.json'); // where iOS puts a copy
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(x));
  await p.step('open', { url: pathToFileURL(file).href });
  await until(p, (s) => s.meta.id === 'vfile0001' && s.subject.address === 'Via Del File 1', null, 'the file is open');
  await soon(() => !fs.existsSync(file), 'the copy of iOS does not stay');
  await act(p, 'save');
  await over(p, 'UIDocumentPickerViewController');
  await pause(1500);
  await p.page.screenshot('42-save');
  await p.step('close');
  await over(p, '');
  assert.doesNotMatch(await show(p, () => document.querySelector('#toast').innerText), /\.json/, 'nothing was saved');
});

// A photo from the camera, a saved or shared file and the PDF leave a copy (docs/architecture.md, "Copies in the folders of the two apps").
test('ios: a copy in the folders of the app goes after an hour, when Valesta comes back', { skip }, async (t) => {
  const p = await app(t);
  const { home } = await p.look();
  const at = (...x) => path.join(home, ...x);
  const old = [at('Library', 'Caches', 'Vecchia.json'), at('Library', 'Caches', 'report', 'Vecchio.pdf'), at('tmp', 'WKWebFileUpload-prova', 'image.jpg')];
  const stays = [at('Library', 'Caches', 'altro.db'), at('tmp', 'altro', 'image.jpg'), at('Library', 'Caches', 'Di adesso.json')];
  const past = Date.now() / 1000 - 7200;
  for (const f of [...old, ...stays]) {
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, 'x');
    if (f !== stays[2]) fs.utimesSync(f, past, past);
  }
  for (const f of [old[2], stays[1]]) fs.utimesSync(path.dirname(f), past, past);
  await simctl('launch', DEVICE, 'com.apple.Preferences');
  await pause(1500);
  await simctl('launch', DEVICE, ID);
  await soon(() => !old.some((f) => fs.existsSync(f)) && !fs.existsSync(path.dirname(old[2])), 'the old copies are not there any more');
  for (const f of stays) assert.ok(fs.existsSync(f), `${path.basename(f)} stays`);
});

test('ios: an address valesta:// opens the app, that was behind another one', { skip }, async (t) => {
  const c = await computer(t);
  await make(c, 'vsistema01', 'Via Sistema 5');
  const p = await app(t);
  const [, host, key] = /^http:\/\/([^/]+)\/#(.+)$/.exec(await c.url());
  await simctl('launch', DEVICE, 'com.apple.Preferences');
  await pause(1500);
  await simctl('openurl', DEVICE, `valesta://link/${key}?h=${host}`);
  await pause(1500);
  await p.page.screenshot('43-address');
  await p.page.click('#dlg [data-action="mt-take"]');
  await until(p, (s) => s.meta.id === 'vsistema01', null, 'the valuation of the computer');
  await phase(p.page, 'on');
  // The person looks at something else, the computer goes on.
  await simctl('launch', DEVICE, 'com.apple.Preferences');
  await note(c.page, 'Scritto mentre Valesta era dietro');
  await pause(8000);
  await simctl('launch', DEVICE, ID);
  await until(p, (s) => /era dietro/.test(JSON.stringify(s.subject.notes)), null, 'the work of the computer');
  await p.page.screenshot('44-back');
});

test('ios: the report becomes a PDF of A4 pages, and iOS asks what to do with it', { skip }, async (t) => {
  const p = await app(t);
  await show(p, () => window.__valesta.goStep('deliver'));
  await pause(500);
  await act(p, 'print');
  await over(p, 'UIActivityViewController');
  const pages = await show(p, () => document.querySelectorAll('#report .page').length); // on a phone they are drawn for the print
  assert.ok(pages > 5);
  await pause(1500);
  await p.page.screenshot('45-share');
  const folder = path.join((await p.look()).home, 'Library', 'Caches', 'report');
  const names = fs.readdirSync(folder);
  assert.equal(names.length, 1);
  assert.match(names[0], /\.pdf$/);
  const pdf = fs.readFileSync(path.join(folder, names[0]));
  fs.writeFileSync(results('report.pdf'), pdf);
  const all = pdf.toString('latin1');
  t.diagnostic(`${names[0]}: ${pdf.length} bytes`);
  assert.equal((all.match(/\/Type\s*\/Page\b/g) || []).length, pages, 'a page for every page of the report');
  for (const [, w, h] of all.matchAll(/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/g)) assert.deepEqual([Math.round(+w), Math.round(+h)], [595, 842]);
  const [x, y, w, h] = area(pdf);
  assert.ok(x <= 0 && y <= 0 && x + w >= 595.276 && y + h >= 841.89, `the drawing covers the sheet: ${[x, y, w, h]}`);
  await p.step('close');
  await over(p, '');
  await soon(() => show(p, () => !document.body.classList.contains('printing')), 'the page is again as before');
  await p.page.screenshot('46-after');
});

// A report with photos is the heaviest. While the PDF is made, a photo that its frame cuts is drawn whole behind the frame (editor.js,
// wholePhotos): a browser of 2025 wrote it without its compression otherwise. How it looks is to see in report-photos.pdf: the white ring
// in the middle of every photo is round and whole.
test('ios: the photos of the report are in its PDF, and it is light enough for an e-mail', { skip }, async (t) => {
  const p = await app(t);
  await show(p, () => { window.__valesta.state.design.coverStyle = 'photo'; window.__valesta.goStep('photos'); });
  await show(p, async () => { // as large as those of a phone: wide, high and very wide
    const all = new DataTransfer();
    for (let i = 0; i < 12; i += 1) {
      const [w, h] = [[2400, 1800], [1800, 2400], [2400, 900]][i % 3];
      const c = Object.assign(document.createElement('canvas'), { width: w, height: h });
      const g = c.getContext('2d');
      for (let n = 0; n < 20000; n += 1) { g.fillStyle = `hsl(${30 * i + 40 * Math.random()} 45% ${35 + 35 * Math.random()}%)`; g.fillRect(w * Math.random() - 20, h * Math.random() - 20, 40, 40); }
      Object.assign(g, { lineWidth: 40, strokeStyle: '#fff' });
      g.beginPath(); g.arc(w / 2, h / 2, h / 4, 0, 7); g.stroke();
      all.items.add(new File([await new Promise((done) => { c.toBlob(done, 'image/jpeg', 0.9); })], `${i + 1}.jpg`, { type: 'image/jpeg' }));
    }
    const el = document.querySelector('#file-photos');
    el.files = all.files;
    el.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await until(p, (s) => s.photos.length === 12, null, 'twelve photos', 60000);
  await act(p, 'ft-cover'); // the first one, that is wide, on the cover
  await until(p, (s) => s.photos.filter((x) => x.cover).length === 1, null, 'the photo of the cover');
  const weight = await p.state((s) => Math.round(s.photos.reduce((sum, x) => sum + x.dataUrl.length * 0.75, 0)));
  await show(p, () => window.__valesta.goStep('deliver'));
  await pause(500);
  const from = Date.now();
  await act(p, 'print');
  await soon(async () => (await p.look()).window === 'UIActivityViewController', 'iOS asks what to do with the PDF', 90000);
  const time = Date.now() - from;
  const pages = await show(p, () => document.querySelectorAll('#report .page').length);
  const folder = path.join((await p.look()).home, 'Library', 'Caches', 'report');
  const pdf = fs.readFileSync(path.join(folder, fs.readdirSync(folder)[0]));
  fs.writeFileSync(results('report-photos.pdf'), pdf);
  const all = pdf.toString('latin1');
  const images = all.split(/\bendobj\b/).filter((x) => /\/Subtype\s*\/Image\b/.test(x)).map((x) => ['Width', 'Height', 'Filter'].map((k) => (new RegExp(`/${k}\\s*\\[?\\s*/?(\\w+)`).exec(x) || [])[1]));
  t.diagnostic(`${pages} pages in ${time} ms, ${pdf.length} bytes for ${weight} bytes of photos; pictures: ${images.map((x) => x.join(' ')).join(', ')}`);
  assert.equal((all.match(/\/Type\s*\/Page\b/g) || []).length, pages, 'a page for every page of the report');
  const whole = images.filter(([w, h]) => ['1800 1350', '1350 1800', '1800 675'].includes(`${w} ${h}`)); // the sizes that a photo has in a valuation
  assert.ok(whole.length >= 12, `every photo is there, and whole: ${whole.length}`);
  assert.ok(pdf.length < 25e6, `${pdf.length} bytes: too heavy for an e-mail`);
  await p.step('close');
  await over(p, '');
  await soon(() => show(p, () => !document.body.classList.contains('printing') && !document.querySelector('#report img[style]')), 'the page and its photos are again as before');
});

test('ios: the PDF has every letter of the report, also in Chinese, in Russian and in Romanian', { skip }, async (t) => {
  const p = await app(t);
  const folder = path.join((await p.look()).home, 'Library', 'Caches', 'report');
  for (const lang of ['it', 'zh', 'ru', 'ro']) {
    await show(p, () => { window.__valesta.goStep('identity'); document.querySelector('#tab-body [data-action="pop-lang"][data-key="report"]').click(); });
    await show(p, (l) => document.querySelector(`#pop [data-rl="${l}"]`).click(), lang);
    await show(p, () => window.__valesta.goStep('deliver'));
    await pause(500);
    await act(p, 'print');
    await over(p, 'UIActivityViewController');
    const words = await show(p, written);
    const [file] = fs.readdirSync(folder).map((name) => path.join(folder, name)).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs);
    const pdf = fs.readFileSync(file);
    fs.writeFileSync(results(`report-${lang}.pdf`), pdf);
    const lost = missing(words, pdf);
    t.diagnostic(`${lang}: ${letters(pdf).size} letters in the PDF, ${lost.length} missing${lost.length ? `: ${lost.join(' ')}` : ''}`);
    assert.deepEqual(lost, [], lang);
    assert.doesNotMatch(pdf.toString('latin1'), /LastResort/, `${lang}: no empty boxes in the place of a letter`);
    await p.step('close');
    await over(p, '');
    await soon(() => show(p, () => !document.body.classList.contains('printing')), 'the page is again as before');
  }
});

test('ios: the position of the device goes on the map', { skip }, async (t) => {
  const p = await app(t, { prepare: async () => { await simctl('privacy', DEVICE, 'grant', 'location', ID); await simctl('location', DEVICE, 'set', '45.4642,9.19'); } });
  await show(p, () => window.__valesta.goStep('features'));
  await p.page.click('[data-mv="locate"]');
  await until(p, (s) => Math.abs(s.subject.lat - 45.4642) < 0.001 && Math.abs(s.subject.lon - 9.19) < 0.001, null, 'the position');
  await p.page.screenshot('47-position');
});

test('ios: when iOS stops the page to have its memory back, the app starts it again with the work', { skip }, async (t) => {
  const p = await app(t);
  await make(p, 'vmemoria01', 'Via Memoria 1');
  await note(p.page, 'Scritto un attimo prima');
  await soon(async () => /attimo prima/.test(JSON.stringify(((await filed(p, 'vmemoria01')) || {}).state)), 'in the archive');
  await show(p, () => { window.__before = true; });
  const running = execFileSync('ps', ['-axo', 'pid=,command='], { encoding: 'utf8', maxBuffer: 1e8 }).split('\n').filter((x) => /CoreSimulator/.test(x) && /WebContent/.test(x));
  const all = running.map((x) => Number(x.trim().split(/\s+/)[0]));
  t.diagnostic(running.map((x) => x.trim().slice(-120)).join(' | '));
  assert.ok(all.length, 'the process of the page');
  all.forEach((pid) => process.kill(pid, 'SIGKILL'));
  await p.page.waitForFunction(() => !window.__before && !!window.__valesta);
  await until(p, (s) => s.subject.address === 'Via Memoria 1' && /attimo prima/.test(JSON.stringify(s.subject.notes)), null, 'the work is there again');
  await p.page.screenshot('48-again');
});

test('ios: an archive that iOS has thrown away comes back from its copy, that no backup of the device has', { skip }, async (t) => {
  const p = await app(t);
  await make(p, 'vcopia0001', 'Via Copia 1');
  await make(p, 'vcopia0002', 'Via Copia 2');
  await soon(async () => !!(await filed(p, 'vcopia0002')), 'in the archive');
  const { home } = await p.look();
  const folder = path.join(home, 'Library', 'NoCloud');
  const copy = (id) => path.join(folder, 'archive', 'valuations', `${id}.json`);
  await simctl('launch', DEVICE, 'com.apple.Preferences');
  await soon(() => fs.existsSync(copy('vcopia0001')) && fs.existsSync(copy('vcopia0002')), 'the copies, when Valesta goes behind');
  const marks = execFileSync('xattr', ['-l', folder], { encoding: 'utf8' });
  t.diagnostic(marks.replace(/\s+/g, ' ').slice(0, 200));
  assert.match(marks, /backup/i, 'iOS does not put the folder in a backup');
  await simctl('launch', DEVICE, ID);
  await p.page.close();
  fs.rmSync(path.join(home, 'Library', 'WebKit'), { recursive: true });
  const q = await app(t, { context: p.context });
  assert.equal((await filed(q, 'vcopia0002')).state.subject.address, 'Via Copia 2');
  assert.equal((await filed(q, 'vcopia0001')).state.subject.address, 'Via Copia 1');
});
