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
/* The example in Italian: an invented flat in Modena, for people who open Valesta in Italian (AppCore.exampleFor). Owner, valuer,
 * streets, listings and market statistics are invented; the public places of the town and their position are real. */
(function (root, factory) {
  const node = typeof module === 'object' && module.exports;
  const mod = node ? factory(require('./data.js'), require('./engine.js')) : factory(root.DEFAULT_STATE, root.MCA);
  if (node) module.exports = mod;
  else root.EXAMPLE_IT = mod;
})(typeof self !== 'undefined' ? self : this, function (BASE, MCA) {
  'use strict';
  const T = (it, en, es) => ({ it, en, es });
  const clone = (o) => JSON.parse(JSON.stringify(o));

  const subject = {
    address: 'Via delle Magnolie 12',
    floorDoor: 'int. 5',
    postalCode: '41124',
    municipality: 'Modena',
    province: 'Modena',
    region: 'Emilia-Romagna',
    zone: 'San Faustino',
    lat: 44.6378,
    lon: 10.9092,
    cadastralRef: 'Fg. 000, Part. 0000, Sub. 0 (demo)',
    cadastralRefAlt: '',
    cadastralParcel: '',
    cadastralAddress: '',
    cadastralUse: '',
    cadastralYear: null,
    cadastralPrivate: null,
    cadastralCommon: null,
    cadastralShare: null,
    propertyType: { code: 'RES.APARTMENT', description: '' },
    type: T('Appartamento', 'Apartment', 'Piso'),
    floor: 2,
    yearBuilt: 1978,
    condition: 'reformado',
    orientation: 'SO',
    exterior: true,
    elevator: true,
    intercom: true,
    ac: true,
    heating: true,
    gas: '',
    electricity: '',
    pool: false,
    garden: false,
    parking: true,
    storage: true,
    terraceM2: 8,
    galleryM2: null,
    bedrooms: 2,
    bathrooms: 1,
    energyCert: 'D',
    energyKwh: 142,
    communityFee: 75,
    neighbours: 8,
    rooms: [
      { id: 'r1', name: T('Ingresso', 'Entrance hall', 'Recibidor'), m2: 4 },
      { id: 'r2', name: T('Soggiorno', 'Living room', 'Salón'), m2: 26 },
      { id: 'r3', name: T('Cucina abitabile', 'Eat-in kitchen', 'Cocina con comedor'), m2: 11 },
      { id: 'r4', name: T('Camera matrimoniale', 'Main bedroom', 'Dormitorio principal'), m2: 16 },
      { id: 'r5', name: T('Cameretta', 'Second bedroom', 'Segundo dormitorio'), m2: 12 },
      { id: 'r6', name: T('Bagno finestrato', 'Bathroom with window', 'Baño con ventana'), m2: 6 },
      { id: 'r7', name: T('Ripostiglio', 'Storage closet', 'Trastero interior'), m2: 3 },
    ],
    areaBuilt: 92,
    areaBuiltCommon: null,
    pois: [
      { name: T('Duomo e centro storico', 'Cathedral and old town', 'Catedral y centro histórico'), lat: 44.6463, lon: 10.9255 },
      { name: T('Stazione ferroviaria di Modena', 'Modena railway station', 'Estación de tren de Módena'), lat: 44.6538, lon: 10.9307 },
      { name: T('Parco Enzo Ferrari', 'Enzo Ferrari park', 'Parque Enzo Ferrari'), lat: 44.6498, lon: 10.9073 },
      { name: T('Policlinico di Modena', 'Modena general hospital (Policlinico)', 'Hospital Policlínico de Módena'), lat: 44.6353, lon: 10.9422 },
      { name: T('Aeroporto di Bologna', 'Bologna airport', 'Aeropuerto de Bolonia'), lat: 44.5344, lon: 11.2884 },
    ],
    locationDesc: T(
      'Modena è capoluogo di provincia dell’Emilia-Romagna, sulla via Emilia tra Bologna e Reggio Emilia. San Faustino è un quartiere residenziale a sud-ovest del centro storico, da cui l’immobile dista circa 1,6 km in linea d’aria: prevalgono i condomini di media altezza, con negozi di vicinato, scuole e aree verdi. La strada, di sola residenza, ha poco traffico.',
      'Modena is a provincial capital in Emilia-Romagna, on the Via Emilia between Bologna and Reggio Emilia. San Faustino is a residential district south-west of the old town, which is about 1.6 km from the property in a straight line: mid-rise blocks of flats prevail, with local shops, schools and green areas. The street is residential, with little traffic.',
      'Módena es capital de provincia en Emilia-Romaña, en la vía Emilia entre Bolonia y Reggio Emilia. San Faustino es un barrio residencial al suroeste del centro histórico, del que el inmueble dista unos 1,6 km en línea recta: predominan los edificios de pisos de altura media, con comercio de barrio, colegios y zonas verdes. La calle es residencial y tiene poco tráfico.'),
    environmentDesc: T(
      'Trasporto pubblico: fermata degli autobus urbani sotto casa, con collegamento diretto al centro storico e alla stazione ferroviaria.\nServizi: scuola primaria a 300 m, supermercato a 200 m, farmacia e negozi di vicinato entro 500 m.\nTempo libero: il Parco Enzo Ferrari è a circa 1,3 km in linea d’aria.',
      'Public transport: a city bus stop in front of the building, with a direct line to the old town and the railway station.\nServices: primary school 300 m away, supermarket 200 m away, chemist and local shops within 500 m.\nLeisure: the Enzo Ferrari park is about 1.3 km away in a straight line.',
      'Transporte público: parada de autobús urbano delante del edificio, con línea directa al centro histórico y a la estación de tren.\nServicios: colegio de primaria a 300 m, supermercado a 200 m, farmacia y comercio de barrio a menos de 500 m.\nOcio: el Parque Enzo Ferrari está a unos 1,3 km en línea recta.'),
    buildingDesc: T('composto da piano terra e tre piani, servito da ascensore, con piano interrato destinato a cantine e garage',
      'with a ground floor and three upper floors, a lift and a basement with storage rooms and garages',
      'de planta baja y tres plantas altas, con ascensor y planta sótano destinada a trasteros y garajes'),
    annexDesc: T('situati al piano interrato dello stesso edificio', 'located in the basement of the same building', 'situados en la planta sótano del mismo edificio'),
    notes: '',
  };

  // A listing of the example: what is the same for all of them, then its own data.
  const listing = (id, o) => Object.assign({
    id, include: true, excludeReason: '', zone: 'San Faustino', municipality: 'Modena', approxLocation: true, source: 'portal', sourceName: 'Portale (demo)', url: '',
    areaUseful: null, orientation: '', gardenM2: null, ac: null, heating: true, pool: false, garden: false, energyKwh: null, communityFee: null, newBuild: false,
    negotiation: null, ratings: {}, ratingNotes: {},
  }, o);
  const comparables = [
    listing('T1', {
      address: 'Via dei Tigli 21', lat: 44.6391, lon: 10.9071, date: '2026-12-02',
      price: 245000, areaBuilt: 95, floor: 3, elevator: true, bedrooms: 2, bathrooms: 1, yearBuilt: 1980, condition: 'reformado', terraceM2: 7, parking: true, storage: true, ac: true, energyCert: 'D',
      description: T('Trilocale al 3º piano con ascensore, ristrutturato nel 2017, con balcone, garage e cantina.',
        'Two-bedroom flat on the 3rd floor with a lift, refurbished in 2017, with balcony, garage and storage room.',
        'Piso de dos dormitorios en 3ª planta con ascensor, reformado en 2017, con balcón, garaje y trastero.'),
    }),
    listing('T2', {
      address: 'Via delle Robinie 5', lat: 44.6362, lon: 10.9118, date: '2026-11-18',
      price: 194000, areaBuilt: 90, floor: 1, elevator: false, bedrooms: 2, bathrooms: 1, yearBuilt: 1972, condition: 'buen_estado', terraceM2: 5, parking: false, storage: true, energyCert: 'F',
      description: T('Trilocale al 1º piano senza ascensore, in buono stato, con balcone e cantina; senza posto auto.',
        'Two-bedroom flat on the 1st floor without a lift, in good condition, with balcony and storage room; no parking space.',
        'Piso de dos dormitorios en 1ª planta sin ascensor, en buen estado, con balcón y trastero; sin plaza de garaje.'),
    }),
    listing('T3', {
      address: 'Via del Ginepro 14', lat: 44.6402, lon: 10.9104, date: '2026-12-09',
      price: 262000, areaBuilt: 98, floor: 2, elevator: true, bedrooms: 2, bathrooms: 2, yearBuilt: 1982, condition: 'reformado', terraceM2: 10, parking: true, storage: false, ac: true, energyCert: 'C',
      description: T('Trilocale con doppi servizi al 2º piano con ascensore, ristrutturato nel 2021, con terrazzo e garage.',
        'Two-bedroom, two-bathroom flat on the 2nd floor with a lift, refurbished in 2021, with terrace and garage.',
        'Piso de dos dormitorios y dos baños en 2ª planta con ascensor, reformado en 2021, con terraza y garaje.'),
    }),
    listing('T4', {
      address: 'Via dei Faggi 3', lat: 44.6369, lon: 10.9063, date: '2026-10-27',
      price: 208000, areaBuilt: 88, floor: 4, elevator: true, bedrooms: 2, bathrooms: 1, yearBuilt: 1976, condition: 'buen_estado', terraceM2: 6, parking: true, storage: false, energyCert: 'E',
      description: T('Trilocale al 4º piano con ascensore, in buono stato, luminoso, con balcone e garage.',
        'Bright two-bedroom flat on the 4th floor with a lift, in good condition, with balcony and garage.',
        'Piso luminoso de dos dormitorios en 4ª planta con ascensor, en buen estado, con balcón y garaje.'),
    }),
    listing('T5', {
      address: 'Via della Betulla 17', lat: 44.6386, lon: 10.9129, date: '2026-11-30',
      price: 232000, areaBuilt: 93, floor: 0, elevator: false, bedrooms: 2, bathrooms: 1, yearBuilt: 1979, condition: 'reformado', terraceM2: 4, parking: true, storage: true, garden: true, energyCert: 'D',
      description: T('Trilocale al piano rialzato, ristrutturato nel 2015, con garage, cantina e giardino condominiale.',
        'Two-bedroom flat on the raised ground floor, refurbished in 2015, with garage, storage room and shared garden.',
        'Piso de dos dormitorios en planta baja elevada, reformado en 2015, con garaje, trastero y jardín comunitario.'),
      ratings: { floor: 2 },
      ratingNotes: { floor: T('Piano rialzato con affaccio sul parcheggio condominiale; l’immobile è al 2º piano con affaccio interno silenzioso.',
        'Raised ground floor facing the residents’ car park; the subject is on the 2nd floor and faces a quiet courtyard.',
        'Planta baja elevada con vistas al aparcamiento comunitario; el inmueble está en la 2ª planta y da a un patio tranquilo.') },
    }),
    listing('T6', {
      address: 'Via del Sambuco 9', lat: 44.6353, lon: 10.9086, date: '2026-12-05',
      price: 254000, areaBuilt: 108, floor: 3, elevator: true, bedrooms: 3, bathrooms: 2, yearBuilt: 1984, condition: 'buen_estado', terraceM2: 12, parking: true, storage: true, energyCert: 'D',
      description: T('Quadrilocale con doppi servizi al 3º piano con ascensore, in buono stato, con due balconi, garage e cantina.',
        'Three-bedroom, two-bathroom flat on the 3rd floor with a lift, in good condition, with two balconies, garage and storage room.',
        'Piso de tres dormitorios y dos baños en 3ª planta con ascensor, en buen estado, con dos balcones, garaje y trastero.'),
    }),
    listing('T7', {
      address: 'Via dei Cedri 2', zone: 'Buon Pastore', lat: 44.6352, lon: 10.9253, date: '2026-11-24',
      price: 262000, areaBuilt: 94, floor: 1, elevator: true, bedrooms: 2, bathrooms: 1, yearBuilt: 1986, condition: 'buen_estado', terraceM2: 9, parking: true, storage: true, ac: true, energyCert: 'E',
      description: T('Trilocale al 1º piano con ascensore, in buono stato, con terrazzo abitabile, garage e cantina.',
        'Two-bedroom flat on the 1st floor with a lift, in good condition, with a terrace, garage and storage room.',
        'Piso de dos dormitorios en 1ª planta con ascensor, en buen estado, con terraza, garaje y trastero.'),
      ratings: { loc: -1 },
      ratingNotes: { loc: T('Quartiere più vicino al centro storico e al Policlinico, con prezzi medi più alti.',
        'District closer to the old town and to the general hospital, with higher average prices.',
        'Barrio más cercano al centro histórico y al hospital, con precios medios más altos.') },
    }),
    listing('R1', {
      include: false,
      excludeReason: T('Nuova costruzione in cantiere: non omogenea con un’abitazione usata del 1978. È riportata come riferimento del prezzo massimo del quartiere.',
        'New build still under construction: not comparable with a 1978 resale flat. Shown as a reference for the highest price in the district.',
        'Obra nueva en construcción: no homogénea con una vivienda usada de 1978. Se incluye como referencia del precio máximo del barrio.'),
      address: 'Via Nuova 1 (cantiere di esempio)', lat: 44.6417, lon: 10.9082, date: '2026-12-09',
      price: 348000, areaBuilt: 96, floor: 2, elevator: true, bedrooms: 2, bathrooms: 2, yearBuilt: null, condition: 'nuevo', terraceM2: 14, parking: true, storage: true, ac: true, energyCert: 'A3', newBuild: true, negotiation: 0.98,
      description: T('Trilocale in nuova costruzione, 2º piano, doppi servizi, terrazzo e garage.',
        'Newly built two-bedroom flat, 2nd floor, two bathrooms, terrace and garage.',
        'Piso de obra nueva de dos dormitorios, 2ª planta, dos baños, terraza y garaje.'),
    }),
  ];

  const settings = Object.assign(clone(BASE.settings), {
    negotiationDefault: 0.95,
    annex: { parking: 18000, storage: 3000 },
    timeTrendAnnual: 0.035,
    negotiationReason: T('Valore dimostrativo: sostituirlo con il margine osservato nel mercato locale, con la sua fonte.',
      'Demo value: replace it with the margin observed in the local market, with its source.',
      'Valor de demostración: sustitúyalo por el margen observado en el mercado local, con su fuente.'),
  });

  // The levels are those that the app works out from the data; the location, and a level with its reason, are of the valuer.
  comparables.forEach((c) => {
    const own = c.ratings;
    const sug = MCA.suggestRatings(subject, c, settings);
    c.follow = {};
    c.ratings = {};
    MCA.FACTORS.forEach(({ id }) => {
      const set = id in own;
      if (id !== 'loc' && !set) c.follow[id] = true;
      c.ratings[id] = set ? own[id] : id === 'loc' ? 0 : sug[id] || 0;
    });
  });

  return Object.assign(clone(BASE), {
    meta: Object.assign(clone(BASE.meta), {
      reportLang: 'it',
      country: 'IT',
      reportNo: 'VAL-2026-0002',
      internalRef: 'DEMO-02',
      visitDate: '2026-12-10',
      valuationDate: '2026-12-15',
      reportDate: '2026-12-15',
      client: { name: 'Mario Esempio', role: T('Proprietario', 'Owner', 'Propietario') },
      advisor: { name: 'Anna Esempio', role: T('Consulente immobiliare', 'Real estate advisor', 'Asesoría inmobiliaria'), signature: null },
    }),
    subject,
    settings,
    comparables,
    market: {
      source: T('Statistiche di mercato di esempio (demo)', 'Example market statistics (demo)', 'Estadísticas de mercado de ejemplo (demo)'),
      sourceUrl: '',
      month: T('novembre 2026', 'November 2026', 'noviembre de 2026'),
      cityAvg: 2372,
      mom: 0.005,
      qoq: 0.009,
      yoy: 0.035,
      series: [
        { m: '2025-12', v: 2291 }, { m: '2026-01', v: 2296 }, { m: '2026-02', v: 2304 }, { m: '2026-03', v: 2311 },
        { m: '2026-04', v: 2322 }, { m: '2026-05', v: 2330 }, { m: '2026-06', v: 2337 }, { m: '2026-07', v: 2341 },
        { m: '2026-08', v: 2350 }, { m: '2026-09', v: 2353 }, { m: '2026-10', v: 2361 }, { m: '2026-11', v: 2372 },
      ],
      districts: [
        { name: 'Centro storico', v: 2985, yoy: 0.041 },
        { name: 'Buon Pastore', v: 2640, yoy: 0.038 },
        { name: 'Sant’Agnese', v: 2560, yoy: 0.036 },
        { name: 'San Faustino', v: 2430, yoy: 0.035 },
        { name: 'Morane', v: 2380, yoy: 0.033 },
        { name: 'San Lazzaro', v: 2140, yoy: 0.03 },
        { name: 'Madonnina', v: 2090, yoy: 0.031 },
        { name: 'Crocetta', v: 2030, yoy: 0.029 },
      ],
      references: [
        { label: T('Garage nel quartiere (dati di esempio)', 'Garages in the district (example data)', 'Garajes en el barrio (datos de ejemplo)'),
          value: T('mediana ≈ 18.000\u00a0€', 'median ≈ €18,000', 'mediana ≈ 18.000\u00a0€'), url: '' },
      ],
      zoneNote: T('Dati di mercato illustrativi, preparati per la dimostrazione.', 'Illustrative market data prepared for the demonstration.', 'Datos de mercado ilustrativos, preparados para la demostración.'),
      commentary: T('Nel quartiere la domanda riguarda soprattutto i trilocali con ascensore e garage; le abitazioni già ristrutturate si vendono in tempi più brevi (dati di esempio).',
        'In the district most of the demand is for two-bedroom flats with a lift and a garage; homes already refurbished sell faster (example data).',
        'En el barrio la demanda se concentra en los pisos de dos dormitorios con ascensor y garaje; las viviendas ya reformadas se venden antes (datos de ejemplo).'),
    },
    checks: [
      { topic: 'title', status: 'not_verified', source: '', date: '', note: '' },
      { topic: 'planning', status: 'not_verified', source: '', date: '', note: '' },
      { topic: 'cadastral', status: 'verified', source: 'Planimetria catastale (demo)', date: '2026-12-10', note: '' },
      { topic: 'energy', status: 'verified', source: 'APE (demo)', date: '2024-05-14', note: '' },
      { topic: 'condominium', status: 'verified', source: 'Verbali di assemblea (demo)', date: '2026-12-10', note: '' },
    ],
    technical: {
      energy: { class: 'D', ep: 142, issued: '2024-05-14', validUntil: '2034-05-14', code: '', certifier: '' },
      seismic: { zone: '', riskClass: '', structure: 'rc', year: 1978, works: '', notes: '' },
      systems: {
        heating: { status: 'dico', date: '2019-06-28', by: '', notes: '' },
        cooling: { status: 'dico', date: '2019-06-28', by: '', notes: '' },
        electrical: { status: 'dico', date: '2019-06-28', by: '', notes: '' },
        gas: { status: 'dico', date: '2019-06-28', by: '', notes: '' },
      },
    },
  });
});
