# Parte 3 — Reddito, costo e trasformazione, e la riconciliazione

English: [3-other-approaches.md](3-other-approaches.md)

Stato: bozza per la revisione tecnica, 24 novembre 2026. I rimandi al codice indicano il file e un nome che si trova in
quel punto.

## 3.1 Metodi per tipo di immobile

Per ognuno dei 48 tipi di immobile, gli elenchi di Valesta indicano i metodi consigliati: `src/js/taxonomy.js`
(`TYPES`), `src/js/taxonomy.js` (`APPROACHES`). Nello standard il campo si chiama `recommendedApproaches` e non dà un
ordine di preferenza.

| Categoria | Metodi nell'elenco | Calcolati dal motore |
|---|---|---|
| Residenziale | confronto di mercato, capitalizzazione del reddito | tutti e due |
| Commercio al dettaglio; uffici | capitalizzazione del reddito, flussi di cassa attualizzati, confronto di mercato | non i flussi di cassa attualizzati |
| Commercio all'ingrosso | capitalizzazione del reddito, confronto di mercato | tutti e due |
| Industria e logistica | capitalizzazione del reddito, costo, confronto di mercato | tutti e tre |
| Ricettivo | metodo reddituale sulla gestione, capitalizzazione del reddito, confronto di mercato | non il metodo sulla gestione |
| Terreni | valore di trasformazione, confronto di mercato | tutti e due |
| Unità accessorie | confronto di mercato | sì |
| Speciale e a uso misto | costo, capitalizzazione del reddito | tutti e due |

Ogni valutazione usa il confronto di mercato della Parte 1. Il motore calcola anche tre metodi facoltativi, che il
valutatore accende e compila:

- reddito, con la capitalizzazione diretta;
- costo, come costo di ricostruzione deprezzato;
- trasformazione, con il procedimento statico.

Il motore non calcola:

- i flussi di cassa attualizzati;
- il metodo reddituale sulla gestione;
- i modelli di valutazione automatica.

L'elenco li nomina tutti e tre, con queste conseguenze (rilievo F-13):

- **Negozi e uffici.** Elencano la capitalizzazione del reddito, che il motore calcola, e i flussi di cassa attualizzati,
  che non calcola.
- **Ricettivo.** Mette per primo il metodo sulla gestione, che non è disponibile.
- **Tipi speciali e a uso misto.** Il loro elenco non comprende il confronto di mercato, che però entra lo stesso nella
  riconciliazione con peso 100, se non lo cambi.

I dati di questi metodi sono percentuali scritte come numeri (5 = 5%). Ogni funzione non dà un risultato se i suoi dati
principali mancano o non sono positivi: `src/js/engine.js` (`const approaches`).

## 3.2 Reddito: capitalizzazione diretta

`src/js/engine.js` (`income(o)`):

```text
reddito lordo      G   = canone mensile × 12
reddito effettivo  E   = G × (1 − sfitto)
reddito netto      NOI = E × (1 − costi operativi)
valore             V   = NOI ÷ tasso di capitalizzazione
```

| Dato | Significato |
|---|---|
| Canone mensile | canone di mercato dell'immobile, al mese |
| Sfitto | quota del reddito lordo per i periodi vuoti e i canoni non pagati |
| Costi operativi | costi a carico del proprietario che non si recuperano, come quota del reddito effettivo |
| Tasso di capitalizzazione | il rendimento che trasforma un anno di reddito netto in un valore |

Fondamento:

- **Metodo del reddito in generale.** È uno dei metodi degli standard internazionali [IVSC-2025].
- **Spagna.** L'ordinanza valuta attualizzando i flussi di cassa. Chiede informazioni su almeno sei canoni: artt. 24–33 e
  art. 25.a di [ES-ECO805].
- **Germania.** L'*Ertragswertverfahren* è nei §§ 27–34 di [DE-IMMOWERTV].

Limiti:

- un anno di reddito, senza crescita, durata dell'investimento o valore finale;
- il tasso di capitalizzazione è un dato del valutatore e dovrebbe venire dal mercato;
- sfitto e costi sono percentuali fisse.

## 3.3 Costo: costo di ricostruzione deprezzato

`src/js/engine.js` (`cost(o)`):

```text
costo a nuovo     C  = costo unitario di costruzione × superficie
costo completo    C′ = C × (1 + spese tecniche) × (1 + utile del promotore)
deprezzato        C″ = C′ × (1 − min(1; deprezzamento))
valore            V  = valore dell'area + C″
```

- **La superficie.** È quella di riferimento dell'immobile, se il valutatore non ne scrive un'altra: `src/js/engine.js`
  (`area: refArea`). Dipende dalla base della superficie ed esclude le pertinenze, che il valore di mercato comprende: i
  due valori possono riguardare cose diverse (§3.5).
- **Il deprezzamento** è una sola percentuale, al massimo il 100%.
- **L'utile del promotore** si applica al costo con le spese tecniche.

Fondamento:

- **Il metodo del costo degli standard internazionali** [IVSC-2025].
- **Spagna.** Valore di sostituzione lordo e netto: artt. 17–19 di [ES-ECO805].
- **Germania.** Il *Sachwertverfahren*: §§ 35–39 di [DE-IMMOWERTV].

Limiti:

- il valore dell'area è un dato, non è calcolato;
- il deprezzamento è una cifra sola, non divisa in obsolescenza fisica, funzionale ed esterna;
- manca l'adattamento alle condizioni di mercato, come quello che la prassi tedesca fa con i *Sachwertfaktoren* (§ 21 di
  [DE-IMMOWERTV]).

## 3.4 Valore di trasformazione: procedimento statico

`src/js/engine.js` (`residual(o)`):

```text
valore di realizzo       GDV = superficie vendibile × prezzo di vendita al m²
spese tecniche           F   = costo di costruzione × spese tecniche
oneri finanziari         Fi  = (costo di costruzione + F) × tasso finanziario
utile del promotore      B   = GDV × utile
costi di vendita         Sc  = GDV × costi di vendita
valore                   V   = GDV − costo di costruzione − F − Fi − B − Sc
```

- **Niente è attualizzato.** Tutti gli importi sono ai valori di oggi.
- **Il valore può essere negativo.** Niente lo impedisce.
- **Che cosa rappresenta.** È il valore dell'area, o dell'immobile da trasformare.

Fondamento: l'ordinanza spagnola ha due procedimenti [ES-ECO805]:

- **Procedimento dinamico (artt. 36–39).** Attualizza i flussi di cassa dell'operazione.
- **Procedimento statico (artt. 40–42).** Lavora con i valori attuali. La formula è F = VM · (1 − b) − ΣCi, con il margine
  del promotore b come quota del valore (art. 42). L'art. 34.3 lo limita alle aree e agli edifici da ristrutturare in cui
  i lavori possono iniziare entro un anno, e alle aree edificate.

La formula di Valesta ha la stessa struttura del procedimento statico. Prende l'utile e i costi di vendita come quote del
GDV e sottrae i costi, con gli oneri finanziari come percentuale fissa invece dell'attualizzazione. Va quindi usata solo
dove è accettabile il procedimento statico: operazioni brevi che possono iniziare presto.

Prima di scrivere l'utile del promotore, controlla se quel margine comprende già gli oneri finanziari e i costi di
vendita. Alcune definizioni li comprendono, per esempio l'art. 41 di [ES-ECO805] (contenuto da verificare). In quel caso,
scrivere anche i dati separati di Valesta conterebbe quei costi due volte.

Limiti:

- nessun valore del tempo e nessuna divisione in fasi;
- i costi di acquisto e le imposte sull'area non sono separati;
- il motore non controlla che il valore di un'area sia riconciliato solo con aree (§3.5).

## 3.5 Riconciliazione

`src/js/engine.js` (`reconcile(values, weights)`), `src/js/engine.js` (`function approachesOf`).

### Quali valori si usano

- **Confronto di mercato.** Il suo valore è V_mercato: l'abitazione più le pertinenze, prima delle detrazioni (Parte 1,
  §1.12).
- **Gli altri metodi.** I loro valori contano solo se sono accesi e si possono calcolare.

### Come si uniscono

- **Pesi.** Si leggono da `state.approaches.weights`. Il confronto di mercato ha 100, se non lo cambi: `src/js/engine.js`
  (`market: 100`).
- **Quali metodi contano.** Un metodo conta se il suo valore è un numero finito e il suo peso è sopra zero. I pesi dei
  metodi che contano sono riportati a una somma di 1.
- **Valore riconciliato.** R = Σ_k w_k · V_k.
- **Quando si applica la riconciliazione.** Solo se conta almeno un metodo diverso dal confronto di mercato:
  `src/js/engine.js` (`out.active`). Altrimenti resta il valore di mercato.

### Che cosa succede dopo (Parte 1, §1.12)

- **Il valore.** V = round(R − detrazioni).
- **L'intervallo.** Gli estremi dell'intervallo di confidenza sono moltiplicati per R ÷ V_mercato. L'intervallo è
  riportato in scala, non ricalcolato: gli altri metodi non portano una misura propria dell'incertezza.

### Casi senza il confronto di mercato

| Caso | Che cosa fa il motore |
|---|---|
| Peso 0 al confronto di mercato | Il valore viene solo dagli altri metodi e non compare un intervallo: l'intervallo di confidenza appartiene al confronto di mercato, che non entra nel valore. Con l'esempio e il reddito di §3.6 a peso 100, il valore è 323.000. Il codice precedente alla pubblicazione mostrava l'intervallo del confronto riportato in scala con R ÷ V_mercato (305.000 – 341.000). |
| Superficie dell'immobile mancante, o nessun comparabile utilizzabile, con un altro metodo acceso | Il valore viene solo dagli altri metodi, non c'è un intervallo, e l'avviso `invalid_area` lo dice. |

Sono il rilievo F-21, corretto: il rapporto non stampa allora un intervallo nella lettera, nella sintesi o nel risultato.

### Come lo mostra il rapporto

Il rapporto mostra ogni metodo con i suoi dati, e una tabella di riconciliazione con ogni valore e il suo peso riportato
a 1: `src/js/report.js` (`function pApproaches`). La copertina elenca i metodi usati: `src/js/report.js`
(`function methodsLine`). La nota del rapporto dice che i pesi riflettono l'affidabilità di ogni metodo per quell'immobile
e quel mercato: `src/js/report_i18n.js` (`The weights reflect how reliable each approach is`). Il codice precedente alla
pubblicazione aggiungeva «(IVS 103)», che non si è potuto verificare sul testo (rilievo F-16, corretto).

Il valutatore scrive il motivo dei pesi, e il rapporto lo stampa: `src/js/report.js` (`X.reasonTitle`). Il controllo di
qualità segnala gli altri metodi pesati senza motivo: `src/js/review.js` (`'method-reconciliation'`). L'ordinanza spagnola
chiede pesi dichiarati e motivati per i comparabili (art. 22.1.d di [ES-ECO805]). Si ritiene che gli standard
internazionali e la letteratura statunitense chiedano una spiegazione del peso dato a ogni risultato [IVSC-2025]
[AI-ARE-16] (contenuto da verificare). Il codice precedente alla pubblicazione non aveva questo campo (rilievo F-14,
corretto).

### Che cosa comprendono i valori

Il valutatore deve controllare che ogni valore riguardi la stessa cosa. Il valore di mercato comprende le pertinenze ed è
preso prima delle detrazioni. Un canone o un costo devono riguardare le stesse cose. Il valore di trasformazione di
un'area va riconciliato solo quando l'immobile è un terreno o un immobile da trasformare.

## 3.6 Esempio con dati inventati

Le funzioni del motore di questa versione hanno girato sui dati qui sotto; `tests/methodology-docs.test.js` le controlla.
Gli importi sono in euro.

| Metodo | Dati | Passaggi | Valore |
|---|---|---|---|
| Reddito | canone 1.500 al mese; sfitto 5%; costi operativi 15%; tasso di capitalizzazione 4,5% | lordo 18.000; effettivo 17.100; netto 14.535 | **323.000** |
| Costo | area 120.000; 1.400 al m² × 110 m²; spese tecniche 10%; utile 12%; deprezzamento 25% | a nuovo 154.000; completo 189.728; deprezzato 142.296 | **262.296** |
| Trasformazione | 900 m² a 3.200 al m²; costo di costruzione 1.350.000; spese tecniche 10%; oneri finanziari 6%; utile 18%; costi di vendita 3% | GDV 2.880.000; spese tecniche 135.000; oneri finanziari 89.100; utile 518.400; costi di vendita 86.400 | **701.100** |

Una riconciliazione con valore di mercato 400.000 (peso 70), reddito 323.000 (peso 30) e costo (peso 0) dà:

> 0,7 × 400.000 + 0,3 × 323.000 = **376.900**

Il metodo del costo non conta perché il suo peso è zero.
