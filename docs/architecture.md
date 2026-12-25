# Architecture

This document describes the structure of Valesta: the modules, the build, the platforms and the data flows. Read it
before you change the structure of the code.

## Overview

Valesta is one web app in plain JavaScript. It has no framework and no runtime dependency. `build.py` puts the
sources into one HTML file. The apps for Windows, Android, iPhone and iPad contain this app. The MCP server uses the same
calculation modules in Node.js. A page of its own, in 17 languages, installs Valesta on each device.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="images/platforms.en.dark.svg">
    <img src="images/platforms.en.svg" width="680" alt="One open source code becomes the app for Windows, the apps for Android, iPhone and iPad, the web app for any browser and the MCP server for your AI app. The same valuation opens on every one of them.">
  </picture>
</p>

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
| | `appcore.js` | Number parsing, data paths, suggestions, validation, migration of the valuations of earlier versions, a new valuation, safe persistence |
| Data and rules (pure) | `taxonomy.js` | Property types, purposes, approaches and the 19 country packs |
| | `rooms.js` | The rooms of a property and the places of a site visit: names in 17 languages, measures, names and order of the photos |
| | `checks.js` | Document checks and the wording of what the valuer verified |
| | `references.js` | Methodological sources with their verification status, in English and as each country writes them |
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
| | `gcm.js` | The same encryption, for a page where the browser does not offer it |
| | `sync.js` | What changed in a valuation, and the union of the changes of two sides. The MCP server uses it too |
| | `phone.js`, `mobile.js` | The window of the link on the computer, and its page and window on the phone |
| | `qr.js`, `qrread.js` | The drawing and the reading of the QR code |
| Storage | `store.js` | Local archive in IndexedDB: valuations, photos, agency profiles |
| | `keep.js` | On iPhone and iPad: a copy of the archive in the files of the app |
| | `zip.js` | ZIP writer for the digital dossier |

The styles are in `src/css/`: `app.css` (interface and design tokens), `report.css` (A4 pages), `fonts.css` and
`fonts-cjk.css` (embedded fonts, with the letters of the 17 languages: `tools/fetch_fonts.py` and
`tools/subset_cjk.py` make them). The installation page is in `src/install/`: `page.html`, `page.css`, `page.js`,
`texts.js` (17 languages) and `device.js` (which device opens the page). The privacy policy is in `src/privacy/page.html`, in
English and in Italian.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="images/modules.en.dark.svg">
    <img src="images/modules.en.svg" width="680" alt="The modules. In the page: editor.js, store.js, phone.js, maps.js. They ask the core, which has no page and no network: report.js, review.js and method.js ask engine.js, that computes the value. The assistant and the MCP server use the same tools, aitools.js.">
  </picture>
</p>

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

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="images/compute.en.dark.svg">
    <img src="images/compute.en.svg" width="680" alt="From a key to the page: editor.js writes in the state at once; after 0.26 s without a key, engine.js computes the result and report.js draws the pages; after 0.8 s, store.js saves the valuation. A number waits 1.2 s, or until its field is left.">
  </picture>
</p>

## Build

`python -I build.py` does these steps:

1. It puts the CSS and JavaScript files of `src/` into `src/index.template.html`, in the order of `PARTS`.
2. It adds the build information: the time and the commit. The menu shows them next to the version.
3. It calculates the SHA-256 hash of each inline script and writes the Content-Security-Policy.
4. It writes `dist/Valesta.html`.
5. It writes `dist/Web/`: the same page, a web app manifest, a service worker and the icons.
6. It writes `dist/Web/install/`: the installation page, with the links to the files of this version.
7. It writes `dist/Web/privacy/`: the privacy policy, with its drawing.
8. It writes `dist/mcp/`: the server, the modules that it needs and a `package.json`.

## Platforms

| Platform | Folder | Technology | Output | Notes |
|---|---|---|---|---|
| Windows 10 and 11 | `desktop/` | Electron 45, electron-builder (NSIS) | `dist/windows/Valesta-Setup-<version>.exe` | `prepare.js` copies `dist/Valesta.html`, `LICENSE` and `NOTICE` into the app |
| Android 7.0 and later | `native/android/` | Capacitor 8, Gradle | `dist/android/Valesta-<version>.apk` and `.aab` | `prepare-www.js` copies `dist/Web`; the release key stays outside the repository |
| iOS and iPadOS 18 and later | `native/ios/` | Capacitor 8, Xcode 26 | an app for the simulator, or an archive for the App Store | `prepare-www.js ios` copies `dist/Web`; `.github/workflows/ios.yml` builds the app on a Mac and tries it in the simulators |
| Browser | `dist/` | — | `dist/Valesta.html`, `dist/Web/` | `dist/Web` needs a web server with HTTPS: GitHub Pages serves it |
| MCP server | `mcp/` | Node.js 20 or later | `dist/mcp/`, in the release `Valesta-MCP-<version>.zip` | stdio, and HTTP on `127.0.0.1:8790` with live sync |

### Windows app

`desktop/main.js` opens `Valesta.html` in a window with these settings:

- context isolation and sandbox: the page has no Node.js access;
- the window cannot go to another page; links to other sites open in the default browser;
- the page gets no permission (camera, microphone, location, notifications), except writing to the clipboard;
- `preload.js` gives the page two things: the link with the phone (`window.ValestaDesktop.link`) and its files
  (`window.ValestaDesktop.files`);
- the window itself writes the PDF of the report, in the place that the person chooses (`files.js`). The page hears the
  name of the file and whether a file that it saves is there, never its folder;
- one copy of the app runs at a time.

### Android app

`native/build-android.ps1` builds the app with a local JDK 21 and Android SDK. The release build reads the key from
the environment variables `VALESTA_KEYSTORE`, `VALESTA_KEY_ALIAS`, `VALESTA_KEYSTORE_PASSWORD` and
`VALESTA_KEY_PASSWORD`. The script asks for the passwords and removes them from the environment at the end. The key is new from
version 1.2.0, and Android does not let an app with this key replace versions 1.0.0 and 1.1.0.

The app has three plugins of its own:

- `ValestaPrint` makes the PDF of the report with the print service of Android but without its window, and the page asks to
  save it or to share it. An Android that does not make it opens that window;
- `ValestaLink` carries the sealed messages of the link to the computer;
- `ValestaSystem` gives the colours of the system bars, the files and links that other apps open with Valesta, the camera, the
  permissions of the app and the window to save a file.

### iPhone and iPad app

The app is not in the App Store yet, and `APP_STORE` in `build.py` is empty. Until then, on an iPhone or an iPad people use the web
app, and no window speaks of the app.

`native/ios` holds the same page, for iOS and iPadOS 18 or later. `npm --prefix native run ios` puts the page in it, and Xcode 26
builds it. The three plugins have the same names and the same messages as on Android, except `pdf`, that iOS does not need:
`tests/ios.test.js` compares them.

- `ValestaPrint` makes a PDF of the A4 pages, to save or to share;
- `ValestaLink` carries the sealed messages of the link, only to addresses of the local network, never through the mobile network;
- `ValestaSystem` gives the colours of the system bars, the files and links that other apps open with Valesta, the permission
  of the camera, the position, the settings of the app and the window to save a file.

The archive is in the storage of the page, and iOS can empty that storage. Thus `keep.js` keeps a copy of each valuation in the files
of the app. The copy stays on the device: it is not in its backups. The app uses only the encryption of iOS: `gcm.js` is not in the
package.

### Copies in the folders of the two apps

A file to save or to share, the PDF and each photo of the camera leave a copy in the folders of the app. The archive does not know these
copies, and neither Android nor iOS deletes them when a valuation is deleted. Thus Valesta deletes each one after an hour, when the app
starts or comes back. Before that, another app can still read the file. `nativeTidy()` in `editor.js` does this on both systems, and
`MainActivity` does it for the photos of the camera on Android. The copy of a file that another app opens with Valesta goes at once.

## Phone and computer

A phone can work on the valuations of Valesta for Windows without a cable, an account or a server on the internet. The two
devices must be on the same local network.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="images/link.en.dark.svg">
    <img src="images/link.en.svg" width="680" alt="The phone, with the app or its own browser, and Valesta for Windows, with hub.js, a small server on the network, and the window. One: the key goes from the screen to the camera, in the QR code. Two: every message is sealed, and hub.js cannot read it. Three: only the changes travel, and sync.js joins the two sides.">
  </picture>
</p>

1. The person selects the phone symbol in the Windows app. `desktop/hub.js` opens a small server on the first free port from
   47800 to 47809, or on any free port when Windows keeps these ten for itself. The window makes a key of 256 bits and shows
   the QR code.
2. The phone reads the code. With the app for Android, iPhone or iPad, the valuations of the two devices are joined, and the
   phone then also works away from the computer. With the browser, the computer gives the page to the phone, and the phone works on the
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

A visit is longer than the minutes after which a computer goes to sleep. While a phone works with it, and for half an hour
after the last message, the app asks Windows not to go to sleep by itself, and keeps the page at work also when its window is
out of sight. The screen can go dark. A laptop that runs on battery can sleep all the same: the phone then keeps the work and
sends it later. When the page of the phone goes out of sight (the camera is open, for example), the phone can take the network
away from it. The link then rests, and goes on when the page is back.

## The web app

`dist/Web` is the same page with a manifest and a service worker. `webapp.js` does these things:

- **Installation.** The menu and the first screen offer the installation. If the browser can install the app, its own window
  opens. If not, the installation page shows the steps for that device.
- **Storage.** When there is a valuation to keep, the app asks the browser to keep the data of the site (`navigator.storage`).
  In Firefox, which would ask the person, it does not.
- **New version.** The service worker keeps one version of the app in its cache. When a new version is ready, a message offers
  to load it. Before that, the app saves the open valuation. The page of version 1.1.0 has no message: the new service
  worker loads it again when the person has just opened it.
- **The apps for Windows and Android** do not change by themselves, and do not look for a new version. **New versions** in the
  menu opens the installation page with the version of the app in the address (`#windows,1.2`). The browser does not send the
  part after `#`. The page compares that version with the last one.

The installation page (`install/`) and the privacy policy (`privacy/`) are always read from the network. The links of the first
lead to the files of the last version, and the second says what is true now.

## The web app and the MCP server

The MCP server gives the web app to a browser on the same computer, at `http://127.0.0.1:8790`. Each 1.5 seconds the page asks
for the number of the version. When the AI changed the valuation, the page reads it and joins the two sides (`sync.js`). The page
sends the changes of the person after 0.6 seconds. The archive of the page keeps, with each valuation, the last version that it
had together with the server (`link.mcp`). Thus the work that a person does while the server is closed is not lost.
[The MCP server](../mcp/README.md) describes the files and the security.

## Outside services

The app works without any outside service. The user turns each service on in **Privacy and outside services**.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="images/privacy.en.dark.svg">
    <img src="images/privacy.en.svg" width="680" alt="Valuations, photos and reports stay on your device. The phone and the computer speak to each other on your network, encrypted. Five outside services are off until you turn them on: maps, address search, public data for the assistant, dictation of a browser, AI service. Domestone receives nothing.">
  </picture>
</p>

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
| The same tests in another browser | `e2e/edge.js`, `e2e/firefox-installed.js` (the installed Edge and Firefox), `e2e/firefox.js`, `e2e/webkit.js` | `node --require ./e2e/firefox-installed.js --test …` |
| Lint | `src/js`, `desktop`, `mcp`, `tests`, `e2e` | ESLint |
| Code references of the methodology | `tests/methodology-docs.test.js` | `node:test` |
| Licences, headers, secrets, data | `.github/scripts/compliance-check.mjs`, `.compliance.json` | Node.js |

The workflows in `.github/workflows/` run on each push and pull request:

- `tests.yml`: build, unit tests, lint and end-to-end tests;
- `compliance.yml`: the compliance check;
- `cla.yml`: the Contributor License Agreement check of pull requests.

Three workflows run only when a person starts them:

- `ios.yml`: builds the iPhone and iPad app on a Mac and tries it in the simulators, or tries only the web app in Safari;
- `webkit.yml`: the end-to-end tests in the engines of Safari and of Firefox;
- `pages.yml`: the publication of the web app.
