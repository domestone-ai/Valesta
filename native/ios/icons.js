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
// The icon of the iPhone and iPad app (light, dark, tinted) and the launch picture, from brand/valesta-app-icon.svg:
//   node native/ios/icons.js     (Chrome or Edge draws them)
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright-core');

const root = path.join(__dirname, '..', '..');
const assets = path.join(__dirname, 'App', 'App', 'Assets.xcassets');
const svg = fs.readFileSync(path.join(root, 'brand', 'valesta-app-icon.svg'), 'utf8');
const ground = svg.match(/<defs>.*?<\/defs><rect [^>]*\/>/)[0].replace(' rx="14"', ''); // iOS cuts the corners by itself
const mark = svg.match(/<g transform.*<\/g>/)[0];
const picture = (inside, side = 64) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${32 - side / 2} ${32 - side / 2} ${side} ${side}" width="100%" height="100%">${inside}</svg>`;
const gray = mark.replace('#FFFFFF', '#E6E6E6').replace('#5BE3B0', '#FFFFFF');
const side = 220; // the mark of the launch picture is small, in the middle
const wide = ground.replace('<rect width="64" height="64"', `<rect x="${32 - side / 2}" y="${32 - side / 2}" width="${side}" height="${side}"`);
const PICTURES = [
  ['AppIcon.appiconset/AppIcon.png', 1024, picture(ground + mark)],
  ['AppIcon.appiconset/AppIcon-dark.png', 1024, picture(mark), true], // iOS puts its own dark ground
  ['AppIcon.appiconset/AppIcon-tinted.png', 1024, picture(`<rect width="64" height="64"/>${gray}`)],
  ['Splash.imageset/Splash.png', 2732, picture(wide + mark, side)],
];

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch({ channel: 'msedge' }));
  for (const [file, size, html, clear] of PICTURES) {
    const page = await browser.newPage({ viewport: { width: size, height: size } });
    await page.setContent(`<style>body { margin: 0 } svg { display: block }</style>${html}`);
    await page.screenshot({ path: path.join(assets, file), omitBackground: !!clear });
    await page.close();
  }
  await browser.close();
})();
