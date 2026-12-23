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
/* AIPaste — "Prepare with your AI": the data of a valuation through any chat, by copy and paste, without a key and without a
 * connection. prompt() writes the instruction that the person copies; read() finds the data in the answer that comes back, however
 * the chat wrapped it; apply() writes them in the valuation with the tools of the assistant (aitools.js), so with the same rules.
 * Pure, no DOM: the window is pastebox.js. */
(function (root, factory) {
  const mod = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = mod;
  else root.AIPaste = mod;
})(typeof self !== 'undefined' ? self : this, function (root) {
  'use strict';
  const G = typeof self !== 'undefined' ? self : typeof global !== 'undefined' ? global : root;
  const req = (name, path) => G[name] || (typeof require === 'function' ? (G[name] = require(path)) : null);
  const MCA = () => req('MCA', './engine.js');
  const I18N = () => req('I18N', './i18n.js');
  const AppCore = () => req('AppCore', './appcore.js');
  const Taxonomy = () => req('Taxonomy', './taxonomy.js');
  const AITools = () => req('AITools', './aitools.js');
  const MAX = 300000; // characters of an answer
  const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

  // ---------- reading JSON as chats write it ----------
  /* One value of the text s from the place `at`. Valid JSON is read as JSON.parse reads it. More is allowed: other quotes, quotes
   * inside a text without the backslash, commas too many, comments, names without quotes, new lines in a text, True and None, a unit
   * after a number, dots between the thousands. A text that ends too early gives what is complete, with cut: true. */
  const CLOSE = { '"': '"', '“': '”“"', '”': '”"', '„': '“”"', '«': '»', "'": "'", '‘': '’\'', '’': '’\'' };
  const AFTER = /\s*(?:$|[}\]:]|\/[/*]|,\s*(?:$|["“”„«'‘’{}[\]]|\/[/*]|-?\d|(?:true|false|null)\b|[\w$.-]+\s*:))/iy; // what follows the end of a text
  const ESC = { n: '\n', r: '\r', t: '\t', b: '\b', f: '\f' };
  const NEVER = ['__proto__', 'constructor', 'prototype'];
  const PLACE = /(^|\.)(lat|lon)$/;
  function loose(s, at) {
    let i = at || 0;
    let cut = false;
    const has = (re, from) => { re.lastIndex = from; return re.exec(s); };
    const fail = () => { throw new SyntaxError(`unexpected text at ${i}`); };
    const over = () => { if (i < s.length) return false; cut = true; return true; };
    function space() {
      for (;;) {
        i += has(/\s*/y, i)[0].length;
        if (s.startsWith('//', i)) i += has(/[^\n]*/y, i)[0].length;
        else if (s.startsWith('/*', i)) { const e = s.indexOf('*/', i + 2); i = e < 0 ? s.length : e + 2; } else return;
      }
    }
    function text() {
      const close = CLOSE[s[i]];
      let out = '';
      for (i += 1; !over(); i++) {
        const c = s[i];
        if (c === '\\') {
          const e = s[i + 1];
          const u = e === 'u' && has(/[0-9a-f]{4}/iy, i + 2);
          if (u) { out += String.fromCharCode(parseInt(u[0], 16)); i += 5; } else if (e !== undefined) { out += ESC[e] || e; i += 1; }
        } else if (close.includes(c) && has(AFTER, i + 1)) { i += 1; return out; } else if (c === '\n' || c === '\r') { i += has(/\s*/y, i)[0].length - 1; out += ' '; } else out += c;
      }
      return out;
    }
    // A number, a word or a text without quotes. In an object (key) a comma between digits is not the end of the value.
    function plain(key) {
      const n = has(key === undefined ? /-?\d+(?:\.\d+)*(?:e[+-]?\d+)?/iy : /-?\d+(?:[.,'’]\d+)*(?:e[+-]?\d+)?/iy, i);
      const w = n || has(/[^\s,:{}[\]"]+(?:[ \t]+[^\s,:{}[\]"]+)*/y, i);
      if (!w) fail();
      i += w[0].length;
      const rest = n ? has(/[^,}\]\n"]*/y, i)[0] : '';
      i += rest.length;
      if (over()) return null;
      if (!n) { const x = w[0].toLowerCase(); return x === 'true' ? true : x === 'false' ? false : /^(null|none|undefined|nan)$/.test(x) ? null : w[0]; }
      const thousands = key !== undefined && !PLACE.test(key) && /^-?\d{1,3}(\.\d{3})+$/.test(n[0]);
      return rest.trim() || thousands || !/^-?\d+(\.\d+)?(e[+-]?\d+)?$/i.test(n[0]) ? n[0] + rest.trimEnd() : Number(n[0]);
    }
    const quote = () => CLOSE[s[i]] !== undefined;
    function value(key) {
      space();
      if (over()) return null;
      return s[i] === '{' ? object() : s[i] === '[' ? list() : quote() ? text() : plain(key);
    }
    const next = () => { do { space(); } while (s[i] === ',' && ++i); };
    function object() {
      const o = {};
      for (i += 1; ;) {
        next();
        if (over()) return o;
        if (s[i] === '}') { i += 1; return o; }
        let k;
        if (quote()) k = text(); else { const b = has(/[\p{L}_$][\p{L}\p{N}_$.-]*/yu, i); if (!b) fail(); k = b[0]; i += k.length; }
        if (cut) return o;
        space();
        if (over()) return o;
        if (s[i] !== ':') fail();
        i += 1;
        const v = value(k);
        if (!NEVER.includes(k) && (!cut || (v && typeof v === 'object'))) o[k] = v;
        if (cut) return o;
      }
    }
    function list() {
      const a = [];
      for (i += 1; ;) {
        next();
        if (over()) return a;
        if (s[i] === ']') { i += 1; return a; }
        const v = value();
        if (cut) return a; // the last one is not complete
        a.push(v);
      }
    }
    const v = value();
    return { value: v, end: i, cut };
  }

  // ---------- the answer ----------
  // Words for "nobody said it": the instruction asks to leave the entry out, some chats fill it in.
  const UNSAID = /^(<.*>|n[./]?\s?[adps]\.?|[-–—?.…\s]+|null|none|undefined|unknown|sconosciut[oa]|desconocid[oa]|inconnue?|unbekannt|(non|not|no|nicht|pas|niet|nie|não|nu|ikke|inte|не)\s.{0,24}(indic|specif|dichiar|dispon|not[oa]\b|stated|available|provided|known|given|angegeben|bekannt|verfügbar|précis|indiqu|opgegeven|bekend|podan|znan|inform|oplyst|angitt|angiven|указан|извест).{0,24})$/is;
  const said = (v) => v !== undefined && v !== null && (typeof v === 'number' ? isFinite(v) : typeof v !== 'string' || (v.trim() !== '' && !UNSAID.test(v.trim())));
  const kept = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => said(v)));
  function flat(o, before, out) {
    Object.entries(o).forEach(([k, v]) => { if (isObj(v)) flat(v, `${before}${k}.`, out); else if (said(v)) out[before + k] = v; });
    return out;
  }
  const arr = (v) => (Array.isArray(v) ? v : v === undefined || v === null || v === '' ? [] : [v]);
  const PARTS = ['fields', 'subject', 'meta', 'rooms', 'comparables', 'missing', 'assistant', 'valesta'];
  // Takes the data out of one object of the text; false when it has none.
  function take(v, out, deep) {
    if (Array.isArray(v)) return v.map((x) => take(x, out, deep)).some(Boolean);
    if (!isObj(v)) return false;
    if ('price' in v && !('fields' in v)) { out.comparables.push(kept(v)); return true; }
    if (!PARTS.some((k) => k in v)) return deep < 2 && Object.values(v).map((x) => take(x, out, deep + 1)).some(Boolean);
    if (isObj(v.fields)) flat(v.fields, '', out.fields);
    ['subject', 'meta'].forEach((k) => { if (isObj(v[k])) flat(v[k], `${k}.`, out.fields); });
    arr(v.rooms).filter(isObj).map(kept).forEach((r) => { if (said(r.name)) out.rooms.push(r); });
    arr(v.comparables).filter(isObj).map(kept).forEach((c) => { if (Object.keys(c).length) out.comparables.push(c); });
    arr(v.missing).filter((x) => typeof x === 'string' && said(x)).forEach((x) => out.missing.push(x.trim().slice(0, 300)));
    if (typeof v.assistant === 'string' && said(v.assistant)) out.assistant = v.assistant.trim().slice(0, 60);
    return isObj(v.valesta) ? take(v.valesta, out, deep + 1) || true : true;
  }
  // { fields, rooms, comparables, missing, assistant, cut }, or { error }: empty, long, prompt (the instruction itself), none.
  function read(text) {
    const s = String(text === null || text === undefined ? '' : text).replace(/[\u200b\u200e\u200f\u2060\ufeff]/g, '').replace(/\u00a0/g, ' ');
    if (!s.trim()) return { error: 'empty' };
    if (s.length > MAX) return { error: 'long' };
    const out = { fields: {}, rooms: [], comparables: [], missing: [], assistant: '', cut: false };
    for (let i = s.indexOf('{'), n = 0; i >= 0 && n < 400; n++) {
      let end = i + 1;
      try {
        const r = loose(s, i);
        if (take(r.value, out, 0)) { end = Math.max(r.end, end); out.cut = out.cut || r.cut; }
      } catch (e) { /* words between braces */ }
      i = s.indexOf('{', end);
    }
    if (Object.keys(out.fields).length || out.rooms.length || out.comparables.length) return out;
    return { error: /"assistant"\s*:\s*"</.test(s) ? 'prompt' : 'none' };
  }

  // ---------- the data in the valuation ----------
  const TYPE = 'subject.propertyType.code';
  const META = ['country', 'purposeCode', 'visitDate', 'valuationDate', 'client.name'];
  // Coordinates and corrections written by a chat are guesses; which comparables count is decided by the person.
  const SHUT = ['id', 'include', 'excludeReason', 'negotiation', 'lat', 'lon', 'approxLocation', 'locationDesc'];
  const COUNTED = ['areaBuilt', 'areaBuiltCommon', 'areaUseful', 'price', 'yearBuilt', 'bedrooms', 'bathrooms', 'energyKwh', 'communityFee', 'terraceM2', 'galleryM2', 'gardenM2', 'neighbours'];
  const zero = (name, v) => COUNTED.includes(name) && AppCore().parseNum(v) === 0;
  // The path of the app for a name of the answer; null when an answer does not write it.
  function pathOf(name) {
    const x = String(name).trim();
    if (/^(subject\.)?(type|property_?type)(\.(code|description))?$/i.test(x)) return TYPE;
    const [, part, rest] = /^(?:(subject|meta)\.)?(.+)$/.exec(x);
    if (part !== 'subject' && META.includes(rest)) return `meta.${rest}`;
    const own = part === 'meta' || /\./.test(rest) ? null : AITools().nameFor('subject', rest);
    return own && !SHUT.includes(own) && !/^(rooms|pois|propertyType|type|cadastralUse)$/.test(own) ? `subject.${own}` : null;
  }
  const fold = (v) => String(v).trim().toLowerCase();
  function codeFor(path, v, lang) {
    if (path === TYPE) { const c = AITools().codeOf(TYPE, v); return c.v || (Taxonomy().classifyType(v) || {}).code || v; }
    if (path === 'meta.country') { const c = Taxonomy().COUNTRIES.find((x) => [lang, 'en', 'es', 'it'].some((l) => fold(Taxonomy().countryName(x.code, l)) === fold(v))); return c ? c.code : v; }
    return v;
  }
  /* Writes the data that read() found. env: { state, lang (of the texts) }. Gives what happened: fields (paths written), refused
   * ({ path, value }, in the order of the answer), rooms (how many), added, updated and incomplete (ids of the comparables). */
  async function apply(data, env) {
    const { state } = env;
    const lang = I18N().norm(env.lang || state.meta.reportLang);
    const e = { state, lang };
    const out = { fields: [], refused: [], rooms: 0, added: [], updated: [], incomplete: [] };
    const asked = Object.entries(data.fields).map(([name, value]) => ({ name, value, path: pathOf(name) })).filter((x) => !(x.path && zero(x.path.split('.')[1], x.value)));
    const updates = [];
    asked.forEach((x) => { if (x.path && !updates.some((u) => u.path === x.path)) updates.push({ path: x.path, value: codeFor(x.path, x.value, lang) }); });
    if (updates.length) {
      const { result } = await AITools().execute('update_fields', { updates }, e);
      out.fields = result.applied;
      asked.forEach((x) => { x.bad = result.rejected.some((r) => r.path === x.path); });
    }
    asked.filter((x) => !x.path || x.bad).forEach((x) => out.refused.push({ path: x.path || x.name, value: x.value }));
    out.rooms = rooms(state, data.rooms, lang);
    for (let i = 0; i < data.comparables.length; i++) await listing(data.comparables[i], i, e, out);
    return out;
  }
  // The rooms that are there stay, with their photos and measures: the answer adds the others and corrects the areas.
  function rooms(state, list, lang) {
    if (!list.length) return 0;
    const all = (state.subject.rooms = state.subject.rooms || []);
    const left = all.slice();
    list.forEach((r) => {
      const m2 = AppCore().parseNum(r.m2) || null;
      const at = left.findIndex((x) => fold(I18N().loc(x.name, lang)) === fold(r.name));
      const old = at < 0 ? null : left.splice(at, 1)[0];
      if (!old) all.push({ id: AppCore().newId('r'), name: { [lang]: String(r.name).trim() }, m2 });
      else if (m2 && m2 !== old.m2) { old.m2 = m2; delete old.l; delete old.w; }
    });
    return list.length;
  }
  async function listing(raw, i, e, out) {
    const c = {};
    const bad = (k, value) => out.refused.push({ path: `comparables.${i}.${k}`, value });
    Object.entries(raw).forEach(([k, v]) => {
      const name = AITools().nameFor('comparable', k);
      if (!name || SHUT.includes(name) || /^rating/.test(name)) bad(k, v); else if (!zero(name, v) && !(name in c)) c[name] = v;
    });
    if (!Object.keys(c).some((k) => ['price', 'areaBuilt', 'areaUseful', 'address', 'url'].includes(k))) return;
    if ('price' in c) c.price = AppCore().parseNum(c.price, true);
    const { result } = await AITools().execute('add_comparable', { comparable: c }, e);
    (result.ignored || []).forEach((x) => bad(x.field, c[x.field]));
    (result.updated ? out.updated : out.added).push(result.id);
    if (!result.valid) out.incomplete.push(result.id);
  }

  // ---------- the instruction ----------
  /* What the person copies: what is needed, in which form, with the codes of the app. o: { state, t (texts of the interface), lang,
   * today }. Every value of the form is a <…> to replace, so the instruction is never taken for an answer. */
  function prompt(o) {
    const { t, lang } = o;
    const { country, reportLang } = o.state.meta;
    const eq = t('eq');
    const c = Taxonomy().country(country) || {};
    const label = (l) => (typeof l === 'string' ? l : l[lang] || G.UI_I18N && G.UI_I18N.text && G.UI_I18N.text(l, lang) || l.en);
    const codes = (map) => Object.keys(map).map((k) => `${k} = ${label(map[k])}`).join(' | ');
    const orient = Object.entries(t('orient')).filter(([k]) => k && k !== 'TODAS').map(([k, v]) => (v ? `${k} = ${v}` : k)).join(' | ');
    const yes = (l) => `${l}: true | false`;
    const m2 = (l) => `${l}, m²`;
    const day = (l) => `${l}, YYYY-MM-DD`;
    const home = (features) => ({ floor: `${t('floor')}, 0 = ${t('floorsGround')}`, elevator: yes(eq.elevator), yearBuilt: t('year'), condition: codes(MCA().CONDITIONS), bedrooms: t('bedrooms'), bathrooms: t('bathrooms'),
      orientation: orient, terraceM2: m2(t('terrace')), energyCert: `${t('energy')}, A–G`, energyKwh: `${t('consumption')}, kWh/m²`, communityFee: `${t('fees')}, ${c.currency}/${t('pbMonth')}`,
      ...Object.fromEntries(features.map(([k, l]) => [k, yes(l)])) });
    const same = ['ac', 'heating', 'garden', 'pool'].map((k) => [k, eq[k]]);
    const line = (path, what) => `"${path}": "<${String(what).replace(/"/g, "'")}>"`;
    const lines = (map, before) => Object.entries(map).map(([k, v]) => line(before + k, v));
    const others = Taxonomy().COUNTRIES.map((x) => x.code).filter((x) => x !== country).join(', ');
    const fields = [line('meta.country', `${country}; ${t('pbElse')}: ${others}`), line(TYPE, Taxonomy().TYPES.map((x) => x.code).join(' | '))].concat(
      lines({ address: t('address'), municipality: t('town'), zone: t('zone'), areaBuilt: m2(c.area || t('qkArea')), ...home([['parking', eq.parking], ['storage', eq.storage]].concat(same)) }, 'subject.'),
      [line('meta.visitDate', day(t('visitDate')))], lines({ environmentDesc: t('environmentDesc'), buildingDesc: t('pbBuilding'), notes: t('pbNotes') }, 'subject.'));
    const comp = lines({ price: `${t('price')}, ${c.currency}`, areaBuilt: m2(t('qkArea')), address: t('address'), municipality: t('town'), zone: t('zone'), ...home([['parking', t('parkingInc')], ['storage', t('storageInc')]].concat(same)),
      source: codes(MCA().SOURCES), sourceName: t('sourceName'), url: t('qkLink'), date: day(t('pbDate')), description: t('pbOne') }, '');
    let tongue = reportLang;
    try { tongue = new Intl.DisplayNames([lang], { type: 'language' }).of(reportLang); } catch (err) { /* the code says it */ }
    return `${t('pbAsk')(Taxonomy().countryName(country, lang), c.currency, o.today)}
${t('pbGive')}

${t('pbForm')}

{
  "valesta": 1,
  "assistant": "<${t('pbWho')}>",
  "fields": {
    ${fields.join(',\n    ')}
  },
  "rooms": [
    { "name": "<${t('pbRoom')}>", "m2": "<m²>" }
  ],
  "comparables": [
    {
      ${comp.join(',\n      ')}
    }
  ],
  "missing": ["<${t('pbMissing')}>"]
}

${t('pbRules')(tongue).map((x) => `- ${x}`).join('\n')}
`;
  }

  return { prompt, read, apply, loose, MAX };
});
