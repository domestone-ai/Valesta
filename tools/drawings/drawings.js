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
// The drawings of the documents, with their words in English and in Italian. Every number comes from the calculation of the example.
'use strict';
const fs = require('fs');
const path = require('path');
const { text, lines, title, box, way, dot, stones, r1 } = require('./kit.js');
const src = (name) => require(path.join(__dirname, '..', '..', 'src', 'js', name));

const ICONS = Object.fromEntries(Array.from(/const ICONS = \{([\s\S]*?)\n {2}\};/.exec(fs.readFileSync(path.join(__dirname, '..', '..', 'src', 'js', 'editor.js'), 'utf8'))[1].matchAll(/^ {4}(\w+): '(.*)',$/gm), (m) => [m[1], m[2]]));
// Two signs that the app does not have in its list: a computer, a microphone.
ICONS.laptop = '<rect x="4" y="4.5" width="16" height="11" rx="2"/><path d="M2 19.5h20"/>';
ICONS.mic = '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3M9 21h6"/>';
const icon = (name, x, y, size, ink) => {
  if (!ICONS[name]) throw new Error(`no icon ${name}`);
  return `<g transform="translate(${r1(x)} ${r1(y)}) scale(${r1(size / 24 * 100) / 100})" fill="none" stroke="${ink}" stroke-width="${r1(1.7 * 24 / size)}" stroke-linecap="round" stroke-linejoin="round">${ICONS[name]}</g>`;
};

const W = 680;
const M = 28; // from the edge
const T = { size: 17.5, face: 'strong' }; // the name of a thing
const N = { size: 15.5 }; // what it is, in a few words

// The Italian example, as it opens in the app: its value, its interval and the value that each comparable gives.
const example = () => {
  const r = src('engine.js').compute(JSON.parse(JSON.stringify(src('data_it.js'))));
  return { total: r.total, low: r.rangeLow, high: r.rangeHigh, points: r.comps.filter((c) => c.include).map((c) => c.unitHomog * r.refArea + r.annexValue - (r.deductions || 0)) };
};
const euro = (v, lang) => { const n = v.toLocaleString('en-US'); return lang === 'it' ? `${n.replace(/,/g, '.')} €` : `€${n}`; };

// ---------- 1. from the prices to the value ----------
const METHOD = {
  en: {
    title: ['From the prices', 'to the value'],
    steps: [['Comparables', 'similar properties: price, area, date and source'], ['Cleansing', 'negotiation, time and annexes are taken out'], ['Unit prices', 'the price per m², on one area basis'],
      ['Homogenisation', 'a coefficient for each difference'], ['Weights', 'reliable and similar ones count more'], ['Estimate', 'the weighted mean and its interval']],
    value: 'Market value',
    after: [['How solid it is', 'Monte Carlo simulation and leave-one-out analysis'], ['Other approaches', 'income, cost and residual, with the weights of the valuer']],
    desc: 'An arch of six stones holds the keystone, that is the market value. On the left, from below: comparables, cleansing of the prices, unit prices. On the right, from below: homogenisation, weights, estimate with its confidence interval. Then: how solid the value is (Monte Carlo and leave-one-out) and the other approaches, with a reconciliation.',
  },
  it: {
    title: ['Dai prezzi', 'al valore'],
    steps: [['Comparabili', 'immobili simili: prezzo, superficie, data e fonte'], ['Depurazione', 'via trattativa, tempo e pertinenze'], ['Prezzi unitari', 'il prezzo al m², sulla stessa superficie'],
      ['Omogeneizzazione', 'un coefficiente per ogni differenza'], ['Pesi', 'chi è affidabile e simile conta di più'], ['Stima', 'la media ponderata e il suo intervallo']],
    value: 'Valore di mercato',
    after: [['Quanto è solido', 'Monte Carlo ed esclusione di un comparabile alla volta'], ['Altri metodi', 'reddito, costo e residuale, con i pesi del valutatore']],
    desc: 'Un arco di sei pietre regge la chiave di volta, che è il valore di mercato. A sinistra, dal basso: comparabili, depurazione dei prezzi, prezzi unitari. A destra, dal basso: omogeneizzazione, pesi, stima con il suo intervallo di confidenza. Poi: quanto è solido il valore (Monte Carlo ed esclusione di un comparabile alla volta) e gli altri metodi, con la riconciliazione.',
  },
};
// The line of prices of the app, small: a point for each comparable, a band for the interval, a line for the value.
function line(C, x, y, w, E) {
  const all = [...E.points, E.low, E.high];
  const [lo, hi] = [Math.min(...all), Math.max(...all)];
  const at = (v) => x + 5 + ((v - lo) / (hi - lo)) * (w - 10);
  const done = [];
  const points = [...E.points].sort((a, c) => a - c).map((v) => {
    const px = at(v);
    let row = 0;
    while (done.some((d) => d.row === row && Math.abs(d.x - px) < 9.5)) row++;
    done.push({ x: px, row });
    return `<circle cx="${r1(px)}" cy="${r1(y - 6 - row * 9)}" r="4.2" fill="${C.muted}"/>`;
  }).join('');
  const top = y - 10 - Math.max(...done.map((d) => d.row)) * 9;
  return `<rect x="${r1(at(E.low))}" y="${r1(top)}" width="${r1(at(E.high) - at(E.low))}" height="${r1(y - top)}" fill="${C.key}" fill-opacity=".22"/>`
    + `<path d="M${x} ${y}H${x + w}" stroke="${C.line}" stroke-width="1.5"/>${points}<path d="M${r1(at(E.total))} ${r1(top - 3)}V${y + 5}" stroke="${C.keyText}" stroke-width="2.4"/>`;
}
function method(C, lang) {
  const L = METHOD[lang];
  const E = example();
  const k = 1.32;
  const a = stones(W / 2 - 128 * k, 72, k);
  const mx = W / 2;
  const side = 166;
  let b = title(C, M, 52, L.title);
  b += text(mx, 112, L.value, { ...T, fill: C.keyText, anchor: 'middle' });
  a.d.forEach((d, i) => { b += `<path d="${d}" fill="${i === 6 ? C.key : C.stone}"/>`; });
  L.steps.forEach(([name, what], i) => {
    const x = i < 3 ? M : W - M - side;
    const y = [321, 235, 149][i % 3];
    b += text(a.mid[i][0], a.mid[i][1] + 6, String(i + 1), { size: 17, face: 'strong', fill: C.onStone, anchor: 'middle' });
    b += text(x, y, name, { ...T, fill: C.text, max: side });
    b += lines(x, y + 21, what, { ...N, fill: C.muted, max: side, most: 3 }).body;
  });
  b += text(mx, 266, euro(E.total, lang), { size: 24, face: 'title', fill: C.text, anchor: 'middle', max: 130 });
  b += line(C, mx - 58, 312, 116, E);
  const y = 408;
  const w = (W - 2 * M - 16) / 2;
  L.after.forEach(([name, what], i) => {
    const x = M + i * (w + 16);
    b += box(C, x, y, w, 86);
    b += text(x + 16, y + 29, name, { ...T, fill: C.text, max: w - 32 });
    b += lines(x + 16, y + 50, what, { ...N, fill: C.muted, max: w - 32, most: 2 }).body;
  });
  return { w: W, h: y + 86 + M, title: L.title.join(' '), desc: L.desc, body: b };
}

// ---------- 2. the AI, in three ways ----------
const AI = {
  en: {
    title: ['Your AI,', 'in three ways'],
    ways: [['copy', 'Copy and paste', 'With the chat you already have: copy an instruction, bring the answer back'],
      ['sparkle', 'The assistant in Valesta', 'With the key of a cloud service, or with a local AI on your computer'],
      ['link', 'Your AI app, connected', 'With your subscription, when the service allows it: it fills in the open valuation']],
    to: ['Proposals', 'marked until you confirm them'], you: ['You decide', 'accept, correct or refuse'], end: 'Valuation',
    groups: [['Cloud AI services', 'e.g. Claude, ChatGPT, Gemini', 'They receive what you send'], ['Local AI', 'e.g. Qwen, DeepSeek, Glimmer', 'The data stay on your computer']],
    desc: 'Three ways to use an AI with Valesta: copy and paste with a chat, the assistant inside Valesta with a key or a local AI, and an AI app connected to Valesta. Each one gives proposals, that stay marked in the valuation until the person accepts, corrects or refuses them. Cloud AI services receive what the person sends; with a local AI the data stay on the computer.',
  },
  it: {
    title: ['La tua IA,', 'in tre modi'],
    ways: [['copy', 'Copia e incolla', 'Con la chat che hai già: copi un’istruzione e riporti la risposta'],
      ['sparkle', 'L’assistente in Valesta', 'Con la chiave di un servizio in cloud, o con un’IA locale sul tuo computer'],
      ['link', 'La tua app di IA, collegata', 'Con il tuo abbonamento, se il servizio lo permette: compila la valutazione aperta']],
    to: ['Proposte', 'segnate finché non le confermi'], you: ['Decidi tu', 'accetti, correggi o scarti'], end: 'Valutazione',
    groups: [['Servizi IA in cloud', 'es. Claude, ChatGPT, Gemini', 'Ricevono ciò che mandi'], ['IA locale', 'es. Qwen, DeepSeek, Glimmer', 'I dati restano sul tuo computer']],
    desc: 'Tre modi di usare un’IA con Valesta: copia e incolla con una chat, l’assistente dentro Valesta con una chiave o un’IA locale, e un’app di IA collegata a Valesta. Ognuno dà proposte, che restano segnate nella valutazione finché la persona non le accetta, le corregge o le scarta. I servizi IA in cloud ricevono ciò che la persona manda; con un’IA locale i dati restano sul computer.',
  },
};
function ai(C, lang) {
  const L = AI[lang];
  let b = title(C, M, 52, L.title);
  const [w, h, gap, top] = [388, 100, 14, 78];
  const right = M + w + 64;
  const rw = W - M - right;
  const all = 3 * h + 2 * gap;
  L.ways.forEach(([sign, name, what], i) => {
    const y = top + i * (h + gap);
    b += box(C, M, y, w, h, { fill: C.aiSoft, edge: C.aiEdge });
    b += icon(sign, M + 18, y + 17, 26, C.ai);
    b += text(M + 58, y + 32, name, { ...T, fill: C.text, max: w - 76 });
    b += lines(M + 58, y + 53, what, { ...N, fill: C.muted, max: w - 76, most: 2 }).body;
    b += way(C, `M${M + w + 10} ${y + h / 2}H${right - 12}`, { ink: C.ai, head: 'arrow-ai' });
  });
  b += box(C, right, top, rw, all, { fill: C.ground, edge: C.line });
  const mid = right + rw / 2;
  const put = (y, [name, what], sign, ink) => {
    b += icon(sign, mid - 14, y, 28, ink);
    b += text(mid, y + 50, name, { ...T, fill: C.text, anchor: 'middle', max: rw - 24 });
    if (what) b += lines(mid, y + 71, what, { ...N, fill: C.muted, max: rw - 30, most: 2, anchor: 'middle' }).body;
  };
  put(top + 20, L.to, 'sparkle', C.ai);
  b += way(C, `M${mid} ${top + 122}V${top + 140}`, { ink: C.accent, head: 'arrow-accent' });
  put(top + 148, L.you, 'check', C.accent);
  b += way(C, `M${mid} ${top + 250}V${top + 268}`, { ink: C.accent, head: 'arrow-accent' });
  b += text(mid, top + 298, L.end, { size: 20, face: 'title', fill: C.keyText, anchor: 'middle', max: rw - 24 });
  const y = top + all + 22;
  const gw = (W - 2 * M - 16) / 2;
  L.groups.forEach(([name, who, data], i) => {
    const x = M + i * (gw + 16);
    b += box(C, x, y, gw, 100);
    b += text(x + 16, y + 29, name, { ...T, fill: C.text, max: gw - 32 });
    b += text(x + 16, y + 51, who, { ...N, fill: C.muted, max: gw - 32 });
    b += icon(i ? 'shield' : 'globe', x + 15, y + 65, 20, i ? C.ok : C.muted);
    b += text(x + 43, y + 80, data, { ...N, fill: C.soft, max: gw - 59 });
  });
  return { w: W, h: y + 100 + M, title: L.title.join(' '), desc: L.desc, body: b };
}

// ---------- 3. what stays on the device, and what goes out ----------
const PRIVACY = {
  en: {
    title: ['Your data', 'stay with you'],
    home: ['On your device', 'valuations, photos, profiles, reports'], phone: ['Phone and computer', 'they speak to each other on your network, encrypted, with no server between them'],
    out: ['Only if you turn it on', 'they receive, with your IP address:'],
    ways: [['map', 'Maps', 'the area that you look at'], ['pin', 'Address search', 'the address that you write'], ['store', 'Public data', 'coordinates or cadastral reference'], ['mic', 'Dictation, in a browser', 'your voice'], ['sparkle', 'Your AI service', 'messages, files, valuation data']],
    none: 'Domestone has no server for Valesta: it receives none of your data.',
    desc: 'Valuations, photos, profiles and reports stay on the device of the person. The phone and the computer speak to each other on the same network, encrypted, with no server between them. Five services are off until the person turns them on, and see the IP address as every website does: maps receive the area on the screen, the address search receives the address, public data for the assistant receive coordinates or a cadastral reference, the dictation of a browser receives the voice, the AI service receives the messages, the files and the data of the valuation. Domestone has no server for Valesta and receives nothing.',
  },
  it: {
    title: ['I tuoi dati', 'restano con te'],
    home: ['Sul tuo dispositivo', 'valutazioni, foto, profili, report'], phone: ['Telefono e computer', 'si parlano sulla tua rete, con dati cifrati e nessun server in mezzo'],
    out: ['Solo se lo accendi tu', 'ricevono, con il tuo indirizzo IP:'],
    ways: [['map', 'Mappe', 'la zona che guardi'], ['pin', 'Ricerca dell’indirizzo', 'l’indirizzo che scrivi'], ['store', 'Dati pubblici', 'coordinate o riferimento catastale'], ['mic', 'Dettatura, nel browser', 'la tua voce'], ['sparkle', 'Il tuo servizio di IA', 'messaggi, file, dati della valutazione']],
    none: 'Domestone non ha server per Valesta: non riceve nessun tuo dato.',
    desc: 'Valutazioni, foto, profili e report restano sul dispositivo della persona. Il telefono e il computer si parlano sulla stessa rete, con dati cifrati e nessun server in mezzo. Cinque servizi sono spenti finché la persona non li accende, e vedono l’indirizzo IP come ogni sito: le mappe ricevono la zona sullo schermo, la ricerca riceve l’indirizzo, i dati pubblici per l’assistente ricevono coordinate o un riferimento catastale, la dettatura di un browser riceve la voce, il servizio di IA riceve i messaggi, i file e i dati della valutazione. Domestone non ha server per Valesta e non riceve niente.',
  },
};
// The switch of the app, off.
const off = (C, x, y) => `<rect x="${x}" y="${y}" width="34" height="20" rx="10" fill="${C.box}" stroke="${C.line}" stroke-width="1.5"/><circle cx="${x + 10}" cy="${y + 10}" r="5.5" fill="${C.line}"/>`;
function privacy(C, lang) {
  const L = PRIVACY[lang];
  let b = title(C, M, 52, L.title);
  const [top, w, rh, gap] = [78, 222, 62, 9];
  const h = 58 + L.ways.length * (rh + gap) - gap;
  b += box(C, M, top, w, h, { fill: C.okSoft, edge: C.ok, stroke: 2, r: 18 });
  b += icon('shield', M + 18, top + 22, 34, C.ok);
  b += text(M + 20, top + 88, L.home[0], { ...T, fill: C.text, max: w - 36 });
  b += lines(M + 20, top + 110, L.home[1], { ...N, fill: C.soft, max: w - 36, most: 2 }).body;
  b += `<path d="M${M + 20} ${top + 174}H${M + w - 20}" stroke="${C.ok}" stroke-opacity=".45" stroke-width="1.5"/>`;
  b += icon('phone', M + 16, top + 198, 32, C.ok) + icon('laptop', M + 104, top + 196, 36, C.ok);
  b += way(C, `M${M + 56} ${top + 214}H${M + 94}`, { ink: C.ok, head: 'arrow-ok', both: true });
  b += text(M + 20, top + 264, L.phone[0], { ...T, fill: C.text, max: w - 36 });
  b += lines(M + 20, top + 286, L.phone[1], { ...N, fill: C.soft, max: w - 36, most: 5 }).body;
  const x = M + w + 54;
  const rw = W - M - x;
  b += text(x, top + 16, L.out[0], { ...T, fill: C.accent, max: rw }) + text(x, top + 38, L.out[1], { ...N, fill: C.muted, max: rw });
  L.ways.forEach(([sign, name, what], i) => {
    const y = top + 58 + i * (rh + gap);
    const own = sign === 'sparkle';
    b += way(C, `M${M + w + 9} ${y + rh / 2}H${x - 11}`, { dash: true });
    b += box(C, x, y, rw, rh, own ? { fill: C.aiSoft, edge: C.aiEdge } : {});
    b += icon(sign, x + 14, y + 18, 26, own ? C.ai : C.accent);
    b += text(x + 53, y + 26, name, { ...T, fill: C.text, max: rw - 110 });
    b += text(x + 53, y + 47, what, { ...N, fill: C.muted, max: rw - 65 });
    b += off(C, x + rw - 46, y + 11);
  });
  const y = top + h + 34;
  b += `<path d="M${M + 2} ${y - 14}h18l-9 17z" fill="${C.key}"/>` + text(M + 32, y + 1, L.none, { ...T, fill: C.text, max: W - 2 * M - 32 });
  return { w: W, h: y + M, title: L.title.join(' '), desc: L.desc, body: b };
}

// ---------- 4. one app, on every device ----------
const PLATFORMS = {
  en: {
    title: ['One app,', 'on every device'],
    source: ['One source code', 'open, with the AGPL-3.0 licence: build.py makes three things of it'],
    made: [['Valesta.html', 'a single file'], ['Web', 'a web app'], ['mcp', 'an MCP server']],
    on: [['laptop', 'Windows', 'it connects to the phone'], ['phone', 'Android', 'it connects to Windows'], ['phone', 'iPhone and iPad', 'it connects to Windows'], ['globe', 'Any browser', 'Mac, Linux, Chromebook'], ['sparkle', 'Your AI app', 'it fills in the valuation']],
    same: 'The same valuation opens on every one of them, from its file.',
    desc: 'One open source code. The program build.py makes three things of it: a single file, Valesta.html, that becomes the app for Windows; a web app, that becomes the app for Android, the app for iPhone and iPad, and the page for any browser on Mac, Linux and Chromebook; an MCP server, with which the AI app of the person fills in the valuation. The apps for Android, iPhone and iPad connect to the one for Windows on the same network. The same valuation opens on every one of them, from its file.',
  },
  it: {
    title: ['Una app,', 'su ogni dispositivo'],
    source: ['Un solo codice', 'aperto, con licenza AGPL-3.0: build.py ne ricava tre cose'],
    made: [['Valesta.html', 'un solo file'], ['Web', 'un’app web'], ['mcp', 'un server MCP']],
    on: [['laptop', 'Windows', 'si collega al telefono'], ['phone', 'Android', 'si collega a Windows'], ['phone', 'iPhone e iPad', 'si collega a Windows'], ['globe', 'Ogni browser', 'Mac, Linux, Chromebook'], ['sparkle', 'La tua app di IA', 'compila la valutazione']],
    same: 'La stessa valutazione si apre su tutti, dal suo file.',
    desc: 'Un solo codice sorgente, aperto. Il programma build.py ne ricava tre cose: un solo file, Valesta.html, che diventa l’app per Windows; un’app web, che diventa l’app per Android, l’app per iPhone e iPad e la pagina per ogni browser su Mac, Linux e Chromebook; un server MCP, con cui l’app di IA della persona compila la valutazione. Le app per Android, iPhone e iPad si collegano a quella per Windows sulla stessa rete. La stessa valutazione si apre su tutti, dal suo file.',
  },
};
function platforms(C, lang) {
  const L = PLATFORMS[lang];
  let b = title(C, M, 52, L.title);
  const [top, rh, gap] = [78, 62, 9];
  const h = L.on.length * (rh + gap) - gap;
  const mid = (i) => top + i * (rh + gap) + rh / 2;
  const [sw, mx, mw, x] = [164, 232, 124, 398];
  // the source, with the arch
  b += box(C, M, top, sw, h, { r: 18 });
  const arch = stones(M + sw / 2 - 128 * 0.56, top + 14, 0.56);
  b += arch.d.map((d, i) => `<path d="${d}" fill="${i === 6 ? C.key : C.stone}"/>`).join('');
  b += text(M + sw / 2, top + 178, L.source[0], { ...T, fill: C.text, anchor: 'middle', max: sw - 20 });
  b += lines(M + sw / 2, top + 202, L.source[1], { ...N, fill: C.muted, max: sw - 32, most: 6, anchor: 'middle' }).body;
  // what is made of it, and where it goes
  const goes = [[0], [1, 2, 3], [4]];
  L.made.forEach(([name, what], i) => {
    const y = mid(goes[i][0] + (goes[i].length - 1) / 2);
    b += way(C, `M${M + sw + 9} ${y}H${mx - 10}`);
    b += box(C, mx, y - 29, mw, 58, { fill: C.ground, edge: C.line });
    b += text(mx + mw / 2, y - 3, name, { ...T, fill: C.accent, anchor: 'middle', max: mw - 14 }) + text(mx + mw / 2, y + 17, what, { ...N, fill: C.muted, anchor: 'middle', max: mw - 14 });
    const from = mx + mw + 8;
    const to = x - 11;
    for (const g of goes[i]) { // straight, or up and down with round corners
      const turn = Math.sign(mid(g) - y) * 7;
      b += way(C, turn ? `M${from} ${y}h2q7 0 7 ${turn}V${mid(g) - turn}q0 ${turn} 7 ${turn}H${to}` : `M${from} ${y}H${to}`);
    }
  });
  L.on.forEach(([sign, name, what], i) => {
    const y = top + i * (rh + gap);
    const own = sign === 'sparkle';
    b += box(C, x, y, W - M - x, rh, own ? { fill: C.aiSoft, edge: C.aiEdge } : {});
    b += icon(sign, x + 14, y + 18, 26, own ? C.ai : C.accent);
    b += text(x + 53, y + 26, name, { ...T, fill: C.text, max: W - M - x - 65 }) + text(x + 53, y + 47, what, { ...N, fill: C.muted, max: W - M - x - 65 });
  });
  const y = top + h + 34;
  b += `<path d="M${M + 2} ${y - 14}h18l-9 17z" fill="${C.key}"/>` + text(M + 32, y + 1, L.same, { ...T, fill: C.text, max: W - 2 * M - 32 });
  return { w: W, h: y + M, title: L.title.join(' '), desc: L.desc, body: b };
}

// ---------- 5. the modules, for who changes the code ----------
const countries = () => src('taxonomy.js').COUNTRIES.length || Object.keys(src('taxonomy.js').COUNTRIES).length;
const languages = () => src('i18n.js').LANGS.length;
const MODULES = {
  en: {
    title: ['The modules,', 'around a pure core'],
    page: ['In the page', 'what a person sees and keeps'],
    parts: [['list', 'editor.js', 'screens, steps, live preview'], ['store', 'store.js', 'the archive on the device'], ['phone', 'phone.js', 'the phone and the computer'], ['map', 'maps.js', 'maps and base layers']],
    core: ['The core', 'no page and no network: the same results in the app and in Node.js'],
    ask: [['report.js', 'the A4 pages'], ['review.js', 'the checks and the quality'], ['method.js', 'the facts of the method']], engine: ['engine.js', 'the value and its interval'],
    base: [['taxonomy.js', (n) => `types, purposes, ${n.countries} countries`], ['i18n.js', (n) => `numbers, dates, ${n.languages} languages`]],
    ai: [['assistant.js', 'the AI in the app'], ['valesta-mcp.js', 'the MCP server']], tools: ['aitools.js', 'the tools that an AI uses'],
    desc: 'On the left, what is in the page: editor.js with the screens, the steps and the live preview; store.js, the archive on the device; phone.js, the phone and the computer; maps.js. They ask the core, on the right, that has no page and no network: report.js, review.js and method.js ask engine.js, that computes the value from the valuation alone; taxonomy.js has the types and the countries, i18n.js the numbers and the dates. Below: the assistant in the app and the MCP server use the same tools, aitools.js, that ask the core too.',
  },
  it: {
    title: ['I moduli,', 'attorno a un nucleo puro'],
    page: ['Nella pagina', 'ciò che la persona vede e conserva'],
    parts: [['list', 'editor.js', 'schermate, passi, anteprima'], ['store', 'store.js', 'l’archivio sul dispositivo'], ['phone', 'phone.js', 'il telefono e il computer'], ['map', 'maps.js', 'mappe e sfondi']],
    core: ['Il nucleo', 'senza pagina e senza rete: gli stessi risultati nell’app e in Node.js'],
    ask: [['report.js', 'le pagine A4'], ['review.js', 'i controlli e la qualità'], ['method.js', 'i fatti del metodo']], engine: ['engine.js', 'il valore e il suo intervallo'],
    base: [['taxonomy.js', (n) => `tipi, scopi, ${n.countries} paesi`], ['i18n.js', (n) => `numeri, date, ${n.languages} lingue`]],
    ai: [['assistant.js', 'l’IA nell’app'], ['valesta-mcp.js', 'il server MCP']], tools: ['aitools.js', 'gli strumenti di un’IA'],
    desc: 'A sinistra ciò che sta nella pagina: editor.js con le schermate, i passi e l’anteprima; store.js, l’archivio sul dispositivo; phone.js, il telefono e il computer; maps.js. Chiedono al nucleo, a destra, che non ha pagina né rete: report.js, review.js e method.js chiedono a engine.js, che calcola il valore dalla sola valutazione; taxonomy.js ha i tipi e i paesi, i18n.js i numeri e le date. Sotto: l’assistente nell’app e il server MCP usano gli stessi strumenti, aitools.js, che chiedono anch’essi al nucleo.',
  },
};
function modules(C, lang) {
  const L = MODULES[lang];
  const n = { countries: countries(), languages: languages() };
  let b = title(C, M, 52, L.title);
  const [top, pw, rh, gap] = [78, 252, 52, 8];
  const x = M + pw + 50;
  const cw = W - M - x;
  const from = top + 92; // the first row
  const rows = L.ask.length + 1 + L.base.length;
  const h = 92 + rows * (rh + gap) + 8 + 10;
  // the page
  b += box(C, M, top, pw, h, { r: 18 });
  b += text(M + 20, top + 33, L.page[0], { ...T, fill: C.accent, max: pw - 36 }) + lines(M + 20, top + 55, L.page[1], { ...N, fill: C.muted, max: pw - 36, most: 2 }).body;
  const step = (h - 92 - 16) / L.parts.length;
  L.parts.forEach(([sign, name, what], i) => {
    const y = from + i * step;
    b += icon(sign, M + 19, y + 11, 26, C.accent);
    b += text(M + 58, y + 20, name, { ...T, fill: C.text, max: pw - 72 }) + lines(M + 58, y + 41, what, { ...N, fill: C.muted, max: pw - 72, most: 2 }).body;
  });
  b += way(C, `M${M + pw + 9} ${top + h / 2}H${x - 11}`, { ink: C.accent, head: 'arrow-accent' });
  // the core
  b += box(C, x, top, cw, h, { fill: C.okSoft, edge: C.ok, stroke: 2, r: 18 });
  b += text(x + 18, top + 33, L.core[0], { ...T, fill: C.text, max: cw - 36 }) + lines(x + 18, top + 55, L.core[1], { ...N, fill: C.soft, max: cw - 32, most: 2 }).body;
  const rw = cw - 14 - 44;
  const at = (i) => from + i * (rh + gap) + (i > 3 ? 8 : 0);
  const row = (i, [name, what], o = {}) => {
    b += box(C, x + 14, at(i), o.w || rw, rh, { fill: o.fill || C.ground, edge: o.fill || C.ground });
    b += text(x + 28 + (o.in || 0), at(i) + 22, name, { ...T, fill: o.ink || C.text, max: (o.w || rw) - 28 - (o.in || 0) });
    b += text(x + 28 + (o.in || 0), at(i) + 42, typeof what === 'function' ? what(n) : what, { ...N, fill: o.ink || C.muted, max: (o.w || rw) - 20 - (o.in || 0) });
  };
  L.ask.forEach((r, i) => row(i, r));
  row(3, L.engine, { fill: C.stone, ink: C.onStone, w: rw });
  L.base.forEach((r, i) => row(4 + i, r));
  // each of the three asks the engine
  const rail = x + 14 + rw + 20;
  const end = at(3) + rh / 2;
  L.ask.forEach((r, i) => { b += way(C, `M${x + 14 + rw + 6} ${at(i) + rh / 2}H${rail - 7}q7 0 7 7V${end - 7}`, { ink: C.ok, plain: true }); });
  b += way(C, `M${rail} ${end - 7}q0 7 -7 7H${x + 14 + rw + 7}`, { ink: C.ok, head: 'arrow-ok' });
  // the AI
  const y = top + h + 40;
  const [aw, ah, ag] = [178, 62, 12];
  const tx = W - M - 200;
  b += box(C, M, y, 2 * aw + ag, ah, { fill: C.aiSoft, edge: C.aiEdge }) + `<path d="M${M + aw + ag / 2} ${y + 14}V${y + ah - 14}" stroke="${C.aiEdge}" stroke-width="1.5"/>`;
  L.ai.forEach(([name, what], i) => {
    const ax = M + i * (aw + ag);
    b += text(ax + 16, y + 26, name, { ...T, fill: C.text, max: aw - 24 }) + text(ax + 16, y + 47, what, { ...N, fill: C.muted, max: aw - 24 });
  });
  b += way(C, `M${M + 2 * aw + ag + 9} ${y + ah / 2}H${tx - 11}`, { ink: C.ai, head: 'arrow-ai' });
  b += box(C, tx, y, 200, ah, { fill: C.aiSoft, edge: C.aiEdge });
  b += text(tx + 16, y + 26, L.tools[0], { ...T, fill: C.text, max: 176 }) + text(tx + 16, y + 47, L.tools[1], { ...N, fill: C.muted, max: 176 });
  b += way(C, `M${tx + 100} ${y - 9}V${top + h + 11}`, { ink: C.ai, head: 'arrow-ai' });
  return { w: W, h: y + ah + M, title: L.title.join(' '), desc: L.desc, body: b };
}

// ---------- 6. from a key to the page, for who changes the code ----------
// The pauses are the ones of the code.
const pauses = () => {
  const code = fs.readFileSync(path.join(__dirname, '..', '..', 'src', 'js', 'editor.js'), 'utf8');
  const [page, number, save] = [/const PAUSE = (\d+);/, /const NUMBER_PAUSE = (\d+);/, /scheduleSave = debounce\(saveNow, (\d+)\)/].map((r) => `${Number(r.exec(code)[1]) / 1000} s`);
  return { page, number, save };
};
const COMPUTE = {
  en: {
    title: ['From a key', 'to the page'],
    steps: [['pen', 'at once', 'editor.js', 'puts it in the valuation, one object: the state'], ['target', (p) => `after ${p.page}`, 'engine.js', 'computes the result from the state alone'],
      ['file', '', 'report.js', 'draws the A4 pages from state and result'], ['store', (p) => `after ${p.save}`, 'store.js', 'saves the valuation on the device, in IndexedDB']],
    note: (p) => `A number waits ${p.number}, or until its field is left: half of a number is not a number yet.`,
    desc: (p) => `At once, editor.js puts what is typed in the valuation, that is one object, the state. After ${p.page} without a key, engine.js computes the result from the state alone, and report.js draws the A4 pages from the state and the result. After ${p.save}, store.js saves the valuation on the device, in IndexedDB. A number waits ${p.number}, or until its field is left.`,
  },
};
function compute(C, lang) {
  const L = COMPUTE[lang];
  const p = pauses();
  let b = title(C, M, 52, L.title);
  const [top, rh, gap, tw] = [80, 66, 12, 128];
  const rail = M + tw;
  const x = rail + 30;
  const mid = (i) => top + i * (rh + gap) + rh / 2;
  b += `<path d="M${rail} ${mid(0)}V${mid(L.steps.length - 1)}" stroke="${C.line}" stroke-width="2"/>`;
  L.steps.forEach(([sign, when, name, what], i) => {
    const y = top + i * (rh + gap);
    const said = typeof when === 'function' ? when(p) : when;
    if (said) b += text(rail - 20, mid(i) + 6, said, { ...T, fill: C.accent, anchor: 'end', max: tw - 20 });
    b += `<circle cx="${rail}" cy="${mid(i)}" r="${said ? 7 : 4.5}" fill="${said ? C.accent : C.line}"/>`;
    const own = name === 'engine.js';
    b += box(C, x, y, W - M - x, rh, own ? { fill: C.stone, edge: C.stone } : {});
    b += icon(sign, x + 16, y + 20, 26, own ? C.onStone : C.accent);
    b += text(x + 58, y + 27, name, { ...T, fill: own ? C.onStone : C.text, max: W - M - x - 74 }) + text(x + 58, y + 49, what, { ...N, fill: own ? C.onStone : C.muted, max: W - M - x - 66 });
  });
  const y = top + L.steps.length * (rh + gap) - gap + 34;
  b += `<path d="M${M + 2} ${y - 14}h18l-9 17z" fill="${C.key}"/>`;
  const note = lines(M + 32, y + 1, L.note(p), { ...N, fill: C.soft, max: W - 2 * M - 32, most: 2 });
  b += note.body;
  return { w: W, h: y + note.height - 20 + M, title: L.title.join(' '), desc: L.desc(p), body: b };
}

// ---------- 7. the phone and the computer, for who changes the code ----------
const LINK = {
  en: {
    title: ['The phone', 'and the computer'],
    code: 'QR code',
    ends: [['phone', 'The phone', 'the app, or its own browser'], ['link', 'hub.js', 'a small server on your network'], ['laptop', 'The window', 'link.js, with the valuations']],
    windows: 'Valesta for Windows',
    steps: [['The key goes from the screen to the camera', 'It is only in the QR code, never on the network.'],
      ['Every message is sealed', 'With AES-256-GCM, in sealed.js: hub.js passes it on and cannot read it.'],
      ['Only the changes travel', 'sync.js joins the two sides: the newer value stays, and the computer keeps a copy of its version.']],
    note: 'No account, no cable and no server on the internet.',
    desc: 'On the left the phone, with the app or with the page in its browser. On the right Valesta for Windows: hub.js, a small server on the local network, and the window, where link.js works on the valuations. First: the window shows a QR code with the address and the key, and the phone reads it with its camera; the key is never on the network. Second: every message is sealed with AES-256-GCM, in sealed.js; hub.js passes it on and cannot read it. Third: each side sends only its changes, and sync.js joins them; the newer value stays, and the computer keeps a copy of its version. There is no account, no cable and no server on the internet.',
  },
};
function link(C, lang) {
  const L = LINK[lang];
  let b = title(C, M, 52, L.title);
  const [top, w, h, pad] = [166, 150, 132, 14];
  const at = [M, W - M - pad - 2 * w - 74, W - M - pad - w];
  const mid = at.map((x) => x + w / 2);
  // Valesta for Windows holds the server and the window
  b += box(C, at[1] - pad, top - pad, W - M - at[1] + pad, h + pad + 38, { fill: C.ground, edge: C.line, r: 18 });
  b += text((at[1] + at[2] + w) / 2, top + h + 25, L.windows, { ...N, fill: C.muted, anchor: 'middle' });
  // the key: from the screen to the camera, over the network and not in it
  b += way(C, `M${mid[2]} ${top - 6}V114q0 -10 -10 -10H${mid[0] + 10}q-10 0 -10 10V${top - 11}`, { ink: C.accent, head: 'arrow-accent' });
  b += dot(C, W / 2, 104, '1') + text(W / 2 + 22, 96, L.code, { ...T, fill: C.accent });
  L.ends.forEach(([sign, name, what], i) => {
    const own = i !== 1;
    b += box(C, at[i], top, w, h, own ? { fill: C.okSoft, edge: C.ok, stroke: 2 } : {});
    b += icon(sign, at[i] + 15, top + 16, 30, own ? C.ok : C.muted);
    if (own) b += dot(C, at[i] + w - 28, top + 31, '3');
    b += text(at[i] + 16, top + 73, name, { ...T, fill: C.text, max: w - 28 });
    b += lines(at[i] + 16, top + 94, what, { ...N, fill: own ? C.soft : C.muted, max: w - 28, most: 3 }).body;
  });
  for (const [a, z] of [[at[0] + w, at[1] - pad], [at[1] + w, at[2]]]) {
    b += way(C, `M${a + 10} ${top + h / 2 + 14}H${z - 10}`, { ink: C.ok, head: 'arrow-ok', both: true });
    b += dot(C, (a + z) / 2, top + h / 2 - 12, '2');
  }
  let y = top + h + 38 + 38;
  L.steps.forEach(([name, what], i) => {
    b += dot(C, M + 14, y, String(i + 1)) + text(M + 42, y + 6, name, { ...T, fill: C.text, max: W - 2 * M - 42 });
    const said = lines(M + 42, y + 28, what, { ...N, fill: C.muted, max: W - 2 * M - 42, most: 2 });
    b += said.body;
    y += 28 + said.height + 16;
  });
  y += 4;
  b += `<path d="M${M + 5} ${y - 9}h18l-9 17z" fill="${C.key}"/>` + text(M + 42, y + 6, L.note, { ...T, fill: C.text, max: W - 2 * M - 42 });
  return { w: W, h: y + 6 + M, title: L.title.join(' '), desc: L.desc, body: b };
}

// Who asks whom in these drawings: tests/drawings.test.js looks for it in the code.
const links = {
  modules: [['editor.js', 'store.js'], ['editor.js', 'phone.js'], ['editor.js', 'maps.js'], ['editor.js', 'engine.js'], ['editor.js', 'report.js'], ['report.js', 'engine.js'], ['review.js', 'engine.js'], ['method.js', 'engine.js'],
    ['assistant.js', 'aitools.js'], ['valesta-mcp.js', 'aitools.js'], ['aitools.js', 'engine.js']],
  compute: [['editor.js', 'engine.js'], ['editor.js', 'report.js'], ['editor.js', 'store.js']],
  link: [['phone.js', 'link.js'], ['link.js', 'sync.js'], ['link.js', 'sealed.js']],
  core: ['review.js', 'method.js', 'engine.js', 'taxonomy.js', 'i18n.js'],
};

const both = ['en', 'it'];
const drawings = {
  method: { langs: both, draw: method }, ai: { langs: both, draw: ai }, privacy: { langs: both, draw: privacy }, platforms: { langs: both, draw: platforms },
  modules: { langs: both, draw: modules }, compute: { langs: ['en'], draw: compute }, link: { langs: ['en'], draw: link },
};
module.exports = { drawings, links, W, M };
