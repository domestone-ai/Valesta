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
// The privacy policy (src/privacy/) says what the code does. When a service, a permission or a default changes, one of these tests fails,
// and the policy must change with it. How the built page looks and how one gets there: e2e/privacy.e2e.test.js.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const UI = require('../src/js/ui_i18n.js');

const read = (rel) => fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');
const page = read('src/privacy/page.html');
const part = Object.fromEntries(['en', 'it'].map((lang) => [lang, new RegExp(`<article class="pn" lang="${lang}">([\\s\\S]*?)</article>`).exec(page)[1]]));
const text = (html) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const all = (html, re) => Array.from(html.matchAll(re), (m) => m[1]);
const names = UI;

test('the two languages have the same parts, in the same order, with the same links', () => {
  const shape = (html) => all(html, /<(h1|h2|h3|p|ul|li|section|figure|a|code)\b/g).join(' ');
  assert.equal(shape(part.it), shape(part.en));
  assert.deepEqual(all(part.it, /href="([^"]+)"/g), all(part.en, /href="([^"]+)"/g));
  assert.deepEqual(all(part.it, /<code>([^<]+)</g), all(part.en, /<code>([^<]+)</g));
});

test('the two languages give the same day', () => {
  const day = (lang, re) => {
    const [, d, month, year] = re.exec(text(part[lang]));
    const months = Array.from({ length: 12 }, (_, m) => new Intl.DateTimeFormat(lang, { month: 'long' }).format(new Date(2026, m, 1)));
    assert.ok(months.includes(month), month);
    return [year, months.indexOf(month) + 1, d].join('-');
  };
  assert.equal(day('it', /Informativa del (\d+) (\S+) (\d{4})/), day('en', /Policy of (\d+) (\S+) (\d{4})/));
});

test('the names of the buttons are the ones of the app', () => {
  for (const lang of ['en', 'it']) {
    const said = all(text(part[lang]), /[“«]([^”»]+)[”»]/g);
    assert.deepEqual([...new Set(said)].sort(), [names[lang].privT, names[lang].geoMine, names[lang].verNew].sort(), lang);
  }
});

test('five services, each with what it receives and who it is; no AI service has more room than the others', () => {
  for (const lang of ['en', 'it']) {
    const services = /<div class="pn-svc">([\s\S]*?)<\/div>/.exec(part[lang])[1].split('</section>').slice(0, -1).map(text);
    assert.equal(services.length, 5, lang);
    for (const s of services) assert.match(s, lang === 'en' ? /Receives .+ Who ?: / : /Ricev(e|ono) .+ Chi ?: /, s);
    assert.doesNotMatch(text(part[lang]), /ChatGPT|Claude|Gemini|OpenAI|Anthropic|Qwen|DeepSeek|Mistral/i, lang);
  }
});

test('the policy says how the consent for the AI service is given, and that one window turns every service off', () => {
  assert.match(read('src/js/assistant.js'), /return askConsent\(/, 'the app asks before the first message');
  assert.match(read('src/js/editor.js'), /case 'priv-ai'/, 'and the consent is taken back in the privacy window');
  for (const [lang, asks, key] of [['en', /asks for your consent/, /delete its key/], ['it', /chiede il tuo consenso/, /cancella la sua chiave/]]) {
    assert.match(text(/<div class="pn-svc">([\s\S]*?)<\/div>/.exec(part[lang])[1].split('</section>').at(-2)), asks, lang);
    assert.doesNotMatch(text(part[lang]), key, lang);
  }
});

test('the servers that the code knows are the ones of the policy', () => {
  // The maps and the AI service depend on what the person chooses, and the app names them before it uses them.
  const known = { 'nominatim.openstreetmap.org': 'Nominatim', 'overpass.private.coffee': 'Private.coffee', 'ovc.catastro.meh.es': /Cadastre|Catasto/ };
  const links = ['www.openstreetmap.org', 'operations.osmfoundation.org']; // pages that only a click of the person opens
  const found = new Set(['src/js/aitools.js', 'src/js/geocode.js'].flatMap((f) => all(read(f), /'https:\/\/([^/']+)\/[^']*'/g)).filter((h) => !links.includes(h)));
  assert.deepEqual([...found].sort(), Object.keys(known).sort());
  for (const lang of ['en', 'it']) for (const name of Object.values(known)) assert.ok(name instanceof RegExp ? name.test(part[lang]) : part[lang].includes(name), `${lang}: ${name}`);
});

test('a deleted valuation leaves nothing behind: the copies in the folders of the apps go after the time that the policy says', () => {
  assert.match(read('src/js/editor.js'), /Date\.now\(\) - f\.mtime > 3600000/, 'the files and the PDF; on an iPhone the photos too');
  assert.match(read('native/android/app/src/main/java/com/domestone/valesta/MainActivity.java'), /READ = 60 \* 60 \* 1000;/, 'the photos of the camera of Android');
  for (const [lang, said] of [['en', /leave a copy in the app for a short time: Valesta deletes it .+ after an hour or more\./], ['it', /lasciano per poco una copia nell’app: Valesta la elimina .+ dopo almeno un’ora\./]]) assert.match(text(part[lang]), said, lang);
});

test('the permissions that the apps ask for are the ones of the policy', () => {
  const told = { NSCameraUsageDescription: /Camera|Fotocamera/, NSPhotoLibraryUsageDescription: /Photos|Foto/, NSPhotoLibraryAddUsageDescription: /Photos|Foto/, NSLocationWhenInUseUsageDescription: /Position|Posizione/, NSLocalNetworkUsageDescription: /Local network|Rete locale/ };
  assert.deepEqual(all(read('native/ios/App/App/Info.plist'), /<key>(NS\w+UsageDescription)<\/key>/g).sort(), Object.keys(told).sort());
  const android = all(read('native/android/app/src/main/AndroidManifest.xml'), /<uses-permission android:name="android\.permission\.(\w+)"/g);
  assert.deepEqual(android.sort(), ['ACCESS_COARSE_LOCATION', 'ACCESS_FINE_LOCATION', 'ACCESS_NETWORK_STATE', 'CAMERA', 'INTERNET'], 'the network asks nothing to the person');
  for (const lang of ['en', 'it']) for (const [key, name] of Object.entries(told)) assert.match(all(part[lang], /<li><b>([^<]+)<\/b>/g).join(' '), name, `${lang}: ${key}`);
});

test('what the policy says of the copies and of the folder on Windows is what the apps do', () => {
  assert.match(read('native/android/app/src/main/AndroidManifest.xml'), /android:allowBackup="false"/);
  assert.match(part.en, new RegExp(`%APPDATA%\\\\${JSON.parse(read('desktop/package.json')).name}<`));
  assert.doesNotMatch(read('desktop/main.js'), /setPath\('userData'|setName\(/, 'the folder has the name of the package');
});
