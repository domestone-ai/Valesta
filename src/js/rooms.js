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
/* Rooms — the rooms of a property and the other places of a site visit: their names in the 17 languages, the group of a room in
 * the area chart (from its name, in any of the languages), its measures, and the names and the order of the photos. No DOM. */
(function (root, factory) {
  const mod = factory();
  if (typeof module === 'object' && module.exports) module.exports = mod;
  else root.Rooms = mod;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const G = typeof self !== 'undefined' ? self : typeof global !== 'undefined' ? global : {};
  const I = () => G.I18N || (typeof require === 'function' ? (G.I18N = require('./i18n.js')) : null);
  // The names, in the order of I18N.LANGS: en es it fr de pt nl pl cs hu ro hr da sv nb zh ru.
  const ROOMS = {
    living: 'Living room|Salón|Soggiorno|Séjour|Wohnzimmer|Sala de estar|Woonkamer|Salon|Obývací pokoj|Nappali|Living|Dnevni boravak|Stue|Vardagsrum|Stue|客厅|Гостиная',
    kitchen: 'Kitchen|Cocina|Cucina|Cuisine|Küche|Cozinha|Keuken|Kuchnia|Kuchyně|Konyha|Bucătărie|Kuhinja|Køkken|Kök|Kjøkken|厨房|Кухня',
    bedroom: 'Bedroom|Dormitorio|Camera|Chambre|Schlafzimmer|Quarto|Slaapkamer|Sypialnia|Ložnice|Hálószoba|Dormitor|Spavaća soba|Soveværelse|Sovrum|Soverom|卧室|Спальня',
    bathroom: 'Bathroom|Baño|Bagno|Salle de bains|Badezimmer|Casa de banho|Badkamer|Łazienka|Koupelna|Fürdőszoba|Baie|Kupaonica|Badeværelse|Badrum|Baderom|浴室|Ванная',
    wc: 'Toilet|Aseo|WC|WC|Gäste-WC|WC|Toilet|Toaleta|WC|WC|Toaletă|WC|Toilet|Toalett|Toalett|卫生间|Туалет',
    dining: 'Dining room|Comedor|Sala da pranzo|Salle à manger|Esszimmer|Sala de jantar|Eetkamer|Jadalnia|Jídelna|Étkező|Sufragerie|Blagovaonica|Spisestue|Matsal|Spisestue|餐厅|Столовая',
    hall: 'Entrance hall|Recibidor|Ingresso|Entrée|Diele|Hall de entrada|Hal|Przedpokój|Předsíň|Előszoba|Hol|Predsoblje|Entré|Hall|Entré|门厅|Прихожая',
    corridor: 'Corridor|Pasillo|Disimpegno|Couloir|Flur|Corredor|Gang|Korytarz|Chodba|Folyosó|Coridor|Hodnik|Gang|Korridor|Gang|走廊|Коридор',
    study: 'Study|Despacho|Studio|Bureau|Arbeitszimmer|Escritório|Werkkamer|Gabinet|Pracovna|Dolgozószoba|Birou|Radna soba|Kontor|Arbetsrum|Arbeidsrom|书房|Кабинет',
    closet: 'Storage room|Trastero|Ripostiglio|Débarras|Abstellraum|Arrecadação|Berging|Schowek|Komora|Tároló|Debara|Ostava|Pulterrum|Förråd|Bod|储藏室|Кладовая',
    laundry: 'Laundry|Lavadero|Lavanderia|Buanderie|Waschküche|Lavandaria|Wasruimte|Pralnia|Prádelna|Mosókonyha|Spălătorie|Praonica|Bryggers|Tvättstuga|Vaskerom|洗衣房|Прачечная',
    balcony: 'Balcony|Balcón|Balcone|Balcon|Balkon|Varanda|Balkon|Balkon|Balkon|Erkély|Balcon|Balkon|Altan|Balkong|Balkong|阳台|Балкон',
    terrace: 'Terrace|Terraza|Terrazzo|Terrasse|Terrasse|Terraço|Terras|Taras|Terasa|Terasz|Terasă|Terasa|Terrasse|Terrass|Terrasse|露台|Терраса',
    garage: 'Garage|Garaje|Garage|Garage|Garage|Garagem|Garage|Garaż|Garáž|Garázs|Garaj|Garaža|Garage|Garage|Garasje|车库|Гараж',
    cellar: 'Cellar|Sótano|Cantina|Cave|Keller|Cave|Kelder|Piwnica|Sklep|Pince|Pivniță|Podrum|Kælder|Källare|Kjeller|地下室|Подвал',
    office: 'Office|Oficina|Ufficio|Bureau|Büro|Escritório|Kantoor|Biuro|Kancelář|Iroda|Birou|Ured|Kontor|Kontor|Kontor|办公室|Офис',
    meeting: 'Meeting room|Sala de reuniones|Sala riunioni|Salle de réunion|Besprechungsraum|Sala de reuniões|Vergaderruimte|Sala konferencyjna|Zasedací místnost|Tárgyaló|Sală de ședințe|Sala za sastanke|Mødelokale|Mötesrum|Møterom|会议室|Переговорная',
    reception: 'Reception|Recepción|Reception|Accueil|Empfang|Receção|Receptie|Recepcja|Recepce|Recepció|Recepție|Recepcija|Reception|Reception|Resepsjon|前台|Приёмная',
    sales: 'Sales area|Zona de venta|Area vendita|Surface de vente|Verkaufsfläche|Área de vendas|Verkoopruimte|Sala sprzedaży|Prodejní plocha|Eladótér|Spațiu de vânzare|Prodajni prostor|Salgslokale|Försäljningsyta|Salgslokale|营业区|Торговый зал',
    warehouse: 'Warehouse|Almacén|Magazzino|Entrepôt|Lager|Armazém|Magazijn|Magazyn|Sklad|Raktár|Depozit|Skladište|Lager|Lager|Lager|仓库|Склад',
    workshop: 'Workshop|Taller|Laboratorio|Atelier|Werkstatt|Oficina|Werkplaats|Warsztat|Dílna|Műhely|Atelier|Radionica|Værksted|Verkstad|Verksted|车间|Мастерская',
    changing: 'Changing room|Vestuario|Spogliatoio|Vestiaire|Umkleide|Vestiário|Kleedkamer|Szatnia|Šatna|Öltöző|Vestiar|Garderoba|Omklædning|Omklädningsrum|Garderobe|更衣室|Раздевалка',
    technical: 'Plant room|Cuarto técnico|Locale tecnico|Local technique|Technikraum|Área técnica|Technische ruimte|Pomieszczenie techniczne|Technická místnost|Gépészeti helyiség|Spațiu tehnic|Tehnička prostorija|Teknikrum|Teknikrum|Teknisk rom|设备间|Техническое помещение',
    room: 'Room|Estancia|Vano|Pièce|Raum|Divisão|Ruimte|Pomieszczenie|Místnost|Helyiség|Încăpere|Prostorija|Rum|Rum|Rom|房间|Помещение',
  };
  // The places that are not rooms: photos only.
  const OTHER = {
    facade: 'Façade|Fachada|Facciata|Façade|Fassade|Fachada|Gevel|Elewacja|Fasáda|Homlokzat|Fațadă|Pročelje|Facade|Fasad|Fasade|外立面|Фасад',
    street: 'Street and surroundings|Calle y entorno|Strada e contesto|Rue et environs|Straße und Umgebung|Rua e envolvente|Straat en omgeving|Ulica i otoczenie|Ulice a okolí|Utca és környezet|Strada și împrejurimile|Ulica i okolica|Gade og omgivelser|Gata och omgivning|Gate og omgivelser|街道与周边环境|Улица и окружение',
    common: 'Common parts|Zonas comunes|Parti comuni|Parties communes|Gemeinschaftsflächen|Partes comuns|Gemeenschappelijke ruimten|Części wspólne|Společné prostory|Közös terek|Spații comune|Zajednički prostori|Fællesarealer|Gemensamma utrymmen|Fellesarealer|公共区域|Общие помещения',
    outside: 'Outdoor areas|Exteriores|Esterni|Extérieurs|Außenbereich|Exteriores|Buitenruimte|Tereny zewnętrzne|Venkovní prostory|Külső terek|Spații exterioare|Vanjski prostori|Udearealer|Utemiljö|Utearealer|室外空间|Прилегающая территория',
    view: 'View|Vistas|Vista|Vue|Ausblick|Vista|Uitzicht|Widok|Výhled|Kilátás|Priveliște|Pogled|Udsigt|Utsikt|Utsikt|景观|Вид из окна',
    detail: 'Details and systems|Detalles e instalaciones|Dettagli e impianti|Détails et équipements|Details und Technik|Pormenores e instalações|Details en installaties|Detale i instalacje|Detaily a technické vybavení|Részletek és gépészet|Detalii și instalații|Detalji i instalacije|Detaljer og installationer|Detaljer och installationer|Detaljer og tekniske anlegg|细节与设备|Детали и инженерные системы',
  };
  const KINDS = Object.keys(ROOMS);
  const PLACES = Object.keys(OTHER);
  const WORDS = {};
  [ROOMS, OTHER].forEach((set) => Object.keys(set).forEach((k) => { WORDS[k] = set[k].split('|'); }));
  const label = (code, lang) => { const w = Object.prototype.hasOwnProperty.call(WORDS, code) && WORDS[code]; return w ? w[I().LANGS.indexOf(I().norm(lang))] : ''; };

  // The rooms to choose from, by category of the property (taxonomy.js); the most common ones first.
  const HOME = ['living', 'kitchen', 'bedroom', 'bathroom', 'wc', 'hall', 'corridor', 'dining', 'study', 'closet', 'laundry', 'balcony', 'terrace', 'cellar', 'garage'];
  const WORK = ['office', 'meeting', 'reception', 'wc', 'corridor', 'closet', 'changing', 'technical', 'warehouse', 'terrace', 'garage'];
  const OFFER = {
    residential: HOME, office: WORK,
    retail: ['sales', 'warehouse', 'wc', 'office', 'changing', 'kitchen', 'dining', 'corridor', 'technical', 'terrace'],
    industrial: ['warehouse', 'workshop', 'office', 'changing', 'wc', 'technical', 'reception', 'meeting', 'corridor'],
    hospitality: ['bedroom', 'bathroom', 'reception', 'dining', 'kitchen', 'living', 'wc', 'corridor', 'laundry', 'warehouse', 'technical', 'terrace'],
  };
  OFFER.wholesale = OFFER.industrial;
  const offer = (category) => (OFFER[category] || HOME).slice();

  // ---------- the group of a room ----------
  const text = (v) => (typeof v === 'object' && v ? Object.values(v).join(' ') : String(v === null || v === undefined ? '' : v));
  const plain = (s) => text(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ł/g, 'l').replace(/ø/g, 'o').replace(/æ/g, 'ae');
  const BATH = /\bbano|aseo|bagn[oi]|bath|shower|doccia|ducha|douche|dusch|\bwc\b|toilet|toalet|lavabo|sanitar|serviz[io]+ igienic|\bbad(?!m)|bad\b|salle d.eau|de bains?\b|de banho|banheiro|lazienk|ubikacj|koupeln|zachod|furdo|mosdo|\bbaie|\bbai\b|kupaon|kupatil|ванн|сануз|туалет|душ|уборн|浴|卫生间|洗手间|厕所/;
  const NONE = /riunion|reuni|meeting|[ck]onferen|sastan|sedint|attesa|espera|waiting|waschk|mosok|arbeits|dolgoz|eloszob|\bradn|tehni|techni|tecnic|macchin|venta|vendit|sprzeda|торгов/;
  const DAY = /salon|\bsala\b|salott|soggiorn|tinell|pranzo|cucin|cottura|living|lounge|sitting|dining|kitchen|\bestar\b|comedor|cocina|sejour|a manger|cuisine|wohn|\bess(z|b|p|e)|kuche|stube|stue|jantar|cozinh|woonk|woonr|keuken|eetk|dzienn|kuchni|jadaln|obyvac|kuchyn|jidel|nappali|konyh|etkez|sufrag|bucatar|dnevn|boravak|kuhinj|blagov|kj?okken|vardagsr|\bkok\b|matsal|matplats|гостин|кухн|столов|(^|\s)зал(\s|$)|客厅|起居|餐|厨/;
  const NIGHT = /dormitor|habitaci|\bcamer[ae]\b|cameretta|bedroom|\bsuite\b|alcob|chambre|zimmer|schlaf|\bquarto|slaapk|\bkamer\b|sypial|\bpokoj|loznic|szoba|\bsoba|vaerelse|sovrum|soverom|barnr|barner|спальн|детск|комнат|卧|客房|儿童房/;
  // 0 day, 1 night, 2 bathrooms, 3 the others: the order of "groups" in the report.
  function group(name) {
    const n = plain(name);
    return BATH.test(n) ? 2 : NONE.test(n) ? 3 : DAY.test(n) ? 0 : NIGHT.test(n) ? 1 : 3;
  }
  const count = (rooms, g) => (rooms || []).filter((r) => r && group(r.name) === g).length;
  // Where a room is, for the areas: "in" (usable area), "out" (balconies, terraces, gardens) or "annex" (garage, cellar).
  // The first words decide: "Study with a balcony" is a study.
  const OUT = /balc|balk|erkely|altan|terra[czs]|terazz|teras|taras|loggi|lodz|lođ|loža|varand|verand|werand|marquis|wintergart|\bserre|galeri|azotea|solarium|porch|portic|\bpatio|giardin|jardi[nm]|garden|garten|\btuin|ogrod|zahrad|\bkert\b|gradin|\bvrt\b|tradgard|\bhage|uteplas?ts?|阳台|露台|花园|балкон|лодж|террас|веранд/;
  const ANNEX = /garag|garaz|garaj|autorimess|\bbox\b|posto auto|parking|parcheggi|aparcam|stellplatz|carport|cantin|cellar|sotano|trastero|\bcave\b|keller|kelder|piwnic|komorka lokat|\bpince|pivnit|podrum|kaelder|kallare|kjeller|soffitt|solaio|车库|地下室|гараж|подвал/;
  const LINK = new Set('con with mit avec com met med cu sa z ze s se с со и i y e ed and und et og och en a es si'.split(' '));
  function where(v) {
    // A name of the list, in its own language: in Czech "Sklep" is the cellar, in Polish a shop.
    if (v && typeof v === 'object') {
      for (const l of Object.keys(v).filter((x) => I().LANGS.includes(x))) {
        const w = String(v[l] || '').replace(/ \d+$/, '').trim().toLowerCase();
        const code = w && KINDS.find((k) => label(k, l).toLowerCase() === w);
        if (code) return code === 'balcony' || code === 'terrace' ? 'out' : code === 'garage' || code === 'cellar' ? 'annex' : 'in';
      }
    }
    const words = plain(v).split(/[,;+&/()]/)[0].trim().split(/\s+/);
    const at = words.findIndex((w, i) => i > 0 && LINK.has(w));
    const n = (at < 0 ? words : words.slice(0, at)).join(' ');
    return group(n) < 3 ? 'in' : OUT.test(n) ? 'out' : ANNEX.test(n) ? 'annex' : 'in';
  }

  // ---------- a room ----------
  // Its name in a language. A name of the list ("Kitchen 2") that is not written in that language changes with it.
  function name(v, lang) {
    const to = I().norm(lang);
    if (!v || typeof v !== 'object' || v[to]) return I().loc(v, lang);
    for (const from of Object.keys(v).filter((l) => I().LANGS.includes(l))) {
      const m = /^(.*?)( \d+)?$/.exec(String(v[from] === null || v[from] === undefined ? '' : v[from]).trim());
      const code = m && KINDS.find((k) => label(k, from).toLowerCase() === m[1].toLowerCase());
      if (code) return label(code, to) + (m[2] || '');
    }
    return I().loc(v, lang);
  }
  // "Bedroom", then "Bedroom 2": after the highest number that is there.
  function next(kind, rooms, lang) {
    const word = label(kind, lang) || label('room', lang);
    let top = 0;
    (rooms || []).forEach((r) => {
      const n = name(r && r.name, lang).trim();
      if (n.toLowerCase().indexOf(word.toLowerCase()) !== 0) return;
      const m = /^\s*(\d*)$/.exec(n.slice(word.length));
      if (m) top = Math.max(top, +m[1] || 1);
    });
    return top ? `${word} ${top + 1}` : word;
  }
  const make = (kind, rooms, lang) => ({ name: { [I().norm(lang)]: next(kind, rooms, lang) }, m2: null });
  const side = (v) => typeof v === 'number' && isFinite(v) && v > 0;
  const area = (l, w) => (side(l) && side(w) ? Math.round((l * w + Number.EPSILON) * 100) / 100 : null);
  // One measure of a room (l, w or m2) written by a person. Two sides give the area; an area written by hand is not theirs any more.
  function measure(r, key, v) {
    r[key] = v;
    if (key === 'm2') { if (r.l !== undefined) r.l = null; if (r.w !== undefined) r.w = null; return r; }
    const m2 = area(r.l, r.w);
    if (m2 !== null) r.m2 = m2;
    return r;
  }

  // ---------- photos ----------
  // The words that cameras, phones and message apps write in the names of their files.
  const NOISE = new Set(('img image images immagine imagen imagem bild photo photos foto fotos pic pict picture pxl mvimg dsc dscn dscf gopr dji jpeg jpg png heic heif webp sam cimg hpim received ' +
    'screenshot screen shot schermata captura capture scan scansione unnamed download whatsapp alle las del chrome edited copy copia portrait burst night cover').split(' '));
  function caption(file) {
    const name = String(file === null || file === undefined ? '' : file).replace(/\.[a-z0-9]{2,5}$/i, '').replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
    const words = name.toLowerCase().split(/[^\p{L}]+/u).filter((w) => w && !NOISE.has(w) && (w.length > 2 || w === 'wc' || /[\u0250-\uffff]/.test(w)));
    return words.length ? name : '';
  }
  // A room of the valuation by its id, or a place by its word.
  const placeName = (id, rooms, lang) => { const r = id && (rooms || []).find((x) => x && x.id === id); return r ? name(r.name, lang) : PLACES.includes(id) ? label(id, lang) : ''; };
  const photoName = (p, rooms, lang) => { const c = I().loc(p && p.caption, lang).trim(); return c || placeName(p && p.room, rooms, lang); };
  // The order of a visit: the building, the rooms as they are listed, what is outside; at the end the photos without a place.
  function sort(photos, rooms) {
    const order = PLACES.slice(0, 3).concat((rooms || []).map((r) => r.id), PLACES.slice(3));
    const rank = (p) => { const i = order.indexOf(p.room); return i < 0 ? order.length : i; };
    return photos.map((p, i) => [p, rank(p), i]).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map((x) => x[0]);
  }

  return { KINDS, PLACES, label, offer, group, count, where, name, next, make, area, measure, caption, placeName, photoName, sort };
});
