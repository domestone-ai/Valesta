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
// Writes the pictures of the app for the documents (docs/images/app-<name>.<language>[.dark].webp): node tools/screens/build.js [names…]
// After a build (python -I build.py). They show the real app with the example of Modena, in English and in Italian: when the app changes,
// run it again. It needs Chrome or Edge.
'use strict';
const fs = require('fs');
const path = require('path');
const { THEMES } = require('../drawings/kit.js');
const EXAMPLE = require('../../src/js/data_it.js');

const ROOT = path.join(__dirname, '..', '..');
const APP = path.join(ROOT, 'dist', 'Valesta.html');
const DIR = path.join(ROOT, 'docs', 'images');
const LANGS = ['en', 'it'];
const W = 880; // of a picture, in its own units: two points of the file for each one
const DENSITY = 2;

// ---------- the valuation ----------
// The example, with the sides and the photos of three rooms (drawings, no real house) and with the links of its listings. own: as the
// valuation of a person, without the notice that its data are the ones of an example.
const ROOMS = { living: ['r2', 6.5, 4], kitchen: ['r3', 4.4, 2.5], bedroom: ['r4', 4, 4] };
async function valuation(browser, lang, own) {
  const st = JSON.parse(own ? JSON.stringify(EXAMPLE).replace(/ \(demo\)/g, '') : JSON.stringify(EXAMPLE));
  st.meta.reportLang = lang;
  st.comparables.forEach((c, i) => { c.url = `https://example.com/${4120 + i * 37}`; });
  st.photos = [];
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
  for (const [name, [room, l, w]] of Object.entries(ROOMS)) {
    await page.setContent(`<style>body{margin:0}svg{display:block}</style>${fs.readFileSync(path.join(__dirname, 'rooms', `${name}.svg`), 'utf8')}`);
    const photo = await page.screenshot({ type: 'jpeg', quality: 88 });
    st.photos.push({ id: `p-${name}`, dataUrl: `data:image/jpeg;base64,${photo.toString('base64')}`, caption: '', cover: false, room });
    Object.assign(st.subject.rooms.find((r) => r.id === room), { l, w });
  }
  await page.close();
  return st;
}

// ---------- the screens of the app ----------
// A phone has its clock above and its bar below, on the app.
const PHONE = { width: 390, height: 812 };
const EDGES = `:root{--safe-t:36px;--safe-b:18px}
#edges{position:fixed;inset:0;z-index:999;pointer-events:none;color:var(--ui-text);font:600 15px/1 Inter,sans-serif}
#edges b{position:absolute;left:28px;top:13px;font-weight:600}#edges svg{position:absolute;right:24px;top:14px;width:52px;height:13px;fill:currentColor}
#edges i{position:absolute;left:50%;bottom:7px;width:122px;height:4px;margin-left:-61px;border-radius:4px;background:currentColor;opacity:.85}`;
const CLOCK = '<div id="edges"><b>10:24</b><svg viewBox="0 0 48 12"><path d="M1 11V8h2.4v3zM5 11V6h2.4v5zM9 11V3.6h2.4V11zM13 11V1h2.4v10z"/><rect x="21.6" y="1.6" width="21" height="9.4" rx="2.8" fill="none" stroke="currentColor" stroke-width="1.2"/><rect x="23.4" y="3.4" width="14" height="5.8" rx="1.4"/><path d="M44.4 4.6v3.4c.9-.3 1.5-.9 1.5-1.7s-.6-1.4-1.5-1.7z"/></svg><i></i></div>';
// The app on a computer or on a phone, with the valuation open. scale: how large it is in the picture (its letters are drawn at that size).
async function app(browser, st, { lang, theme, width, height, scale, phone }) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale * DENSITY, locale: lang === 'it' ? 'it-IT' : 'en-GB', colorScheme: theme, reducedMotion: 'reduce', isMobile: !!phone, hasTouch: !!phone });
  await page.addInitScript((l) => localStorage.setItem('valesta-ui-lang', l), lang);
  await page.goto(`file:///${APP.replace(/\\/g, '/').replace(/^\/+/, '')}`);
  await page.waitForFunction(() => !!window.__valesta);
  await page.addStyleTag({ content: `.toast{display:none!important}.page.hl{box-shadow:var(--ui-page-shadow)!important}${phone ? EDGES : ''}` }); // nothing that shows for a moment only
  if (phone) await page.evaluate((html) => document.body.insertAdjacentHTML('beforeend', html), CLOCK);
  await page.setInputFiles('#file-open', { name: 'example.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(st)) });
  await page.waitForFunction(() => window.__valesta.screen !== 'home');
  return page;
}
const still = (page) => page.waitForTimeout(900); // the preview is drawn a moment after the screen
const picture = async (page) => { await still(page); return `data:image/png;base64,${(await page.screenshot({ type: 'png' })).toString('base64')}`; };
const SCREENS = {
  comparables: () => window.__valesta.goQuick(2),
  value: () => window.__valesta.goQuick(3),
  adjust: () => window.__valesta.goStep('adjust'),
  visit: () => window.__valesta.goVisit(),
  room: () => { window.__valesta.goVisit(); document.querySelector('[data-action="vs-open"][data-id="r2"]').click(); },
  report: () => { window.__valesta.goQuick(3); document.querySelector('#ctx-toggle').click(); },
  style: () => window.__valesta.goStep('style'),
  privacy: () => { window.__valesta.goQuick(1); document.querySelector('[data-action="privacy"]').click(); },
};

// ---------- what stands on the ground ----------
const place = (x, y, w, h) => `left:${x}px;top:${y}px;width:${w}px;height:${h}px`;
const windowOf = (img, x, y, w, h) => `<div class="win" style="${place(x, y, w, h)}"><img src="${img}"></div>`;
const phoneOf = (img, x, y, k) => `<div class="phone" style="${place(x, y, PHONE.width * k + 12, PHONE.height * k + 12)}"><img src="${img}"></div>`;
// Pages side by side. All the shadows come first: the one of a page would make the page before it grey.
const sheetsOf = (images, x, y, w, step) => ['shade', 'sheet'].flatMap((kind) => images.map((img, i) => `<div class="${kind}" style="${place(x + i * step, y, w, w * 1123 / 794)}">${kind === 'sheet' ? `<img src="${img}">` : ''}</div>`)).join('');

// The contour lines of the cover of the report, on a ground of any size.
function contour(w, h) {
  const [cx, cy] = [w * 0.82, h * 0.3];
  let out = '';
  for (let i = 1; i <= 16; i += 1) {
    let d = '';
    for (let a = 0; a <= 360; a += 4) {
      const t = a * Math.PI / 180;
      const r = i * 56 * (1 + 0.06 * Math.sin(3 * t + i * 0.7) + 0.035 * Math.sin(5 * t - i * 0.4));
      d += `${a ? 'L' : 'M'}${(cx + r * Math.cos(t)).toFixed(1)},${(cy + r * 0.8 * Math.sin(t)).toFixed(1)}`;
    }
    out += `<path d="${d}Z" fill="none" stroke="#fff" stroke-width="${i % 4 ? 0.7 : 1.3}" opacity="${(0.4 - i * 0.017).toFixed(3)}"/>`;
  }
  return `<svg class="lines" viewBox="0 0 ${w} ${h}">${out}</svg>`;
}
const css = (C) => `*{box-sizing:border-box;margin:0}body{background:transparent}
.stage{position:relative;width:${W}px;overflow:hidden;border-radius:16px;background:radial-gradient(760px 560px at 82% 20%,#0F463D 0%,#0A332D 62%)}
.lines{position:absolute;inset:0;width:100%;height:100%}
.win,.shade,.sheet,.phone{position:absolute}img{display:block;width:100%;height:100%}
.win{overflow:hidden;border-radius:11px;background:${C.ground};box-shadow:0 0 0 1px rgba(255,255,255,.12),0 26px 60px -14px rgba(0,0,0,.55)}
.shade{border-radius:3px;box-shadow:0 20px 48px -12px rgba(0,0,0,.6)}
.sheet{overflow:hidden;border-radius:3px;background:#fff;box-shadow:0 0 0 1px rgba(255,255,255,.16)}
.phone{padding:6px;border-radius:32px;background:#27221D;box-shadow:0 0 0 1px #6A6056,0 24px 56px -14px rgba(0,0,0,.7)}.phone img{border-radius:26px}`;

// ---------- the pictures ----------
// name: [height, what stands on the ground]. a: computer(screen, width, height, scale) and phone(screen, scale), pictures of the app;
// page(section, width), a page of the report.
const PICTURES = {
  overview: [528, async (a) => windowOf(await a.computer('value', 1080, 704, 0.6), 32, 42, 648, 422) + phoneOf(await a.phone('visit', 0.5), 645, 80, 0.5)],
  comparables: [560, async (a) => windowOf(await a.computer('comparables', 1120, 689, 0.7286), 32, 29, 816, 502)],
  steps: [568, async (a) => windowOf(await a.computer('adjust', 1280, 800, 0.6375), 32, 29, 816, 510)],
  phone: [548, async (a) => (await Promise.all(['room', 'value', 'report'].map(async (screen, i) => phoneOf(await a.phone(screen, 0.58), 50 + i * 271, 32, 0.58)))).join('')],
  report: [436, async (a) => sheetsOf(await Promise.all(['cover', 'summary', 'uncertainty'].map((section) => a.page(section, 264))), 28, 31, 264, 280)],
};

// The report is on paper: the same picture in the light and in the dark theme.
const themesOf = (name) => (name === 'report' ? ['light'] : Object.keys(THEMES));
const fileOf = (name, lang, theme) => `app-${name}.${lang}${theme === 'dark' ? '.dark' : ''}.webp`;

async function build(browser, names, lang, theme) {
  const C = THEMES[theme];
  const st = await valuation(browser, lang);
  const shot = async (screen, o) => { const page = await app(browser, st, { lang, theme, ...o }); await page.evaluate(SCREENS[screen]); const img = await picture(page); await page.close(); return img; };
  let report = null; // the document that the app exports, with all its pages
  const exported = async () => { const page = await app(browser, st, { lang, theme, width: 1280, height: 800, scale: 1 }); await still(page); const html = await page.evaluate(() => window.__valesta.buildReportHtml()); await page.close(); return html; };
  const a = {
    computer: (screen, width, height, scale) => shot(screen, { width, height, scale }),
    phone: (screen, scale) => shot(screen, { ...PHONE, scale, phone: true }),
    page: async (section, w) => {
      report = report || exported();
      const page = await browser.newPage({ viewport: { width: 794, height: 1123 }, deviceScaleFactor: w / 794 * DENSITY });
      await page.setContent(await report);
      await page.evaluate(() => document.fonts.ready);
      const img = await page.locator(`.page[data-sections="${section}"]`).first().screenshot({ type: 'png' });
      await page.close();
      return `data:image/png;base64,${img.toString('base64')}`;
    },
  };
  for (const name of names.filter((n) => themesOf(n).includes(theme))) {
    const [h, make] = PICTURES[name];
    const body = await make(a);
    const page = await browser.newPage({ viewport: { width: W, height: h }, deviceScaleFactor: DENSITY });
    await page.setContent(`<style>${css(C)}</style><div class="stage" style="height:${h}px">${contour(W, h)}${body}</div>`);
    await page.evaluate(() => Promise.all([...document.images].map((x) => x.decode())));
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } }); // the corners
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'webp', quality: 86, clip: { x: 0, y: 0, width: W, height: h, scale: DENSITY } });
    const file = fileOf(name, lang, theme);
    fs.writeFileSync(path.join(process.env.SCREENS_DIR || DIR, file), Buffer.from(data, 'base64'));
    console.log(`${file}: ${Math.round(data.length * 0.75 / 1024)} KB`);
    await page.close();
  }
}
// Chrome or Edge, that is there already.
async function launch() {
  const { chromium } = require('playwright-core'); // only here: a test reads the list of the pictures without it
  for (const channel of ['chrome', 'msedge']) { const browser = await chromium.launch({ channel, headless: true }).catch(() => null); if (browser) return browser; }
  throw new Error('Chrome or Edge not found');
}
async function main(names) {
  if (!fs.existsSync(APP)) throw new Error('build the app first: python -I build.py');
  const unknown = names.filter((n) => !PICTURES[n]);
  if (unknown.length) throw new Error(`no picture has the name ${unknown.join(', ')}: ${Object.keys(PICTURES).join(', ')}`);
  const browser = await launch();
  try { await Promise.all(LANGS.flatMap((lang) => Object.keys(THEMES).map((theme) => build(browser, names.length ? names : Object.keys(PICTURES), lang, theme)))); } finally { await browser.close(); }
}
if (require.main === module) main(process.argv.slice(2)).catch((e) => { console.error(e.message); process.exitCode = 1; });

module.exports = { DIR, W, DENSITY, PICTURES, SCREENS, launch, valuation, app, still, picture, contour, files: () => LANGS.flatMap((lang) => Object.keys(PICTURES).flatMap((name) => themesOf(name).map((theme) => ({ file: fileOf(name, lang, theme), w: W * DENSITY, h: PICTURES[name][0] * DENSITY })))) };
