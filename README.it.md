<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="brand/valesta-logo-reverse.svg">
    <img src="brand/valesta-logo.svg" alt="Valesta" height="64">
  </picture>
</p>

# Valesta

English: [README.md](README.md)

**Valesta (Value Estate Assistant)** è un'app per valutare gli immobili, fatta per i professionisti. Descrivi l'immobile e
aggiungi immobili simili presi dal mercato. Valesta calcola il valore di mercato con il confronto di mercato, mostra quanto è
solido il valore e fa un report in A4 che controlli e firmi.

Valesta funziona su **Windows**, su **Android** e, come **app web**, su Mac, iPhone, iPad e ogni computer con un browser. È
gratuita, non chiede un account e funziona senza rete.

[Installazione](#installazione) · [La prima valutazione](#la-prima-valutazione) · [Video](#video) · [Schermate](#schermate) ·
[Che cosa fa](#che-cosa-fa) · [Telefono e computer](#telefono-e-computer) · [IA](#ia) · [Metodo](#metodo) ·
[Dati e privacy](#dati-e-privacy) · [Compilazione](#compilazione) · [Documentazione](#documentazione)

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/app-overview.it.dark.webp">
    <img src="docs/images/app-overview.it.webp" width="880" alt="Valesta su un computer e su un telefono. Sul computer il valore di mercato dell’esempio, 227.000 €, con il suo intervallo e il valore che dà ogni comparabile. Sul telefono il sopralluogo: gli ambienti con la superficie e le foto.">
  </picture>
</p>

## Uno strumento di supporto, non un sostituto

> **Valesta è uno strumento di supporto e non sostituisce il valutatore immobiliare.**
>
> Il valutatore deve verificare i dati che la valutazione usa e che il report pubblica, e correggerli quando serve. Vale anche
> per i dati proposti dall'IA, i comparabili, i coefficienti predefiniti e le regole di ogni paese. Un risultato è una bozza
> finché il valutatore non lo verifica. Dei dati, del metodo e delle conclusioni risponde sempre il valutatore.
>
> Per la garanzia e la responsabilità leggi le sezioni 15 e 16 della [LICENSE](LICENSE).

Restano aperti questi punti:

- i testi dell'interfaccia e del report nelle lingue diverse da inglese, spagnolo e italiano vanno rivisti da persone
  madrelingua;
- le regole dei 19 paesi vanno convalidate da professionisti del posto;
- prima di usare per lavoro i servizi di mappe e indirizzi, leggi le loro condizioni d'uso.

## Installazione

Apri **[domestone-ai.github.io/Valesta/install](https://domestone-ai.github.io/Valesta/install/)** sul dispositivo in cui vuoi
Valesta. La pagina riconosce il dispositivo e mostra i passi per quello, in 17 lingue.

| Dispositivo | Che cosa installi | Requisiti |
|---|---|---|
| Windows | `Valesta-Setup-1.2.0.exe` | Windows 10 o 11 a 64 bit. Non servono i diritti di amministratore |
| Telefono o tablet Android | `Valesta-1.2.0.apk` | Android 7.0 o successivo |
| Mac, iPhone, iPad, Linux, Chromebook | L'[app web](https://domestone-ai.github.io/Valesta/) | Safari, Chrome, Edge o Firefox, una versione del 2024 o successiva |

I file sono anche nell'[ultima versione](https://github.com/domestone-ai/Valesta/releases/latest). `SHA256SUMS.txt` dà
l'impronta di ogni file. `Valesta-MCP-1.2.0.zip` serve solo per il collegamento con un programma IA: vedi [IA](#ia).

- **Windows mostra un avviso.** Scegli **Ulteriori informazioni**, poi **Esegui comunque**. L'avviso compare perché il
  programma di installazione non ha una firma digitale a pagamento. Fallo solo con un file di questo repository.
- **Nell'avviso manca Esegui comunque.** La protezione **Controllo intelligente delle app** di Windows 11, o una regola della tua
  azienda, può fermare le app senza firma digitale. Usa l'[app web](https://domestone-ai.github.io/Valesta/).
- **Su Android il browser mostra un avviso.** Il browser può dire che il file potrebbe essere dannoso, perché l'app non arriva
  da uno store. Scegli **Scarica comunque**. Fallo solo con un file di questo repository.
- **Sul telefono non succede niente.** Sui telefoni Samsung la protezione **Blocco automatico** può fermare le app che non
  vengono da uno store. La pagina di installazione dice che cosa fare.
- **Un browser vecchio.** Valesta richiede Chrome o Edge 111, Firefox 121 o Safari 16.2, o una versione successiva. Su Android
  richiede Android System WebView 111 o successivo, che il Play Store aggiorna. Con uno più vecchio, Valesta dice che cosa fare.
- **L'app web tiene le valutazioni nel browser.** Safari cancella i dati di un sito che non apri per 7 giorni. Per questo
  installa l'app web, e tieni una copia di ogni valutazione con **Salva**.
- **Una versione nuova.** Nell'app per Windows o Android apri il menu **⋯** e scegli **Nuove versioni**: la pagina dice se ce n'è
  una. Installala sopra la vecchia, e le valutazioni restano. L'app web la riceve da sola.
- **La versione 1.0.0 o 1.1.0 su Android.** La 1.2.0 ha una chiave di firma nuova, quindi non può sostituirle: il telefono dice che
  l'app non è installata. Nella vecchia app premi **Salva** in ogni valutazione e manda il file alla tua e-mail. Poi disinstalla la
  vecchia app, installa la nuova e apri i file.

## La prima valutazione

1. Apri Valesta e scegli **Prova con il tuo immobile**. Per vedere prima una valutazione completa, scegli **Guarda
   l'esempio**.
2. **L'immobile.** Scrivi l'indirizzo, il tipo e la superficie.
3. **I confronti.** Scrivi il prezzo e la superficie di tre immobili simili. Con sei il valore è più solido.
4. **Valore e PDF.** Leggi il valore e da dove viene. Fai i controlli. Poi scegli **Crea il PDF**.

Puoi anche dettare i dati, aggiungere un documento, fare le foto con il telefono o portare qui la risposta della chat della tua
IA. **Tutti i passi** apre il percorso completo, in 14 passi, per un report completo.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/app-comparables.it.dark.webp">
    <img src="docs/images/app-comparables.it.webp" width="880" alt="I confronti del percorso breve. Ognuno ha il prezzo, la superficie, l’indirizzo, il link dell’annuncio e il prezzo al metro quadro.">
  </picture>
</p>

## Video

Quattro video brevi: a chi serve Valesta, che cosa fa, tutto il percorso dal primo clic al PDF, come collegare la tua IA.
Ogni frase è accompagnata dal gesto nell’app. Le legge una voce sintetica: GitHub avvia i video senza audio, quindi accendilo
nel lettore. Le parole sono anche sullo schermo, e puoi [leggerle](docs/videos/text.it.md). I dati sono inventati.

<table>
<tr>
<td width="50%" valign="top">

**1. A chi serve** · 1:26

https://github.com/user-attachments/assets/afa0365a-da76-48fe-ba21-eb3768d28ab3

</td>
<td width="50%" valign="top">

**2. Che cosa fa, e dove si ferma** · 2:02

https://github.com/user-attachments/assets/3be5cde6-eaaf-4cdb-8b12-b18ee1662814

</td>
</tr>
<tr>
<td width="50%" valign="top">

**3. Come funziona** · 2:40

https://github.com/user-attachments/assets/071144cd-989d-4e16-873d-fd2a2521b17b

</td>
<td width="50%" valign="top">

**4. Collega la tua IA** · 2:58

https://github.com/user-attachments/assets/340a0fb0-f84e-4430-8370-0bdcaf162bc1

</td>
</tr>
</table>

## Schermate

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/app-steps.it.dark.webp">
    <img src="docs/images/app-steps.it.webp" width="880" alt="Il percorso completo: i livelli di ogni comparabile per i dodici fattori e, accanto, la pagina del report che il passo cambia.">
  </picture>
</p>

<p align="center">
  <img src="docs/images/app-report.it.webp" width="880" alt="Tre pagine del report: la copertina; la sintesi, con il valore, i comparabili e la qualità della stima; l’incertezza del valore.">
</p>

Le schermate mostrano una valutazione d'esempio. Persone, indirizzi e comparabili sono inventati.

## Che cosa fa

- **Percorso breve e percorso completo.** Un valore e il suo report in tre schermate. I 14 passi della valutazione completa sono
  a un clic, con un'anteprima dal vivo che mostra la pagina del report che stai cambiando.
- **Sopralluogo.** Un ambiente alla volta, con le foto e le misure insieme. Ogni foto ha il suo posto e la sua posizione nel
  report.
- **Comparabili.** Una scheda per ognuno, con fonte, data, prezzo, superficie e stato. Una tabella li confronta tutti. Includi o
  escludi ognuno con un interruttore.
- **Aggiustamenti.** Fattori di omogeneizzazione per ogni comparabile, con la loro origine e la loro fonte. I giudizi seguono i
  dati finché non li scegli tu. Un dato che nessuno ha indicato non ha effetto. La posizione la giudichi sempre tu.
- **Valore e incertezza.** Pesi secondo affidabilità e somiglianza, una scelta di stimatori, un intervallo di confidenza, una
  simulazione Monte Carlo (P10–P90) e l'analisi che esclude un comparabile alla volta.
- **Altri metodi.** Capitalizzazione del reddito, costo di ricostruzione deprezzato e valore di trasformazione, con una
  riconciliazione pesata.
- **Controlli.** Controlli dei documenti (titolo, servitù, urbanistica, catasto, energia) con i documenti del paese, e un voto di
  qualità da A a E.
- **Report.** Report in A4 in 17 lingue, con adattamento automatico alle pagine, una scheda tecnica e i documenti allegati. Il
  report dice solo quello che dicono i dati: con pochi dati è più corto. Due modelli: uno per il cliente, uno per banche e
  periti. Esportazione in PDF, HTML o fascicolo digitale (ZIP).
- **Stile e marchio.** Profili d'agenzia, con il tuo marchio, che salvi, rinomini, duplichi e porti su un altro dispositivo come
  file. Una copertina a livelli (sfondo, velo, motivo, logo e testi) con il controllo del contrasto. Coppie di caratteri,
  dimensione del testo, spazi e logo nelle intestazioni.
- **Paesi.** Le regole di 19 paesi: valuta, base della superficie, standard e documenti tipici. Sono bozze finché un
  professionista del posto non le convalida.
- **Telefono e computer.** La valutazione passa dall'uno all'altro con un codice QR. Vedi
  [Telefono e computer](#telefono-e-computer).
- **IA, se la vuoi.** Legge documenti, foto e dettatura e compila i campi. Ogni modifica è una proposta che accetti, correggi o
  rifiuti. Vedi [IA](#ia).
- **Interfaccia.** 17 lingue, un tema chiaro, uno scuro e uno automatico, uso da tastiera, e disposizioni per computer, tablet e
  telefono.
- **Privacy.** Nessun account, nessun server di Domestone, nessuna statistica d'uso. I servizi esterni funzionano solo dopo che
  li accendi.

## Telefono e computer

Fai le foto e le misure sul posto, e scrivi il report alla scrivania. Ci sono tre modi:

| Modo | Che cosa fai | Senza rete |
|---|---|---|
| **Il browser del telefono** | In Valesta per Windows scegli **Collega il telefono**. Inquadra il codice QR con la fotocamera del telefono. La valutazione si apre sul telefono, senza installare niente. | No |
| **L'app per Android** | Nell'app apri il menu **⋯**, scegli **Collega al computer** e inquadra il codice QR. Oppure inquadralo con la fotocamera del telefono e, nella pagina che si apre, tocca **Apri nell'app Valesta**. | Sì: i dati passano al computer quando il telefono lo ritrova |
| **Un file** | **Salva** crea un file con la valutazione e le sue foto. Apri il file sull'altro dispositivo. | Sì |

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/app-phone.it.dark.webp">
    <img src="docs/images/app-phone.it.webp" width="880" alt="Tre schermate di un telefono: un ambiente del sopralluogo con i lati, la superficie e la foto; il valore con il suo intervallo; il report.">
  </picture>
</p>

- Per il codice QR, il telefono e il computer devono essere sulla stessa rete (Wi-Fi).
- I dati vanno direttamente da un dispositivo all'altro, cifrati. La chiave è solo nel codice QR, e in mezzo non c'è nessun
  server. Mostra il codice solo a chi può vedere le tue valutazioni.
- Quando cambi lo stesso valore sui due dispositivi, resta il più recente. Valesta mostra tutti e due i valori, e tiene una copia
  della valutazione com'era prima.
- Il collegamento con il codice QR passa da Valesta per Windows. In un browser su un Mac, usa un file.

## IA

L'IA è un aiuto che puoi accendere, non una condizione: Valesta calcola il valore anche senza. Un'IA legge i tuoi documenti, le
foto e gli appunti, compila la valutazione, cerca i comparabili e rivede il report. Ogni modifica è una proposta: la accetti, la
correggi o la rifiuti. Il report dice che hai usato l'IA e quanta parte del suo lavoro hai rivisto.

Scegli tu quale IA. Ci sono due gruppi e tre modi:

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/ai.it.dark.svg">
    <img src="docs/images/ai.it.svg" width="680" alt="Tre modi di usare un’IA con Valesta: copia e incolla con una chat, l’assistente dentro Valesta, un’app di IA collegata a Valesta. Ognuno dà proposte, che accetti, correggi o scarti. I servizi IA in cloud ricevono ciò che mandi; con un’IA locale i dati restano sul tuo computer.">
  </picture>
</p>

| | Servizi IA in cloud (es. Claude, ChatGPT, Gemini) | IA locale (es. Qwen, DeepSeek, Glimmer) |
|---|---|---|
| **1. Copia e incolla** | Con la chat che usi già, anche gratuita | Con la chat del tuo programma |
| **2. L'assistente in Valesta** | Con la chiave del servizio. Paghi al servizio quello che usi | Con un programma sul tuo computer. Senza chiave e senza costi |
| **3. Il tuo programma IA, collegato** | Con il tuo abbonamento, quando il servizio lo permette | Con un programma che sa usare i server MCP |
| **Dove vanno i dati** | Al servizio, dopo il tuo consenso | Restano sul tuo computer |

1. **Copia e incolla.** Scegli **Prepara con la tua IA**. Copia l'istruzione e dalla alla chat con i tuoi dati. Poi incolla la
   risposta in Valesta.
2. **L'assistente in Valesta.** Apri l'**Assistente IA** e scegli **Collega un'IA**. Scegli un servizio o un programma, e segui i
   passi sullo schermo.
3. **Il tuo programma IA, collegato.** Installa [Node.js](https://nodejs.org) 20 o più recente. Scarica
   `Valesta-MCP-1.2.0.zip` dall'[ultima versione](https://github.com/domestone-ai/Valesta/releases/latest). Poi aggiungi il
   server al tuo programma IA: il programma compila la valutazione, e tu vedi le modifiche in Valesta mentre avvengono. Funziona
   solo su un computer.

La [guida all'IA](docs/ai/README.it.md) dà i passi per ogni servizio e ogni programma, la protezione dei dati e le soluzioni ai
problemi.

> **ATTENZIONE:** Non rendere il server MCP raggiungibile da internet. Altre persone potrebbero leggere e cambiare le tue
> valutazioni.

## Metodo

Valesta stima il valore di mercato con il **confronto di mercato con coefficienti di omogeneizzazione**. Il calcolo segue questi
passi:

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/method.it.dark.svg">
    <img src="docs/images/method.it.svg" width="680" alt="Dai prezzi al valore, come un arco di sei pietre: comparabili, depurazione, prezzi unitari, omogeneizzazione, pesi e stima reggono il valore di mercato. Poi: quanto è solido il valore, e gli altri metodi.">
  </picture>
</p>

1. **Depurazione.** Valesta corregge i prezzi richiesti con il coefficiente di trattativa. Porta ogni prezzo alla data di
   valutazione con l'andamento dei prezzi. Toglie il valore delle pertinenze, per esempio un posto auto.
2. **Prezzi unitari.** Valesta divide ogni prezzo per la superficie del comparabile, sulla base del paese.
3. **Omogeneizzazione.** Per ogni fattore (posizione, piano, stato, classe energetica e altri) confronti l'immobile con ogni
   comparabile. Ogni livello di differenza cambia il prezzo unitario di un coefficiente δ.
4. **Pesi.** Ogni comparabile riceve un peso secondo l'affidabilità della sua fonte e la sua somiglianza con l'immobile. Un
   comparabile con un aggiustamento lordo grande pesa poco.
5. **Valore.** Lo stimatore (per esempio la media ponderata) dà il valore unitario. L'intervallo di confidenza mostra la
   precisione della stima. Valesta riaggiunge le pertinenze e arrotonda il valore.
6. **Incertezza.** Una simulazione Monte Carlo fa variare i dati e dà l'intervallo P10–P90. L'analisi che esclude un comparabile
   alla volta mostra l'effetto di ognuno.

Reddito, costo e valore di trasformazione danno altri valori. Una riconciliazione pesata dà il valore finale. Il report mostra il
metodo che hai applicato, le fonti dei coefficienti e i passi del calcolo.

Il metodo fa riferimento a IVS 2025, RICS Red Book ed EVS 2025. I report di Valesta non sono perizie ufficiali per i mutui.

- [Metodo di valutazione](docs/methodology/README.it.md): formule, parametri, fonti e regole dei 19 paesi.
- [Articolo tecnico](docs/methodology/paper/valesta-method.it.md): il metodo come articolo, con un esempio svolto.

## Dati e privacy

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/privacy.it.dark.svg">
    <img src="docs/images/privacy.it.svg" width="680" alt="Valutazioni, foto e report restano sul tuo dispositivo. Il telefono e il computer si parlano sulla tua rete, con dati cifrati. Cinque servizi esterni sono spenti finché non li accendi: mappe, ricerca degli indirizzi, dati pubblici per l’assistente, dettatura di un browser, servizio di IA. Domestone non riceve niente.">
  </picture>
</p>

- Valesta tiene valutazioni, foto e impostazioni sul tuo dispositivo. Domestone non riceve niente: nessun server, nessun account,
  nessuna statistica d'uso, nessuna pubblicità.
- Tutti i servizi esterni sono spenti. Accendi ognuno quando ti serve, e Valesta ti dice prima chi riceve che cosa. **Privacy e
  servizi esterni**, nel menu **⋯**, li mostra e li spegne:
  - le mappe, dal servizio cartografico nazionale del paese dell'immobile;
  - la ricerca degli indirizzi, con OpenStreetMap Nominatim o un servizio che scegli tu;
  - i dati geografici pubblici per l'assistente (OpenStreetMap Overpass attraverso Private.coffee, Catasto spagnolo);
  - la dettatura vocale del browser, quando il browser non sa riconoscere la voce da solo;
  - il tuo servizio IA in cloud, con la tua chiave. Valesta chiede il consenso prima del primo messaggio. Il nome del committente
    e i recapiti dell'agenzia restano sul tuo dispositivo, se non decidi diversamente.
- Con un'IA locale i dati restano sul tuo computer.
- Tra il telefono e il computer i dati passano sulla tua rete, cifrati.
- I report esportati in HTML contengono le loro mappe come immagini. Chi li apre non contatta nessun servizio esterno.
- Il server MCP ha le stesse impostazioni di partenza.
- L'app web è su GitHub Pages. GitHub registra l'indirizzo IP di ogni visita per sicurezza
  ([GitHub Docs](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages)).
- Le valutazioni e le agenzie d'esempio sono inventate.

L'[informativa sulla privacy](https://domestone-ai.github.io/Valesta/privacy/) dice tutto questo in inglese e in italiano.

## Compilazione

### Requisiti

- Python 3.11 o successivo.
- Node.js 20 o successivo.
- Per l'app Android: JDK 21 e Android SDK (`native/setup_toolchain.py` li installa accanto al repository).

### Comandi

```text
python -I build.py                                    # dist/: app in un solo file, app web (PWA), server MCP
for f in tests/*.test.js; do node --test "$f"; done   # prove unitarie
npm ci --ignore-scripts                               # strumenti di sviluppo: ESLint, playwright-core
npx eslint src/js src/install desktop mcp tests e2e   # lint
node --test e2e/*.test.js                             # prove complete in Chrome o Edge installato
node .github/scripts/compliance-check.mjs             # licenze, intestazioni, segreti, dati
```

| Che cosa | Comando | Risultato |
|---|---|---|
| App in un solo file | `python -I build.py` | `dist/Valesta.html`: aprila in un browser, anche senza rete |
| App web (PWA) | `python -I build.py` | `dist/Web/`: mettila su un server web con HTTPS |
| Server MCP | `python -I build.py` | `dist/mcp/` |
| App per Windows | `npm --prefix desktop ci`, poi `npm --prefix desktop run dist` | `dist/windows/Valesta-Setup-1.2.0.exe` |
| App per Android (prova) | `.\native\build-android.ps1` | `dist/android/Valesta-1.2.0-debug.apk` |
| App per Android (da pubblicare) | `.\native\build-android.ps1 -NewKey` una volta, poi `.\native\build-android.ps1 -Release` | `dist/android/Valesta-1.2.0.apk` e `.aab` |

La chiave di firma dell'app Android resta fuori dal repository. La compilazione chiede la sua password e non la scrive sul disco.

L'app per iPhone e iPad (`native/ios`, iOS 18 o successivo) non è ancora pubblicata. Per compilarla serve un Mac con Xcode 26:
`npm --prefix native ci`, `npm --prefix native run ios`, poi apri `native/ios/App/App.xcodeproj`. Il workflow
`.github/workflows/ios.yml` la compila su un Mac di GitHub e la prova nei simulatori.

### Architettura

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/modules.it.dark.svg">
    <img src="docs/images/modules.it.svg" width="680" alt="I moduli. Nella pagina: editor.js, store.js, phone.js, maps.js. Chiedono al nucleo, che non ha pagina né rete: report.js, review.js e method.js chiedono a engine.js, che calcola il valore. L’assistente e il server MCP usano gli stessi strumenti, aitools.js.">
  </picture>
</p>

Altri dettagli, in inglese: [docs/architecture.md](docs/architecture.md).

### Le cartelle del repository

| Cartella | Contenuto |
|---|---|
| `src/` | L'app: modello HTML, stili, moduli JavaScript, testi dell'interfaccia e del report in 17 lingue |
| `tests/`, `e2e/` | Prove unitarie (Node.js) e prove complete (Chrome o Edge, playwright-core) |
| `desktop/` | Valesta per Windows (Electron) |
| `native/` | Valesta per Android, e per iPhone e iPad (Capacitor) |
| `mcp/` | Il server MCP, per i programmi IA che lo possono usare |
| `docs/` | Metodo di valutazione, guida all'IA, regole grafiche e altri documenti |
| `tools/` | Strumenti di sviluppo: caratteri, articolo, schermate |
| `brand/` | Loghi e icone (non sotto AGPL-3.0, vedi [brand/README.md](brand/README.md)) |
| `LICENSES/` | Testi delle licenze dei componenti di terzi |

## Aiuto e commenti

- **Commenti**: menu ⋯ → **Aiuto** → **Invia feedback**. Copia il testo, o apri una segnalazione pubblica su GitHub. L'app non
  invia niente da sola.
- **Sostieni il progetto**: una stella su GitHub aiuta. L'app lo chiede di rado e solo dopo un uso reale: vedi
  [docs/support-and-feedback.it.md](docs/support-and-feedback.it.md).
- **Problemi di sicurezza**: segnalali in privato, come spiega [SECURITY.it.md](SECURITY.it.md).

## Documentazione

| Documento | Contenuto |
|---|---|
| [docs/methodology/](docs/methodology/README.it.md) | Il metodo di valutazione, le sue fonti e le schede dei paesi |
| [docs/ai/](docs/ai/README.it.md) | L'IA in Valesta: i tre modi, passo per passo |
| [docs/architecture.md](docs/architecture.md) | Moduli, compilazione, piattaforme e flussi dei dati (in inglese) |
| [docs/design-system.md](docs/design-system.md) | Colori, caratteri, componenti e disposizione dell'interfaccia (in inglese) |
| [docs/motion-guidelines.md](docs/motion-guidelines.md) | Il movimento dell'interfaccia (in inglese) |
| [docs/support-and-feedback.it.md](docs/support-and-feedback.it.md) | Aiuto, invito a sostenere il progetto e modulo dei commenti |
| [mcp/README.md](mcp/README.md) | Il server MCP: opzioni, strumenti e sicurezza (in inglese) |
| [CHANGELOG.it.md](CHANGELOG.it.md) | Le novità di ogni versione |

## Contribuire

Accettiamo contributi con il [Contributor License Agreement](CLA.md). Leggi prima [CONTRIBUTING.md](CONTRIBUTING.md) e il
[codice di condotta](CODE_OF_CONDUCT.md), in inglese.

## Licenza

Valesta è software libero: puoi ridistribuirlo e modificarlo secondo la GNU Affero General Public License pubblicata dalla Free
Software Foundation, versione 3 o, a tua scelta, una versione successiva.

I nomi «Domestone» e «Valesta» e i loro loghi non sono concessi in licenza con la AGPL-3.0. Come condizione aggiuntiva prevista
dalla sezione 7(e) della AGPL-3.0, Domestone S.r.l. non concede diritti sui suoi marchi. Restano di proprietà di Domestone S.r.l.

I contributi sono accettati solo con il Contributor License Agreement (CLA) del progetto, che dà a Domestone S.r.l. il diritto di
usare, mantenere, distribuire e concedere con altre licenze i contributi nelle versioni future.

Vedi [LICENSE](LICENSE), [NOTICE](NOTICE) (componenti di terzi; i testi delle loro licenze sono in [LICENSES/](LICENSES)),
[CLA.md](CLA.md) e [TRADEMARK_POLICY.md](TRADEMARK_POLICY.md). Questi testi sono in inglese, e fa fede l'inglese.

Copyright (C) 2026 Domestone S.r.l.
