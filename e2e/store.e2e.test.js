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
// The pictures for the page of Valesta in the App Store, taken in a simulator: the app with the example, in each language of
// native/store/listing.json. Only by hand, on a Mac: the usual tests do not name this file.
//   native/ios/try.sh "iPhone 17 Pro Max @ 26.2" store.e2e.test.js
// Then node tools/screens/store.js <the folder of the results> puts them on their ground, with their words.
const { test } = require('node:test');
const { app, simctl, pause, DEVICE } = require('./ios-kit.js');
const { soon } = require('./link-kit.js');
const { SCREENS, launch, valuation } = require('../tools/screens/build.js');
const LISTING = require('../native/store/listing.json');

const skip = process.env.VALESTA_IOS ? false : 'only in a simulator, on a Mac (native/ios/try.sh)';

for (const lang of Object.keys(LISTING).filter((k) => LISTING[k].pictures)) {
  test(`store: the pictures of the page, ${lang}`, { skip }, async (t) => {
    const browser = await launch(); // it draws the photos of the rooms
    const example = await valuation(browser, lang, true).finally(() => browser.close());
    // The clock of the other pictures of Valesta, with the network and the battery full.
    await simctl('status_bar', DEVICE, 'override', '--time', '10:24', '--batteryState', 'charged', '--batteryLevel', '100', '--wifiBars', '3', '--cellularBars', '4');
    const { page } = await app(t);
    await page.evaluate((l) => localStorage.setItem('valesta-ui-lang', l), lang);
    await page.reload();
    await page.setInputFiles('#file-open', { name: 'example.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(example)) });
    await page.waitForFunction(() => window.__valesta.screen !== 'home');
    await page.evaluate(() => window.__valesta.goQuick(1));
    await pause(1500); // it is saved: every picture begins from the start of the app
    for (const { screen } of LISTING[lang].pictures) {
      await page.reload();
      await page.evaluate(SCREENS[screen]);
      await soon(() => page.evaluate(() => !document.querySelector('#toast.show, .page.hl')), 'nothing is left of what shows for a moment only');
      await page.evaluate(() => document.activeElement.blur()); // no ring around the button that has the focus
      await pause(1200);
      await page.screenshot(`store-${lang}-${screen}`);
    }
  });
}
