# Aiuto, segnalazioni e sostegno al progetto

English: [support-and-feedback.md](support-and-feedback.md)

## Chiedi aiuto

1. Leggi la guida che ti serve: [primi passi](../README.it.md), [IA](ai/README.it.md), [metodo](methodology/README.it.md).
2. In Valesta apri il menu ⋯ → **Aiuto** → **Invia feedback**. Scrivi che cosa stavi facendo e che cosa è successo. Se
   vuoi, il modulo aggiunge la versione dell'app e il tuo dispositivo.
3. Copia il testo, oppure apri una segnalazione pubblica su [GitHub](https://github.com/domestone-ai/Valesta/issues). Su
   GitHub serve un account gratuito.

Se Valesta non si apre, scrivi tu la segnalazione su GitHub. Indica il dispositivo, il suo sistema e la versione di Valesta.

**Una segnalazione è pubblica.** Non scrivere nomi, indirizzi o altri dati di clienti, e controlla le immagini dello
schermo. Per un problema di sicurezza non aprire una segnalazione: usa la via privata di [SECURITY.it.md](../SECURITY.it.md).

Il resto di questa pagina spiega come funzionano il modulo e l'invito a sostenere il progetto.

## L'invito e il modulo

Valesta può chiedere, di rado e con discrezione, di sostenere il progetto su GitHub, e offre un breve modulo per le
segnalazioni. Tutti e due sono facoltativi: non sbloccano niente, non fermano mai una valutazione o un'esportazione, e
l'app funziona allo stesso modo che tu risponda o no. Il codice è in `src/js/support.js`, i testi sono nei pacchetti
dell'interfaccia, le prove in `tests/support.test.js` e `e2e/support.e2e.test.js`.

## Dove si trovano

- **Menu Aiuto** (⋯ → Aiuto): «Sostieni il progetto» e «Invia feedback», sempre disponibili.
- **Scheda in fondo al passo Consegna**, che compare da sola soltanto con le regole qui sotto. Fa parte della pagina, non
  è una finestra: non prende il cursore, i lettori di schermo non la annunciano e non copre niente.

«Sostieni il progetto» apre una piccola finestra: un collegamento al repository, «Invia feedback», il suggerimento di
scegliere «Star» in alto nella pagina e l'interruttore «Mostra occasionalmente inviti a sostenere il progetto».

## Quando può comparire la scheda

Devono essere vere tutte queste condizioni:

1. Su questo dispositivo sono riuscite **due esportazioni del report** (più avanti è scritto che cosa conta).
2. L'app è stata aperta in **due giorni diversi**, secondo il fuso orario del dispositivo. Ricaricarla nello stesso giorno
   non aggiunge un giorno.
3. L'invito automatico **non è spento** («Non mostrare più», o l'interruttore della finestra).
4. **GitHub non è stato aperto** da qui (dalla scheda o dalla finestra).
5. È **finita l'attesa** dopo l'ultimo invito, «Non ora», la chiusura della scheda o il modulo.
6. Un'esportazione del report **è appena finita, in questa sessione** dell'app: la scheda compare nel passo Consegna al
   primo momento adatto.

Il primo avvio non basta mai, perché è un solo giorno d'uso.

### Che cosa conta come esportazione riuscita

Il punto in cui la piattaforma dice davvero che è riuscita:

| Esportazione | Conta quando |
|---|---|
| Rapporto HTML e fascicolo digitale (ZIP), nel browser | il file è stato creato senza errori e passato al browser per lo scaricamento. Il browser non dice se poi è stato salvato: non è la prova che il file sia sul disco. |
| Gli stessi, nell'app per Windows | il file è sul disco; se chiudi la finestra «Salva con nome» non conta. |
| Gli stessi, nelle app per Android e iOS | il file è salvato, o la finestra di condivisione del sistema è arrivata in fondo; se annulli non conta. |
| Condividi (Web Share API) | la condivisione è arrivata in fondo; se la annulli non conta. |
| PDF, nell'app per Windows | l'app ha scritto il file. |
| PDF, nell'app per Android | il file è salvato, o la finestra di condivisione del sistema è arrivata in fondo; se annulli non conta. |
| PDF, nel browser e nell'app per iOS | **mai**: non dicono se il PDF è stato creato o se la finestra è stata chiusa. |
| File della valutazione (JSON), formato Standard, profilo dell'agenzia | mai: non sono esportazioni del report. |

Un'esportazione fallita, con un errore mentre crea il file, non conta.

### Un momento adatto

La scheda aspetta il prossimo evento dell'app (la fine di un'esportazione, una finestra che si chiude, il passo Consegna
che torna sullo schermo) se è vera una di queste cose: la pagina è nascosta o senza rete; è aperta una finestra, il menu,
la ricerca dei comandi, un elenco o un messaggio; è in corso una stampa; un campo ha il cursore, cioè stai scrivendo; c'è
stato un errore nell'ultimo minuto. Dopo un'esportazione aspetta che il suo messaggio sia sparito (4,2 s). Se il momento
adatto non arriva, in questa sessione non compare.

## Azioni e attese

| Azione | Effetto sull'invito automatico |
|---|---|
| Hai visto la scheda (almeno metà sullo schermo) | non torna in questa sessione; la prossima aspetta **90 giorni** |
| «Non ora» o il pulsante che chiude la scheda | aspetta 90 giorni |
| «Non mostrare più» | spento su questo dispositivo, finché non riaccendi l'interruttore |
| «Apri GitHub» (scheda o finestra) | nessun altro invito automatico su questo dispositivo. Niente registra una stella: aprire la pagina non vuol dire darla, e Valesta non lo chiede e non lo controlla. |
| «Invia feedback» (scheda, finestra o menu) | aspetta 90 giorni, che tu mandi qualcosa o no |
| Scheda ignorata (lasci il passo) | se l'hai vista: non torna in questa sessione, e aspetta 90 giorni; se non è mai arrivata sullo schermo, può comparire di nuovo nel passo Consegna della stessa sessione |

Le voci del menu Aiuto restano sempre disponibili. Gli aggiornamenti dell'app conservano le preferenze.

## Dati conservati sul dispositivo

Una sola voce nel `localStorage` del browser, con la chiave `valesta-support`, separata dalle valutazioni (IndexedDB),
dai file esportati, dallo schema della valutazione e dai dati dei clienti:

```json
{ "v": 1, "exports": 2, "days": 2, "lastDay": "2026-11-25", "shown": "2026-11-25", "until": "2027-02-23", "off": false, "gh": false }
```

| Campo | Significato |
|---|---|
| `v` | versione di questo formato |
| `exports` | esportazioni riuscite, contate solo fino a 2 |
| `days` | giorni d'uso diversi, contati solo fino a 2 |
| `lastDay` | ultimo giorno contato |
| `shown` | giorno in cui la scheda è stata vista l'ultima volta |
| `until` | primo giorno in cui può comparire un altro invito |
| `off` | invito automatico spento |
| `gh` | GitHub aperto da qui |

Nessuno storico delle attività, nessun identificativo, nessun orario. **Nessuna telemetria**: niente di tutto questo, e
niente sull'uso dell'app, viene mandato a Domestone o ad altri. La preferenza non passa da un dispositivo o da un browser
all'altro, e la finestra lo dice.

Se la memoria del browser non si può usare (bloccata, navigazione privata, piena), l'invito automatico resta spento e la
finestra dice che la preferenza non si può salvare. L'app non sovrascrive mai dati rovinati, inattesi o di una versione
più nuova: anche questi tengono spento l'invito, finché una scelta esplicita (l'interruttore, «Non mostrare più»,
l'apertura di GitHub) non li sostituisce con dati validi. Le schede del browser condividono i dati e li rileggono prima
di ogni decisione: una scheda vista in una non compare in un'altra.

## Il modulo delle segnalazioni

- **Campi**: tipo (problema tecnico, difficoltà d'uso, proposta di miglioramento, dubbio su un calcolo o un metodo, altro;
  obbligatorio), che cosa stavi cercando di fare (facoltativo), che cosa è successo o che cosa manca (obbligatorio).
  Nessun voto, nessun NPS.
- **Prima di condividere**, il modulo ti avvisa di non includere indirizzi, dati dei clienti, documenti riservati o
  credenziali, e di controllare gli screenshot. Valesta non fa screenshot e non allega niente: né la valutazione, né il
  report, indirizzi, valori, nomi, contatti, documenti, conversazioni con l'IA, registri, contenuti della pagina o URL.
- **Dati tecnici**, mostrati per intero e tolti con una spunta (proposti già accesi per i problemi tecnici e le
  difficoltà d'uso): versione e compilazione, piattaforma (web o app, browser e versione principale, sistema operativo:
  non la stringa completa del browser), lingua dell'app, sezione (il nome del passo, per esempio `deliver`). Il testo
  esatto è in «Testo che verrà condiviso».
- **Tastiera e lettori di schermo**: il cursore parte dal primo campo e torna dove hai aperto il modulo; gli errori sono
  accanto ai loro campi (`aria-invalid`, `aria-describedby`) e il primo prende il cursore; Esc, il pulsante di chiusura e
  un clic fuori chiedono conferma prima di buttare un testo non ancora copiato o portato su GitHub; i risultati sono letti
  da una riga di stato discreta.

## Dove vanno le segnalazioni, e chi le vede

**Non c'è un canale privato** per le segnalazioni: nessun server, nessun indirizzo a cui l'app manda dati, nessuna e-mail.
Il modulo lo dice e offre due vie:

1. **Copia segnalazione**: il testo va negli appunti. Se la copia non riesce, il testo compare già selezionato e lo copi a
   mano; non si perde niente.
2. **Apri una segnalazione pubblica su GitHub**, dopo l'avviso «La segnalazione sarà pubblica e richiede un account
   GitHub.»: una nuova scheda con la segnalazione già scritta (titolo e testo). La apre solo quel clic, e il modulo dice
   che la segnalazione arriva solo quando la pubblichi su GitHub: non dice mai che è stata mandata. Un testo troppo lungo
   per un collegamento (oltre 7.000 caratteri dopo la codifica) non viene mai tagliato: il primo clic chiede di copiarlo,
   il successivo apre GitHub con il titolo e la richiesta di incollarlo.

Il modulo non chiede un indirizzo e-mail, quindi nessun indirizzo può finire in una segnalazione pubblica. **I problemi di
sicurezza** non passano dal modulo: c'è un collegamento alla segnalazione privata su GitHub, come dice
[SECURITY.it.md](../SECURITY.it.md), e l'avviso di non pubblicare i dettagli.

## Che cosa serve su GitHub

Quando le abbiamo controllate, il 23 dicembre 2026, queste impostazioni erano attive:

- **Il repository è pubblico.** Altrimenti «Apri GitHub» e i collegamenti alle segnalazioni portano a una pagina che non
  esiste.
- **Le segnalazioni (Issues) sono accese.** Se le spegni, metti `CHANNELS.issues` a `false` in `src/js/support.js`: il
  pulsante sparisce.
- **La segnalazione privata delle vulnerabilità è accesa** (Settings → Code security): SECURITY.it.md si basa su questa.

**Un canale privato per le segnalazioni** non esiste. Servirebbero un server di Domestone, un'informativa sulla privacy
per quel canale (titolare, scopo, conservazione, diritti), una modifica della Content-Security-Policy (`connect-src`) e un
campo e-mail mostrato solo con quel canale.

## Come spegnere l'invito

- **Chi usa Valesta**: «Non mostrare più» nella scheda, o l'interruttore in Aiuto → «Sostieni il progetto».
- **Una compilazione senza l'invito automatico** (per esempio con il marchio di un'altra azienda): `INVITE = false` in
  `src/js/support.js`. Il menu Aiuto resta.
