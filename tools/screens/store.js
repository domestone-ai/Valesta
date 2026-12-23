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
// The pictures for the page of Valesta in a store (native/store/README.md): the app on the green ground of the documents, with the few words
// of native/store/listing.json above it.
//   node tools/screens/store.js <folder>   the pictures that e2e/store.e2e.test.js takes in the simulators
//   node tools/screens/store.js            drafts with the app in Chrome, to look at the words and at the place of things
// After a build (python -I build.py). They go to dist/store/<device>/<language>/, as large as the App Store wants them.
'use strict';
const fs = require('fs');
const path = require('path');
const { SCREENS, launch, valuation, app, still, picture, contour } = require('./build.js');
const LISTING = require('../../native/store/listing.json');

const ROOT = path.join(__dirname, '..', '..');
const OUT = path.join(ROOT, 'dist', 'store');
const LANGS = Object.keys(LISTING).filter((k) => LISTING[k].pictures);
// width, height: of the screen, in points; density: points of the picture for each one; head: the room of the words; letters: their size;
// foot: the ground below; bezel and corner: the frame of the device.
const DEVICES = {
  iphone: { width: 440, height: 956, density: 3, head: 172, letters: 33, foot: 34, bezel: 7, corner: 46 }, // 1320 × 2868
  ipad: { width: 1032, height: 1376, density: 2, head: 226, letters: 54, foot: 52, bezel: 11, corner: 26 }, // 2064 × 2752
};

// The width and the height of a PNG picture say which device it comes from.
const deviceOf = (file) => {
  const b = fs.readFileSync(file);
  const [w, h] = [b.readUInt32BE(16), b.readUInt32BE(20)];
  const [name] = Object.entries(DEVICES).find(([, d]) => d.width * d.density === w && d.height * d.density === h) || [];
  if (!name) throw new Error(`${file} is ${w} × ${h}: ${Object.entries(DEVICES).map(([n, d]) => `${n} ${d.width * d.density} × ${d.height * d.density}`).join(', ')}`);
  return name;
};
// The pictures of the simulators, wherever they are in the folder: store-<language>-<screen>.png.
function taken(folder) {
  const all = fs.readdirSync(folder, { recursive: true }).map(String).filter((f) => /(^|[\\/])store-[a-z]{2}-\w+\.png$/.test(f)).map((f) => {
    const [, lang, screen] = /store-([a-z]{2})-(\w+)\.png$/.exec(f);
    const file = path.join(folder, f);
    return { device: deviceOf(file), lang, screen, image: async () => `data:image/png;base64,${fs.readFileSync(file).toString('base64')}` };
  });
  if (!all.length) throw new Error(`no picture store-<language>-<screen>.png in ${folder}`);
  for (const device of new Set(all.map((x) => x.device))) for (const lang of LANGS) for (const { screen } of LISTING[lang].pictures) if (!all.some((x) => x.device === device && x.lang === lang && x.screen === screen)) throw new Error(`${device}: store-${lang}-${screen}.png is missing`);
  return all;
}
// The same screens in Chrome: they are no pictures of the app on that device, so nobody sends them to a store.
const drafts = (browser) => Object.entries(DEVICES).flatMap(([device, { width, height, density }]) => LANGS.flatMap((lang) => {
  const example = valuation(browser, lang, true);
  return LISTING[lang].pictures.map(({ screen }) => ({ device, lang, screen, draft: true, image: async () => {
    const page = await app(browser, await example, { lang, theme: 'light', width, height, scale: density / 2, phone: device === 'iphone' });
    await page.evaluate(SCREENS[screen]);
    await still(page);
    await page.evaluate(() => document.activeElement.blur()); // no ring around the button that has the focus
    const image = await picture(page);
    await page.close();
    return image;
  } }));
}));

const css = (d) => {
  const [h, w] = [d.height - d.head - d.foot, (d.height - d.head - d.foot - 2 * d.bezel) * d.width / d.height + 2 * d.bezel];
  return `${fs.readFileSync(path.join(ROOT, 'src', 'css', 'fonts.css'), 'utf8')}
*{box-sizing:border-box;margin:0}body{position:relative;overflow:hidden;width:${d.width}px;height:${d.height}px;background:radial-gradient(150% 90% at 82% 14%,#0F463D 0%,#0A332D 62%)}
.lines{position:absolute;inset:0;width:100%;height:100%}
h1{position:absolute;inset:0 7% auto;height:${d.head}px;display:grid;place-items:center;padding-top:${d.head * 0.06}px;font:600 ${d.letters}px/1.22 Literata,serif;letter-spacing:-.012em;color:#FFFDFA;text-align:center;text-wrap:balance}
.device{position:absolute;top:${d.head}px;left:${(d.width - w) / 2}px;width:${w}px;height:${h}px;padding:${d.bezel}px;border-radius:${d.corner}px;background:#27221D;box-shadow:0 0 0 1px #6A6056,0 ${d.width / 18}px ${d.width / 8}px -${d.width / 30}px rgba(0,0,0,.7)}
.device img{display:block;width:100%;height:100%;border-radius:${d.corner - d.bezel}px}`;
};
async function main(folder) {
  const browser = await launch();
  try {
    const all = folder ? taken(folder) : drafts(browser);
    for (const { device, lang, screen, draft, image } of all) {
      const d = DEVICES[device];
      const at = LISTING[lang].pictures.findIndex((x) => x.screen === screen);
      const page = await browser.newPage({ viewport: { width: d.width, height: d.height }, deviceScaleFactor: d.density });
      await page.setContent(`<html lang="${lang}"><style>${css(d)}</style><body>${contour(d.width, d.height)}<h1>${LISTING[lang].pictures[at].title}</h1><div class="device"><img src="${await image()}"></div></body></html>`);
      await page.evaluate(() => Promise.all([document.fonts.load('600 40px Literata'), document.querySelector('img').decode()]));
      const file = path.join(OUT, draft ? 'draft' : '', device, lang, `${at + 1}-${screen}.jpg`);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      await page.screenshot({ path: file, type: 'jpeg', quality: 93 }); // the App Store takes no transparent picture: a JPEG has none
      console.log(path.relative(ROOT, file));
      await page.close();
    }
  } finally { await browser.close(); }
}
if (require.main === module) main(process.argv[2]).catch((e) => { console.error(e.message); process.exitCode = 1; });

module.exports = { DEVICES, LANGS };
