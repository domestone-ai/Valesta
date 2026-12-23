# Parte 4 — Il quadro internazionale ed europeo

English: [4-international-framework.md](4-international-framework.md)

Stato: bozza per la revisione tecnica, 24 novembre 2026. I rimandi al codice indicano il file e un nome che si trova in
quel punto.

## 4.1 Scopo

Il rapporto di Valesta rimanda agli standard internazionali ed europei in più punti:

- **la copertina;**
- **la base del valore:** `src/js/report_i18n.js` (`mvDef`), `src/js/report_i18n.js` (`mvCite`);
- **l'elenco degli standard:** `src/js/report_i18n.js` (`stds`);
- **i riferimenti sul metodo** del capitolo delle fonti, con il loro stato di verifica: `src/js/report.js`
  (`function pRefs`).

Il codice precedente alla pubblicazione citava anche sezioni degli IVS e numeri VPS della RICS nella parte
sull'incertezza, nell'introduzione del metodo, nella nota di riconciliazione, nell'elenco degli standard e in due
controlli di qualità. Quelli che non si potevano verificare sui testi sono stati tolti (rilievo F-16); §4.2 e §4.3 li
registrano.

Questa parte registra che cosa è stato verificato su quegli standard. Riguarda anche le regole dell'Unione europea sulle
valutazioni a garanzia dei prestiti, che stabiliscono chi può valutare immobili per i mutui nei paesi dell'Unione (vedi le
[schede dei paesi](countries/README.md)).

I testi completi degli IVS, del Red Book e degli EVS non si possono riprodurre liberamente. Questo documento ne verifica
titoli, edizioni e date, e li cita per titolo. Dove l'app cita un capitolo di cui non si è potuto leggere il contenuto, la
citazione resta «da verificare» (rilievo F-16).

## 4.2 International Valuation Standards (IVS)

### Edizione

- **L'edizione attuale** è in vigore dal 31 gennaio 2025 [IVSC-2025]. La RICS scrive che è stata pubblicata il 31 gennaio
  2024 [RICS-RB-2025].
- **Può arrivare una nuova edizione.** L'IVSC ha messo in consultazione una bozza nel 2026, e la RICS prevede un Red Book
  2028 dopo gli IVS aggiornati [RICS-RB-2025]. Controlla l'edizione prima di basarti sulla numerazione qui sotto.
- **Accesso.** L'IVSC dà gli standard in PDF dopo una registrazione, con le sue condizioni d'uso, o su carta (ISBN
  978-0-9931513-7-8).

### Struttura

| Numero | Titolo |
|---|---|
| IVS 100 | Valuation Framework |
| IVS 101 | Scope of Work |
| IVS 102 | Bases of Value |
| IVS 103 | Valuation Approaches |
| IVS 104 | Data and Inputs |
| IVS 105 | Valuation Models |
| IVS 106 | Documentation and Reporting |
| IVS 400 | Real Property Interests |
| IVS 410 | Development Property |

### Citazioni nell'app

| Dove l'app lo cita | Che cosa dice | Verifica |
|---|---|---|
| Base del valore: `src/js/report_i18n.js` (`mvCite`) | «IVS 102» per la definizione del valore di mercato | L'IVS 102 è Bases of Value: coerente. La definizione riportata nel rapporto è nella sostanza la stessa dell'art. 4(1)(76) del CRR [EU-CRR], scritta per gli immobili. |
| Elenco degli standard: `src/js/report_i18n.js` (`IVS 102 Bases of Value`) | IVS 102, 103, 104 e 106 con i loro titoli | coerente con i titoli |
| Lettera al cliente: `src/js/report_i18n.js` (`International Valuation Standards (IVS 2025)`) | la valutazione segue i principi degli IVS 2025, del RICS Red Book e degli EVS 2025 | edizioni confermate; la conformità è una dichiarazione di chi firma, qui non verificata |
| Dichiarazione: `src/js/report_i18n.js` (`IVS 2025, the RICS Red Book and EVS 2025`) | il consulente ha applicato i principi di questi standard | come sopra |

Il codice precedente alla pubblicazione citava anche, senza una base verificata nei testi (rilievo F-16), e questa
versione non cita più:

| Dove | Che cosa diceva | Verifica |
|---|---|---|
| Scelta dei comparabili | IVS 104 per documentare i comparabili scartati | L'IVS 104 è Data and Inputs: coerente nel titolo; contenuto da verificare |
| Incertezza | IVS 104 / RICS VPS 6 come riferimento per comunicare l'incertezza | le pagine pubbliche non mostrano dove gli IVS 2025 trattano l'incertezza della valutazione |
| Controllo di qualità sulle foto | l'IVS 106 consiglia di documentare il sopralluogo | L'IVS 106 è Documentation and Reporting; contenuto da verificare |
| Controllo di qualità sullo scopo | IVS 101 e RICS VPS 1 chiedono di indicare lo scopo | L'IVS 101 è Scope of Work: coerente nel titolo; contenuto da verificare |
| Nota di riconciliazione | IVS 103 per i pesi secondo l'affidabilità | L'IVS 103 è Valuation Approaches: coerente nel titolo |
| Introduzione del metodo | il market approach dell'IVS 103 è «il metodo preferito» per le abitazioni | «metodo preferito» non trovato nelle pagine pubbliche |

Gli IVS 2025 hanno uno standard sui modelli di valutazione (IVS 105). Questa cartella è la documentazione del modello di
Valesta. Se soddisfi l'IVS 105 va verificato sul testo.

## 4.3 RICS Valuation – Global Standards (Red Book)

- **Edizione.** L'edizione 2025 è in vigore dal 31 gennaio 2025. La RICS scrive che è allineata agli IVS pubblicati nel
  gennaio 2024 e che ogni standard tecnico e di esecuzione (VPS) rimanda agli IVS [RICS-RB-2025].
- **Supplemento nazionale del Regno Unito.** È in vigore dal 31 maggio 2024 [RICS-RB-UK].
- **Prossima edizione.** La RICS prevede un Red Book 2028.

Il codice precedente alla pubblicazione citava quattro standard del Red Book per numero: VPS 1 (incarico), VPS 2 (basi del
valore), VPS 3 (metodi) e VPS 6 (rapporti). La RICS non permette l'accesso automatico al PDF dell'edizione 2025, quindi la
numerazione non si è potuta controllare, e questa versione cita il Red Book per titolo ed edizione: `src/js/report_i18n.js`
(`RICS Valuation – Global Standards, 2025 edition`) (rilievo F-16). La numerazione è da verificare su una copia
dell'edizione.

## 4.4 European Valuation Standards (EVS)

L'edizione attuale è EVS 2025, la decima, in vigore dal 1° gennaio 2025 [TEGOVA-EVS-2025]. Le pagine di TEGoVA confermano
che contiene:

- EVS 6 Valuation and Energy Efficiency;
- European Valuation Guidance Note 2 on Valuation for Mortgage Lending;
- Part VI Valuation and Sustainability;
- Part X European Union Legislation and Property Valuation.

L'elenco completo degli standard non è stato confermato.

Dove gli EVS contano per Valesta:

- **Fattore energia.** La sua descrizione cita «EVS 2025, ESG factors»: `src/js/engine.js` (`EVS 2025, ESG factors`). Il
  suo δ è il più piccolo di tutti, 1% per livello (Parte 1, §1.6).
- **Mutui.** La nota sulla valutazione per i mutui è il riferimento professionale europeo.

## 4.5 Regole dell'Unione europea sulle valutazioni a garanzia dei prestiti

### Regolamento sui requisiti patrimoniali (CRR)

Regolamento (UE) n. 575/2013 [EU-CRR], modificato dal regolamento (UE) 2024/1623, che si applica dal 1° gennaio 2025
[EU-CRR3]:

- **Art. 4(1)(76): valore di mercato.** Nella sostanza la stessa definizione riportata nel rapporto di Valesta, scritta
  per gli immobili.
- **Art. 4(1)(74): valore del credito ipotecario.** Una stima prudente della futura commerciabilità dell'immobile.
- **Art. 4(1)(74a): valore dell'immobile.** Il valore determinato secondo l'art. 229(1).
- **Art. 229(1): valutazione dei beni immobili.** Chiede:
  - un perito indipendente, con le qualifiche, le capacità e l'esperienza necessarie, estraneo al processo del credito;
  - criteri prudenti: nessun aumento atteso dei prezzi, e una correzione quando il valore di mercato è sopra un livello
    sostenibile;
  - una documentazione trasparente;
  - un valore non superiore a quello di mercato;
  - limiti alle rivalutazioni.
- **Art. 208(3): controllo dei valori nel tempo.** Quando il valore può essere sceso in misura rilevante, lo riesamina un
  perito qualificato, indipendente dal processo di decisione del credito.

### Direttiva sui mutui (MCD)

Direttiva 2014/17/UE, art. 19 [EU-MCD]. Gli Stati membri devono:

- garantire standard affidabili per valutare gli immobili residenziali per i mutui;
- chiedere che i periti interni ed esterni siano competenti e abbastanza indipendenti dal processo di concessione del
  credito;
- chiedere che la valutazione sia documentata su un supporto durevole.

### Orientamenti dell'EBA sulla concessione e il monitoraggio dei prestiti

EBA/GL/2020/06, applicati dal 30 giugno 2021 [EBA-GL-2020-06].

| Paragrafi | Contenuto |
|---|---|
| 207 | Le garanzie si valutano secondo standard internazionali, europei e nazionali; gli orientamenti nominano IVS, EVS e RICS. |
| 208 | I periti tengono conto dei fattori ESG, come l'efficienza energetica. |
| 209–210 | All'erogazione, un sopralluogo completo, dentro e fuori, di un perito interno o esterno. Per gli immobili residenziali in mercati maturi è ammessa una valutazione a distanza sostenuta da modelli statistici avanzati, con la responsabilità del perito. |
| 231–235 (sezione 7.3) | Il perito: è competente e soddisfa i requisiti professionali; ha capacità, esperienza e conoscenza del mercato e dello scopo; è indipendente dalla decisione sul credito; ha un compenso non legato al risultato; non ha conflitti d'interesse; ruota. |
| 236–239 (sezione 7.4) | I modelli statistici avanzati devono riguardare quell'immobile e quel luogo, essere provati a posteriori sui prezzi osservati, basarsi su un campione ampio e rappresentativo ed essere aggiornati. |

### Direttiva sulla prestazione energetica nell'edilizia (EPBD)

Direttiva (UE) 2024/1275, art. 19 [EU-EPBD-2024]. Entro il 29 maggio 2026 gli attestati di prestazione energetica seguono
un modello comune e indicano una classe su una scala chiusa da A a G. Gli Stati membri possono usare A0 per gli edifici a
emissioni zero e aggiungere A+.

Il giudizio sull'energia suggerito da Valesta dà un punteggio alle classi da A a G; mette A0, A+, A++, A+++ e le italiane
A4–A1 insieme alla A, e la tedesca H sotto la G (rilievo F-18, corretto; il codice precedente alla pubblicazione dava un
punteggio solo da A a G).

### Che cosa significa per Valesta

1. **Un rapporto di Valesta è una valutazione di mercato di un consulente.** Non dichiara di essere una valutazione a
   garanzia di un prestito, e lo scrive: `src/js/report_i18n.js` (`nature`).
2. **Una valutazione a garanzia di un prestito**, nell'Unione europea, ha bisogno di un perito indipendente e qualificato
   secondo il CRR, l'MCD e le regole nazionali (vedi le schede dei paesi).
3. **Valesta non calcola il «valore dell'immobile» del CRR.** Quel valore è prudente ed esclude gli aumenti attesi dei
   prezzi. Valesta calcola solo il valore di mercato (Parte 1, §1.2).
4. **Il modello a coefficienti di Valesta non è un modello statistico avanzato** nel senso degli orientamenti dell'EBA. I
   suoi δ non sono provati a posteriori sui prezzi di compravendita (Parte 1, §1.6).

## 4.6 In sintesi: i requisiti e Valesta

| Requisito | Fonte | Che cosa fa Valesta | Punto aperto |
|---|---|---|---|
| Scopo e base del valore indicati | IVS 101, IVS 102 (nel titolo) | campo dello scopo, controllo di qualità, valore di mercato | contenuto degli IVS da verificare |
| Dati documentati, campione rappresentativo e rintracciabile | IVS 104 (nel titolo); art. 22.1.c di [ES-ECO805]: campione rappresentativo, prezzi anomali scartati, fonti rintracciabili | fonti, URL e motivi di esclusione nel rapporto | nei campioni prevalgono i prezzi richiesti (F-04) |
| Pesi dei comparabili e dei metodi motivati | art. 22.1.d di [ES-ECO805]; IVS 103 (nel titolo) | pesi stampati | nessun motivo scritto (F-14) |
| Modello documentato | IVS 105 (nel titolo) | questa cartella | da verificare sul testo |
| Efficienza energetica considerata | EVS 6 [TEGOVA-EVS-2025]; par. 208 di [EBA-GL-2020-06] | fattore energia | solo la scala A–G (F-18) |
| Perito indipendente e qualificato per la garanzia di un prestito | art. 229(1) di [EU-CRR]; art. 19 di [EU-MCD]; sezione 7.3 di [EBA-GL-2020-06] | non dichiarato: il rapporto lo esclude | — |
| Valore prudente per la garanzia di un prestito | art. 229(1)(b) di [EU-CRR] | non calcolato | fuori dallo scopo di Valesta |
