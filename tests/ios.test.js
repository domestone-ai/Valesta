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
// The iPhone and iPad shell, read from its sources: what iOS must know about the app (texts of the permissions in every language,
// links, files), what goes into the app and what must not, the phone link. The app itself: e2e/ios.e2e.test.js, on a Mac.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const IOS = path.join(ROOT, 'native', 'ios');
const APP = path.join(IOS, 'App', 'App');
const read = (...f) => fs.readFileSync(path.join(...f), 'utf8');
const swift = (dir) => fs.readdirSync(dir).filter((f) => f.endsWith('.swift'));
const project = read(IOS, 'App', 'App.xcodeproj', 'project.pbxproj');
const CORE = path.join(IOS, 'ValestaCore', 'Sources', 'ValestaCore');
// The property list as an object: dict, array, string, true and false are all that it has.
function plist(text) {
  const tokens = text.replace(/<!--[\s\S]*?-->/g, '').match(/<(\/?)(dict|array|key|string|true|false)\s*(\/?)>([^<]*)/g).map((x) => /<(\/?)(\w+)\s*(\/?)>([^<]*)/.exec(x).slice(1));
  let at = 0;
  const value = () => {
    const [, tag, empty, body] = tokens[at++];
    if (tag === 'true' || tag === 'false') return tag === 'true';
    if (tag === 'string') { if (!empty) at += 1; return body; }
    const all = tag === 'dict' ? {} : [];
    if (empty) return all;
    while (!(tokens[at][0] && tokens[at][1] === tag)) {
      if (tag === 'array') { all.push(value()); continue; }
      const key = tokens[at][3];
      at += 2;
      all[key] = value();
    }
    at += 1;
    return all;
  };
  return value();
}
const info = plist(read(APP, 'Info.plist'));
const LANGS = ['en', 'es', 'it', 'fr', 'de', 'pt', 'nl', 'pl', 'cs', 'hu', 'ro', 'hr', 'da', 'sv', 'nb', 'zh-Hans', 'ru'];

test('ios: every source and resource of the shell is in the project', () => {
  for (const f of [...swift(APP), ...swift(CORE)]) assert.match(project, new RegExp(`/\\* ${f.replace('.', '\\.')} in Sources \\*/,`), f);
  for (const f of ['InfoPlist.xcstrings', 'PrivacyInfo.xcprivacy', 'Assets.xcassets', 'public', 'capacitor.config.json']) assert.ok(project.includes(`/* ${f} in Resources */,`), f);
  for (const f of ['InfoPlist.xcstrings', 'PrivacyInfo.xcprivacy']) assert.ok(fs.existsSync(path.join(APP, f)), f);
});

// Android writes the PDF with a call of its own, pdf(): on iOS print() writes it and asks where it goes.
test('ios: the page finds the same calls as on Android, and the position besides', () => {
  const JAVA = path.join(ROOT, 'native', 'android', 'app', 'src', 'main', 'java', 'com', 'domestone', 'valesta');
  for (const [name, more, less] of [['System', ['position'], []], ['Link', [], []], ['Print', [], ['pdf']]]) {
    const android = Array.from(read(JAVA, `Valesta${name}Plugin.java`).matchAll(/@PluginMethod\b[^\n]*\n\s*public void (\w+)\(/g), (m) => m[1]);
    const text = read(APP, `Valesta${name}Plugin.swift`);
    const ios = Array.from(text.matchAll(/CAPPluginMethod\(name: "(\w+)"/g), (m) => m[1]);
    assert.ok(android.length, name);
    assert.deepEqual(ios.concat(less).sort(), android.concat(more).sort(), name);
    for (const call of ios) assert.match(text, new RegExp(`@objc func ${call}\\(_ call: CAPPluginCall\\)`), `${name}.${call}`);
  }
});

test('ios: iOS 18 or later, the processors that such a device has, the identifier of the Android app', () => {
  assert.deepEqual([...new Set(project.match(/IPHONEOS_DEPLOYMENT_TARGET = [^;]+/g))], ['IPHONEOS_DEPLOYMENT_TARGET = 18.0']);
  assert.deepEqual(info.UIRequiredDeviceCapabilities, ['arm64']);
  assert.deepEqual([...new Set(project.match(/PRODUCT_BUNDLE_IDENTIFIER = [^;]+/g))], ['PRODUCT_BUNDLE_IDENTIFIER = com.domestone.valesta']);
  assert.match(project, /TARGETED_DEVICE_FAMILY = "1,2";/, 'iPhone and iPad');
});

test('ios: a text for every permission, in the 17 languages of the app', () => {
  const texts = JSON.parse(read(APP, 'InfoPlist.xcstrings')).strings;
  const keys = Object.keys(info).filter((k) => /UsageDescription$/.test(k)).sort();
  assert.deepEqual(keys, ['NSCameraUsageDescription', 'NSLocalNetworkUsageDescription', 'NSLocationWhenInUseUsageDescription', 'NSPhotoLibraryAddUsageDescription', 'NSPhotoLibraryUsageDescription']);
  for (const k of keys) {
    const all = texts[k].localizations;
    assert.deepEqual(Object.keys(all).sort(), [...LANGS].sort(), k);
    assert.equal(all.en.stringUnit.value, info[k], `${k}: the text without a language is the English one`);
    for (const l of LANGS) { assert.match(all[l].stringUnit.value, /Valesta/, `${k} ${l}`); assert.equal(all[l].stringUnit.state, 'translated', `${k} ${l}`); }
    assert.equal(new Set(LANGS.map((l) => all[l].stringUnit.value)).size, LANGS.length, `${k}: no language has the text of another`);
  }
  for (const l of LANGS) assert.match(project.match(/knownRegions = \(([\s\S]*?)\)/)[1], new RegExp(`\\t"?${l}"?,`), l);
});

test('ios: the app opens Valesta files and links from other apps', () => {
  assert.deepEqual(info.CFBundleURLTypes.flatMap((x) => x.CFBundleURLSchemes), ['valesta']);
  const [file] = info.CFBundleDocumentTypes;
  assert.deepEqual(file.LSItemContentTypes, ['public.json']);
  assert.equal(file.LSHandlerRank, 'Alternate', 'Valesta does not take the files of the other apps');
  assert.equal(info.LSSupportsOpeningDocumentsInPlace, false, 'it gets a copy');
});

test('ios: the phone link speaks only with the local network, and the rest of the app has no unencrypted connection', () => {
  assert.equal(info.NSAppTransportSecurity, undefined);
  const call = read(APP, 'LinkCall.swift');
  assert.match(call, /prohibitedInterfaceTypes = \[\.cellular\]/, 'never on the network of the phone company');
  assert.match(read(APP, 'ValestaLinkPlugin.swift'), /guard let address = LinkAddress\(call\.getString\("address"\)\) else \{ call\.reject\(/);
  assert.doesNotMatch(call + read(APP, 'ValestaLinkPlugin.swift'), /URLSession|NSURLConnection/);
});

test('ios: the driver of the trials is not in the app that people get', () => {
  const driver = read(APP, 'TrialDriver.swift');
  assert.match(driver.replace(/^\/\*[\s\S]*?\*\/\s*/, ''), /^#if DEBUG\n[\s\S]*\n#endif\n$/);
  for (const f of swift(APP).filter((x) => x !== 'TrialDriver.swift')) assert.doesNotMatch(read(APP, f).replace(/#if DEBUG[\s\S]*?#endif/g, ''), /TrialDriver|VALESTA_TRIAL/, f);
  const release = project.slice(project.indexOf('504EC3181FED79650016851F /* Release */ = {'));
  assert.match(release, /SWIFT_ACTIVE_COMPILATION_CONDITIONS = "";/);
});

test('ios: the privacy manifest: nothing collected, no tracking', () => {
  const p = plist(read(APP, 'PrivacyInfo.xcprivacy'));
  assert.equal(p.NSPrivacyTracking, false);
  assert.deepEqual(p.NSPrivacyTrackingDomains, []);
  assert.deepEqual(p.NSPrivacyCollectedDataTypes, []);
  // The files of the app: the plug-in that writes them reads their dates.
  assert.deepEqual(p.NSPrivacyAccessedAPITypes, [{ NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategoryFileTimestamp', NSPrivacyAccessedAPITypeReasons: ['C617.1'] }]);
});

test('ios: the only encryption in the app is the one of iOS', () => {
  // What the App Store asks about encryption depends on this: an app with a cipher of its own needs a declaration for France.
  const { pageFor } = require('../native/prepare-www.js');
  const page = ['qr', 'gcm', 'sealed'].map((f) => `<script>${read(ROOT, 'src', 'js', `${f}.js`)}</script>\n`).join('');
  assert.match(page, /SBOX/);
  assert.equal(pageFor(page, 'android'), page);
  const mine = pageFor(page, 'ios');
  assert.doesNotMatch(mine, /SBOX/);
  assert.equal(mine.match(/<script>/g).length, 2);
  assert.throws(() => pageFor(mine, 'ios'), /gcm\.js/, 'when gcm.js is not found the app is not made');
  assert.match(read(ROOT, 'native', 'package.json'), /"ios": "node prepare-www\.js ios && npx cap sync ios"/);
  assert.equal(info.ITSAppUsesNonExemptEncryption, false);
});
