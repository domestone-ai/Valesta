<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="brand/valesta-logo-reverse.svg">
    <img src="brand/valesta-logo.svg" alt="Valesta" height="64">
  </picture>
</p>

# Valesta

Italiano: [README.it.md](README.it.md)

**Valesta (Value Estate Assistant)** is a property valuation app for professional valuers. You describe the property and
add similar properties from the market. Valesta calculates the market value with the sales comparison approach, shows how
solid the value is, and makes an A4 report that you check and sign.

Valesta works on **Windows**, on **Android** and, as a **web app**, on a Mac, an iPhone, an iPad and every computer with a
browser. It is free, it needs no account and it works offline.

[Install](#install) · [First valuation](#first-valuation) · [Videos](#videos) · [Screenshots](#screenshots) · [Features](#features) ·
[Phone and computer](#phone-and-computer) · [AI](#ai) · [Method](#method) · [Data and privacy](#data-and-privacy) ·
[Build](#build) · [Documentation](#documentation)

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/app-overview.en.dark.webp">
    <img src="docs/images/app-overview.en.webp" width="880" alt="Valesta on a computer and on a phone. On the computer, the market value of the example, €227,000, with its range and the value that each comparable gives. On the phone, the site visit: the rooms with their area and their photos.">
  </picture>
</p>

## A support tool, not a substitute

> **Valesta supports the property valuer. It does not replace the valuer.**
>
> The valuer must verify the data that the valuation uses and the report publishes, and must correct them when necessary.
> This includes the data that the AI proposes, the comparables, the default coefficients and the rules of each country.
> A result is a draft until the valuer verifies it. The valuer stays responsible for the data, the method and the conclusions.
>
> For the warranty and the liability, read sections 15 and 16 of the [LICENSE](LICENSE).

These items are still open:

- native speakers must review the interface and report texts beyond English, Spanish and Italian;
- local professionals must validate the rules of the 19 countries;
- before you use the map and address services for your work, read their terms of use.

## Install

Open **[domestone-ai.github.io/Valesta/install](https://domestone-ai.github.io/Valesta/install/)** on the device where you
want Valesta. The page knows the device and shows the steps for it, in 17 languages.

| Device | What you install | Requirements |
|---|---|---|
| Windows | `Valesta-Setup-1.2.0.exe` | Windows 10 or 11, 64-bit. No administrator rights |
| Android phone or tablet | `Valesta-1.2.0.apk` | Android 7.0 or later |
| Mac, iPhone, iPad, Linux, Chromebook | The [web app](https://domestone-ai.github.io/Valesta/) | Safari, Chrome, Edge or Firefox, a version of 2024 or later |

The files are also in the [latest release](https://github.com/domestone-ai/Valesta/releases/latest). `SHA256SUMS.txt`
gives the checksum of each file. `Valesta-MCP-1.2.0.zip` is only for the connection with an AI program: see [AI](#ai).

- **Windows shows a notice.** Select **More info**, then **Run anyway**. The notice shows because the installer has no paid
  digital signature. Do this only for a file from this repository.
- **The notice does not have Run anyway.** The protection **Smart App Control** of Windows 11, or a rule of your company, can
  stop the apps without a digital signature. Use the [web app](https://domestone-ai.github.io/Valesta/).
- **On Android the browser shows a notice.** The browser can say that the file might be harmful, because the app does not come
  from a store. Select **Download anyway**. Do this only for a file from this repository.
- **On the phone nothing happens.** On Samsung phones, the protection **Auto Blocker** can stop the apps that do not come
  from a store. The installation page tells you what to do.
- **An old browser.** Valesta needs Chrome or Edge 111, Firefox 121 or Safari 16.2, or a later version. On Android it needs
  Android System WebView 111 or later, which the Play Store updates. With an older one, Valesta tells you what to do.
- **The web app keeps the valuations in the browser.** Safari deletes the data of a website that you do not open for 7 days.
  Thus install the web app, and keep a copy of each valuation with **Save**.
- **A new version.** In the app for Windows or Android, open the menu **⋯** and select **New versions**: the page tells you if
  there is one. Install it over the old one, and the valuations stay. The web app gets it by itself.
- **Version 1.0.0 or 1.1.0 on Android.** Version 1.2.0 has a new signing key, and thus it cannot replace them: the phone says that
  the app is not installed. In the old app, press **Save** in each valuation and send the file to your e-mail. Then uninstall the
  old app, install the new one and open the files.

## First valuation

1. Open Valesta and select **Try it with your property**. To look at a complete valuation first, select **See the example**.
2. **The property.** Write the address, the type and the area.
3. **The comparables.** Write the price and the area of three similar properties. With six, the value is more solid.
4. **Value and PDF.** Read the value and where it comes from. Do the checks. Then select **Create the PDF**.

You can also dictate the data, add a document, take the photos with the phone, or bring the answer of the chat of your AI.
**All the steps** opens the complete path, with 14 steps, for a full report.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/app-comparables.en.dark.webp">
    <img src="docs/images/app-comparables.en.webp" width="880" alt="The comparables of the short path. Each one has its price, its area, its address, the link of its listing and its price per square metre.">
  </picture>
</p>

## Videos

Four short videos show who Valesta is for, what it does, the whole way from the first click to the PDF, and how to connect
your AI. Every sentence comes with the action in the app. A computer voice reads them: GitHub starts a video without sound, so switch
it on in the player. The words are on the screen too, and you can [read them](docs/videos/text.en.md). The data are invented.

<table>
<tr>
<td width="50%" valign="top">

**1. Who it is for** · 1:26

https://github.com/user-attachments/assets/af633bf9-8383-4102-bd5d-2347fc42f303

</td>
<td width="50%" valign="top">

**2. What it does, and where it stops** · 2:04

https://github.com/user-attachments/assets/d1a0bec0-6cd5-4ddf-b26e-d05b8889ba51

</td>
</tr>
<tr>
<td width="50%" valign="top">

**3. How it works** · 2:38

https://github.com/user-attachments/assets/9b045adf-f116-478e-b419-31ce9811e552

</td>
<td width="50%" valign="top">

**4. Connect your AI** · 2:59

https://github.com/user-attachments/assets/f078d5e0-c565-4093-ab1a-462cacbef56a

</td>
</tr>
</table>

## Screenshots

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/app-steps.en.dark.webp">
    <img src="docs/images/app-steps.en.webp" width="880" alt="The complete path: the levels of each comparable for the twelve factors and, next to them, the page of the report that the step changes.">
  </picture>
</p>

<p align="center">
  <img src="docs/images/app-report.en.webp" width="880" alt="Three pages of the report: the cover; the summary, with the value, the comparables and the quality of the estimate; the uncertainty of the value.">
</p>

The screenshots show an example valuation. Its persons, addresses and comparables are fictitious.

## Features

- **Short path and complete path.** A value and its report in three screens. The 14 steps of the complete valuation are one
  click away, with a live preview that shows the page of the report that you change.
- **Site visit.** One room at a time, with the photos and the measurements together. Each photo has its place and its
  position in the report.
- **Comparables.** A card for each comparable, with its source, date, price, area and condition. A table compares all of
  them. You include or exclude each one with one switch.
- **Adjustment.** Homogenisation factors for each comparable, with their origin and source. The levels follow the data until
  you set them. A datum that nobody gave has no effect. The location stays your decision.
- **Value and uncertainty.** Weights from reliability and similarity, a choice of estimators, a confidence interval, a Monte
  Carlo simulation (P10–P90) and a leave-one-out analysis.
- **Other approaches.** Income capitalisation, depreciated replacement cost and residual value, with a reconciliation by
  weights.
- **Checks.** Document checks (title, easements, planning, cadastre, energy) with the documents of the country, and a quality
  score from A to E.
- **Reports.** A4 reports in 17 languages, with automatic page fitting, a technical sheet and attached documents. The report
  says only what the data say: with few data, it is shorter. Two report models: one for the client, one for banks and
  valuers. Export to PDF, HTML or a digital file (ZIP).
- **Style and brand.** Agency profiles (white label) that you save, rename, duplicate and move to another device as a file. A
  cover designer with layers (background, shade, pattern, logo and texts) and a contrast check. Font pairs, text size,
  spacing and the logo of the page headers.
- **Countries.** The rules of 19 countries: currency, area basis, standards and typical documents. The rules are drafts until
  local professionals validate them.
- **Phone and computer.** The valuation goes from one to the other with a QR code. See [Phone and computer](#phone-and-computer).
- **AI, if you want it.** It reads documents, photos and dictation and fills in the fields. Each change is a proposal that you
  accept, correct or reject. See [AI](#ai).
- **Interface.** 17 languages, a light, a dark and an automatic theme, keyboard access, and layouts for computer, tablet and
  phone.
- **Privacy.** No account, no server of Domestone, no usage statistics. Outside services work only after you turn them on.

## Phone and computer

Take the photos and the measurements on site, and write the report at your desk. There are three ways:

| Way | What you do | Without a network |
|---|---|---|
| **The browser of the phone** | In Valesta for Windows, select **Connect the phone**. Point the camera of the phone at the QR code. The valuation opens on the phone, with nothing to install. | No |
| **The Android app** | In the app, open the menu **⋯**, select **Connect to the computer** and scan the QR code. Or scan it with the camera of the phone, and in the page that opens touch **Open in the Valesta app**. | Yes: the data go to the computer when the phone finds it again |
| **A file** | **Save** makes a file with the valuation and its photos. Open the file on the other device. | Yes |

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/app-phone.en.dark.webp">
    <img src="docs/images/app-phone.en.webp" width="880" alt="Three screens of a phone: a room of the site visit with its sides, its area and its photo; the value with its range; the report.">
  </picture>
</p>

- For the QR code, the phone and the computer must be on the same network (Wi-Fi).
- The data go directly from one device to the other, encrypted. The key is only in the QR code, and there is no server
  between them. Show the code only to persons who can see your valuations.
- When you change the same value on the two devices, the most recent one stays. Valesta shows both values, and keeps a copy
  of the valuation as it was before.
- The connection with the QR code goes through Valesta for Windows. In a browser on a Mac, use a file.

## AI

The AI is a help that you can turn on, not a condition: Valesta calculates the value without it. An AI reads your documents,
photos and notes, fills in the valuation, looks for comparables and reviews the report. Each change is a proposal: you
accept it, correct it or reject it. The report says that you used AI and how much of it you reviewed.

You choose the AI. There are two groups and three ways:

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/ai.en.dark.svg">
    <img src="docs/images/ai.en.svg" width="680" alt="Three ways to use an AI with Valesta: copy and paste with a chat, the assistant inside Valesta, an AI app connected to Valesta. Each one gives proposals, and you accept, correct or refuse them. Cloud AI services receive what you send; with a local AI the data stay on your computer.">
  </picture>
</p>

| | Cloud AI services (e.g. Claude, ChatGPT, Gemini) | Local AI (e.g. Qwen, DeepSeek, Glimmer) |
|---|---|---|
| **1. Copy and paste** | With the chat that you already use, a free one too | With the chat of your program |
| **2. The assistant in Valesta** | With the key of the service. You pay the service for what you use | With a program on your computer. No key and no cost |
| **3. Your AI program, connected** | With your subscription, when the service allows it | With a program that can use MCP servers |
| **Where the data go** | To the service, after your consent | They stay on your computer |

1. **Copy and paste.** Select **Prepare with your AI**. Copy the instruction, and give it to the chat with your data. Then
   paste the answer into Valesta.
2. **The assistant in Valesta.** Open the **AI assistant** and select **Connect an AI**. Select a service or a program, and
   follow the steps on the screen.
3. **Your AI program, connected.** Install [Node.js](https://nodejs.org) 20 or later. Download `Valesta-MCP-1.2.0.zip` from
   the [latest release](https://github.com/domestone-ai/Valesta/releases/latest). Then add the server to your AI program:
   the AI program fills in the valuation, and you see the changes in Valesta while they occur. It works on a computer only.

The [AI guide](docs/ai/README.md) gives the steps for each service and each program, the data protection and the solutions to
problems.

> **CAUTION:** Do not make the MCP server available on the internet. Other persons could then read and change your
> valuations.

## Method

Valesta estimates the market value with the **sales comparison approach with homogenisation coefficients**. The
engine follows these steps:

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/method.en.dark.svg">
    <img src="docs/images/method.en.svg" width="680" alt="From the prices to the value, as an arch of six stones: comparables, cleansing, unit prices, homogenisation, weights and estimate hold the market value. Then: how solid the value is, and the other approaches.">
  </picture>
</p>

1. **Cleansing.** Valesta corrects asking prices with the negotiation coefficient. It brings each price to the
   valuation date with the time trend. It takes away the value of annexes, for example a parking space.
2. **Unit prices.** Valesta divides each price by the area of the comparable, on the area basis of the country.
3. **Homogenisation.** For each factor (location, floor, condition, energy class and others), you rate the subject
   and each comparable. Each difference in level changes the unit price by a coefficient δ.
4. **Weights.** Each comparable gets a weight from the reliability of its source and from its similarity to the
   subject. A comparable with a large gross adjustment gets a small weight.
5. **Value.** The estimator (for example the weighted mean) gives the unit value. The confidence interval shows the
   precision of the estimate. Valesta adds the annexes again and rounds the value.
6. **Uncertainty.** A Monte Carlo simulation varies the inputs and gives the P10–P90 range. A leave-one-out analysis
   shows the effect of each comparable.

The income, cost and residual approaches give more values. A reconciliation by weights gives the final value. The
report shows the method that you applied, the sources of the coefficients and the steps of the calculation.

The method relates to IVS 2025, the RICS Red Book and EVS 2025. Valesta reports are not official appraisals for
mortgage lending.

- [Methodology](docs/methodology/README.md): formulas, parameters, sources and the rules of the 19 countries.
- [Technical paper](docs/methodology/paper/valesta-method.en.md): the method as a paper, with a worked example.

## Data and privacy

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/privacy.en.dark.svg">
    <img src="docs/images/privacy.en.svg" width="680" alt="Valuations, photos and reports stay on your device. The phone and the computer speak to each other on your network, encrypted. Five outside services are off until you turn them on: maps, address search, public data for the assistant, dictation of a browser, AI service. Domestone receives nothing.">
  </picture>
</p>

- Valesta keeps valuations, photos and settings on your device. Domestone receives nothing: no server, no account, no usage
  statistics, no advertising.
- All the outside services are off. You turn on each one when you need it, and Valesta tells you before who receives what.
  **Privacy and outside services**, in the menu **⋯**, shows them and turns them off:
  - maps, from the national mapping service of the country of the property;
  - address search, with OpenStreetMap Nominatim or a service that you choose;
  - public geodata for the assistant (OpenStreetMap Overpass through Private.coffee, Spanish Cadastre);
  - voice dictation of the browser, when the browser cannot recognise speech by itself;
  - your cloud AI service, with your own key. Valesta asks for your consent before the first message. The client’s name and
    the agency’s contact details stay on your device, unless you decide otherwise.
- With a local AI, the data stay on your computer.
- Between the phone and the computer, the data go on your network, encrypted.
- Exported HTML reports contain their maps as images. A person who opens them contacts no outside service.
- The MCP server has the same defaults.
- GitHub Pages serves the web app. GitHub records the IP address of each visit for security
  ([GitHub Docs](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages)).
- The example valuations and the example agencies are fictitious.

The [privacy policy](https://domestone-ai.github.io/Valesta/privacy/) says all this in English and in Italian.

## Build

### Requirements

- Python 3.11 or later.
- Node.js 20 or later.
- For the Android app: JDK 21 and the Android SDK (`native/setup_toolchain.py` installs them next to the repository).

### Commands

```text
python -I build.py                                    # dist/: single-file app, web app (PWA), MCP server
for f in tests/*.test.js; do node --test "$f"; done   # unit tests
npm ci --ignore-scripts                               # development tools: ESLint, playwright-core
npx eslint src/js src/install desktop mcp tests e2e   # lint
node --test e2e/*.test.js                             # end-to-end tests in the installed Chrome or Edge
node .github/scripts/compliance-check.mjs             # licences, headers, secrets, data
```

| Output | Command | Result |
|---|---|---|
| Single-file app | `python -I build.py` | `dist/Valesta.html`: open it in a browser, also offline |
| Web app (PWA) | `python -I build.py` | `dist/Web/`: put it on a web server with HTTPS |
| MCP server | `python -I build.py` | `dist/mcp/` |
| Windows app | `npm --prefix desktop ci`, then `npm --prefix desktop run dist` | `dist/windows/Valesta-Setup-1.2.0.exe` |
| Android app (test) | `.\native\build-android.ps1` | `dist/android/Valesta-1.2.0-debug.apk` |
| Android app (release) | `.\native\build-android.ps1 -NewKey` once, then `.\native\build-android.ps1 -Release` | `dist/android/Valesta-1.2.0.apk` and `.aab` |

The release key of the Android app stays outside the repository. The build asks for its password and does not write it
to disk.

The iPhone and iPad app (`native/ios`, iOS 18 or later) is not published yet. To build it, you need a Mac with Xcode 26:
`npm --prefix native ci`, `npm --prefix native run ios`, then open `native/ios/App/App.xcodeproj`. The workflow
`.github/workflows/ios.yml` builds it on a Mac of GitHub and tries it in the simulators.

### Architecture

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/modules.en.dark.svg">
    <img src="docs/images/modules.en.svg" width="680" alt="The modules. In the page: editor.js, store.js, phone.js, maps.js. They ask the core, which has no page and no network: report.js, review.js and method.js ask engine.js, that computes the value. The assistant and the MCP server use the same tools, aitools.js.">
  </picture>
</p>

More detail: [docs/architecture.md](docs/architecture.md).

### Repository layout

| Folder | Content |
|---|---|
| `src/` | The app: HTML template, styles, JavaScript modules, interface and report texts in 17 languages |
| `tests/`, `e2e/` | Unit tests (Node.js) and end-to-end tests (Chrome or Edge, playwright-core) |
| `desktop/` | Valesta for Windows (Electron) |
| `native/` | Valesta for Android, and for iPhone and iPad (Capacitor) |
| `mcp/` | The MCP server, for the AI programs that can use one |
| `docs/` | Methodology, AI guide, design system and other documents |
| `tools/` | Development tools: fonts, paper, screenshots |
| `brand/` | Logos and icons (not under AGPL-3.0, see [brand/README.md](brand/README.md)) |
| `LICENSES/` | Licence texts of third-party components |

## Support and feedback

- **Feedback**: menu ⋯ → **Help** → **Send feedback**. Copy the text, or open a public issue on GitHub. The app sends
  nothing by itself.
- **Support the project**: a star on GitHub helps. The app asks rarely and only after real use: see
  [docs/support-and-feedback.md](docs/support-and-feedback.md).
- **Security problems**: report them in private, as [SECURITY.md](SECURITY.md) tells you.

## Documentation

| Document | Content |
|---|---|
| [docs/methodology/](docs/methodology/README.md) | The valuation method, its sources and the country cards |
| [docs/ai/](docs/ai/README.md) | AI in Valesta: the three ways, step by step |
| [docs/architecture.md](docs/architecture.md) | Modules, build, platforms and data flows |
| [docs/design-system.md](docs/design-system.md) | Colours, type, components and layout of the interface |
| [docs/motion-guidelines.md](docs/motion-guidelines.md) | Motion of the interface |
| [docs/support-and-feedback.md](docs/support-and-feedback.md) | Help, the support invitation and the feedback form |
| [mcp/README.md](mcp/README.md) | The MCP server: options, tools and security |
| [CHANGELOG.md](CHANGELOG.md) | Changes of each version |

## Contributing

We accept contributions under the [Contributor License Agreement](CLA.md). Read [CONTRIBUTING.md](CONTRIBUTING.md)
and the [Code of Conduct](CODE_OF_CONDUCT.md) first.

## Licensing

Valesta is free software: you can redistribute it and/or modify it under the terms of the GNU Affero General Public
License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later
version.

The names “Domestone” and “Valesta” and their logos are not licensed under AGPL-3.0. As an additional term under
section 7(e) of the AGPL-3.0, Domestone S.r.l. declines to grant rights under trademark law for them. They remain the
property of Domestone S.r.l.

Contributions are accepted only under the project Contributor License Agreement (CLA), which grants Domestone S.r.l.
the right to use, maintain, distribute and relicense contributions in future versions.

See [LICENSE](LICENSE), [NOTICE](NOTICE) (third-party components; their licence texts are in [LICENSES/](LICENSES)),
[CLA.md](CLA.md) and [TRADEMARK_POLICY.md](TRADEMARK_POLICY.md).

Copyright (C) 2026 Domestone S.r.l.
