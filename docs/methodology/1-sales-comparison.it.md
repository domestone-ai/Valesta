# Parte 1 — Il confronto di mercato in Valesta

English: [1-sales-comparison.md](1-sales-comparison.md)

Stato: bozza per la revisione tecnica, 24 novembre 2026. I rimandi al codice indicano il file e un nome che si trova in
quel punto; vedi le convenzioni in [README.it.md](README.it.md).

## 1.1 Oggetto

Il metodo principale di Valesta è il confronto di mercato: il «market approach» degli standard internazionali
[IVSC-2025]. Valesta ne usa una variante, che trasforma il confronto tra l'immobile e ogni comparabile in coefficienti
moltiplicativi.

Calcola tutto `src/js/engine.js` (`function compute`), una funzione pura che non accede alla pagina. La stessa funzione
serve:

- l'app;
- il rapporto;
- il controllo di qualità;
- il server MCP.

```text
prezzo P di ogni comparabile
  → depurazione       P′ = P × K_neg × K_t − A                              §1.4
  → prezzo unitario   p  = P′ / S                                           §1.5
  → omogeneizzazione  p_h = p × K,  K = Π_j (1 + n_j · δ_j)                  §1.6
  → peso              w  = f × max(0,2; 1 − Σ_j |k_j − 1|)                   §1.9
  → stimatore         p* = Σ w·p_h / Σ w   (predefinito; altri tre)          §1.10
  → valore            V  = round(p* × S_rif + pertinenze − detrazioni)       §1.12
  → intervallo        intervallo di confidenza di p*, convertito così        §1.11
```

## 1.2 Base del valore

La base del valore del rapporto è il valore di mercato:

- il rapporto riporta la definizione degli IVS e la attribuisce a «IVS 102 · RICS Red Book · EVS 2025»:
  `src/js/report_i18n.js` (`mvDef`), `src/js/report_i18n.js` (`mvCite`);
- la Parte 4 confronta questi riferimenti con le edizioni attuali.

Il motore di calcolo dà un solo valore, su questa base. Non calcola le altre basi presenti negli elenchi di Valesta
(canone di mercato, valore d'investimento, valore equo, valore cauzionale).

Ogni rapporto dichiara di non essere una perizia ufficiale e di non valere per mutui, tribunali o tasse:
`src/js/report_i18n.js` (`nature`).

Il testo sul metodo del rapporto fonda il confronto sul principio di sostituzione: `src/js/report_i18n.js`
(`principle of substitution`).

## 1.3 I comparabili

Ogni comparabile ha:

- un prezzo, la superficie costruita e quella utile, una data e una fonte;
- se il valutatore lo indica, un coefficiente di trattativa proprio;
- le pertinenze che comprende;
- i giudizi sui fattori;
- un segno che dice se è usato.

La fonte stabilisce due valori predefiniti: `src/js/engine.js` (`SOURCES`).

| Codice | Fonte | Peso f | Coefficiente di trattativa |
|---|---|---|---|
| `registro` | Registro immobiliare o notaio, prezzo di vendita | 1,00 | 1,00 |
| `cierre` | Vendita conclusa da un'agenzia | 1,00 | 1,00 |
| `mandato` | Mandato di un'agenzia, prezzo richiesto | 0,95 | quello della valutazione |
| `portal` | Portale immobiliare, prezzo richiesto | 0,85 | quello della valutazione |
| `otro` | Altra fonte | 0,80 | quello della valutazione |

- **Codice di fonte sconosciuto.** Conta come `otro`: `src/js/engine.js` (`SOURCES.otro`).
- **Pesi della singola valutazione.** Si cambiano in `settings.sourceWeights`: `src/js/engine.js` (`sourceWeights`).
- **Comparabile valido.** Ha un prezzo e una superficie maggiori di zero: `src/js/engine.js` (`valid`). Quelli non
  validi sono lasciati fuori con l'avviso `invalid_comp`.
- **Comparabile usato.** È valido e il valutatore non lo ha escluso: `src/js/engine.js` (`include`). Il rapporto elenca
  anche gli esclusi, come riferimenti, con il motivo.
- **Distanza dall'immobile.** È la distanza ortodromica (formula dell'emisenoverso) su una sfera di raggio
  6.371,0088 km: `src/js/engine.js` (`distanceKm`), `src/js/engine.js` (`6371.0088`). Compare nel rapporto e serve a un
  controllo di qualità (§1.13). Non entra nel valore.

## 1.4 Depurazione dei prezzi

La depurazione trasforma il prezzo di ogni comparabile nel prezzo probabile della sola abitazione alla data di
valutazione:

> P′ = P × K_neg × K_t − A — `src/js/engine.js` (`priceAdj`), `src/js/engine.js` (`dwellingPrice`)

### Coefficiente di trattativa K_neg

`src/js/engine.js` (`kSource`). Vale il primo di questi che si può applicare:

1. il coefficiente proprio del comparabile, se è in (0; 1,5]: `src/js/engine.js` (`coef`);
2. quello predefinito della sua fonte: 1,00 per registri e vendite concluse;
3. quello della valutazione, `settings.negotiationDefault`. Parte da 0,94 (`src/js/data.js` (`negotiationDefault`)),
   uguale in tutte le lingue dell'app. Una valutazione nuova lo prende dalla valutazione del valutatore che era aperta
   prima, mai da un esempio (`src/js/appcore.js` (`function nextSettings`));
4. 1,00, se non ce n'è uno valido: `src/js/engine.js` (`function negotiationDefault`), usato dal motore
   (`src/js/engine.js` (`const negDefault`)), dalla simulazione Monte Carlo
   (`src/js/engine.js` (`const neg0 = negotiationDefault`)) e dal rapporto
   (`src/js/report.js` (`MCA().negotiationDefault`)).

Nel codice precedente alla pubblicazione, quando l'impostazione mancava il rapporto e la simulazione usavano 0,94, il
motore 1,00 (rilievo F-01 in [6-code-findings.md](6-code-findings.md), corretto). Nell'app l'impostazione può ancora
mancare: il valutatore può svuotare il campo (`src/js/editor.js` (`negotiationDefault`)).

0,94 è un valore di partenza, non un dato di mercato. Finché il valutatore non conferma i dati di mercato o non cambia il
coefficiente, il rapporto lo chiama «valore di partenza, da confermare» (rilievo F-34) e la verifica della qualità chiede di
confermarlo.

Valesta non stima il coefficiente: lo sceglie il valutatore, che può scriverne il motivo. Il capitolo sul metodo del
rapporto lo stampa: `src/js/editor.js` (`negotiationReason`). Il rapporto indica solo il coefficiente applicato:
`src/js/report_i18n.js` (`chosen by the valuer`). Il codice precedente alla pubblicazione citava anche un margine del
5–10% «secondo fonti del settore», senza nominarle (rilievo F-10, corretto).

### Aggiornamento alla data K_t

`src/js/engine.js` (`monthsBetween`), `src/js/engine.js` (`kTime`):

> K_t = (1 + g)^(m/12)

- **g** è `settings.timeTrendAnnual` (nell'app «Trend annuo»), un tasso annuo scritto come frazione e limitato a
  [−0,5; +0,5].
- **m** è il numero di mesi dalla data del comparabile alla data di valutazione. Un mese è di 30,4375 giorni:
  `src/js/engine.js` (`30.4375`).
- **m non è mai negativo.** Un comparabile con una data successiva alla valutazione, o senza data, ha m = 0.
- **Data di valutazione.** È `meta.valuationDate` o, se manca, oggi: `src/js/engine.js` (`valuationDate`).
- **Come si spegne.** Con `settings.timeAdjust = false`, m = 0 per tutti i comparabili.

Il tasso è composto. Con g = 8,1%:

- sei mesi danno K_t = 1,0397;
- dodici mesi danno K_t = 1,0810.

Il tasso è un dato: Valesta non lo ricava da un indice. L'esempio usa l'8,1% l'anno (`src/js/data.js`
(`timeTrendAnnual`)). Le valutazioni nuove partono senza andamento dei prezzi, e il controllo di qualità chiede al
valutatore di confermare i dati di mercato: `src/js/review.js` (`'method-market'`) (rilievo F-02, corretto).

Portare i prezzi di confronto alla data di valutazione con un indice è la tecnica del regolamento tedesco: vedi § 9,
comma 1, seconda frase, e § 18 di [DE-IMMOWERTV].

### Detrazione delle pertinenze A

`src/js/engine.js` (`annexDeduct`).

- **Importo.** È l'`annexOverride` del comparabile, se è un numero. Altrimenti è il valore del posto auto (se il
  comparabile lo comprende) più quello del ripostiglio (se lo comprende), presi da `settings.annex`.
- **Valori dell'esempio.** Posto auto 18.000 e ripostiglio 4.000: `src/js/data.js` (`annex`). Le valutazioni nuove
  partono senza valori delle pertinenze: `src/js/appcore.js` (`annex: { parking: null`) (rilievo F-02, corretto).
- **Scopo.** Confrontare abitazioni con abitazioni. Le pertinenze dell'immobile si aggiungono in §1.12.

Il motore legge anche `annexOverride` e il `kOverride` di ogni fattore (§1.6). L'app non offre nessuno dei due, e gli
strumenti IA dell'assistente e del server MCP non li possono più scrivere: `src/js/aitools.js` (`(kOverride`). Un valore
messo in un file è segnato con un asterisco nella tabella degli aggiustamenti del rapporto (rilievo F-20, corretto).

## 1.5 Prezzo unitario e base della superficie

> p = P′ / S — `src/js/engine.js` (`unitBase`)

Le superfici dipendono da `settings.areaBasis`: `src/js/engine.js` (`subjectRefArea`), `src/js/engine.js` (`compArea`).

| `areaBasis` | Superficie dell'immobile S_rif | Superficie del comparabile S |
|---|---|---|
| `built` (predefinita) | costruita | costruita; se manca, utile × r |
| `useful` | somma delle superfici degli ambienti interni, altrimenti la superficie utile: `src/js/engine.js` (`usefulArea`) | utile; se manca, costruita ÷ r |
| `builtCommon` | costruita con le parti comuni | come per `built` |

- **Ambienti che non contano come superficie utile.** Un balcone, un terrazzo o un giardino nell'elenco degli ambienti è
  uno spazio esterno. Un garage o una cantina è una pertinenza. Decide il nome dell'ambiente: `src/js/rooms.js`
  (`function where`). Un garage o una cantina che è l'immobile stesso ha la sua superficie. Prima della versione 1.2.0
  contavano tutti gli ambienti (rilievo F-29).
- **Il rapporto r.** È `settings.builtToUseful`, 1,18 se non lo cambi: `src/js/engine.js` (`1.18`).
- **Superficie dell'immobile mancante.** Se manca o non è positiva, il confronto di mercato non dà un valore e compare
  l'avviso `invalid_area`: `src/js/engine.js` (`refArea > 0`). Se è acceso un altro metodo, il valore viene solo dagli
  altri metodi (Parte 3, §3.5); l'avviso lo dice, e non compare un intervallo (rilievo F-21, corretto).
- **`builtCommon`.** La superficie dei comparabili è presa com'è scritta. Il valutatore deve controllare che sia sulla
  stessa base (rilievo F-06, aperto).
- **Il prezzo unitario richiesto P / S.** Il rapporto lo mostra: `src/js/engine.js` (`unitAsk`). Non entra nel valore.

Il capitolo sul metodo del rapporto dice su quale superficie è calcolato il prezzo unitario: `src/js/report_i18n.js`
(`Cleansed price divided by the`). Il codice precedente alla pubblicazione scriveva sempre «la superficie costruita del
comparabile» (rilievo F-06).

## 1.6 Fattori e scala dei coefficienti

### Fattori

I dodici fattori predefiniti e il loro peso δ per livello sono in `src/js/engine.js` (`FACTORS`). Un giudizio di ±2 dà
la correzione massima ±2δ.

| Id | Fattore | δ per livello | Massimo |
|---|---|---|---|
| `loc` | Localizzazione e contesto | 7,5% | ±15% |
| `size` | Superficie | 3% | ±6% |
| `floor` | Piano | 3% | ±6% |
| `lift` | Ascensore e accessibilità | 5% | ±10% |
| `age` | Età e tipologia dell'edificio | 5% | ±10% |
| `cond` | Stato e finiture | 5% | ±10% |
| `dist` | Distribuzione (camere e bagni) | 3% | ±6% |
| `orient` | Esposizione, luce e vista | 2% | ±4% |
| `terr` | Terrazzi e spazi esterni | 3% | ±6% |
| `clim` | Climatizzazione e impianti | 2% | ±4% |
| `common` | Parti comuni (piscina, giardino) | 2% | ±4% |
| `energy` | Efficienza energetica | 1% | ±2% |

L'elenco dei fattori e i loro δ stanno nel file della valutazione. I valori predefiniti vengono da `FACTORS`:
`src/js/engine.js` (`factorList`). Nell'app il valutatore può cambiare il δ di ogni fattore: `src/js/editor.js`
(`factors.${j}.delta`).

### Scala dei giudizi

Ogni fattore ha un giudizio su cinque livelli: `src/js/engine.js` (`LEVELS`).

| n | Significato |
|---|---|
| −2 | molto peggiore |
| −1 | peggiore |
| 0 | simile |
| +1 | migliore |
| +2 | molto migliore |

Il giudizio confronta l'immobile con il comparabile. Se l'immobile è migliore, il prezzo del comparabile sale (k > 1).

### Coefficienti

`src/js/engine.js` (`factorK`):

> k_j = 1 + n_j · δ_j  K = Π_j k_j  G = Σ_j |k_j − 1|

| Elemento | Regola | Codice |
|---|---|---|
| Giudizio n | arrotondato a un numero intero, tenuto in [−2; +2] | `src/js/engine.js` (`clamp(Math.round`) |
| δ | tenuto in [0; 0,25], quindi ogni k resta in [0,5; 1,5] | `src/js/engine.js` (`uniform10`) |
| Preimpostazione `uniform10` | δ = 0,10 per tutti i fattori, qualunque cosa dica l'elenco | `src/js/engine.js` (`uniform10`) |
| Valore imposto | un `kOverride` del valutatore maggiore di zero sostituisce k, tenuto in [0,5; 1,5] | `src/js/engine.js` (`kOverride`), `src/js/engine.js` (`clamp(ov, 0.5, 1.5)`) |
| Coefficiente totale K | prodotto dei k | `src/js/engine.js` (`kTotal`) |
| Aggiustamento lordo G | somma delle correzioni in valore assoluto | `src/js/engine.js` (`grossAdj`) |
| Aggiustamento netto | K − 1 | `src/js/engine.js` (`netAdj`) |

> p_h = p × K — `src/js/engine.js` (`unitHomog`)

K non ha limiti propri. Con i δ predefiniti e tutti i giudizi a +2, K = 2,2172; con tutti i giudizi a −2, K = 0,4195. In
pratica gli avvisi di §1.13 segnalano le correzioni forti molto prima.

Il prodotto ha due proprietà utili:

- l'ordine dei fattori non conta;
- K resta positivo.

In cambio le correzioni si compongono: due correzioni del +5% danno 1,1025, non 1,10.

### Che cosa è δ, e che cosa non è

- **I δ sono valori esperti scritti nel codice.** Il repository non documenta come sono stati scelti, e Valesta non li
  stima dalle compravendite. Non sono calibrati su nessun mercato.
- **La pratica basata sui dati misura questi effetti dai prezzi.** Due esempi:
  - i modelli dei prezzi edonici, che stimano il prezzo implicito di ogni caratteristica [ROSEN-1974];
  - i coefficienti che un ente ufficiale ricava dai prezzi di compravendita. Funzionano così gli
    *Umrechnungskoeffizienten* tedeschi del § 19 [DE-IMMOWERTV].
- **Valesta tratta δ come incerto.** La simulazione Monte Carlo della [Parte 2](2-uncertainty.it.md) fa variare ogni δ
  di ±20%, tranne con la preimpostazione `uniform10`, che fissa δ al 10%.

Come calibrare δ per ogni mercato fa parte della proposta in [7-proposal-report-app.md](7-proposal-report-app.md).

## 1.7 Rapporto con gli altri metodi di confronto

[PAGOURTZI-2003] passa in rassegna i metodi di valutazione. Nelle tradizioni principali il confronto corregge i
comparabili così.

| Tradizione | Come si correggono le differenze | Rapporto con Valesta |
|---|---|---|
| Standard internazionali [IVSC-2025] | Il «market approach» è uno dei metodi dell'IVS 103. Quanto lo standard vincoli la tecnica di correzione va verificato sul testo (contenuto da verificare). | Valesta applica una tecnica di confronto dentro il «market approach». |
| Stati Uniti [AI-ARE-16] | Il «sales comparison approach» corregge i prezzi dei comparabili per ogni elemento di confronto e riconcilia i prezzi corretti (contenuto da verificare). | Disposizione simile: la tabella degli aggiustamenti del rapporto ha i comparabili in colonna e i fattori in riga. |
| Spagna [ES-ECO805] | Omogeneizzazione con «criterios, coeficientes y/o ponderaciones» motivati (art. 22.1.d); informazioni su almeno sei compravendite od offerte (art. 21.1.c). | Il più vicino a Valesta: prezzi unitari omogeneizzati, coefficienti e pesi dichiarati. |
| Germania [DE-IMMOWERTV] | Prezzi di confronto portati alla data di valutazione con indici, e corretti per le caratteristiche con coefficienti ricavati dai prezzi di compravendita (§§ 9, 18, 19, 25). | Stessa struttura (indice temporale × coefficienti). I coefficienti di Valesta non sono ricavati da dati. |
| Italia [IT-UNI11612] [IT-CVI] | Il «market comparison approach» della prassi italiana corregge ogni comparabile con i prezzi marginali delle caratteristiche, cioè importi per unità di ogni caratteristica, stimati dal mercato. Questa descrizione va verificata sui testi, che sono a pagamento. | Tecnica diversa. Valesta non usa più il nome «MCA» (rilievo F-11, corretto). |

## 1.8 Giudizi suggeriti

Per tutti i fattori tranne la localizzazione, il motore può suggerire un giudizio dai dati dell'immobile e del
comparabile: `src/js/engine.js` (`suggestRatings`).

| Fattore | Regola (l'immobile confrontato con il comparabile) | Codice |
|---|---|---|
| Superficie | rapporto r = superficie dell'immobile ÷ superficie del comparabile: r ≥ 1,25 → −2; r ≥ 1,08 → −1; r ≤ 0,80 → +2; r ≤ 0,926 → +1. Un immobile più grande ha un prezzo unitario più basso. | `src/js/engine.js` (`out.size`) |
| Piano | i piani contano fino a 3; una differenza di almeno 2 piani → ±1 | `src/js/engine.js` (`out.floor`) |
| Ascensore | un'unità ha bisogno dell'ascensore dal primo piano in su, o quando il piano non si sa. È servita se ha l'ascensore o non ne ha bisogno (piano terra). Immobile servito e comparabile no: +1, o +2 se il comparabile è al secondo piano o più su. Al contrario: −1, o −2 se l'immobile è al secondo piano o più su. 0 se un'unità che ne ha bisogno non dice se ha l'ascensore. | `src/js/engine.js` (`out.lift`) |
| Età | comparabile di nuova costruzione → −2, o 0 se anche l'immobile è nuovo (rilievo F-24, corretto). Altrimenti la differenza tra gli anni di costruzione: ≥ 30 → +2; ≥ 12 → +1; le stesse soglie verso il basso. | `src/js/engine.js` (`newBuild`), `src/js/engine.js` (`12, 30`) |
| Stato | punteggi da 1 (da ristrutturare) a 6 (nuova costruzione): `src/js/engine.js` (`CONDITIONS`). Una differenza ≥ 3 → +2; ≥ 1 → +1; lo stesso verso il basso. | `src/js/engine.js` (`out.cond`) |
| Distribuzione | differenza di camere più differenza di bagni: ≥ 3 → +2; ≥ 1 → +1; lo stesso verso il basso. Solo se si conoscono le camere di tutti e due; i bagni contano solo se si conoscono per tutti e due. | `src/js/engine.js` (`out.dist`) |
| Esposizione | punteggio 1 per nord, nord-est e nord-ovest; 2 per est e ovest; 3 per sud, sud-est, sud-ovest o tutti i lati. La differenza resta in ±1. | `src/js/engine.js` (`ORIENT_SCORE`), `src/js/engine.js` (`out.orient`) |
| Spazi esterni | m² di balconi, terrazzi, veranda e giardino per l'immobile (quelli del modulo, o quelli dell'elenco degli ambienti se sono di più: `src/js/engine.js` (`function outdoorArea`)); solo terrazzo e giardino per il comparabile. Differenza ≥ 30 → +2; ≥ 6 → +1; lo stesso verso il basso; 0 se uno dei due non indica spazi esterni. | `src/js/engine.js` (`outdoorArea(subject)`), `src/js/engine.js` (`6, 30`) |
| Climatizzazione | aria condizionata più riscaldamento (0–2), differenza certa più piccola (vedi sotto) | `src/js/engine.js` (`out.clim`) |
| Parti comuni | punteggio 2 con piscina, altrimenti 1 con giardino, altrimenti 0; differenza certa più piccola (vedi sotto) | `src/js/engine.js` (`out.common`) |
| Energia | classe A = 7 … G = 1; A0, A+, A++, A+++ e le italiane A1–A4 = 7; la tedesca H = 0 (rilievo F-18, corretto). Differenza ≥ 4 → +2; ≥ 2 → +1; lo stesso verso il basso; 0 se manca una delle due classi. | `src/js/engine.js` (`ENERGY_SCORE`), `src/js/engine.js` (`bucket(se - ce, 2, 4)`) |
| Localizzazione | mai suggerita: è un giudizio del valutatore | — |

**Quando si applicano i suggerimenti.** In una valutazione nuova i giudizi di un comparabile seguono i dati: quando una
persona o un assistente cambia l'immobile o un comparabile, l'app ricalcola i giudizi (`src/js/appcore.js`
(`followData`)). Un giudizio smette di seguire i dati appena qualcuno lo sceglie o ne scrive la nota: da quel momento è
del valutatore (`src/js/appcore.js` (`setByHand`)). Una valutazione fatta con una versione precedente tiene i giudizi
che ha, finché il valutatore non chiede di nuovo i suggerimenti.

Come si applicano: `src/js/appcore.js` (`applySuggestions`).

- **La localizzazione** non segue mai i dati: `src/js/appcore.js` (`'loc'`).
- **I fattori con una nota** del valutatore tengono il suo giudizio: `src/js/appcore.js` (`noted`).
- **Ogni altro fattore che ha un suggerimento** lo riceve al posto del giudizio attuale. Quando mancano i dati, i fattori
  si comportano in modi diversi:
  - superficie, piano, stato e distribuzione non hanno un suggerimento e tengono il loro giudizio;
  - età, esposizione, energia, spazi esterni e ascensore ricevono 0;
  - climatizzazione e parti comuni ricevono la differenza certa più piccola.

**Differenza certa più piccola.** Una caratteristica ha tre stati: sì, no e non indicata. Il motore non legge mai «non
indicata» come «no». Calcola due volte il punteggio di ogni unità, con tutte le caratteristiche non indicate prima
assenti e poi presenti, e suggerisce solo la differenza che c'è in tutti e due i casi: `src/js/engine.js` (`const sure`).
Esempio: l'immobile ha riscaldamento e aria condizionata. Il comparabile non ha il riscaldamento e non dice nulla
dell'aria condizionata. La differenza è 1 o 2, quindi il suggerimento è +1. Prima della versione 1.2.0 una caratteristica
non indicata contava come assente (rilievo F-28).

## 1.9 Pesi

> w_i = f_i × s_i  s_i = max(0,2; 1 − G_i) — `src/js/engine.js` (`wSource * similarity`), `src/js/engine.js` (`similarity`)

- **f** è l'affidabilità della fonte (§1.3).
- **s** è la somiglianza. È il complemento dell'aggiustamento lordo, con un minimo di 0,2 che si raggiunge quando
  G ≥ 0,8.
- **I comparabili esclusi o non validi** pesano zero.

I comparabili che hanno bisogno di correzioni minori contano di più. L'ordinanza spagnola chiede che la ponderazione dei
comparabili sia motivata e che sia indicato il peso di ognuno: art. 22.1.d di [ES-ECO805]. Il rapporto stampa ogni peso.

Il testo del risultato nel rapporto chiama la somiglianza «complemento dell'aggiustamento lordo», come la calcola il
codice: `src/js/report_i18n.js` (`complement of the gross adjustment`). Il codice precedente alla pubblicazione diceva
«inverso» (rilievo F-05, corretto).

## 1.10 Stimatori

Il valore unitario p* è uno dei quattro stimatori dei prezzi omogeneizzati p_h, scelto in `settings.estimator`. Se quello
scelto non si può calcolare, si usa la media ponderata: `src/js/engine.js` (`unitValue`).

| Stimatore | Definizione | Codice |
|---|---|---|
| `weighted` (predefinito) | Σ w·p_h / Σ w | `src/js/engine.js` (`weighted`) |
| `mean` | media aritmetica | `src/js/engine.js` (`mean`) |
| `median` | mediana | `src/js/engine.js` (`median`) |
| `trimmed` | media dopo aver tolto k = ⌊n · t / 2⌋ valori da ogni coda, t = `settings.trimPct` | `src/js/engine.js` (`trimmedMean`), `src/js/engine.js` (`Math.floor`) |

- **La media troncata** segue la regola della funzione TRIMMEAN dei fogli di calcolo [MS-TRIMMEAN]. Se `trimPct` manca,
  t = 0 e non si toglie niente. L'esempio usa t = 0,10, con cui sotto i 20 comparabili non si toglie niente: la media
  troncata è uguale alla media.
- **Il nome dello stimatore è controllato.** Sono accettati solo i quattro stimatori: `src/js/engine.js`
  (`ESTIMATORS.includes`). Il codice precedente alla pubblicazione accettava qualsiasi statistica del risultato, per
  esempio `max` (rilievo F-23, corretto).
- **I quartili** usati da un controllo di qualità seguono QUARTILE.INC [MS-QUARTILE-INC]: interpolazione lineare tra le
  statistiche d'ordine, la definizione 7 di [HYNDMAN-FAN-1996] (contenuto da verificare). Vedi `src/js/engine.js`
  (`quantileInc`).
- **La tabella di sensibilità del rapporto** mostra il valore con ogni stimatore, calcolato dal motore con detrazioni e
  riconciliazione: `src/js/report.js` (`function sensitivityRows`) (rilievo F-03, corretto).

## 1.11 Dispersione, affidabilità e intervallo di confidenza

### Dispersione e affidabilità

- **Deviazione standard s.** È la deviazione standard campionaria (n − 1) dei prezzi omogeneizzati: `src/js/engine.js`
  (`stdSample`).
- **Coefficiente di variazione.** CV = s ÷ media aritmetica: `src/js/engine.js` (`stats.cv`). È sempre quello non
  pesato, qualunque sia lo stimatore.
- **Affidabilità.** `src/js/engine.js` (`quality`):
  - alta, se CV ≤ 10%, n ≥ 6 e almeno metà dei fattori è stata confrontata (vedi sotto);
  - media, se CV ≤ 15%;
  - bassa, altrimenti;
  - nessuna, con meno di due comparabili.

**Fattori confrontati.** Prezzi vicini tra loro non provano niente da soli: un campione sembra omogeneo anche quando
nessuno ha indicato le differenze. Per questo il motore segna ogni fattore di ogni comparabile come confrontato o no:
`src/js/engine.js` (`known: own`). Un fattore è confrontato quando è vera una di queste cose:

- entrambe le unità indicano ciò che il fattore considera, per esempio l'anno di costruzione: `src/js/engine.js`
  (`function dataOf`). Per la localizzazione bastano l'indirizzo, la zona o la posizione del comparabile;
- il suo giudizio non è «=»;
- lo ha deciso il valutatore: con un coefficiente, con una nota, con un giudizio diverso da quello suggerito o con un
  giudizio che non segue più i dati: `src/js/engine.js` (`const own`), `src/js/engine.js` (`const byHand`).

Un fattore non confrontato tiene il coefficiente 1,00. Il rapporto e l'app lo mostrano come «·», non come «=».

Il numero medio dei fattori confrontati, sui comparabili in uso, è `src/js/engine.js` (`const informed`). Il motore lo
mette a confronto con il numero di fattori che quel tipo di immobile ha, `src/js/engine.js` (`const relevant`). Alcuni
tipi non li hanno tutti: `src/js/engine.js` (`const LACKING`).

| Tipo di immobile | Fattori che non ha |
|---|---|
| Terreno | piano, ascensore, età, stato, distribuzione, spazi esterni, climatizzazione, parti comuni, energia |
| Garage, posto auto, ripostiglio | distribuzione, esposizione, spazi esterni, climatizzazione, parti comuni, energia |
| Casa indipendente, bifamiliare, a schiera e rurale, villa | piano, ascensore |
| Negozio, magazzino, ufficio, immobile industriale e speciale | distribuzione, parti comuni |
| Ogni altro tipo | nessuno |

Un fattore di questa tabella conta lo stesso quando è stato confrontato, per esempio perché il valutatore gli ha dato un
giudizio. Il numero dei fattori confrontati non cambia mai il valore, i pesi o l'intervallo. Prima della versione 1.2.0 la
classe «alta» chiedeva solo la dispersione e il numero dei comparabili (rilievo F-33).

### Intervallo di confidenza

| Elemento | Regola | Codice |
|---|---|---|
| Livello | `settings.ciLevel`: 0,80, 0,90 o 0,95. Ogni altro valore dà 0,95. L'esempio e le valutazioni nate dall'esempio usano 0,80. | `src/js/engine.js` (`ciLevel`), `src/js/data.js` (`ciLevel`) |
| Valore critico t | t di Student a due code [STUDENT-1908], in tabella da 1 a 30 gradi di libertà; oltre 30, i valori della normale 1,282 / 1,645 / 1,96 | `src/js/engine.js` (`T_TABLE`), `src/js/engine.js` (`tab.inf`) |
| Stimatore ponderato | numerosità effettiva n_eff = (Σw)² / Σw², quella di [KISH-1965] (contenuto da verificare); deviazione standard pesata s_w = √(Σw(x − x̄_w)² / (Σw − Σw²/Σw)), la varianza pesata della GNU Scientific Library, che con pesi uguali diventa la solita forma con n − 1 [GSL-WSTATS]; gradi di libertà ⌊n_eff − 1⌋, almeno 1; semiampiezza h = t · s_w / √n_eff. Se s_w non si può calcolare o n_eff ≤ 1, si usa la formula degli altri stimatori. | `src/js/engine.js` (`useW`), `src/js/engine.js` (`nEff`), `src/js/engine.js` (`stdWeighted`), `src/js/engine.js` (`Math.floor(stats.nEff - 1`), `src/js/engine.js` (`half`) |
| Altri stimatori | h = t(n − 1) · s / √n, centrato sullo stimatore scelto | `src/js/engine.js` (`half`) |
| Intervallo del valore unitario | [p* − h; p* + h] | `src/js/engine.js` (`ciLow`) |
| Intervallo in denaro | round((estremo × S_rif + pertinenze) × rapporto − detrazioni). Il rapporto è 1, se non si riconciliano altri metodi (Parte 3). | `src/js/engine.js` (`rangeLow`), `src/js/engine.js` (`rangeHigh`) |

Con un solo comparabile il valore si calcola, ma non ci sono né l'intervallo né la classe di affidabilità, e l'avviso lo
dice: `src/js/engine.js` (`insufficient`) (rilievo F-21, corretto).

Che cosa significa l'intervallo, e quali approssimazioni contiene:

1. **È un intervallo t.** Presuppone prezzi omogeneizzati indipendenti e quasi normali. Si basa anche su tre
   semplificazioni:
   - i pesi sono trattati come fissi, con la stessa varianza dell'errore;
   - i gradi di libertà ⌊n_eff − 1⌋ sono una regola pratica;
   - oltre 30 gradi di libertà il valore critico passa di colpo a quello della normale.
2. **Per la mediana e la media troncata usa la semiampiezza della media.** È centrato sullo stimatore scelto, ma non
   riflette l'errore di campionamento proprio di quello stimatore. Il capitolo sul metodo del rapporto lo dice (rilievo
   F-07, corretto in parte).
3. **Misura l'errore di campionamento della stima centrale.** Non comprende l'incertezza di δ, K_neg e g, che si valuta
   nella [Parte 2](2-uncertainty.it.md).
4. **Non è un intervallo per il prezzo dell'immobile.** Quello sarebbe un intervallo di previsione, con semiampiezza di
   circa t · s_w · √(1 + 1/n_eff). Nell'esempio dà 436.000 – 600.000 (±15,8%), contro ±5,6% dell'intervallo di
   confidenza. Il rapporto chiama quest'ultimo «intervallo di confidenza della stima» e dice che cosa misura; il codice
   precedente alla pubblicazione lo chiamava «intervallo di valore» dell'immobile e, nella lettera, «intervallo
   ragionevole» (rilievo F-22, corretto).
5. **Non contiene il valore di mercato con la probabilità indicata.** In senso frequentista la probabilità riguarda la
   procedura, non il singolo intervallo. Il glossario del rapporto lo dice: `src/js/report_i18n.js`
   (`Confidence interval of the estimate',`); il codice precedente alla pubblicazione no (rilievo F-12, corretto).

## 1.12 Dal valore unitario al valore di mercato

1. **Valore dell'abitazione.** V_abitazione = p* × S_rif: `src/js/engine.js` (`dwellingValue`).
2. **Più le pertinenze dell'immobile.** V_mercato = V_abitazione + pertinenze, cioè i valori del posto auto e del
   ripostiglio in `settings.annex`: `src/js/engine.js` (`annexValue`), `src/js/engine.js` (`marketGross`).
3. **Detrazioni D.** La somma degli importi positivi che il valutatore elenca, per esempio il costo per mettere in regola
   un impianto: `src/js/engine.js` (`deductions`).
4. **Valore non arrotondato.** V_grezzo = V_mercato − D. Se si riconciliano altri metodi, V_grezzo = R − D, dove R è il
   valore riconciliato: `src/js/engine.js` (`ap.active`), `src/js/engine.js` (`totalRaw`).
5. **Arrotondamento.** `src/js/engine.js` (`roundTo(totalRaw, rounding)`).
   - Il passo è `settings.rounding`, se è positivo (almeno 1); altrimenti 1.000: `src/js/engine.js` (`1000`).
   - Le valutazioni nuove hanno un passo per paese: 100.000 per HU; 10.000 per CZ, DK, NO e SE; 1.000 per gli altri.
     `src/js/appcore.js` (`ROUNDING`).
   - Il passo del paese sostituisce quello di prima solo se quello era il passo predefinito del paese di prima:
     `src/js/appcore.js` (`roundingFor(state.meta.country)`).
6. **Valore unitario del totale.** V ÷ S_rif.
7. **Prezzo di uscita.** V × (1 + m/100), arrotondato a cinque passi di arrotondamento (5.000 con il passo di
   1.000), dove m = `settings.listingMarginPct` (5 nell'esempio): `src/js/engine.js` (`listingMarginPct`),
   `src/js/engine.js` (`const listingStep`). Il codice precedente alla pubblicazione arrotondava sempre a 5.000 (rilievo
   F-08, corretto).
   - È una raccomandazione commerciale, non un valore. Il glossario del rapporto lo spiega: `src/js/report_i18n.js`
     (`'Listing price'`) (rilievo F-12, corretto).

## 1.13 Avvisi e controlli di qualità

Il motore aggiunge al risultato questi avvisi:

| Codice | Condizione | Rimando al codice |
|---|---|---|
| `invalid_comp` | comparabile senza prezzo o superficie: lasciato fuori | `src/js/engine.js` (`invalid_comp`) |
| `high_adjustment` | aggiustamento lordo oltre il 35% | `src/js/engine.js` (`high_adjustment`) |
| `insufficient` | meno di 2 comparabili in uso | `src/js/engine.js` (`insufficient`) |
| `small_sample` | da 2 a 5 comparabili; il testo ne consiglia almeno sei, come chiede l'ordinanza spagnola | `src/js/engine.js` (`small_sample`) |
| `high_cv` | CV oltre il 15% | `src/js/engine.js` (`high_cv`) |
| `invalid_area` | immobile senza una superficie di riferimento valida: nessun valore, o un valore dai soli altri metodi | `src/js/engine.js` (`invalid_area`) |

Il controllo di qualità, `src/js/review.js`, fa queste verifiche:

| Verifica | ok / informazione / avviso / errore | Rimando al codice |
|---|---|---|
| Indirizzo e comune | presenti tutti e due / — / — / mancanti | `src/js/review.js` (`subject-address`) |
| Coordinate | presenti / — / mancanti / — | `src/js/review.js` (`subject-coords`) |
| Superficie di riferimento | > 0 / — / — / mancante | `src/js/review.js` (`subject-area`) |
| Riferimento catastale | presente / — / mancante / — | `src/js/review.js` (`subject-cadastre`) |
| Anno di costruzione | presente / — / mancante / — | `src/js/review.js` (`subject-year`) |
| Certificato energetico | presente / mancante / — / — | `src/js/review.js` (`subject-energy`) |
| Foto | ≥ 4 / 1–3 / nessuna / — | `src/js/review.js` (`subject-photos`) |
| Numero dei comparabili | ≥ 6 / — / 4–5 / ≤ 3 | `src/js/review.js` (`n >= 6`) |
| Dati dei comparabili | almeno metà dei fattori confrontati, in media / — / meno della metà / — | `src/js/review.js` (`const enough`) |
| Dispersione (CV) | ≤ 15% / — / ≤ 20% / > 20% | `src/js/review.js` (`cv <= 0.15`) |
| Aggiustamenti lordi | tutti ≤ 35% / — / qualcuno > 35% / qualcuno > 50% | `src/js/review.js` (`grossAdj > 0.5`) |
| Attualità dei dati | ≤ 6 mesi / — / > 6 mesi / > 12 mesi | `src/js/review.js` (`age(x) > 12`) |
| Vicinanza | tutti ≤ 2 km / — / qualcuno > 2 km / — | `src/js/review.js` (`distanceKm > 2`) |
| Fonti | ci sono altre fonti / tutti i comparabili a prezzo richiesto, come lo definisce il motore (portale, mandato, altra fonte o nessuna) / — / — | `src/js/review.js` (`onlyAsking`) |
| Valori anomali | nessuno / — / fuori da Q1 − 1,5·IQR … Q3 + 1,5·IQR, da 4 comparabili in su / — | `src/js/review.js` (`1.5 * iqr`) |
| Superfici dei comparabili | tutte entro −40%/+40% / — / altrimenti / — | `src/js/review.js` (`0.6`) |
| Coefficiente di trattativa | 0,88–0,99 / — / altrimenti / — | `src/js/review.js` (`0.88`) |
| Valori delle pertinenze | coerenti / — / pertinenza senza valore / — | `src/js/review.js` (`annexBad`) |
| Motivo della localizzazione | note presenti / localizzazione giudicata senza nota / — / — | `src/js/review.js` (`ratingNotes`) |
| Aggiornamento alla data | — / spento, con dati di più di 3 mesi / — / — | `src/js/review.js` (`timeAdjust === false`) |
| Dati dell'esempio | — / — / — / i dati di mercato o un comparabile sono quelli inventati dell'esempio | `src/js/review.js` (`example-data`) |
| Analisi di mercato | prezzo medio o serie, con la fonte / nessun dato di mercato: il rapporto non ha il capitolo sul mercato / cifre senza fonte / — | `src/js/review.js` (`market-data`) |
| Ampiezza dell'intervallo | ≤ 20% del valore / — / > 20% / — | `src/js/review.js` (`w > 0.2`) |
| Dati di mercato del metodo | confermati / — / non confermati (coefficiente di trattativa, andamento dei prezzi, pertinenze), o un file salvato prima di questa versione con i dati dell'esempio / — | `src/js/review.js` (`'method-market'`) |
| Motivo del coefficiente di trattativa | — / prezzi richiesti con il coefficiente predefinito, senza motivo / — / — | `src/js/review.js` (`'method-negotiation-reason'`) |
| Valori imposti | nessuno / coefficienti o importi delle pertinenze messi fuori dall'app / — / — | `src/js/review.js` (`'method-overrides'`) |
| Riconciliazione | motivo scritto / — / altri metodi pesati senza motivo / — | `src/js/review.js` (`'method-reconciliation'`) |
| Consulente, agenzia, scopo, date, data del sopralluogo, cliente | vedi il codice | `src/js/review.js` (`report-advisor`), `src/js/review.js` (`report-office`), `src/js/review.js` (`report-purpose`), `src/js/review.js` (`report-dates`), `src/js/review.js` (`visit-date`), `src/js/review.js` (`report-client`) |

- **Punteggio.** 100 meno le penalità (informazione 1,5; avviso 5; errore 14), tenuto tra 0 e 100: `src/js/review.js`
  (`PENALTY`), `src/js/review.js` (`score`).
- **Voto.** A ≥ 90, B ≥ 80, C ≥ 65, D ≥ 50, altrimenti E: `src/js/review.js` (`grade`).
- **Limiti dei valori anomali.** Seguono la regola del diagramma a scatola, di solito attribuita a Tukey [TUKEY-1977]
  (contenuto da verificare).
- **Verifica della trattativa.** L'intervallo 0,88–0,99 è presentato come ciò che Valesta si aspetta:
  `src/js/review.js` (`Valesta expects 0.88`). Il codice precedente alla pubblicazione lo chiamava sconto normale, senza
  una fonte (rilievo F-10, corretto).

Tutte le soglie sono scelte di Valesta. Solo il minimo di sei comparabili ha una fonte esterna, l'art. 21.1.c
dell'ordinanza spagnola [ES-ECO805]; Valesta lo consiglia in ogni paese e ne dice l'origine. I testi delle verifiche su
catasto ed energia nominano fonti spagnole solo per la Spagna: `src/js/review.js` (`const isES`) (rilievo F-09, corretto).

## 1.14 Esempio svolto

L'esempio è la valutazione dimostrativa, che è inventata: `src/js/data.js` (`settings`).

- **Immobile.** 113 m² costruiti; posto auto e ripostiglio compresi.
- **Data di valutazione.** 22 novembre 2026.
- **Impostazioni.** Stimatore ponderato, livello di confidenza 80%, trattativa 0,94, pertinenze 18.000 e 4.000.

I numeri qui sotto escono dal motore di questa versione, fatto girare con Node.js su quei dati;
`tests/methodology-docs.test.js` li controlla. Gli importi sono in euro, arrotondati al valore più vicino.

### Comparabili

| Id | P | S (m²) | K_neg | A | p | K | G | w | p_h |
|---|---|---|---|---|---|---|---|---|---|
| T1 | 579.000 | 103 | 0,94 | 18.000 | 5.109,32 | 0,9561 | 0,24 | 0,6460 | 4.884,96 |
| T2 | 412.000 | 94 | 0,94 | 22.000 | 3.885,96 | 1,0524 | 0,30 | 0,5950 | 4.089,63 |
| T3 | 274.000 | 83 | 0,94 | 0 | 3.103,13 | 1,2006 | 0,31 | 0,5865 | 3.725,67 |
| T4 | 488.000 | 110 | 0,94 | 22.000 | 3.970,18 | 1,1746 | 0,165 | 0,7098 | 4.663,26 |
| T5 | 557.000 | 140 | 0,94 | 18.000 | 3.611,29 | 1,1384 | 0,215 | 0,6673 | 4.111,20 |
| T6 | 641.000 | 121 | 0,94 | 18.000 | 4.830,91 | 1,0292 | 0,43 | 0,4845 | 4.971,91 |
| T7 | 474.500 | 94 | 0,94 | 22.000 | 4.510,96 | 0,9499 | 0,47 | 0,4505 | 4.285,04 |

- **Stessa data della valutazione.** Sono sette prezzi richiesti su portali, con la data di valutazione: K_t = 1.
- **Il valutatore ha escluso altri due comparabili.** Restano nel rapporto come riferimenti.
  - R1 è una nuova costruzione con un coefficiente proprio di 0,97.
  - R2 è un immobile occupato senza titolo, venduto come credito deteriorato e non sul mercato libero: `src/js/data.js`
    (`Illegally occupied`).

### Il comparabile T1, passo per passo

1. **Prezzo depurato.** P′ = 579.000 × 0,94 − 18.000 = 526.260.
2. **Prezzo unitario.** p = 526.260 ÷ 103 = 5.109,32.
3. **Giudizi.** Superficie −1 (k 0,97), piano +1 (1,03), stato −1 (0,95), distribuzione +1 (1,03), esposizione +1 (1,02),
   spazi esterni −2 (0,94), climatizzazione +1 (1,02).
4. **Coefficiente totale.** K = 0,9561. G = 0,03 + 0,03 + 0,05 + 0,03 + 0,02 + 0,06 + 0,02 = 0,24.
5. **Peso.** s = 0,76, quindi w = 0,85 × 0,76 = 0,6460.
6. **Prezzo omogeneizzato.** p_h = 5.109,32 × 0,9561 = 4.884,96.

### Statistiche e valore

| Grandezza | Valore |
|---|---|
| n | 7 |
| Media / mediana / media ponderata | 4.390,24 / 4.285,04 / 4.388,54 |
| s / CV | 461,63 / 10,51% |
| n_eff / s_w | 6,8488 / 458,97 |
| Gradi di libertà / t (80%) | 5 / 1,476 |
| Intervallo del valore unitario | 4.129,68 – 4.647,40 |
| V_abitazione = 4.388,54 × 113 | 495.905,10 |
| + pertinenze 22.000, arrotondato a 1.000 | **518.000** |
| Intervallo: (4.129,68 × 113 + 22.000) e (4.647,40 × 113 + 22.000), arrotondati | 489.000 – 547.000 |
| Prezzo di uscita: 518.000 × 1,05, arrotondato a 5.000 | 545.000 |
| Fattori confrontati, in media | 10,43 su 12 |
| Affidabilità | media (CV oltre il 10%) |
| Avvisi | T6 e T7: aggiustamento lordo oltre il 35% |

La Parte 2 aggiunge l'analisi dell'incertezza della stessa valutazione. La simulazione Monte Carlo dà P10 504.214, P50
517.872 e P90 531.887.

## 1.15 Limiti

- **I δ predefiniti non sono calibrati.** Sono un punto di partenza professionale, che il valutatore dovrebbe rivedere
  per ogni mercato.
- **I giudizi sono ordinali e in parte soggettivi.** La localizzazione è tutta un giudizio del valutatore.
- **I coefficienti sono indipendenti tra loro.** Gli effetti di due caratteristiche insieme sono colti solo dal prodotto.
- **Il coefficiente di trattativa e l'andamento dei prezzi sono dati, non stime.**
- **L'intervallo di confidenza si basa sulle ipotesi di §1.11.**
- **Diverse soglie sono scelte di Valesta.** Il numero minimo dei comparabili viene da regole spagnole.
- **Il metodo non corregge per diritti sull'immobile, finanziamento o condizioni di vendita**, se non con il coefficiente
  di trattativa e la scelta dei comparabili.
