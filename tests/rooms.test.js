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
// Rooms: the words for rooms and places in the 17 languages, the group of a room, its measures, the names of the photos.
const test = require('node:test');
const assert = require('node:assert/strict');
const I18N = require('../src/js/i18n.js');
global.I18N = I18N;
const Rooms = require('../src/js/rooms.js');

test('every room and every place has a name in each language of the report', () => {
  for (const code of Rooms.KINDS.concat(Rooms.PLACES)) {
    for (const lang of I18N.LANGS) assert.ok(Rooms.label(code, lang), `${code} ${lang}`);
  }
  assert.equal(Rooms.label('kitchen', 'it'), 'Cucina');
  assert.equal(Rooms.label('kitchen', 'de'), 'Küche');
  assert.equal(Rooms.label('facade', 'es'), 'Fachada');
  assert.equal(Rooms.label('kitchen', 'xx'), 'Kitchen', 'an unknown language gets English');
  assert.equal(Rooms.label('r1', 'it'), '');
});

test('a home and an office are not offered the same rooms', () => {
  assert.deepEqual(Rooms.offer('residential').slice(0, 4), ['living', 'kitchen', 'bedroom', 'bathroom']);
  assert.ok(Rooms.offer('office').includes('meeting') && !Rooms.offer('office').includes('bedroom'));
  assert.deepEqual(Rooms.offer('unknown'), Rooms.offer('residential'));
  for (const c of ['residential', 'office', 'retail', 'industrial', 'hospitality']) assert.ok(Rooms.offer(c).every((k) => Rooms.KINDS.includes(k)), c);
});

test('the group of a room follows its name in every language: day, night, bathrooms, other', () => {
  const day = ['living', 'kitchen', 'dining'];
  for (const lang of I18N.LANGS) {
    day.forEach((k) => assert.equal(Rooms.group(Rooms.label(k, lang)), 0, `${lang} ${Rooms.label(k, lang)}`));
    assert.equal(Rooms.group(`${Rooms.label('bedroom', lang)} 2`), 1, `${lang} ${Rooms.label('bedroom', lang)}`);
    ['bathroom', 'wc'].forEach((k) => assert.equal(Rooms.group(Rooms.label(k, lang)), 2, `${lang} ${Rooms.label(k, lang)}`));
    ['hall', 'balcony', 'closet', 'garage', 'office', 'meeting', 'warehouse'].forEach((k) => assert.equal(Rooms.group(Rooms.label(k, lang)), 3, `${lang} ${Rooms.label(k, lang)}`));
  }
  // Names that people write: a bathroom in a bedroom is a bathroom; compound words; a name in more than one language.
  const names = { 'Bagno in camera': 2, 'Baño en suite': 2, 'Aseo': 2, 'Gäste-WC': 2, 'Salle d’eau': 2, 'Casa de banho': 2, 'Санузел': 2,
    'Soggiorno-pranzo': 0, 'Salón-comedor': 0, 'Angolo cottura': 0, 'Séjour': 0, 'Wohnküche': 0, 'Sala de estar': 0, 'Sala da pranzo': 0, 'Pokój dzienny': 0,
    'Camera matrimoniale': 1, 'Kinderzimmer': 1, 'Habitación 1': 1, 'Chambre parentale': 1, 'Quarto': 1, 'Dormitor': 1, 'Suite': 1,
    'Ingresso': 3, 'Disimpegno': 3, 'Sala riunioni': 3, 'Terrazzo': 3, '': 3 };
  for (const [name, g] of Object.entries(names)) assert.equal(Rooms.group(name), g, name);
  assert.equal(Rooms.group({ it: 'Cucina', de: 'Küche' }), 0);
  assert.equal(Rooms.group(null), 3);
});

test('a new room takes its name, with a number when there is another one', () => {
  const names = (...l) => l.map((name) => ({ name }));
  assert.equal(Rooms.next('bedroom', [], 'it'), 'Camera');
  assert.equal(Rooms.next('bedroom', names('Camera'), 'it'), 'Camera 2');
  assert.equal(Rooms.next('bedroom', names('Camera 1', 'Camera 2', 'Cucina'), 'it'), 'Camera 3');
  assert.equal(Rooms.next('bedroom', names('Camera 4', 'camera matrimoniale'), 'it'), 'Camera 5');
  assert.equal(Rooms.next('bathroom', [{ name: { it: 'Bagno', en: 'Bathroom' } }], 'en'), 'Bathroom 2');
});

test('two sides give the area, and an area written by hand takes their place', () => {
  assert.equal(Rooms.area(3.2, 3.6), 11.52);
  assert.equal(Rooms.area(3.005, 1), 3.01, 'rounded to two decimals');
  assert.equal(Rooms.area(3, null), null);
  assert.equal(Rooms.area(0, 3), null);
  assert.equal(Rooms.area(-2, 3), null);
  const r = { id: 'r1', name: 'Cucina', m2: 10 };
  Rooms.measure(r, 'l', 3.2);
  assert.deepEqual(r, { id: 'r1', name: 'Cucina', m2: 10, l: 3.2 }, 'one side alone changes nothing');
  Rooms.measure(r, 'w', 3.6);
  assert.equal(r.m2, 11.52);
  Rooms.measure(r, 'w', null);
  assert.equal(r.m2, 11.52, 'a side deleted leaves the area');
  Rooms.measure(r, 'm2', 12);
  assert.deepEqual(r, { id: 'r1', name: 'Cucina', m2: 12, l: null, w: null }, 'the two sides would say something else');
});

test('a file name of a camera is not a caption', () => {
  const camera = ['IMG_1234.JPG', 'IMG-20261223-WA0001.jpg', 'PXL_20261223_101112345.jpg', '20261223_101112.jpg', '20261223_101112(0).jpg', 'DSC00012.JPG', 'DSCN0001.jpg',
    'P1010001.JPG', 'image.jpg', 'image0.jpeg', 'image (1).png', 'JPEG_20261223_101112_1234567890.jpg', '5b428ac3-492d-411b-8b68-c52ec53d7c7d.jpg', '1000012345.jpg',
    'WhatsApp Image 2026-12-23 at 10.11.12.jpeg', 'Screenshot_20261223-101112_Chrome.png', 'Schermata 2026-12-23 alle 10.11.12.png', 'received_1234567890.jpeg', 'FB_IMG_1234567890.jpg',
    'photo_2026-12-23_10-11-12.jpg', 'IMG_E1234.HEIC', 'MVIMG_20261223_101112.jpg', 'DJI_0001.JPG', 'GOPR0001.JPG', 'unnamed.jpg', '', null];
  for (const n of camera) assert.equal(Rooms.caption(n), '', String(n));
  const kept = { 'cucina.jpg': 'cucina', 'Facciata_nord-1.jpg': 'Facciata nord 1', 'Salone con camino.png': 'Salone con camino', 'camera.jpg': 'camera', 'Küche.jpg': 'Küche', 'кухня 2.jpg': 'кухня 2', '客厅.jpg': '客厅', 'wc.jpg': 'wc',
    'IMG_1234 terrazzo.jpg': 'IMG 1234 terrazzo' };
  for (const [file, text] of Object.entries(kept)) assert.equal(Rooms.caption(file), text, file);
});

test('a room is inside, outside or an annex, in the language it is written in', () => {
  const { LANGS } = require('../src/js/i18n.js');
  const kinds = { living: 'in', kitchen: 'in', bathroom: 'in', closet: 'in', laundry: 'in', warehouse: 'in', balcony: 'out', terrace: 'out', garage: 'annex', cellar: 'annex' };
  for (const [kind, place] of Object.entries(kinds)) {
    for (const l of LANGS) {
      assert.equal(Rooms.where({ [l]: Rooms.label(kind, l) }), place, `${kind} in ${l}`);
      assert.equal(Rooms.where({ [l]: `${Rooms.label(kind, l)} 2` }), place, `${kind} 2 in ${l}`);
    }
  }
  // Written by hand: the first words decide.
  const said = { 'Camera con balcone': 'in', 'Balcone cucina': 'in', 'Balcone sul cortile': 'out', 'Loggia': 'out', 'Giardino privato': 'out', 'Box auto': 'annex', 'Posto auto coperto': 'annex', 'Soffitta': 'annex',
    'Wohnzimmer mit Balkon': 'in', 'Dachterrasse': 'out', 'Tiefgarage': 'annex', 'Terraza': 'out', 'Dormitorio con terraza': 'in', 'Plaza de garaje': 'annex', 'Ripostiglio': 'in', 'Taverna': 'in', '': 'in' };
  for (const [name, place] of Object.entries(said)) assert.equal(Rooms.where(name), place, name);
  assert.equal(Rooms.where(null), 'in');
});

test('a photo without a caption has the name of its room or of its place, in the language of the report', () => {
  const rooms = [{ id: 'r1', name: { it: 'Cucina', en: 'Kitchen' } }, { id: 'r2', name: 'Bagno' }];
  assert.equal(Rooms.photoName({ caption: 'Il camino', room: 'r1' }, rooms, 'it'), 'Il camino');
  assert.equal(Rooms.photoName({ caption: '', room: 'r1' }, rooms, 'en'), 'Kitchen');
  assert.equal(Rooms.photoName({ caption: '  ', room: 'r2' }, rooms, 'en'), 'Bagno');
  assert.equal(Rooms.photoName({ caption: { it: '' }, room: 'facade' }, rooms, 'de'), 'Fassade');
  assert.equal(Rooms.photoName({ caption: '', room: 'gone' }, rooms, 'it'), '');
  assert.equal(Rooms.photoName({}, null, 'it'), '');
  assert.equal(Rooms.placeName('r2', rooms, 'it'), 'Bagno');
  assert.equal(Rooms.placeName('view', rooms, 'it'), 'Vista');
});

test('photos in the order of a visit: the building, the rooms, the outside, then those without a place', () => {
  const rooms = [{ id: 'r1' }, { id: 'r2' }];
  const list = [['a', 'detail'], ['b', 'r2'], ['c', ''], ['d', 'r1'], ['e', 'facade'], ['f', 'r2'], ['g', 'gone'], ['h', 'common'], ['i', 'outside']].map(([id, room]) => ({ id, room }));
  assert.deepEqual(Rooms.sort(list, rooms).map((p) => p.id), ['e', 'h', 'd', 'b', 'f', 'i', 'a', 'c', 'g']);
  assert.equal(list[0].id, 'a', 'the list given does not change');
});

test('a room added from the list changes language with the report; a name written by hand stays as it is', () => {
  assert.equal(Rooms.name({ it: 'Cucina 2' }, 'de'), 'Küche 2');
  assert.equal(Rooms.name({ de: 'Küche' }, 'it'), 'Cucina');
  assert.equal(Rooms.name({ it: 'Cucina', de: 'Kochecke' }, 'de'), 'Kochecke');
  assert.equal(Rooms.name({ it: 'Cucina in muratura' }, 'de'), 'Cucina in muratura');
  assert.equal(Rooms.name({ de: 'Erker' }, 'it'), 'Erker', 'the only text that there is');
  // Text without a language: "Living" in an Italian report is not Romanian.
  assert.equal(Rooms.name('Living', 'it'), 'Living');
  assert.equal(Rooms.name('Studio', 'en'), 'Studio');
  assert.equal(Rooms.name(null, 'it'), '');
  assert.deepEqual(Rooms.make('kitchen', [{ id: 'r1', name: 'Cucina' }], 'it'), { name: { it: 'Cucina 2' }, m2: null });
});
