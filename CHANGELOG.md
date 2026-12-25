# Changelog

Italiano: [CHANGELOG.it.md](CHANGELOG.it.md)

This file records the changes of each version of Valesta that users can see.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). The version numbers follow
[Semantic Versioning](https://semver.org/).

## [1.2.0] - 2026-12-25

**On Android, this version cannot replace version 1.0.0 or 1.1.0**, because its signing key is new. In the old app, press **Save** in
each valuation and send the file to your e-mail. Then uninstall the old app, install this one and open the files. Valesta for Windows
and the web app update as usual.

### Added

#### The first minutes

- **First screen**: it says what Valesta does. **Try it with your property** and **See the example** are one touch
  away. No window opens before it.
- **Short path**: a value and its report in three screens (the property, the comparables, the value and the PDF). A
  line says what the value still needs, with a link to the field. **All the steps** opens the 14 steps with the same
  data.
- **Home**: the last valuation first, then the others as cards with their value and what they still need. You can
  search them.
- **An example in your language**: the example speaks the language of the app, in all the 17 languages. In Italian, it
  is an apartment in Modena.
- **Notice**: Valesta supports the valuer and does not replace the valuer. The first screen, the result, the delivery
  and the AI assistants say it.

#### Phone and computer

- **Connect the phone with a QR code**: Valesta for Windows shows the code. The phone opens the valuation in its
  browser, with nothing to install, or in the Android app. What you write on one device shows on the other.
- **Direct and encrypted**: the data go from one device to the other on your network. The key is only in the code.
- **Site visit**: one room at a time, with its measurements and its photos together.
- **Without a network**: the Android app keeps your work and gives it to the computer when it finds it again.
- **A long visit**: while a phone works with it, and for half an hour after, Valesta for Windows does not let the
  computer go to sleep by itself. The screen can go dark, and the window can be minimised.
- **The same value changed on the two devices**: the most recent one stays. Valesta shows both values, and keeps a
  copy of the valuation as it was before.
- **My position**: the phone gives the position of the property.

#### Installation

- **[Installation page](https://domestone-ai.github.io/Valesta/install/)** in 17 languages. It knows your device and
  shows the steps, with the names of the buttons as the device writes them. It tells what to do when nothing happens.
  A QR code brings the page from the computer to the phone.
- **Web app**: **Install Valesta** is on the first screen, in the list of the valuations and in the menu. Valesta
  tells when a new version is ready, and asks the browser to keep the valuations.
- **New versions** in the menu of the apps for Windows and Android opens the installation page, which says if there is a
  newer version than yours. Valesta does not look for one by itself.

#### AI

- **Prepare with your AI**: copy an instruction, give it to the chat of your AI with your data, and paste the answer.
  You need no key. Valesta shows what the answer holds and marks what looks wrong. The data come in as proposals that
  you review.
- **Two groups with the same weight** in the assistant: cloud AI services (e.g. Claude, ChatGPT, Gemini) and local AI
  (e.g. Qwen, DeepSeek, Glimmer). Valesta does not choose a service for you. Another service or program works with its
  address.
- **Consent for each cloud service**: before the first message, Valesta gives the name of the service, the country
  where it is based and the data that it receives. **Privacy and outside services** keeps your consent with its date,
  and you can take it back.
- **Local AI**: Valesta finds the program and its models by itself. When the program is closed or does not accept
  Valesta, the assistant tells what to do.
- **Test connection** reads the models that the service has now.
- **MCP server**: a new valuation starts with its country, type, purpose, language and town. The record of the
  proposals has the name of the program that made them. Each tool tells the program what it does, so the program does not
  have to ask you before each step.

#### Comparables, photos and result

- **Comparables**: a card for each one with its price, its area and what it still needs. The form opens below the
  card. A table compares all of them and fits the screen.
- **Levels**: five buttons for each factor, with the meaning of each level. You see which levels follow the data and
  which ones are yours.
- **Photos**: a grid with the place of each photo, one button that puts them in the order of the rooms, and one window
  to look at them.
- **Result**: the value on the line of the prices, with a point for each comparable. Two drawings show how solid the
  value is.
- **Yes, no or not stated**: the features of the property have the three answers.
- **Type of property**: write what it is, and Valesta finds it.
- **Ready chapters** for the documents, the planning and the legal matters, in the 17 languages of the report, with
  the documents and the rules of the country.

#### Languages

- **The interface is complete in 17 languages.** It writes and reads prices, percentages, decimals and dates as each
  language does.

#### Documents

- **[Privacy policy](https://domestone-ai.github.io/Valesta/privacy/)** in English and in Italian: what stays on your
  device, what can leave it and who receives it.
- **Documents in Italian**: the README, the AI guide, the method with its technical paper, the security page, the help
  page and this changelog.
- **Drawings and pictures** in one style, for the light and the dark theme, in the two languages.

### Changed

#### Values

Read this part before you open a valuation of an earlier version.

- **Usable area**: only the rooms inside make it. A balcony is outdoor space; a garage and a cellar are annexes. A
  valuation on the basis "usable area" that has one of them in its list of rooms gets another value.
- **Levels of the comparables**: they follow the data of the property and of the comparable, until you set one or
  write its reason. The valuations of earlier versions keep their levels until you ask for the suggestion again.
- **Data that nobody gave are neutral.** Before, "not stated" counted as "no". The suggested levels can change.
- **Factors that fit the type**: for example, a plot has no floor, no lift and no bedrooms.
- **Reliability "high"** also needs that at least half of the factors are compared, on average. The value does not
  change, but an earlier valuation with few data can go from "high" to "medium".
- **Starting negotiation coefficient**: it is the same in every language, and the report calls it a starting value
  until you confirm it.

#### Report

- With few data the report is shorter. Short chapters share a page. Columns, rows and cards without data are left out.
- The report, the quality checks and the AI assistants say how many factors were compared. The mark "·" and the words
  "No data" show where nobody gave the datum.
- With seven or eight comparables, their cards are on two pages.
- On the summary, the drawing of the comparables fills its card, also with three comparables.
- In Valesta for Windows, **Create the PDF** asks only where to put the file. Before, the window of the printers opened,
  and you had to find the printer that makes a PDF. **Ctrl+P** prints on paper.
- The PDF of Valesta for Windows and of the MCP server has bookmarks: the chapters of the report, in the side panel of
  the program that opens it.

#### Interface

- There is no privacy window at the first start. All the outside services are off, and the first screen says it.
- An action occurs at once and **Undo** takes it back, or Valesta asks in its own window.
- The value waits for the end of a number. **Undo** takes back the whole number, one field at a time.
- The preview shows the pages as they are printed, at every size, and goes to the chapter of the step.
- On a laptop, the bar at the top shows the whole address of the valuation. The country, the language and the type of
  property are never cut.
- The example agencies have new logos.
- With a browser that is too old, or an old Android System WebView, Valesta says what to update. In the Android app, a
  button opens its page on Google Play.
- Dictation: Valesta asks before the voice goes to a service of the browser. When the browser has no dictation,
  Valesta tells which keys to press on your system.

#### AI

- Each address has its own key and its own model. The key of one service never goes to another.
- Valesta asks the services that can keep your messages not to keep them.
- Valesta uses the interface of Ollama, with the room that a valuation needs. Before, the usual setting of Ollama was
  too small, and Ollama refused the request.
- An error of a service tells in words what to do.
- The MCP server opens the valuation that you used last. Before, it opened the example until you named a file.
- The settings of version 1.1.0 stay, except a service that you had not chosen.

#### Documents

- New README, AI guide, reference of the MCP server, architecture and design system.

### Fixed

#### Valuation and report

- The date of a new valuation is the day where you are. Before, it was the day in Greenwich: yesterday after midnight
  in Italy, tomorrow in the evening in America.
- A new valuation does not keep the data of the example or of another town. The other countries get no Spanish words,
  documents or rules.
- The report writes only facts that somebody gave, and its text on the AI tells what you reviewed.
- An exported or printed report is the same from every screen, also with **Ctrl+P** and from the menu of the browser.
  Before, some long pages did not fit when the preview was closed.
- The report is no longer printed white or pale, with one sheet more, when the panel on the right shows the checks or
  the AI.
- **Create the PDF** waits for the pictures of the maps. Before, with a slow map service, a map could stay without its
  background.
- Safari printed two sheets for each page, and half of the sheets were empty: on an iPhone, on an iPad, and on a Mac
  before Safari 18.2. Now each page is on its sheet, in the exported HTML file also.
- In a PDF made with Safari, a full colour covered the map or the photo of the cover.
- A long title of the cover went under the box with the names, or under the logo. Now it goes up.
- On a light photo, the first words of the cover were difficult to read. Now the shade is behind the words.
- With a long address, the title at the top of the pages touched the logo. With a long note, the words at the foot
  touched each other. Now there is always room between them.
- The card of a comparable cut a long description and did not say it. Now it shows all the words, up to eight lines.
  If the descriptions are long, there are four cards on a page, not six.
- With the largest letters, the last sources of the method went over the foot of the page and were cut. Now the list
  goes on over a second page.
- The apostrophe of the PDF was another sign when you copied a word or searched for it.
- With an older browser, or an older Android System WebView, the PDF of a report with many photos was up to ten times as
  large as the photos. Now the photos go in it as they are.
- A text that you typed showed only its first letter in the report in another language.
- The label of the adopted value was over the bars of the chart, and some numbers were over its line.
- In Safari and in Firefox, "€/m²" could be divided at the end of a line, also in the report.
- Refusing a proposal of the AI no longer takes away the attached documents.
- **Undo** and **Redo** in a price could join two numbers.
- What you typed in the last second stays when you close the window, or when the phone puts the app aside.
- A button that you pressed while Valesta drew the page again could do nothing. It happened also when an AI program
  wrote in the open valuation in that moment.
- "1,250" is one thousand two hundred and fifty in English, and "1.250" in Italian.
- For a property in another country, the documents had an English "in" before its name in 14 languages.
- The report said that the listings were consulted on the date of the valuation. Now it says the day on which they were
  seen. When the days are different, the list of the sources has the date of each listing.
- A new comparable had the date of the valuation. Now a listing has the day on which you add it. The date of a sale stays
  empty until you write it, and the checks say that it is missing.
- The report said that the valuer excluded a comparable without its price or its area. Now it says what is missing.
- With an energy rating, the report said that the certificate was supplied. Now it says that the rating is assumed, as
  stated in the data of the property.
- With a sale among the comparables, the table of the adjustments called every price an asking price.
- In 13 languages, the card of a comparable that is not in the calculation had the words for the number of a file. Now it
  has the word for "reference".
- In a report that is not in English, the sources of the method had notes in English, such as "in force since". Now each
  source is written as its country writes it. The Italian report had the words "Executive summary" over its summary.
- In Polish, Czech, Hungarian, Romanian, Croatian and Russian, all the letters are in the fonts of Valesta. Before,
  letters such as "ś", "ž" and "ț", and all the Russian text, came from another font of the device, and the cover
  showed it.

#### Interface

- On many laptops and tablets some words were cut: the number of the pages over the preview, the words of the search,
  the language in the header, and some choices of the lists.
- In 14 languages the names of the coordinate systems were in Italian.
- In the fields, the hyphen of a name stood apart from its letters, as in "Emilia - Romagna".
- Some phones report a mouse that is not there. On them the buttons were small, and the words of a tool stayed on the
  screen after a touch.
- In Valesta for Windows, "Valuation saved" came also when you closed the window without a file. Now it comes only when
  the file is there. The title of that window was a technical address: now it is the name of the app.
- Windows can take many seconds to open its window. Until then Valesta for Windows says it, and a second touch does not
  open a second window.
- Valesta for Windows opens where you left it, with the same size, or maximised. Before, its window had always the same
  size, and on a small screen its foot could be under the bar of Windows.
- When the memory of the computer is full, the page of the app can stop. Now Valesta for Windows opens it again by itself,
  with your work. Before, the window stayed empty.

#### Android

- The camera opens when you take a photo. Before, the gallery opened.
- **Back** closes what is open, and then goes to the screens that you saw before. Before, it closed the app.
- **Save** asks where to put the file. Before, it only opened the panel to share it. A Valesta file opens from other
  apps.
- **Create the PDF** makes the file, and then asks to save it or to share it. Before, the print window of Android
  opened: on a phone that never printed, it had no button to save. In a browser of the phone that window still opens,
  and Valesta first says what to choose in it.
- **My position** asks for the permission. Before, it could not work. When you refuse the camera or the position,
  Valesta tells what does not work without them, and a button opens the settings.
- When you saved or shared a file, a copy of it stayed in the app until you deleted the app. Now Valesta deletes that copy
  when you open the app again, after an hour or more.
- Valuations and keys stay out of the cloud backup of the phone.
- Android System WebView, the part of Android that shows the app, sends no diagnostic data about Valesta to Google.
  Before, it could, if you allowed it on the phone.
- The bars of the phone have the colours of the theme. On Android 7, they are black: the buttons there are always white.
- On Android 14 and earlier, the page could have an empty strip above it and one below it.
- With larger letters on the phone, some pages of the report were cut. Now the report is the same as on a computer,
  and the screens follow the letters up to 200 %.

#### Web app

- After an update, the browser could show the old version for some minutes, or until the second visit. When you come back
  from version 1.1.0, the page becomes the new one by itself, with your work.
- Safari deletes the data of a website that you do not open for 7 days. Valesta tells it, with the two remedies:
  install the web app, or save a file.
- On a phone, some tables were wider than their card, and they cut a long price, such as one in forints.

#### AI and MCP server

- With two AI programs open, one of them could write its old copy over the work of the other when it closed.
- What you write in the web app while an AI program works, or while the server is closed, joins the work of the AI.
  Before, it could be lost.
- A valuation that you open in the web app has its own file. Before, it could go into the file of another valuation.
- The server ends with the AI program that started it, also when the web app is open.
- With `--http`, a wrong address does not close the server. Before, any web page that you opened could do it.
- The server tries again when an antivirus or a cloud folder holds the file. It does not write over a project file
  that it cannot read.
- A name of a field that Valesta does not have becomes the right one, or is refused with the right one. Before, the
  answer was "applied" and the datum was lost.
- Small local models often write a call in another form: Valesta understands it, or says what is wrong. Before, a list
  of rooms in another form could delete the rooms, a price such as "228,000" became 228, and the page and the date of a
  listing were lost under another name.
- When you refuse the agency profile that an AI applied, your logo comes back. Before, a large one did not.
- The report that an AI exports gives the name of the country in its language. Before, England and the Czech Republic
  were in English in 14 languages.
- A listing that comes twice is updated, not counted twice.
- The server does not export a report without a value, unless you ask for a draft. When the PDF is open in another
  program, the new one gets the next name.
- The name of the client and the contacts of the agency are hidden inside the texts also.

### Security

- The apps contain the security corrections that Electron (45.8.2) and Capacitor (8.7.2) published before this version.

### Known limitations

- There is no Mac, iPhone or iPad app yet. Use the web app.
- In a browser, install the web app or save each valuation to a file: a browser can delete the data of a website that
  you do not open for some time.
- Valesta for Windows and for Android does not read photos in the HEIC format. Change them to JPG first.
- The connection with the QR code goes through Valesta for Windows. On a Mac, use a file.
- Safari does not let the web app use a local AI. Use Chrome, Edge or Firefox.
- The installers have no code-signing certificate.
- Native speakers have not read the interface in 14 of the 17 languages, and local professionals have not validated
  the rules of the 19 countries.

## [1.1.0] - 2026-11-25

### Added

- **Web app online** at [domestone-ai.github.io/Valesta](https://domestone-ai.github.io/Valesta/), also for Mac,
  iPhone and iPad. Each release publishes it on GitHub Pages. You can install it as an app from Safari (Add to Dock,
  Add to Home Screen), Chrome or Edge. It works offline.
- **Style and brand in six sections**: Profile, Report model, Brand, Cover, Type and spacing, Pages. Each section
  says what it does. The preview shows the page that the section changes. The arrow keys, Home and End move between
  the sections.
- **Cover designer with layers**: background (solid colour, gradient between two colours, map or photo), shade,
  pattern, logo and texts. Four starting points set the layers with one click. Then you can change each layer.
- **Cover colours**: the main colour, the dark main colour, the accent, white, the text colour or any other colour.
  The brand colours stay linked to the brand: when you change the brand, the cover follows.
- **Logo on the cover**: a height from 6 to 30 mm, four positions and a white box for dark backgrounds.
- **Logo in the page headers**: small, medium or large (5, 7 or 9 mm). The brand band and the stamp follow.
- **Text colour of the cover**: automatic, light or dark. The automatic colour has the higher contrast on the
  background. A note shows the contrast and warns below 4.5:1.
- **Profile bar**: the profile in use and its state (saved, unsaved changes or included example), with Save to the
  profile, Save as new and Rename.
- **Rename** a profile. **Duplicate** asks for a name and also copies the included examples.
- **Type and spacing**: four font pairs, a text size from 85 to 115 %, spacing and corners with an explanation, and a
  larger sample on paper.

### Changed

- **Report models**: "Client" and "Complete · bank and valuer". The models "Complete" and "Technical" of 1.0.0 open
  as "Complete · bank and valuer". The chapters that you chose do not change.
- **Apply a profile** gives the whole look of the profile. A cover or another field of the previous look does not
  stay. The report model, the chapters and the draft mark of the valuation stay.
- Valuations and profiles of 1.0.0 open with the same look. Their covers show as layers. Valesta 1.0.0 opens a
  profile of this version with the nearest cover.

### Fixed

- **New profile** works in the Windows app. The app asks for names in a window of its own.
- A white cover background stays white. Before, the cover used the main colour made darker, with white texts.
- The profile cards show the fonts that the report uses.

### Known limitations

- There is no Mac, iPhone or iPad app yet. Use the web app.
- In a browser, save each valuation to a file: a browser can delete the data of a website that you do not open for
  some time.
- The installers have no code-signing certificate.

## [1.0.0] - 2026-11-24

First public release of **Valesta (Value Estate Assistant)**, the property valuation app of Domestone S.r.l. We
develop and test Valesta for Windows and Android.

### Added

#### Platforms

- **Windows app**: an installer for Windows 10 and 11, 64-bit (Electron and NSIS). The app opens links to other
  sites in the default browser and cannot go to other pages. One copy of the app runs at a time.
- **Android app** for Android 7.0 and later (Capacitor). The release is signed with a key that stays outside the
  repository.
- **Single-file app** (`dist/Valesta.html`) and **web app (PWA)** for browsers. Both work offline.
- **MCP server** (Node.js, no dependencies) for the AI app of a subscription, with live sync to the app.
- The iOS shell (`native/ios`) is source code only. We do not build or test it.

#### Valuation

- **Sales comparison with homogenisation coefficients.** Negotiation coefficient with the reasoning of the valuer,
  time adjustment and deduction of annexes. Homogenisation factors with scales weighted by factor or uniform, and
  levels suggested from the data. Each coefficient shows its origin (Valesta default or set by the valuer) and its
  source.
- **Weights and estimators.** Weights from the reliability of the source and the similarity to the subject. Four
  estimators. The confidence interval of the weighted estimator uses the weighted standard deviation and the
  effective sample size (Kish).
- **Uncertainty.** Monte Carlo simulation (P10–P90) and leave-one-out analysis.
- **Other approaches.** Income (direct capitalisation), depreciated replacement cost and residual value, with a
  reconciliation by weights and the reasoning for the weights.
- **Rounding** by country (for example 100,000 forint in Hungary), or with a step that the valuer selects.
- **Quality checks** and a quality score from A to E that tells what to improve. New valuations start with neutral
  market inputs, and the valuer must confirm them.
- **Safe inputs.** The key numbers have limits. A zero or negative area gives a warning, not a value.

#### Method and sources

- **Methodology** (`docs/methodology/`): each formula, parameter and threshold of the engine, the uncertainty
  analysis, the other approaches, the international framework (IVS 2025, RICS Red Book, EVS 2025), one card for each
  country and a bibliography with the verification status of each source.
- **Technical paper** (`docs/methodology/paper/`): the method as a paper, with a worked example. The same Markdown
  gives the page on GitHub, an HTML page and an A4 PDF (`tools/paper/`).
- **Method applied in this valuation**: a page of the technical report with the approach, the evidence, the
  adjustment, the weights, the estimator, the confidence interval and the limits. The client report has a short
  method chapter.
- **Methodological references** in the sources chapter of the report, each with its verification status.
- **In the app**: "How the result is computed" in the result step, with the formulas and the sections of the
  methodology, and the sources of the country.

#### Report

- **A4 reports** with automatic page fitting, four covers, design options and agency profiles (white label).
- **Technical sheet**: energy performance, seismic safety and the declarations of conformity of the installations,
  with the cost of remedial works.
- **Document checks**: title, easements, planning, cadastre, energy and more, with the typical documents of the
  country. The report tells what the valuer verified and what to check before signing.
- **Supporting documents**: PDF and images with kind, issuer, date, reference and SHA-256 fingerprint, an annex index
  and a "Digital dossier" ZIP.
- **Export** to PDF, HTML and ZIP. Exported HTML reports contain their maps as images.
- **Chinese reports** embed Noto Sans SC (SIL OFL 1.1), cut to the characters that the report can print.

#### Countries

- **19 country packs**: currency, area basis, national standards and typical documents. Amounts show in the currency
  of the country, also in words. The packs are drafts until local professionals validate them.
- **Location and maps**: address search, a pin that you can move, points of interest and coordinates in WGS84,
  Gauss-Boaga or UTM. Base maps from the national mapping services. The report gives the credit of the map.

#### Interface

- **17 languages** for the interface and the report: Chinese (simplified), Croatian, Czech, Danish, Dutch, English,
  French, German, Hungarian, Italian, Norwegian (bokmål), Polish, Portuguese, Romanian, Russian, Spanish and Swedish.
  One button sets the language of the app and of the report. Numbers, dates, amounts in words and plural forms follow
  the language.
- **Guided workflow**: four phases (property, market, analysis, report) with their steps and states, and a live
  preview of the page that the step changes.
- **Workspace layouts**: Form, Form + document and Document review, with a divider that you can move with the mouse
  or the keyboard. On narrow screens the steps go into a drawer.
- **Comparison view** of the comparables, with an inclusion switch for each comparable.
- **Carta e inchiostro palette**: ivory paper, ink text and a terracotta accent, in a light, a dark and an automatic
  theme. The logo and the reports keep the petrol green of the brand (`docs/design-system.md`).
- **Motion** that shows where the user is and what changed, in 100–240 ms. With reduced motion, nothing moves
  (`docs/motion-guidelines.md`).
- **Accessibility**: text contrast to WCAG AA, accessible names for tables and fields, keyboard access and focus
  management.
- **Support note**: the result and delivery steps state that Valesta supports the valuer and does not replace them.
  The note is not in the exported reports.
- **Phone and tablet layouts**, with a bottom bar on the phone.

#### AI assistant

- **Three modes**: an API key of a cloud AI service (e.g. Claude, ChatGPT, Gemini); an OpenAI-compatible service or a local
  model; the MCP server with the AI app of a subscription.
- **Review of each change**: each change of the AI is a proposal that the valuer accepts, edits or rejects. Fields
  that the AI filled stay marked until the valuer confirms them. The valuation keeps a log of the AI, and the report
  states how the valuer used AI.
- **AI guide** (`docs/ai/`): the three modes, step by step, in ASD-STE100 Simplified Technical English.

#### Support and feedback

- **Send feedback** (menu ⋯ → Help): a form whose text you can copy or open as a public issue on GitHub. The app
  sends nothing by itself.
- **Support the project**: a short dialog with a link to the repository. After real use, a small card in the delivery
  step can ask for support. It shows rarely and stops when you select "Don't show again" (`docs/support-and-feedback.md`).

#### Project

- Licence AGPL-3.0-or-later, Contributor License Agreement 1.1, trademark policy 2.0, NOTICE and the licence texts of
  third-party components.
- Continuous integration: build, unit tests, lint, end-to-end tests in Chrome, compliance check (licences, headers,
  secrets, data) and CLA check.
- Valesta imports the settings, archive and agency profiles of Valorem 1.1, the app before Valesta.

### Security

- **Privacy by default.** No data go to an outside service until the user turns that service on. At the first
  start, a window asks which services to use. Nothing is selected before the user chooses.
- **No telemetry.** No account, no server of Domestone, no usage statistics, no advertising.
- **Content-Security-Policy** in all the builds. Only the scripts of the build run.
- **Windows app**: context isolation, sandbox, no Node.js in the page, and only the permission to write to the
  clipboard.
- **MCP server**: it listens on `127.0.0.1` only and keeps files inside its project and report folders.
- **API keys** stay in memory, unless the user tells Valesta to remember them on the device. Valesta never writes a
  key into a project file.

### Known limitations

- Native speakers must review the interface and report texts beyond English, Spanish and Italian. Those texts are AI
  drafts.
- Local professionals must validate the 19 country packs.
- The installers have no code-signing certificate. Windows can show **Windows protected your PC** before the
  installation.
- Check the terms of use of the map and address services for your use.

[1.2.0]: https://github.com/domestone-ai/Valesta/releases/tag/v1.2.0
[1.1.0]: https://github.com/domestone-ai/Valesta/releases/tag/v1.1.0
[1.0.0]: https://github.com/domestone-ai/Valesta/releases/tag/v1.0.0
