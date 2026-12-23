# Novità delle versioni

English: [CHANGELOG.md](CHANGELOG.md)

Questo file registra, per ogni versione di Valesta, i cambiamenti che si vedono usandola.

Il formato segue [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). I numeri di versione seguono
[Semantic Versioning](https://semver.org/).

## [1.1.0] - 2026-11-25

### Aggiunto

- **App web online** su [domestone-ai.github.io/Valesta](https://domestone-ai.github.io/Valesta/), anche per Mac, iPhone e
  iPad. Ogni versione la pubblica su GitHub Pages. Si può installare come app da Safari (Aggiungi al Dock, Aggiungi alla
  schermata Home), Chrome o Edge. Funziona senza rete.
- **Stile e marchio in sei sezioni**: Profilo, Modello di report, Marchio, Copertina, Tipografia e spazi, Pagine. Ogni
  sezione dice a che cosa serve. L'anteprima mostra la pagina che la sezione cambia. Le frecce, Home e Fine passano da una
  sezione all'altra.
- **Copertina a livelli**: sfondo (tinta unita, sfumatura tra due colori, mappa o foto), velo, motivo, logo e testi. Quattro
  punti di partenza impostano i livelli con un clic. Poi puoi cambiare ogni livello.
- **Colori della copertina**: il colore principale, il principale scuro, l'accento, il bianco, il colore del testo o
  qualsiasi altro colore. I colori del marchio restano legati al marchio: quando lo cambi, la copertina lo segue.
- **Logo in copertina**: un'altezza da 6 a 30 mm, quattro posizioni e un riquadro bianco per gli sfondi scuri.
- **Logo nelle intestazioni**: piccolo, medio o grande (5, 7 o 9 mm). La fascia del marchio e il timbro lo seguono.
- **Colore del testo della copertina**: automatico, chiaro o scuro. Quello automatico è il più leggibile sullo sfondo. Una
  nota mostra il contrasto e avvisa sotto 4,5:1.
- **Barra del profilo**: il profilo in uso e il suo stato (salvato, modifiche non salvate o esempio incluso), con Salva nel
  profilo, Salva come nuovo e Rinomina.
- **Rinomina** un profilo. **Duplica** chiede un nome e copia anche gli esempi inclusi.
- **Tipografia e spazi**: quattro coppie di caratteri, una dimensione del testo dall'85 al 115%, spazi e angoli con una
  spiegazione, e un campione più grande su carta.

### Cambiato

- **Modelli di report**: «Cliente» e «Completo · banca e perito». I modelli «Completo» e «Tecnico» della 1.0.0 si aprono come
  «Completo · banca e perito». I capitoli che hai scelto non cambiano.
- **Applica un profilo** porta tutto l'aspetto del profilo. La copertina e gli altri campi dell'aspetto di prima non restano.
  Restano il modello di report, i capitoli e il segno di bozza della valutazione.
- Le valutazioni e i profili della 1.0.0 si aprono con lo stesso aspetto. Le loro copertine compaiono a livelli. Valesta
  1.0.0 apre un profilo di questa versione con la copertina più vicina.

### Corretto

- **Nuovo profilo** funziona nell'app per Windows. L'app chiede i nomi in una finestra propria.
- Lo sfondo bianco della copertina resta bianco. Prima la copertina usava il colore principale scurito, con i testi bianchi.
- Le schede dei profili mostrano i caratteri che il report usa.

### Limiti noti

- Non c'è ancora un'app per Mac, iPhone o iPad. Usa l'app web.
- In un browser, salva ogni valutazione in un file: il browser può cancellare i dati di un sito che non apri da un po'.
- I programmi di installazione non hanno un certificato di firma del codice.

## [1.0.0] - 2026-11-24

Prima versione pubblica di **Valesta (Value Estate Assistant)**, l'app di Domestone S.r.l. per valutare gli immobili.
Sviluppiamo e proviamo Valesta per Windows e Android.

### Aggiunto

#### Piattaforme

- **App per Windows**: un programma di installazione per Windows 10 e 11 a 64 bit (Electron e NSIS). L'app apre i
  collegamenti agli altri siti nel browser predefinito e non può andare su altre pagine. Se ne apre una copia alla volta.
- **App per Android** 7.0 e successivi (Capacitor). La versione pubblicata è firmata con una chiave che resta fuori dal
  repository.
- **App in un solo file** (`dist/Valesta.html`) e **app web (PWA)** per i browser. Funzionano tutte e due senza rete.
- **Server MCP** (Node.js, senza dipendenze) per l'app IA di un abbonamento, sincronizzato in tempo reale con l'app.
- La base per iOS (`native/ios`) è solo codice sorgente. Non la compiliamo e non la proviamo.

#### Valutazione

- **Confronto di mercato con coefficienti di omogeneizzazione.** Coefficiente di trattativa con la motivazione del
  valutatore, aggiornamento alla data e detrazione delle pertinenze. Fattori di omogeneizzazione con scale pesate per fattore
  o uniformi, e livelli suggeriti dai dati. Ogni coefficiente mostra la sua origine (predefinito di Valesta o scelto dal
  valutatore) e la sua fonte.
- **Pesi e stimatori.** Pesi secondo l'affidabilità della fonte e la somiglianza con l'immobile. Quattro stimatori.
  L'intervallo di confidenza dello stimatore ponderato usa la deviazione standard pesata e la numerosità effettiva del
  campione (Kish).
- **Incertezza.** Simulazione Monte Carlo (P10–P90) ed esclusione di un comparabile alla volta.
- **Altri metodi.** Reddito (capitalizzazione diretta), costo di ricostruzione deprezzato e valore di trasformazione, con una
  riconciliazione pesata e la motivazione dei pesi.
- **Arrotondamento** secondo il paese (per esempio 100.000 fiorini in Ungheria), o con un passo scelto dal valutatore.
- **Controlli di qualità** e un voto da A a E che dice che cosa migliorare. Le valutazioni nuove partono con dati di mercato
  neutri, che il valutatore deve confermare.
- **Dati protetti dagli errori.** I numeri principali hanno dei limiti. Una superficie nulla o negativa dà un avviso, non un
  valore.

#### Metodo e fonti

- **Metodo di valutazione** (`docs/methodology/`): ogni formula, parametro e soglia del motore di calcolo, l'analisi
  dell'incertezza, gli altri metodi, il quadro internazionale (IVS 2025, RICS Red Book, EVS 2025), una scheda per ogni paese e
  una bibliografia con lo stato di verifica di ogni fonte.
- **Articolo tecnico** (`docs/methodology/paper/`): il metodo come articolo, con un esempio svolto. Lo stesso Markdown dà la
  pagina su GitHub, una pagina HTML e un PDF in A4 (`tools/paper/`).
- **Metodo applicato in questa valutazione**: una pagina del report tecnico con il metodo, i dati di mercato, gli
  aggiustamenti, i pesi, lo stimatore, l'intervallo di confidenza e i limiti. Il report per il cliente ha un capitolo breve
  sul metodo.
- **Riferimenti sul metodo** nel capitolo delle fonti del report, ognuno con il suo stato di verifica.
- **Nell'app**: «Come si calcola il risultato» nel passo del risultato, con le formule e le sezioni del metodo, e le fonti del
  paese.

#### Report

- **Report in A4** con adattamento automatico alle pagine, quattro copertine, scelte grafiche e profili d'agenzia (con il
  proprio marchio).
- **Scheda tecnica**: prestazione energetica, sicurezza sismica e dichiarazioni di conformità degli impianti, con il costo dei
  lavori per metterli in regola.
- **Controlli dei documenti**: titolo, servitù, urbanistica, catasto, energia e altro, con i documenti tipici del paese. Il
  report dice che cosa il valutatore ha verificato e che cosa controllare prima della firma.
- **Documenti allegati**: PDF e immagini con tipo, ente, data, riferimento e impronta SHA-256, un indice degli allegati e un
  «Fascicolo digitale» in ZIP.
- **Esportazione** in PDF, HTML e ZIP. I report esportati in HTML contengono le loro mappe come immagini.
- **I report in cinese** contengono Noto Sans SC (SIL OFL 1.1), ridotto ai caratteri che il report può stampare.

#### Paesi

- **19 schede dei paesi**: valuta, base della superficie, standard nazionali e documenti tipici. Gli importi compaiono nella
  valuta del paese, anche in lettere. Le schede sono bozze finché un professionista del posto non le convalida.
- **Posizione e mappe**: ricerca dell'indirizzo, un segnaposto che puoi spostare, punti di interesse e coordinate in WGS84,
  Gauss-Boaga o UTM. Le mappe di base vengono dai servizi cartografici nazionali. Il report riporta l'attribuzione della
  mappa.

#### Interfaccia

- **17 lingue** per l'interfaccia e il report: ceco, cinese (semplificato), croato, danese, francese, inglese, italiano,
  norvegese (bokmål), olandese, polacco, portoghese, romeno, russo, spagnolo, svedese, tedesco e ungherese. Un pulsante
  imposta la lingua dell'app e del report. Numeri, date, importi in lettere e plurali seguono la lingua.
- **Percorso guidato**: quattro fasi (immobile, mercato, analisi, report) con i loro passi e stati, e un'anteprima dal vivo
  della pagina che il passo cambia.
- **Disposizioni dello schermo**: Compilazione, Compilazione + documento e Revisione del documento, con un divisorio che puoi
  spostare con il mouse o la tastiera. Sugli schermi stretti i passi stanno in un pannello laterale.
- **Vista di confronto** dei comparabili, con un interruttore per includere o escludere ognuno.
- **Colori «Carta e inchiostro»**: carta avorio, testo inchiostro e accento terracotta, con un tema chiaro, uno scuro e uno
  automatico. Il logo e i report tengono il verde petrolio del marchio (`docs/design-system.md`).
- **Movimento** che mostra dove sei e che cosa è cambiato, in 100–240 ms. Con il movimento ridotto non si muove niente
  (`docs/motion-guidelines.md`).
- **Accessibilità**: contrasto del testo secondo WCAG AA, nomi accessibili per tabelle e campi, uso da tastiera e gestione del
  punto attivo.
- **Nota di supporto**: i passi del risultato e della consegna ricordano che Valesta aiuta il valutatore e non lo sostituisce.
  La nota non c'è nei report esportati.
- **Disposizioni per telefono e tablet**, con una barra in basso sul telefono.

#### Assistente IA

- **Tre modi**: la chiave API di un servizio IA in cloud (es. Claude, ChatGPT, Gemini); un servizio compatibile con OpenAI o
  un modello locale; il server MCP con l'app IA di un abbonamento.
- **Revisione di ogni modifica**: ogni modifica dell'IA è una proposta che il valutatore accetta, corregge o rifiuta. I campi
  compilati dall'IA restano segnati finché il valutatore non li conferma. La valutazione tiene un registro dell'IA, e il
  report dichiara come il valutatore l'ha usata.
- **Guida all'IA** (`docs/ai/`): i tre modi, passo per passo.

#### Sostegno e commenti

- **Invia feedback** (menu ⋯ → Aiuto): un modulo con un testo che puoi copiare o aprire come segnalazione pubblica su GitHub.
  L'app non invia niente da sola.
- **Sostieni il progetto**: una breve finestra con un collegamento al repository. Dopo un uso reale, una piccola scheda nel
  passo della consegna può chiedere un sostegno. Compare di rado e smette quando scegli «Non mostrare più»
  (`docs/support-and-feedback.md`).

#### Progetto

- Licenza AGPL-3.0-or-later, Contributor License Agreement 1.1, regole d'uso del marchio 2.0, NOTICE e testi delle licenze dei
  componenti di terzi.
- Integrazione continua: compilazione, prove unitarie, lint, prove complete in Chrome, controllo di conformità (licenze,
  intestazioni, segreti, dati) e controllo del CLA.
- Valesta importa le impostazioni, l'archivio e i profili d'agenzia di Valorem 1.1, l'app che c'era prima di Valesta.

### Sicurezza

- **Dati privati fin dall'inizio.** Nessun dato va a un servizio esterno finché chi usa l'app non lo accende. Al primo avvio
  una finestra chiede quali servizi usare. Niente è già selezionato.
- **Nessuna telemetria.** Nessun account, nessun server di Domestone, nessuna statistica d'uso, nessuna pubblicità.
- **Content-Security-Policy** in tutte le versioni compilate. Girano solo gli script compilati.
- **App per Windows**: contesto isolato, sandbox, niente Node.js nella pagina, e il solo permesso di scrivere negli appunti.
- **Server MCP**: ascolta solo su `127.0.0.1` e tiene i file nelle sue cartelle dei progetti e dei report.
- **Le chiavi API** restano in memoria, se chi usa Valesta non le chiede di ricordarle sul dispositivo. Valesta non scrive
  mai una chiave nel file di un progetto.

### Limiti noti

- I testi dell'interfaccia e del report nelle lingue diverse da inglese, spagnolo e italiano vanno rivisti da persone
  madrelingua. Quei testi sono bozze scritte con l'IA.
- Le schede dei 19 paesi vanno convalidate da professionisti del posto.
- I programmi di installazione non hanno un certificato di firma del codice. Windows può mostrare **Windows ha protetto il PC**
  prima dell'installazione.
- Controlla se le condizioni d'uso dei servizi di mappe e indirizzi vanno bene per il tuo uso.

[1.1.0]: https://github.com/domestone-ai/Valesta/releases/tag/v1.1.0
[1.0.0]: https://github.com/domestone-ai/Valesta/releases/tag/v1.0.0
