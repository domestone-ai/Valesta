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
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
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

test('android: the web view itself says how much of the page is under the bars of the phone: no margin is counted twice', () => {
  // Up to Android 14 the page is between the bars, not under them. With "css" Capacitor writes the height of the bars in the page all the
  // same where the web view is 140 or later (https://github.com/ionic-team/capacitor/issues/8623): an empty strip above and one below.
  const bars = JSON.parse(read(ROOT, 'native', 'capacitor.config.json')).plugins.SystemBars;
  assert.equal(bars.insetsHandling, 'native');
  assert.equal(bars.initialViewportFitValueHint, 'cover');
  assert.match(read(ROOT, 'src', 'index.template.html'), /<meta name="viewport" content="[^"]*viewport-fit=cover/);
  for (const side of ['top', 'right', 'bottom', 'left']) assert.ok(css.includes(`env(safe-area-inset-${side}, 0px)`), side);
});

test('android: Android 7 draws its three buttons at the foot always white, so there the bars are black from the start, whatever the page says', () => {
  const plugin = java('ValestaSystemPlugin');
  assert.ok(/WHITE_BUTTONS = Build\.VERSION\.SDK_INT < Build\.VERSION_CODES\.O;/.test(plugin));
  assert.ok(/public void load\(\) \{\s*if \(WHITE_BUTTONS\) getBridge\(\)\.executeOnMainThread\(this::paintBars\);/.test(plugin), 'also where the page cannot speak: on a web view that is too old');
  assert.ok(/boolean dark = WHITE_BUTTONS \|\| barDark;/.test(plugin));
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

test('android: what another app asked to open is opened once, also when Android makes the app again', () => {
  // Capacitor gives the first intent to the plugins every time: with another size of the letters, and back from the recent apps.
  const [before, after] = java('MainActivity').split('super.onCreate(savedInstanceState);');
  assert.ok(after, 'the activity is made in one place');
  assert.match(before, /if \(savedInstanceState != null \|\| \(getIntent\(\)\.getFlags\(\) & Intent\.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY\) != 0\) setIntent\(new Intent\(\)\);/);
});

test('android: a photo of the camera does not stay for ever in a folder that the person does not see', () => {
  const activity = java('MainActivity');
  assert.match(activity, /public void onStart\(\) \{\s*super\.onStart\(\);/, 'each time that the app comes back, also from the camera');
  assert.match(activity, /getExternalFilesDir\(Environment\.DIRECTORY_PICTURES\)/, 'the folder of the photos of Capacitor (createImageFile in BridgeWebChromeClient.java)');
  assert.match(activity, /photo\.lastModified\(\) > READ\) photo\.delete\(\);/, 'not the one that the page is reading');
});

test('android: the smallest letters of a page keep their size, so the report has the same pages as on a computer', () => {
  const main = java('MainActivity');
  for (const set of ['setMinimumFontSize(1)', 'setMinimumLogicalFontSize(1)']) assert.ok(main.includes(set), `${set}: a web view of Android draws nothing under 8 px`);
});

test('android: the build script finds a real Python and stops at the first command that fails', () => {
  const ps = read(ROOT, 'native', 'build-android.ps1');
  assert.doesNotMatch(ps, /^\s*(?:Push-Location[^\n]*;\s*)?python -I/m, 'on Windows "python" can be only a link to the Store');
  for (const step of ['build.py', 'prepare-www.js', 'capacitor sync android', 'gradlew.bat']) assert.match(ps, new RegExp(`Invoke-Step[^\\n]*${step.replace(/[.]/g, '\\.')}`), step);
  assert.match(ps, /function Invoke-Step[\s\S]*?\$LASTEXITCODE -ne 0[\s\S]*?throw/);
});

test('android: the build script asks Gradle for the test app, or for the two files of the release', { skip: process.platform !== 'win32' && 'the script is for Windows' }, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'valesta-apk-'));
  const put = (name, text = '') => { const f = path.join(dir, name); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); };
  try {
    // A repository with nothing in it: Python and Gradle only say how they were called.
    for (const f of ['repo/build.py', 'repo/native/prepare-www.js', 'repo/native/node_modules/@capacitor/cli/bin/capacitor', 'repo/native/keystore.properties', 'tools/jdk-21/release']) put(f);
    put('repo/native/build-android.ps1', read(ROOT, 'native', 'build-android.ps1'));
    put('repo/native/android/app/build.gradle', 'versionName "9.8.7"');
    for (const f of ['apk/debug/app-debug.apk', 'apk/release/app-release.apk', 'bundle/release/app-release.aab']) put(`repo/native/android/app/build/outputs/${f}`, f);
    put('repo/native/android/gradlew.bat', '@echo %*>>"%~dp0called.txt"\r\n');
    put('python.cmd', '@echo 42\r\n');
    const build = (...args) => {
      const r = spawnSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(dir, 'repo/native/build-android.ps1'), ...args],
        { encoding: 'utf8', env: { ...process.env, DV_ANDROID_TOOLS: path.join(dir, 'tools'), VALESTA_PYTHON: path.join(dir, 'python.cmd') } });
      assert.equal(r.status, 0, r.stderr);
      return fs.readFileSync(path.join(dir, 'repo/native/android/called.txt'), 'utf8').trim().split(/\r?\n/).pop().split(' ').filter((a) => !a.startsWith('--'));
    };
    assert.deepEqual(build(), [':app:clean', 'assembleDebug']);
    assert.deepEqual(fs.readdirSync(path.join(dir, 'repo/dist/android')), ['Valesta-9.8.7-debug.apk']);
    assert.deepEqual(build('-Release'), [':app:clean', 'assembleRelease', 'bundleRelease']);
    assert.deepEqual(fs.readdirSync(path.join(dir, 'repo/dist/android')), ['Valesta-9.8.7-debug.apk', 'Valesta-9.8.7.aab', 'Valesta-9.8.7.apk']);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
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

test('android: the report becomes a PDF without the print window, and the page always has an answer', () => {
  const plugin = java('ValestaPrintPlugin');
  assert.match(plugin, /@PluginMethod\s+public void pdf\(PluginCall call\)/);
  assert.ok(/MediaSize\.ISO_A4/.test(plugin) && /NO_MARGINS/.test(plugin) && /setResolution\(/.test(plugin), 'the web view asks for the sheet, the margins and the resolution');
  assert.ok(/catch \(Exception \| LinkageError e\)/.test(plugin), 'an Android that does not allow it says so with an error of another kind');
  assert.match(plugin, /PdfFile\.write\(/);
  // The answers of a PrintDocumentAdapter can be made only in its package.
  const file = read(MAIN, 'java', 'android', 'print', 'PdfFile.java');
  assert.match(file, /^package android\.print;$/m);
  for (const end of ['onLayoutFailed', 'onLayoutCancelled', 'onWriteFinished', 'onWriteFailed', 'onWriteCancelled']) assert.ok(new RegExp(`public void ${end}\\(`).test(file), `${end}: or the page waits for ever`);
});

test('android: no library asks Google Play services for the font of the emoji, and the web view sends no statistics', () => {
  assert.match(manifest, /android:name="androidx\.startup\.InitializationProvider"[^>]*tools:node="merge"[\s\S]*?<meta-data android:name="androidx\.emoji2\.text\.EmojiCompatInitializer" tools:node="remove" \/>/);
  assert.match(manifest, /<meta-data android:name="android\.webkit\.WebView\.MetricsOptOut" android:value="true" \/>/);
});

test('android: the two plugins of Capacitor that call any address outside the rules of the browser are off: Valesta does not use them', () => {
  const { plugins } = JSON.parse(read(ROOT, 'native', 'capacitor.config.json'));
  for (const p of ['CapacitorHttp', 'CapacitorCookies']) assert.deepEqual(plugins[p], { disabled: true }, p);
});
