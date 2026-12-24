# Parte 2 — L'incertezza della valutazione

English: [2-uncertainty.md](2-uncertainty.md)

Stato: bozza per la revisione tecnica, 24 novembre 2026. I rimandi al codice indicano il file e un nome che si trova in
quel punto.

## 2.1 Che cosa si misura

L'intervallo di confidenza della [Parte 1, §1.11](1-sales-comparison.it.md#111-dispersione-affidabilità-e-intervallo-di-confidenza)
misura quanto è disperso il campione omogeneizzato. Non dice quanto il valore dipenda da altre due cose:

1. **i singoli comparabili.** Il valore cambierebbe senza uno di loro?
2. **il giudizio del valutatore**, cioè i dati che Valesta non stima: il coefficiente di trattativa, l'andamento dei
   prezzi, i valori delle pertinenze, i pesi δ dei fattori e i giudizi.

`src/js/engine.js` (`function robustness`) risponde a tutte e due le domande, con un'analisi che esclude un comparabile
alla volta e una simulazione Monte Carlo. Con lo stesso seme il risultato è sempre lo stesso.

La usano tre parti:

- il rapporto fa 600 iterazioni: `src/js/report.js` (`n: 600`);
- l'app fa 600 iterazioni: `src/js/editor.js` (`n: 600`);
- gli strumenti IA fanno 300 iterazioni: `src/js/aitools.js` (`n: 300`).

## 2.2 Esclusione di un comparabile alla volta

È l'analisi che il rapporto chiama «leave-one-out». Per ogni comparabile in uso, il motore:

1. toglie quel comparabile: `src/js/engine.js` (`include = false`);
2. ricalcola tutta la valutazione con le stesse impostazioni;
3. registra il valore arrotondato V₋ᵢ e la variazione relativa Δᵢ = (V₋ᵢ − V) ÷ V: `src/js/engine.js` (`loo.push`).

Il risultato è l'elenco dei Δᵢ e il |Δᵢ| più grande: `src/js/engine.js` (`looMaxAbs`).

Un |Δᵢ| grande vuol dire che il valore si appoggia a un solo comparabile. Si confrontano valori arrotondati, quindi le
variazioni procedono per passi di arrotondamento. Con un valore di 518.000 arrotondato a 1.000, un passo è circa lo 0,2%.

## 2.3 Simulazione Monte Carlo

### Iterazioni e numeri casuali

- **Numero di iterazioni.** `opts.n`, 800 se non è indicato, tenuto tra 20 e 5.000: `src/js/engine.js`
  (`Math.min(5000`).
- **Numeri casuali.** Vengono da Mulberry32, un generatore a 32 bit: `src/js/engine.js` (`function mulberry32`).
- **Seme.** 20261122 se non è indicato: `src/js/engine.js` (`20261122`). Gli stessi dati danno sempre gli stessi
  risultati.

### Che cosa cambia in ogni iterazione

Ogni iterazione copia la valutazione (`src/js/engine.js` (`function lite`)) e fa variare questi dati, uno indipendente
dall'altro. U(a; b) è un'estrazione uniforme tra a e b.

| Dato | Variazione | Codice |
|---|---|---|
| Coefficiente di trattativa predefinito | K₀ + U(−0,02; +0,02), dove K₀ è l'impostazione, o 0,94 se manca | `src/js/engine.js` (`neg0`), `src/js/engine.js` (`u(-0.02, 0.02)`) |
| Andamento annuo dei prezzi | g₀ × U(0,5; 1,5) | `src/js/engine.js` (`trend0`), `src/js/engine.js` (`u(0.5, 1.5)`) |
| Valori del posto auto e del ripostiglio | ognuno × U(0,85; 1,15) | `src/js/engine.js` (`u(0.85, 1.15)`) |
| Peso δ di ogni fattore | ognuno × U(0,8; 1,2) | `src/js/engine.js` (`u(0.8, 1.2)`) |
| Ogni giudizio di ogni comparabile | con probabilità 0,10, un livello in su o in giù (alla pari), tenuto in [−2; +2] | `src/js/engine.js` (`rnd() < 0.1`) |

Poi ricalcola la valutazione e tiene il valore non arrotondato: `src/js/engine.js` (`totalRaw`).

### Che cosa non cambia

- **Alcuni coefficienti di trattativa.** Sono quelli propri dei comparabili e l'1,00 dei registri e delle vendite
  concluse. La variazione tocca solo i comparabili che usano quello predefinito.
- **I valori imposti dal valutatore:** né i coefficienti (`kOverride`) né gli importi delle pertinenze
  (`annexOverride`).
- **I pesi della riconciliazione con gli altri metodi.**
- **I pesi δ con la preimpostazione `uniform10`.** Quella ignora i δ, quindi farli variare non ha effetto.
- **Un andamento dei prezzi pari a zero resta zero**, perché varia per moltiplicazione.
- **Altri dati restano come sono scritti:**
  - prezzi, superfici e date;
  - la base della superficie e lo stimatore;
  - le detrazioni;
  - i dati degli altri metodi.

### Effetti da tenere presenti

- **I limiti.** Un giudizio già a ±2 si può spostare solo verso l'interno, e un δ vicino a 0,25 è tagliato dopo la
  variazione. Le variazioni sono quindi un po' asimmetriche.
- **Errore di campionamento della simulazione.** I percentili dipendono dal numero di iterazioni e dal seme. Con 800
  iterazioni, il P05 dell'esempio è 500.800 invece dei 501.222 che si ottengono con le 600 del rapporto.
- **Coefficiente di trattativa mancante.** Se quello predefinito manca, la simulazione lo fa variare attorno allo stesso
  valore usato dal calcolo, 1,00. Nel codice precedente alla pubblicazione lo faceva variare attorno a 0,94 mentre il
  valore usava 1,00: nell'esempio tutta la fascia P10–P90 stava sotto il valore di 551.000 (rilievo F-01, corretto).

### Risultati

- **Statistiche dei valori simulati.** Media, deviazione standard, CV e i percentili P05, P10, P50, P90 e P95. I
  percentili usano la stessa interpolazione dei quartili della Parte 1: `src/js/engine.js` (`p05`).
- **Istogramma.** 14 classi della stessa ampiezza: `src/js/engine.js` (`bins = 14`).

### Fondamento

- **Metodo Monte Carlo.** Campionamento casuale dei dati in ingresso per studiare il risultato [METROPOLIS-ULAM-1949].
- **Propagazione delle distribuzioni.** La JCGM 101:2008 descrive come propagare al risultato le distribuzioni dei dati
  di un modello, con un campionamento Monte Carlo [JCGM-101-2008]. Gli intervalli di Valesta sono giudizi, non
  distribuzioni stimate dai dati: vedi §2.7.

## 2.4 Come la presenta il rapporto

`src/js/report.js` (`function pUncertainty`) mostra:

- **P10, P50 e P90**, arrotondati con il passo di arrotondamento della valutazione: `src/js/report.js`
  (`function uncertaintyKpis`). Il codice precedente alla pubblicazione li arrotondava a 1.000 con qualsiasi valuta
  (rilievo F-08, corretto).
- **L'ampiezza** ±h, dove h = (P90 − P10) ÷ 2 ÷ V: `src/js/report.js` (`mc.p90 - mc.p10`).
- **Un istogramma** con la fascia P10–P90.
- **Un grafico a barre** delle variazioni senza ogni comparabile.

Poi il rapporto dà una classe alla stima: `src/js/report.js` (`robust`). Le soglie sono convenzioni di Valesta, non
prese da uno standard né stimate dai dati.

| Classe | Condizione |
|---|---|
| robusta | max \|Δᵢ\| ≤ 3% e h ≤ 5% |
| moderatamente sensibile | max \|Δᵢ\| ≤ 6% e h ≤ 10% |
| sensibile alle ipotesi | altrimenti |

Il rapporto elenca le ipotesi della simulazione. Aggiunge che l'analisi non è una dichiarazione di «incertezza materiale
della valutazione»: `src/js/report_i18n.js` (`material valuation uncertainty`). L'introduzione dice che le ipotesi variano
negli intervalli indicati: `src/js/report_i18n.js` (`within the ranges set out below`). Il codice precedente alla
pubblicazione rimandava qui a «IVS 104 / RICS VPS 6», che la [Parte 4](4-international-framework.it.md) non ha potuto
verificare (rilievo F-16, corretto).

## 2.5 Esempio svolto

È la valutazione dimostrativa della Parte 1, con valore 518.000, 600 iterazioni e seme 20261122.

### Senza un comparabile alla volta

| Comparabile tolto | Valore senza | Variazione |
|---|---|---|
| T1 | 508.000 | −1,93% |
| T2 | 524.000 | +1,16% |
| T3 | 530.000 | +2,32% |
| T4 | 511.000 | −1,35% |
| T5 | 524.000 | +1,16% |
| T6 | 509.000 | −1,74% |
| T7 | 519.000 | +0,19% |

La variazione più grande è 2,32%, senza T3.

### Monte Carlo

Su 600 iterazioni:

| Statistica | Valore |
|---|---|
| Media | 518.033 |
| Deviazione standard | 10.592 (CV 2,04%) |
| P05 | 501.222 |
| P10 | 504.214 |
| P50 | 517.872 |
| P90 | 531.887 |
| P95 | 535.468 |

L'ampiezza è h = (531.887 − 504.214) ÷ 2 ÷ 518.000 = 2,67%. Poiché 2,32% ≤ 3% e 2,67% ≤ 5%, per le soglie di Valesta la
stima è **robusta**.

### Confronto con l'intervallo di confidenza

Per confronto, l'intervallo di confidenza all'80% della Parte 1 (489.000 – 547.000) è ±5,60% del valore. I due rispondono
a domande diverse, e Valesta non li unisce:

- l'intervallo di confidenza riflette la dispersione del campione;
- la simulazione riflette la sensibilità al giudizio.

## 2.6 Tre misure, tre domande

| Misura | Domanda a cui risponde | Parte |
|---|---|---|
| Intervallo di confidenza | Quanto è precisa la stima centrale, data la dispersione del campione omogeneizzato? | Parte 1, §1.11 |
| Senza un comparabile alla volta | Il valore dipende da un solo comparabile? | §2.2 |
| Monte Carlo | Quanto si sposta il valore quando i dati di giudizio variano negli intervalli di Valesta? | §2.3 |

La letteratura intende l'incertezza della valutazione come il dubbio sul valore alla data di valutazione, diverso dalla
variabilità tra valutatori o nel tempo [FRENCH-GABRIELLI-2004] (contenuto da verificare). Le tre misure ne coprono una
parte. Nessuna copre gli errori nei dati (superfici o prezzi sbagliati), la scelta dei comparabili o la scelta del metodo.

## 2.7 Limiti

- **Gli intervalli sono convenzioni di Valesta.** Non sono stimati dai dati: ±0,02, ×0,5–1,5, ±15%, ±20% e 10%.
- **I dati variano uno indipendente dall'altro.** Gli errori di giudizio veri possono essere legati, per esempio i δ e i
  giudizi.
- **Gli spostamenti casuali dei giudizi trattano tutti i fattori allo stesso modo.**
- **L'analisi senza un comparabile alla volta usa valori arrotondati.** La simulazione usa quelli non arrotondati.
- **L'analisi non comprende l'errore di campionamento dell'intervallo di confidenza.**
- **L'analisi non è una dichiarazione di incertezza materiale della valutazione secondo gli standard professionali**,
  come dice il rapporto.
