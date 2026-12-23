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
// The Android shell, read from its sources: what the system must know about the app (camera, links, files, backup), the
// colours around the page, the Back button and the build script.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const MAIN = path.join(ROOT, 'native', 'android', 'app', 'src', 'main');
const read = (...f) => fs.readFileSync(path.join(...f), 'utf8');
const manifest = read(MAIN, 'AndroidManifest.xml');
const java = (name) => read(MAIN, 'java', 'com', 'domestone', 'valesta', `${name}.java`);
const css = read(ROOT, 'src', 'css', 'app.css');
const token = (block, name) => css.slice(css.indexOf(block)).match(new RegExp(`${name}: (#[0-9A-F]{6});`))[1];

test('android: the camera can be found and used, and a phone without camera can install the app', () => {
  assert.match(manifest, /<queries>[\s\S]*android\.media\.action\.IMAGE_CAPTURE[\s\S]*<\/queries>/, 'without it the camera is never offered');
  assert.match(manifest, /<uses-permission android:name="android\.permission\.CAMERA" \/>/);
  assert.match(manifest, /<uses-feature android:name="android\.hardware\.camera" android:required="false" \/>/);
});

test('android: the position of the phone can be asked while the app is used, and a phone without it can install the app', () => {
  for (const p of ['COARSE', 'FINE']) assert.match(manifest, new RegExp(`<uses-permission android:name="android\\.permission\\.ACCESS_${p}_LOCATION" />`));
  for (const f of ['location', 'location.gps', 'location.network']) assert.ok(manifest.includes(`<uses-feature android:name="android.hardware.${f}" android:required="false" />`), f);
  assert.doesNotMatch(manifest, /ACCESS_BACKGROUND_LOCATION/);
});

test('android: the valuations never go into a cloud backup, but can move to a new phone', () => {
  assert.match(manifest, /android:allowBackup="false"/);
  assert.match(manifest, /android:dataExtractionRules="@xml\/data_extraction_rules"/);
  const rules = read(MAIN, 'res', 'xml', 'data_extraction_rules.xml');
  const cloud = rules.match(/<cloud-backup>([\s\S]*?)<\/cloud-backup>/)[1];
  for (const d of ['root', 'file', 'database', 'sharedpref', 'external', 'device_root', 'device_file', 'device_database', 'device_sharedpref']) assert.match(cloud, new RegExp(`<exclude domain="${d}" path="\\."\\s*/>`), d);
  assert.doesNotMatch(rules.replace(/<!--[\s\S]*?-->/g, ''), /<device-transfer>/, 'no rule: a transfer between two phones copies everything');
});

test('android: around the page the window has the colour of the header, light and dark', () => {
  const styles = read(MAIN, 'res', 'values', 'styles.xml');
  assert.match(styles.match(/<style name="AppTheme\.NoActionBar"[\s\S]*?<\/style>/)[0], /<item name="android:windowBackground">@color\/window<\/item>/);
  assert.equal(read(MAIN, 'res', 'values', 'colors.xml').match(/<color name="window">(#[0-9A-F]{6})<\/color>/)[1], token(':root {', '--ui-panel'));
  assert.equal(read(MAIN, 'res', 'values-night', 'colors.xml').match(/<color name="window">(#[0-9A-F]{6})<\/color>/)[1], token(':root[data-theme="dark"] {', '--ui-panel'));
});

test('android: Back goes back in the app and leaves it only when there is nothing to go back to', () => {
  const activity = java('MainActivity');
  assert.match(activity, /OnBackPressedCallback/);
  assert.match(activity, /window\.ValestaBack/, 'the page decides');
  assert.match(activity, /moveTaskToBack\(true\)/, 'leaving keeps the app where it is');
});

test('android: the app opens Valesta files and links from other apps', () => {
  const filters = manifest.match(/<intent-filter[\s\S]*?<\/intent-filter>/g);
  const has = (...s) => filters.some((f) => s.every((x) => f.includes(x)));
  assert.ok(has('android.intent.action.VIEW', 'android:scheme="valesta"', 'android.intent.category.BROWSABLE'), 'valesta: links');
  assert.ok(has('android.intent.action.VIEW', 'android:mimeType="application/json"', 'android:scheme="content"'), 'open a file');
  assert.ok(has('android.intent.action.SEND', 'android:mimeType="application/json"'), 'receive a shared file');
});

test('android: the build script finds a real Python and stops at the first command that fails', () => {
  const ps = read(ROOT, 'native', 'build-android.ps1');
  assert.doesNotMatch(ps, /^\s*(?:Push-Location[^\n]*;\s*)?python -I/m, 'on Windows "python" can be only a link to the Store');
  for (const step of ['build.py', 'prepare-www.js', 'capacitor sync android', 'gradlew.bat']) assert.match(ps, new RegExp(`Invoke-Step[^\\n]*${step.replace(/[.]/g, '\\.')}`), step);
  assert.match(ps, /function Invoke-Step[\s\S]*?\$LASTEXITCODE -ne 0[\s\S]*?throw/);
});

test('android: the phone link speaks only with the local network, and the rest of the app has no unencrypted connection', () => {
  assert.match(java('MainActivity'), /registerPlugin\(ValestaLinkPlugin\.class\)/);
  assert.match(manifest, /<uses-permission android:name="android\.permission\.ACCESS_NETWORK_STATE" \/>/, 'to find the network of the computer');
  assert.doesNotMatch(manifest, /usesCleartextTraffic|networkSecurityConfig/);
  const plugin = java('ValestaLinkPlugin');
  assert.match(plugin, /LinkCall\.local\(/);
  assert.match(plugin, /if \(target == null\) \{ call\.reject\(/);
  assert.doesNotMatch(plugin + java('LinkCall'), /getByName|HttpURLConnection|new URL\(/, 'no name is looked up');
});
