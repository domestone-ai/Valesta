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
// What a test can read in a PDF, whoever made it: Chrome, Firefox, Safari, the app for iPhone and iPad.
const zlib = require('node:zlib');

// Each packed part of the file, open, with what comes before it.
function* parts(pdf) {
  const all = pdf.toString('latin1');
  for (let i = all.indexOf('stream'); i >= 0; i = all.indexOf('stream', i + 6)) {
    if (all.slice(i - 3, i) === 'end') continue;
    try {
      yield { before: all.slice(Math.max(0, i - 300), i), text: zlib.inflateSync(pdf.subarray(i + /^stream\r?\n/.exec(all.slice(i, i + 8))[0].length), { finishFlush: zlib.constants.Z_SYNC_FLUSH }).toString('latin1') };
    } catch { /* a picture, or a part that is not packed */ }
  }
}

// How many sheets, and whether each one is an A4.
function sheets(pdf) {
  const all = [pdf.toString('latin1'), ...Array.from(parts(pdf)).filter((p) => /ObjStm/.test(p.before)).map((p) => p.text)].join('\n');
  const sizes = Array.from(all.matchAll(/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/g), (m) => [Number(m[1]), Number(m[2])]);
  return { count: (all.match(/\/Type\s*\/Page\b(?!s)/g) || []).length, a4: sizes.length > 0 && sizes.every(([w, h]) => Math.abs(w - 595.28) < 1 && Math.abs(h - 841.89) < 1), size: String(sizes[0]) };
}

// The numbers of the sheets on which nothing is drawn, in a file made by a Mac, an iPhone or an iPad. Safari counts the pages before it draws
// them: the number of the sheets is right also when they are all white.
function bare(pdf) {
  const all = pdf.toString('latin1');
  const inside = '(?:[^<>]|<<[^<>]*>>)*?'; // the inside of an object, with the small ones that it holds
  return Array.from(all.matchAll(new RegExp(`<<${inside}/Type\\s*/Page\\b(?!s)${inside}>>`, 'g')), ([page]) => {
    const [, at] = /\/Contents\s+(\d+) 0 R/.exec(page) || [];
    const [, bytes] = (at && new RegExp(`[\\r\\n]${at} 0 obj\\s*<<${inside}/Length\\s+(\\d+)`).exec(all)) || [];
    return Number(bytes || 0);
  }).flatMap((bytes, i) => (bytes > 100 ? [] : [i + 1]));
}

// The letters that come out of a PDF when somebody copies its words or looks for them: each font says which ones it draws (ToUnicode).
function letters(pdf) {
  const has = new Set();
  const code = (hex) => String.fromCharCode(...hex.match(/.{4}/g).map((x) => parseInt(x, 16)));
  for (const { text } of parts(pdf)) {
    for (const [, part] of text.matchAll(/beginbfchar([\s\S]*?)endbfchar/g)) for (const [, to] of part.matchAll(/<\w+>\s*<(\w+)>/g)) for (const c of code(to)) has.add(c);
    for (const [, part] of text.matchAll(/beginbfrange([\s\S]*?)endbfrange/g)) {
      for (const [, a, b, to] of part.matchAll(/<(\w+)>\s*<(\w+)>\s*<(\w{4})>/g)) for (let n = 0; n <= parseInt(b, 16) - parseInt(a, 16); n++) has.add(String.fromCharCode(parseInt(to, 16) + n));
      for (const [, list] of part.matchAll(/\[([^\]]*)\]/g)) for (const [, to] of list.matchAll(/<(\w+)>/g)) for (const c of code(to)) has.add(c);
    }
  }
  return new Set([...has].flatMap((c) => [...c.normalize('NFKC')]));
}

// The letters of the report as it is on its pages, with their capitals, without the names that only a reading voice gets. For page.evaluate.
const written = () => {
  const report = document.getElementById('report');
  return report.innerText + [...report.querySelectorAll('svg text')].map((x) => x.textContent).join('');
};
const missing = (words, pdf) => { const has = letters(pdf); return [...new Set(words.normalize('NFKC').replace(/[\s\p{Cf}\p{Cc}]/gu, ''))].filter((c) => !has.has(c)); };

// The bookmarks of a PDF of Chrome, in the order in which a reader shows them: the titles that somebody chooses to go to a page.
function bookmarks(pdf) {
  const all = pdf.toString('latin1');
  const object = (n) => { const at = all.search(new RegExp(`[\\r\\n]${n} 0 obj`)); return at < 0 ? '' : all.slice(at, all.indexOf('endobj', at)); };
  const next = (text, name) => Number((new RegExp(`/${name} (\\d+) 0 R`).exec(text) || [])[1] || 0);
  const wide = (bytes) => (bytes[0] === 0xFE && bytes[1] === 0xFF ? Buffer.from(bytes.subarray(2)).swap16().toString('utf16le') : bytes.toString('latin1'));
  const title = (text) => {
    const [, hex, plain] = /\/Title\s*(?:<([0-9A-Fa-f]+)>|\(((?:\\[\s\S]|[^\\)])*)\))/.exec(text) || [];
    return hex ? wide(Buffer.from(hex, 'hex')) : wide(Buffer.from(String(plain).replace(/\\(\d{3}|[\s\S])/g, (x, c) => (c.length === 3 ? String.fromCharCode(parseInt(c, 8)) : c)), 'latin1'));
  };
  const list = [];
  const walk = (n) => { for (let at = n; at;) { const text = object(at); list.push(title(text)); walk(next(text, 'First')); at = next(text, 'Next'); } };
  walk(next(object(next(all, 'Outlines')), 'First'));
  return list;
}

module.exports = { sheets, bare, letters, written, missing, bookmarks };
