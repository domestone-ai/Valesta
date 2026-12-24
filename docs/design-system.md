# Design system

This document describes the visual system of the Valesta interface: colour tokens, type, spacing, components, header,
screens, workspace layout and themes. Motion has its own document: [motion-guidelines.md](motion-guidelines.md).

## 1. Principle

> A precise, quiet professional tool, with a final document that has a strong editorial identity.

- **The app** gives precision, clarity, speed and control.
- **The report** gives authority and transparency. It has its own identity (paper, agency profile). It does not follow
  the theme of the app.

The quality comes from the precision of the system, not from effects. Four rules help a person who opens the app for
the first time:

- **The next step is always in sight.** Each screen has one main button.
- **What is rare is closed.** A closed part says in its line what it holds.
- **No question that Valesta can answer.** An action is done at once, and "Undo" takes it back.
- **No button does nothing.** When a device or a browser cannot do an action, the app says why and what to do.

## 2. Colour: "Carta e inchiostro"

The interface uses ivory paper, sepia ink and a terracotta accent. The accent is used sparingly. The petrol-green
brand stays on the logo and on the reports.

There is one source of truth: `src/css/app.css`, blocks `:root` (light) and `:root[data-theme="dark"]` (dark).

- **`--ui-*`**: the values that the components use.
- **`--color-*`**: the semantic layer, aliases of the `--ui-*` values. New code uses these names.

| Semantic token | Variable | Light | Dark | Use |
|---|---|---|---|---|
| `--color-canvas` | `--ui-bg` | #F9F4EA | #1C1814 | background of the app |
| `--color-surface` | `--ui-panel` | #FFFDFA | #25201B | panels, cards, header |
| `--color-surface-secondary` | `--ui-surface-2` | #F7EFE2 | #2C2621 | hover, secondary areas |
| `--color-surface-raised` | `--ui-raised` | #FFFDFA | #2C2621 | menus, dialogs, popovers (with a shadow) |
| `--color-surface-sunken` | `--ui-surface-3` | #F1E9DE | #342D27 | tracks of segmented controls |
| `--color-text-primary` | `--ui-text` | #27221D | #F0E9D9 | text |
| `--color-text-secondary` | `--ui-ink-2` | #4D4640 | #D5CDC0 | labels, navigation items |
| `--color-text-muted` | `--ui-muted` | #665F58 | #A99F91 | help text, metadata |
| — | `--ui-faint` | #6F6962 | #A0988F | micro text, "to do" states |
| `--color-border-decorative` | `--ui-border` | #E1D8CB | #403933 | dividers, card borders |
| `--color-border-control` | `--ui-line-2` | #898077 | #7D766D | field borders (3:1 or more) |
| `--color-brand` | `--ui-brand` | #0E5A4E | #7AC8B4 | brand (logo, reports) |
| `--color-action-primary` | `--ui-accent` | #8B5535 | #DA966C | primary action, links, current step |
| `--color-action-primary-hover` | `--ui-accent-deep` | #794424 | #EBA67B | primary action on hover |
| `--color-selection` | `--ui-accent-50` | #F6E6DA | #3C291D | selected item |
| `--color-focus` | `--ui-focus` | #8B5535 | #DA966C | keyboard focus ring |
| `--color-success` | `--ui-green` | #576B4C | #90A87E | step complete, positive result (sage) |
| `--color-warning` | `--ui-warn` | #865E12 | #C59A4B | open checks, warnings (ochre) |
| `--color-danger` | `--ui-danger` | #A63D37 | #E9847E | errors, delete (brick) |
| `--color-info` | `--ui-info` | #496982 | #83A5BB | information (dusty blue) |
| `--color-ai` | `--ui-ai` | #794D80 | #C8A1CE | AI assistant and its proposals (warm plum) |

### Rules for colour

- **One role, one treatment.** Terracotta is for the primary action, links and the current step. Selection uses a pale
  tint with a bar at the side. Completion uses sage. Data quality is a number with its class in an outlined box.
- **Plum** is only for the AI.
- **Surfaces**: no decorative gradients, no transparency, no blur. Cards have a border and no shadow. A shadow shows
  elevation only: menus, dialogs, drawers, pages of the preview.
- **Always light**: logos and signatures shown as images (`--ui-paper*`) and the map (`--ui-map-*`). An empty image
  box follows the theme.

### Contrast

`tests/theme.test.js` checks the contrast of every pair that the components use, in both themes (WCAG 2.x).

| Theme | Text (limit 4.5:1) | Controls, states and focus (limit 3:1) |
|---|---|---|
| Light | 4.75:1 or more | 3.40:1 or more |
| Dark | 5.19:1 or more | 3.33:1 or more |

This is an automatic check. Tests with screen readers and with users are still necessary.

## 3. Type

- **Families.** **Inter** for the interface and the data. **Literata** for the titles of the screens and for the value.
  The fonts are in the app (SIL Open Font License 1.1). The app loads no remote fonts.
- **Three separate scopes.** The "Valesta" wordmark is the SVG of the brand. The fonts of the report are set in
  "Style and brand" and apply to the document only.
- **Scale**:

  | Role | Size / line height, weight |
  |---|---|
  | Title of the first screen | 44 px Literata 600 (30 px on a phone) |
  | The value on the Result step and in the short path | 46 px Literata 600 (38 px on a phone) |
  | Title of the step | 28/34 px Literata 600 (22 px on a phone) |
  | Title of a card or section | 15/21 px, 600 |
  | Value in the header, key figures | 16/20 px, 600 |
  | Body text and fields | 14/20 px, 400 (fields: 16 px on phones) |
  | Labels, navigation items, secondary tables | 13/18 px, 500 |
  | Micro text, badges, metadata | 12/16 px |
  | Eyebrows (phase and step, menu groups) | 11/16 px, 600, spaced capitals |

- **Weights.** 400 for text, 500 for labels and summary values, 600 for titles, values and selected items. 700 only for
  the labels on the map and for the code of a language.
- **Numbers.** Tabular figures for prices, areas, statistics, coefficients, counters and tables. Align them to the
  right when people compare them. Every value and range shows its unit. In a field, only a
  number has them: with them, the hyphen of a name stands apart from its letters.
- **Labels.** A placeholder is never the only label of a field.
- **17 languages.** Prices, percentages, decimals and dates follow the rules of each language (`src/js/i18n.js`). A long
  word can break only at a soft hyphen. No text is cut on a phone or on a small laptop: the browser tests examine this.

## 4. Spacing, sizes, radii

- **Scale `--sp-*`**: 4, 8, 12, 16, 24, 32, 48 px.
- **Distances**: label to field 6 px; related fields 12–16 px; cards and sections 24 px; card padding 20 × 24 px.
- **Fields**: 40 px high, with 16 px text on phones. **Buttons**: 38 px (32 px for the small version, 46 to 52 px for
  the main button of the first screen and of the short path). On touch screens: 42 px or more (38 px for the small version).
- **Radii**: 6 px for fields, 8 px for buttons, 10 px for cards and panels.
- **Work area**: padding of 28 px at the top and 32 px at the sides (24 px up to 1440 px).

## 5. Components and states

- **States of every control**: rest, hover, visible focus, pressed, selected, disabled, error. "Selected" is never a
  colour only.
- **Buttons**: primary is solid terracotta; secondary has an outline; AI is plum; disabled uses a sunken surface and
  the "not allowed" cursor, never opacity only.
- **Icons**: an icon stands at the height of the words beside it, or of their first line, at every size of the letters.
- **Equal choices**: when the person decides what leaves the device, no choice has more weight than the others. The buttons of
  "Privacy and external services" are all secondary.
- **Delete**: a quiet bin icon, always visible. It turns brick red and marks the row on hover or focus.
- **Fields**: the control border is 3:1 or more. On hover the border gets darker. On focus the ring and the accent
  border show. A field that is not valid has an error border and an error background. In tables, editable cells look
  like fields also at rest. A list of choices has the ground of the other fields. Safari on a Mac makes a grey
  button of it, so there the app draws the arrow.
- **States of the steps**: a shape and a name for screen readers.

  | State | Shape | Colour |
  |---|---|---|
  | Complete | ✓ full circle | sage |
  | In progress (started, essential data missing) | ◐ half circle | secondary text |
  | Open checks, also when optional | ▲ triangle, with the number of checks | ochre |
  | To do | ○ empty circle | faint |
  | Optional | ◌ dashed circle | faint |
  | Current | pale background, bar at the side, weight 600 and `aria-current="step"` | — |

- **Counters**: "2/4" for a phase means complete steps without open checks ("2 of 4 steps complete"); "7/9" on the
  comparables means included of total.
- **Foot of the sidebar**: the completion of the essential data, and the open checks ("3 open checks", which opens the
  Checks tab).
- **Comparables**: a table on a computer, with the form of the selected comparable under it. From the left: the switch
  "In the calculation", the ID, location with distance and source, asking price with its price per m², area, base price
  per m², factors, adjusted price per m² (bold). The factors show in ochre when the gross adjustment is above 35 %. On a
  phone each comparable is a card: a touch opens its form. The numbers come from the engine.
- **Levels** (−−, −, =, +, ++): five buttons in a row, with the word for the selected one. A level that comes from the data
  says so. "·" shows a factor without data: it is never written as equal. The matrix of the Adjustments step has a column
  for each comparable, and the head of the column selects it.
- **Value on a line of prices**: a point for each comparable, a band for the range, a line for the value. A touch on a
  point shows its comparable. The drawings of the solidity use the same marks.
- **Choice of one in a few** (type, country, language, purpose): buttons that show the name and the value. Each one opens a
  list with a search.
- **Three answers** (yes, no, not stated): one control in three parts. "Not stated" is the start, and it is neutral in the
  calculation.
- **Photos**: a grid in the order of the report. Each photo has its number, its place, its caption and the star of the
  cover. A photo changes its place with the mouse, a finger or the arrow keys.
- **Closed parts**: a line with the title, what the part holds and an arrow. A part that a person opened stays open.
- **Notices**: at the foot of the window, with their action, for example "Undo". On a phone the action is under the words. A
  notice does not take the focus.
- **Questions**: only before an action that nothing can take back. They have a window of their own, never the one of the
  browser. The main button says the action, for example "Delete".
- **Proposals of an AI**: plum, with the value before and the value after, in words. "Accept", "Edit" and "Reject" are in one
  row, at the same size.
- **Switch** (`role="switch"`): on, terracotta track with the knob on the right; off, sunken track with a control
  border.
- **Options with a description** (report models, starting points of the cover, font pairs): a name, one line on what
  it does, `aria-pressed`. The selected option has a border, the selection tint and a tick.
- **Section tabs** (Style and brand step): `role="tablist"`. The arrow keys, Home and End move between the tabs; only
  the selected tab is in the Tab order. The selected tab has an accent line and `aria-selected`. Each section starts
  with one sentence that says what it does. The device keeps the section (`valesta-style-section`).
- **Choice rows**: buttons with `aria-pressed`. The selected button has the accent border and the selection tint. A
  sentence under the row says what the choice does. When the title of the group already names the choice, the row has
  an accessible name and no visible label.
- **Sliders**: the value with its unit is next to the slider and changes while the slider moves (mm, %, °).
- **Colour choice**: swatches for the brand colours (each with an accessible name), then a colour picker and a hex
  field. A brand colour follows the brand; any other colour stays fixed.
- **Contrast note** (cover texts): the ratio and a verdict, in ochre below 4.5:1, in a live region (`role="status"`).
- **Profile bar**: the profile in use, its state (saved, unsaved changes, included example) in a live region, and
  "Save to the profile", "Save as new…" and "Rename". The main button is the one that saves the changes.
- **Name window**: a small window, also on a phone. The name field has the focus and its text is selected. Enter
  saves; Escape, ✕ and "Cancel" close the window without a change.
- **Paper samples**: the font sample, the logo and a signature image are white also in the dark theme, because they
  show paper.
- **Field errors**: a message under the field, with `aria-invalid` and `aria-describedby`. It goes away when the value
  can be read.
- **Location map**: 360 px high; it can grow to 640 px (`valesta-map-big`). Zoom, centre and "My position" are on the
  map. When the outside maps are off, a low drawing of the position is in its place.
- **Preview toolbar**: zoom in percent, then icons with a name: fit width, fit page, chapters, pages with a smaller text,
  follow the step, full screen. The device keeps the zoom, the choice and the position (`valesta-preview`). At every zoom the
  preview breaks the lines as the paper does.

## 6. Header

The zones, from left to right:

1. **Navigation**: the icon goes to the list of valuations, with "Valuations /".
2. **Valuation**: the title (address · floor · town) and, under it, country · language · property type. Each one opens
   its choice. The three show in this order, and only those that have room for all their words: none is cut.
3. **State**: "Market value · 3 open checks" with the value, and "Quality 81/100 · B" (accessible name "Quality check:
   81 out of 100, grade B"). The score is 100 minus the penalties of the checks. The grade goes from A to E.
4. **Tools**: search and commands ("Search or go to…", Ctrl K), the AI assistant, the link with the phone, undo and redo.
5. **View**: the three workspace modes.
6. **Actions**: "Export" and the menu.

A screen shows only the zones that it needs. The first screen has the brand, the search, the phone and the menu. The short
path and the site visit have no state, no view and no "Export": an eye opens the report.

When space is short, the title of the valuation stays on a computer: from 920 px on, a usual address is whole in the 17
languages. These items go first, in this order: the text of the search (below 1720 px; the icon stays, with a tooltip), the
text mark (below 1600 px), "Valuations /" (from 1400 px down), the quality (from 1340 px down), the names of the figures (from
1240 px down), undo, redo and the word of the assistant (from 1080 px down). On a phone the header has the icon, the title with
the value, the assistant, the report and the menu. On its side, a phone has "Export" too; the link with the computer is in the
menu.

## 7. Screens and workspace layout

- **First screen.** Who opens Valesta for the first time sees what it does, two buttons ("Try it with your property", "See the
  example"), how it works in three steps, and the notice that Valesta is a support tool. Who has worked with it sees the
  last valuation, then the others as cards with their value and what they still need.
- **Short path.** Three screens: the property, the comparables, the value and the PDF. A bar at the foot has the value and the
  main button. "All the steps" opens the complete path; the data are the same.
- **Complete path.** Four phases (Property, Market, Analysis, Report) with fourteen steps.
- **Site visit.** One room at a time, for a phone in one hand: photos, sides and area together, then the building, the
  equipment and the notes.
- **Phone.** A bar at the foot has the visit and the four phases. The steps of the phase are in a line at the top, and it
  moves with a finger. The button of the next step stays above the bar. The panels are sheets.

**Width by task.** Forms are 800 px wide. Comparables, adjustment, methods, result, checks and the list of valuations
go up to 1120 px. The width comes from `data-view` on `#tab-body`, not from the width of the window.

**Three modes** above 1240 px, from the control next to "Export":

1. **Form**: steps and form, document closed.
2. **Form + document** (default): the form keeps its width (800 px, 720 px on medium screens); the document takes the
   rest, at least 400 px.
3. **Document review**: the form stays in a column of 520 px, the sheet goes up to 125 % and the steps go in a drawer.

**Steps drawer.** The steps become a drawer when the sidebar (216 px), a 720 px form and a 400 px document do not fit
(below about 1390 px), in Document review, and on a tablet in portrait. The "Steps" button at the top of the step
strip opens it. Select a step, click outside or press Esc to close it. The list always has the current step in sight.

**Divider.** Drag it with the mouse, or use ← → (24 px), Shift + ← → (96 px), Home and End (limits), Enter or a double
click (default width). The form is never narrower than 520 px. The device keeps the mode and one width for each mode
(`valesta-layout`). Menu → View → "Reset the layout" sets the default values again.

**Narrow screens.** From 1240 px down the document is a drawer on the right. From 760 px down the app uses the phone
layout. Form grids follow the work area (container queries): 4 columns, then 2, and 1 for the long fields on a phone.
On the first screen the main button is in sight without scrolling, also on a tablet held upright and on a phone on its side.

**Currencies.** Only the euro and the pound have a sign. The other currencies have a code (CHF, CZK, HUF), and some have many
digits: 231 600 000 HUF is a usual price. Amounts with a code have more room (`coded` in `editor.js` and `quick.js`, class
`long` in `app.css`). On a phone, the field of such an amount is a long field, and the value of the property has smaller letters
when it is long (`--n`). The example is in euros and leaves some fields empty. Thus `e2e/sizes.e2e.test.js` also opens a valuation
in the currency of other countries, with all the methods and with a long number in every field.

**A price per square metre.** Safari and Firefox can start a new line after the slash of `€/m²`. In the app, `PM2()` and `whole()` of
`editor.js` put a word joiner (U+2060) after the slash, and the price stays whole. In the report, the price is in a `<data class="nw">`,
because a PDF gives a word joiner back as a space. It is not in a `<span>`, because many boxes of the report have a style for `span`.
`report.css` holds the price only in Safari, in Firefox and in Russian. In the other languages Chrome does not divide it, and in Chrome a
part that cannot wrap switches off `text-wrap: pretty` in its paragraph. The walk of `e2e/edges.js` finds each unit that a browser can
divide in the app, also `kWh/m²`.

### Large letters

A person can enlarge the letters of the phone, and Valesta follows this choice:

- **Android** enlarges the letters of every app (Settings, Display, Font size): Samsung goes up to 200 %.
- **iPhone** enlarges the letters of its own apps (Settings, Display & Brightness, Text Size), and not those of a page. Thus
  `layout.js` reads the size of the iOS text style `body` and asks WebKit for the same percentage, up to 200 %. It does this at the
  start, and when the person changes the size while Valesta is open.
- **iPad**: WebKit accepts the percentage only when it opens the page as on a phone. The app does this when the letters are larger
  (`SceneDelegate.swift`). In Safari on an iPad, nothing changes.

`layout.js` measures the letters and writes the factor in `--letters`. `data-letters` on the page says how much room a line has,
because a narrow phone has fewer letters in a line:

| `data-letters` | When | Effect |
|---|---|---|
| none | up to 120 % | nothing changes |
| `large` | 120 to 145 % | words of the bars, circles and tags grow up to 125 %; titles grow up to 150 %; the bar of the short path has two lines; an amount has a line of its own, and the tag of a box goes below its title; the menu and the lists are wider, but never wider than the window; on a tablet, the top bar shows only icons and numbers, thus the title of the valuation stays in view, and the comparables are cards when the tablet is upright |
| `largest` | more than 145 % | also, fields and boxes that stand side by side go one under the other; a tablet shows the first screen in one column, the comparables always as cards, and a room without its two sides, as a phone does |

The percentages are for a window of 360 px or more. On 320 px, letters at 130 % count as 146 %.

- Text, fields and buttons always follow the choice of the person. A field is 40 px high, or 1.5 times its letters. Do not put a limit on them. Only some
  numbers have a limit on a phone, because a number must stay whole. A month and its price stop at 24 px, or at 20 px in a window narrower than
  360 px, because they stand side by side. The price per square metre on the card of a comparable stops at 22 px. An amount in a currency with a
  code stops at 24 px.
- The pages of the report are paper. They keep their sizes in points at every size of the letters. Android enlarges them too, thus
  their sizes are divided by `--letters-paper` (`report.js`, `brandCss`). On an iPhone, the percentage is not for them (`app.css`).
- A number stays on one line. A short word stays whole, because it is easier to read. Only a word of 12 letters or more can be divided, with a
  hyphen (9 letters or more in a window narrower than 360 px). An iPhone, an Android phone and Firefox have the dictionaries to divide words.
  Chrome on a computer can be without them, and then it does not show what a person sees: do the test in Firefox too.
- Each text stays in its box. What moves up and down does not move to
  the sides: only a table does, in a box of its own.
- The test is `e2e/letters.e2e.test.js`. It uses letters at 130, 170 and 200 %, and a phone of 320 px. `e2e/iphone.e2e.test.js`
  goes through every screen and every window with letters at 135, 150 and 200 %, and does the checks of `e2e/edges.js`.
  The walk also opens what is closed at first: a room of the visit, the list of the types, each section of the style, the checks.
  `e2e/sizes.e2e.test.js` does the same in languages with long words and with long numbers, from 320 px to a tablet. With
  `VALESTA_LANGS=1`, it uses the 17 languages, nine currencies and more sizes (300 walks: `VALESTA_JOBS` says how many at once).
  `e2e/ios.e2e.test.js` does the same with the settings of a simulated iPhone.

## 8. Themes

- **Choice**: Light, Dark and Automatic in menu ⋯ → **View**.
- **Start**: the page applies the theme before the first paint. The device keeps the choice (`valesta-theme`).
- **Dark theme**: warm brown-grey surfaces with clear steps (background #1C1814, panels #25201B, secondary and raised
  surfaces #2C2621) and ivory text.
- **Report and map**: the report stays on white paper with the colours of the agency profile. The map stays light,
  with no filter.
- **Browser bar and phone bars**: they take the colour of the header (#FFFDFA light, #25201B dark). The change is immediate.

## 9. Do not

- Generic SaaS dashboards, glassmorphism, decorative gradients, heavy shadows.
- Cards in cards without a function, badges everywhere, small text to fit more content.
- Slow or spectacular animations.
- Windows of the browser for a question (`alert`, `confirm`, `prompt`).
- One AI service in front of the others: cloud AI services and local AI are two equal groups.
- The same maximum width for all tasks.
- Changes to the brand identity (logo, petrol green of the reports).

## 10. Files

| File | Content |
|---|---|
| `src/css/app.css` | tokens, components, header, layout |
| `src/js/home.js`, `src/js/quick.js`, `src/js/visit.js` | first screen, short path, site visit |
| `src/js/photos.js`, `src/js/photogrid.js` | window of a photo, grid of the photos |
| `src/js/valueplot.js` | value on a line of prices, drawings of the solidity |
| `src/js/layout.js` | modes, divider, steps drawer, reset, size of the letters |
| `src/js/theme.js` | theme |
| `src/js/motion.js` | indicators that slide under the selected option (segmented controls, panel tabs) |
| `src/index.template.html` | header zones, controls, divider, theme script in `<head>` |
| `src/js/editor.js` | state of the value, quality, step states, step strip, `data-view`, focus, comparison view, font sample, field errors, preview tools |
| `src/js/ui_i18n.js`, `src/js/lang-ui/*` | labels in 17 languages |
| `src/install/*` | installation page, with the tokens and the fonts of the app |
| `e2e/steps.e2e.test.js`, `e2e/languages.e2e.test.js` | sizes on five screens, words in 17 languages |
| `e2e/letters.e2e.test.js` | large letters of a phone, narrow phone |
| `e2e/sizes.e2e.test.js`, `e2e/edges.js` | every screen and every window in other languages and currencies, on phones and tablets |
| `tests/theme.test.js`, `e2e/app.e2e.test.js` | contrast, layout, header and states |
| `tools/drawings/*`, `tests/drawings.test.js` | drawings of the documents |
| `tools/screens/*`, `tests/screens.test.js` | pictures of the app in the documents and in the stores |

## 11. Drawings of the documents

One program makes the drawings of the README and of the other documents: `docs/images/<name>.<language>.svg` for a light page and
`docs/images/<name>.<language>.dark.svg` for a dark page. They have the paper, the ink, the letters and the signs of the app.

- **Change a drawing.** Edit its words or its shapes in `tools/drawings/drawings.js`. Then run `node tools/drawings/build.js`. Do not
  edit the SVG files: `tests/drawings.test.js` compares them with the program.
- **A text does not fit.** The program stops and shows the text, its width and its room. Make the text shorter. Do not make the letters
  smaller: 15.5 units of 680 is the smallest size that a person can read on a phone.
- **Numbers.** They come from the calculation of the Italian example, not from the hand.
- **AI services.** Only the two groups: cloud AI services (e.g. Claude, ChatGPT, Gemini) and local AI (e.g. Qwen, DeepSeek, Glimmer).
- **Figures of the paper.** `tools/paper/figures.js` makes the four figures with the same pieces. Run `node tools/paper/build.js` after a
  change. The numbers come from the calculation of the example of the paper.
- **Use.** Give both themes and the words for a person who does not see the drawing:

  ```html
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/privacy.en.dark.svg">
    <img src="docs/images/privacy.en.svg" width="680" alt="Your data stay with you: …">
  </picture>
  ```

## 12. Pictures of the app in the documents

One program takes the pictures of the app: `docs/images/app-<name>.<language>.webp` for a light page and
`docs/images/app-<name>.<language>.dark.webp` for a dark page. They show the built app with the example of Modena, on the green
of the cover of the report.

| Name | What it shows |
|---|---|
| `overview` | the value on a computer, the site visit on a phone |
| `comparables` | the comparables of the short path |
| `steps` | the complete path, with the page of the report that the step changes |
| `phone` | a room of the site visit, the value and the report on a phone |
| `report` | three pages of the report. Paper has one theme, thus this picture has no dark one |

- **After a change of the interface.** Run `python -I build.py`, then `node tools/screens/build.js`. To take only some of them, write
  their names: `node tools/screens/build.js steps phone`.
- **Nothing real.** Persons, addresses and comparables are invented, and the links go to example.com. The photos of the rooms are
  the drawings in `tools/screens/rooms`.
- **Look at each new picture.** No text is cut in half at the edge of a window. If one is, change the height of the window in
  `PICTURES`.
- **Use.** As for a drawing: both themes and the words for a person who does not see the picture. The width is 880.
- **Stores.** `node tools/screens/store.js` puts the screens of an iPhone and of an iPad on the same green, with a title in
  Literata: see [native/store/README.md](../native/store/README.md).
