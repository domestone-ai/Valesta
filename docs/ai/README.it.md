# L'IA in Valesta

English: [README.md](README.md)

Questa guida spiega come usare l'intelligenza artificiale (IA) con Valesta.

L'IA è facoltativa: Valesta calcola il valore e fa il report anche senza. Se la vuoi, scegli tu quale. Ci sono due gruppi:

- **servizi IA in cloud** (es. Claude, ChatGPT, Gemini): il modello lavora sui server di un'azienda;
- **IA locale** (es. Qwen, DeepSeek, Glimmer): il modello lavora sul tuo computer.

I nomi in questa guida sono esempi, non consigli. Abbiamo controllato i prodotti delle altre aziende il 23 dicembre 2026. Le
aziende possono cambiare prodotti, piani e prezzi. Prima di iniziare, leggi le pagine in [Fonti](#10-fonti).

## Indice

1. [Che cosa fa l'IA](#1-che-cosa-fa-lia)
2. [Scegli il modo](#2-scegli-il-modo)
3. [Copia e incolla](#3-copia-e-incolla)
4. [L'assistente in Valesta con un servizio in cloud](#4-lassistente-in-valesta-con-un-servizio-in-cloud)
5. [L'assistente in Valesta con un'IA locale](#5-lassistente-in-valesta-con-unia-locale)
6. [Il tuo programma IA, collegato a Valesta](#6-il-tuo-programma-ia-collegato-a-valesta)
7. [Telefono e tablet](#7-telefono-e-tablet)
8. [Protezione dei dati](#8-protezione-dei-dati)
9. [Problemi e soluzioni](#9-problemi-e-soluzioni)
10. [Fonti](#10-fonti)

## 1. Che cosa fa l'IA

L'IA legge i dati che le dai: testi, documenti, foto e dettatura. Li mette nei campi della valutazione. Può fare queste cose:

- Scrivere nei campi i dati dell'immobile, del committente e del report.
- Aggiungere e cambiare i comparabili, i loro giudizi e gli ambienti dell'immobile.
- Calcolare la valutazione e fare il controllo di qualità.
- Scrivere i testi del report e migliorarli.
- Cercare sul web comparabili e statistiche di mercato, se la tua IA sa cercare sul web.
- Trovare la posizione dell'immobile e i servizi vicini, se accendi questi servizi esterni. In Spagna trova anche i dati del
  catasto.

Il controllo della valutazione resta a te:

- Ogni modifica dell'IA è una proposta. La accetti, la modifichi o la rifiuti in **Proposte dell'IA da rivedere**.
- I campi compilati dall'IA restano segnati finché non li confermi.
- La valutazione tiene un registro del lavoro dell'IA. Il report dice che hai usato l'IA, il nome del servizio e quanta parte
  del suo lavoro hai rivisto.
- L'IA non può confermare i dati di mercato: coefficiente di trattativa, trend temporale e valori delle pertinenze. Li devi
  confermare tu.
- L'IA non può cambiare i coefficienti e gli importi delle pertinenze che hai impostato tu per un comparabile.

> **ATTENZIONE:** Un'IA può sbagliare e può inventare dati. Controlla ogni proposta prima di accettarla. Della valutazione
> rispondi tu, non l'IA.

## 2. Scegli il modo

| | Copia e incolla | L'assistente in Valesta | Il tuo programma IA, collegato |
|---|---|---|---|
| **Che cos'è** | Dai un'istruzione a una chat e riporti qui la risposta | L'assistente lavora con te dentro Valesta | Il programma IA del tuo computer compila la valutazione aperta |
| **Con un servizio in cloud** | La chat che usi già, anche gratuita | La chiave del servizio | Il tuo account o il tuo abbonamento, quando il servizio lo permette |
| **Con un'IA locale** | La chat del tuo programma | Un programma sul tuo computer | Un programma che sa usare i server MCP |
| **Costo** | Niente in più della chat | Servizio in cloud: quello che usi. IA locale: niente | Il tuo abbonamento. IA locale: niente |
| **Computer** | Sì | Sì | Sì |
| **Telefono e tablet** | Sì | Con un servizio in cloud | No |
| **Come si fa** | [Sezione 3](#3-copia-e-incolla) | [Sezione 4](#4-lassistente-in-valesta-con-un-servizio-in-cloud) e [sezione 5](#5-lassistente-in-valesta-con-unia-locale) | [Sezione 6](#6-il-tuo-programma-ia-collegato-a-valesta) |

Se non sai quale scegliere, comincia con copia e incolla. Funziona con ogni chat e non installi niente.

## 3. Copia e incolla

1. Nella prima o nella seconda schermata del percorso breve, scegli **Prepara con la tua IA**. Lo trovi anche nel passo dei
   comparabili e nel pannello **IA**.
2. Scegli **Copia l'istruzione**. Su un telefono, **Condividi** passa l'istruzione all'app della chat.
3. Apri la tua chat e incolla l'istruzione.
4. Nella chat aggiungi quello che hai: la descrizione dell'immobile, gli annunci con prezzo e superficie, i documenti. Poi
   invia il messaggio.
5. Copia tutta la risposta della chat.
6. In Valesta scegli **Incolla**. Le parole attorno ai dati non danno fastidio.
7. Leggi **Ecco che cosa ho trovato**. Valesta mostra i dati, quelli che non ha usato e che cosa manca.
8. Scegli **Usa questi dati**. I dati entrano nella valutazione come proposte.
9. Controlla le proposte.

> **NOTA:** L'azienda della chat riceve quello che ci scrivi. Non scrivere nomi di persone.

## 4. L'assistente in Valesta con un servizio in cloud

### 4.1 Ottieni una chiave

L'assistente usa la chiave del servizio (chiave API). La chiave non è la stessa cosa dell'abbonamento alla chat: di solito paghi
quello che usi. Alcuni abbonamenti comprendono un credito mensile per la chiave. Leggi le pagine del tuo servizio in
[Fonti](#10-fonti).

| Servizio | Pagina della chiave | Sede dell'azienda |
|---|---|---|
| ChatGPT (OpenAI) | <https://platform.openai.com/api-keys> | Stati Uniti |
| Claude (Anthropic) | <https://platform.claude.com/settings/keys> | Stati Uniti |
| Gemini (Google) | <https://aistudio.google.com/apikey> | Stati Uniti |
| Groq | <https://console.groq.com/keys> | Stati Uniti |
| Mistral | <https://console.mistral.ai/api-keys> | Francia |
| OpenRouter | <https://openrouter.ai/settings/keys> | Stati Uniti |
| Altri servizi con un indirizzo compatibile con OpenAI | Le pagine del servizio | Le pagine del servizio |

1. Apri la pagina del servizio.
2. Accedi, o crea un account.
3. Se il servizio lo chiede, aggiungi un metodo di pagamento o compra del credito.
4. Crea una chiave nuova e copiala.

> **ATTENZIONE:** Non dare la tua chiave ad altri. Chi ce l'ha può usare il tuo account, e paghi tu.

> **NOTA:** Con una chiave gratuita, alcuni servizi usano i contenuti per migliorare i loro prodotti. Leggi le condizioni del
> servizio prima di inviare i dati di un cliente.

### 4.2 Collega il servizio

1. In Valesta scegli **IA** in cima alla finestra. Poi scegli **Collega un'IA**.
2. In **Servizi IA in cloud** scegli il servizio. Se non è nell'elenco, scegli **Altro servizio, con il suo indirizzo**. Poi
   scegli o scrivi il suo indirizzo.
3. Incolla la chiave in **Chiave API**. **Ottieni una chiave ↗** apre la pagina della sezione 4.1.
4. Scegli **Prova la connessione**. Valesta legge i modelli che il servizio ha in quel momento. La prova non invia dati della
   valutazione.
5. Se Valesta chiede un modello, scegline uno. Il modello deve saper usare gli strumenti (tool calls).
6. Scegli **OK**.
7. Scrivi il primo messaggio e invialo. Valesta ti dice quali dati riceve il servizio.
8. Leggi il testo. Se sei d'accordo, scegli **Acconsento e invia**.

| Impostazione | Che cosa fa | Predefinita |
|---|---|---|
| **Ricorda la chiave su questo dispositivo** | Conserva la chiave sul dispositivo. La chiave non è cifrata. Se l'impostazione è spenta, Valesta dimentica la chiave quando la chiudi. | Spenta |
| **Non inviare il nome del committente e i recapiti dell'agenzia** | Toglie questi dati dalla valutazione che il servizio riceve, anche dai suoi testi. Non cambia i tuoi messaggi e i tuoi file. | Accesa |
| **Profondità di ragionamento**, in **Altre opzioni** | **Rapida**, **Equilibrata** o **Approfondita**. Un livello più profondo chiede più tempo e costa di più. Non tutti i servizi ce l'hanno. | **Equilibrata** |
| **Ricerca web (comparabili, statistiche)**, in **Altre opzioni** | Permette all'assistente di cercare sul web attraverso il servizio. Non tutti i servizi ce l'hanno. | Accesa |
| **Servizi geografici pubblici per l'assistente**, in **Altre opzioni** | Invia le coordinate dell'immobile a OpenStreetMap Overpass, attraverso Private.coffee (Austria). Invia il riferimento catastale o le coordinate al Catasto spagnolo. Questi servizi ricevono anche il tuo indirizzo IP. | Spenta |

Ogni indirizzo ha la sua chiave e il suo modello: la chiave di un servizio non va mai a un altro. Valesta non scrive mai una
chiave nel file di una valutazione.

### 4.3 Usa l'assistente

1. Scrivi la richiesta nel campo del messaggio.
2. Per dettarla, scegli il microfono (**Dettatura vocale**). In un browser, la prima volta Valesta chiede chi scrive quello che
   dici: il browser o il tuo sistema. Alcuni browser inviano l'audio a un servizio online di chi li fa (Google per Chrome,
   Microsoft per Edge, Apple per Safari). Valesta non riceve l'audio.
3. Per allegare file, scegli la graffetta. Puoi anche incollare i file nel campo del messaggio.
4. Scegli **Invia**.
5. Leggi la risposta dell'assistente.
6. Controlla le proposte in **Proposte dell'IA da rivedere**. Per ognuna scegli **Accetta**, **Modifica** o **Rifiuta**. Per
   accettarle tutte, scegli **Accetta tutte**.

I pulsanti delle richieste rapide sono: **Compila dai documenti**, **Trova comparabili**, **Servizi e catasto**, **Rivedi il
report**, **Migliora i testi** e **Spiega il risultato**.

| File | Limite | Che cosa fa Valesta |
|---|---|---|
| PDF | 25 MB | Invia il file. Lo sanno leggere solo i servizi ChatGPT, Claude e Gemini: per gli altri allega un file Word o incolla il testo. |
| Immagini (JPEG, PNG, WebP, GIF) | Nessun limite | Riduce ogni immagine (1600 pixel) prima di inviarla. Il modello deve saper leggere le immagini. |
| Word (`.docx`) | 150.000 caratteri | Legge il testo sul tuo dispositivo. Invia solo il testo. |
| Testo (`.txt`, `.md`, `.csv`, `.tsv`, `.json`, `.xml`, `.html`, `.htm`, `.eml`) | 150.000 caratteri | Invia il testo. |

### 4.4 Le foto e lo stato dell'immobile

Nelle foto l'assistente può vedere: le finiture, la cucina, i bagni, i pavimenti, le finestre, i segni di umidità e la
manutenzione generale. Dalle foto può proporre dei giudizi, per esempio per il fattore **Stato di conservazione e finiture**.
L'assistente non può vedere:

- gli impianti nei muri, e se sono a norma;
- i difetti strutturali;
- i lavori fatti senza permesso.

La luce, i mobili e l'inquadratura di una foto possono ingannare.

> **ATTENZIONE:** Non usare le foto come unica fonte sullo stato dell'immobile. Fai un sopralluogo.

## 5. L'assistente in Valesta con un'IA locale

Un'IA locale è un programma sul tuo computer con un modello che scarichi. Non c'è una chiave, usarla non costa niente e i dati
non escono dal computer. Il computer deve avere molta memoria: più della dimensione del modello.

### 5.1 Prepara il programma

**LM Studio**

1. Installa LM Studio da <https://lmstudio.ai>.
2. Scarica un modello che sa usare gli strumenti. LM Studio mostra un martello accanto al suo nome.
3. Carica il modello con una lunghezza del contesto di almeno 16.000 token.
4. Nella scheda **Developer** accendi **Start server**. Nelle impostazioni del server accendi **Enable CORS**.

**Ollama**

1. Installa Ollama da <https://ollama.com>.
2. Scarica un modello che sa usare gli strumenti. Li mostra la pagina <https://ollama.com/search?c=tools>. Il comando è
   `ollama pull` seguito dal nome del modello.
3. Assicurati che Ollama sia aperto. La lunghezza del contesto non la imposti tu: Valesta chiede quella che serve alla
   valutazione.

**Un altro programma**

Usa un programma con un indirizzo compatibile con OpenAI, per esempio `http://localhost:8080/v1`. Trovi l'indirizzo nelle
impostazioni del programma, vicino alle parole «server» o «API».

### 5.2 Collegalo

1. In Valesta scegli **IA** in cima alla finestra. Poi scegli **Collega un'IA**.
2. In **IA locale** scegli il programma.
3. Valesta trova il programma e i suoi modelli. Se non li trova, ti dice che cosa fare.
4. Scegli un modello. Poi scegli **OK**.

| Dove usi Valesta | IA locale |
|---|---|
| Valesta per Windows | Sì. È il modo più diretto. |
| App web in Chrome, Edge o Firefox | Sì. Se il browser chiede il permesso di collegarsi alla rete locale, concedilo. Anche Ollama deve accettare l'app web: vedi sotto. |
| App web in Safari | No. In Safari una pagina web non può usare un programma del computer. Usa Chrome, Edge o Firefox. |
| Il file `Valesta.html` in un browser | Con LM Studio. Ollama non accetta una pagina aperta da un file. |
| Telefono e tablet | No |

**Ollama e l'app web.** Ollama accetta solo le pagine che permetti tu. Esegui il comando del tuo sistema. Poi chiudi Ollama e
riaprilo.

| Sistema | Comando |
|---|---|
| Windows | `setx OLLAMA_ORIGINS "https://domestone-ai.github.io"` |
| macOS | `launchctl setenv OLLAMA_ORIGINS "https://domestone-ai.github.io"`. Ripetilo quando riaccendi il computer. |
| Linux | `OLLAMA_ORIGINS="https://domestone-ai.github.io" ollama serve` |

Il comando sostituisce il valore di prima. Se avevi già permesso altri indirizzi, scrivili tutti, separati da una virgola.

> **ATTENZIONE:** Non scrivere `*` come valore. Con `*` ogni pagina web che apri può usare Ollama.

### 5.3 Che cosa cambia

- L'assistente non sa leggere i PDF. Allega un file Word, o incolla il testo nel messaggio.
- L'assistente legge le foto solo con un modello che sa leggere le immagini.
- Non c'è la ricerca sul web.
- I modelli piccoli sbagliano di più. Controlla ogni proposta con più attenzione.

## 6. Il tuo programma IA, collegato a Valesta

Il Model Context Protocol (MCP) collega un programma IA a degli strumenti. Il server MCP di Valesta è un piccolo programma sul
tuo computer. Dà gli strumenti della valutazione a un programma IA dello stesso computer. Così puoi usare l'account che hai già,
o un'IA locale, senza una chiave. Il server accetta collegamenti solo dal tuo computer.

### 6.1 I programmi

| Programma | Che cosa ti serve | Dove aggiungi il server |
|---|---|---|
| Antigravity (Google) | Un account Google | **Plugins** › **Installed** › **MCP Servers** › **Copy Config File Path**: il file `mcp_config.json` |
| ChatGPT per computer (OpenAI) | Un account ChatGPT | **Settings** › **MCP servers** › **Add server** |
| Claude per computer (Anthropic) | Un account Claude | **Settings** › **Developer** › **Edit Config**: il file `claude_desktop_config.json` |
| LM Studio (IA locale) | Un modello sul tuo computer | **Program** › **Install** › **Edit mcp.json** |

Funzionano anche altri programmi che sanno avviare un server MCP locale, per esempio Claude Code, Codex CLI, Kimi Code CLI, Qwen
Code e VS Code. Vedi la [sezione 6.3](#63-aggiungi-il-server-al-programma).

> **NOTA:** I piani, i limiti e i paesi di questi programmi possono cambiare. Leggi le condizioni attuali prima di iniziare.

La chat in una pagina web e le app IA per il telefono non possono usare il server, perché non lavorano sul tuo computer. Con
loro usa [copia e incolla](#3-copia-e-incolla).

> **ATTENZIONE:** Non rendere il server MCP raggiungibile da internet, per esempio con un tunnel. Se lo fai, altre persone
> possono leggere e cambiare le tue valutazioni.

### 6.2 Prepara il server

Ti servono un computer con Windows, macOS o Linux, e Node.js 20 o più recente da <https://nodejs.org>.

1. Scarica `Valesta-MCP-1.2.0.zip` dall'[ultima versione](https://github.com/domestone-ai/Valesta/releases/latest).
2. Estrai il file in una posizione stabile, per esempio `C:\Valesta`.
3. Assicurati che la cartella contenga le cartelle `mcp` e `Web`.

Puoi anche creare il server dal codice sorgente: `python -I build.py` crea la cartella `dist`, con dentro `mcp` e `Web`.

Il server scrive le valutazioni nella cartella `Projects` e i report nella cartella `Reports`, accanto alla cartella `mcp`.

### 6.3 Aggiungi il server al programma

Negli esempi `C:/Valesta` è la cartella della sezione 6.2. Se la tua è diversa, cambia il testo.

**Con un file.** Antigravity, Claude per computer e LM Studio, e anche Kimi Code CLI (`~/.kimi-code/mcp.json`) e Qwen Code
(`~/.qwen/settings.json`), leggono questo testo nel loro file:

```json
{
  "mcpServers": {
    "valesta": { "command": "node", "args": ["C:/Valesta/mcp/valesta-mcp.js", "--http"] }
  }
}
```

Se il file ha già la sezione `mcpServers`, aggiungi solo la voce `valesta`.

**Con una finestra.** In ChatGPT per computer scegli **Add server**. Scrivi il nome `valesta` e scegli **STDIO**. Il comando è
`node`. Gli argomenti sono `C:/Valesta/mcp/valesta-mcp.js` e `--http`. Salva il server e scegli **Restart**. In VS Code il
comando **MCP: Add Server** chiede gli stessi dati.

**Con un comando.** In un terminale:

```text
agy mcp add valesta -- node C:/Valesta/mcp/valesta-mcp.js --http
claude mcp add valesta -s user -- node C:/Valesta/mcp/valesta-mcp.js --http
codex mcp add valesta -- node C:/Valesta/mcp/valesta-mcp.js --http
```

La prima riga è per Antigravity CLI, la seconda per Claude Code, la terza per Codex CLI. Codex CLI e ChatGPT per computer usano
le stesse impostazioni.

### 6.4 Usa il server

1. Chiudi del tutto il programma IA e riaprilo.
2. Assicurati che il programma mostri gli strumenti di Valesta. In un programma a riga di comando scrivi `/mcp`.
3. Chiedi all'IA di aprire l'app web di Valesta. Oppure apri `http://127.0.0.1:8790` nel tuo browser.
4. Assicurati che Valesta mostri **Collegato al server MCP: le modifiche dell'assistente esterno compaiono qui**.
5. Scrivi la richiesta nel programma IA. Allega lì i documenti e le foto.
6. In Valesta controlla le modifiche. Valesta le mostra come un'unica proposta con il nome del programma IA. Accetta o rifiuta
   ogni modifica.

Esempi di richieste:

- «Inizia una nuova valutazione di un appartamento a Modena, in Italia.»
- «Leggi l'atto allegato e compila i dati dell'immobile.»
- «Calcola la valutazione e fai il controllo di qualità.»
- «Esporta il report in PDF, in italiano.»

Il tuo programma IA può chiederti il permesso prima di usare uno strumento. Valesta dice al programma quali strumenti leggono
soltanto, e quali tolgono qualcosa o ci scrivono sopra. Il modo per permettere sempre uno strumento è nelle impostazioni del
programma.

Puoi scrivere in Valesta mentre l'IA lavora: se tu e l'IA cambiate lo stesso campo, resta il tuo valore. Se non hai rivisto
nessuna delle proposte, il report si dichiara una bozza.

Il server salva la valutazione dopo ogni modifica. Quando riapri il programma IA, il server apre la valutazione che hai usato per
ultima. Se hai lavorato nell'app web mentre il programma IA era chiuso, Valesta unisce il tuo lavoro e quello dell'IA.

Per usare una valutazione che hai già, per esempio dopo un sopralluogo:

1. In Valesta apri la valutazione e scegli **Salva**. Valesta crea un file (`.json`) con dentro le foto.
2. Copia il file nella cartella `Projects` del server.
3. Nel programma IA scrivi «Apri il progetto» e il nome del file.

[Il server MCP](../../mcp/README.md) descrive le opzioni, gli strumenti e la sicurezza (in inglese).

## 7. Telefono e tablet

- **Copia e incolla** funziona. **Condividi** passa l'istruzione all'app della chat.
- **L'assistente** funziona con un servizio in cloud. Un'IA locale lavora solo su un computer.
- **Il tuo programma IA, collegato** non funziona su un telefono o su un tablet.
- Per dettare usa il microfono della tastiera. Per fare foto usa il sopralluogo di Valesta, o la graffetta nell'assistente.

Durante il sopralluogo fai le foto e le misure con il telefono. Quando lo colleghi a Valesta per Windows, arrivano nella
valutazione sul computer, e lì puoi usare tutti i modi di questa guida.

## 8. Protezione dei dati

- Valesta tiene le valutazioni sul tuo dispositivo. Domestone non riceve dati.
- Prima del primo messaggio a un servizio in cloud, Valesta ti dice il nome del servizio, il paese in cui ha sede e i dati che
  riceve, e chiede il tuo consenso. Puoi revocarlo nel menu **⋯**, in **Privacy e servizi esterni**.
- L'assistente invia dati solo quando lo usi. Se un servizio può conservare i messaggi, Valesta gli chiede di non farlo. Il
  contratto del servizio dice come usa i dati e per quanto tempo li tiene.
- Il nome del committente e i recapiti dell'agenzia restano sul tuo dispositivo, se non decidi diversamente o non li scrivi in
  un messaggio.
- Con un programma IA collegato, l'azienda del programma riceve i tuoi messaggi, i tuoi file e i dati che gli strumenti gli
  danno. Il server non dà le foto della valutazione, il nome del committente e i recapiti dell'agenzia.
- Con un'IA locale nessun dato va ad altre aziende.
- Se l'azienda del servizio è fuori dallo Spazio economico europeo, controlla nel contratto le garanzie sui dati. Dillo ai tuoi
  clienti.
- Non inviare dati personali che alla valutazione non servono.

## 9. Problemi e soluzioni

| Problema | Soluzione |
|---|---|
| Il servizio non riconosce la chiave. | Copia di nuovo la chiave, tutta intera. |
| La chiave non ha credito. | L'abbonamento alla chat non copre la chiave. Controlla il credito sul sito del servizio. |
| Il servizio è occupato, o hai raggiunto un limite. | Aspetta un minuto e riprova. |
| La conversazione è troppo lunga per il modello. | Inizia una nuova conversazione. |
| Il modello non sa usare gli strumenti di Valesta. | Scegli un altro modello nelle impostazioni dell'assistente. |
| Il programma locale non risponde. | Apri il programma. In LM Studio accendi **Start server**. In un browser concedi il collegamento alla rete locale. |
| Il programma locale è aperto, ma non accetta la pagina. | Per LM Studio accendi **Enable CORS**. Per Ollama esegui il comando della [sezione 5.2](#52-collegalo). |
| Il modello ha poco spazio per il testo. | Nelle impostazioni del programma locale metti la lunghezza del contesto ad almeno 16.000 token. Carica di nuovo il modello. |
| Il microfono non scrive quello che dici. | In Windows premi Windows + H. Su un Mac scegli **Modifica** › **Avvia Dettatura**. Su un telefono usa il microfono della tastiera. |
| Vuoi cambiare chi scrive quello che detti. | Apri il menu **⋯**, poi **Privacy e servizi esterni**. In **Dettatura vocale** cambia la scelta. |
| Valesta mostra **File troppo grande**. | Il PDF supera i 25 MB, o il testo ha più di 150.000 caratteri. Dividi il file. |
| Valesta mostra **Non riesco a leggere**. | Allega un PDF, un'immagine, un file Word (`.docx`) o un file di testo. |
| La chat risponde senza i dati per Valesta. | Scrivi nella chat «rispondi solo con il blocco JSON». Copia la nuova risposta. |
| Il programma IA non mostra gli strumenti di Valesta. | Controlla il percorso di `valesta-mcp.js`. Esegui `node --version`. Chiudi del tutto il programma e riaprilo. |
| `http://127.0.0.1:8790` non mostra la valutazione del programma IA. | È aperto un secondo programma IA, o un altro programma usa la porta 8790. Allora il server usa la prima porta libera, da 8791 a 8799. Chiedi all'IA di aprire l'app web di Valesta. |

## 10. Fonti

Abbiamo controllato queste pagine il 23 dicembre 2026. Sono in inglese.

- Anthropic: [perché l'uso della Claude API si paga a parte](https://support.claude.com/en/articles/9876003-why-is-claude-api-usage-billed-separately-from-my-paid-claude-plan),
  [crediti API dei piani](https://platform.claude.com/docs/en/about-claude/api-credits-for-subscribers),
  [server MCP locali in Claude per computer](https://support.claude.com/en/articles/10949351-getting-started-with-local-mcp-servers-on-claude-desktop),
  [MCP in Claude Code](https://code.claude.com/docs/en/mcp)
- Google: [piani Google AI e crediti API](https://aistudio.google.com/docs/google-ai-plans),
  [condizioni della Gemini API](https://aistudio.google.com/docs/terms), [Antigravity: MCP](https://antigravity.google/docs/mcp),
  [Antigravity: account e paesi](https://antigravity.google/docs/faq),
  [permesso per la rete locale in Chrome](https://developer.chrome.com/blog/local-network-access)
- LM Studio: [uso degli strumenti](https://lmstudio.ai/docs/developer/openai-compat/tools),
  [impostazioni del server](https://lmstudio.ai/docs/developer/core/server/settings), [MCP](https://lmstudio.ai/docs/app/mcp)
- Microsoft: [server MCP in VS Code](https://code.visualstudio.com/docs/agent-customization/mcp-servers)
- Moonshot AI: [MCP in Kimi Code CLI](https://moonshotai.github.io/kimi-code/en/customization/mcp)
- Ollama: [pagine web che possono usare Ollama](https://docs.ollama.com/faq#how-can-i-allow-additional-web-origins-to-access-ollama),
  [modelli che sanno usare gli strumenti](https://ollama.com/search?c=tools)
- OpenAI: [fatturazione di ChatGPT e dell'API](https://help.openai.com/en/articles/9039756-managing-billing-for-chatgpt-and-the-api-platform),
  [crediti API dei piani](https://developers.openai.com/api/docs/guides/chatgpt-api-credits),
  [MCP in ChatGPT per computer e in Codex](https://learn.chatgpt.com/docs/extend/mcp)
- Qwen: [MCP in Qwen Code](https://qwenlm.github.io/qwen-code-docs/en/users/features/mcp/)
- Valesta: [il server MCP](../../mcp/README.md), [Dati e privacy](../../README.it.md#dati-e-privacy)
