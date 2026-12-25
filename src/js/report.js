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
/* Report — builds the A4 pages of the valuation report in the chosen language.
 * Depends on the globals MCA, Charts, ASSETS, I18N, REPORT_I18N.
 */
(function (root, factory) {
  const mod = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = mod;
  else root.Report = mod;
})(typeof self !== 'undefined' ? self : this, function (root) {
  'use strict';
  const G = typeof self !== 'undefined' ? self : typeof global !== 'undefined' ? global : root;
  const req = (name, path) => G[name] || (typeof require === 'function' ? (G[name] = require(path)) : null);
  const MCA = () => G.MCA;
  const CH = () => G.Charts;
  const AS = () => G.ASSETS || { logo: '', maps: {} };
  const I = () => req('I18N', './i18n.js');
  const RI = () => req('REPORT_I18N', './report_i18n.js');
  const CK = () => req('Checks', './checks.js');
  const MP = () => req('Maps', './maps.js');
  const AR = () => req('AIReview', './aireview.js');
  const RF = () => req('References', './references.js');
  const MT = () => req('Method', './method.js');
  const SH = () => req('Sheet', './sheet.js');
  const CUR = () => I().sym();
  // ¤ in the report texts stands for the currency of the valuation (CHF 80, 80 € …).
  const withCurrency = (x) => I().withCurrency(x);
  const TX = () => req('Taxonomy', './taxonomy.js');
  const RM = () => req('Rooms', './rooms.js');

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  // The report reads a cleaned copy of the property and of each comparable: a number that is missing or not finite
  // becomes empty, and a plain-text field holding a list, an object or a boolean (a damaged file, an assistant) becomes
  // empty text, so the report never prints "null", "NaN", "Infinity" or "[object Object]".
  const NUM_KEYS = ['floor', 'yearBuilt', 'bedrooms', 'bathrooms', 'terraceM2', 'galleryM2', 'gardenM2', 'communityFee', 'neighbours', 'areaBuilt',
    'areaBuiltCommon', 'areaUseful', 'price', 'energyKwh', 'cadastralYear', 'cadastralPrivate', 'cadastralCommon', 'cadastralShare', 'lat', 'lon'];
  const TEXT_KEYS = ['id', 'address', 'floorDoor', 'postalCode', 'municipality', 'province', 'region', 'zone', 'cadastralRef', 'cadastralRefAlt',
    'cadastralParcel', 'cadastralAddress', 'condition', 'orientation', 'gas', 'electricity', 'energyCert', 'notes', 'source', 'sourceName', 'url',
    'date'];   // (excludeReason and the descriptions are localized texts, read with L())
  function cleanNum(v) {
    if (v == null || v === '' || typeof v === 'boolean' || typeof v === 'object') return null;
    const x = typeof v === 'number' ? v : Number(String(v).trim());
    return Number.isFinite(x) ? x : null;
  }
  const cleanText = (v) => (v == null || typeof v === 'object' || typeof v === 'boolean' || (typeof v === 'number' && !Number.isFinite(v)) ? '' : String(v));
  function cleanItem(o) {
    if (!o || typeof o !== 'object') return {};
    const out = Object.assign({}, o);
    NUM_KEYS.forEach((k) => { if (k in out) out[k] = cleanNum(out[k]); });
    TEXT_KEYS.forEach((k) => { if (k in out) out[k] = cleanText(out[k]); });
    return out;
  }
  const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
  const low = (s) => (s ? s.charAt(0).toLowerCase() + s.slice(1) : s);
  const inline = (p) => esc(p).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\n/g, '<br>');
  const paras = (s) => String(s || '').split(/\n\s*\n/).filter((p) => p.trim()).map((p) => `<p>${inline(p.trim())}</p>`).join('');
  const listItems = (s) => String(s || '').split(/\n/).map((x) => x.replace(/^\s*[-•·]\s*/, '').trim()).filter(Boolean);
  const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);

  // ---------- brand ----------
  const DEFAULT_BRAND = { name: 'Valesta', logoMode: 'text', logoLight: null, logoDark: null, primary: '#0E5A4E', accent: '#1A8A47', showBand: true, tagline: '' };
  const hex = (h, d) => (/^#[0-9a-f]{6}$/i.test(String(h || '')) ? String(h).toLowerCase() : d.toLowerCase());
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.substr(i, 2), 16));
  const toHex = (c) => '#' + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return toHex(x.map((v, i) => v + (y[i] - v) * t)); };
  function palette(brand) {
    const p = hex(brand.primary, DEFAULT_BRAND.primary);
    const a = hex(brand.accent, DEFAULT_BRAND.accent);
    return { brand: p, deep: mix(p, '#000000', 0.45), mid: mix(p, '#000000', 0.22), b50: mix(p, '#ffffff', 0.94), b100: mix(p, '#ffffff', 0.86),
      b200: mix(p, '#ffffff', 0.68), b300: mix(p, '#ffffff', 0.45), accent: a, a50: mix(a, '#ffffff', 0.9), a200: mix(a, '#ffffff', 0.6),
      duoDark: mix(p, '#000000', 0.62), duoLight: mix(p, '#ffffff', 0.08) };
  }
  function brandOf(state) { return Object.assign({}, DEFAULT_BRAND, (state && state.brand) || {}); }
  // ---------- design: fonts, text size, spacing, corners, cover, watermark, sections ----------
  const FONT_STACKS = {
    'Cormorant Garamond': "'Cormorant Garamond', 'Noto Sans SC', Georgia, 'Times New Roman', serif",
    Literata: "'Literata', 'Noto Sans SC', Georgia, 'Times New Roman', serif",
    Georgia: "Georgia, 'Noto Sans SC', 'Times New Roman', serif",
    Inter: "'Inter', 'Noto Sans SC', 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",
    'Open Sans': "'Open Sans', 'Noto Sans SC', 'Segoe UI', Roboto, Arial, sans-serif",
    Montserrat: "'Montserrat', 'Noto Sans SC', 'Segoe UI', Roboto, Arial, sans-serif",
    Figtree: "'Figtree', 'Inter', 'Noto Sans SC', 'Segoe UI', Roboto, Arial, sans-serif", // Inter: the Cyrillic letters, that Figtree has not
    Helvetica: "'Helvetica Neue', Helvetica, 'Noto Sans SC', Arial, sans-serif",
  };
  const EMBEDDED_FONTS = ['Cormorant Garamond', 'Literata', 'Inter', 'Open Sans', 'Montserrat', 'Figtree'];
  // Fonts used by projects saved before 2026-11-23, replaced by equivalents without a Reserved Font Name (OFL).
  const LEGACY_FONTS = { 'Playfair Display': 'Cormorant Garamond', Lora: 'Literata', 'Source Sans 3': 'Open Sans' };
  const SECTION_KEYS = ['summary', 'toc', 'letter', 'scope', 'location', 'description', 'surfaces', 'market', 'method', 'methodDetail', 'sample', 'cards',
    'homog', 'homogChart', 'result', 'sensitivity', 'uncertainty', 'photos', 'hypotheses', 'sources', 'certification', 'annexes', 'glossary'];
  const DENSITY = { compact: { sp: 0.8, lh: 1.42 }, normal: { sp: 1, lh: 1.5 }, airy: { sp: 1.2, lh: 1.6 } };
  const RADIUS = { square: 0, rounded: 1, soft: 1.8 };
  // Height of the logo in the page headers (mm); the brand band and the stamp follow in proportion.
  const HEADER_LOGO = { S: 5, M: 7, L: 9 };
  // Cover gallery. Photo covers use the custom cover image, then the photo marked as cover, then the map.
  // Four covers. Older styles are shown with the closest one: photo for full-page and editorial, pattern for gradient,
  // solid colour and architectural (grid).
  const COVER_STYLES = ['map', 'photo', 'pattern', 'minimal'];
  const LEGACY_COVERS = { fullbleed: 'photo', editorial: 'photo', gradient: 'pattern', solid: 'pattern', blueprint: 'pattern' };
  const SAFE_IMG = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/;
  const WATERMARKS = ['', 'draft', 'confidential', 'custom'];
  const DEFAULT_DESIGN = { preset: 'full', fontHead: 'Cormorant Garamond', fontBody: 'Inter', textScale: 1, density: 'normal', radius: 'rounded',
    ink: '#1A2229', coverStyle: 'map', coverImage: null, headerLogo: 'M', autoFit: true, watermark: '', watermarkText: '', footerNote: '', pageNumbers: true,
    sections: SECTION_KEYS.reduce((o, k) => { o[k] = true; return o; }, {}) };
  // Report models: which blocks each audience gets (missing keys = shown). A model sets the sections when the user
  // picks it; the name only marks the button. "complete" and "technical" (1.0.0) open as "full".
  const PRESETS = {
    client: { toc: false, scope: false, surfaces: false, methodDetail: false, cards: false, homog: false, sensitivity: false, uncertainty: false, sources: false, glossary: false },
    full: {},
  };
  function designOf(state) {
    const d = (state && state.design) || {};
    const out = Object.assign({}, DEFAULT_DESIGN, d);
    if (!Object.prototype.hasOwnProperty.call(PRESETS, out.preset)) out.preset = 'full';
    out.sections = Object.assign({}, DEFAULT_DESIGN.sections, d.sections || {}, { result: true });
    if (LEGACY_FONTS[out.fontHead]) out.fontHead = LEGACY_FONTS[out.fontHead];
    if (LEGACY_FONTS[out.fontBody]) out.fontBody = LEGACY_FONTS[out.fontBody];
    if (!FONT_STACKS[out.fontHead]) out.fontHead = DEFAULT_DESIGN.fontHead;
    if (!FONT_STACKS[out.fontBody]) out.fontBody = DEFAULT_DESIGN.fontBody;
    const ts = Number(out.textScale);
    out.textScale = isFinite(ts) && ts > 0 ? Math.max(0.85, Math.min(1.15, ts)) : 1;
    if (!DENSITY[out.density]) out.density = 'normal';
    if (!(out.radius in RADIUS)) out.radius = 'rounded';
    if (!HEADER_LOGO[out.headerLogo]) out.headerLogo = 'M';
    const legacy = out.coverStyle;
    out.cover = Object.assign({ pattern: legacy === 'blueprint' ? 'grid' : 'lines', fill: legacy === 'solid' || legacy === 'blueprint' ? 'solid' : 'gradient' }, d.cover || {});
    if (LEGACY_COVERS[legacy]) out.coverStyle = LEGACY_COVERS[legacy];
    if (!COVER_STYLES.includes(out.coverStyle)) out.coverStyle = 'map';
    if (!(typeof out.coverImage === 'string' && SAFE_IMG.test(out.coverImage))) out.coverImage = null;
    if (!WATERMARKS.includes(out.watermark)) out.watermark = '';
    out.ink = hex(out.ink, DEFAULT_DESIGN.ink);
    out.layers = coverModel(d);
    return out;
  }
  // ---------- cover layers ----------
  // A cover is a stack of layers: background, shade (over a map or a photo), motif, logo and text. Version 1.0.0 stored
  // a style (map, photo, pattern, minimal) with a few options; such covers become the layers that give the same look.
  // Colours are a hex value or a token of the brand palette, so that a cover follows the brand until the user picks a
  // colour of their own.
  const COVER_BG = ['solid', 'gradient', 'map', 'photo'];
  const COVER_SHAPES = ['linear', 'radial'];
  const SHADE_MODES = ['frame', 'full', 'bottom', 'top'];
  const MOTIFS = ['none', 'lines', 'grid', 'band'];
  const LOGO_POS = ['tl', 'tc', 'tr', 'bl'];
  const LOGO_PLATES = ['auto', 'on', 'off'];
  const TEXT_COLORS = ['auto', 'light', 'dark'];
  const COLOR_TOKENS = ['brand', 'brandDeep', 'accent', 'white', 'ink'];
  // The choices of each layer, as the editor offers them.
  const COVER_OPTIONS = Object.freeze({ bg: COVER_BG, shapes: COVER_SHAPES, shades: SHADE_MODES, motifs: MOTIFS, logoPos: LOGO_POS, plates: LOGO_PLATES,
    textColors: TEXT_COLORS, tokens: COLOR_TOKENS });
  const pick = (v, list, d) => (list.includes(v) ? v : d);
  const colorTok = (v, d) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : COLOR_TOKENS.includes(v) ? v : d);
  const bounded = (v, lo, hi, d) => { const n = Number(v); return v === '' || v == null || !isFinite(n) ? d : Math.max(lo, Math.min(hi, Math.round(n))); };
  function coverModel(design) {
    const d = design || {};
    const cv = d.cover && typeof d.cover === 'object' && !Array.isArray(d.cover) ? d.cover : {};
    const old = d.coverStyle;
    const style = LEGACY_COVERS[old] || (COVER_STYLES.includes(old) ? old : 'map');
    const grid = (cv.pattern || (old === 'blueprint' ? 'grid' : 'lines')) === 'grid';
    const solid = (cv.fill || (old === 'solid' || old === 'blueprint' ? 'solid' : 'gradient')) === 'solid';
    const veil = cv.veil === '' || cv.veil == null || !isFinite(+cv.veil) ? 1 : Math.max(0, Math.min(1, +cv.veil));
    const layer = (k) => (cv[k] && typeof cv[k] === 'object' && !Array.isArray(cv[k]) ? cv[k] : {});
    const B = layer('bg'), S = layer('shade'), M = layer('motif'), L = layer('logo'), X = layer('text');
    // The shade of 1.0.0 covered every cover but the minimal one. A cover made with layers has a shade over a map or a
    // photo only, until the user sets one: a white background stays white.
    const layered = Object.keys(B).length > 0;
    const shadeDefault = layered ? (B.type === 'map' || B.type === 'photo' ? 100 : 0) : style === 'minimal' ? 0 : Math.round(veil * 100);
    const base = {
      type: style === 'photo' || style === 'map' ? style : style === 'minimal' || solid ? 'solid' : 'gradient',
      shape: style === 'pattern' && grid && !solid ? 'radial' : 'linear',
      c1: style === 'minimal' ? 'white' : 'brandDeep',
      motif: style === 'pattern' ? (grid ? 'grid' : 'lines') : style === 'minimal' ? 'band' : 'none',
    };
    return {
      bg: { type: pick(B.type, COVER_BG, base.type), shape: pick(B.shape, COVER_SHAPES, base.shape), c1: colorTok(B.c1, base.c1),
        c2: colorTok(B.c2, 'brand'), angle: bounded(B.angle, 0, 360, 155) },
      shade: { color: colorTok(S.color, 'brandDeep'), opacity: bounded(S.opacity, 0, 100, shadeDefault), mode: pick(S.mode, SHADE_MODES, 'frame') },
      motif: { type: pick(M.type, MOTIFS, base.motif) },
      logo: { size: bounded(L.size, 6, 30, 14), pos: pick(L.pos, LOGO_POS, 'tl'), plate: pick(L.plate, LOGO_PLATES, 'auto') },
      text: { color: pick(X.color, TEXT_COLORS, 'auto'), align: pick(X.align, ['left', 'center'], 'left') },
      // A 1.0.0 cover keeps the geometry of 1.0.0 (a gradient in the upper part, blended by the shade).
      legacy: !layered,
    };
  }
  // Colour of a cover token or hex value, contrast ratio (WCAG 2.x) and the text colour of a cover.
  function colorOf(v, P, D) {
    if (/^#[0-9a-f]{6}$/i.test(String(v))) return String(v).toLowerCase();
    return { brand: P.brand, brandDeep: P.deep, accent: P.accent, white: '#ffffff', ink: D.ink }[v] || P.deep;
  }
  const luminance = (h) => rgb(h).map((c) => { const s = c / 255; return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); })
    .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
  function contrast(a, b) { const x = luminance(a), y = luminance(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  // The background behind the cover texts: the middle of a gradient; for a map or a photo, the shade over a middle tone
  // (the image itself is not measured) or, with photo, over a photo of that colour behind the first words. A shade from the top covers the texts only a little.
  const MID_TONE = '#7f7f7f';
  function coverBackground(L, P, D, photo) {
    const k = (L.shade.opacity / 100) * (L.shade.mode === 'top' ? 0.25 : photo ? 0.8 : 1);
    const shade = colorOf(L.shade.color, P, D);
    if (L.bg.type === 'map' || L.bg.type === 'photo') return mix(photo || MID_TONE, shade, k);
    const c1 = colorOf(L.bg.c1, P, D);
    // The texts sit in the lower part of the page, where a gradient is near its first colour.
    return mix(L.bg.type === 'gradient' ? mix(c1, colorOf(L.bg.c2, P, D), 0.25) : c1, shade, k);
  }
  // Light or dark text: the one with the higher contrast, unless the user forces it. Its ratio over a photo is that of the hardest one: a white house, a night.
  function coverInk(L, P, D) {
    const bg = coverBackground(L, P, D);
    const light = '#ffffff';
    const useLight = L.text.color === 'light' || (L.text.color === 'auto' && contrast(light, bg) >= contrast(D.ink, bg));
    const ink = useLight ? light : D.ink;
    const hard = L.bg.type === 'photo' ? coverBackground(L, P, D, useLight ? '#f2f2f2' : '#0d0d0d') : bg;
    return { ink, dark: !useLight, bg, ratio: Math.round(contrast(ink, hard) * 10) / 10 };
  }
  // Fonts an exported report carries: the design's families, Inter where Figtree has no letters (Russian) and, for a report in Chinese,
  // Noto Sans SC (src/css/fonts-cjk.css).
  const usedFonts = (state) => {
    const d = designOf(state), lang = state && state.meta && state.meta.reportLang;
    const out = new Set([d.fontHead, d.fontBody].filter((f) => EMBEDDED_FONTS.includes(f)));
    if (lang === 'ru' && out.has('Figtree')) out.add('Inter');
    if (lang === 'zh') out.add('Noto Sans SC');
    return Array.from(out);
  };
  // Keeps only the @font-face blocks of the given families that have a letter of the text (each file has some letters of its family,
  // in its unicode-range): exports carry just the fonts they use.
  function filterFontCss(css, families, text) {
    const keep = new Set(families || []);
    const points = text ? Array.from(new Set(text), (c) => c.codePointAt(0)) : null;
    const reads = (range) => { const [a, z = a] = range.trim().slice(2).split('-').map((h) => parseInt(h, 16)); return points.some((p) => p >= a && p <= z); };
    return String(css || '').replace(/(\/\*[^*]*\*\/\s*)?@font-face\s*\{[^}]*\}\s*/g, (block) => {
      const m = /font-family:\s*'([^']+)'/.exec(block), r = /unicode-range:\s*([^;}]+)/.exec(block);
      return m && keep.has(m[1]) && (!points || !r || r[1].split(',').some(reads)) ? block : '';
    });
  }
  // letters: how much the phone enlarges the letters of every app (1.3 for 130 %). The pages are paper: their sizes are divided.
  function brandCss(state, letters) {
    const P = palette(brandOf(state));
    const D = designOf(state);
    const dn = DENSITY[D.density];
    const paper = Math.round(10000 / (letters || 1)) / 10000;
    return `.report{--brand:${P.brand};--brand-deep:${P.deep};--brand-mid:${P.mid};--brand-50:${P.b50};--brand-100:${P.b100};--brand-200:${P.b200};--brand-300:${P.b300};--accent:${P.accent};--accent-50:${P.a50};--accent-200:${P.a200};` +
      `--serif:${FONT_STACKS[D.fontHead]};--sans:${FONT_STACKS[D.fontBody]};--ts:${Math.round(D.textScale * paper * 10000) / 10000};${paper === 1 ? '' : `--unit:${paper};`}--sp:${dn.sp};--lh:${dn.lh};--rf:${RADIUS[D.radius]};--ink:${D.ink};` +
      `--hl:${HEADER_LOGO[D.headerLogo]}mm;--hl-k:${Math.round((HEADER_LOGO[D.headerLogo] / 7) * 1000) / 1000}}`;
  }
  const isRaster = (d) => typeof d === 'string' && /^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(d);
  function logoHtml(ctx, onDark, slot, plate) {
    // The neutral Valesta profile shows the Valesta logo when the app provides it (the brand files are not in the code).
    const VL = G.VALESTA_LOGO;
    const b = ctx.brand.logoMode !== 'custom' && ctx.brand.profileId === 'valesta' && VL && VL.light
      ? Object.assign({}, ctx.brand, { logoMode: 'custom', logoLight: VL.light, logoDark: VL.dark }) : ctx.brand;
    const name = esc(b.name || '');
    if (b.logoMode === 'custom' && (b.logoLight || b.logoDark)) {
      if (plate === 'on' || (plate !== 'off' && onDark && !b.logoDark)) {
        return `<span class="brand-logo brand-logo--${slot} brand-logo--pill"><img src="${esc(b.logoLight || b.logoDark)}" alt="${name}"></span>`;
      }
      if (onDark && b.logoDark) return `<span class="brand-logo brand-logo--${slot}"><img src="${esc(b.logoDark)}" alt="${name}"></span>`;
      return `<span class="brand-logo brand-logo--${slot}"><img src="${esc(b.logoLight || b.logoDark)}" alt="${name}"></span>`;
    }
    return `<span class="wordmark wordmark--${slot}">${name}</span>`;
  }

  // ---------- context ----------
  const SECTION_IDS = ['scope', 'location', 'description', 'market', 'method', 'sample', 'homog', 'result', 'photos', 'hypotheses', 'certification'];

  // The day on which all the listings were seen, when it is one: a closed sale has the date of its deed.
  function daySeen(comps) {
    const days = comps.map(({ c }) => ((MCA().SOURCES[c.source] || MCA().SOURCES.otro).negotiation == null ? c.date : ''));
    return days.every((d) => d === days[0]) && I().dateLong(days[0]) !== '—' ? days[0] : '';
  }

  function makeCtx(state, res) {
    const lang = I().norm((state.meta && state.meta.reportLang) || 'en');
    I().setCurrency(TX() ? TX().currencyOf(state) : 'EUR');
    if (CH().setCurrency) CH().setCurrency(I().sym());
    const T = RI()[lang] || RI().en;
    const L = (v) => I().loc(v, lang);
    // In a draft language a text is used only when written in that language: no English (or Spanish, Italian) fallback.
    const draft = (I().DRAFT || []).includes(lang);
    const exact = (v) => I().exact(v, lang);
    const N = (v, d) => I().fmt(v, d || 0, lang);
    const comps = (Array.isArray(state.comparables) ? state.comparables : []).map((c, i) => ({ c: cleanItem(c), r: res.comps[i] }));
    const ctx = {
      state, res, lang, T, L, N, draft, LD: (v) => (draft ? exact(v) : L(v)),
      EUR: (v) => I().money(v, lang), PM2: (v) => I().perM2(v, lang), M2: (v, d) => (v == null || !isFinite(v) ? '—' : `${N(v, d == null ? 2 : d)} m²`),
      PCT: (v, d, s) => I().pct(v, d, lang, s), DATE: (iso) => I().dateLong(iso, lang),
      KM: (v) => (v == null ? '—' : v < 1 ? `${N(Math.round(v * 100) * 10)} m` : `${N(v, v < 10 ? 2 : 1)} km`),
      s: cleanItem(state.subject), m: state.meta || {}, st: state.settings || {}, mk: state.market || {}, brand: brandOf(state),
      comps, used: comps.filter((x) => x.r && x.r.include), excluded: comps.filter((x) => x.r && !x.r.include), daySeen: daySeen(comps),
      photos: (state.photos || []).filter((p) => p && p.dataUrl), sections: {}, sectionPage: {}, onPage: new Set(), total: 0,
      cty: (() => {
        const code = ((state.meta || {}).country) || 'ES';
        const p = (TX() && TX().country(code)) || { docs: [], reserved: {} };
        return { cc: code, name: TX() ? TX().countryName(code, lang) : code, docs: p.docs || [],
          reserved: (p.reserved && (p.reserved[lang] || (draft ? '' : p.reserved.en))) || '', law: p.law || '', std: p.std || '', area: p.area || '',
          planDoc: p.planningDoc || '' };
      })(),
      cat: (TX() && (TX().categoryOf(((state.subject || {}).propertyType || {}).code) || {}).id) || 'residential',
      checksBlock: CK() ? CK().reportBlock(state, lang, ((TX() && TX().country((state.meta || {}).country)) || {}).checkDocs || [], T.checks,
        (v) => { const d = I().dateLong(v, lang); return d === '—' ? v : d; }) : null,
    };
    ctx.noun = nounOf(T, ctx.cat, ((state.subject || {}).propertyType || {}).code);
    // Property type as shown in the report: the words of the valuer in this language, else the name of the code (in a draft
    // language, the noun: "Logement"), else a text in any language.
    const type = (state.subject || {}).propertyType || {};
    ctx.flat = FLATS.includes(type.code);
    ctx.plain = ['land', 'accessory'].includes(ctx.cat);   // no rooms, no equipment
    const own = String(exact(ctx.s.type)).trim();
    const label = (type.code && TX() && TX().typeLabel(type.code, lang)) || '';
    ctx.typeName = own || (type.code && ((!draft && label) || ctx.noun.cap)) || L(ctx.s.type);
    ctx.typeLong = ctx.flat && own && own !== label ? T.typeIn(own) : ctx.typeName;   // the name of the code already says it
    ctx.use = String(exact(ctx.s.cadastralUse)).trim() || (type.code && (T.uses || {})[ctx.cat]) || L(ctx.s.cadastralUse);
    ctx.cad = !!(ctx.s.cadastralRef || ctx.s.cadastralParcel);
    ctx.sale = !ctx.m.purposeCode || ctx.m.purposeCode === 'sale';
    ctx.techBlock = techData(ctx);
    ctx.P = palette(ctx.brand);
    // The agency of the advisor: the office, or the network of the brand. The name of the app is neither.
    const named = (v) => (String(v || '').trim() === DEFAULT_BRAND.name ? '' : String(v || '').trim());
    ctx.network = named(ctx.brand.name);
    ctx.agency = named((ctx.m.office || {}).name) || named((ctx.m.office || {}).company) || ctx.network;
    ctx.who = (role) => [ctx.L(role), ctx.agency].filter(Boolean).join(' · ');
    ctx.D = designOf(state);
    ctx.on = (k) => ctx.D.sections[k] !== false;
    ctx.customs = (Array.isArray(state.customSections) ? state.customSections : [])
      .filter((c) => c && typeof c === 'object' && c.enabled !== false && c.id != null && (L(c.title).trim() || L(c.body).trim()));
    const anchorOf = (c) => (c.after === 'start' || SECTION_IDS.includes(c.after) ? c.after : 'end');
    ctx.order = [];
    let no = 0;
    const push = (id, kicker, title, custom) => { ctx.sections[id] = { id, no: ++no, kicker, title, custom }; ctx.order.push(id); };
    const customs = (anchor) => ctx.customs.filter((c) => anchorOf(c) === anchor)
      .forEach((c) => push('custom-' + String(c.id).replace(/[^\w-]/g, ''), L(c.kicker) || T.customKicker, L(c.title) || T.customKicker, c));
    customs('start');
    SECTION_IDS.forEach((id) => {
      if (id === 'result' || (ctx.on(id) && (id !== 'photos' || ctx.photos.length > 0) && (id !== 'market' || hasMarket(ctx)) && (id !== 'location' || hasLocation(ctx)))) push(id, T.sections[id][0], T.sections[id][1]);
      customs(id);
    });
    customs('end');
    ctx.factors = (Array.isArray(state.factors) && state.factors.length ? state.factors : MCA().FACTORS).map((f) => {
      const base = MCA().FACTORS.find((x) => x.id === f.id) || {};
      const tr = T.engine && T.engine.factors && T.engine.factors[f.id];
      return Object.assign({}, base, f, { label: f['label_' + lang] || (tr && tr[0]) || base['label_' + lang] || base.label_en || f.label_es,
        desc: f['desc_' + lang] || (tr && tr[1]) || base['desc_' + lang] || base.desc_en || f.desc_es || '' });
    }).filter((f) => !Array.isArray(res.relevant) || res.relevant.includes(f.id));   // a plot has no lift
    // The factors that no comparable in use lets compare: named under the table of the adjustments, without a row.
    ctx.lacking = !ctx.used.length ? [] : ctx.factors.filter((f) => !ctx.used.some((x) => x.r.factors.some((y) => y.id === f.id && y.known)));
    // What the comparables say of themselves, when more than half of them say it: where they are, how they are laid out.
    const most = (says) => comps.filter((x) => says(x.c)).length * 2 > comps.length;
    ctx.told = { place: most((c) => !!(c.address || c.zone || hasLL(c))), layout: most((c) => known(c.bedrooms)) };
    // Is the margin of negotiation still the starting one, which nobody confirmed?
    ctx.starting = !!MT() && MT().facts(state, res).evidence.negotiation.starting;
    ctx.pois = (ctx.s.pois || []).map((p) => Object.assign({}, p, { nameL: L(p.name), d: MCA().util.distanceKm(ctx.s.lat, ctx.s.lon, p.lat, p.lon) }));
    ctx.floorName = (f) => (f == null || f === '' ? '—' : +f === 0 ? T.floorGround : T.floorOrd(f));
    ctx.cond = (k) => (MCA().CONDITIONS[k] ? (T.engine && T.engine.conditions && T.engine.conditions[k]) || MCA().CONDITIONS[k][lang] || MCA().CONDITIONS[k].en : k ? cap(String(k).replace(/_/g, ' ')) : '—');
    ctx.orient = (o) => T.orient[String(o || '').toUpperCase()] || (o ? String(o) : '');
    ctx.yes = (b) => (b ? T.yes : T.no);
    // Kind of prices in use: asking prices (sources without their own negotiation coefficient), transaction prices, or both.
    const asking = ctx.used.map((x) => (MCA().SOURCES[x.c.source] || MCA().SOURCES.otro).negotiation == null);
    ctx.priceKind = !asking.length || asking.every(Boolean) ? 'asking' : asking.some(Boolean) ? 'mixed' : 'closed';
    ctx.auto = autoTexts(ctx);
    return ctx;
  }

  // Is anything known of the place (town, zone, position, words)? Without it the report has no chapter on the place.
  function hasLocation({ s, L, state }) {
    const own = state.texts || {};
    return [s.municipality, s.zone].some((v) => String(v || '').trim()) || hasLL(s) ||
      [s.locationDesc, s.environmentDesc, own.location, own.environment].some((v) => String(L(v) || '').trim());
  }
  // Is there something to say on the market (figures, districts, references, words)? Without it the report has no such chapter.
  function hasMarket({ mk, L, state }) {
    return mk.cityAvg > 0 || [mk.yoy, mk.qoq, mk.mom].some(known) || [mk.series, mk.districts, mk.references].some((a) => (a || []).length > 0) ||
      [mk.zoneNote || mk.canBouNote, mk.commentary, (state.texts || {}).market].some((v) => String(L(v) || '').trim());
  }

  function txt(ctx, key, paragraphs) {
    const o = ctx.state.texts && ctx.state.texts[key];
    const ov = I().loc(o, ctx.lang);
    const s = ov && ov.trim() ? ov : ctx.auto[key] || '';
    return paragraphs === false ? s : paras(s);
  }

  function roomText(v) { return typeof v === 'object' && v ? Object.values(v).join(' ') : String(v || ''); }
  const roomGroup = (name) => RM().group(name); // 0 living, 1 sleeping, 2 bathrooms, 3 the others: the order of T.groups

  // The rooms by where they are: inside, outside (balconies, terraces), annexes (rooms.js).
  const roomsIn = (s, where) => (s.rooms || []).filter((r) => r && RM().where(r.name) === where);
  // The balconies and terraces with a name and an area among the rooms, unless the form gives a larger area (then its two areas count).
  function openRooms(s, lang) {
    const list = roomsIn(s, 'out').filter((r) => +r.m2 > 0).map((r) => ({ name: RM().name(r.name, lang).trim(), m2: +r.m2 }));
    const sum = list.reduce((a, r) => a + r.m2, 0);
    return list.length && sum + 0.005 >= (MCA().outdoorArea(s) || 0) ? list : [];
  }

  // ---------- automatic texts ----------
  // They state only what is known. A value that nobody entered is '' here, and its words stay out of the sentence: the
  // report does not print "—" in the middle of a text, nor speaks of a visit, a lift or a figure that nobody gave.
  const FLATS = ['RES.APARTMENT', 'RES.PENTHOUSE', 'RES.LOFT'];
  // The noun of the property. Some languages have one word for a flat and another for a house.
  const nounOf = (T, cat, code) => {
    const n = T.nouns || {};
    return (cat === 'residential' && code && !FLATS.includes(code) && n.house) || n[cat] || n.residential || { cap: '', the: '', of: '', unit: '', g: '', rooms: '', a: '', b: '' };
  };
  const known = (v) => v != null && v !== '' && isFinite(v);
  // Inside a sentence a word starts small, but for the nouns of German and for abbreviations.
  const inText = (lang, x) => (lang === 'de' ? x : (/^\p{Lu}{2}/u.test(x) ? x : low(x)).replace(/([/+]\s*)(\p{Lu})(?=\p{Ll})/gu, (m, sign, letter) => sign + letter.toLowerCase()));
  const namesOf = (ctx, factors) => factors.map((f) => inText(ctx.lang, f.label)).join(ctx.lang === 'zh' ? '、' : ', ');
  // Extra words in brackets, only when there are some.
  const inBrackets = (lang, x) => (!x ? '' : lang === 'zh' ? `（${x}）` : ` (${x})`);

  function autoTexts(ctx) {
    const { T, s, m, st, mk, res, N, EUR, PM2, M2, PCT, KM, L, lang, cad } = ctx;
    const A = T.auto;
    const zh = lang === 'zh';
    const day = (iso) => { const d = ctx.DATE(iso); return d === '—' ? '' : d; };
    const small = (x) => inText(lang, x);
    // Known items in a row ("a, b and c"; "a, b, c"; the latter in brackets), known sentences one after the other, known paragraphs.
    const and = (...items) => {
      const list = items.flat().filter(Boolean);
      const last = list.pop() || '';
      if (!list.length) return last;
      if (zh) return `${list.join('、')}${T.and}${/^[\dA-Za-z]/.test(last) ? ' ' : ''}${last}`;
      const join = lang === 'es' && /^h?[ií](?!e)/i.test(last) ? 'e' : lang === 'it' && /^e/i.test(last) ? 'ed' : T.and;
      return `${list.join(', ')} ${join} ${last}`;
    };
    const row = (...items) => items.filter(Boolean).join(zh ? '，' : ', ');
    const br = (...items) => inBrackets(lang, row(...items));
    const say = (...sentences) => sentences.flat().filter(Boolean).join(zh ? '' : ' ');
    const par = (...texts) => texts.filter(Boolean).join('\n\n');
    // A description of the valuer: a few words go on with the sentence (desc), a sentence of its own stands alone (note).
    const free = (v) => {
      const x = String(L(v) || '').trim().replace(/[.。]$/, '');
      const alone = /^\p{Lu}(\p{Ll}|\s)/u.test(x);
      return { desc: alone ? '' : x, note: alone ? `${x}${zh ? '。' : '.'}` : '' };
    };
    const { flat, plain } = ctx;
    const home = ctx.cat === 'residential';
    const n = ctx.noun;
    const town = String(s.municipality || '').trim();
    const neg = MCA().negotiationDefault(st);
    const outdoor = MCA().outdoorArea(s) || 0;
    const near = ctx.pois.filter((p) => p.d != null).sort((a, b) => a.d - b.d).slice(0, 2);
    const bedrooms = (s.rooms || []).filter((r) => roomGroup(r.name) === 1);
    const suite = (s.rooms || []).some((r) => /suite|in camera|en-suite/i.test(roomText(r.name)));
    const minRoom = bedrooms.length ? Math.min.apply(null, bedrooms.map((r) => +r.m2 || 99)) : 99;
    const span = (list, show, join) => {
      if (!list.length) return '';
      const [a, b] = [Math.min.apply(null, list), Math.max.apply(null, list)];
      return a === b ? show(a) : join(show(a), show(b));
    };
    const areas = ctx.comps.map((x) => x.c.areaBuilt).filter((v) => v > 0);
    const dist = Array.from(new Set((mk.districts || []).map((d) => d.v).filter((v) => v > 0)));
    const seriesMax = (mk.series || []).length ? Math.max.apply(null, mk.series.map((p) => p.v)) : null;
    const amount = (on, v) => (on && known(v) ? EUR(v) : '');
    const pPark = amount(s.parking, st.annex && st.annex.parking);
    const pStor = amount(s.storage, st.annex && st.annex.storage);
    const ests = [res.stats.mean, res.stats.median, res.stats.weighted].filter((v) => v > 0);
    const estSpread = ests.length ? Math.max.apply(null, ests) / Math.min.apply(null, ests) - 1 : 0;
    const floor = !known(s.floor) ? '' : +s.floor === 0 ? low(T.floorGround) : ctx.floorName(s.floor);
    const orient = ctx.orient(s.orientation);
    const bed = !plain && s.bedrooms > 0 ? String(s.bedrooms) : '';
    const bath = !plain && s.bathrooms > 0 ? String(s.bathrooms) : '';
    const many = (x, word) => (x ? `${x} ${+x === 1 ? A.one(word) : word}` : '');
    const useful = res.usefulArea > 0 ? M2(res.usefulArea) : '';
    const open = openRooms(s, lang);
    // How much the asking price is above the value, from the two amounts that the report prints (both are rounded).
    const over = res.total > 0 && res.listingPrice > 0 ? (res.listingPrice / res.total - 1) * 100 : 0;
    const client = String((m.client || {}).name || '').trim();
    const c = {
      and, row, br, say, par, noun: n, flat, plain, land: ctx.cat === 'land', sale: ctx.sale,
      cc: ctx.cty.cc, docs: ctx.cty.docs, planDoc: ctx.cty.planDoc, law: ctx.cty.law, reserved: ctx.cty.reserved,
      addr: [s.address, s.floorDoor].filter(Boolean).join(', '), zone: s.zone, town, seat: town ? `${town}${br(s.province)}` : '', firm: !client || FIRM.test(client), visit: day(m.visitDate), seenOn: day(ctx.daySeen),
      nAll: ctx.comps.length, nUsed: ctx.used.length, nExcl: ctx.excluded.length, all: !ctx.excluded.length, nFactors: ctx.factors.length - ctx.lacking.length || ctx.factors.length,
      place: ctx.told.place, layout: ctx.told.layout, at: ctx.told.place ? town : '',
      total: EUR(res.total), words: res.total ? I().currencyWords(res.total, lang) : '—', lo: res.rangeLow != null ? EUR(res.rangeLow) : '', hi: res.rangeHigh != null ? EUR(res.rangeHigh) : '',
      cad, parcel: s.cadastralParcel, mkSrc: L(mk.source), refs: (mk.references || []).length > 0, month: L(mk.month), desc: L(s.locationDesc),
      pois: ctx.pois.filter((p) => p.d != null).map((p) => ({ name: p.nameL, d: KM(p.d) })),
      year: s.yearBuilt || '', built: !!(s.yearBuilt || L(s.buildingDesc)), lift: s.elevator === true, noLift: flat && s.elevator === false, intercom: !!s.intercom, neighbours: s.neighbours || '', fee: s.communityFee ? N(s.communityFee) : '',
      exterior: s.exterior === true, floor, ground: known(s.floor) && +s.floor === 0, door: floor ? String(s.floorDoor || '').split(' ').pop() : '', orient,
      where: !!(floor || orient || s.exterior === true),
      beds: many(bed, n.a), baths: many(bath, n.b), counts: cap([bed && `${n.a}: ${bed}`, bath && `${n.b}: ${bath}`].filter(Boolean).join('; ')),
      rooms: plain ? '' : and(roomsIn(s, 'in').map((r) => {
        const name = small(RM().name(r.name, lang).trim());
        return name && (+r.m2 > 0 ? (zh ? `${name}（${M2(+r.m2)}）` : `${name} (${M2(+r.m2)})`) : name);
      })),
      outdoor: open.length ? and(open.map((r) => (zh ? `${small(r.name)}（${M2(r.m2)}）` : `${small(r.name)} (${M2(r.m2)})`))) : A.outdoorJoin(s.terraceM2 ? M2(s.terraceM2) : '', s.galleryM2 ? M2(s.galleryM2) : ''),
      useful, usefulTotal: useful && outdoor ? M2(res.usefulArea + outdoor) : '',
      cond: s.condition ? small(ctx.cond(s.condition)) : '', good: ['buen_estado', 'muy_bueno', 'reformado', 'nuevo'].includes(s.condition),
      kept: ['buen_estado', 'muy_bueno'].includes(s.condition), ac: !!s.ac, heating: !!s.heating,
      list: A.annexList(s.parking, s.storage), items: small(A.annexPros(s.parking, s.storage)), values: A.annexValues(pPark, pStor), annexSrc: !!town && st.marketConfirmed !== false,
      avg: town && mk.cityAvg > 0 ? PM2(mk.cityAvg) : '', isMax: seriesMax != null && mk.cityAvg >= seriesMax, yoy: known(mk.yoy) ? PCT(mk.yoy, 1, true) : '', qoq: known(mk.qoq) ? PCT(mk.qoq, 1, true) : '',
      zoneNote: L(mk.zoneNote || mk.canBouNote), commentary: L(mk.commentary),
      dRange: dist.length > 1 ? `${PM2(Math.min.apply(null, dist))} ${T.and} ${PM2(Math.max.apply(null, dist))}` : '',
      negPct: N((1 - neg) * 100, 0), neg: N(neg, 2),
      start: ctx.starting ? inBrackets(lang, `${N(neg, 2)}${zh ? '：' : lang === 'fr' ? ' : ' : ': '}${T.ma.negStart}`) : '', startIn: ctx.starting ? `${zh ? '，' : ', '}${T.ma.negStart}` : '',
      zones: Array.from(new Set(ctx.comps.map((x) => x.c.zone).filter(Boolean))).join(', '),
      areaRange: span(areas, (v) => N(v), (a, b) => `${a}–${b}`),
      est: A.estimator[res.estimator] || A.estimator.weighted, plainEst: res.estimator !== 'weighted',
      mean: PM2(res.stats.mean), median: PM2(res.stats.median), weighted: PM2(res.stats.weighted),
      unitTotal: PM2(res.unitTotal), listing: EUR(res.listingPrice), margin: over > 0.05 ? N(over, Math.abs(over - Math.round(over)) < 0.05 ? 0 : 1) : '',
      energy: s.energyCert, validity: st.validityMonths || m.validityMonths || 6, office: ctx.agency,
      priceKind: ctx.priceKind, ci: Math.round((res.stats.ciLevel || 0.95) * 100), estSpread: PCT(estSpread, 1), estAgree: estSpread <= 0.05,
    };
    c.bare = !(mk.cityAvg > 0) && !c.zoneNote && !c.dRange && !c.commentary;   // no figure and no word on the market
    const built = s.yearBuilt ? A.traits.year(s.yearBuilt) : '';
    c.traits = and(home && s.bedrooms >= 3 && A.traits.bed(s.bedrooms), s.floor >= 2 && s.elevator && A.traits.floor(floor), built, c.list && A.traits.annexes);

    // Strengths and weaknesses: facts of this property and of its comparables, no judgement on the demand.
    const pros = [];
    if (home && s.bedrooms >= 3 && s.bathrooms > 0) pros.push(A.pros.rooms(s.bedrooms, s.bathrooms, suite));   // both numbers known
    if (s.floor >= 2 && s.elevator) pros.push(A.pros.floor(ctx.floorName(s.floor), s.exterior, orient));
    if (c.list) pros.push(cap(A.pros.annexes(A.annexPros(s.parking, s.storage))));
    if (['muy_bueno', 'reformado', 'nuevo'].includes(s.condition)) pros.push(A.pros.cond(ctx.cond(s.condition), built));
    if (near.length) pros.push(A.pros.near(and(near.map((p) => `${p.nameL} (${KM(p.d)})`))));
    if (s.ac && s.heating) pros.push(A.pros.clim);
    const cons = [];
    if (home && outdoor > 0 && outdoor < 12) cons.push(A.cons.outdoor(open.length ? open.map((r) => `${small(r.name)} ${M2(r.m2, 0)}`).join(zh ? '、' : ', ') : A.outdoorCons(s.terraceM2 ? M2(s.terraceM2, 0) : '', s.galleryM2 ? M2(s.galleryM2, 0) : '')));
    if (home && s.pool === false && !s.garden && ctx.comps.some((x) => x.c.pool || x.c.garden)) cons.push(A.cons.pool);
    // An energy certificate is needed to advertise a sale (not in Switzerland); otherwise only its absence is noted.
    if (!s.energyCert && !plain) cons.push(c.sale && ctx.cty.cc !== 'CH' ? A.cons.energy : `${T.idEnergy}${zh ? '：' : lang === 'fr' ? ' : ' : ': '}${low(T.notProvided)}${zh ? '。' : '.'}`);
    if (home && minRoom < 7) cons.push(A.cons.smallRoom(M2(minRoom)));
    if (s.elevator === false && s.floor >= 2) cons.push(A.cons.noLift(floor));
    if (res.stats && res.stats.cv > 0.1) cons.push(A.cons.cv(PCT(res.stats.cv)));

    // The purpose follows its code, until the valuer writes a text.
    const why = (T.purposes || {})[m.purposeCode];
    return {
      letter: A.letter(c), purpose: String(ctx.LD(m.purpose) || '').trim() || say(T.purposeDefault, why && T.purposeLine(why)), scope: A.scope(c),
      location: A.location(c), environment: L(s.environmentDesc) || A.environment(c),
      building: A.building(Object.assign({}, c, free(s.buildingDesc))),
      dwelling: A.dwelling(c), condition: c.land ? '' : A.condition(c), annexes: A.annexes(Object.assign({}, c, free(s.annexDesc))),
      market: A.market(c), methodIntro: A.methodIntro(c), sample: A.sample(c), result: A.result(c), listing: A.listing(c),
      hypotheses: A.hypotheses(c), declaration: A.declaration(c), pros: pros.join('\n'), cons: cons.join('\n'),
    };
  }

  // ---------- page parts ----------
  // The heading of a chapter. One that goes on ("cont") has it again on each page, not twice on the same one.
  function secHead(ctx, id, cont) {
    const sec = ctx.sections[id];
    if (cont && ctx.onPage.has(id)) return '';
    ctx.onPage.add(id);
    return `<div class="sec-head${cont ? ' sec-head--cont' : ''}"${cont ? '' : ` id="sec-${id}"`}><span class="sec-num">${String(sec.no).padStart(2, '0')}</span>` +
      `<div class="sec-titles"><div class="sec-kicker">${esc(sec.kicker)}</div><h2 class="sec-title">${esc(sec.title)}${cont ? ` <span class="cont">${esc(ctx.T.cont)}</span>` : ''}</h2></div></div>`;
  }
  const plainHead = (kicker, title, id) => `<div class="sec-head sec-head--plain"${id ? ` id="sec-${id}"` : ''}><div class="sec-titles"><div class="sec-kicker">${esc(kicker)}</div><h2 class="sec-title">${esc(title)}</h2></div></div>`;
  // "8.1 Statistics" → numbered after the chapter actually printed (chapters can be switched off).
  const sub = (ctx, label, id) => String(label).replace(/^\d+\./, `${ctx.sections[id || 'result'].no}.`);
  // "3.4 Condition" → numbered after the sub-headings actually printed: those without data are left out.
  const nth = (ctx, label) => String(label).replace(/^\d+\.\d+/, `${ctx.sections.description.no}.${++ctx.descNo}`);
  const noNote = (label) => String(label).replace(/\s*[(（][^()（）]*[)）]$/, '');   // "Built area (cadastre)" → "Built area"
  const h3 = (t, sub) => `<h3 class="h3">${esc(t)}${sub ? ` <span>${esc(sub)}</span>` : ''}</h3>`;
  const ul = (items, cls) => `<ul class="${cls || 'bullets'}">${items.map((i) => `<li>${inline(i)}</li>`).join('')}</ul>`;
  const shortUrl = (u) => String(u || '').replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');

  // ---------- pages ----------
  // Decorative contour lines (deterministic), white on a dark cover and ink on a light one.
  function coverLines(stroke = '#ffffff') {
    const w = 840;
    const h = 712;
    const cx = w * 0.8;
    const cy = h * 0.3;
    let out = '';
    for (let i = 1; i <= 17; i++) {
      const r0 = i * 62;
      let d = '';
      for (let a = 0; a <= 360; a += 5) {
        const t = a * Math.PI / 180;
        const r = r0 * (1 + 0.06 * Math.sin(3 * t + i * 0.7) + 0.035 * Math.sin(5 * t - i * 0.4));
        d += (a ? 'L' : 'M') + (cx + r * Math.cos(t)).toFixed(1) + ',' + (cy + r * 0.8 * Math.sin(t)).toFixed(1);
      }
      out += `<path d="${d}Z" fill="none" stroke="${stroke}" stroke-width="${i % 4 === 0 ? 1.3 : 0.6}" opacity="${(0.42 - i * 0.017).toFixed(3)}"/>`;
    }
    return `<svg class="cover-lines" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${out}</svg>`;
  }
  // Architectural cover: drawing grid and an axonometric building with floors and dimension ticks (deterministic).
  function coverBlueprint(stroke = '#fff') {
    const w = 840;
    const h = 712;
    const P = (x, y) => `${x.toFixed(1)},${y.toFixed(1)}`;
    let g = '';
    for (let x = 0; x <= w; x += 21) g += `<path d="M${x} 0V${h}" stroke="${stroke}" stroke-width="${x % 105 ? 0.4 : 0.9}" opacity="${x % 105 ? 0.06 : 0.13}"/>`;
    for (let y = 0; y <= h; y += 21) g += `<path d="M0 ${y}H${w}" stroke="${stroke}" stroke-width="${y % 105 ? 0.4 : 0.9}" opacity="${y % 105 ? 0.06 : 0.13}"/>`;
    const c = [0.866, 0.5];
    const b0 = [600, 560];
    const L = 230;
    const R = 190;
    const H = 330;
    const floors = 8;
    const bl = [b0[0] - L * c[0], b0[1] - L * c[1]];
    const br = [b0[0] + R * c[0], b0[1] - R * c[1]];
    const up = (p, d) => [p[0], p[1] - d];
    const tb = [bl[0] + R * c[0], bl[1] - R * c[1] - H];
    const line = (a, b2, sw, op) => `<path d="M${P(a[0], a[1])}L${P(b2[0], b2[1])}" stroke="${stroke}" stroke-width="${sw}" opacity="${op}"/>`;
    let b = `<path d="M${P(b0[0], b0[1])}L${P(bl[0], bl[1])}L${P(bl[0], bl[1] - H)}L${P(tb[0], tb[1])}L${P(br[0], br[1] - H)}L${P(br[0], br[1])}Z" fill="${stroke}" fill-opacity=".035" stroke="${stroke}" stroke-width="1.6" opacity=".6"/>`;
    b += line(b0, up(b0, H), 1.6, 0.6) + line(up(b0, H), up(bl, H), 1.2, 0.5) + line(up(b0, H), up(br, H), 1.2, 0.5);
    for (let f = 1; f < floors; f++) { const d = (H * f) / floors; b += line(up(b0, d), up(bl, d), 0.7, 0.28) + line(up(b0, d), up(br, d), 0.7, 0.28); }
    for (let j = 1; j < 6; j++) { const p = [b0[0] - (L * j / 6) * c[0], b0[1] - (L * j / 6) * c[1]]; b += line(p, up(p, H), 0.5, 0.2); }
    for (let j = 1; j < 5; j++) { const p = [b0[0] + (R * j / 5) * c[0], b0[1] - (R * j / 5) * c[1]]; b += line(p, up(p, H), 0.5, 0.2); }
    const o = 26;
    const dl = [[bl[0] - o * c[1], bl[1] + o * c[0]], [b0[0] - o * c[1], b0[1] + o * c[0]]];
    const dr = [[b0[0] + o * c[1], b0[1] + o * c[0]], [br[0] + o * c[1], br[1] + o * c[0]]];
    b += line(dl[0], dl[1], 0.8, 0.45) + line(dr[0], dr[1], 0.8, 0.45);
    [dl[0], dl[1], dr[0], dr[1]].forEach((p) => { b += `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="2.4" fill="${stroke}" opacity=".55"/>`; });
    b += `<circle cx="118" cy="470" r="48" fill="none" stroke="${stroke}" stroke-width=".8" opacity=".22"/><path d="M118 414V526M62 470H174" stroke="${stroke}" stroke-width=".6" opacity=".18"/><path d="M118 428L128 470L118 462L108 470Z" fill="${stroke}" opacity=".3"/>`;
    return `<svg class="cover-lines" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${g}${b}</svg>`;
  }
  // Online base map: IGN for Spain. Other countries get a schematic map (markers, distances and scale stay exact)
  // until an open base map is configured for them.
  // Base map of the valuation: its own choice or the open national map of its country (Maps); none: a schematic map.
  const hasLL = (s) => !!s && typeof s.lat === 'number' && typeof s.lon === 'number' && isFinite(s.lat) && isFinite(s.lon) &&
    Math.abs(s.lat) <= 90 && Math.abs(s.lon) <= 180;
  const mapProv = (ctx) => (MP() ? MP().resolve(ctx.state, null) : { id: 'none', tile: null, attribution: '' });
  const baseMap = (ctx) => (mapProv(ctx).tile ? 'tiles' : 'none');
  const mapZoom = (ctx, k, d) => { const r = mapProv(ctx).report; return (r && r[k]) || d; };
  const sampleTiles = (ctx) => embedded((AS().maps || {}).micro, ctx.s) || embedded((AS().maps || {}).overview, ctx.s);
  // Credit under the sources: the Spanish IGN + Catastro note for the Spanish maps, else the credit of the provider.
  function mapCredit(ctx) {
    if (!hasLL(ctx.s)) return '';
    const p = mapProv(ctx);
    if (sampleTiles(ctx) || p.id === 'es-ign') return ctx.T.mapCredit;
    return p.tile ? (p.creditAt ? p.creditAt(mapZoom(ctx, 'micro', 16)) : p.attribution) : '';
  }
  // The pictures of the pages that come from no network: those that are in the valuation, the logo of Valesta, the maps of the program.
  function ownPictures(state) {
    const all = new Set(Object.values(G.VALESTA_LOGO || {}));
    JSON.stringify(state, (k, v) => { if (typeof v !== 'string') return v; if (/^data:image\//.test(v)) all.add(v); return undefined; });
    Object.values(AS().maps || {}).forEach((m) => { if (embedded(m, state.subject)) m.tiles.forEach((x) => all.add(x.d)); });
    return [...all];
  }
  function embedded(mp, s) {
    return !!(mp && mp.tiles && hasLL(s) && Math.abs(CH().project(mp.z, s.lat, s.lon)[0] - mp.x0 - mp.w / 2) < mp.w &&
      Math.abs(CH().project(mp.z, s.lat, s.lon)[1] - mp.y0 - mp.h / 2) < mp.h);
  }

  // Classes and CSS variables of the cover layers (report.css, "cover layers"). The page colour is the background
  // colour, or the shade colour under a map or a photo (as in 1.0.0).
  function coverLook(ctx) {
    const L = ctx.D.layers || coverModel(ctx.D);
    const P = ctx.P;
    const ink = coverInk(L, P, ctx.D);
    const c1 = colorOf(L.bg.c1, P, ctx.D);
    const c2 = colorOf(L.bg.c2, P, ctx.D);
    const shade = colorOf(L.shade.color, P, ctx.D);
    const base = L.bg.type === 'map' || L.bg.type === 'photo' ? shade : c1;
    const cls = ['page--cover', `cv-bg-${L.bg.type}`, `cv-shape-${L.bg.shape}`, `cv-shade-${L.shade.mode}`, `cv-motif-${L.motif.type}`,
      `cv-txt-${ink.dark ? 'dark' : 'light'}`, `cv-logo-${L.logo.pos}`, `cv-al-${L.text.align}`, (ctx.D.cover || {}).showPanel === false ? 'cv-nopanel' : '',
      L.legacy ? 'cv-legacy' : ''];
    const vars = { base, c1, c2, mid: mix(c1, c2, 0.5), ang: `${L.bg.angle}deg`, shade, so: Math.round(L.shade.opacity) / 100, 'logo-h': `${L.logo.size}mm`,
      'logo-k': Math.round((L.logo.size / 14) * 1000) / 1000, band: P.brand };
    return { L, ink, cls: cls.filter(Boolean).join(' '), style: Object.keys(vars).map((k) => `--cv-${k}:${vars[k]}`).join(';') + ';' };
  }

  function pCover(ctx) {
    const { s, m, T, L } = ctx;
    const look = ctx.look || coverLook(ctx);
    const LY = look.L;
    const CV = ctx.D.cover || {};
    // Cover texts have an automatic default in every language: a custom text counts only in the language it was written in
    // (a plain string, or the language-neutral "_", counts in all of them).
    const own = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v[ctx.lang] || v._ || '' : v || '');
    const txtOr = (k, d) => String(own(CV[k])).trim() || d;
    const cover = ctx.photos.find((p) => p.cover);
    const photo = ctx.D.coverImage || (cover && cover.dataUrl) || null;
    const map = () => {
      if (!hasLL(s)) return '';
      const A = AS().maps || {};
      const mp = embedded(A.micro, s) ? A.micro : baseMap(ctx) === 'tiles' ? { z: mapZoom(ctx, 'micro', 16), center: [s.lat, s.lon], w: 840, h: 712 } : null;
      if (!mp) return '';
      return CH().map(mp, [{ lat: s.lat, lon: s.lon, kind: 'subject', label: s.address }], { provider: mapProv(ctx), duotone: true, duo: [ctx.P.duoDark, ctx.P.duoLight], scaleBar: false, north: false, markerScale: 1.35, aspect: 1.18, ink: ctx.P.deep, title: 'Map' });
    };
    const img = photo ? `<img class="cover-photo" src="${esc(photo)}" alt="">` : '';
    // The motif is drawn in the visual area, under the shade (as in 1.0.0): white on a dark cover, ink on a light one.
    const light = !look.ink.dark;
    const lines = (stroke) => (LY.motif.type === 'grid' ? coverBlueprint(stroke) : coverLines(stroke));
    const motif = LY.motif.type === 'lines' || LY.motif.type === 'grid' ? lines(light ? (LY.motif.type === 'grid' ? '#fff' : '#ffffff') : ctx.D.ink) : '';
    let visual = '';
    if (LY.bg.type === 'photo') visual = img || map() || (motif ? '' : coverLines());
    else if (LY.bg.type === 'map') visual = map() || img || (motif ? '' : coverLines());
    const logo = logoHtml(ctx, light, 'cover', LY.logo.plate);
    const bottomLogo = LY.logo.pos === 'bl';
    return `<div class="cover-visual">${visual}${motif}</div>${coverShade(ctx, LY)}${LY.motif.type === 'band' ? '<div class="cover-band"></div>' : ''}
<div class="cover-top">${coverVeil(ctx, LY, 'top')}${bottomLogo ? '' : logo}<div class="cover-ref"><span>${esc(T.reportTitle)}</span>${CV.showRef === false || !m.reportNo ? '' : `<strong>${esc(T.ref)} ${esc(m.reportNo)}</strong>`}</div></div>
<div class="cover-low">${coverVeil(ctx, LY, 'low')}<div class="cover-main">
  <div class="cover-kicker">${esc(txtOr('kicker', T.coverKicker))}</div>
  <h1 class="cover-title">${esc(txtOr('title', T.coverTitle))} <em>${esc(txtOr('titleEm', ctx.noun.of))}</em></h1>
  <div class="cover-address"><strong>${esc(s.address)}${s.floorDoor ? ' · ' + esc(s.floorDoor) : ''}</strong><span>${esc([s.zone, [s.postalCode, s.municipality].filter(Boolean).join(' ')].filter(Boolean).join(' · '))}${s.province ? ` (${esc(s.province)})` : ''}</span></div>
  ${CV.showStandards === false ? '' : `<div class="cover-standards">${esc(txtOr('standards', methodsLine(ctx) || T.coverStandards))}</div>`}
</div>
${bottomLogo ? `<div class="cover-logo-b">${logo}</div>` : ''}
${CV.showPanel === false ? '' : `<div class="cover-panel">
  ${(m.client || {}).name ? `<div><span class="lbl">${esc(T.applicant)}</span><strong>${esc(m.client.name)}</strong><span>${esc(L(m.client.role))}</span></div>` : ''}
  ${(m.advisor || {}).name || ctx.agency ? `<div><span class="lbl">${esc(T.preparedBy)}</span><strong>${esc((m.advisor || {}).name || ctx.agency)}</strong><span>${esc((m.advisor || {}).name ? ctx.who(m.advisor.role) : '')}</span></div>` : ''}
  <div><span class="lbl">${esc(T.valuationDate)}</span><strong>${ctx.DATE(m.valuationDate)}</strong>${m.visitDate ? `<span>${esc(T.visit)}: ${ctx.DATE(m.visitDate)}</span>` : ''}</div>
</div>`}</div>
<div class="cover-foot"><span>${esc(txtOr('foot', T.coverFoot))}</span><span>${esc((m.office && m.office.web) || '')}</span></div>`;
  }

  // A chapter to complete ("about us", planning, legal notes) in the language of the report, with the documents and the rules
  // of the country of the property. The points that nobody knows stay open.
  function chapter(kind, state) {
    const m = state.meta || {};
    const X = ((RI()[I().norm(m.reportLang || 'es')] || RI().en).chapters || {})[kind];
    if (!X) return null;
    const cty = (TX() && TX().country(m.country)) || {};
    const agency = [(state.brand || {}).name, (m.office || {}).name].find((x) => x && x !== 'Valesta') || '…';
    const args = { about: [agency], planning: [cty.planningDoc || ''], legal: [cty.law || '', !['CH', 'GB'].includes(m.country)] }[kind];
    return { title: X.title, body: X.body(...args) };
  }

  // Automatic cover texts in the report language (the cover editor shows them as placeholders).
  function coverTexts(state) {
    const lang = I().norm((state.meta || {}).reportLang || 'es');
    const T = RI()[lang] || RI().en;
    const cat = (TX() && (TX().categoryOf(((state.subject || {}).propertyType || {}).code) || {}).id) || 'residential';
    return { kicker: T.coverKicker, title: T.coverTitle, titleEm: nounOf(T, cat, ((state.subject || {}).propertyType || {}).code).of, standards: T.coverStandards, foot: T.coverFoot };
  }

  function pSummary(ctx) {
    const { res, s, mk, st, T, N, EUR, PM2, M2, PCT, L } = ctx;
    const ci = Math.round((res.stats.ciLevel || 0.95) * 100);
    const lo = Math.min(res.rangeLow || res.total, res.total) * 0.96;
    const hi = Math.max(res.rangeHigh || res.total, res.listingPrice || res.total) * 1.03;
    const markers = st.showListingPrice !== false && res.listingPrice ? [{ v: res.listingPrice, label: `${T.rangeListing} ${N(res.listingPrice)}` }] : [];
    const range = res.rangeLow != null && res.total ? CH().rangeBar({ onDark: true, min: lo, max: hi, lo: res.rangeLow, hi: res.rangeHigh, value: res.total, valueLabel: `${T.rangeValue} ${N(res.total)}`, markers, width: 600, height: 64, title: T.rangeLabel(ci) }) : '';
    const outdoor = MCA().outdoorArea(s) || 0;
    const suite = (s.rooms || []).some((r) => /suite|in camera|en-suite/i.test(roomText(r.name)));
    // Only what somebody said: the lift, and the side of the building (exterior or interior, a Spanish distinction).
    const side = s.exterior ? T.exterior : s.exterior === false && ctx.cty.cc === 'ES' ? T.interior : '';
    const lift = s.elevator == null ? '' : s.elevator ? T.withLift : T.withoutLift;
    // A tile for each fact that is known.
    const kpis = [
      res.refArea > 0 && [M2(res.refArea, 0), T.kpiBuilt, s.areaBuiltCommon ? T.kpiWithCommon(M2(s.areaBuiltCommon, 0)) : ''],
      res.usefulArea > 0 ? [M2(res.usefulArea), T.kpiUseful, outdoor ? T.kpiOutdoor(M2(outdoor)) : ''] : outdoor > 0 && [M2(outdoor), T.card.outdoor, ''],
      (known(s.bedrooms) || known(s.bathrooms)) && [`${s.bedrooms ?? '—'} · ${s.bathrooms ?? '—'}`, ctx.noun.rooms, suite ? T.ensuite : ''],
      known(s.floor) && [ctx.floorName(s.floor), T.kpiFloor, [side, lift].filter(Boolean).join(' ')],
      s.yearBuilt ? [String(s.yearBuilt), T.kpiYear, s.condition ? ctx.cond(s.condition).toLowerCase() : ''] : s.condition && [cap(ctx.cond(s.condition)), noNote(T.th.state), ''],
      (s.parking || s.storage) && [[s.parking ? T.annexP : '', s.storage ? T.annexT : ''].filter(Boolean).join(' + '), T.kpiAnnexes, [s.parking ? T.parking : '', s.storage ? T.storage : ''].filter(Boolean).join(` ${T.and} `)],
    ].filter(Boolean);
    const qIdx = { alta: 3, media: 2, baja: 1 }[res.quality] || 0;
    const series = (mk.series || []).map((p) => p.v);
    const change = [known(mk.yoy) && `<strong>${PCT(mk.yoy, 1, true)}</strong> ${esc(T.yoy)}`, known(mk.qoq) && `<strong>${PCT(mk.qoq, 1, true)}</strong> ${esc(T.qoq)}`].filter(Boolean).join(' · ');
    const market = !(mk.cityAvg > 0) && !change ? '' : `<div class="panel panel--tint">${h3(T.marketContext)}
      ${mk.cityAvg > 0 ? `<div class="mkt"><div><div class="mkt-v">${PM2(mk.cityAvg)}</div><div class="mkt-l">${esc(T.avgAsking(s.municipality || ''))}</div></div>${series.length > 2 ? CH().sparkline(series, { width: 110, height: 36 }) : ''}</div>` : ''}
      ${change ? `<div class="mkt-delta">${change}</div>` : ''}
      ${L(mk.source) ? `<div class="mkt-src">${esc(T.source)}: ${esc(L(mk.source))}${L(mk.month) ? ', ' + esc(L(mk.month)) : ''}</div>` : ''}
    </div>`;
    const inf = known(res.informed) && Array.isArray(res.relevant) ? Math.round(res.informed * 10) / 10 : null;
    // The drawing stands beside the cards of the market and of the quality: with few comparables its rows go apart, up to
    // the height of those cards (in pixels, as the browser draws them; the styles share out what is left).
    const beside = 160 + (inf == null ? 0 : 22) + (market ? 97 + (change ? 21 : 0) + (L(mk.source) ? 38 : 0) : 0);
    const rowH = Math.round(Math.max(25, Math.min(62, (beside - 130) / 0.87 / ctx.used.length)));
    const bars = ctx.used.length ? CH().hbars({ mode: 'dot', items: ctx.used.map((x) => ({ label: x.c.id, sub: x.c.zone, value: x.r.unitHomog })),
      ref: { value: res.unitValue, label: T.adopted(PM2(res.unitValue)) }, band: res.stats.ciLow != null ? { lo: res.stats.ciLow, hi: res.stats.ciHigh } : null,
      width: 400, labelW: 86, rowH, unit: CUR() + '/m²', title: T.homogTitle }) : '';
    const points = (title, key, cls) => { const list = listItems(txt(ctx, key, false)); return list.length ? `<div>${h3(title)}${ul(list, cls)}</div>` : ''; };
    const sides = points(T.strengths, 'pros', 'ticks') + points(T.considerations, 'cons', 'flags');
    return `${plainHead(T.summaryKicker, T.summaryTitle, 'summary')}
<div class="hero">
  <div class="hero-main">
    <div class="hero-lbl">${esc(T.mostProbable)}</div>
    <div class="hero-val">${EUR(res.total)}</div>
    <div class="hero-words">${res.total ? esc(cap(I().currencyWords(res.total, ctx.lang))) : ''}</div>
    <div class="hero-note">${esc([ctx.typeName, s.parking ? T.parkingSpace : '', s.storage ? T.storageRoom : ''].filter(Boolean).join(', '))} · ${esc(T.at(ctx.DATE(ctx.m.valuationDate)))}</div>
  </div>
  <div class="hero-side">
    <div class="hs"><span class="hs-v">${PM2(res.unitValue)}</span><span class="hs-l">${esc(T.unitDwelling(M2(res.refArea, 0), ctx.noun))}</span></div>
    ${res.rangeLow != null ? `<div class="hs"><span class="hs-v">${EUR(res.rangeLow)} – ${EUR(res.rangeHigh)}</span><span class="hs-l">${esc(T.rangeLabel(ci))}</span></div>` : ''}
    ${st.showListingPrice !== false ? `<div class="hs"><span class="hs-v">${EUR(res.listingPrice)}</span><span class="hs-l">${esc(T.listingPrice)}</span></div>` : ''}
  </div>
  <div class="hero-range">${range}</div>
</div>
<div class="kpis"${kpis.length < 6 ? ` style="grid-template-columns:repeat(${Math.max(3, kpis.length)},1fr)"` : ''}>${kpis.map((k) => `<div class="kpi"><div class="kpi-v">${esc(k[0])}</div><div class="kpi-l">${esc(k[1])}</div><div class="kpi-s">${esc(k[2])}</div></div>`).join('')}</div>
<div class="sum-grid">
  <div class="panel">${h3(T.homogTitle, T.homogSub(ctx.noun))}${bars}<p class="caption">${esc(T.bandCaption(ci))} ${ctx.excluded.length && ctx.sections.sample ? esc(T.excludedRefs(ctx.excluded.length, ctx.sections.sample.no)) : ''}</p></div>
  <div class="stack">
    ${market}
    <div class="panel">${h3(T.quality)}
      <div class="qrow"><span>${esc(T.compsUsed)}</span><strong>${ctx.used.length} ${esc(T.of)} ${ctx.comps.length}</strong></div>
      ${inf == null ? '' : `<div class="qrow"><span>${esc(T.factorsCompared)}</span><strong>${N(inf, inf % 1 ? 1 : 0)} ${esc(T.of)} ${res.relevant.length}</strong></div>`}
      <div class="qrow"><span>${esc(T.cv)}</span><strong>${PCT(res.stats.cv)}</strong></div>
      <div class="qrow"><span>${esc(T.avgGross)}</span><strong>${PCT(avg(ctx.used.map((x) => x.r.grossAdj)), 0)}</strong></div>
      <div class="qrow"><span>${esc(T.reliability)}</span><strong class="qpill q${qIdx}">${esc(T.q[res.quality] || '—')}</strong></div>
      <div class="qmeter"><span class="${qIdx >= 1 ? 'on' : ''}"></span><span class="${qIdx >= 2 ? 'on' : ''}"></span><span class="${qIdx >= 3 ? 'on' : ''}"></span></div>
    </div>
  </div>
</div>
${sides ? `<div class="pros-cons">${sides}</div>` : ''}`;
  }

  // "Mr John Smith" → "Dear Mr Smith,". The titles are those of the languages of the report; a name without one gets the
  // neutral form with the name (T.dear.n), a company or nobody the form for everybody (T.dear.x).
  const MRS = /^(d(ña|ª)\.?|doña|sra\.?|srta\.?|señora|señorita|sig\.?ra\.?|sig\.?na\.?|signora|signorina|mrs\.?|ms\.?|miss|mme\.?|mlle\.?|madame|mademoiselle|frau|fr\.|mevrouw|mevr\.?|mw\.?|pani|paní|doamna|d-na|gđa\.?|gospođa|fru|frøken|fröken|senhora|г-жа|госпожа)\s+/i;
  const MR = /^(d\.|don|sr\.?|señor|sig\.?|signore?|mr\.?|mister|m\.|monsieur|herrn?|hr\.?|dhr\.?|(de )?heer|pan|pán|domnul|dl\.?|g\.|gosp\.?|gospodin|senhor|г-н|господин)\s+/i;
  const FIRM = /(^|[\s,])(s\.?\s?r\.?\s?l\.?|s\.?\s?p\.?\s?a\.?|s\.?a\.?s\.?|s\.?n\.?c\.?|s\.?s\.?|s\.?l\.?u?\.?|s\.?a\.?|s\.?a\.?r\.?l\.?|sci|ltd\.?|limited|llc|llp|plc|inc\.?|gmbh|ag|kg|ohg|b\.?v\.?|n\.?v\.?|sp\. z o\.?o\.?|a\.?s\.?|s\.?r\.?o\.?|kft\.?|zrt\.?|d\.o\.o\.?|aps|a\/s|ab|as|lda\.?|ооо|зао|ао)$/i;
  function greeting(T, name, lang) {
    const sex = MRS.test(name) ? 'f' : MR.test(name) ? 'm' : '';
    const words = name.replace(sex === 'f' ? MRS : MR, '').split(/\s+/).filter(Boolean);
    let dear = T.dear.x;
    if (sex && T.dear[sex]) {
      // The surname: from its particle ("De Rossi", "van der Berg"), the only word, the second of two; else the whole name. In
      // Spanish the first of the two surnames.
      const at = words.findIndex((w, i) => i > 0 && /^(de|del|della|dello|degli|dei|di|da|dal|dalla|do|dos|das|la|le|lo|li|van|von|vom|zu|ter|ten|af|av)$/i.test(w));
      const surname = (at > 0 ? words.slice(at) : words.length < 2 ? words : words.length === 2 || lang === 'es' ? words.slice(1, 2) : words).join(' ');
      // A language pack may give the salutation as a function of the surname (title after the name: zh, hu).
      dear = typeof T.dear[sex] === 'function' ? T.dear[sex](surname) : [T.dear[sex], surname].filter(Boolean).join(' ');
    } else if (name && !FIRM.test(name) && T.dear.n) dear = T.dear.n.replace('{}', name);
    else if (typeof dear === 'function') dear = dear('');
    return dear + T.dearEnd;
  }

  // "Modena, 23 December 2026": the town and the date, each when it is known.
  const placeDate = (ctx) => [ctx.s.municipality, known(Date.parse(ctx.m.reportDate)) ? ctx.DATE(ctx.m.reportDate) : ''].filter(Boolean).join(', ');

  function pTocLetter(ctx) {
    const { m, T, L } = ctx;
    const rows = ctx.sectionPage.summary != null ? [`<div class="toc-row toc-row--plain" data-toc-target="summary"><span class="toc-n">${ctx.sectionPage.summary}</span><span class="toc-no"></span><span class="toc-l">${esc(T.summaryTitle)}</span></div>`] : [];
    ctx.order.forEach((id) => {
      const sec = ctx.sections[id];
      if (!sec || ctx.sectionPage[id] == null) return;
      rows.push(`<div class="toc-row" data-toc-target="${id}"><span class="toc-n">${ctx.sectionPage[id]}</span><span class="toc-no">${String(sec.no).padStart(2, '0')}</span><span class="toc-l">${esc(sec.title)}</span></div>`);
    });
    const name = String((m.client && m.client.name) || '').trim();
    const b = ctx.brand;
    const band = b.showBand !== false ? `<div class="brand-band">${logoHtml(ctx, true, 'band')}<span>${esc(ctx.LD(b.tagline))}</span><span class="bb-web">${esc((m.office && m.office.web) || '')}</span></div>` : '';
    const showToc = ctx.on('toc');
    const showLetter = ctx.on('letter');
    const sig = isRaster(m.advisor && m.advisor.signature) ? `<img class="sign-img sign-img--letter" src="${esc(m.advisor.signature)}" alt="">` : '';
    const letter = !showLetter ? '' : `<div class="letter">
    <div class="letter-meta">${esc(placeDate(ctx))}</div>
    ${name ? `<div class="letter-to"><strong>${esc(name)}</strong>${L(m.client.role) ? `<br>${esc(L(m.client.role))}` : ''}</div>` : ''}
    <div class="letter-ref">${esc(T.subjectLine(m.reportNo || ''))}</div>
    <p>${esc(greeting(T, name, ctx.lang))}</p>
    ${txt(ctx, 'letter')}
    <div class="letter-sign"><span>${esc(T.regards)}</span>${sig}<strong>${esc(m.advisor && m.advisor.name)}</strong><span>${esc(ctx.who(m.advisor && m.advisor.role))}</span></div>
  </div>`;
    const toc = showToc ? `<nav class="toc"><div class="toc-title">${esc(T.toc)}</div>${rows.join('')}</nav>` : '';
    const head = showToc ? plainHead(T.tocKicker, T.tocTitle, 'toc') : plainHead(T.letterKicker, T.letterTitle, 'toc');
    return `${head}
<div class="toc-letter${showToc && showLetter ? '' : showToc ? ' toc-letter--toc' : ' toc-letter--letter'}">${toc}${letter}</div>
${band}`;
  }

  function pScope(ctx) {
    const { m, s, st, T, L } = ctx;
    const office = m.office || {};
    return `${secHead(ctx, 'scope')}
<div class="cols-2-1">
  <div>
    ${h3(sub(ctx, T.s11, 'scope'))}${paras(txt(ctx, 'purpose', false))}
    ${h3(sub(ctx, T.s12, 'scope'))}
    <blockquote class="def">${esc(T.mvDef)}<cite>${esc(T.mvCite)}</cite></blockquote>
    <p>${esc(T.mvNote(I().currencyName(ctx.lang), !!(s.parking || s.storage)))}</p>
    ${h3(sub(ctx, T.s13, 'scope'))}${ul(listItems(txt(ctx, 'scope', false)))}
  </div>
  <aside class="side">
    <div class="facts">
      ${(m.client || {}).name ? `<div class="fact"><span>${esc(T.applicant)}</span><strong>${esc(m.client.name)}</strong><em>${esc(L(m.client.role))}</em></div>` : ''}
      ${(m.advisor || {}).name || ctx.agency ? `<div class="fact"><span>${esc(T.advisor)}</span><strong>${esc((m.advisor || {}).name)}</strong><em>${esc([ctx.agency, office.license ? `${T.license} ${office.license}` : ''].filter(Boolean).join(' · '))}</em></div>` : ''}
      ${m.visitDate ? `<div class="fact"><span>${esc(T.visitDate)}</span><strong>${ctx.DATE(m.visitDate)}</strong></div>` : ''}
      <div class="fact"><span>${esc(T.valuationDate)}</span><strong>${ctx.DATE(m.valuationDate)}</strong></div>
      <div class="fact"><span>${esc(T.reportDate)}</span><strong>${ctx.DATE(m.reportDate)}</strong></div>
      <div class="fact"><span>${esc(T.validity)}</span><strong>${esc(T.months(st.validityMonths || m.validityMonths || 6))}</strong></div>
      ${m.reportNo || m.internalRef ? `<div class="fact"><span>${esc(T.reference)}</span><strong>${esc(m.reportNo || T.internalRef(m.internalRef))}</strong>${m.reportNo && m.internalRef ? `<em>${esc(T.internalRef(m.internalRef))}</em>` : ''}</div>` : ''}
    </div>
  </aside>
</div>
${h3(sub(ctx, T.s14, 'scope'))}
<div class="std-grid">${(ctx.cty.cc === 'ES' ? T.stds : T.stds.slice(0, 3).concat(ctx.cty.std ? [[ctx.cty.std, T.stdNational(ctx.cty.name)]] : [])).map((x) => `<div class="std"><strong>${esc(x[0])}</strong><p>${esc(x[1])}</p></div>`).join('')}</div>
<div class="callout callout--warn"><strong>${esc(T.natureTitle)}</strong> ${T.nature(esc(ctx.network), { reserved: esc(ctx.cty.reserved), law: esc(ctx.cty.law), sale: ctx.sale })}</div>`;
  }

  function pLocation(ctx) {
    const { s, T } = ctx;
    const A = AS().maps || {};
    const pts = [{ lat: s.lat, lon: s.lon, kind: 'subject', label: T.property, name: [s.address, s.floorDoor].filter(Boolean).join(', ') }]
      .concat(ctx.comps.map((x) => ({ lat: x.c.lat, lon: x.c.lon, kind: x.r.include ? 'comp' : 'ref', label: x.c.id, name: [x.c.id, x.c.address].filter(Boolean).join(' · ') })));
    const poiPts = ctx.pois.map((p, i) => ({ lat: p.lat, lon: p.lon, kind: 'poi', label: String(i + 1), name: p.nameL }));
    const microOpts = { base: baseMap(ctx), provider: mapProv(ctx), title: T.situation, saturate: 0.35, markerScale: 1.75, aspect: 1.23, uiScale: 1.6, ink: ctx.P.deep };
    const useEmbedded = (mp) => mp && mp.tiles && hasLL(s) && Math.abs(CH().project(mp.z, s.lat, s.lon)[0] - mp.x0 - mp.w / 2) < mp.w && Math.abs(CH().project(mp.z, s.lat, s.lon)[1] - mp.y0 - mp.h / 2) < mp.h;
    const microPts = [pts[0]].concat(pts.slice(1)).concat(poiPts).filter(hasLL);
    const micro = useEmbedded(A.micro) ? CH().map(A.micro, microPts, microOpts) : (hasLL(s) ? CH().map({ z: mapZoom(ctx, 'micro', 16), center: [s.lat, s.lon], w: 840, h: 560 }, microPts, microOpts) : '');
    const over = useEmbedded(A.overview) ? CH().map(A.overview, pts.filter(hasLL), { title: T.sampleMap, saturate: 0.3, markerScale: 1.55, aspect: 0.6, uiScale: 1.45, ink: ctx.P.deep })
      : (hasLL(s) ? CH().map({ z: mapZoom(ctx, 'overview', 15), center: [s.lat, s.lon], w: 620, h: 1030 }, pts.filter(hasLL), { base: baseMap(ctx), provider: mapProv(ctx), title: T.sampleMap, saturate: 0.3, markerScale: 1.55, aspect: 0.6, uiScale: 1.45, ink: ctx.P.deep }) : '');
    const near = ctx.pois.map((p, i) => (p.d == null ? '' : `<tr><td><span class="poi-n">${i + 1}</span>${esc(p.nameL)}</td><td class="num">${ctx.KM(p.d)}</td></tr>`)).join('');
    const around = listItems(txt(ctx, 'environment', false));
    const maps = !micro && !over ? '' : `<div class="maps">
  <div class="maps-left">
    <figure class="map-fig">${micro}<figcaption><strong>${esc(T.situation)}</strong> ${esc(T.situationCap)}</figcaption></figure>
    ${near ? `${h3(T.distances, T.straight)}
    <table class="tbl tbl--compact"><tbody>${near}</tbody></table>` : ''}
  </div>
  <figure class="map-fig map-fig--tall">${over}<figcaption><strong>${esc(T.sampleMap)}</strong> <i class="dot dot--subject"></i> ${esc(T.property)} · <i class="dot dot--comp"></i> ${esc(T.compsIn)} · <i class="dot dot--ref"></i> ${esc(T.refsOut)}</figcaption></figure>
</div>`;
    const words = txt(ctx, 'location');
    return `${secHead(ctx, 'location')}
${words ? `<div class="lead">${words}</div>` : ''}
${maps}
${around.length ? h3(T.environment) + ul(around, 'bullets bullets--2col').replace('>', ` style="--rows:${Math.ceil(around.length / 2)}">`) : ''}`;
  }

  function pDescription(ctx) {
    const { s, T, N } = ctx;
    const F = T.feats;
    const feats = [[F.lift, s.elevator], [F.exterior, s.exterior], [F.ac, s.ac], [F.heating, s.heating], [F.intercom, s.intercom],
      [F.terrace, (MCA().outdoorArea(s) || 0) > (s.galleryM2 || 0) || (known(s.terraceM2) ? false : null)], [F.gallery, (s.galleryM2 || 0) > 0 || (known(s.galleryM2) ? false : null)], [F.parking, s.parking], [F.storage, s.storage], [F.pool, s.pool]]
      // What there is. What there is not: after a visit, or when somebody said it (null: nobody did).
      .filter((f, i) => f[1] || (f[1] !== null && (i < 2 || ctx.m.visitDate)));
    const one = (n, word) => [n, +n === 1 ? T.auto.one(word) : word];
    const kpis = [one(s.bedrooms, T.miniBed), one(s.bathrooms, T.miniBath), [known(s.floor) ? ctx.floorName(s.floor) : '', T.miniFloor], [s.neighbours, T.miniNeighbours]].filter((k) => k[0] !== '' && k[0] != null);
    const idRows = [
      [T.idAddress, `${s.address || ''}${s.floorDoor ? ', ' + s.floorDoor : ''}`], [T.idTown, `${[s.postalCode, s.municipality].filter(Boolean).join(' ')}${s.province ? ` (${s.province})` : ''}`],
      [T.idZone, s.zone], [T.idType, ctx.typeLong], [T.idUse, ctx.use], [T.idYear, s.yearBuilt],
      [T.idOrient, cap(ctx.orient(s.orientation))], [T.idFees, known(s.communityFee) ? T.perMonth(N(s.communityFee)) : ''],
      [T.idUtilities, [s.electricity ? `${T.electricity} ${s.electricity}` : '', s.gas ? `${T.gas} ${s.gas}` : ''].filter(Boolean).join(' · ')],
      [T.idEnergy, s.energyCert ? T.energyClass(s.energyCert) : T.notProvided],
    ].filter((r) => String(r[1] || '').trim());
    const inside = roomsIn(s, 'in');
    const tm = inside.some((r) => +r.m2 > 0) ? `<figure class="tm-fig">${CH().treemap({ items: inside.map((r) => ({ label: RM().name(r.name, ctx.lang), value: +r.m2 || 0, group: roomGroup(r.name) })), width: 660, height: 132, title: T.programme(ctx.noun) })}
<figcaption>${esc(T.programme(ctx.noun))} · ${T.groups.map((g, i) => `<i class="sw sw${i}"></i>${esc(g)}`).join(' ')}</figcaption></figure>` : '';
    ctx.descNo = 0;
    const part = (label, html) => (html ? `${h3(nth(ctx, label))}${html}` : '');
    return `${secHead(ctx, 'description')}
<div class="desc-top">
  <div>${h3(nth(ctx, T.s31))}<table class="kv"><tbody>${idRows.map((r) => `<tr><th>${esc(r[0])}</th><td>${esc(r[1])}</td></tr>`).join('')}</tbody></table></div>
  ${feats.length || kpis.length ? `<div>${feats.length ? `${h3(T.equipment)}<div class="feats">${feats.map((f) => `<div class="feat ${f[1] ? 'on' : 'off'}"><i></i>${esc(f[0])}</div>`).join('')}</div>` : ''}
    ${kpis.length ? `<div class="mini-kpis">${kpis.map((k) => `<div><strong>${esc(k[0])}</strong><span>${esc(k[1])}</span></div>`).join('')}</div>` : ''}
  </div>` : ''}
</div>
${part(T.s32, txt(ctx, 'building'))}
${part(T.s33(ctx.noun), txt(ctx, 'dwelling') + tm)}
${part(T.s34, txt(ctx, 'condition'))}
${part(T.s35, txt(ctx, 'annexes'))}`;
  }

  function pSurfaces(ctx) {
    const { s, res, T, L, N, M2 } = ctx;
    // Inside, outside and annexes: only the rooms inside make the usable area.
    const inside = roomsIn(s, 'in');
    const annex = roomsIn(s, 'annex');
    const rooms = inside.length ? inside : annex;
    const open = openRooms(s, ctx.lang);
    const groups = T.groups.map((g) => ({ label: g, value: 0 }));
    inside.forEach((r) => { groups[roomGroup(r.name)].value += +r.m2 || 0; });
    const useful = res.usefulArea || 0;
    const outdoor = MCA().outdoorArea(s) || 0;
    const ratio = s.areaBuilt && useful ? s.areaBuilt / (useful + outdoor) : null;
    const refA = M2(res.refArea, res.refArea % 1 ? 2 : 0);
    // Spanish references have 20 characters: the first 14 name the parcel, the last 6 the unit. Other countries' references
    // are shown whole, and the Spanish source is named only for Spanish properties.
    const isES = ctx.cty.cc === 'ES';
    const unitRef = (r) => (isES && /^[0-9A-Z]{20}$/i.test(String(r || '').replace(/\s+/g, '')) ? String(r).replace(/\s+/g, '').slice(14) : String(r || ''));
    const cat = () => (ctx.cad ? `${h3(nth(ctx, T.s39), isES ? T.catSource : '')}
<div class="cat-box">
  <div><span>${esc(T.catParcel)}</span><strong>${esc(s.cadastralParcel || '—')}</strong></div>
  <div><span>${esc(T.catUnit(s.floorDoor || ''))}</span><strong>${esc(unitRef(s.cadastralRef) || '—')}${s.cadastralRefAlt ? ` / ${esc(unitRef(s.cadastralRefAlt))}` : ''}</strong>${s.cadastralRefAlt ? `<em>${esc(T.catStair)}</em>` : ''}</div>
  <div><span>${esc(T.catAddress)}</span><strong>${esc(s.cadastralAddress || '—')}</strong></div>
  <div><span>${esc(T.catUseYear)}</span><strong>${esc(L(s.cadastralUse) || '—')} · ${esc(s.cadastralYear || '—')}</strong></div>
  <div><span>${esc(T.catBuilt)}</span><strong>${M2(s.areaBuiltCommon, 0)}</strong>${s.cadastralPrivate ? `<em>${esc(T.catSplit(M2(s.cadastralPrivate, 0), M2(s.cadastralCommon, 0)))}</em>` : ''}</div>
  <div><span>${esc(T.catShare)}</span><strong>${s.cadastralShare != null ? ctx.PCT(s.cadastralShare / 100, 4) : '—'}</strong></div>
</div>
${s.cadastralAddress && s.cadastralRef ? `<p class="note">${esc(T.catNote(s.cadastralAddress.split(',')[0], [s.cadastralRef, s.cadastralRefAlt].filter(Boolean).join(' · ')))}</p>` : ''}` : '');
    // Rooms and outdoor spaces, each with its area; without a visit nobody measured them.
    const row = (r) => `<tr><td><i class="sw sw${roomGroup(r.name)}"></i>${esc(RM().name(r.name, ctx.lang))}</td><td class="num">${+r.m2 > 0 ? N(+r.m2, 2) : '—'}</td></tr>`;
    const table = !rooms.length && !outdoor ? '' : `<div>${h3(nth(ctx, T.s36), ctx.m.visitDate ? T.measured : '')}
    <table class="tbl rooms"><thead><tr><th>${esc(T.room)}</th><th class="num">m²</th></tr></thead><tbody>
      ${rooms.map(row).join('')}
      ${useful ? `<tr class="sub"><td>${esc(T.usefulInt)}</td><td class="num">${N(useful, 2)}</td></tr>` : ''}
      ${(open.length ? open.map((r) => [r.name, r.m2]) : [[T.terrace, s.terraceM2], [T.gallery, s.galleryM2]]).filter((x) => x[1] > 0).map((x) => `<tr><td>${esc(x[0])}</td><td class="num">${N(x[1], 2)}</td></tr>`).join('')}
      ${useful && outdoor ? `<tr class="tot"><td>${esc(T.usefulTotal)}</td><td class="num">${N(useful + outdoor, 2)}</td></tr>` : ''}
      ${inside.length ? annex.map(row).join('') : ''}
    </tbody></table></div>`;
    // The origin of an area is named when it is known: the measurement of the visit, the cadastre.
    const from = (label, yes) => esc(yes ? label : noNote(label));
    const summary = `<div>${h3(nth(ctx, T.s37))}
    <table class="tbl"><tbody>
      ${useful ? `<tr><td>${from(T.rUseful, ctx.m.visitDate)}</td><td class="num">${M2(useful)}</td></tr>` : ''}
      ${useful && outdoor ? `<tr><td>${esc(T.rUsefulOut)}</td><td class="num">${M2(useful + outdoor)}</td></tr>` : ''}
      ${s.areaBuilt ? `<tr><td>${from(T.rBuilt, ctx.cad)}</td><td class="num">${M2(s.areaBuilt, 0)}</td></tr>` : ''}
      ${s.areaBuiltCommon ? `<tr><td>${from(T.rBuiltCommon, ctx.cad)}</td><td class="num">${M2(s.areaBuiltCommon, 0)}</td></tr>` : ''}
      <tr class="tot"><td>${esc(T.rRef)}</td><td class="num">${refA}</td></tr>
    </tbody></table>
    <div class="callout">${T.criterion(esc(T.basis[ctx.st.areaBasis || 'built'] || T.basis.built), esc(refA))}${ratio ? esc(T.ratio(N(ratio, 2))) : ''}</div>
  </div>`;
    const bar = !groups.some((g) => g.value > 0) ? '' : `${h3(nth(ctx, T.s38))}
${CH().segBar({ parts: groups, width: 640, title: T.s38.replace(/^[\d.]+\s*/, '') })}
<div class="seg-legend">${groups.map((g, i) => (g.value > 0 ? `<span><i class="sw sw${i}"></i>${esc(g.label)} · ${M2(g.value)}</span>` : '')).join('')}</div>`;
    return `${secHead(ctx, 'description', true)}
${table ? `<div class="surf-grid">
  ${table}
  ${summary}
</div>` : summary}
${bar}
${cat()}
<div class="callout callout--muted defs"><strong>${esc(T.defsTitle)}</strong> ${esc(ctx.cty.cc === 'ES' ? T.defsSrc : T.defsSrcCountry(ctx.cty.area))}
${T.defs.map((d) => `<span><b>${esc(d[0])}:</b> ${esc(typeof d[1] === 'function' ? d[1](ctx.cty.cc === 'ES') : d[1])}</span>`).join('')}</div>`;
  }

  function pMarket(ctx) {
    const { mk, T, L, PM2, PCT, N, res, lang } = ctx;
    const series = (mk.series || []).filter((p) => /^\d{4}-\d{2}/.test(p.m || '')).map((p, i) => ({ label: I().monthShort(+p.m.slice(5, 7) - 1, lang) + (p.m.slice(5, 7) === '01' || i === 0 ? ' ' + p.m.slice(2, 4) : ''), v: p.v }));
    const districts = (mk.districts || []).filter((d) => d.v > 0).slice().sort((a, b) => b.v - a.v);
    const seriesMax = (mk.series || []).length ? Math.max.apply(null, mk.series.map((p) => p.v)) : null;
    const month = L(mk.month);
    const tiles = [
      mk.cityAvg > 0 && [PM2(mk.cityAvg), T.kAvg, [ctx.s.municipality, month].filter(Boolean).join(' · ')],
      known(mk.yoy) && [PCT(mk.yoy, 1, true), T.kYoy, seriesMax != null && mk.cityAvg >= seriesMax ? T.kSeriesMax : T.kLast12],
      known(mk.qoq) && [PCT(mk.qoq, 1, true), T.kQoq, known(mk.mom) ? `${T.mom} ${PCT(mk.mom, 1, true)}` : ''],
      [PM2(res.unitTotal), T.kSubject, T.kSubjectSub],
    ].filter(Boolean);
    // Each panel only with its data: one figure is not a trend.
    const trend = series.length < 2 ? '' : `<div class="panel">${h3(T.trendTitle(ctx.s.municipality || ''), T.trendSub)}${CH().line({ points: series, unit: CUR() + '/m²', width: 660, height: 190, title: T.trendTitle(ctx.s.municipality || '') })}</div>`;
    const areas = !districts.length ? '' : `<div class="panel">${h3(T.districtsTitle, [`${CUR()}/m²`, month].filter(Boolean).join(' · '))}${CH().hbars({ items: districts.map((d) => ({ label: d.name, value: d.v })), ref: mk.cityAvg > 0 ? { value: mk.cityAvg, label: T.cityAvgRef(N(mk.cityAvg)) } : null, min: 0, width: 330, labelW: 118, rowH: 21, top: 30, unit: CUR() + '/m²', title: T.districtsTitle })}</div>`;
    const text = `<div class="mkt-text">${txt(ctx, 'market')}</div>`;
    return `${secHead(ctx, 'market')}
<div class="kpis kpis--4"${tiles.length < 4 ? ` style="grid-template-columns:repeat(${tiles.length},1fr)"` : ''}>${tiles.map((k) => `<div class="kpi"><div class="kpi-v">${esc(k[0])}</div><div class="kpi-l">${esc(k[1])}</div><div class="kpi-s">${esc(k[2])}</div></div>`).join('')}</div>
${trend}
${areas ? `<div class="mkt-grid">
  ${areas}
  ${text}
</div>` : text}
${(mk.references || []).length ? `<table class="tbl tbl--compact refs"><thead><tr><th>${esc(T.otherRefs)}</th><th class="num">${esc(T.value)}</th></tr></thead><tbody>${mk.references.map((r) => `<tr><td>${esc(L(r.label))}</td><td class="num">${esc(L(r.value))}</td></tr>`).join('')}</tbody></table>` : ''}
${L(mk.source) ? `<p class="note">${esc(T.mainSource(L(mk.source), shortUrl(mk.sourceUrl)))}</p>` : ''}`;
  }

  // The correction for the time, in % a year: nothing to say of a trend of zero.
  const trendOf = ({ st, PCT }) => (st.timeAdjust !== false && +st.timeTrendAnnual ? PCT(st.timeTrendAnnual, 1) : '');

  function pMethod(ctx) {
    const { st, T, N, PCT } = ctx;
    const uniform = st.scalePreset === 'uniform10';
    const neg = MCA().negotiationDefault(st);
    const formulas = ['', 'P′ = P × K<sub>neg</sub> × K<sub>t</sub> − V<sub>a</sub>', 'p<sub>i</sub> = P′<sub>i</sub> / S<sub>i</sub>',
      'p<sub>h,i</sub> = p<sub>i</sub> × ∏<sub>j</sub> k<sub>ij</sub> ; k<sub>ij</sub> = 1 + n<sub>ij</sub> · δ<sub>j</sub>',
      'w<sub>i</sub> = f<sub>i</sub> × max(0.2, 1 − Σ<sub>j</sub>|k<sub>ij</sub> − 1|)', 'V = p* × S<sub>ref</sub> + V<sub>a</sub> ; p* = Σ w<sub>i</sub> p<sub>h,i</sub> / Σ w<sub>i</sub>'];
    const stepText = (x, i) => (typeof x[1] === 'function' ? (i === 1 ? x[1](N(neg, 2), trendOf(ctx)) : i === 2 ? x[1]((T.compArea || {})[st.areaBasis] || (T.compArea || {}).built || '') : x[1](uniform)) : x[1]);
    const deltaOf = (f) => (uniform ? 0.1 : f.delta);
    const ci = Math.round((ctx.res.stats.ciLevel || 0.95) * 100);
    return `${secHead(ctx, 'method')}
<div class="lead">${txt(ctx, 'methodIntro')}</div>
<ol class="steps">${T.steps.map((x, i) => `<li><span class="step-n">${i + 1}</span><div><h4>${esc(x[0])}</h4><p>${esc(stepText(x, i))}</p>${formulas[i] ? `<div class="formula">${formulas[i]}</div>` : ''}</div></li>`).join('')}</ol>
<div class="meth-grid">
  <div>${h3(T.factorsTitle)}
    <table class="tbl tbl--compact factors"><thead><tr><th>${esc(T.factor)}</th><th class="num">${esc(T.deltaLevel)}</th><th class="num">${esc(T.max)}</th></tr></thead><tbody>
    ${ctx.factors.map((f) => `<tr><td><strong>${esc(f.label)}</strong><span class="fdesc">${esc(f.desc)}</span></td><td class="num">${PCT(deltaOf(f), 1)}</td><td class="num">±${PCT(deltaOf(f) * 2, 0)}</td></tr>`).join('')}
    </tbody></table></div>
  <div>${h3(T.scaleTitle, T.scaleSub)}
    <table class="tbl tbl--compact scale"><thead><tr><th>${esc(T.level)}</th><th class="num">n</th><th class="num">${esc(T.kAt5)}</th></tr></thead><tbody>
    ${MCA().LEVELS.map((l, li) => `<tr><td>${esc((ctx.T.engine && ctx.T.engine.levels && ctx.T.engine.levels[li]) || l[ctx.lang] || l.en)}</td><td class="num">${l.v > 0 ? '+' : l.v < 0 ? '−' : ''}${Math.abs(l.v)}</td><td class="num">${N(1 + l.v * 0.05, 3)}</td></tr>`).join('')}
    </tbody></table>
    <div class="callout">${T.scaleRead}</div>
    <div class="callout callout--muted">${T.controls(ci)}</div>
  </div>
</div>`;
  }

  // ---------- method applied in this valuation (facts from src/js/method.js) ----------
  // Rows of the method table by part: 0 approach, 1 evidence, 2 adjustment, 3 weights and estimator, 4 confidence
  // interval, 5 uncertainty. Values are HTML-escaped here.
  function methodRows(ctx, F, rob) {
    const { T, N, PCT, EUR, L } = ctx;
    const X = T.ma;
    const rows = {};
    const add = (p, label, value) => { if (value) (rows[p] = rows[p] || []).push([label, esc(value)]); };
    add(0, X.approach, X.approachName);
    if (F.approach.active) {
      add(0, X.weightsAp, F.approach.used.map((k) => `${(T.ap.names || {})[k] || k} ${PCT(F.approach.weights[k] || 0, 0)}`).join(' · '));
      add(0, X.reason, L(F.approach.reason) || '—');
    }
    add(0, X.notComputed, F.approach.notComputed.map((a) => (X.apNames || {})[a] || a).join(' · '));
    const ev = F.evidence;
    add(1, X.comps, X.compsVal(ev.used, ev.total));
    add(1, X.sources, Object.keys(ev.bySource).map((k) => `${X.src[k] || k}: ${ev.bySource[k]}`).join(' · '));
    if (ev.dateFrom) add(1, X.dates, ev.dateFrom === ev.dateTo ? ctx.DATE(ev.dateFrom) : `${ctx.DATE(ev.dateFrom)} – ${ctx.DATE(ev.dateTo)}`);
    add(1, X.time, ev.time.on ? X.timeVal(PCT(ev.time.trend, 1), N(Math.round(ev.time.monthsMax), 0)) : X.timeNone);
    const ng = ev.negotiation;
    add(1, X.neg, [ng.onDefault ? X.negVal(N(ng.value, 2), ng.onDefault) + inBrackets(ctx.lang, ng.starting && X.negStart) : '', ng.own ? X.negOwn(ng.own) : ''].filter(Boolean).join('; ') || X.negClosed);
    add(1, X.negReason, L(ng.reason));
    const fs = F.adjustment.factors;
    if (fs.length) {
      const ds = fs.map((f) => f.delta);
      add(2, X.factors, X.factorsVal(fs.length, PCT(Math.min(...ds), 1), PCT(Math.max(...ds), 1)));
      const label = (id) => (ctx.factors.find((x) => x.id === id) || {}).label || id;
      const own = fs.filter((f) => f.origin === 'valuer').map((f) => `${label(f.id)} ${PCT(f.delta, 1)}${f.source ? ` (${f.source})` : ''}`);
      add(2, X.origin, X.originVal(fs.length - own.length, own.length) + (own.length ? ` — ${own.join('; ')}` : ''));
    }
    add(2, X.ovr, F.adjustment.overrides ? X.ovrVal(F.adjustment.overrides) : X.none);
    add(3, X.weight, X.weightVal);
    add(3, X.estimator, (T.est || {})[F.weights.estimator] || F.weights.estimator);
    if (F.ci) {
      add(4, X.level, X.levelVal(PCT(F.ci.level, 0), N(F.ci.nEff, 1), F.ci.n));
      add(4, X.unit, `${ctx.PM2(F.ci.low)} – ${ctx.PM2(F.ci.high)}`);
      add(4, X.meaning, X.meaningVal + (F.ci.approx ? ` ${X.approx}` : ''));
    }
    if (F.mc && rob) {
      const K = uncertaintyKpis(ctx.state, ctx.res, rob);
      add(5, X.mc, X.mcVal(EUR(K.p10), EUR(K.p50), EUR(K.p90), PCT(K.half, 1), N(F.mc.n)));
    }
    if (F.loo) add(5, X.loo, X.looVal(PCT(F.loo.maxAbs, 1), F.loo.id));
    if (F.mc) add(5, X.assumptions, T.uncMethod(N(F.mc.n)));
    return rows;
  }
  function methodTable(ctx, rows, parts) {
    const X = ctx.T.ma;
    return `<table class="tbl tbl--compact ma">${parts.filter((p) => rows[p]).map((p, i) => `<tbody><tr><th colspan="2">${i + 1}. ${esc(X.sec[p])}</th></tr>` +
      rows[p].map(([l, v]) => `<tr><td class="ma-l">${esc(l)}</td><td>${v}</td></tr>`).join('') + '</tbody>').join('')}</table>`;
  }
  // Technical report: a page after the method with what was done in this valuation, its limits and the reference.
  function pMethodApplied(ctx) {
    const X = ctx.T.ma;
    const rob = ctx.rob();
    const F = MT().facts(ctx.state, ctx.res, rob);
    return `${secHead(ctx, 'method', true)}
${h3(X.title, X.sub)}
${methodTable(ctx, methodRows(ctx, F, rob), [0, 1, 2, 3, 4, 5])}
${h3(X.sec[6])}${ul(X.limits)}
<p class="note">${esc(X.ref(ctx.DATE(F.doc.date)))}</p>`;
  }
  // Client report (method detail off): the short method chapter — approach, evidence, confidence interval, uncertainty.
  function pMethodShort(ctx) {
    const X = ctx.T.ma;
    const rob = ctx.rob();
    const F = MT().facts(ctx.state, ctx.res, rob);
    return `${secHead(ctx, 'method')}
<div class="lead">${txt(ctx, 'methodIntro')}</div>
${methodTable(ctx, methodRows(ctx, F, rob), [0, 1, 4, 5])}
<p class="note">${esc(X.ref(ctx.DATE(F.doc.date)))}</p>`;
  }

  // Distances need the coordinates of the property and of a comparable.
  const far = (ctx) => ctx.comps.some((x) => x.r.distanceKm != null);

  const hasRooms = (c) => known(c.bedrooms) || known(c.bathrooms);
  // The columns of the sample: heading, class, cell, and whether a comparable has the datum. A column that would be empty
  // from top to bottom is not printed.
  function sampleColumns(ctx) {
    const { T, N } = ctx;
    const H = T.th;
    return [
      [H.id, '', (c, r) => `<span class="badge${r.include ? '' : ' badge--ref'}">${esc(c.id)}</span>`],
      [esc(H.loc), '', (c) => `<strong>${esc(c.address)}</strong><span class="sub">${esc(c.zone)}</span>`, (c) => c.address || c.zone],
      [esc(H.dist), 'num', (c, r) => ctx.KM(r.distanceKm), (c, r) => r.distanceKm != null],
      [esc(H.price), 'num', (c) => N(c.price)],
      [H.m2, 'num', (c) => N(c.areaBuilt)],
      [H.pm2, 'num', (c, r) => N(r.unitAsk)],
      [esc(H.db), 'c', (c) => (hasRooms(c) ? `${c.bedrooms ?? '—'}/${c.bathrooms ?? '—'}` : ''), hasRooms],
      [esc(H.floor), 'c', (c) => [known(c.floor) ? esc(ctx.floorName(c.floor)) : '', c.elevator ? T.lift : ''].filter(Boolean).join(' · '), (c) => known(c.floor) || c.elevator],
      [esc(H.year), 'c', (c) => (c.newBuild ? esc(T.newBuild) : c.yearBuilt), (c) => c.newBuild || c.yearBuilt],
      [esc(H.state), '', (c) => (c.condition ? esc(ctx.cond(c.condition)) : ''), (c) => c.condition],
      [esc(H.annex), 'c', (c) => [c.parking ? T.annexP : '', c.storage ? T.annexT : ''].filter(Boolean).join('+'), (c) => c.parking || c.storage],
    ].filter(([, , , has]) => !has || ctx.comps.some((x) => has(x.c, x.r)));
  }
  // The legend of the table: bedrooms and bathrooms, lift, parking space, storage room (each when the table has it), prices.
  function sampleLegend(ctx) {
    const parts = ctx.T.sampleNote(ctx.daySeen ? ctx.DATE(ctx.daySeen) : '', ctx.comps.some((x) => x.c.approxLocation), ctx.priceKind, far(ctx)).split(' · ');
    const says = [hasRooms, (c) => c.elevator, (c) => c.parking, (c) => c.storage];
    return parts.filter((p, i) => !says[i] || ctx.comps.some((x) => says[i](x.c))).join(' · ');
  }

  function pSample(ctx) {
    const { T, L } = ctx;
    const cols = sampleColumns(ctx);
    const row = (x, cls) => `<tr${cls ? ` class="${cls}"` : ''}>${cols.map(([, k, cell]) => `<td${k ? ` class="${k}"` : ''}>${cell(x.c, x.r) || '—'}</td>`).join('')}</tr>`;
    return `${secHead(ctx, 'sample')}
<div class="lead">${txt(ctx, 'sample')}</div>
<table class="tbl sample"><thead><tr>${cols.map(([head, k]) => `<th${k ? ` class="${k}"` : ''}>${head}</th>`).join('')}</tr></thead>
<tbody>${ctx.used.map((x) => row(x)).join('')}
${ctx.excluded.length ? `<tr class="grp"><td colspan="${cols.length}">${esc(T.excludedGroup)}</td></tr>${ctx.excluded.map((x) => row(x, 'ref')).join('')}` : ''}</tbody></table>
<p class="note">${esc(sampleLegend(ctx))}</p>
${ctx.excluded.length ? `<div class="callout callout--muted"><h4>${esc(T.exclusionReasons)}</h4>${ctx.excluded.map((x) => `<p><span class="badge badge--ref">${esc(x.c.id)}</span> ${x.c.address ? `<strong>${esc(x.c.address)}.</strong> ` : ''}${esc(L(x.c.excludeReason) || (x.c.include === false ? T.excludedByValuer : T.noPriceArea))}</p>`).join('')}</div>` : ''}
${ctx.told.place && ctx.told.layout ? `<div class="callout">${T.selection(esc(ctx.s.zone || ''), ctx.flat)}</div>` : ''}`;
  }

  // The data of the cards: name, value, and whether a comparable has it (a datum of no comparable has no row).
  function cardRows(ctx) {
    const { T, N, M2 } = ctx;
    const C = T.card;
    // Yes, no or a dash: the listing did not say it.
    const said = (v) => (v == null ? '—' : ctx.yes(v));
    const pair = (a, b) => `${said(a)} / ${said(b)}`;
    const open = (c) => (c.terraceM2 || 0) + (c.gardenM2 || 0);
    return [
      [C.db, (c) => `${c.bedrooms ?? '—'} / ${c.bathrooms ?? '—'}`, hasRooms], [C.floor, (c) => ctx.floorName(c.floor), (c) => known(c.floor)], [C.lift, (c) => said(c.elevator), (c) => c.elevator != null],
      [C.year, (c) => (c.newBuild ? T.newBuildLong : c.yearBuilt), (c) => c.newBuild || c.yearBuilt], [C.state, (c) => ctx.cond(c.condition), (c) => c.condition], [C.orient, (c) => cap(ctx.orient(c.orientation)), (c) => c.orientation],
      [C.outdoor, (c) => M2(open(c), 0), open], [C.ps, (c) => pair(c.parking, c.storage), (c) => c.parking != null || c.storage != null],
      [C.pg, (c) => pair(c.pool, c.garden), (c) => c.pool != null || c.garden != null], [C.energy, (c) => (c.energyCert ? T.energyClass(c.energyCert) : T.kwh(N(c.energyKwh))), (c) => c.energyCert || c.energyKwh],
    ].filter(([, , has]) => ctx.comps.some((x) => has(x.c)));
  }
  // Do the cards say more than the table of the sample and the one of the adjustments?
  const hasCards = (ctx) => cardRows(ctx).length > 0 || ctx.comps.some(({ c }) => ctx.L(c.description) || c.url || c.sourceName);

  function compCard(ctx, x, rows) {
    const { T, N, EUR, M2, L } = ctx;
    const c = x.c;
    const r = x.r;
    const source = [c.sourceName, shortUrl(c.url)].filter(Boolean).join(' · ');
    return `<article class="comp-card${r.include ? '' : ' comp-card--ref'}">
  <header><span class="badge${r.include ? '' : ' badge--ref'}">${esc(c.id)}</span><div class="cc-t"><strong>${esc(c.address)}</strong><span>${esc([c.zone, r.distanceKm != null ? ctx.KM(r.distanceKm) : ''].filter(Boolean).join(' · '))}</span></div><span class="chip ${r.include ? 'chip--in' : 'chip--out'}">${esc(r.include ? T.inCalc : T.refOnly)}</span></header>
  <div class="cc-price"><strong>${EUR(c.price)}</strong><span>${ctx.PM2(r.unitAsk)} · ${M2(c.areaBuilt, 0)}${c.areaUseful ? ` (${esc(T.usefulAbbr(M2(c.areaUseful, 0)))})` : ''}</span></div>
  <dl class="cc-data">${rows.map(([name, value, has]) => `<div><dt>${esc(name)}</dt><dd>${esc(has(c) ? value(c) : '—')}</dd></div>`).join('')}</dl>
  <p class="cc-desc"><span>${esc(L(c.description))}</span></p>
  ${r.include ? `<div class="cc-res"><span>${esc(T.homogenized)}</span><strong>${ctx.PM2(r.unitHomog)}</strong><span>${esc(T.kWeight(N(r.kTotal, 3), N(r.weight, 2)))}</span></div>` : `<div class="cc-res cc-res--ref">${esc(L(c.excludeReason))}</div>`}
  ${source ? `<footer>${esc(source)}</footer>` : ''}
</article>`;
  }

  const pCards = (ctx, chunk) => `${secHead(ctx, 'sample', true)}\n<div class="card-grid">${chunk.map((x) => compCard(ctx, x, cardRows(ctx))).join('')}</div><!--grid-->`;

  // Six cards on a page; four when their words are too many for six.
  const cardPages = (ctx) => { const six = chunks(ctx.comps, 6, 2); return six.every((ch) => roomy(ctx, (c) => pCards(c, ch))) ? six : chunks(ctx.comps, 4, 2); };

  const LVL_SYM = { 2: '++', 1: '+', 0: '=', '-1': '−', '-2': '−−' };
  function pHomog(ctx, chunk, idx, pages) {
    const { T, N, PCT } = ctx;
    const cols = chunk;
    // A comparison that nobody could make: neither equal nor different, no adjustment.
    const blank = (x, f) => { const y = x.r.factors.find((z) => z.id === f.id); return !!y && !y.known; };
    const shown = ctx.factors.filter((f) => !ctx.lacking.includes(f));
    const gaps = shown.some((f) => ctx.used.some((x) => blank(x, f)));
    const row = (label, fn, cls) => `<tr class="${cls || ''}"><td>${esc(label)}</td>${cols.map((x) => `<td class="num">${fn(x)}</td>`).join('')}</tr>`;
    const factorRows = shown.map((f) => `<tr><td>${esc(f.label)}</td>${cols.map((x) => {
      const fr = x.r.factors.find((y) => y.id === f.id) || { level: 0, k: 1 };
      return `<td class="num"><span class="lvl lvl${fr.level > 0 ? 'p' : fr.level < 0 ? 'n' : 'z'}">${blank(x, f) ? '·' : LVL_SYM[fr.level]}</span><span class="k${fr.overridden ? ' ovr' : ''}">${N(fr.k, 3)}${fr.overridden ? '*' : ''}</span></td>`;
    }).join('')}</tr>`).join('');
    const heavy = ctx.used.filter((x) => x.r.grossAdj > 0.35).map((x) => x.c.id).join(', ');
    const neg = MCA().negotiationDefault(ctx.st);
    // The price of a sale is no asking price: with a sale in the sample the rows say only "price".
    const asking = ctx.priceKind === 'asking';
    const unitPrice = T.steps[2][0] + T.rUnitAsk.replace(/^.*?(?=\s*[(（][^)）]*\/[mм]²)/, '');
    return `${secHead(ctx, 'homog', idx > 0)}
${idx === 0 ? `<p class="lead-sm">${T.homogLead(ctx.factors.length)}</p>` : ''}
<table class="tbl matrix"><thead><tr><th>${esc(T.concept)}</th>${cols.map((x) => `<th class="num"><span class="badge">${esc(x.c.id)}</span><span class="mz">${esc(x.c.zone)}</span></th>`).join('')}</tr></thead><tbody>
<tr class="grp"><td colspan="${cols.length + 1}">${esc(T.gPrice)}</td></tr>
${row(asking ? T.rAsk : T.th.price, (x) => N(x.c.price))}${row(T.rArea, (x) => N(x.r.area, 0))}${row(asking ? T.rUnitAsk : unitPrice, (x) => N(x.r.unitAsk))}
${row(T.rK, (x) => N(x.r.kSource * x.r.kTime, 3))}${row(T.rAnnex, (x) => { const v = x.r.annexDeduct ? '−' + N(x.r.annexDeduct) : '—'; return MCA().util.num(x.c.annexOverride) != null ? `<span class="ovr">${v}*</span>` : v; })}${row(T.rBase, (x) => N(x.r.unitBase), 'em')}
<tr class="grp"><td colspan="${cols.length + 1}">${esc(T.gFactors)}</td></tr>
${factorRows}
<tr class="grp"><td colspan="${cols.length + 1}">${esc(T.gResult)}</td></tr>
${row(T.rKt, (x) => N(x.r.kTotal, 3), 'em')}${row(T.rGross, (x) => PCT(x.r.grossAdj, 0))}${row(T.rHomog, (x) => `<strong>${N(x.r.unitHomog)}</strong>`, 'strong')}${row(T.rWeight, (x) => N(x.r.weight, 3))}
</tbody></table>
${cols.some((x) => MCA().util.num(x.c.annexOverride) != null || x.r.factors.some((f) => f.overridden)) ? `<p class="note">${esc(T.ovrNote)}</p>` : ''}
${idx === pages - 1 && (gaps || ctx.lacking.length) ? `<p class="note">${gaps ? '· ' : ''}${esc(T.noData(namesOf(ctx, ctx.lacking)))}</p>` : ''}
${pages > 1 ? `<p class="note">${esc(T.tableOf(idx + 1, pages))}</p>` : ''}
${idx === pages - 1 ? `<div class="callout callout--muted">${T.readTable(ctx.factors.length, esc(heavy), N(neg, 2), trendOf(ctx))}</div>` : ''}`;
  }

  function pHomogChart(ctx) {
    const { T, N, L } = ctx;
    // What the valuer wrote about a level; without a note, the origin of the adjustments (below) says it all.
    const notes = ctx.used.map((x) => {
      const items = Object.entries(x.c.ratingNotes || {}).map(([k, v]) => [k, L(v)]).filter(([, v]) => v).map(([k, v]) => {
        const f = ctx.factors.find((y) => y.id === k);
        return `<li><strong>${esc(f ? f.label : k)}:</strong> ${esc(v)}</li>`;
      });
      return items.length ? `<div class="jn"><span class="badge">${esc(x.c.id)}</span><ul>${items.join('')}</ul></div>` : '';
    }).filter(Boolean);
    // Where the adjustments come from. A factor is named once: with the judgement of the valuer as soon as they decided one of
    // its levels, with the data when every level that is known comes from them. No datum gives the level of the location.
    const known = (f) => ctx.used.flatMap((x) => x.r.factors.filter((y) => y.id === f.id && y.known));
    const mine = (f) => known(f).some((y) => y.own);
    const [data, own] = [ctx.factors.filter((f) => f.id !== 'loc' && known(f).length && !mine(f)), ctx.factors.filter(mine)].map((l) => namesOf(ctx, l));
    const bases = ctx.used.map((x) => x.r.unitBase);
    const [a, b, c, d] = [Math.min.apply(null, bases), Math.max.apply(null, bases), ctx.res.stats.min, ctx.res.stats.max].map(Math.round);
    const range = ctx.used.length < 2 || (a === c && b === d) ? '' : (d - c < b - a ? T.rangeShrink : T.rangeMove)(N(a), N(b), N(c), N(d));
    return `${secHead(ctx, 'homog', true)}
<div class="panel">${h3(T.baseToHomog, CUR() + '/m²')}${CH().dumbbell({ items: ctx.used.map((x) => ({ label: x.c.id, from: x.r.unitBase, to: x.r.unitHomog })), ref: { value: ctx.res.unitValue, label: T.adopted(N(ctx.res.unitValue)) }, fromLabel: T.basePrice, toLabel: T.homogenized, width: 660, rowH: 26, unit: CUR() + '/m²', title: T.baseToHomog })}
${range ? `<p class="caption">${esc(range)}</p>` : ''}</div>
${notes.length ? `${h3(T.justification)}
<div class="jnotes">${notes.join('')}</div>` : ''}
<div class="callout callout--muted">${T.objective(esc(data), esc(own), notes.length > 0)}</div>`;
  }

  function pResult(ctx) {
    const { res, st, s, T, EUR, PM2, PCT, M2 } = ctx;
    const ci = Math.round((res.stats.ciLevel || 0.95) * 100);
    const S = T.st;
    const statRows = [[S.n, String(res.stats.n)], [S.mean, PM2(res.stats.mean)], [S.median, PM2(res.stats.median)], [S.trimmed, PM2(res.stats.trimmed)],
      [S.weighted, PM2(res.stats.weighted)], [S.std, PM2(res.stats.std)], [S.cv, PCT(res.stats.cv)], [S.minmax, I().rangeM2(res.stats.min, res.stats.max, ctx.lang)],
      [S.ci(ci), I().rangeM2(res.stats.ciLow, res.stats.ciHigh, ctx.lang)]];
    return `${secHead(ctx, 'result')}
<div class="res-grid">
  <div>${h3(sub(ctx, T.s81))}<table class="tbl stats"><tbody>${statRows.map((r) => `<tr><td>${esc(r[0])}</td><td class="num">${esc(r[1])}</td></tr>`).join('')}</tbody></table></div>
  <div>${h3(sub(ctx, T.s82))}<table class="tbl calc"><tbody>
    <tr><td>${esc(T.cUnit(T.est[res.estimator] || T.est.weighted))}</td><td class="num">${PM2(res.unitValue)}</td></tr>
    <tr><td>${esc(T.cArea)}</td><td class="num">${M2(res.refArea, res.refArea % 1 ? 2 : 0)}</td></tr>
    <tr class="sub"><td>${esc(T.cDwelling(ctx.noun))}</td><td class="num">${EUR(res.dwellingValue == null ? null : Math.round(res.dwellingValue))}</td></tr>
    ${s.parking ? `<tr><td>${esc(T.cParking)}</td><td class="num">${EUR(st.annex && st.annex.parking)}</td></tr>` : ''}
    ${s.storage ? `<tr><td>${esc(T.cStorage)}</td><td class="num">${EUR(st.annex && st.annex.storage)}</td></tr>` : ''}
    ${(res.deductions || 0) > 0 ? `<tr><td>${esc(T.tech.deductT)}</td><td class="num">− ${EUR(res.deductions)}</td></tr>` : ''}
    <tr class="sub"><td>${esc(T.cTotal)}</td><td class="num">${EUR(res.totalRaw == null ? null : Math.round(res.totalRaw))}</td></tr>
    <tr class="tot"><td>${esc(T.cRounded(EUR(st.rounding || 1000)))}</td><td class="num">${EUR(res.total)}</td></tr>
  </tbody></table></div>
</div>
<div class="conclusion">
  <div class="concl-main"><div class="concl-lbl">${esc(T.mostProbableAt(ctx.DATE(ctx.m.valuationDate)))}</div><div class="concl-val">${EUR(res.total)}</div><div class="concl-words">${res.total ? esc(cap(I().currencyWords(res.total, ctx.lang))) : ''}</div></div>
  <div class="concl-side">
    ${res.rangeLow != null ? `<div><span>${esc(T.rangeCI(ci))}</span><strong>${EUR(res.rangeLow)} – ${EUR(res.rangeHigh)}</strong></div>` : ''}
    <div><span>${esc(T.unitTotal)}</span><strong>${PM2(res.unitTotal)}</strong></div>
    ${st.showListingPrice !== false ? `<div><span>${esc(T.listingPrice)}</span><strong>${EUR(res.listingPrice)}</strong></div>` : ''}
  </div>
</div>
${h3(sub(ctx, T.s83))}${txt(ctx, 'result')}
${st.showListingPrice !== false ? `${h3(sub(ctx, T.s84))}${txt(ctx, 'listing')}` : ''}
${ctx.on('sensitivity') ? sensitivity(ctx) : ''}`;
  }

  // The value under each estimator and under three negotiation coefficients, each computed by the engine, so deductions
  // and the reconciliation with other approaches are included.
  function sensitivityRows(state, res) {
    const st = (state && state.settings) || {};
    const base = Object.assign({}, state, { photos: [] });
    const run = (o) => MCA().compute(Object.assign({}, base, { settings: Object.assign({}, st, o) }));
    const est = MCA().ESTIMATORS.filter((k) => res.stats[k] != null).map((k) => {
      const r = k === res.estimator ? res : run({ estimator: k });
      return { key: k, u: r.unitValue, t: r.total, adopted: k === res.estimator };
    });
    const neg0 = MCA().negotiationDefault(st);
    const neg = [neg0 - 0.02, neg0, neg0 + 0.02].map((k) => {
      const kk = Math.round(k * 100) / 100;
      const adopted = Math.abs(kk - neg0) < 1e-9;
      const r = adopted ? res : run({ negotiationDefault: kk });
      return { k: kk, u: r.unitValue, t: r.total, adopted };
    });
    return { est, neg };
  }
  // P10, P50 and P90 of the simulation rounded with the valuation's rounding step, and the half-spread P10–P90.
  function uncertaintyKpis(state, res, rob) {
    const step = MCA().roundingStep((state && state.settings) || {});
    const r = (v) => Math.round(v / step) * step;
    const mc = rob.mc;
    return { p10: r(mc.p10), p50: r(mc.p50), p90: r(mc.p90), half: res.total ? (mc.p90 - mc.p10) / 2 / res.total : 0 };
  }

  function sensitivity(ctx) {
    const { res, T, N, EUR, PCT } = ctx;
    if (!res.refArea || res.unitValue == null) return '';
    const delta = (t) => (res.total ? (t - res.total) / res.total : 0);
    const rows = sensitivityRows(ctx.state, res);
    const estRows = rows.est.map((r) => ({ label: T.est[r.key], u: r.u, t: r.t, adopted: r.adopted }));
    const negRows = rows.neg.map((r) => ({ label: T.coeff(N(r.k, 2)), u: r.u, t: r.t, adopted: r.adopted }));
    const table = (title, rows) => `<table class="tbl tbl--compact sens"><thead><tr><th>${esc(title)}</th><th class="num">${CUR()}/m²</th><th class="num">${esc(T.value)}</th><th class="num">Δ</th></tr></thead><tbody>` +
      rows.map((r) => `<tr class="${r.adopted ? 'adopted' : ''}"><td>${esc(r.label)}${r.adopted ? ` <span class="pill">${esc(T.adoptedPill)}</span>` : ''}</td><td class="num">${N(r.u)}</td><td class="num">${EUR(r.t)}</td><td class="num">${r.adopted ? '—' : PCT(delta(r.t), 1, true)}</td></tr>`).join('') + '</tbody></table>';
    return `${h3(sub(ctx, T.s85), T.s85sub)}<div class="sens-grid">${table(T.sensEst, estRows)}${table(T.sensNeg, negRows)}</div>`;
  }

  function pPhotos(ctx, chunk, idx) {
    return `${secHead(ctx, 'photos', idx > 0)}
<div class="photo-grid photo-grid--n${chunk.length}">${chunk.map((p) => `<figure><div class="ph"><img src="${esc(p.dataUrl)}" alt=""></div><figcaption><span>${ctx.photos.indexOf(p) + 1}</span>${esc(RM().photoName(p, ctx.s.rooms, ctx.lang))}</figcaption></figure>`).join('')}</div>`;
  }

  // Document checks: what was verified, and the checks we recommend before signing (positive wording).
  // ---------- other approaches and reconciliation ----------
  function apUsed(ctx) { const a = ctx.res.approaches; return a && a.active ? a : null; }
  function methodsLine(ctx) {
    const a = apUsed(ctx);
    if (!a) return '';
    return a.reconciled.used.map((k) => ctx.T.ap.names[k]).join(' · ') + ' · ' + ctx.T.coverStdTail;
  }
  function pApproaches(ctx) {
    const a = apUsed(ctx);
    const X = ctx.T.ap;
    const A = ctx.state.approaches || {};
    const E = (v) => ctx.EUR(Math.round(v));
    const P = (v) => ctx.PCT((+v || 0) / 100, 1);
    const tbl = (rows, total) => `<table class="tbl tbl--compact ap-t"><tbody>${rows.filter(Boolean).map((r) => `<tr><td>${esc(r[0])}</td><td class="num">${r[1]}</td></tr>`).join('')}
<tr class="tot"><td>${esc(X.value)}</td><td class="num">${E(total)}</td></tr></tbody></table>`;
    const parts = [];
    if (a.income) {
      const i = A.income || {};
      parts.push(`${h3(X.names.income)}${tbl([[X.income.rent, ctx.EUR(+i.rentMonthly)], [X.income.gross, E(a.income.gross)], [X.income.vacancy, P(i.vacancy)], [X.income.effective, E(a.income.effective)],
        [X.income.opex, P(i.opex)], [X.income.noi, E(a.income.noi)], [X.income.cap, P(i.capRate)]], a.income.value)}`);
    }
    if (a.cost) {
      const c = A.cost || {};
      parts.push(`${h3(X.names.cost)}${tbl([[X.cost.land, E(a.cost.land)], [X.cost.unit, `${ctx.EUR(+c.unitCost)}/m²`], [X.cost.costNew, E(a.cost.costNew)], [X.cost.fees, P(c.fees)],
        +c.profit ? [X.cost.profit, P(c.profit)] : null, [X.cost.dep, P(c.depreciation)], [X.cost.depreciated, E(a.cost.depreciated)]], a.cost.value)}`);
    }
    if (a.residual) {
      const r = a.residual;
      parts.push(`${h3(X.names.residual)}${tbl([[X.residual.gdv, E(r.gdv)], [X.residual.build, `− ${E(r.build)}`], [X.residual.fees, `− ${E(r.fees)}`], [X.residual.finance, `− ${E(r.finance)}`],
        [X.residual.profit, `− ${E(r.profit)}`], [X.residual.sale, `− ${E(r.sale)}`]], r.value)}`);
    }
    const rec = a.reconciled;
    const vals = { market: ctx.res.marketGross, income: a.income && a.income.value, cost: a.cost && a.cost.value, residual: a.residual && a.residual.value };
    const recon = `${h3(X.recon)}<table class="tbl tbl--compact ap-r"><thead><tr><th>${esc(X.method)}</th><th class="num">${esc(X.value)}</th><th class="num">${esc(X.weight)}</th></tr></thead><tbody>
${rec.used.map((k) => `<tr><td>${esc(X.names[k])}</td><td class="num">${E(vals[k])}</td><td class="num">${ctx.PCT(rec.weights[k], 0)}</td></tr>`).join('')}
<tr class="tot"><td>${esc(X.result)}</td><td class="num">${E(rec.value)}</td><td class="num">${ctx.PCT(1, 0)}</td></tr></tbody></table><p class="note">${esc(X.note)}</p>${String(ctx.L(A.reason) || '').trim() ? `<h4>${esc(X.reasonTitle)}</h4><p>${esc(ctx.L(A.reason))}</p>` : ''}`;
    return `${secHead(ctx, 'result', true)}<div class="ap-page"><h2 class="h2">${esc(X.title)}</h2><p class="lead-sm">${esc(X.lead)}</p><div class="ap-grid">${parts.join('')}</div>${recon}</div>`;
  }

  // ---------- technical page (energy, seismic, installations, deductions) and annexes ----------
  const ENERGY_SCALE = { IT: ['A4', 'A3', 'A2', 'A1', 'B', 'C', 'D', 'E', 'F', 'G'], DE: ['A+', 'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'] };
  const SEISMIC_SCALE = ['A+', 'A', 'B', 'C', 'D', 'E', 'F', 'G'];
  const annexList = (state) => (state.attachments || []).filter((a) => a && a.include !== false && a.dataUrl);
  function techData(ctx) {
    const t = ctx.state.technical || {};
    const e = t.energy || {}, z = t.seismic || {}, sys = t.systems || {};
    const hasE = !!(e.class || e.ep != null || e.code);
    const hasZ = !!(z.zone || z.riskClass || z.structure || z.year || z.works);
    const sysRows = ['heating', 'cooling', 'electrical', 'gas'].filter((k) => sys[k] && (sys[k].status || sys[k].date || sys[k].by || sys[k].notes));
    const ded = (t.deductions || []).filter((d) => d && d.label && +d.amount > 0);
    return hasE || hasZ || sysRows.length || ded.length ? { e, z, sys, hasE, hasZ, sysRows, ded } : null;
  }
  function docRefs(ctx, topic) {
    const list = annexList(ctx.state);
    const refs = list.map((a, i) => (a.topic === topic ? ctx.T.tech.docRef(i + 1) + ' · ' + a.title : '')).filter(Boolean);
    return refs.length ? `<p class="tech-docs"><strong>${esc(ctx.T.tech.docs)}:</strong> ${esc(refs.join('; '))}</p>` : '';
  }
  function scale(classes, on, cls) {
    return `<div class="${cls}">${classes.map((c, i) => `<span class="ecl${c === on ? ' on' : ''}" style="--i:${i};--n:${classes.length}">${esc(c)}</span>`).join('')}</div>`;
  }
  function pTechnical(ctx) {
    const d = ctx.techBlock;
    const X = ctx.T.tech;
    const kv = (rows) => `<table class="tbl tbl--compact tech-kv"><tbody>${rows.filter((r) => r[1] != null && r[1] !== '').map((r) => `<tr><td>${esc(r[0])}</td><td>${esc(r[1])}</td></tr>`).join('')}</tbody></table>`;
    const energy = d.hasE ? `${h3(X.energy)}${d.e.class ? scale(ENERGY_SCALE[ctx.cty.cc] || ['A', 'B', 'C', 'D', 'E', 'F', 'G'], d.e.class, 'escale') : ''}
${kv([[X.eClass, d.e.class], [X.eIndex, d.e.ep != null ? `${ctx.N(d.e.ep, 1)} ${X.eUnit}` : ''], [X.eIssued, d.e.issued ? ctx.DATE(d.e.issued) : ''], [X.eValid, d.e.validUntil ? ctx.DATE(d.e.validUntil) : ''], [X.eCode, d.e.code], [X.eBy, d.e.certifier]])}${docRefs(ctx, 'energy')}` : '';
    const seismic = d.hasZ ? `${h3(X.seismic, d.z.zone ? X.sZone(d.z.zone) : '')}${d.z.riskClass ? scale(SEISMIC_SCALE, d.z.riskClass, 'escale sscale') : ''}
${kv([[X.sClass, d.z.riskClass], [X.sStructure, d.z.structure ? X.structures[d.z.structure] : ''], [X.sYear, d.z.year || ''], [X.sWorks, d.z.works]])}${d.z.notes ? `<p class="tech-note">${esc(d.z.notes)}</p>` : ''}${docRefs(ctx, 'seismic')}` : '';
    const systems = d.sysRows.length ? `${h3(X.systems)}<table class="tbl tbl--compact tech-sys"><thead><tr>${X.cols.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${d.sysRows.map((k) => {
      const r = d.sys[k];
      return `<tr><td>${esc(X.sysNames[k])}</td><td>${esc(X.status[r.status || ''])}</td><td>${r.date ? ctx.DATE(r.date) : '—'}</td><td>${esc(r.by || '—')}</td><td>${esc(r.notes || '')}</td></tr>`;
    }).join('')}</tbody></table>${docRefs(ctx, 'installations')}` : '';
    const ded = d.ded.length ? `${h3(X.deductT)}<table class="tbl tbl--compact tech-ded"><tbody>${d.ded.map((x) => `<tr><td>${esc(x.label)}</td><td class="num">− ${ctx.EUR(+x.amount)}</td></tr>`).join('')}
<tr class="tot"><td>${esc(X.deductTot)}</td><td class="num">− ${ctx.EUR(d.ded.reduce((t, x) => t + +x.amount, 0))}</td></tr></tbody></table>` : '';
    return `${secHead(ctx, 'hypotheses')}<div class="tech"><h2 class="h2">${esc(X.title)}</h2><p class="lead-sm">${esc(X.lead)}</p>${energy}${seismic}${systems}${ded}</div>`;
  }
  function pAnnexIndex(ctx) {
    const A = ctx.T.annex;
    const list = annexList(ctx.state);
    return `${plainHead('', A.title, 'annexes')}<p class="lead-sm">${esc(A.lead)}</p>
<table class="tbl tbl--compact annex-t"><thead><tr>${A.cols.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${list.map((a, i) => `<tr><td class="num">${i + 1}</td><td><strong>${esc(a.title || a.name)}</strong>${/pdf$/.test(a.mime || '') ? `<span class="sub">${esc(A.pdf)}</span>` : ''}</td>
<td>${esc(A.kinds[a.kind] || A.kinds.other)}</td><td>${esc(a.issuer || '—')}</td><td>${a.date ? ctx.DATE(a.date) : '—'}</td><td>${esc(a.ref || '—')}</td><td class="hash">${esc((a.sha256 || '').slice(0, 12) || '—')}</td></tr>`).join('')}</tbody></table>`;
  }
  function pAnnexImage(ctx, a, n) {
    return `<figure class="annex-img"><figcaption>${esc(ctx.T.annex.image(n, a.title || a.name))}</figcaption><img src="${esc(a.dataUrl)}" alt="${esc(a.title || a.name)}"></figure>`;
  }

  function pChecks(ctx) {
    const b = ctx.checksBlock;
    return `${secHead(ctx, 'hypotheses', !!ctx.techBlock)}
<h3 class="h3">${esc(b.title)}</h3>
<div class="checks-rep">${b.verified.length ? `<div class="cr-col"><div class="cr-h">${esc(b.verifiedTitle)}</div><ul class="cr-ok">${b.verified.map((v) => `<li>${esc(v.text)}</li>`).join('')}</ul></div>` : ''}
${b.advice.length ? `<div class="cr-col"><div class="cr-h">${esc(b.adviceTitle)}</div>${b.advice.map((a) => `<p class="cr-box">${a.deep ? `<strong class="cr-deep">${esc(b.deepLabel)}</strong> ` : ''}<strong>${esc(a.label)}.</strong> ${esc(a.text)}</p>`).join('')}</div>` : ''}</div>`;
  }
  function pHypotheses(ctx) {
    const { T, L } = ctx, one = ctx.daySeen;
    const items = listItems(txt(ctx, 'hypotheses', false));
    const sources = (ctx.cty.cc === 'ES' && ctx.cad ? [[T.catastro, T.catastroUrl, '']] : []).concat([[L(ctx.mk.source), shortUrl(ctx.mk.sourceUrl), '']])
      .concat((ctx.mk.references || []).map((r) => [L(r.label), shortUrl(r.url), '']))
      .concat(ctx.comps.filter(({ c }) => c.address || c.zone || c.url || c.sourceName).map((x) => [[x.c.id, x.c.address].filter(Boolean).join(' · ') + (x.c.zone && !String(x.c.address).includes(x.c.zone) ? ` (${x.c.zone})` : ''), shortUrl(x.c.url), [x.c.sourceName, !one && ctx.DATE(x.c.date)].filter((y) => y && y !== '—').join(' · ')])).filter((r) => r[0]);
    const credit = mapCredit(ctx);
    return `${secHead(ctx, 'hypotheses', !!ctx.checksBlock || !!ctx.techBlock)}
<p class="lead-sm">${esc(T.hypLead)}</p>
<ol class="hyp">${items.map((t) => {
      const mm = /^([^:]{3,40}):\s*(.*)$/.exec(t);
      return `<li>${mm ? `<strong>${esc(mm[1].trim())}.</strong> ${inline(cap(mm[2]))}` : inline(t)}</li>`;
    }).join('')}</ol>
${ctx.on('sources') && (sources.length || credit) ? `${h3(T.sources, one ? T.consulted(ctx.DATE(one)) : '')}
<table class="tbl tbl--compact sources"><tbody>${sources.map((r) => `<tr><td>${esc(r[0])}${r[2] ? ` <span class="sub">${esc(r[2])}</span>` : ''}</td><td class="url">${esc(r[1])}</td></tr>`).join('')}</tbody></table>
${credit ? `<p class="note">${esc(credit)}</p>` : ''}` : ''}`;
  }
  // Methodological references (src/js/references.js): the standards, the rules and guidance of the country and the
  // literature on the method, each with the status of its verification. A page of its own after the sources, or two: the
  // literature goes on the second one when they do not fit together.
  function refPages(ctx) {
    const R = RF();
    const X = ctx.T.refs;
    const groups = [[X.standards, R.international()], [`${X.country} — ${ctx.cty.name}`, R.byCountry(ctx.cty.cc)], [X.method, R.method()]]
      .filter((g) => g[1].length);
    const page = (list, first, last) => (c) => pRefs(c, list, first, last);
    const whole = page(groups, true, true);
    return roomy(ctx, whole) ? [whole] : [page(groups.slice(0, -1), true, false), page(groups.slice(-1), false, true)];
  }
  function pRefs(ctx, groups, first, last) {
    const X = ctx.T.refs;
    return `${secHead(ctx, 'hypotheses', true)}
${first ? `${h3(X.title)}
<p class="lead-sm">${esc(X.scope(String(ctx.T.natureTitle || '').replace(/[.。]\s*$/, '')))}</p>` : ''}
<table class="tbl tbl--compact sources refs"><tbody>${groups.map(([title, list]) => `<tr><th colspan="2">${esc(title)}</th></tr>` +
      list.map((r) => `<tr><td>${esc(RF().textIn(r, ctx.lang))}<span class="sub">${esc(X.status(r.status, ctx.DATE(r.date)))}</span></td><td class="url">${esc(shortUrl(r.url))}</td></tr>`).join('')).join('')}</tbody></table>
${last ? `<p class="note">${esc(X.note)}</p>` : ''}`;
  }

  // The words of the glossary that this report uses, in the order of T.glossary: market value, comparable, adjustment,
  // negotiation coefficient, gross adjustment, weighted mean, coefficient of variation, confidence interval, built area, annex,
  // NPL / CDR, listing price.
  function usedWords(ctx) {
    const { res, st, s } = ctx;
    const said = JSON.stringify(ctx.comps.map((x) => [x.c.excludeReason, x.c.description]));
    return [true, true, true, ctx.priceKind !== 'closed', true, (res.estimator || 'weighted') === 'weighted', res.stats.cv != null, res.stats.ciLow != null, true,
      !!(s.parking || s.storage || ctx.comps.some((x) => x.c.parking || x.c.storage)), /\b(NPL|CDR)\b/.test(said), st.showListingPrice !== false];
  }

  function pCertification(ctx) {
    const { m, T, L } = ctx;
    const office = m.office || {};
    return `${secHead(ctx, 'certification')}
<div class="cert">${h3(T.declaration)}<p>${esc(T.declares)}</p>${ul(listItems(txt(ctx, 'declaration', false)), 'ticks')}</div>
${(() => { const ai = AR() ? AR().statement(ctx.state.aiLog, ctx.lang, ctx.T.aiUse) : null; return ai ? `<div class="ai-use">${h3(ai.title)}<p>${esc(ai.text)}</p></div>` : ''; })()}
<div class="sign-grid">
  <div class="sign"><span class="lbl">${esc(T.signAdvisor)}</span>${isRaster(m.advisor && m.advisor.signature) ? `<img class="sign-img" src="${esc(m.advisor.signature)}" alt="">` : ''}<div class="sign-line"></div><strong>${esc(m.advisor && m.advisor.name)}</strong><span>${esc(L(m.advisor && m.advisor.role))}</span><span>${esc(placeDate(ctx))}</span></div>
  ${!ctx.agency ? '' : `<div class="sign"><span class="lbl">${esc(T.agency)}</span><div class="stamp">${ctx.network || ctx.brand.logoMode === 'custom' ? logoHtml(ctx, false, 'stamp') : ''}<span>${esc(T.stamp)}</span></div><strong>${esc(ctx.agency)}</strong>${[office.company === ctx.agency ? '' : office.company, office.address, office.phone, office.email, office.web, office.license ? `${T.license} ${office.license}` : ''].filter(Boolean).map((x) => `<span>${esc(x)}</span>`).join('')}</div>`}
</div>
${ctx.on('glossary') ? `${h3(T.glossaryTitle)}
<dl class="glossary">${T.glossary.filter((g, i) => usedWords(ctx)[i]).map((g) => `<div><dt>${esc(g[0])}</dt><dd>${esc(g[1])}</dd></div>`).join('')}</dl>` : ''}
<div class="callout callout--warn">${T.privacy}</div>`;
  }

  // ---------- valuation uncertainty (Monte Carlo + leave-one-out) ----------
  function pUncertainty(ctx, rob) {
    const { T, N, EUR, PCT, res } = ctx;
    const mc = rob.mc;
    const K = uncertaintyKpis(ctx.state, res, rob);
    const half = K.half;
    const level = rob.looMaxAbs <= 0.03 && half <= 0.05 ? 'robust' : rob.looMaxAbs <= 0.06 && half <= 0.1 ? 'moderate' : 'sensitive';
    const worst = rob.loo.reduce((w, l) => (!w || Math.abs(l.delta) > Math.abs(w.delta) ? l : w), null);
    const comp = (id) => (ctx.comps.find((x) => x.c.id === id) || { c: {} }).c;
    const zones = rob.loo.every((l) => comp(l.id).zone); // all by their zone, or all by their address
    const kpi = (lbl, v, note) => `<div class="kpi"><div class="kpi-v">${v}</div><div class="kpi-l">${esc(lbl)}</div>${note ? `<div class="kpi-s">${esc(note)}</div>` : ''}</div>`;
    const hist = CH().histogram({ bins: mc.hist, band: [mc.p10, mc.p90], markers: [{ v: res.totalRaw, label: T.uncAdopted }], width: 640, height: 200, title: T.uncHistTitle });
    const bars = CH().divergingBars({ items: rob.loo.map((l) => ({ label: `${l.id} · ${String((zones && comp(l.id).zone) || comp(l.id).address || comp(l.id).zone || '').slice(0, 22)}`, value: l.delta })), width: 640, title: T.uncLooTitle });
    return `${secHead(ctx, 'result', true)}
${h3(sub(ctx, T.uncTitle), T.uncSub)}
<p>${esc(T.uncIntro)}</p>
<div class="kpis kpis--4">${kpi('P10', EUR(K.p10))}${kpi('P50', EUR(K.p50))}${kpi('P90', EUR(K.p90))}${kpi(T.uncSpread, `±${PCT(half, 1)}`, T.uncSpreadNote)}</div>
<figure class="unc-fig">${hist}<figcaption>${esc(T.uncHistCap(N(mc.n)))}</figcaption></figure>
${h3(T.uncLooTitle, T.uncLooSub)}
<figure class="unc-fig">${bars}</figure>
<div class="callout callout--muted"><h4>${esc(T.uncReadTitle)}</h4><p>${esc(T.uncReading(EUR(K.p10), EUR(K.p90), PCT(half, 1), worst ? worst.id : '—', worst ? PCT(Math.abs(worst.delta), 1) : '—', T.uncLevel[level]))}</p><p class="note">${esc(T.uncMethod(N(mc.n)))}</p></div>`;
  }

  // Custom chapter body: paragraphs, **bold**, "## " sub-headings, "- " lists; a line with "---" starts a new page.
  function mdBlocks(text) {
    return String(text || '').split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean).map((b) => {
      if (/^#{2,3}\s+/.test(b)) return h3(b.replace(/^#{2,3}\s+/, ''));
      const lines = b.split('\n');
      if (lines.every((l) => /^\s*[-•·*]\s+/.test(l))) return ul(lines.map((l) => l.replace(/^\s*[-•·*]\s+/, '')));
      return `<p>${inline(b)}</p>`;
    }).join('');
  }
  const customPages = (ctx, c) => ctx.L(c.body).split(/\n\s*-{3,}\s*(?:\n|$)/).map((part) => part.trim()).filter((p, i) => p || i === 0);
  function pCustom(ctx, id, part, idx) {
    return `${secHead(ctx, id, idx > 0)}<div class="custom-body">${mdBlocks(part)}</div>`;
  }

  // ---------- assembly ----------
  // The parts of a list for its pages: no more pages than `size` asks for, and as many rows of `side` in each as in the others.
  function chunks(arr, size, side = 1) {
    const rows = Math.ceil(arr.length / side), pages = Math.ceil(arr.length / size), out = [];
    for (let i = 0, at = 0; i < pages; i++) out.push(arr.slice(at, at += side * (Math.floor(rows / pages) + (i < rows % pages ? 1 : 0))));
    return out;
  }

  // Does a page keep its letters near the chosen size? A page that is too long is squeezed (fitPages): down to 85 % it is still
  // easy to read; what needs more goes on over another page. The height is worked out (sheet.js), so it is the same everywhere.
  function roomy(ctx, part) {
    const { sp, lh } = DENSITY[ctx.D.density], k = 0.85;
    ctx.onPage.clear();
    return SH().height(part(ctx), { ts: ctx.D.textScale * k, sp: sp * k, lh }) <= SH().PAGE.height;
  }

  // "Valuation report · 4 Lime Street · Modena": the parts that are known.
  const titleOf = (T, s) => [T.reportTitle, [s.address, s.floorDoor].filter(Boolean).join(', '), s.municipality].filter(Boolean).join(' · ');

  function render(state, res, opts) {
    opts = opts || {};
    const ctx = makeCtx(state, res);
    const on = ctx.on;
    // Uncertainty analysis (Monte Carlo + leave-one-out), computed once for the method and the uncertainty pages.
    let rob;
    ctx.rob = () => (rob !== undefined ? rob : (rob = res.total ? MCA().robustness(Object.assign({}, state, { photos: [] }), { n: 600 }) : null));
    const prevLocale = CH().getLocale ? CH().getLocale() : 'es';
    if (CH().setLocale) CH().setLocale(ctx.lang);
    try {
      const sheets = [];
      // group: the pages that may become one (see below).
      const add = (sections, fn, cls, group) => sheets.push({ sections, parts: [fn], cls, group });
      ctx.look = coverLook(ctx);
      add(['cover'], pCover, ctx.look.cls);
      if (on('summary')) add(['summary'], pSummary, 'page--summary');
      if (on('toc') || on('letter')) add(['toc'], pTocLetter);
      ctx.order.forEach((id) => {
        const sec = ctx.sections[id];
        if (sec.custom) { customPages(ctx, sec.custom).forEach((part, i) => add([id], (c) => pCustom(c, id, part, i))); return; }
        switch (id) {
          case 'scope': add(['scope'], pScope); break;
          case 'location': add(['location'], pLocation, '', 'place'); break;
          case 'description': add(['description'], pDescription, '', 'place'); if (on('surfaces')) add(['surfaces'], pSurfaces, '', 'place'); break;
          case 'market': add(['market'], pMarket); break;
          case 'method': if (on('methodDetail')) { add(['method'], pMethod); add(['method'], pMethodApplied); } else add(['method'], pMethodShort); break;
          case 'sample': add(['sample'], pSample, '', 'sample'); if (on('cards') && hasCards(ctx)) cardPages(ctx).forEach((ch) => add(['cards'], (c) => pCards(c, ch))); break;
          case 'homog': {
            const mx = chunks(ctx.used, 7);
            mx.forEach((ch, i) => add(i === 0 ? ['homog'] : ['homog-cont'], (c) => pHomog(c, ch, i, mx.length), '', 'sample'));
            if (!ctx.used.length) add(['homog'], (c) => `${secHead(c, 'homog')}<div class="callout callout--warn">${c.T.noComps}</div>`);
            else if (on('homogChart')) add(['homog-chart'], pHomogChart, '', 'sample');
            break;
          }
          case 'result': {
            add(['result'], pResult);
            if (apUsed(ctx)) add(['result'], pApproaches);
            const rob = on('uncertainty') ? ctx.rob() : null;
            if (rob && rob.mc && rob.loo.length) add(['uncertainty'], (c) => pUncertainty(c, rob));
            break;
          }
          case 'photos': chunks(ctx.photos, 6, 2).forEach((ch, i) => add(i === 0 ? ['photos'] : ['photos-cont'], (c) => pPhotos(c, ch, i))); break;
          case 'hypotheses': if (ctx.techBlock) add(['hypotheses'], pTechnical); if (ctx.checksBlock) add(['hypotheses'], pChecks); add(['hypotheses'], pHypotheses); if (on('sources') && RF()) refPages(ctx).forEach((page) => add(['hypotheses'], page)); break;
          case 'certification': {
            add(['certification'], pCertification);
            const ann = annexList(state);
            if (ann.length && on('annexes')) {
              add(['annexes'], pAnnexIndex);
              ann.forEach((a, i) => { if (/^data:image\//.test(a.dataUrl)) add(['annexes'], (c) => pAnnexImage(c, a, i + 1), 'page--annex'); });
            }
            break;
          }
          default:
        }
      });
      const bodyOf = (p) => { ctx.onPage.clear(); return p.parts.map((part) => part(ctx)).join('\n'); };
      // Short chapters share a page: neighbours of a group, in their order, as long as they fit on one. The height is worked
      // out from the HTML (sheet.js), so the pages are the same in the app, for the assistants and in the PDF.
      const { textScale: ts, density } = ctx.D;
      const fits = (p) => SH().height(bodyOf(p), Object.assign({ ts }, DENSITY[density])) <= SH().PAGE.height * 0.98;
      const pages = [];
      sheets.forEach((p) => {
        const last = pages[pages.length - 1];
        const both = last && p.group && last.group === p.group ? Object.assign({}, last, { sections: last.sections.concat(p.sections), parts: last.parts.concat(p.parts) }) : null;
        if (both && fits(both)) pages[pages.length - 1] = both; else pages.push(p);
      });
      pages.forEach((p, i) => { p.n = i + 1; p.sections.forEach((s) => { if (!(s in ctx.sectionPage)) ctx.sectionPage[s] = p.n; }); });
      ctx.total = pages.length;
      const m = ctx.m;
      const head = titleOf(ctx.T, ctx.s);
      const foot = [m.reportNo && `${ctx.T.ref} ${m.reportNo}`, ctx.DATE(m.reportDate)].filter(Boolean).join(' · ');
      const D = ctx.D;
      const wmText = D.watermark === 'draft' ? ctx.T.wmDraft : D.watermark === 'confidential' ? ctx.T.wmConfidential : D.watermark === 'custom' ? ctx.L(D.watermarkText) : '';
      const wm = wmText ? `<div class="watermark" aria-hidden="true"><span>${esc(wmText)}</span></div>` : '';
      const note = ctx.L(D.footerNote).trim() || ctx.T.confidential;
      const fit = opts.fit || {};
      // The symbols of the whole report: ¤ is the currency of the valuation, and Russian writes m² in its own letters.
      const symbols = (html) => (ctx.lang === 'ru' ? withCurrency(html).replace(/m²/g, 'м²') : withCurrency(html));
      // A price per square metre stays on one line (.nw in report.css): after its slash Firefox and Safari can go to a new one. (A word joiner would come out of a PDF as a space.)
      // Not in a span: many boxes of the report have a style for it.
      // Only between two tags, and not in a drawing. Chinese has no spaces: the words before a price are not a part of it.
      const PRICE = /(?:(?!\p{Script=Han})[\p{L}\p{N}\p{Sc}.,–·])+\/[mм]²/gu;
      const whole = (html) => html.replace(/<svg[\s\S]*?<\/svg>|>[^<]*\/[mм]²/g, (x) => (x[0] === '<' ? x : x.replace(PRICE, '<data class="nw">$&</data>')));
      const divided = (html) => (opts.letters > 0 && opts.letters !== 1 ? html.replace(/ font-size="([\d.]+)"/g, (all, n) => ` font-size="${Math.round((n / opts.letters) * 1000) / 1000}"`) : html);
      return divided(whole(symbols(pages.map((p) => {
        const body = bodyOf(p);
        const attrs = `class="page ${p.cls || ''}" data-page="${p.n}" data-sections="${p.sections.join(' ')}" lang="${ctx.lang}"`;
        if (p.sections[0] === 'cover') return `<section ${attrs} style="${ctx.look.style}">${body}${wm}</section>`;
        const f = Number(fit[p.n]);
        const fitAttr = isFinite(f) && f >= 0.5 && f < 1 ? ` style="--fit:${Math.round(f * 1000) / 1000}"` : '';
        return `<section ${attrs}><header class="pg-head">${logoHtml(ctx, false, 'head')}<span class="pg-head-txt">${esc(head)}</span></header>` +
          `<div class="pg-body"${fitAttr}>${body}</div><footer class="pg-foot"><span>${esc(foot)}</span><span>${esc(note)}</span>${D.pageNumbers !== false ? `<span class="pg-num">${p.n} / ${ctx.total}</span>` : '<span></span>'}</footer>${wm}</section>`;
      }).join('\n'))));
    } finally {
      if (CH().setLocale) CH().setLocale(prevLocale);
    }
  }

  function autoTextsFor(state, res) {
    const prev = CH().getLocale ? CH().getLocale() : 'es';
    try { const auto = makeCtx(state, res).auto; Object.keys(auto).forEach((k) => { if (typeof auto[k] === 'string') auto[k] = withCurrency(auto[k]); }); return auto; } finally { if (CH().setLocale) CH().setLocale(prev); }
  }

  // An exported report carries its map images inside the file, so whoever opens it contacts no outside service: each
  // <image href> or <img src> with an outside address becomes a data URL; one that cannot be fetched is removed.
  async function inlineImages(html, getDataUrl) {
    const re = /<(image|img)\b[^>]*?\s(?:xlink:href|href|src)="(https?:\/\/[^"]*)"[^>]*?\/?>(?:<\/\1>)?/g;
    const urls = [];
    String(html).replace(re, (m, tag, u) => { if (!urls.includes(u)) urls.push(u); return m; });
    const got = new Map();
    for (let i = 0; i < urls.length; i += 6) {
      await Promise.all(urls.slice(i, i + 6).map(async (u) => {
        let d;
        try { d = await getDataUrl(u.replace(/&amp;/g, '&')); } catch (e) { d = null; }
        got.set(u, typeof d === 'string' && /^data:image\//.test(d) ? d : null);
      }));
    }
    return String(html).replace(re, (m, tag, u) => { const d = got.get(u); return d ? m.replace(u, () => d) : ''; });
  }

  // File names of exported reports, plain ASCII, in each report language.
  const FILE_TITLES = { en: 'Valuation_Report', es: 'Informe_Valoracion', it: 'Rapporto_Valutazione', fr: 'Rapport_Evaluation', de: 'Bewertungsbericht',
    pt: 'Relatorio_Avaliacao', nl: 'Taxatierapport', pl: 'Raport_z_wyceny', cs: 'Zprava_o_oceneni', hu: 'Ertekbecslesi_jelentes', ro: 'Raport_de_evaluare',
    hr: 'Izvjesce_o_procjeni', da: 'Vurderingsrapport', sv: 'Varderingsrapport', nb: 'Verdivurdering', zh: 'Gujia_baogao', ru: 'Otchet_ob_otsenke' };
  const fileTitle = (lang) => FILE_TITLES[lang] || FILE_TITLES.en;

  function documentTitle(state) {
    const s = (state && state.subject) || {};
    const lang = I().norm((state && state.meta && state.meta.reportLang) || 'en');
    return titleOf(RI()[lang] || RI().en, s);
  }

  // Standalone, script-free HTML document (A4 pages) for download / archiving / printing.
  /* Shrinks the text of overflowing pages (binary search on --fit, never below opts.min) so nothing is cut. The limit is a size on
   * the paper: letters larger than the usual ones (--ts; --unit: src/js/layout.js) can give up more.
   * Browser only; returns { pageNo: factor } for the pages it touched. Self-contained: it is also serialised into exports. */
  function fitPages(root, opts) {
    var min = (opts && opts.min) || 0.8, out = {};
    var pages = root.querySelectorAll('.page');
    for (var i = 0; i < pages.length; i++) {
      var b = pages[i].querySelector('.pg-body');
      if (!b) continue;
      b.style.removeProperty('--fit');
      if (b.scrollHeight <= b.clientHeight + 1) continue;
      var css = getComputedStyle(b), size = parseFloat(css.getPropertyValue('--ts')) / (parseFloat(css.getPropertyValue('--unit')) || 1);
      var lo = min / Math.max(1, size || 1), hi = 1, best = lo;
      for (var k = 0; k < 7; k++) {
        var mid = (lo + hi) / 2;
        b.style.setProperty('--fit', mid.toFixed(3));
        if (b.scrollHeight <= b.clientHeight + 1) { best = mid; lo = mid; } else hi = mid;
      }
      b.style.setProperty('--fit', best.toFixed(3));
      out[pages[i].getAttribute('data-page')] = Math.round(best * 1000) / 1000;
    }
    return out;
  }

  // The shade of the cover is a picture, a strip whose opacity changes from the top to the bottom: [place %, opacity %]. A gradient of
  // CSS looks the same on the screen, but WebKit (Safari, the app for iPhone and iPad) puts it in a PDF without its transparency: a
  // full colour over the map or the photo.
  const SHADE_STOPS = {
    frame: [[0, 78], [24, 10], [52, 5], [80, 72], [100, 100]],
    '-top': [[0, 86], [52, 74], [66, 44], [82, 13], [100, 0]], '-low': [[0, 0], [5, 8], [10, 30], [15, 60], [20, 81], [45, 100]],
    bottom: [[0, 0], [62, 70], [100, 100]], top: [[0, 100], [38, 70], [100, 0]],
  };
  const CRC = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c; });
  const strips = new Map(); // colour and kind → address of the picture
  function shadeStrip(hex, kind) {
    const key = `${hex} ${kind}`;
    if (strips.has(key)) return strips.get(key);
    const stops = SHADE_STOPS[kind];
    const alpha = Array.from({ length: 256 }, (_, i) => {
      const at = ((i + 0.5) / 256) * 100;
      const to = stops.find((s) => s[0] > at) || stops[stops.length - 1];
      const from = stops[Math.max(0, stops.indexOf(to) - 1)];
      return Math.round((from[1] + (to[0] > from[0] ? Math.min(1, (at - from[0]) / (to[0] - from[0])) : 0) * (to[1] - from[1])) * 2.55);
    });
    const be = (n) => [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
    const part = (name, data) => {
      const all = Array.from(name, (x) => x.charCodeAt(0)).concat(data);
      return be(data.length).concat(all, be(~all.reduce((c, x) => CRC[(c ^ x) & 255] ^ (c >>> 8), -1)));
    };
    // A PNG, 4 × 256 dots: row i has the colour i of the palette, that is always the same with the opacity of the place. Not compressed.
    const rows = alpha.flatMap((_, i) => [0, i, i, i, i]);
    const sum = rows.reduce(([a, b], x) => [(a + x) % 65521, (b + a + x) % 65521], [1, 0]);
    const n = rows.length;
    const png = [137, 80, 78, 71, 13, 10, 26, 10].concat(part('IHDR', be(4).concat(be(256), [8, 3, 0, 0, 0])), part('PLTE', alpha.flatMap(() => rgb(hex))), part('tRNS', alpha),
      part('IDAT', [120, 1, 1, n & 255, n >> 8, ~n & 255, (~n >> 8) & 255].concat(rows, be(sum[1] * 65536 + sum[0]))), part('IEND', []));
    const url = `data:image/png;base64,${btoa(String.fromCharCode.apply(null, png))}`;
    strips.set(key, url);
    return url;
  }

  function coverShade(ctx, LY) {
    const kind = LY.shade.mode;
    const strip = SHADE_STOPS[kind] && LY.shade.opacity && !(kind === 'frame' && LY.bg.type === 'photo') ? ` style="background-image:url(${shadeStrip(colorOf(LY.shade.color, ctx.P, ctx.D), kind)})"` : '';
    return `<div class="cover-shade"${strip}></div>`;
  }
  // Over a photo, that can be as light as the sky, the shade stands behind the words of the cover, at the top and at the bottom, and goes with them.
  function coverVeil(ctx, LY, side) {
    if (LY.bg.type !== 'photo' || !LY.shade.opacity || !(LY.shade.mode === 'frame' || (LY.shade.mode === 'bottom' && side === 'low'))) return '';
    return `<div class="cover-veil cover-veil--${side}" style="background-image:url(${shadeStrip(colorOf(LY.shade.color, ctx.P, ctx.D), `-${side}`)})"></div>`;
  }

  // On the screen: a page as wide as on paper or, on a smaller screen, the same page drawn smaller, with the same lines (report.css).
  // tan(atan2(…)) is how a style divides two lengths; the width is registered so that it is one in every browser.
  const SCREEN_CSS = '@property --w{syntax:"<length>";inherits:true;initial-value:794px}html{-webkit-text-size-adjust:100%;text-size-adjust:100%}html,body{margin:0;background:#E9EDF0}' +
    '@media screen{body{padding:10mm 0}}@media screen and (max-width:820px){body{padding:3mm 0}.report{--w:calc(100vw - 6mm);--zoom:tan(atan2(var(--w),210mm))}}' +
    '@media print{body{background:#fff;padding:0}}';
  function documentHtml(pagesHtml, cssText, title, lang, opts) {
    return `<!doctype html>\n<html lang="${esc(lang || 'es')}"><head><meta charset="utf-8">` +
      '<meta name="viewport" content="width=device-width, initial-scale=1">' +
      `<title>${esc(title || 'Valesta')}</title><meta name="generator" content="Valesta">` +
      `<style>${cssText || ''}\n${SCREEN_CSS}</style>` +
      `</head><body><main class="report">${pagesHtml}</main>` +
      (opts && opts.autoFit ? `<script>(function(){var fitPages=${fitPages.toString()};function go(){fitPages(document,{min:0.8});}if(document.fonts&&document.fonts.ready)document.fonts.ready.then(go);else window.addEventListener('load',go);})();</script>` : '') +
      '</body></html>';
  }

  // What Valesta is and who answers for the data: shown by the app and given to the assistants connected to it, never in the report.
  const supportNote = (lang) => (RI()[lang] || RI().en).support;

  // Backwards-compatible helpers
  const numberToWords = (n, lang) => I().numberToWords(n, lang || 'es');
  const dateEs = (iso) => I().dateLong(iso, 'es');

  return { render, supportNote, sensitivityRows, uncertaintyKpis, inlineImages, fileTitle, autoTexts: autoTextsFor, documentHtml, documentTitle, brandCss, palette, numberToWords, dateEs, SECTION_IDS, roomGroup,
    designOf, usedFonts, ownPictures, filterFontCss, fitPages, FONT_STACKS, EMBEDDED_FONTS, LEGACY_FONTS, SECTION_KEYS, PRESETS, DEFAULT_DESIGN, COVER_STYLES, coverTexts, chapter,
    coverModel, colorOf, contrast, coverInk, COVER_OPTIONS };
});
