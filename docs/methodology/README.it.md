# Il metodo di valutazione di Valesta

English: [README.md](README.md)

Copyright (C) 2026 Domestone S.r.l. Questa cartella fa parte del repository di Valesta ed è coperta dalla sua licenza; vedi
[LICENSE](../../LICENSE) e [NOTICE](../../NOTICE).

**Stato:** bozza 0.2, 24 novembre 2026, per la revisione tecnica. Descrive il codice della versione 1.0.0 del repository. I
rilievi di [6-code-findings.md](6-code-findings.md) riguardano il codice precedente alla pubblicazione, che non è stato
pubblicato, e la versione 1.0.0 contiene le loro correzioni.

## Scopo e lettori

Questi documenti spiegano come Valesta stima il valore di un immobile, e perché. Riguardano quattro cose:

- ogni formula, parametro e soglia del motore di calcolo;
- le fonti scientifiche e professionali su cui si basa il metodo;
- il quadro internazionale;
- le regole dei 19 paesi per cui Valesta ha una scheda.

Sono scritti per questi lettori:

- Domestone S.r.l.;
- i valutatori che controllano il metodo e convalidano le schede dei paesi;
- chi sviluppa il motore di calcolo.

Per i clienti, [7-proposal-report-app.md](7-proposal-report-app.md) propone i capitoli «Metodo» e «Fonti» del rapporto.

## Che cosa non sono

- **Non sono una consulenza legale.** I riferimenti nazionali sono riassunti controllati su fonti ufficiali. Valgono i
  testi in vigore.
- **Non convalidano le schede dei paesi.** Quelle in `src/js/taxonomy.js` sono bozze finché un professionista del posto non
  le rivede, e le schede lo dicono.
- **Non permettono di chiamare perizia ufficiale un rapporto di Valesta.** I rapporti dichiarano di non esserlo: vedi
  [Parte 1, §1.2](1-sales-comparison.it.md#12-base-del-valore).

## Contenuto

| File | Contenuto |
|---|---|
| [1-sales-comparison.it.md](1-sales-comparison.it.md) | Il confronto di mercato: depurazione, fattori e coefficienti, pesi, stimatori, intervallo di confidenza, valore, controlli, esempio svolto |
| [2-uncertainty.it.md](2-uncertainty.it.md) | L'incertezza della valutazione: simulazione Monte Carlo ed esclusione di un comparabile alla volta |
| [3-other-approaches.it.md](3-other-approaches.it.md) | Reddito, costo e valore di trasformazione, e la riconciliazione |
| [4-international-framework.it.md](4-international-framework.it.md) | IVS, RICS Red Book, EVS e le regole dell'Unione europea sulle valutazioni a garanzia dei prestiti |
| [countries/](countries/README.md) | Una scheda per paese, in inglese (quella dell'Italia anche [in italiano](countries/IT.it.md)): standard di valutazione, misura delle superfici, documenti tipici, chi firma le valutazioni per i mutui |
| [5-bibliography.md](5-bibliography.md) | Tutte le fonti con il loro stato di verifica, in inglese |
| [6-code-findings.md](6-code-findings.md) | Le differenze tra il codice, i testi del rapporto e le fonti, e il loro stato in questa versione, in inglese |
| [7-proposal-report-app.md](7-proposal-report-app.md) | I capitoli «Metodo» e «Fonti» del rapporto e dell'app: la proposta e come è stata realizzata, in inglese |
| [paper/](paper/) | Il metodo come articolo scientifico, in [italiano](paper/valesta-method.it.md) e in [inglese](paper/valesta-method.en.md). `node tools/paper/build.js --pdf` crea dal Markdown le figure, l'HTML e il PDF (in `dist/paper/`), e `node tools/paper/qa.js` confronta i tre formati tra loro |

## Convenzioni

- **Rimandi al codice.** In italiano un rimando ha la forma `src/js/engine.js` (`factorK`): il file e un nome che si trova
  in quel punto. La versione inglese aggiunge il numero della riga. `tests/methodology-docs.test.js` controlla i rimandi,
  la tabella dei fattori, gli esempi delle Parti 1–3 e le chiavi della bibliografia: quando il codice si sposta, la prova
  fallisce e i documenti si aggiornano nella stessa modifica.
- **Chiavi delle fonti.** Le chiavi tra parentesi quadre, come [ES-ECO805], rimandano alle voci di
  [5-bibliography.md](5-bibliography.md).
- **Stato di verifica.** Ogni voce della bibliografia ha uno di tre stati:
  - **Verified AAAA-MM-GG (content): contenuto verificato.** In quella data, il punto citato dai documenti è stato
    controllato sul testo ufficiale, sulla pagina dell'ente che lo pubblica o sul testo indicizzato di quella pagina.
  - **Verified AAAA-MM-GG (bibliographic): dati bibliografici verificati.** Sono stati controllati solo titolo, ente o
    autore, anno o edizione, e collegamento o ISBN/DOI. Il contenuto non è stato consultato: è il caso degli standard e
    dei libri a pagamento, e degli articoli controllati su Crossref. Una frase che si basa su una fonte così per più del
    suo titolo porta «(contenuto da verificare)».
  - **To be verified: da verificare.** La fonte non si è potuta confermare. Il motivo è scritto.
- **Termini.**
  - L'*immobile* è quello da valutare; un *comparabile* è un immobile il cui prezzo serve al confronto.
  - I giudizi confrontano sempre l'immobile con il comparabile.
  - Nel codice le percentuali sono frazioni (0,05 = 5%). Due tipi di dati si scrivono invece come percentuali (5 = 5%): i
    dati degli altri metodi e il margine del prezzo consigliato, `listingMarginPct`.
  - `trimPct` è una frazione, nonostante il nome.
- **Numeri.** Il punto separa le migliaia e la virgola i decimali. Gli importi sono nella valuta della valutazione; quelli
  dell'esempio sono in euro.

## Come rifare l'esempio

L'esempio delle Parti 1 e 2 si ottiene facendo girare il motore sulla valutazione dimostrativa, i cui dati sono inventati.
Dalla cartella del repository, con Node.js 20 o più recente:

```js
const MCA = require('./src/js/engine.js');
global.MCA = MCA;
const demo = require('./src/js/data.js');
const result = MCA.compute(demo);                                    // Parte 1, §1.14
const robustness = MCA.robustness(demo, { n: 600, seed: 20261122 }); // Parte 2
```
