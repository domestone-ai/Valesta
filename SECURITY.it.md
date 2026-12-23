# Sicurezza

English: [SECURITY.md](SECURITY.md)

## Segnala una vulnerabilità

Non aprire una segnalazione pubblica per un problema di sicurezza.

Segnalalo in privato su GitHub: apri la scheda **Security** di questo repository e scegli **Report a vulnerability**.

Scrivi:

- la versione o il commit in cui c'è il problema;
- che cosa può fare chi lo sfrutta;
- i passi per riprodurlo;
- una correzione possibile, se ne hai una.

## Versioni seguite

Pubblichiamo le correzioni di sicurezza solo per l'ultima versione.

## Che cosa riguarda

**È compreso** il codice di questo repository:

- la web app (file unico e app web da installare), la sua pagina di installazione (`src/install`) e la sua informativa sulla
  privacy (`src/privacy`);
- Valesta per Windows (`desktop/`), con il piccolo server per il telefono;
- il collegamento tra telefono e computer (`src/js/link.js`, `wire.js`, `sealed.js`, `gcm.js`);
- Valesta per Android (`native/android`) e per iPhone e iPad (`native/ios`);
- il server MCP (`mcp/`);
- gli strumenti di compilazione.

**Non sono compresi**:

- i servizi di altri a cui l'app si può collegare, per esempio servizi IA, mappe e registri pubblici;
- le installazioni modificate da altri;
- un dispositivo già in mano a chi attacca.

Fai le prove solo sui tuoi dispositivi e con dati inventati.

Questi documenti, in inglese, descrivono le protezioni e aiutano a trovare ciò che non è come dovrebbe:

- [Architettura](docs/architecture.md): Content-Security-Policy, app per Windows, collegamento tra telefono e computer, servizi esterni;
- [Server MCP](mcp/README.md#live-sync-and-security): che cosa può leggere e scrivere un programma IA.

## Che cosa succede dopo

- Confermiamo di aver ricevuto la segnalazione entro 5 giorni lavorativi.
- La valutiamo. Se il problema è confermato, programmiamo una correzione e ti teniamo al corrente.
- Divulgazione coordinata: quando la correzione è disponibile pubblichiamo un avviso. Se vuoi, citiamo il tuo nome.

## Dati personali

Non mettere mai dati personali veri, documenti di clienti, chiavi API o credenziali nelle segnalazioni o nei file di prova.
