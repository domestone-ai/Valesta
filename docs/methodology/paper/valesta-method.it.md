<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="../../../brand/valesta-logo-reverse.svg">
    <img src="../../../brand/valesta-logo.svg" alt="Valesta" width="280">
  </picture>
</p>

# Confronto di mercato con omogeneizzazione per coefficienti: il metodo di valutazione di Valesta

**Domestone S.r.l.** · Articolo tecnico · Bozza per la revisione tecnica, 24 novembre 2026

Copyright (C) 2026 Domestone S.r.l. Questo articolo fa parte del repository di Valesta ed è coperto dalla sua licenza;
vedi [LICENSE](../../../LICENSE) e [NOTICE](../../../NOTICE). La versione inglese è in
[valesta-method.en.md](valesta-method.en.md).

Il nome Valesta e il logo appartengono a Domestone S.r.l. e non sono coperti dalla licenza AGPL-3.0 dell'app; vedi
[TRADEMARK_POLICY.md](../../../TRADEMARK_POLICY.md).

## Sommario

Valesta è un'applicazione open source per la valutazione di immobili residenziali e di altre tipologie. Il suo metodo
principale è un confronto di mercato in cui le differenze tra l'immobile oggetto di stima e ciascun comparabile sono
espresse con coefficienti di omogeneizzazione moltiplicativi su una scala ordinale a cinque livelli. L'articolo
formalizza il metodo: la depurazione dei prezzi dei comparabili (trattativa, tempo e pertinenze), l'omogeneizzazione
dei prezzi unitari, la ponderazione dei comparabili per affidabilità della fonte e somiglianza, la scelta dello
stimatore, l'intervallo di confidenza della stima con una numerosità campionaria effettiva e il passaggio dal valore
unitario al valore di mercato. Descrive poi come Valesta rende conto dell'incertezza dovuta al giudizio del valutatore,
con un'analisi a esclusione di un comparabile alla volta e una simulazione Monte Carlo sui dati di giudizio, e come
sono riconciliati gli altri approcci. Un esempio numerico sintetico, calcolato dal codice descritto, mostra ogni
passaggio. L'articolo collega il metodo agli standard internazionali e nazionali e alla teoria dei prezzi edonici, e
ne dichiara i limiti: i coefficienti predefiniti sono valori esperti non calibrati su dati di mercato, i giudizi sono
ordinali e in parte soggettivi, e l'intervallo di confidenza misura la precisione della stima, non l'intervallo dei
prezzi a cui l'immobile potrebbe essere venduto.

**Parole chiave:** valutazione immobiliare; metodo del confronto di mercato; approccio di mercato; coefficienti di
omogeneizzazione; tabella degli aggiustamenti; prezzi edonici; numerosità campionaria effettiva; incertezza della
valutazione; simulazione Monte Carlo.

## 1. Introduzione

L'approccio di mercato stima il valore per confronto con i prezzi di immobili simili. Gli International Valuation
Standards lo includono tra gli approcci di valutazione (IVS 103, *Valuation Approaches*) [IVSC-2025], il Red Book della
RICS dichiara di essere allineato a quegli standard [RICS-RB-2025] e gli European Valuation Standards sono pubblicati da
TEGoVA [TEGOVA-EVS-2025]. Fino a che punto questi standard vincolino la tecnica di aggiustamento va verificato sui
testi (contenuto da verificare); la prassi nazionale, in ogni caso, è diversa da paese a paese: l'ordinanza spagnola
sulle valutazioni a fini finanziari richiede un'omogeneizzazione con criteri, coefficienti e pesi motivati, su
informazioni relative ad almeno sei transazioni od offerte [ES-ECO805]; il regolamento tedesco sulla valutazione
corregge i prezzi di confronto con indici e coefficienti di conversione ricavati dai prezzi di compravendita
[DE-IMMOWERTV]; in Italia il nome «market comparison approach» (MCA) indica comunemente un aggiustamento basato sui
prezzi marginali delle caratteristiche [IT-UNI11612] [IT-CVI] (da verificare sui testi, che sono a pagamento).

Valesta applica una tecnica di confronto che chiamiamo *confronto di mercato con omogeneizzazione per coefficienti*.
Ogni differenza tra l'immobile e un comparabile è valutata su una scala a cinque livelli e tradotta in un coefficiente;
il prodotto dei coefficienti omogeneizza il prezzo unitario del comparabile; uno stimatore ponderato dei prezzi
omogeneizzati fornisce il valore unitario. La tecnica è vicina all'omogeneizzazione dell'ordinanza spagnola e ha la
struttura del metodo comparativo tedesco, ma i suoi coefficienti sono valori esperti predefiniti, non stime ricavate
da dati di mercato.

Il contributo dell'articolo è un'esposizione completa e verificabile del metodo: ogni formula è data con i suoi
parametri, ogni soglia è indicata come convenzione quando lo è, e ogni numero dell'esempio è prodotto dal codice
pubblicato. Il software, i suoi test e una documentazione tecnica più ampia sono nello stesso repository (vedi
*Riproducibilità*).

La sezione 2 riassume il contesto. La sezione 3 definisce il modello. La sezione 4 descrive l'analisi dell'incertezza
dovuta al giudizio e la sezione 5 gli altri approcci e la loro riconciliazione. La sezione 6 è l'esempio numerico. La
sezione 7 discute le proprietà, i limiti e la calibrazione del metodo, e la sezione 8 conclude.

> **Nota sulle fonti.** Ogni riferimento citato riporta, nella bibliografia di Valesta, la data e la portata della sua
> verifica. Quando un'affermazione si basa su una fonte di cui non è stato possibile controllare il contenuto sul testo
> (ma solo i dati bibliografici), è indicata come «contenuto da verificare».

## 2. Contesto

### 2.1 Metodi di aggiustamento

[PAGOURTZI-2003] passa in rassegna i principali metodi di valutazione. Nell'ambito del confronto di mercato, tre modi
di trattare le differenze tra immobili sono qui rilevanti.

- **Tabelle di aggiustamento.** Nella prassi statunitense il sales comparison approach corregge il prezzo di ciascun
  comparabile per ogni elemento di confronto e riconcilia i prezzi corretti; ai comparabili che richiedono correzioni
  minori si dà in genere più peso [AI-ARE-16] (contenuto da verificare).
- **Coefficienti.** L'ordinanza spagnola omogeneizza i comparabili con «criterios, coeficientes y/o ponderaciones»,
  che devono essere motivati (art. 22.1.d) [ES-ECO805]; il regolamento tedesco usa coefficienti di conversione (§ 19) e
  indici (§ 18) che organismi ufficiali ricavano dai prezzi di compravendita [DE-IMMOWERTV].
- **Prezzi edonici.** La teoria edonica tratta un immobile come un insieme di caratteristiche e stima dai prezzi osservati il prezzo implicito di ciascuna [ROSEN-1974] (contenuto da verificare). Un modello edonico log-lineare,
  ln P = α + Σ<sub>j</sub> β<sub>j</sub> x<sub>j</sub> + ε, implica che due immobili che differiscono di
  Δx<sub>j</sub> nella caratteristica j abbiano prezzi nel rapporto exp(β<sub>j</sub> Δx<sub>j</sub>).

I coefficienti di Valesta si possono leggere come una versione al primo ordine del rapporto edonico (sezione 3.4), con
la differenza che le loro pendenze sono fissate a priori anziché stimate.

### 2.2 Incertezza della valutazione

L'incertezza della valutazione è il dubbio sul valore dichiarato alla data di valutazione, che la letteratura distingue
dalla variabilità tra valutatori e nel tempo [FRENCH-GABRIELLI-2004] (contenuto da verificare). La dispersione
statistica dei comparabili è solo una delle sue fonti; i dati fissati dal valutatore sono un'altra. Valesta rende conto
della prima con un intervallo di confidenza (sezione 3.7) e della seconda con un'analisi di sensibilità (sezione 4).

## 3. Il modello

### 3.1 Dati e notazione

La valutazione ha un immobile oggetto di stima, con superficie di riferimento S<sub>0</sub>, e n comparabili
i = 1, …, n scelti dal valutatore. Ogni comparabile ha un prezzo P<sub>i</sub>, una superficie S<sub>i</sub>, una
data, una fonte e i giudizi n<sub>ij</sub> su J fattori j = 1, …, J. L'elenco predefinito di Valesta ha J = 12 fattori
(Appendice A). Il valutatore fissa: un coefficiente di trattativa, un trend annuo dei prezzi g, i valori delle
pertinenze (posto auto e ripostiglio), il peso δ<sub>j</sub> di ciascun fattore, l'affidabilità f di ciascuna fonte,
lo stimatore, il livello di confidenza e il passo di arrotondamento.

![Schema delle fasi del metodo: comparabili, depurazione, prezzi unitari, omogeneizzazione, pesi, stimatore, intervallo di confidenza e valore di mercato, con le analisi delle sezioni 4 e 5](figures/fig-1.it.svg)

**Figura 1.** Le fasi del metodo, con le sezioni e le equazioni che le descrivono; in basso, le analisi delle sezioni 4 e 5.

### 3.2 Depurazione dei prezzi

Ogni prezzo è ricondotto al prezzo probabile della sola abitazione alla data di valutazione:

```math
P'_i = P_i \cdot K_{\mathrm{neg},i} \cdot K_{t,i} - A_i \qquad (1)
```

- **Trattativa K<sub>neg,i</sub>.** Il coefficiente proprio del comparabile, se il valutatore lo fissa; altrimenti 1
  per i prezzi di compravendita (registri, notaio, vendite concluse) e, per i prezzi di offerta, il valore predefinito
  della valutazione, che è 1 se non è impostato. Valesta non stima questo coefficiente: è un dato del valutatore, la cui
  motivazione è stampata nel rapporto.
- **Tempo K<sub>t,i</sub>.** Un trend composto sui mesi m<sub>i</sub> ≥ 0 tra la data del comparabile e la data di
  valutazione, con mesi di 30,4375 giorni e g limitato a [−0,5; 0,5]:

```math
K_{t,i} = (1 + g)^{m_i / 12} \qquad (2)
```

- **Pertinenze A<sub>i</sub>.** I valori del posto auto e del ripostiglio compresi nel prezzo del comparabile, in modo
  da confrontare abitazioni con abitazioni; le pertinenze dell'immobile oggetto di stima si aggiungono nella
  sezione 3.8.

L'aggiornamento dei prezzi di confronto alla data di valutazione con un indice è anche la tecnica del regolamento
tedesco (§ 9, comma 1, e § 18) [DE-IMMOWERTV].

### 3.3 Prezzi unitari e base di superficie

```math
p_i = \frac{P'_i}{S_i} \qquad (3)
```

La base di superficie è la superficie costruita, la superficie costruita con le parti comuni o la superficie utile.
Quando un comparabile non ha la superficie della base scelta, essa si ricava dall'altra con un rapporto tra costruita
e utile (1,18 per impostazione predefinita). La superficie S<sub>0</sub> dell'immobile è sulla stessa base; con la superficie costruita con le parti comuni, le superfici dei comparabili sono prese come registrate, e il valutatore deve assicurarsi che siano sulla stessa base.

### 3.4 Coefficienti di omogeneizzazione

Il valutatore esprime un giudizio su ogni fattore con la scala n<sub>ij</sub> ∈ {−2, −1, 0, +1, +2}: positivo quando
l'immobile è migliore del comparabile, così che il prezzo del comparabile sia corretto al rialzo. Valesta può suggerire
i giudizi a partire dai dati (superficie, piano, ascensore, età, stato, distribuzione, esposizione, spazi esterni,
impianti, parti comuni, classe energetica), ma mai per la localizzazione, e prevalgono i giudizi motivati del
valutatore. Con il peso δ<sub>j</sub> del fattore j:

```math
k_{ij} = 1 + n_{ij} \cdot \delta_j, \qquad K_i = \prod_j k_{ij}, \qquad p_{h,i} = p_i \cdot K_i \qquad (4)
```

δ<sub>j</sub> è limitato a [0; 0,25], quindi ogni k<sub>ij</sub> sta in [0,5; 1,5]. Con i pesi predefiniti
(Appendice A), K<sub>i</sub> va da 0,4195 (tutti i giudizi −2) a 2,2172 (tutti +2). Il prodotto rende indifferente
l'ordine dei fattori e mantiene K<sub>i</sub> positivo; il prezzo è che le correzioni si compongono (due correzioni del
+5% danno +10,25%).

**Relazione con i prezzi edonici.** Passando ai logaritmi,

```math
\ln K_i = \sum_j \ln(1 + n_{ij}\,\delta_j) \approx \sum_j n_{ij}\,\delta_j \qquad (5)
```

che è il rapporto edonico della sezione 2.1 con Δx<sub>ij</sub> = n<sub>ij</sub> misurato su una scala ordinale e
β<sub>j</sub> = δ<sub>j</sub> per livello. L'analogia chiarisce che cosa sia δ<sub>j</sub>: un prezzo implicito
ipotizzato di un livello della scala, in termini relativi. Nella prassi edonica sarebbe stimato dalle transazioni [ROSEN-1974] (contenuto da verificare); i coefficienti di conversione tedeschi sono ricavati da organismi ufficiali dai prezzi di compravendita
(§ 19) [DE-IMMOWERTV]. In Valesta i valori predefiniti sono valori esperti scritti nel codice; il rapporto indica per
ogni δ<sub>j</sub> se è il valore predefinito di Valesta o se è stato fissato dal valutatore, con la sua fonte.

### 3.5 Pesi

I comparabili che richiedono correzioni minori portano più informazione sull'immobile. Valesta misura la correzione con
l'aggiustamento lordo G<sub>i</sub> e pesa ogni comparabile per l'affidabilità f<sub>i</sub> della fonte e per la
somiglianza s<sub>i</sub>:

```math
G_i = \sum_j \lvert k_{ij} - 1 \rvert = \sum_j \lvert n_{ij} \rvert\,\delta_j, \qquad s_i = \max(0{,}2;\ 1 - G_i), \qquad w_i = f_i \cdot s_i \qquad (6)
```

Le affidabilità predefinite sono 1,00 per registri, atti notarili e vendite concluse, 0,95 per i mandati di agenzia,
0,85 per gli annunci dei portali e 0,80 per le altre fonti. La somiglianza decresce linearmente con G<sub>i</sub> e
raggiunge il minimo di 0,2 per G<sub>i</sub> = 0,8; un comparabile con aggiustamento lordo superiore al 35% è
segnalato. Pesi e soglie sono convenzioni di Valesta. L'ordinanza spagnola richiede che la ponderazione dei comparabili
sia motivata e che il peso di ciascuno sia dichiarato (art. 22.1.d) [ES-ECO805]; il rapporto stampa ogni peso.

![Grafico della somiglianza in funzione dell'aggiustamento lordo, con i sette comparabili dell'esempio](figures/fig-3.it.svg)

**Figura 3.** La somiglianza s in funzione dell'aggiustamento lordo G, equazione (6), con i sette comparabili dell'esempio
della sezione 6; un comparabile con G superiore a 0,35 è segnalato.

### 3.6 Stimatori

Il valore unitario p\* è uno di quattro stimatori dei prezzi omogeneizzati; quello predefinito è la media ponderata:

```math
p^{*} = \frac{\sum_i w_i\, p_{h,i}}{\sum_i w_i} \qquad (7)
```

Le alternative sono la media aritmetica, la mediana e la media troncata, che elimina ⌊n·t/2⌋ valori da ciascuna coda
come la funzione TRIMMEAN dei fogli di calcolo [MS-TRIMMEAN]. Il rapporto tecnico mostra il valore con ogni stimatore, e il testo del risultato indica la massima differenza tra media aritmetica, mediana e media ponderata.

### 3.7 Dispersione e intervallo di confidenza della stima

La dispersione dei prezzi omogeneizzati è misurata dalla deviazione standard campionaria s e dal coefficiente di
variazione CV = s / x̄. La classe di affidabilità è alta se CV ≤ 10%, n ≥ 6 e in media è stata confrontata almeno metà
dei fattori, media se CV ≤ 15%, bassa altrimenti; queste soglie sono convenzioni, e il campione minimo di sei è quello
dell'ordinanza spagnola (art. 21.1.c) [ES-ECO805]. La terza condizione esiste perché un campione sembra omogeneo anche
quando nessuno ha indicato le differenze tra le unità. Un fattore è confrontato quando entrambe le unità indicano ciò
che esso considera, o quando il valutatore gli ha dato un giudizio. Il numero dei fattori confrontati cambia solo la
classe, mai il valore.

Con lo stimatore ponderato, pesi disuguali riducono l'informazione del campione. Valesta usa la numerosità campionaria
effettiva di Kish [KISH-1965] (contenuto da verificare) e la varianza ponderata con la correzione per pesi di
affidabilità della GNU Scientific Library [GSL-WSTATS]:

```math
n_{\mathrm{eff}} = \frac{\left(\sum_i w_i\right)^2}{\sum_i w_i^2} \qquad (8)
```

```math
s_w^2 = \frac{\sum_i w_i\,(p_{h,i} - p^{*})^2}{\sum_i w_i - \sum_i w_i^2 / \sum_i w_i} \qquad (9)
```

L'intervallo di confidenza della stima al livello 1 − α usa la distribuzione t di Student [STUDENT-1908] con
ν = max(1, ⌊n<sub>eff</sub> − 1⌋) gradi di libertà:

```math
p^{*} \pm h, \qquad h = t_{1-\alpha/2,\,\nu} \cdot \frac{s_w}{\sqrt{n_{\mathrm{eff}}}} \qquad (10)
```

Per gli altri stimatori, h = t<sub>1−α/2, n−1</sub> · s / √n, centrato sullo stimatore scelto; per la mediana e la media
troncata è un'approssimazione, che il rapporto dichiara. I valori critici sono tabulati da 1 a 30 gradi di libertà;
oltre 30 si usano i quantili della normale.

> **Che cosa significa l'intervallo.** Nelle ipotesi di prezzi omogeneizzati indipendenti e approssimativamente normali,
> con pesi trattati come fissi, la procedura copre con probabilità 1 − α il prezzo unitario omogeneizzato medio del
> segmento di mercato. Misura la precisione della stima. *Non* è l'intervallo in cui cadrebbe il prezzo dell'immobile:
> quello sarebbe un intervallo di previsione, con semiampiezza di circa
>
> ```math
> h_{\mathrm{pred}} \approx t_{1-\alpha/2,\,\nu} \cdot s_w \cdot \sqrt{1 + \frac{1}{n_{\mathrm{eff}}}} \qquad (11)
> ```
>
> più ampio del fattore √(n<sub>eff</sub> + 1) (sezione 6). L'intervallo non contiene neppure il valore di mercato «con
> probabilità 1 − α»: in senso frequentista la probabilità riguarda la procedura, non il singolo intervallo. Per questo
> il rapporto lo chiama *intervallo di confidenza della stima*. L'intervallo ignora inoltre l'incertezza dei dati fissati
> dal valutatore, di cui tratta la sezione 4.

### 3.8 Dal valore unitario al valore di mercato

```math
V = \mathrm{round}\left(p^{*} \cdot S_0 + A_0 - D;\ r\right) \qquad (12)
```

dove A<sub>0</sub> è il valore delle pertinenze dell'immobile, D le detrazioni indicate dal valutatore (per esempio il
costo di regolarizzazione di un impianto) e r il passo di arrotondamento della valutazione. Gli estremi dell'intervallo
dell'equazione (10) si convertono allo stesso modo e sono mostrati solo quando il confronto di mercato concorre al
valore. Il prezzo di uscita è V × (1 + m), arrotondato a cinque passi di arrotondamento, dove m è il
margine scelto dal valutatore: è una raccomandazione commerciale, non un valore. La base di valore è il valore di
mercato come definito dagli International Valuation Standards (IVS 102, *Bases of Value*) [IVSC-2025].

## 4. Analisi dell'incertezza dovuta al giudizio

### 4.1 Esclusione di un comparabile alla volta

Per ogni comparabile i in uso la valutazione è ricalcolata senza di esso (*leave-one-out*), e si riporta la variazione
relativa Δ<sub>i</sub> = (V<sub>−i</sub> − V) / V. Un |Δ<sub>i</sub>| elevato indica che il valore dipende da un solo
comparabile. Poiché si confrontano valori arrotondati, le variazioni procedono per passi di arrotondamento.

### 4.2 Simulazione Monte Carlo dei dati di giudizio

Il metodo Monte Carlo studia l'uscita di un modello campionando casualmente i suoi ingressi [METROPOLIS-ULAM-1949] (contenuto da verificare); la
guida metrologica JCGM 101:2008 descrive in questo modo la propagazione delle distribuzioni degli ingressi attraverso
un modello [JCGM-101-2008]. Valesta applica la tecnica ai dati fissati dal valutatore. In ogni iterazione
r = 1, …, N, in modo indipendente e uniforme:

- il coefficiente di trattativa varia entro ±0,02 dal suo valore;
- il trend temporale è moltiplicato per un fattore in [0,5; 1,5];
- ogni valore delle pertinenze è moltiplicato per un fattore in [0,85; 1,15];
- ogni δ<sub>j</sub> è moltiplicato per un fattore in [0,8; 1,2];
- ogni giudizio, con probabilità 0,1, si sposta di un livello, in alto o in basso con uguale probabilità, entro
  [−2, 2].

L'intera valutazione è ricalcolata, ottenendo V<sup>(r)</sup> prima dell'arrotondamento. Valesta riporta media,
deviazione standard e percentili P05, P10, P50, P90 e P95 dei valori simulati, con interpolazione lineare tra le
statistiche d'ordine (definizione 7 di [HYNDMAN-FAN-1996], contenuto da verificare), e l'ampiezza

```math
h_{\mathrm{MC}} = \frac{\mathrm{P90} - \mathrm{P10}}{2\,V} \qquad (13)
```

Il rapporto usa N = 600 e un seme fisso di un generatore pseudocasuale deterministico, così che la stessa valutazione
dia sempre gli stessi numeri. La stima è classificata robusta se max |Δ<sub>i</sub>| ≤ 3% e h<sub>MC</sub> ≤ 5%,
moderatamente sensibile se max |Δ<sub>i</sub>| ≤ 6% e h<sub>MC</sub> ≤ 10%, sensibile alle ipotesi altrimenti.

Gli intervalli e le soglie sono convenzioni di Valesta, non distribuzioni stimate dai dati. La simulazione è quindi
un'analisi di sensibilità nella forma della JCGM 101 più che una misura dell'incertezza nel suo senso (contenuto da verificare), e il rapporto
dichiara che non costituisce una dichiarazione di incertezza materiale della valutazione.

### 4.3 Tre misure, tre domande

| Misura | Domanda |
|---|---|
| Intervallo di confidenza della stima | Quanto è precisa la stima centrale, data la dispersione del campione omogeneizzato? |
| Esclusione di un comparabile alla volta | Il valore dipende da un solo comparabile? |
| Monte Carlo | Quanto si sposta il valore quando i dati di giudizio variano negli intervalli dichiarati? |

Nessuna copre gli errori nei dati, la scelta dei comparabili o la scelta del metodo.

## 5. Altri approcci e riconciliazione

Per gli immobili il cui valore dipende dal reddito o dal costo, Valesta calcola altri tre approcci con i dati del
valutatore:

- **capitalizzazione del reddito:** V<sub>I</sub> = 12 R (1 − v)(1 − c) / y, con canone mensile R, sfitto v, costi
  operativi c e tasso di capitalizzazione y;
- **costo di ricostruzione deprezzato:** V<sub>C</sub> = L + S · u · (1 + φ)(1 + π)(1 − d), con valore dell'area L,
  costo unitario u, spese tecniche φ, utile del promotore π e deprezzamento d;
- **valore di trasformazione (metodo residuale):** V<sub>R</sub> = GDV − B − φB − ρ(B + φB) − πGDV − σGDV, con valore
  di realizzo GDV, costo di costruzione B, spese tecniche φ, oneri finanziari ρ, utile π e costi di vendita σ.

I valori sono riconciliati con i pesi del valutatore, normalizzati sugli approcci in uso, e la motivazione del
valutatore è stampata. Si ritiene che gli standard internazionali e la letteratura statunitense richiedano una
spiegazione del peso dato a ciascun risultato [IVSC-2025] [AI-ARE-16] (contenuto da verificare). I flussi di cassa attualizzati e il
metodo reddituale sulla gestione, usuali per alcune tipologie, non sono calcolati; il rapporto li indica quando si
applicano.

## 6. Esempio numerico

L'esempio è la valutazione dimostrativa di Valesta, che è sintetica. L'immobile è un appartamento di 113 m² di
superficie costruita, con posto auto e ripostiglio; la data di valutazione è il 22 novembre 2026; le impostazioni sono
lo stimatore ponderato, un livello di confidenza dell'80%, un coefficiente di trattativa di 0,94 e valori delle
pertinenze di 18.000 e 4.000. Gli importi sono in euro e i numeri sono quelli calcolati dal codice (arrotondati al
valore più vicino, con le metà per eccesso).

**Tabella 1.** Comparabili in uso: prezzo P, superficie S, coefficiente di trattativa, detrazione per pertinenze A,
prezzo unitario p, coefficiente totale K, aggiustamento lordo G, peso w e prezzo unitario omogeneizzato p<sub>h</sub>.

| Id | P | S (m²) | K<sub>neg</sub> | A | p | K | G | w | p<sub>h</sub> |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| T1 | 579.000 | 103 | 0,94 | 18.000 | 5.109,32 | 0,9561 | 0,24 | 0,6460 | 4.884,96 |
| T2 | 412.000 | 94 | 0,94 | 22.000 | 3.885,96 | 1,0524 | 0,30 | 0,5950 | 4.089,63 |
| T3 | 274.000 | 83 | 0,94 | 0 | 3.103,13 | 1,2006 | 0,31 | 0,5865 | 3.725,67 |
| T4 | 488.000 | 110 | 0,94 | 22.000 | 3.970,18 | 1,1746 | 0,165 | 0,7098 | 4.663,26 |
| T5 | 557.000 | 140 | 0,94 | 18.000 | 3.611,29 | 1,1384 | 0,215 | 0,6673 | 4.111,20 |
| T6 | 641.000 | 121 | 0,94 | 18.000 | 4.830,91 | 1,0292 | 0,43 | 0,4845 | 4.971,91 |
| T7 | 474.500 | 94 | 0,94 | 22.000 | 4.510,96 | 0,9499 | 0,47 | 0,4505 | 4.285,04 |

Tutti e sette sono prezzi di offerta di portali datati alla data di valutazione, quindi K<sub>t</sub> = 1 e f = 0,85.
Per T1: P′ = 579.000 × 0,94 − 18.000 = 526.260; p = 526.260 / 103 = 5.109,32; sette giudizi danno K = 0,9561 e
G = 0,24; s = 0,76 e w = 0,85 × 0,76 = 0,6460; p<sub>h</sub> = 4.884,96. Altri due comparabili sono stati esclusi dal
valutatore e sono riportati come riferimenti.

**Tabella 2.** Statistiche e valore.

| Grandezza | Valore |
|---|---:|
| Media / mediana / media ponderata | 4.390,24 / 4.285,04 / 4.388,54 |
| s / CV | 461,63 / 10,51% |
| n<sub>eff</sub> / s<sub>w</sub> | 6,8488 / 458,97 |
| ν / t (80%) | 5 / 1,476 |
| Intervallo di confidenza del valore unitario | 4.129,68 – 4.647,40 |
| Valore di mercato: 4.388,54 × 113 + 22.000, arrotondato a 1.000 | 518.000 |
| Intervallo di confidenza della stima, in valore | 489.000 – 547.000 (±5,6%) |
| Intervallo di previsione, equazione (11), per confronto | 436.000 – 600.000 (±15,8%) |

Il coefficiente di variazione del 10,51% dà una classe di affidabilità media, e T6 e T7 sono segnalati per
aggiustamenti lordi superiori al 35%. I tre stimatori differiscono al massimo del 2,5%, e la mediana è il più basso.

![Grafico dei prezzi unitari dei sette comparabili prima e dopo l'omogeneizzazione, con la media ponderata e l'intervallo di confidenza](figures/fig-2.it.svg)

**Figura 2.** Prezzo unitario p (cerchio vuoto) e prezzo unitario omogeneizzato p<sub>h</sub> (cerchio pieno, di area
proporzionale al peso w) dei sette comparabili. La linea tratteggiata è la media ponderata p\* e la fascia è l'intervallo
di confidenza del valore unitario (Tabella 2).

**Tabella 3.** Analisi dell'incertezza dovuta al giudizio (600 iterazioni, seme fisso).

| Esclusione | Δ<sub>i</sub> | | Monte Carlo | Valore |
|---|---:|---|---|---:|
| T1 | −1,93% | | Media | 518.033 |
| T2 | +1,16% | | Deviazione standard | 10.592 (CV 2,04%) |
| T3 | +2,32% | | P10 | 504.214 |
| T4 | −1,35% | | P50 | 517.872 |
| T5 | +1,16% | | P90 | 531.887 |
| T6 | −1,74% | | h<sub>MC</sub> | 2,67% |
| T7 | +0,19% | | | |

La variazione massima, 2,32% senza T3, e l'ampiezza del 2,67% classificano la stima come robusta secondo le soglie di
Valesta. L'esempio illustra le diverse domande della sezione 4.3: l'intervallo di confidenza della stima (±5,6%),
l'ampiezza dovuta al giudizio (±2,67%) e l'intervallo di previsione (±15,8%) non sono intercambiabili.

![Grafico del valore di mercato con la distribuzione Monte Carlo, i valori senza ciascun comparabile e i tre intervalli](figures/fig-4.it.svg)

**Figura 4.** Il valore di mercato dell'esempio con le misure della sezione 4.3 sulla stessa scala: la distribuzione dei
600 valori simulati con i percentili P10, P50 e P90, i valori ottenuti escludendo un comparabile alla volta,
l'intervallo di confidenza della stima, l'ampiezza P10–P90 e, per confronto, l'intervallo di previsione
dell'equazione (11).

## 7. Discussione

### 7.1 Proprietà

Il metodo è trasparente: ogni passaggio è una formula chiusa i cui dati sono stampati, ogni coefficiente e ogni peso
sono ricostruibili, e la tabella di omogeneizzazione del rapporto ha i comparabili in colonna e i fattori in riga, come
una tabella degli aggiustamenti. È riproducibile: il motore di calcolo è una funzione pura del file della valutazione,
e la simulazione usa un seme fisso. È indifferente all'ordine dei fattori e mantiene i prezzi positivi. La
ponderazione premia i comparabili simili senza scartare quelli dissimili, e l'analisi dell'incertezza separa la
dispersione del campione dalla sensibilità al giudizio.

### 7.2 Limiti

- **I δ predefiniti non sono calibrati.** Sono un punto di partenza professionale, che il valutatore dovrebbe
  rivedere per ogni mercato; il rapporto indica quali valori sono predefiniti.
- **I giudizi sono ordinali e in parte soggettivi.** La scala tratta come costante la distanza tra i livelli, e la
  localizzazione è interamente un giudizio del valutatore.
- **I coefficienti sono indipendenti.** Le interazioni tra caratteristiche sono colte solo attraverso il prodotto.
- **Il coefficiente di trattativa e il trend temporale sono dati, non stime.**
- **L'intervallo di confidenza si basa su ipotesi semplificative:** indipendenza, normalità approssimata, pesi trattati
  come fissi, una regola empirica per i gradi di libertà e la semiampiezza della media per la mediana e la media
  troncata.
- **Il metodo non corregge per diritti sull'immobile, finanziamento o condizioni di vendita**, se non tramite il
  coefficiente di trattativa e la scelta dei comparabili.
- **Le soglie sono convenzioni.** Solo il minimo di sei comparabili ha una fonte esterna, l'ordinanza spagnola.

Gli International Valuation Standards comprendono uno standard sui modelli di valutazione (IVS 105) [IVSC-2025]; se la
documentazione di Valesta lo soddisfi va verificato sul testo. La conformità di un rapporto agli standard è una
dichiarazione di chi lo firma, non una proprietà del software.

### 7.3 Calibrazione e validazione

L'analogia dell'equazione (5) suggerisce come calibrare δ per un mercato: con una regressione edonica log-lineare dei
prezzi di compravendita sulle caratteristiche, usando come regressori i giudizi ordinali o le misure sottostanti [ROSEN-1974] (contenuto da verificare), oppure con i coefficienti di conversione pubblicati da organismi ufficiali dove esistono [DE-IMMOWERTV].
I valori esperti potrebbero allora fungere da valori a priori, da rivedere man mano che si accumulano dati locali.
Indipendentemente dalla calibrazione, il metodo andrebbe validato confrontando i suoi valori con i successivi prezzi di
compravendita degli immobili valutati. Entrambe le attività sono fuori dall'ambito di questa versione e sono rinviate
alla pianificazione futura.

## 8. Conclusioni

Il confronto di mercato con omogeneizzazione per coefficienti è una forma compatta e trasparente dell'approccio di
mercato: esprime ogni differenza tra l'immobile e un comparabile come un coefficiente su una scala ordinale, pesa i
comparabili per fonte e somiglianza, e rende conto sia della precisione della stima sia della sua sensibilità ai dati
del valutatore. Il suo punto di forza è che ogni numero può essere spiegato e riprodotto; il suo principale punto
debole è che i coefficienti restano ipotesi finché non sono calibrati su dati di mercato. Dichiarare entrambe le cose,
come fa questo articolo, è una condizione per usare il metodo in modo responsabile.

## Riproducibilità

Valesta è software libero distribuito con la GNU Affero General Public License, versione 3 o successiva. Il metodo è
implementato in `src/js/engine.js`; il rapporto in `src/js/report.js`; i dati del metodo applicato in ciascuna
valutazione in `src/js/method.js`; i riferimenti con il loro stato di verifica in `src/js/references.js`. I numeri
della sezione 6 sono quelli della valutazione dimostrativa in `src/js/data.js`, e il test
`tests/methodology-docs.test.js` li confronta con il motore di calcolo. Una documentazione tecnica più ampia, con un
rimando al codice per ogni regola, è in `docs/methodology/` (in inglese).

## Bibliografia

Lo stato dopo ogni voce è quello della bibliografia di Valesta (`docs/methodology/5-bibliography.md`).

- **[AI-ARE-16]** Appraisal Institute (2026). *The Appraisal of Real Estate*, 16th edition. Chicago: Appraisal
  Institute. ISBN 978-1-935328-98-8. — dati bibliografici verificati il 2026-11-24.
- **[DE-IMMOWERTV]** Immobilienwertermittlungsverordnung vom 14. Juli 2021 (BGBl. I S. 2805), in vigore dal 1° gennaio
  2022. — contenuto verificato il 2026-11-24.
- **[ES-ECO805]** Orden ECO/805/2003, de 27 de marzo, sobre normas de valoración de bienes inmuebles y de determinados
  derechos para ciertas finalidades financieras. BOE núm. 85, 9 aprile 2003; testo consolidato, ultimo aggiornamento
  12 giugno 2025. — contenuto verificato il 2026-11-24.
- **[FRENCH-GABRIELLI-2004]** French, N.; Gabrielli, L. (2004). The uncertainty of valuation. *Journal of Property
  Investment & Finance* 22(6), 484–500. doi:10.1108/14635780410569470. — dati bibliografici verificati il 2026-11-24.
- **[GSL-WSTATS]** GNU Scientific Library 2.8 documentation, Statistics – Weighted Samples, funzione
  gsl_stats_wvariance. — contenuto verificato il 2026-11-24.
- **[HYNDMAN-FAN-1996]** Hyndman, R.J.; Fan, Y. (1996). Sample Quantiles in Statistical Packages. *The American
  Statistician* 50(4), 361–365. doi:10.1080/00031305.1996.10473566. — dati bibliografici verificati il 2026-11-24.
- **[IT-CVI]** Tecnoborsa. *Codice delle Valutazioni Immobiliari – Italian Property Valuation Standard*. — dati
  bibliografici verificati il 2026-11-24.
- **[IT-UNI11612]** UNI. UNI 11612:2015 *Stima del valore di mercato degli immobili*, in vigore dal 10 dicembre 2015.
  — dati bibliografici verificati il 2026-11-24.
- **[IVSC-2025]** International Valuation Standards Council. *International Valuation Standards*, in vigore dal
  31 gennaio 2025 (pubblicati nel gennaio 2024). London: IVSC. ISBN 978-0-9931513-7-8. — dati bibliografici verificati
  il 2026-11-24 (titoli degli standard controllati).
- **[JCGM-101-2008]** Joint Committee for Guides in Metrology (2008). *JCGM 101:2008 Evaluation of measurement data –
  Supplement 1 to the «Guide to the expression of uncertainty in measurement» – Propagation of distributions using a
  Monte Carlo method*, first edition. BIPM. doi:10.59161/JCGM101-2008. — dati bibliografici verificati il 2026-11-24.
- **[KISH-1965]** Kish, L. (1965). *Survey Sampling*. New York: John Wiley & Sons (ristampa 1995, ISBN
  978-0-471-10949-5). — dati bibliografici verificati il 2026-11-24.
- **[METROPOLIS-ULAM-1949]** Metropolis, N.; Ulam, S. (1949). The Monte Carlo Method. *Journal of the American
  Statistical Association* 44(247), 335–341. doi:10.1080/01621459.1949.10483310. — dati bibliografici verificati il
  2026-11-24.
- **[MS-TRIMMEAN]** Microsoft Support. TRIMMEAN function. — contenuto verificato il 2026-11-24.
- **[PAGOURTZI-2003]** Pagourtzi, E.; Assimakopoulos, V.; Hatzichristos, T.; French, N. (2003). Real estate
  appraisal: a review of valuation methods. *Journal of Property Investment & Finance* 21(4), 383–401.
  doi:10.1108/14635780310483656. — dati bibliografici verificati il 2026-11-24.
- **[RICS-RB-2025]** Royal Institution of Chartered Surveyors. *RICS Valuation – Global Standards* («Red Book»),
  edizione 2025, in vigore dal 31 gennaio 2025. — dati bibliografici verificati il 2026-11-24.
- **[ROSEN-1974]** Rosen, S. (1974). Hedonic Prices and Implicit Markets: Product Differentiation in Pure
  Competition. *Journal of Political Economy* 82(1), 34–55. doi:10.1086/260169. — dati bibliografici verificati il
  2026-11-24.
- **[STUDENT-1908]** Student (1908). The Probable Error of a Mean. *Biometrika* 6(1). doi:10.1093/biomet/6.1.1. — dati
  bibliografici verificati il 2026-11-24.
- **[TEGOVA-EVS-2025]** TEGoVA. *European Valuation Standards 2025*, decima edizione, in vigore dal 1° gennaio 2025. —
  dati bibliografici verificati il 2026-11-24.

## Appendice A. Fattori predefiniti e scala dei giudizi

**Tabella A.1.** Fattori predefiniti e pesi δ per livello; un giudizio di ±2 dà la correzione massima ±2δ.

| Fattore | δ per livello | Massimo |
|---|---:|---:|
| Localizzazione e contesto | 7,5% | ±15% |
| Superficie | 3% | ±6% |
| Piano | 3% | ±6% |
| Ascensore e accessibilità | 5% | ±10% |
| Età e tipologia dell'edificio | 5% | ±10% |
| Stato e finiture | 5% | ±10% |
| Distribuzione (camere e bagni) | 3% | ±6% |
| Esposizione, luce e vista | 2% | ±4% |
| Terrazzi e spazi esterni | 3% | ±6% |
| Climatizzazione e impianti | 2% | ±4% |
| Parti comuni (piscina, giardino) | 2% | ±4% |
| Efficienza energetica | 1% | ±2% |

**Tabella A.2.** Scala dei giudizi: l'immobile confrontato con il comparabile.

| n | Significato | k con δ = 5% |
|---:|---|---:|
| +2 | molto migliore | 1,10 |
| +1 | migliore | 1,05 |
| 0 | simile | 1,00 |
| −1 | peggiore | 0,95 |
| −2 | molto peggiore | 0,90 |
