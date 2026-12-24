# Architecture

This document describes the structure of Valesta: the modules, the build, the platforms and the data flows. Read it
before you change the structure of the code.

## Overview

Valesta is one web app in plain JavaScript. It has no framework and no runtime dependency. `build.py` puts the
sources into one HTML file. The Windows app and the Android app contain this app. The MCP server uses the same
calculation modules in Node.js. A page of its own, in 17 languages, installs Valesta on each device.

```mermaid
flowchart LR
  subgraph Sources["Sources"]
    tpl[src/index.template.html]
    css[src/css/*.css]
    js[src/js/*.js<br/>lang packs]
    srv[mcp/valesta-mcp.js]
  end
  tpl & css & js --> build[build.py]
  srv --> build
  build --> single[dist/Valesta.html<br/>single-file app]
  build --> web[dist/Web<br/>web app, PWA,<br/>installation page]
  build --> mcp[dist/mcp<br/>MCP server]
  single --> desktop[desktop/<br/>Electron + NSIS]
  web --> native[native/<br/>Capacitor + Gradle]
  desktop --> exe[Valesta-Setup-1.1.0.exe<br/>Windows]
  native --> apk[Valesta-1.1.0.apk / .aab<br/>Android]
  mcp --> zip[Valesta-MCP-1.1.0.zip<br/>for the AI programs of a computer]
  web --> pages[GitHub Pages<br/>web app for Mac, iPhone, iPad and browsers]
```

## Design principles

- **One file, offline.** The app works from `file://` without a network. Fonts, icons and base maps for the demo are
  in the file.
- **Pure calculation.** The engine and the rules have no DOM and no network access. They run in the browser and in
  Node.js, with the same results. The unit tests run them in Node.js.
- **No runtime dependency.** The app uses no third-party JavaScript library. The development tools (ESLint,
  playwright-core), Electron and Capacitor are not part of the app code.
- **Strict Content-Security-Policy.** Only the inline scripts of the build run, by their SHA-256 hash. The build
  stops if a page has an inline event handler.
- **Privacy by default.** No data go to an outside service until the user turns that service on.
- **The valuer decides.** The AI proposes changes. The valuer accepts, edits or rejects each one.
- **No preferred AI.** Cloud AI services and local AI are two groups with the same weight. The user chooses, or uses no
  AI.

## Modules

All modules are in `src/js/`. The pure modules use the UMD pattern: in the browser they set a global (for example
`MCA`), and in Node.js they export the same object.

| Layer | Module | Responsibility |
|---|---|---|
| Calculation (pure) | `engine.js` | Sales comparison with homogenisation coefficients: cleansing, unit prices, factors, weights, estimators, confidence interval, Monte Carlo, leave-one-out, other approaches, reconciliation, rounding |
| | `method.js` | The facts of the method applied in one valuation, for the report and the method panel |
| | `review.js` | Quality checks and the quality score (0–100, grade A–E), without AI |
| | `workflow.js` | The four phases, their steps, the status of each step and the commands of the command bar |
| | `appcore.js` | Number parsing, data paths, suggestions, validation and migration of projects, a new valuation, safe persistence |
| Data and rules (pure) | `taxonomy.js` | Property types, purposes, approaches and the 19 country packs |
| | `rooms.js` | The rooms of a property and the places of a site visit: names in 17 languages, measures, names and order of the photos |
| | `checks.js` | Document checks and the wording of what the valuer verified |
| | `references.js` | Methodological sources with their verification status |
| | `data.js`, `data_it.js` | The two examples (synthetic data): a flat in Castelldefels and, in Italian, a flat in Modena |
| | `data_langs.js` | The words of the first example and of a new valuation in the 14 other languages |
| | `profiles.js`, `profiles_assets.js` | Agency profiles: a neutral profile and three fictitious example agencies |
| | `assets.js` | Base map tiles embedded for the first example (IGN España, CC BY 4.0) |
| Languages | `i18n.js`, `numwords.js` | Numbers, currencies, dates and amounts in words in 17 languages |
| | `report_i18n.js`, `lang/report.<code>.js` | Report texts: English, Spanish and Italian, and one pack for each other language |
| | `ui_i18n.js`, `lang-ui/ui.<code>.js` | Interface texts, in the same structure |
| Report | `report.js`, `charts.js` | The A4 pages and the static SVG charts |
| | `sheet.js` | The height of a piece of the report without a browser: short chapters share a page |
| | `valueplot.js` | The value, its range and the comparables on one line |
| Maps and places | `maps.js`, `mapview.js`, `geo.js`, `geocode.js` | Base map services, the interactive map, coordinate systems and address search |
| Interface | `editor.js` | Screens, steps, forms, live preview, export and the `window.Valesta` API |
| | `home.js` | The first screen: what Valesta is, and the valuations of the device |
| | `quick.js` | The short path: three screens for a value and its report |
| | `visit.js` | The site visit: one room at a time, with its photos and its measures |
| | `photos.js`, `photogrid.js` | The photos: import, the window of a photo, the step with the order of the photos |
| | `history.js` | The Back button: an entry in the browser history for each screen |
| | `layout.js`, `theme.js`, `motion.js` | Workspace modes and size of the letters of the phone, light and dark theme, sliding indicators |
| | `oldbrowser.js` | The notice for a browser that is too old. It is the first program of the page, in JavaScript of 2009 |
| | `pointer.js` | A finger or a mouse. The device decides, because some phones report a mouse that is not there |
| | `webapp.js` | The web app: installation, permanent storage, message for a new version |
| | `support.js` | Support invitation and feedback form |
| AI | `aipaste.js`, `pastebox.js` | Copy and paste: the instruction for a chat, and the data in its answer |
| | `providers.js` | HTTP adapters for the cloud AI services and for the programs on the computer |
| | `aitools.js` | The tools that a language model uses to read and fill in the valuation. The MCP server uses them too |
| | `assistant.js` | The chat panel: choice of the AI, consent, documents, photos, dictation |
| | `aireview.js` | The AI log and the review of each proposal |
| Phone and computer | `link.js`, `wire.js`, `sealed.js` | The messages between the two devices and their encryption |
| | `sync.js` | What changed in a valuation, and the union of the changes of two sides. The MCP server uses it too |
| | `phone.js`, `mobile.js` | The window of the link on the computer, and its page and window on the phone |
| | `qr.js`, `qrread.js` | The drawing and the reading of the QR code |
| Storage | `store.js` | Local archive in IndexedDB: valuations, photos, agency profiles |
| | `zip.js` | ZIP writer for the digital dossier |

The styles are in `src/css/`: `app.css` (interface and design tokens), `report.css` (A4 pages), `fonts.css` and
`fonts-cjk.css` (embedded fonts, with the letters of the 17 languages: `tools/fetch_fonts.py` and
`tools/subset_cjk.py` make them). The installation page is in `src/install/`: `page.html`, `page.css`, `page.js`,
`texts.js` (17 languages) and `device.js` (which device opens the page).

```mermaid
flowchart TB
  editor[editor.js<br/>interface] --> engine[engine.js]
  editor --> report[report.js]
  editor --> review[review.js]
  editor --> workflow[workflow.js]
  editor --> store[store.js]
  report --> engine
  report --> method[method.js]
  report --> charts[charts.js]
  report --> sheet[sheet.js]
  report --> texts[report_i18n.js<br/>+ lang packs]
  method --> engine
  review --> engine
  engine --> rooms[rooms.js]
  editor --> phone[phone.js, mobile.js]
  phone --> link[link.js]
  link --> sync[sync.js]
  link --> wire[wire.js, sealed.js]
  assistant[assistant.js] --> providers[providers.js]
  assistant --> aitools[aitools.js]
  assistant --> aireview[aireview.js]
  aitools --> engine
  mcpserver[mcp/valesta-mcp.js] --> aitools
  mcpserver --> report
  mcpserver --> sync
```

## The valuation

A valuation is one JSON object, the `state`. Its main parts are:

| Part | Content |
|---|---|
| `meta` | Identifier, report language, country, purpose, dates, client, advisor, office |
| `subject` | The property: address and location, cadastral data, type, areas, characteristics, energy, descriptions |
| `comparables` | The comparables: source, date, price, areas, characteristics, ratings, inclusion |
| `factors`, `settings`, `market` | Homogenisation factors and coefficients, estimator, negotiation, time trend, annexes, rounding |
| `brand`, `design`, `texts`, `customSections` | Agency profile, report design and the texts of the valuer |
| `photos`, `attachments` | Photos of the property, documents |
| `aiLog` | The proposals of an AI and the decisions of the valuer |

`engine.js` computes the result from the `state` alone. The interface never keeps a second copy of the result.

A text that a person writes has its language. When the report changes its language, Valesta shows the text in the language in
which it was written. The words of the examples exist in all the languages (`I18N.loc`).

```mermaid
sequenceDiagram
  actor V as Valuer
  participant E as editor.js
  participant M as engine.js
  participant R as report.js
  participant S as store.js
  V->>E: types a value in a field
  E->>E: updates the state
  E->>M: compute(state)
  M-->>E: result
  E->>R: render(state, result)
  R-->>E: A4 pages
  E->>E: updates the preview (after 260 ms without typing)
  E->>S: saves the valuation (IndexedDB)
```

## Build

`python -I build.py` does these steps:

1. It puts the CSS and JavaScript files of `src/` into `src/index.template.html`, in the order of `PARTS`.
2. It adds the build information: the time and the commit. The menu shows them next to the version.
3. It calculates the SHA-256 hash of each inline script and writes the Content-Security-Policy.
4. It writes `dist/Valesta.html`.
5. It writes `dist/Web/`: the same page, a web app manifest, a service worker and the icons.
6. It writes `dist/Web/install/`: the installation page, with the links to the files of this version.
7. It writes `dist/mcp/`: the server, the modules that it needs and a `package.json`.

## Platforms

| Platform | Folder | Technology | Output | Notes |
|---|---|---|---|---|
| Windows 10 and 11 | `desktop/` | Electron 45, electron-builder (NSIS) | `dist/windows/Valesta-Setup-<version>.exe` | `prepare.js` copies `dist/Valesta.html`, `LICENSE` and `NOTICE` into the app |
| Android 7.0 and later | `native/` | Capacitor 8, Gradle | `dist/android/Valesta-<version>.apk` and `.aab` | `prepare-www.js` copies `dist/Web`; the release key stays outside the repository |
| Browser | `dist/` | — | `dist/Valesta.html`, `dist/Web/` | `dist/Web` needs a web server with HTTPS |
| MCP server | `mcp/` | Node.js 20 or later | `dist/mcp/` | stdio, and HTTP on `127.0.0.1:8790` with live sync |
| iOS | `native/ios/` | Capacitor | — | Source code only. We do not build or test it |

### Windows app

`desktop/main.js` opens `Valesta.html` in a window with these settings:

- context isolation and sandbox: the page has no Node.js access;
- the window cannot go to another page; links to other sites open in the default browser;
- the page gets no permission (camera, microphone, location, notifications), except writing to the clipboard;
- `preload.js` gives the page one thing: the link with the phone (`window.ValestaDesktop.link`);
- one copy of the app runs at a time.

### Android app

`native/build-android.ps1` builds the app with a local JDK 21 and Android SDK. The release build reads the key from
the environment variables `VALESTA_KEYSTORE`, `VALESTA_KEY_ALIAS`, `VALESTA_KEYSTORE_PASSWORD` and
`VALESTA_KEY_PASSWORD`. The script asks for the passwords and removes them from the environment at the end.

The app has three plugins of its own:

- `ValestaPrint` prints the report, or saves it as PDF, with the print service of Android;
- `ValestaLink` carries the sealed messages of the link to the computer;
- `ValestaSystem` gives the colours of the system bars, the files and links that other apps open with Valesta, the camera, the
  permissions of the app and the window to save a file.

## Phone and computer

A phone can work on the valuations of Valesta for Windows without a cable, an account or a server on the internet. The two
devices must be on the same local network.

```mermaid
sequenceDiagram
  participant P as Phone (app or browser)
  participant H as hub.js (Windows app, main process)
  participant W as phone.js + link.js (window)
  Note over P,W: The QR code has the address of the computer and the key
  P->>H: GET / (only the browser of a phone: the page, with no valuation in it)
  P->>H: POST /link, a sealed message
  H->>W: the same bytes
  W-->>H: a sealed answer
  H-->>P: the same bytes
```

1. The person selects the phone symbol in the Windows app. `desktop/hub.js` opens a small server on the first free port from
   47800 to 47809. The window makes a key of 256 bits and shows the QR code.
2. The phone reads the code. With the Android app, the valuations of the two devices are joined, and the phone then also works
   away from the computer. With the browser, the computer gives the page to the phone, and the phone works on the
   valuations of the computer.
3. Each message is sealed with AES-256-GCM (`sealed.js`). The key is only in the QR code, in the part of the address that a
   browser does not send. The server passes the bytes on and cannot read them.
4. Both sides keep the version on which they last agreed. Each side sends only its changes (`sync.js`). When both changed the
   same value, the newer one stays, the computer keeps a copy of its version, and the two devices show the list of these
   values.

The server stops when the person ends the link or closes the app. The key is then no longer valid, unless the person asked the
computer to remember the phones. The server accepts only addresses of a local network and examines the Host and Origin headers.
It does not answer for one minute a device that sent too many messages with a wrong key. If the Windows firewall blocks the
phone, a button in the window adds a rule for this program and the local network. Windows asks for the approval of an
administrator first.

## The web app

`dist/Web` is the same page with a manifest and a service worker. `webapp.js` does these things:

- **Installation.** The menu and the first screen offer the installation. If the browser can install the app, its own window
  opens. If not, the installation page shows the steps for that device.
- **Storage.** When there is a valuation to keep, the app asks the browser to keep the data of the site (`navigator.storage`).
  In Firefox, which would ask the person, it does not.
- **New version.** The service worker keeps one version of the app in its cache. When a new version is ready, a message offers
  to load it. Before that, the app saves the open valuation.

The installation page (`install/`) is always read from the network: its links lead to the files of the last version.

## The web app and the MCP server

The MCP server gives the web app to a browser on the same computer, at `http://127.0.0.1:8790`. Each 1.5 seconds the page asks
for the number of the version. When the AI changed the valuation, the page reads it and joins the two sides (`sync.js`). The page
sends the changes of the person after 0.6 seconds. The archive of the page keeps, with each valuation, the last version that it
had together with the server (`link.mcp`). Thus the work that a person does while the server is closed is not lost.
[The MCP server](../mcp/README.md) describes the files and the security.

## Outside services

The app works without any outside service. The user turns each service on in **Privacy and outside services**.

```mermaid
flowchart LR
  subgraph Device["Device of the user"]
    app[Valesta]
    db[(IndexedDB<br/>valuations, photos,<br/>profiles)]
    app <--> db
  end
  app -. "only if turned on" .-> tiles[Map tiles<br/>national mapping services]
  app -. "only if turned on" .-> geo[Address search<br/>Nominatim or a service of the user]
  app -. "only if turned on" .-> gd[Geodata for the assistant<br/>Overpass, Spanish Cadastre]
  app -. "with the user's own key, after the consent" .-> ai[Cloud AI service<br/>e.g. Claude, ChatGPT, Gemini]
  app -. "only if turned on" .-> voice[Voice dictation<br/>service of the browser]
```

| Service | Data sent | When |
|---|---|---|
| Map tiles | The map area (tile coordinates) | When a map shows, after the user turns the service on |
| Address search | The address that the user types | When the user searches, after the user turns the service on |
| Geodata for the assistant | Coordinates or a cadastral reference | When the assistant uses the tool, after the user turns the service on |
| Cloud AI service | The messages, the valuation data and the files that the user attaches. The client's name and the agency's contact details are hidden, unless the user decides otherwise | When the user sends a message to the assistant, after the consent for that service |
| Voice dictation | The voice, to the online service of the browser | When the user dictates in a browser that does not write on the device, after the user chooses it |

A local AI is a program on the computer of the user: the data do not leave it. With the copy and paste, the app sends nothing: the
user carries the text to a chat.

Domestone S.r.l. operates no server for Valesta and receives no data. [NOTICE](../NOTICE) lists each service and its
terms.

## Tests and continuous integration

| Check | Files | Tool |
|---|---|---|
| Unit tests | `tests/*.test.js` | `node:test` |
| End-to-end tests | `e2e/*.test.js` | playwright-core with the installed Chrome or Edge |
| Lint | `src/js`, `desktop`, `mcp`, `tests`, `e2e` | ESLint |
| Code references of the methodology | `tests/methodology-docs.test.js` | `node:test` |
| Licences, headers, secrets, data | `.github/scripts/compliance-check.mjs`, `.compliance.json` | Node.js |

The workflows in `.github/workflows/` run on each push and pull request:

- `tests.yml`: build, unit tests, lint and end-to-end tests;
- `compliance.yml`: the compliance check;
- `cla.yml`: the Contributor License Agreement check of pull requests.
