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
// What only a real finger shows, on a simulated iPhone or iPad (native/ios/Touch): the keyboard and the clipboard of iOS, the photos and
// the files of the device, the question for the position and the settings, the printing from Safari. The rest is in ios.e2e.test.js.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { app, safari, finger, simctl, results, pause, DEVICE, ID, SAFARI } = require('./ios-kit.js');
const { computer, make, phase, soon, until } = require('./link-kit.js');
const { bare } = require('./pdf-kit.js');

const skip = process.env.VALESTA_IOS ? false : 'only in a simulator, on a Mac (native/ios/try.sh)';
const TALL = { width: 440, height: 956 }; // the iPhone where every window of iOS is tried to the end
const BOARD = 'com.apple.springboard'; // it shows the questions of iOS
const SETTINGS = 'com.apple.Preferences';
let touch;
before(async () => { if (!skip) touch = await finger(); }, { timeout: 240000 });
after(async () => { if (touch) await touch.stop(); });
const show = (p, fn, a) => p.page.evaluate(fn, a);
const step = (p, name) => show(p, (x) => window.__valesta.goStep(x), name);
// What the screen has, for the pictures of the results: all the names, with their places.
const see = async (p, name, id) => {
  const all = await touch.see(id);
  fs.writeFileSync(results(`${name}.json`), all.map((x) => JSON.stringify(x)).join('\n'));
  await p.page.screenshot(name);
  return all;
};

// ---------- the keyboard and the clipboard ----------
// The field where one writes: all of it, or its first line where the keyboard leaves room for little more (a small iPhone on its side).
const field = (line) => {
  const el = document.activeElement;
  const r = el.getBoundingClientRect();
  const bottom = line ? Math.min(r.bottom, r.top + 40) : r.bottom;
  return { name: el.dataset.bind, top: r.top, bottom, from: document.querySelector('.top').getBoundingClientRect().bottom, to: innerHeight, free: [r.top + 2, bottom - 2].every((y) => document.elementFromPoint(r.left + 20, y) === el) };
};
const inSight = async (p, what, name = 'subject.notes') => {
  await soon(async () => (await p.look()).keyboard > 100, 'the keyboard');
  assert.equal(await show(p, () => visualViewport.scale), 1, 'iOS does not enlarge the page');
  const line = await show(p, () => innerHeight < 200);
  let f;
  await soon(async () => { f = await show(p, field, line); return f.name === name && f.free && f.bottom <= f.to && f.top >= f.from; }, 'in sight').catch(() => assert.fail(`the field is not in sight ${what}: ${JSON.stringify(f)}`));
};

const HIDE = ['Fine', 'Done', 'Nascondi tastiera', 'Hide keyboard'];
const tablet = (p) => show(p, () => Math.min(screen.width, screen.height) > 700);
// On a simulated iPad the key can leave the bar of the keyboard of the Mac: it has a trial of its own, the last one.
const hide = async (p) => { if (await tablet(p)) await show(p, () => document.activeElement.blur()); else await touch.press(HIDE, { type: 'button', time: 3 }); };

test('touch: one writes with the keyboard of iOS, also with the device on its side', { skip }, async (t) => {
  const p = await app(t);
  await step(p, 'features');
  const [wide, whole] = await show(p, () => [innerWidth, innerHeight]);
  await touch.tap(p.page, '[data-bind="subject.notes"]');
  await inSight(p, 'above the keyboard');
  await touch.type('Vista mare');
  await until(p, (s) => /Vista mare$/.test(typeof s.subject.notes === 'string' ? s.subject.notes : JSON.stringify(s.subject.notes).replace(/"}?$/, '')), null, 'what was written');
  await p.page.screenshot('60-keyboard');
  await hide(p);
  await soon(() => show(p, (h) => innerHeight === h && document.activeElement === document.body, whole), 'the whole screen is there again');
  t.after(() => touch.turn('')); // also after an error: the trials that follow hold it upright
  await touch.turn('left');
  await soon(() => show(p, () => innerWidth > innerHeight), 'on its side');
  await soon(async () => JSON.stringify(await show(p, () => ['t', 'r', 'b', 'l'].map((x) => parseFloat(getComputedStyle(document.documentElement).getPropertyValue(`--safe-${x}`))))) === JSON.stringify((await p.look()).edges), 'the room of the system');
  await p.page.screenshot('61-side');
  await touch.tap(p.page, '[data-bind="subject.notes"]');
  await inSight(p, 'on its side');
  await p.page.screenshot('62-side-keyboard');
  await touch.turn('');
  await soon(() => show(p, (w) => innerWidth === w, wide), 'upright again'); // on an iPad what the keyboard leaves is wider than high
});

test('touch: a touch in an amount chooses it whole, and what is written takes its place', { skip }, async (t) => {
  const p = await app(t);
  await show(p, () => window.__valesta.goQuick(2));
  assert.equal(await p.state((s) => s.comparables[0].price), 245000);
  await touch.tap(p.page, '[data-bind="comparables.0.price"]');
  await inSight(p, 'above the bar with the value', 'comparables.0.price');
  await touch.type('310500');
  await until(p, (s) => s.comparables[0].price === 310500, null, 'the new price');
  await p.page.screenshot('62-amount');
});

test('touch: the instruction for the chat goes in the clipboard, and the answer comes back from it', { skip }, async (t) => {
  const p = await app(t);
  await show(p, () => { window.__valesta.goQuick(1); document.querySelector('#tab-body [data-action="paste"]').click(); });
  await touch.tap(p.page, '#dlg [data-action="pb-copy"]');
  await soon(async () => /Valesta/.test(await simctl('pbpaste', DEVICE)), 'the clipboard has the instruction');
  execFileSync('xcrun', ['simctl', 'pbcopy', DEVICE], { input: JSON.stringify({ comune: 'Modena' }) });
  await touch.tap(p.page, '#pb-in');
  await pause(1500);
  await touch.tap(p.page, '#pb-in', 'hold');
  await touch.press(['Incolla', 'Paste']);
  await soon(() => show(p, () => /Modena/.test(document.querySelector('#pb-in').value)), 'the answer is in the window');
  await p.page.screenshot('63-pasted');
  await hide(p).catch(() => {});
  await show(p, () => { document.querySelector('#pb-see').open = true; });
  await touch.tap(p.page, '#pb-text');
  await pause(1500);
  assert.equal(await show(p, () => visualViewport.scale), 1, 'iOS does not enlarge the page');
});

// ---------- the photos and the files of the device ----------
// On an iPad these two windows are not in what the finger can read: it goes by their places, that are the ones of the iPad Pro 13".
const PAD = /iPad Pro 13/.test(process.env.VALESTA_RESULTS || '') ? { photos: [[463, 645], [553, 645], [840, 398]], file: [530, 486] } : null; // two photos and the button; a recent file
// The place where a photo was taken: the GPS part of its EXIF.
const placed = (jpeg) => {
  const at = jpeg.indexOf('Exif\0\0', 0, 'latin1');
  if (at < 0) return false;
  const tiff = jpeg.subarray(at + 6);
  const little = tiff.toString('latin1', 0, 2) === 'II';
  const n = (o, size) => (little ? tiff.readUIntLE(o, size) : tiff.readUIntBE(o, size));
  const from = n(4, 4);
  return Array.from({ length: n(from, 2) }, (_, i) => n(from + 2 + i * 12, 2)).includes(0x8825);
};

test('touch: the photos of the device go in the valuation, without the place where they were taken', { skip }, async (t) => {
  const p = await app(t);
  await step(p, 'photos');
  await show(p, () => { // the photos as iOS gives them: how they begin
    window.__got = [];
    document.querySelector('#file-photos').addEventListener('change', (e) => { for (const f of e.target.files) f.slice(0, 200000).arrayBuffer().then((b) => window.__got.push(btoa(Array.from(new Uint8Array(b), (x) => String.fromCharCode(x)).join('')))); }, true);
  });
  const had = await p.state((s) => s.photos.length);
  await touch.tap(p.page, '[data-action="photo-add"]');
  await touch.press(['Libreria foto', 'Photo Library']);
  const pictures = async () => (await touch.see(ID)).filter((x) => x.type === 43 && x.at[2] > 80 && x.at[2] < 300 && x.at[1] > 150);
  if (PAD) {
    await pause(4000);
    await see(p, '64-library', ID);
    for (const [x, y] of PAD.photos) { await touch.at(x, y); await pause(700); }
  } else {
    await soon(async () => (await pictures()).length > 2, 'the photos of the device');
    await see(p, '64-library', ID);
    for (const { at } of (await pictures()).slice(0, 2)) await touch.at(at[0] + at[2] / 2, at[1] + at[3] / 2);
    await touch.press(['Add', 'Aggiungi', 'Fine'], { type: 'button' });
  }
  await until(p, (s, n) => s.photos.length === n + 2 && s.photos.slice(n).every((x) => /^data:image\/jpeg/.test(x.dataUrl)), had, 'two photos');
  await soon(() => show(p, () => window.__got.length === 2), 'how they begin');
  const given = (await show(p, () => window.__got)).map((x) => Buffer.from(x, 'base64'));
  const kept = (await p.state((s, n) => s.photos.slice(n).map((x) => x.dataUrl), had)).map((x) => Buffer.from(x.split(',')[1], 'base64'));
  t.diagnostic(`with their place: ${given.map(placed)}, in the valuation: ${kept.map(placed)}; ${kept.map((x) => x.length)} bytes`);
  assert.ok(given.some(placed), 'iOS gives the place too: the check has something to find');
  assert.ok(!kept.some(placed), 'the valuation does not have it');
  t.diagnostic(`copies of iOS in the temporary folder: ${fs.readdirSync(path.join((await p.look()).home, 'tmp'), { recursive: true }).join(' | ') || 'none'}`);
  await p.page.screenshot('65-photos');
  // A finger carries a photo to the place of another one.
  const order = () => p.state((s) => s.photos.map((x) => x.id));
  const was = await order();
  const [to, from] = await show(p, () => {
    const grips = [...document.querySelectorAll('.ft-card .ft-grip')].slice(0, 2);
    grips[0].scrollIntoView({ block: 'center' });
    return grips.map((x) => { const r = x.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
  });
  await touch.drag(from, to);
  await soon(async () => JSON.stringify(await order()) === JSON.stringify([was[1], was[0], ...was.slice(2)]), 'the second photo is the first one');
  await p.page.screenshot('65-photos-order');
});

const saved = async (end) => { // what is in Files: «iPhone» or «iPad»
  const data = path.join(os.homedir(), 'Library/Developer/CoreSimulator/Devices', DEVICE, 'data/Containers/Shared/AppGroup');
  return fs.readdirSync(data).map((x) => path.join(data, x, 'File Provider Storage')).filter((x) => fs.existsSync(x)).flatMap((x) => fs.readdirSync(x).filter((f) => f.endsWith(end)).map((f) => path.join(x, f)));
};
const empty = async () => { for (const end of ['.pdf', '.json']) for (const x of await saved(end)) fs.unlinkSync(x); };

test('touch: the PDF goes in Files with its name', { skip }, async (t) => {
  const p = await app(t);
  await empty();
  await step(p, 'deliver');
  await touch.tap(p.page, '#main [data-action="print"]');
  await touch.press(['Salva su File', 'Save to Files'], { time: 25 });
  await touch.press(['Salva', 'Save'], { type: 'button', time: 20 });
  await soon(async () => (await saved('.pdf')).length === 1, 'the PDF is in Files');
  const [pdf] = await saved('.pdf');
  t.diagnostic(path.basename(pdf));
  assert.match(path.basename(pdf), /Valesta.*Magnolie.*\.pdf$/);
  assert.equal(fs.readFileSync(pdf).toString('latin1', 0, 5), '%PDF-');
  await p.page.screenshot('66-pdf-saved');
});

test('touch: a valuation saved in Files opens again', { skip }, async (t) => {
  const p = await app(t);
  await empty();
  await make(p, 'vfile0001', 'Via Dei File 5');
  await show(p, () => document.querySelector('[data-action="save"]').click());
  await touch.press(['Salva', 'Save', 'Sposta', 'Move'], { type: 'button', time: 20 });
  await soon(async () => (await saved('.json')).length === 1, 'the valuation is in Files');
  const name = path.basename((await saved('.json'))[0]);
  await p.page.waitForFunction((x) => document.querySelector('#toast').innerText.includes(x), name);
  await show(p, () => { window.__valesta.state.subject.address = 'Un’altra via'; window.__valesta.goHome(); });
  await touch.tap(p.page, '#tab-body [data-action="open"]');
  // Among the recent files; when iOS has not listed it there yet, in the folder of the iPhone.
  let file = null;
  const find = async () => { for (let i = 0; i < 8 && !file; i++) { await pause(700); file = (await touch.see(ID)).find((x) => x.type === 75 && (x.id || '').startsWith(name)); } };
  if (PAD) { await pause(5000); file = { at: [PAD.file[0], PAD.file[1] - 50, 0, 0] }; } else await find();
  if (!file) { await touch.press(['Sfoglia', 'Browse'], { type: 'button' }); await find(); }
  if (!file) { await see(p, '67-browse', ID); await touch.press(['iPhone', 'Su iPhone', 'On My iPhone', 'iPad', 'Su iPad', 'On My iPad'], { time: 5 }); await find(); }
  await see(p, '67-open', ID);
  assert.ok(file, 'the file is in the window of iOS');
  await touch.at(file.at[0] + file.at[2] / 2, file.at[1] + 50); // its picture: on its name iOS does nothing
  await p.page.waitForSelector('#dlg [data-action="dlg-pick"][data-v="replace"]'); // the archive has another version of it
  await p.page.screenshot('68-chosen');
  await touch.tap(p.page, '#dlg [data-action="dlg-pick"][data-v="replace"]');
  await until(p, (s) => s.meta.id === 'vfile0001' && s.subject.address === 'Via Dei File 5', null, 'the valuation of the file');
});

// ---------- the questions of iOS ----------
test('touch: who refuses the position finds the settings of Valesta, and there gives it', { skip }, async (t) => {
  const p = await app(t, { prepare: async () => { await simctl('privacy', DEVICE, 'reset', 'location', ID); await simctl('location', DEVICE, 'set', '45.4642,9.19'); } });
  const press = (name, time) => touch.press(name, { app: SETTINGS, time }).then(() => true, () => false);
  const wide = await show(p, () => screen.width); // behind another app iOS 18 gives no answer
  const place = ['Posizione', 'Location'];
  await step(p, 'features');
  // A simulator may give no answer the first time: a person presses again.
  const ask = async (time) => { await touch.tap(p.page, '[data-mv="locate"]'); await touch.press(['Non consentire', 'Don’t Allow'], { app: BOARD, type: 'button', time }); };
  await ask(8).catch(async () => { t.diagnostic(`iOS has asked nothing; the page says: ${await show(p, () => document.querySelector('#toast').textContent)}`); await ask(15); });
  await p.page.waitForSelector('#toast.show button');
  await p.page.screenshot('69-refused');
  await touch.tap(p.page, '#toast button');
  assert.ok(await touch.ahead(SETTINGS), 'the settings of iOS are open');
  await pause(1500);
  await p.page.screenshot('70-settings-first');
  if (wide !== TALL.width) return;
  // A device opens the page of Valesta. The settings of a simulator stay where they are: from there, the way of a person.
  if (!await press(place, 8)) {
    t.diagnostic('the settings did not go to the page of Valesta');
    const down = () => touch.drag([200, 650], [200, 250], { app: SETTINGS });
    for (const name of [['App', 'Apps'], 'Valesta']) {
      let there = false;
      for (let i = 0; i < 8 && !there; i++) { there = await press(name, 2); if (!there) await down(); }
      assert.ok(there, `${name} in the settings`);
      await pause(1500);
    }
    await see(p, '70-valesta', SETTINGS);
    assert.ok(await press(place, 8), 'the position, in the page of Valesta');
  }
  await pause(1500);
  await see(p, '70-settings', SETTINGS);
  await touch.press(['Mentre usi l’app', 'Mentre usi l\'app', 'Quando utilizzi l’app', 'While Using the App'], { app: SETTINGS });
  await touch.front(ID);
  await touch.tap(p.page, '[data-mv="locate"]');
  await until(p, (s) => Math.abs(s.subject.lat - 45.4642) < 0.001 && Math.abs(s.subject.lon - 9.19) < 0.001, null, 'the position');
});

test('touch: an address of the web opens in Safari, and the work stays open in Valesta', { skip }, async (t) => {
  const p = await app(t);
  await make(p, 'vlink0001', 'Via Dei Link 3');
  await show(p, () => document.querySelector('[data-action="support"]').click());
  await touch.tap(p.page, '#dlg a[target="_blank"]');
  await soon(async () => (await touch.see(SAFARI).catch(() => [])).some((x) => /github|domestone/i.test(`${x.value} ${x.label}`)), 'Safari has the address');
  await touch.front(ID);
  assert.deepEqual(await show(p, () => [window.__valesta.state.meta.id, document.querySelector('#dlg').open]), ['vlink0001', true]);
});

// ---------- Safari, for a person without the app ----------
const advice = async () => { // of a new Safari, over the page: by its sign, because on an iPad "Chiudi" closes the page
  await touch.press('xmark.circle.fill', { app: SAFARI, type: 'button', time: 4 }).catch(() => {});
  await pause(1500);
};
test('touch: on the page of the computer, where Safari gives no clipboard, the instruction for the chat is copied all the same', { skip }, async (t) => {
  const c = await computer(t);
  await make(c, 'vsafari003', 'Via Safari 9');
  const p = await safari(t, await c.url());
  await phase(p.page, 'on');
  await advice();
  assert.equal(await show(p, () => !!navigator.clipboard), false);
  execFileSync('xcrun', ['simctl', 'pbcopy', DEVICE], { input: 'empty' });
  await show(p, () => { window.__valesta.goQuick(1); document.querySelector('#tab-body [data-action="paste"]').click(); });
  // What the page hears of the finger. A tap of which it hears nothing was lost before it, by a simulator just started: the finger comes again, once.
  await show(p, () => { window.__heard = []; ['pointerdown', 'pointerup', 'pointercancel', 'click'].forEach((k) => document.addEventListener(k, (e) => { const b = e.target.closest('[data-action]'); window.__heard.push(`${k} on ${b ? b.dataset.action : e.target.tagName}`); }, true)); });
  const button = await show(p, () => document.querySelector('[data-action="pb-copy"]').innerText.trim());
  for (let i = 0; i < 2; i++) {
    await touch.press(button, { app: SAFARI, type: 'button' });
    await pause(1500);
    const heard = await show(p, () => window.__heard.join(', '));
    t.diagnostic(`the page heard: ${heard || 'nothing'}`);
    if (heard) break;
  }
  await p.page.screenshot('76-safari-copied');
  t.diagnostic(await show(p, () => document.querySelector('#pb-done').textContent));
  await soon(async () => /Valesta/.test(await simctl('pbpaste', DEVICE)), 'the clipboard has the instruction');
});

// The button that shares, in the window that prints of Safari: it covers the page, and it has no name there. By the width of the screen.
const SHARE = { 375: [266, 68], 440: [340, 104], 1032: [943, 73] };
test('touch: Safari prints the report', { skip }, async (t) => {
  await empty();
  const { page } = await safari(t, path.join(__dirname, '..', 'dist', 'Web'));
  const p = { page };
  await step(p, 'deliver');
  await advice();
  const all = await see(p, '71-safari', SAFARI);
  const { at } = all.find((x) => /^PDF/.test(x.label || '') && x.at[2] > 100);
  await touch.at(at[0] + at[2] / 2, at[1] + at[3] / 2, { app: SAFARI });
  await touch.press(['Continua', 'Continue'], { app: SAFARI, type: 'button' });
  await pause(12000);
  await see(p, '72-safari-print', SAFARI);
  const share = SHARE[await show(p, () => screen.width)];
  if (!share) return;
  await touch.at(...share, { app: SAFARI });
  await pause(4000);
  await see(p, '73-safari-share', SAFARI);
  await touch.press(['Salva su File', 'Save to Files'], { app: SAFARI });
  await pause(4000);
  await see(p, '75-safari-files', SAFARI);
  await touch.press(['Salva', 'Save'], { app: SAFARI, type: 'button' });
  await soon(async () => (await saved('.pdf')).length === 1, 'the PDF is in Files');
  const [pdf] = await saved('.pdf');
  t.diagnostic(`${path.basename(pdf)}: ${fs.statSync(pdf).size} bytes`);
  assert.match(path.basename(pdf), /^Rapporto_Valutazione_Valesta_/);
  assert.equal(fs.readFileSync(pdf).subarray(0, 5).toString(), '%PDF-');
  fs.copyFileSync(pdf, results('safari.pdf'));
  const sheets = (fs.readFileSync(pdf, 'latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
  assert.equal(sheets, await show(p, () => document.querySelectorAll('#report .page').length), 'every page on its sheet');
  assert.deepEqual(bare(fs.readFileSync(pdf)), [], 'nothing is drawn on these sheets');
});

test('touch: the key that hides the keyboard of an iPad gives the page its room back', { skip }, async (t) => {
  const p = await app(t);
  if (!await tablet(p)) { t.skip('a phone has the key «Fine»: the first trial'); return; }
  await step(p, 'features');
  const whole = await show(p, () => innerHeight);
  await touch.tap(p.page, '[data-bind="subject.notes"]');
  await inSight(p, 'above the keyboard');
  await touch.press(HIDE, { type: 'button' });
  await pause(1500);
  await p.page.screenshot('77-key');
  // iPadOS may leave the field chosen: what counts is that nothing of the page is under the keyboard or stays empty.
  const now = await show(p, () => ({ height: innerHeight, below: Math.round(innerHeight - document.querySelector('.step-nav').getBoundingClientRect().bottom) }));
  t.diagnostic(JSON.stringify([whole, now, await show(p, () => document.activeElement.tagName), (await p.look()).keyboard]));
  assert.deepEqual(now, { height: whole, below: 0 });
});
