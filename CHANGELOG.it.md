# Novità delle versioni

English: [CHANGELOG.md](CHANGELOG.md)

Questo file registra, per ogni versione di Valesta, i cambiamenti che si vedono usandola.

Il formato segue [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). I numeri di versione seguono
[Semantic Versioning](https://semver.org/).

## [1.2.0] - 2026-12-25

**Su Android questa versione non può sostituire la 1.0.0 e la 1.1.0**, perché ha una chiave di firma nuova. Nella vecchia app premi
**Salva** in ogni valutazione e manda il file alla tua e-mail. Poi disinstalla la vecchia app, installa questa e apri i file. Valesta
per Windows e l'app web si aggiornano come sempre.

### Aggiunto

#### I primi minuti

- **Prima schermata**: dice che cosa fa Valesta. **Prova con il tuo immobile** e **Guarda l'esempio** sono a un tocco. Prima
  non si apre nessuna finestra.
- **Percorso breve**: un valore e il suo report in tre schermate (l'immobile, i confronti, il valore e il PDF). Una riga dice
  che cosa manca ancora per il valore, con un collegamento al campo. **Tutti i passi** apre i 14 passi con gli stessi dati.
- **Pagina iniziale**: prima l'ultima valutazione, poi le altre in schede, con il valore e ciò che ancora manca. Puoi
  cercarle.
- **Un esempio nella tua lingua**: l'esempio parla la lingua dell'app, in tutte le 17 lingue. In italiano è un appartamento
  a Modena.
- **Avviso**: Valesta aiuta chi valuta e non lo sostituisce. Lo dicono la prima schermata, il risultato, la consegna e gli
  assistenti IA.

#### Telefono e computer

- **Collega il telefono con un codice QR**: Valesta per Windows mostra il codice. Il telefono apre la valutazione nel suo
  browser, senza installare niente, oppure nell'app Android. Ciò che scrivi su un dispositivo compare sull'altro.
- **Diretto e cifrato**: i dati vanno da un dispositivo all'altro sulla tua rete. La chiave è solo nel codice.
- **Sopralluogo**: un ambiente alla volta, con le misure e le foto insieme.
- **Senza rete**: l'app Android conserva il tuo lavoro e lo passa al computer quando lo ritrova.
- **Un sopralluogo lungo**: mentre un telefono lavora con il computer, e per mezz'ora dopo, Valesta per Windows non lo
  lascia andare in sospensione da solo. Lo schermo può spegnersi e la finestra può restare ridotta a icona.
- **Lo stesso dato cambiato sui due dispositivi**: resta il più recente. Valesta mostra tutti e due i valori e tiene una
  copia della valutazione com'era prima.
- **La mia posizione**: il telefono dà la posizione dell'immobile.

#### Installazione

- **[Pagina di installazione](https://domestone-ai.github.io/Valesta/install/)** in 17 lingue. Riconosce il dispositivo e
  mostra i passi, con i nomi dei pulsanti scritti come sul dispositivo. Dice che cosa fare quando non succede niente. Un
  codice QR porta la pagina dal computer al telefono.
- **App web**: **Installa Valesta** è nella prima schermata, nell'elenco delle valutazioni e nel menu. Valesta avvisa quando
  è pronta una versione nuova, e chiede al browser di conservare le valutazioni.
- **Nuove versioni** nel menu delle app per Windows e Android apre la pagina di installazione, che dice se c'è una versione
  più nuova della tua. Valesta non la cerca da sola.

#### IA

- **Prepara con la tua IA**: copi un'istruzione, la dai alla chat della tua IA con i tuoi dati e incolli la risposta. Non
  serve una chiave. Valesta mostra che cosa contiene la risposta e segna ciò che sembra sbagliato. I dati entrano come
  proposte da rivedere.
- **Due gruppi alla pari** nell'assistente: servizi IA in cloud (es. Claude, ChatGPT, Gemini) e IA locale (es. Qwen,
  DeepSeek, Glimmer). Valesta non sceglie un servizio al posto tuo. Un altro servizio o programma funziona con il suo
  indirizzo.
- **Consenso per ogni servizio in cloud**: prima del primo messaggio Valesta dice il nome del servizio, il paese in cui ha
  sede e i dati che riceve. **Privacy e servizi esterni** tiene il tuo consenso con la data, e puoi ritirarlo.
- **IA locale**: Valesta trova da sola il programma e i suoi modelli. Se il programma è chiuso o non accetta Valesta,
  l'assistente dice che cosa fare.
- **Prova la connessione** legge i modelli che il servizio offre in quel momento.
- **Server MCP**: una valutazione nuova parte con il suo paese, tipo, scopo, lingua e comune. Il registro delle proposte dice
  quale programma le ha fatte. Ogni strumento dice al programma che cosa fa, così il programma non deve chiederti il permesso
  prima di ogni passo.

#### Comparabili, foto e risultato

- **Comparabili**: una scheda per ognuno, con il prezzo, la superficie e ciò che ancora manca. Il modulo si apre sotto la
  scheda. Una tabella li confronta tutti e sta nello schermo.
- **Livelli**: cinque pulsanti per ogni fattore, con il significato di ogni livello. Vedi quali livelli seguono i dati e
  quali hai scelto tu.
- **Foto**: una griglia con il posto di ogni foto, un pulsante che le mette nell'ordine degli ambienti, e una sola finestra
  per guardarle.
- **Risultato**: il valore sulla linea dei prezzi, con un punto per ogni comparabile. Due grafici mostrano quanto è solido il
  valore.
- **Sì, no o non indicato**: le caratteristiche dell'immobile hanno le tre risposte.
- **Tipo di immobile**: scrivi che cos'è, e Valesta lo trova.
- **Capitoli pronti** per i documenti, l'urbanistica e gli aspetti legali, nelle 17 lingue del report, con i documenti e le
  regole del paese.

#### Lingue

- **L'interfaccia è completa in 17 lingue.** Scrive e legge prezzi, percentuali, decimali e date come fa ogni lingua.

#### Documenti

- **[Informativa sulla privacy](https://domestone-ai.github.io/Valesta/privacy/)** in inglese e in italiano: che cosa resta
  sul tuo dispositivo, che cosa può uscirne e chi lo riceve.
- **Documenti in italiano**: il README, la guida all'IA, il metodo con il suo articolo tecnico, la pagina sulla sicurezza,
  quella dell'aiuto e queste novità.
- **Disegni e schermate** in un solo stile, per il tema chiaro e per quello scuro, nelle due lingue.

### Cambiato

#### Valori

Leggi questa parte prima di aprire una valutazione di una versione precedente.

- **Superficie utile**: la fanno solo gli ambienti interni. Un balcone è spazio esterno; un garage e una cantina sono
  pertinenze. Una valutazione sulla base «Utile» che ha uno di questi nell'elenco degli ambienti ottiene un altro valore.
- **Livelli dei comparabili**: seguono i dati dell'immobile e del comparabile, finché non ne scegli uno o non ne scrivi il
  motivo. Le valutazioni delle versioni precedenti tengono i loro livelli finché non chiedi di nuovo il suggerimento.
- **I dati che nessuno ha dato sono neutri.** Prima «non indicato» contava come «no». I livelli suggeriti possono cambiare.
- **Fattori adatti al tipo**: per esempio, un terreno non ha piano, ascensore o camere.
- **Affidabilità «alta»**: chiede anche che, in media, almeno metà dei fattori sia confrontata. Il valore non cambia, ma una
  valutazione precedente con pochi dati può passare da «alta» a «media».
- **Coefficiente di trattativa di partenza**: è lo stesso in ogni lingua, e il report lo chiama valore di partenza finché non
  lo confermi.

#### Report

- Con pochi dati il report è più corto. I capitoli brevi stanno nella stessa pagina. Colonne, righe e schede senza dati non
  ci sono.
- Il report, i controlli di qualità e gli assistenti IA dicono quanti fattori sono stati confrontati. Il segno «·» e le
  parole «Senza dati» mostrano dove nessuno ha dato l'informazione.
- Con sette o otto comparabili, le loro schede sono su due pagine.
- Nella sintesi il grafico dei comparabili riempie il suo riquadro, anche con tre comparabili.
- In Valesta per Windows, **Crea il PDF** chiede solo dove mettere il file. Prima si apriva la finestra delle stampanti, e
  bisognava trovare quella che crea un PDF. **Ctrl+P** stampa su carta.
- Il PDF di Valesta per Windows e quello del server MCP hanno i segnalibri: i capitoli del report, nel pannello laterale del
  programma che lo apre.

#### Interfaccia

- Al primo avvio non c'è una finestra sulla privacy. Tutti i servizi esterni sono spenti, e la prima schermata lo dice.
- Un'azione avviene subito e **Annulla** la toglie, oppure Valesta chiede in una finestra propria.
- Il valore aspetta la fine di un numero. **Annulla** toglie il numero intero, un campo alla volta.
- L'anteprima mostra le pagine come vengono stampate, a ogni dimensione, e va al capitolo del passo.
- Su un portatile, la barra in alto mostra l'indirizzo intero della valutazione. Il paese, la lingua e il tipo dell'immobile
  non sono mai tagliati.
- Le agenzie di esempio hanno loghi nuovi.
- Con un browser troppo vecchio, o un Android System WebView vecchio, Valesta dice che cosa aggiornare. Nell'app Android un
  pulsante apre la sua pagina su Google Play.
- Dettatura: Valesta chiede prima che la voce vada a un servizio del browser. Se il browser non ha la dettatura, Valesta dice
  quali tasti premere sul tuo sistema.

#### IA

- Ogni indirizzo ha la sua chiave e il suo modello. La chiave di un servizio non va mai a un altro.
- Ai servizi che possono conservare i tuoi messaggi, Valesta chiede di non farlo.
- Valesta usa l'interfaccia di Ollama, con lo spazio che serve a una valutazione. Prima l'impostazione abituale di Ollama era
  troppo piccola, e Ollama rifiutava la richiesta.
- Un errore di un servizio dice a parole che cosa fare.
- Il server MCP apre la valutazione usata per ultima. Prima apriva l'esempio, finché non indicavi un file.
- Le impostazioni della versione 1.1.0 restano, tranne un servizio che non avevi scelto.

#### Documenti

- Nuovi README, guida all'IA, documento del server MCP, architettura e regole grafiche.

### Corretto

#### Valutazione e report

- La data di una valutazione nuova è il giorno del posto in cui sei. Prima era il giorno di Greenwich: ieri dopo mezzanotte in
  Italia, domani la sera in America.
- Una valutazione nuova non tiene i dati dell'esempio o di un altro comune. Gli altri paesi non ricevono parole, documenti o
  regole della Spagna.
- Il report scrive solo fatti che qualcuno ha dato, e il suo testo sull'IA dice che cosa hai rivisto.
- Un report esportato o stampato è lo stesso da ogni schermata, anche con **Ctrl+P** e dal menu del browser. Prima, con
  l'anteprima chiusa, alcune pagine lunghe non ci stavano.
- Il report non si stampa più bianco o sbiadito, con un foglio in più, quando il pannello a destra mostra i controlli o
  l'IA.
- **Crea il PDF** aspetta le immagini delle mappe. Prima, con un servizio di mappe lento, una mappa poteva restare senza
  sfondo.
- Safari stampava due fogli per ogni pagina, e metà dei fogli erano vuoti: su iPhone, su iPad, e su Mac prima di Safari 18.2.
  Ora ogni pagina sta sul suo foglio, anche nel file HTML esportato.
- In un PDF fatto con Safari, un colore pieno copriva la mappa o la foto della copertina.
- Un titolo lungo della copertina finiva sotto il riquadro con i nomi, o sotto il logo. Ora sale.
- Su una foto chiara le prime parole della copertina si leggevano male. Ora la velatura sta dietro le parole.
- Con un indirizzo lungo il titolo in alto nelle pagine toccava il logo. Con una nota lunga si toccavano le parole in
  fondo. Ora tra loro c'è sempre spazio.
- La scheda di un comparabile tagliava una descrizione lunga senza dirlo. Ora la mostra tutta, fino a otto righe. Se le
  descrizioni sono lunghe, le schede in una pagina sono quattro, non sei.
- Con le lettere più grandi le ultime fonti del metodo finivano sopra il piè di pagina ed erano tagliate. Ora l'elenco
  continua in una seconda pagina.
- L'apostrofo del PDF era un altro segno quando copiavi o cercavi una parola.
- Con un browser o un Android System WebView meno recente, il PDF di un report con molte foto pesava fino a dieci volte più
  delle foto. Ora le foto ci entrano così come sono.
- Un testo scritto da te mostrava solo la prima lettera nel report in un'altra lingua.
- L'etichetta del valore adottato era sopra le barre del grafico, e alcuni numeri erano sopra la sua linea.
- In Safari e in Firefox «€/m²» poteva dividersi alla fine di una riga, anche nel report.
- Rifiutare una proposta dell'IA non toglie più i documenti allegati.
- **Annulla** e **Ripeti** in un prezzo potevano unire due numeri.
- Ciò che scrivi nell'ultimo secondo resta quando chiudi la finestra, o quando il telefono mette da parte l'app.
- Un pulsante premuto mentre Valesta ridisegnava la pagina poteva non fare niente. Succedeva anche quando in quel
  momento un programma IA scriveva nella valutazione aperta.
- «1,250» è milleduecentocinquanta in inglese, e «1.250» in italiano.
- Per un immobile in un altro paese, i documenti avevano un «in» inglese prima del nome del paese, in 14 lingue.
- Il report diceva che gli annunci erano stati consultati nella data della valutazione. Ora dice il giorno in cui sono stati
  visti. Quando i giorni sono diversi, l'elenco delle fonti ha la data di ogni annuncio.
- Un comparabile nuovo aveva la data della valutazione. Ora un annuncio ha il giorno in cui lo aggiungi. La data di una
  vendita resta vuota finché non la scrivi, e i controlli dicono che manca.
- Il report diceva che il valutatore aveva escluso un comparabile senza il prezzo o senza la superficie. Ora dice che cosa
  manca.
- Con una classe energetica, il report diceva che il certificato era stato fornito. Ora dice che si assume la classe indicata
  nei dati dell'immobile.
- Con una vendita tra i comparabili, la tabella degli aggiustamenti chiamava ogni prezzo «prezzo di offerta».
- In 13 lingue la scheda di un comparabile fuori dal calcolo portava le parole del numero di una pratica. Ora porta la
  parola «riferimento».
- In un report in una lingua diversa dall'inglese le fonti del metodo avevano note in inglese, come «in force since». Ora
  ogni fonte è scritta come la scrive il suo Paese. Il report in italiano portava le parole «Executive summary» sopra la
  sintesi.
- In polacco, ceco, ungherese, romeno, croato e russo, tutte le lettere sono nei caratteri di Valesta. Prima lettere come «ś»,
  «ž» e «ț», e tutto il testo in russo, venivano da un altro carattere del dispositivo, e in copertina si vedeva.

#### Interfaccia

- Su molti portatili e tablet alcune parole erano tagliate: il numero delle pagine sopra l'anteprima, le parole della ricerca,
  la lingua nella barra in alto e alcune voci degli elenchi.
- In 14 lingue i nomi dei sistemi di coordinate erano in italiano.
- Nei campi il trattino di un nome era staccato dalle sue lettere, come in «Emilia - Romagna».
- Alcuni telefoni segnalano un mouse che non c'è. Su quelli i pulsanti erano piccoli, e il nome di uno strumento restava sullo
  schermo dopo un tocco.
- In Valesta per Windows, «Valutazione salvata» compariva anche se chiudevi la finestra senza salvare. Ora compare solo quando
  il file c'è. Il titolo di quella finestra era un indirizzo tecnico: ora è il nome dell'app.
- Windows può metterci molti secondi ad aprire la sua finestra. Intanto Valesta per Windows lo dice, e un secondo tocco non
  apre un'altra finestra.
- Valesta per Windows si apre dove l'avevi lasciata, con la stessa grandezza o a tutto schermo. Prima la finestra aveva sempre
  la stessa grandezza, e su uno schermo piccolo il fondo poteva finire sotto la barra di Windows.
- Quando la memoria del computer è piena, la pagina dell'app può fermarsi. Ora Valesta per Windows la riapre da sola, con il
  tuo lavoro. Prima la finestra restava vuota.

#### Android

- La fotocamera si apre quando scatti una foto. Prima si apriva la galleria.
- **Indietro** chiude ciò che è aperto, e poi torna alle schermate viste prima. Prima chiudeva l'app.
- **Salva** chiede dove mettere il file. Prima apriva solo il pannello per condividerlo. Un file di Valesta si apre da altre
  app.
- **Crea il PDF** crea il file, e poi chiede se salvarlo o condividerlo. Prima si apriva la finestra di stampa di Android:
  su un telefono che non aveva mai stampato non aveva un pulsante per salvare. In un browser del telefono quella finestra si
  apre ancora, e Valesta dice prima che cosa scegliere.
- **La mia posizione** chiede il permesso. Prima non poteva funzionare. Se rifiuti la fotocamera o la posizione, Valesta dice
  che cosa non funziona senza, e un pulsante apre le impostazioni.
- Quando salvavi o condividevi un file, nell'app ne restava una copia finché non eliminavi l'app. Ora Valesta toglie quella
  copia quando riapri l'app, dopo almeno un'ora.
- Le valutazioni e le chiavi restano fuori dalla copia del telefono nel cloud.
- Android System WebView, la parte di Android che mostra l'app, non invia a Google dati di diagnostica su Valesta. Prima
  poteva farlo, se lo avevi permesso sul telefono.
- Le barre del telefono hanno i colori del tema. Su Android 7 sono nere: lì i pulsanti sono sempre bianchi.
- Fino ad Android 14 la pagina poteva avere una striscia vuota sopra e una sotto.
- Con le lettere ingrandite sul telefono, alcune pagine del report erano tagliate. Ora il report è uguale a quello del
  computer, e le schermate seguono le lettere fino al 200%.

#### App web

- Dopo un aggiornamento, il browser poteva mostrare la versione vecchia per qualche minuto, o fino alla seconda visita. Se
  torni dalla versione 1.1.0, la pagina diventa quella nuova da sola, con il tuo lavoro.
- Safari cancella i dati di un sito che non apri per 7 giorni. Valesta lo dice, con i due rimedi: installare l'app web, o
  salvare un file.
- Su un telefono alcune tabelle erano più larghe della loro scheda, e tagliavano un prezzo lungo, come uno in fiorini.

#### IA e server MCP

- Con due programmi IA aperti, uno poteva scrivere la sua copia vecchia sopra il lavoro dell'altro quando si chiudeva.
- Ciò che scrivi nell'app web mentre un programma IA lavora, o mentre il server è chiuso, si unisce al lavoro dell'IA. Prima
  si poteva perdere.
- Una valutazione che apri nell'app web ha un file suo. Prima poteva finire nel file di un'altra valutazione.
- Il server si chiude con il programma IA che lo ha avviato, anche quando l'app web è aperta.
- Con `--http`, un indirizzo sbagliato non chiude il server. Prima poteva farlo qualsiasi pagina web aperta da te.
- Il server riprova quando un antivirus o una cartella in cloud tiene occupato il file. Non scrive sopra il file di una
  valutazione che non riesce a leggere.
- Il nome di un campo che Valesta non ha diventa quello giusto, oppure viene rifiutato con quello giusto. Prima la risposta
  era «applicato» e il dato andava perso.
- I modelli locali piccoli scrivono spesso una richiesta in un'altra forma: Valesta la capisce, o dice che cosa non va. Prima
  un elenco di ambienti in un'altra forma poteva cancellare gli ambienti, un prezzo come «228.000» diventava 228, e la pagina
  e la data di un annuncio andavano perse sotto un altro nome.
- Quando rifiuti il profilo dell'agenzia applicato da un'IA, il tuo logo torna. Prima uno grande non tornava.
- Il report esportato da un'IA scrive il nome del paese nella sua lingua. Prima l'Inghilterra e la Repubblica Ceca erano in
  inglese in 14 lingue.
- Un annuncio che arriva due volte viene aggiornato, non contato due volte.
- Il server non esporta un report senza valore, se non chiedi una bozza. Quando il PDF è aperto in un altro programma, quello
  nuovo prende il nome successivo.
- Il nome del committente e i recapiti dell'agenzia sono nascosti anche dentro i testi.

### Sicurezza

- Le app contengono le correzioni di sicurezza che Electron (45.8.2) e Capacitor (8.7.2) hanno pubblicato prima di questa
  versione.

### Limiti noti

- Non c'è ancora un'app per Mac, iPhone o iPad. Usa l'app web.
- In un browser, installa l'app web o salva ogni valutazione in un file: il browser può cancellare i dati di un sito che non
  apri da un po'.
- Valesta per Windows e per Android non legge le foto in formato HEIC. Convertile prima in JPG.
- Il collegamento con il codice QR passa da Valesta per Windows. Su un Mac, usa un file.
- Safari non lascia usare un'IA locale all'app web. Usa Chrome, Edge o Firefox.
- I programmi di installazione non hanno un certificato di firma del codice.
- In 14 delle 17 lingue nessuna persona madrelingua ha ancora letto l'interfaccia, e nessun professionista del posto ha ancora
  convalidato le regole dei 19 paesi.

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

[1.2.0]: https://github.com/domestone-ai/Valesta/releases/tag/v1.2.0
[1.1.0]: https://github.com/domestone-ai/Valesta/releases/tag/v1.1.0
[1.0.0]: https://github.com/domestone-ai/Valesta/releases/tag/v1.0.0
