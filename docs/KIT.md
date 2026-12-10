# Working with a site built on cardsearch-kit

This file comes with the kit and is the same in every site. It is for whoever works on the site next,
person or agent.

## Commands

| Command | What it does |
|---|---|
| `npm ci` | Install. Node 22.18 or newer. |
| `npm run dev` | Development server with hot reload, under the base path. |
| `npm run build` | Type check, bundle, then write a page per card, `404.html`, `sitemap.xml`, `robots.txt`, `sw.js` into `dist/`. Stops when the data breaks the contract. |
| `npm run preview` | Serve `dist/` the way GitHub Pages does (base path, `404.html`). Port 4173, or `KIT_PORT`. |
| `npm test` | Everything below, in order. `KIT_WORKERS=4 npm test` keeps the browser tests to four browsers at a time, for a machine that is busy with other work. |
| `npm run lint` | oxlint (correctness, React hooks, accessibility). |
| `npm run test:data` | Node's test runner over `test/**/*.test.mjs`: the config, the cards, the assets, the kit's files. |
| `npm run test:unit` | Node's test runner over `src/**/*.test.ts`: the kit's (search, filters, sorting, URL state) and the site's own, kept beside the game as `src/game/<name>.test.ts`. |
| `npm run test:e2e` | Playwright (Chromium) against `dist/`, at 1280×800 and 390×844. Build first. `KIT_WORKERS=<n>` sets how many browsers run at a time (left out: half the processors). |
| `npm run visual:diff -- <git ref>` | Build that ref and the working tree, compare view by view, write `visual-report/index.html`. |
| `npm run data:check` | The data contract alone, with every problem listed. |
| `npm run data:schema` | Regenerate `data/cards.schema.json` after changing the fields. |
| `npm run data:accept` | Accept today's ids and names as `data/ids.snapshot.json`. |
| `npm run data:import -- <file.csv>` | Turn a CSV export into `data/cards.json`, by the declared fields. |
| `npm run count:names` | List every name the count may be told of what is used (`count.uses`), with what each stands for. |
| `npm run preview:image` | Screenshot the built front page into `public/preview.png` (the link-preview picture). |
| `npm run measure` | Measure the built site on a phone profile: bytes sent, requests, time to the first cards, the grid while scrolling. It says when the machine was too busy for the frame times to count. |
| `npm run kit:check` | Fails when a kit file was edited in this site. |
| `npm run kit:update -- <path to cardsearch-kit>` | Bring the site to a newer kit; prints what changed. |

Playwright needs its browser once: `npx playwright install chromium`.

## Layout

```
src/kit/        the kit: shared code. NEVER edit it in a site (rule 2).
  core/         pure logic, no React, runs in Node as it is: fields, search, filters, URL, checks, pages
  app/          the app: store (address ↔ state), theme, consent, the shell
  ui/           components: grid, filters, card parts, dialog, credits, footer
  i18n/en.ts    every text the kit shows, in English (count.ts: what a site with a count address says of it;
                note.ts and visit.ts: the note under a card and the line of a first visit, in a site in more than one language)
  styles/kit.css
src/game/       THE GAME: the only source folder a site edits
  config.ts     site names, base path, fields, filters, sorts, sections, icons, texts, test fixtures
  build.ts      what only the build and the workflow read: deploy, robots, the switch for pictures on a ground (the page does not get it)
  CardFace.tsx  how a card is drawn, from the kit's card parts
  parts.tsx     the site's own parts for the kit's places (may be left out)
  theme.css     colours, fonts, card type colours
  data.ts       loaders for card translations
data/
  cards.json            the cards
  cards.schema.json     generated from the fields (npm run data:schema)
  ids.snapshot.json     accepted id → name list (npm run data:accept)
  sources.json          where every file in public/ comes from
public/         icons/<token>.svg, art/<picture>, fonts/, the site icon and the link-preview picture when the site has them
scripts/        build-pages, serve, data, kit, publish, visual-diff, measure, import-csv (the kit's)
test/           data, assets and kit tests (the kit's; add your own files beside them)
e2e/            the inherited browser tests (the kit's; add your own specs beside them):
                site.spec.ts, count.spec.ts (the count without cookies, or that there is none),
                and languages.spec.ts for a site in more than one language
.github/workflows/site.yml   build, test, publish: THE SITE'S OWN, written once by new-site
kit.json        the kit's version and the hash of each of its files
```

## Rules

1. **The base path is set in one place:** `site.basePath` in `src/game/config.ts`. Vite, the page generator,
   the service worker, the tests and the app all read it from there.
2. **Never edit a kit file in a site.** `npm run kit:check` and `npm run test:data` fail if you do. Make the
   fix in cardsearch-kit; every site gets it with `kit:update`. The kit's files are everything in `kit.json`.
   Line endings are no edit: `.gitattributes` keeps the files LF, and the check reads CRLF as LF.
3. **Every file in `public/` has an entry in `data/sources.json`**: source address (or `original`), author,
   licence, credit line. The source is where the file itself was taken from (for a font from an npm package:
   the package and its version), with the project behind it in the credit line. A file is open or it is shown
   with permission, and its entry says which. Open licences are public domain, attribution, and permissive
   software and font licences (the list is in `src/kit/core/sources.ts`; share-alike is not on it). Fonts
   under OFL or Apache keep their licence text beside them. A file that is not open has a `permission` in
   place of the licence: see "show a file that is not open". A card's picture that has neither a licence nor
   a permission is no case of either, and never gets the form of one: see "show a picture that has neither a
   licence nor a permission". The credits page is generated from this file.
   A picture is someone's work that the site took from somewhere, never one written for the site: see "say
   who made each picture". The one door past that is for a site whose owner has ruled so, on record: see
   "show pictures made by a model".
4. **Card ids are for ever.** Never reuse or renumber one. A changed name changes the card's address. Both show
   up as a failing snapshot test; accept a deliberate change with `npm run data:accept`.
5. **Icons in text are `[token]`.** A token must be in `icons` of the config and have its file in
   `public/icons/` (`<token>.svg`, or the file the config names), unless the config gives it a word to show
   in place of a picture. An unknown token fails `test:data`; it never renders as a broken image.
6. **Nothing is counted by default, and nothing is asked of another host.** Fonts are served by the site.
   A site may name a count address (`count`): its published pages then send the counter one request for a
   page load, without cookies, and say so on the page. With a list of its own beside the address
   (`count.uses`) the counter is told what is used as well, by names of that list and by nothing a visitor
   typed. A site may set `analytics` (Google Analytics):
   nothing loads before the visitor agrees. The browser tests stop every request to another host before it
   leaves the browser, and fail on it; a test of the count answers in the counter's place.
7. **Cards are drawn by the site.** Do not add scans of printed cards unless the publisher's rules allow it.
   A card must look right with no picture at all: a picture that does not load is left out, never shown broken.
8. **Game data comes from the publisher's own material** (rulebooks, official lists, FAQ) and nowhere else.
9. **`src/game/config.ts`, `src/game/build.ts` and `src/kit/core/` are read by Node as they are:** only erasable
   TypeScript, imports with the `.ts` extension, no imports of styles or pictures.
10. **Browser tests never send analytics and are never counted as a visit**: the fixtures cut off Google's
    hosts, the hosts of a counter and every other host than this machine's in the context every test is
    given. A spec that opens a context of its own (`browser.newContext()`) calls `prepareContext` on it.

## How to …

### add a field
1. Declare it in `fields` of `src/game/config.ts`:
   `strength: field.number({ optional: true, min: 0 })`. Kinds: `text` (`search: <weight>` to make it
   searchable, `icons: true` when it may hold `[tokens]`), `number`, `oneOf([...])`, `manyOf([...])`, `flag()`,
   `picture()`. `optional: true` means the field may be left out of a card (never `null`).
2. `npm run data:schema`, then add the field to the cards in `data/cards.json`.
3. Show it in `src/game/CardFace.tsx` (`card.strength` is typed), and give it a label in `texts`
   (`'field.strength': 'Strength'`) so the card pages can name it.
4. `npm run test:data`.

### add a filter
Add an entry to `filters`; the `field` must be of the right kind, or `tsc` fails:
```ts
{ id: 'type', kind: 'chips', field: 'type', select: 'many' }                  // any of the chosen values
{ id: 'trait', kind: 'chips', field: 'traits', select: 'many', match: 'all' } // all of the chosen values
{ id: 'set', kind: 'chips', field: 'set', select: 'one' }                     // one value or none
{ id: 'cost', kind: 'range', field: 'cost' }                                  // lowest … highest
{ id: 'promo', kind: 'toggle', field: 'promo' }                               // only cards with the flag
```
The `id` is the URL parameter (lower-case letters and digits; `find`, `sort` and `lang` are taken, and `q`,
`s`, `search`, `query` and `keyword` are refused: Google Analytics reads a parameter of such a name as words
typed into a search box). The search text itself is `find` in the address for that reason. An address from
before kit 0.5.0, which says `q`, opens the same view for good, and the kit rewrites it to `find` in its
history entry as the page starts; with both in one address `find` is read and `q` goes. Add the labels to
`texts`: `'filter.<id>'`, and `'value.<field>.<value>'` for every value of a chips filter. `icons: true` on a
chips filter shows the icon `[<value>]` on each chip.

`hidden: true` on a filter keeps it out of the panel: the kit still reads it from the address, applies it and
clears it with "Clear all", and does not count it on the "Filters" button. The site draws the control in one
of its parts (see "put parts of the site's own into the page") and changes the view with `change`.

### fold filters into groups
```ts
filterGroups: [{ id: 'more', filters: ['trait', 'renown', 'starter'] }]
```
and the group's name in `texts` (`'group.more': 'Traits, renown, starting hand'`). The group stands where its
first filter would, with a button that opens and closes it and says how many of its values are chosen. Left
to itself it is open where the filters stand beside the list and closed on a phone; `open: true` or
`open: false` decides for both. What a visitor opens or closes is kept for the next visit. A filter is in one
group at the most, and filters in no group stay as they are. Fold what few visitors use: on a phone every
open filter stands between the search box and the first card.

### add a sort order
`{ id: 'cost', by: [{ field: 'cost', dir: 'desc' }, { field: 'name' }] }` in `sorts`, and `'sort.cost'` in
`texts`. The first entry is the default. While a search is on, "best match" is the default.

### let visitors choose between lists
When the cards are several lists that are never looked through together (the games of one family, a base
game and what is not played with it), that choice is no filter. Give the cards a `oneOf` field and name it:
```ts
sections: { id: 'game', field: 'game', default: 'base', remember: true }
```
The choices stand in a row above the search box, each with its count; their names are the texts
`value.<field>.<value>`, and `sections.label` names the row for screen readers. Every card is in one section
and the visitor is always in one: there is no choice "all". The section is in the address
(`?game=<section>`; the default one, the field's first value unless `default` names another, needs no
parameter). "Clear all" keeps it and the "Filters" button does not count it. A card's own address opens in
the card's section. The parameter's name follows the rule for a filter's `id`.

With `remember: true` the site's own address (the list, no section named, nothing asked) leads to the
section the visitor chose last: from outside, and from the links inside the site that go there (the site's
name in the header, "Back to the cards"). So that every list keeps an address that leads to it, the kit then
names the default section in a list's address as well (`?game=base`), and writes the section into the
address of whoever arrives without one. An address that asks something and names no section (a link from
before the site had sections) is about the default section, as it was when it was sent.

Each section shows the filters that can narrow its list (chips with a value that some of its cards have and
some do not, a range whose ends differ, a switch that some have), and a chips filter offers the values its
cards have. To decide yourself, per section: `filters: { base: ['type', 'cost'] }` and
`sorts: { promo: ['number', 'name'] }` (the first is that section's default). A `hidden` filter is in every
section and is not named there. Take the filter on the same field out of `filters`; the config check says so
when the names collide. The fixtures in `e2e` of the config are looked for in the default section.

### make a number searchable
`cost: field.number({ search: 3 })`: the number is found by its digits, and a number typed alone puts the
cards with that number first, before the cards that have the digit somewhere in their text. A text field that
holds a printed number (`'007'`) is found with and without its zeros as it is. The weight is the field's share
in the ranking, as for a text field.

### add an icon
Put `public/icons/<token>.svg` in place, add `<token>: { alt: '…' }` to `icons`, add its entry to
`data/sources.json`. The alt text is what screen readers, the search and the card pages use. A picture that
is no SVG, or that keeps its own name, is named: `power: { alt: 'power', file: 'power.webp' }` is
`public/icons/power.webp`. Two icons may name one file (two values of a filter that share a mark): each has
its own alt text, and the file has its one entry in `data/sources.json`.

An icon need not be a picture, and a picture need not keep its colour:

- `open: { alt: 'open', word: 'Open' }` shows a letter, a number or a short word (16 characters at the most)
  as a small chip in the colour of the text around it. Such an icon has no file and no entry in
  `data/sources.json`. It is for a site that may show no picture of the game's marks, or wants none.
- `coin: { alt: 'coin', ink: true }` draws the picture in the colour of the text around it, on the light page
  and on the dark one. It is for a picture of one colour on a clear ground, which is otherwise dark on dark in
  one of the two themes: only the shape of the file is used, its own colours are not. It is on a printed page
  too: such an icon is a ground cut to the file's shape, a browser leaves grounds out of what it prints, and
  the kit asks it to keep this one (`print-color-adjust: exact`). Where the system sets the colours itself
  (forced colours), the icon has the colour the system gives the words around it, in a link and in a button
  too.

### say who made each picture
A site is written by whoever works on it, person or agent. A picture written for it (an SVG typed out, a
shape built in a style sheet, a figure on a canvas) has no author a visitor could be told of, and where a
model wrote it, it is a picture made by a model. So the site shows no such picture, and `test:data` holds
three things:

- **Every picture in `public/` is the work of someone the site can name.** Its entry in `data/sources.json`
  has an author who is not the site (not the site's name, not its owner's as `LICENSE` has it, not the
  kit's), the address the file was taken from in place of `original`, and no credit line that says it was
  drawn or made for the site. One picture is the site's own: the link-preview picture, while it is the
  screenshot that `npm run preview:image` took and wrote down (`data/preview.json`).
- **No picture is kept outside `public/`**, but for the files an entry names. One is the file its picture was
  made from: `"original": "data/icons/<set>/<name>.svg"`, the file as it was fetched, unchanged. A script of
  the site may then give it other colours or another size and write the file in `public/`; the entry says what
  was changed, as an attribution licence asks. The others are the same picture again, at another size or in
  another format, where a step of the site's own ships them or a test reads them:
  `"copies": ["data/small/<name>.webp"]`. They are that entry's picture, by its author and under its licence,
  and are credited with it. Neither `original` nor `copies` is sent to a visitor: the page's script gets the
  record without the two. One more is a letter kept as a scan, where it is the `record` of an entry's
  permission (`"record": "docs/permissions/2026-03-letter.png"`). Every other picture file is named by the
  test, also one that is no part of the site: a screenshot in a README, the pictures a snapshot test compares
  with. Keep those out of the repository: a README can show the link-preview picture, which is a file of
  `public/`, and `npm run visual:diff` compares with an earlier commit and keeps no picture.
- **The code draws nothing.** In `src/`: no inline SVG (as a tag, on one line or over several, or made by a
  call of `createElement`), no canvas and no picture as a data address in a component, and in a style sheet no
  shape: a cut-out or a mask that is written there, a made box that is turned, slanted or stretched, a
  triangle from borders, a figure from several shadows or backgrounds, a round gradient or a pattern, corners
  that differ across the box, two made boxes on one element, an outline where nothing has the focus. A shape
  is read from all the rules about one element: the box in one rule and the turn in the rule of a state
  (`.open .mark`, `.mark.open`, `.mark:hover`) are a turned box. A box that is coloured, rounded, edged,
  moved, made larger or smaller evenly, or faded is no drawing; neither is a file of `public/` or a character
  that is turned, nor a file's shape filled with the colour of the text (`ink`).

In place of a drawing: an icon someone made under an open licence (with its entry), a character of the
font, or a word (`icons: { open: { alt: 'open', word: 'Open' } }`). A site may have no site icon
(`site.icon: false`) and no link-preview picture, and starts with neither.

Some plain styling has the form of a drawing and is refused with it; the test names the rule, and this is
what to write in its place. An edge with one side taken away (`border-bottom-color: transparent` on a tab):
give that side the colour of the ground, or take it off (`border-bottom: 0`). A ring with one side missing
that turns while something loads: a word. A line made of a box without a height and its `border-top`: a box
with a height and a ground. A made box turned a little under the pointer: moved, or made larger. Not
refused: a box that is folded away (`height: 0; overflow: hidden`), and the place kept for an edge that
comes later (`border: 1px solid transparent`, then `border-color` for all four sides).

What the check does not see. In a component: an element that draws whose name is held in a variable or put
together from pieces (`const Mark = 'svg'`), a drawing kept as text in a data file and put into the page, a
drawing that a package brings (a set of icons installed with npm: its pictures are someone's, and have no
entry), a shape set in a `style` attribute. In a style sheet: a shape whose parts stand in rules that the
check cannot tell are about one element (two classes that one element has, a list in `:is()`), a turn that
comes from `@keyframes` or through a custom property (`transform: var(--turn)`). In the page: a shape put
together from several elements (two `<span>`s laid across each other), a figure of many small boxes in a grid.
And a picture a script of the site draws into a file of `public/` and credits to someone else, and anything
outside `src/` that reaches the page some other way. The rule is wider than the check: those are drawings too.

One door leads past this rule, and a site that does nothing is not near it: "show pictures made by a model".

### give the site an icon, or none
`public/favicon.svg` is the site's icon while the config says nothing. Another file is named:
`site.icon: 'mark.png'` is `public/mark.png` (SVG, PNG, ICO, WebP, AVIF, JPEG or GIF; a folder of `public/`
may stand before the name, so one of the game's icons can be the site's: `site.icon: 'icons/star.svg'`).
Like every file in `public/` it has its entry in `data/sources.json`.
`site.icon: false` is a site without an icon: there is no file, and every page says so
(`<link rel="icon" href="data:,">`), because a page that names no icon sends the browser to the top of the
host for `favicon.ico`, which is another site's file where the site is a folder of a host. The link-preview
picture (`site.previewImage`) may be left out as well; a link to the site is then shown with its title and
description alone.

### add a picture to a card
Put the file in `public/art/`, name it in the card (`"picture": "file.webp"`), add its entry to
`data/sources.json`. The credit line shows under the picture in the card's details and on the credits page.
Where the picture shows is up to `CardFace.tsx`. When only some cards have one, keep it to the details
(`variant === 'full'`), as the demo does: in the grid it would make every card as tall as the ones with a
picture (see "choose the card height"). The entry names what the site may do with the file: an open
licence, or a permission ("show a file that is not open"). A picture that has neither has a form of its
own: "show a picture that has neither a licence nor a permission".

### port an existing card face
A card drawn by a site that existed before the kit brings its own styles. Inside the kit's page it inherits
what the kit sets, and looks slightly off until each of these is set back on the face (and, for the first one,
on everything inside it). `src/kit/styles/kit.css` hands down:

- to every element, `::before` and `::after`: `box-sizing: border-box`. A face drawn with widths that leave
  out padding and borders sets `box-sizing: content-box` on itself and on everything in it.
- from `body`, by inheritance: `color: var(--kit-ink)`, `font-family: var(--kit-font-body)`, `font-size: 1rem`,
  `line-height: 1.45`. Set all four on the face (`font:` in one line does the last three).
- to links: `color: var(--kit-accent)` and `text-underline-offset: 0.15em`.
- to `h1`, `h2` and `h3`: `font-family: var(--kit-font-display)` and `line-height: 1.15`.
- to buttons, inputs and selects: `font: inherit` and `color: inherit`.

The site's own `theme.css` reaches into the card the same way: whatever it sets on `body` or `:root` that
is inherited (`letter-spacing`, `word-spacing`, `text-align`, `font-feature-settings`, font smoothing) has to
be set back on the face too. One site had 5 % of a card's pixels differ until `letter-spacing: normal` was
added. Compare the old and the new card pixel by pixel (`npm run visual:diff`), not by eye.

The kit's frame (`.kit-card`, from `Card` in the card parts) has a border, rounded corners, a background, a
shadow and `overflow: hidden`. A face that brings its own frame takes these off `.kit-card` in `theme.css`.
In the grid a card's place has the height of `grid.cardHeight` and nothing of the card may be taller.

When the id of a card is a key of the data file and not a number printed on the card, `site.idShown: false`
in the config keeps the line "Card <id>" out of the card's details.

### choose the card height
`grid: { minCardWidth, cardHeight }` in the config. Every card in the grid has the same height (that is what
lets the grid leave out the rows off screen), so the card that needs the most decides it and all the others
keep the rest empty. `cardHeight` is a number, or a function of the card's width, because a narrow card wraps
more lines: `(width) => (width >= 345 ? 236 : 276)`. The function is given the language of the page as well:
a language whose words are longer wraps more lines too, and gets more without the others paying for it:
`(width, language) => (width >= 345 ? 236 : 276) + (language === 'de' ? 24 : 0)`.

To choose it, set a guess and run `npm run build && npx playwright test -g "fits its place"`. The test walks
the whole list on the test screens and at every card width where the height is tightest (the narrowest card,
and each width from which `cardHeight` gives less), and names every card that needs more, with the pixels.
In a site with more than one language a second test does the same for each of the other languages that has
texts of its own, and names the language with the card.
Then keep the grid dense, most of all for a phone: card text is cut after six lines with an ellipsis and is
whole in the details, and what only a few cards have (a picture, a long note) is better left to the details
than paid for with empty space on every other card.

### change the look
`src/game/theme.css`: set the `--kit-*` properties for `:root` and for `:root[data-theme='dark']`, add
`@font-face` rules, colour the card types with `.kit-card[data-tone='<type>'] { --tone: … }`. The browser tests
check text contrast (4.5:1) in both themes. `grid` in the config sets the card's minimum width and its height.

### add a language
List its code in `languages` (`'de'`, `'pt-BR'`, `'zh-Hant'`) and add its table to `texts`: keys as in
`src/kit/i18n/en.ts` plus the game's own; a missing key falls back to the first language, then to English.
Two names are asked of every language once the site has more than one, and the config check says which is
missing: what the language calls itself, in its own table (`de: { 'language.de': 'Deutsch' }`), and what the
first language calls it, in the first table (`en: { 'language.de': 'German' }`). The first language is the
first of the list: the built pages, the addresses and the tab's title are in it.

For card texts, write `data/cards.<code>.json` as `{ "<id>": { "name": "…", "text": "…" } }` and register it
in `src/game/data.ts`. A card or a text the file does not have is shown in the first language. Addresses
keep the names of the first language.

**Which language a page is in** is read from its address, in this order:

1. the address has `lang` (`?lang=de`): that language, for that view;
2. it has none and holds a search text: the first language. A link with a search text and no `lang` was
   made where the words were looked for in the first language; read in another it would find nothing;
3. neither: the visitor's own language. That is the one they picked on this site, else one the site
   begins a visit in for their browser (`fromBrowser`, below), else the first language.

The kit writes `lang` into an address whenever the page is in another language than the address would be
read as without it, and leaves it out otherwise. So the list in the visitor's own language has a plain
address, and whoever is sent that address sees the list in theirs; a search in a language that is not the
first names the language, and whoever is sent it finds what the sender found. A `lang` in an address never
changes what the visitor picked: a link in German does not turn the site German for good.

**A visit begins in the first language**, whatever the browser asks for, and the visitor picks. A language
may be named as one a visit begins in by itself where the browser asks for it:

```ts
languageSettings: {
  de: { fromBrowser: true },        // a first visit from a browser that asks for German is in German
  ar: { dir: 'rtl' },               // the direction; left out, the code says it (Arabic, Hebrew, Persian, Urdu … are known)
  en: { locale: 'en-GB' },          // the tag its dates and numbers go by, where the code alone is not it
  ja: { partial: true },            // only part of the site is in it yet: the choice of languages says so
},
```

`fromBrowser` is for a language whose texts someone who reads it stands behind (a printed edition, a
reader): a page that turns into a language by itself should be right in it.

**What a first visit says.** Where the browser asks for another language of the site than its first, and
the visitor has picked none yet, the page says so in one line under the search box:

- a visit the site began in that language by itself (`fromBrowser`) is in it, and the line says "Shown in
  <language>, the language of your browser." in that language, with two buttons: the first language by its
  own name, and "Keep <language>";
- for any other language of the site the page stays in the first language, and the line offers the
  language: "This site is also in <language>.", with one button that has the language's own name. The
  sentence is in the language it offers where the site has worded `visit.offer` in that language's table,
  and in the first language otherwise; it says which by its `lang`.

A press on a button is a pick like one made in the choice of languages: it is kept in the browser, or
rides in the address while the question about Google Analytics is not answered. The line goes once the
visitor has picked, there or in the header. It is not shown on an address that names a language, nor to
a browser that asks for the first language or for none of the site's. Its texts are `visit.shown`,
`visit.keep` and `visit.offer` (`src/kit/i18n/visit.ts`); a site may word each anew. A site in one
language is built without the line and its words.

**The choice of languages** stands in the header, beside the theme: a button that names the language in
use, and a list that opens from it. The list has a box to type in (it looks through each language's own
name, its name in the first language and its code), the visitor's languages first (the one in use, the
ones the browser asks for, the site's first), then every language by its own name with its name in the
first language beside it. Sixty languages are one box that scrolls, in two columns where there is room and
as a sheet at the foot of a phone's screen. The box opens under the button, with its far edge on the
button's where the window has the room and as near to it as keeps the whole box inside the window where it
has not. Esc closes it; with words typed into its box a browser may empty the box at the first Esc and
close the list at the second. Each row is a link to the page in that language. A pick is
written over the current address (Back does not step through languages) and kept for this site in the
browser (`kit:<base path>:language`). In a site with Google Analytics nothing is kept before the visitor has
answered the question: until then a pick rides in the address (`?lang=de` on every address of the visit),
and the answer, either one, keeps it and makes the address plain again.

`marks: { language: 'globe' }` puts one of the site's icons on that button, before the name; on a narrow
screen the button then shows the mark and the language's code, and says the name to a screen reader. The
icon is the site's like any other (its file, its entry in `data/sources.json`; `ink: true` draws it in the
colour of the words). The kit brings no picture.

**What the page says of itself.** `<html lang>` is the language shown and `dir` its direction, set before
the first draw; the built pages are in the first language and say so. In a language written from right to
left the page is laid out from the right: the kit's style sheet names no left and no right, the first card
of a row stands at the right, the arrow keys in a card's details change places, and the way back from the
credits points right. A card keeps the direction of the first language: a translation does not mirror a
printed card. Its texts say what they are themselves: a text drawn with `CardTitle` or `CardText` that is
in the language of the page runs that language's way, and one that is still the first language's carries
`lang` and `dir` of the first language, so a screen reader reads it in the right voice and a browser picks
the right font. What stands in a card and is no text of it (the type in the band of `CardBand`, a trait of
`CardTraits`, the kit's line under a picture) is in the language of the page: on a page that runs the other
way than the card it runs the way its first letter is written (`dir="auto"`). A card face that draws a text
field with an element of its own gets the same attributes from the kit:

```tsx
import { useCardText } from '../kit/ui/CardParts.tsx';

const textOf = useCardText();
<p className="my-flavor" {...textOf(card.flavor)}>{card.flavor}</p>
```

On the credits page a title, a credit line and the terms of a permission are the site's data, in
whatever language they were written: each runs the way it is written and keeps its stops at its own end,
whichever way the page runs.

The tab's title stays in the first language (a card's name as its address has it): it is what the built
page of that address has, and Google Analytics reads a page's title by itself.

**Numbers and dates** follow the language shown: `const { t } = useKit()`, then `t.number(1234)` and
`t.date('2026-12-04')` (the day, the month by name and the year; other forms with the options of
`Intl.DateTimeFormat`: `t.date(day, { day: 'numeric', month: 'short' })`). A day is read and written in UTC,
with options too, so that `2026-12-04` is the 4th for a visitor in any time zone; to show a moment in the
visitor's own time, name the time zone in the options. `t.locale` is the tag they go by and `t.dir` the
direction. `useKit().first` is the same for the first language, whatever is shown.

**Say where a card's texts are from.** The file of card texts may say of each text what it is from, in
words of the site's own choosing:

```json
{ "ny-001": { "name": "…", "text": "…", "$from": { "name": "printed", "text": "machine" } } }
```

The kit hands it to the site's part `note` (see "put parts of the site's own into the page"), which stands
in a card's details right under the card while the page is in another language than the first. The kit
has a note for that place, which a site takes as it is: see "say which of a card's texts are not the
printed edition's", below. A site that takes no such part shows nothing of it.

**Fonts.** The kit sets `lang` on the page and on each text that is in another language than the page, and
a browser picks its fallback font for Chinese, Japanese and Korean by that. Which fonts the site serves for
which script is the site's `theme.css` (`@font-face` with `unicode-range`); a script none of them has is
drawn in a font of the device. The browser tests look at every language that has texts of its own on a
320 px screen: nothing wider than the window, no control with a word cut off.

### say which of a card's texts are not the printed edition's
A site in more than one language says of each text of a card what it is from (`"$from"` in the language's
file of card texts: "add a language"). The kit has a note that tells the visitor, as a part the site takes
as it is:

```tsx
// src/game/parts.tsx
import type { Parts } from '../kit/app/context.tsx';
import { TextsNote } from '../kit/ui/Note.tsx';

export const parts: Parts = { note: TextsNote };
```

```ts
// src/game/config.ts
note: {
  printed: ['printed'],                                  // the words of "$from" that mean the printed edition
  corrections: { repository: '<owner>/<repository>' },   // where a better wording is suggested; left out: no button
},
marks: { note: 'info' },                                 // one of the site's icons as the mark; left out: the letter i
texts: {
  en: {
    'note.from.machine': 'machine translation',          // what a row says of each other word of "$from"
    'field.name': 'Name',                                // the label of each text a language's file has
    'field.text': 'Card text',
  },
},
```

What a source is called (`machine`, `printed`, a list that players keep) is the site's own word, with the
site's own sentence for it. `test:data` asks a site that names `note` for both kinds of text: a
`note.from.<word>` in the first language for every word of `"$from"` that is not in `printed`, and a
`field.<field>` for every text the files have.

- **One mark under the card, and no banner.** A card whose shown texts are not all from a word of
  `printed` has the mark, at the end of a line of its own under the card: 28 px, in a place of 44 px for a
  finger. The mark is the icon the site names (`marks.note`); a site that names none has the letter i
  there, in the frame of the kit's buttons, and the style sheet draws no ring around it. A card whose
  texts are all the printed edition's has none; neither has a card the language's file does not have,
  nor any card in the first language.
- **The panel** has one row for each text that is not the printed edition's (a text the file says nothing
  of is one): the text's label, what the site says it is from (`note.from` where the file says nothing),
  and a button to suggest a better wording of that text. Then one sentence (`note.sentence`), and where
  the card has printed texts as well, that the others are those (`note.printed`). While the panel is open
  the texts it names are tinted on the card (`[data-marked]`).
- **Under a finger** each button of the panel is a finger high (44 px) and takes that room: a row is
  12 px taller than under a mouse, and no button reaches into the row above or below it. A correction
  stands at the far end of its row, beside its label where both fit one line and under it where they
  do not, so the buttons of neighbouring rows are straight above each other. (A browser gives a
  finger's tap to the control it reckons nearest: of two buttons a pixel apart that stand askew, it
  gives the corner of the one to the other.) Under a mouse the buttons are 32 px high, and one under
  its label stands at the row's near end.
- **"Show the <first language> text"** swaps the named texts for the first language's, in place, each
  saying so (`lang`, `dir`); the printed ones stay. The same button swaps them back. What was asked of
  one card is not asked of the next.
- **It opens** under a mouse (and stays a moment after the mouse has left), on focus from the keyboard,
  and is pinned by a click or a tap. Esc closes the note and not the card, with the focus kept on the
  mark; so do a press anywhere else, the focus leaving, and the mark again. The mark is described by the
  panel's words, so a screen reader reads them with it.
- **Where the panel stands.** Over what stands under the card where the window has the room below the
  mark: nothing moves. Where it has not, in the page under the mark: the card's details keep their top
  edge and grow downwards by it (`data-note-held` on the dialog, while the panel stands in it), as far
  as the window's foot, and scroll to it for a press on the mark and for the keyboard. A mouse that
  only passes over the mark scrolls nothing, and nothing above the panel moves: the mark stays under
  it. It never lies over a text of the card. The note says which on its root (`data-note="closed"`,
  `"over"` or `"in"`).
- **A correction is a button, never a link.** Its press puts the address of a new issue of the site's
  repository together and opens it in a new tab (`noopener`):
  `https://github.com/<owner>/<repository>/issues/new?template=translation.yml&title=…&language=…&card=…&field=…&current=…`.
  No element of the page holds that address, and the page itself sends nothing. `language` is the
  language's code, `card` the card's id, `field` the text's label in the first language and `current`
  the text as it is shown; `current` is left out where the address would not stay under 2,000
  characters with it. The title is the language's code and the card's name in the first language. The
  fields are filled where the repository has an issue form of that name
  (`.github/ISSUE_TEMPLATE/translation.yml`, or the file `corrections.template` names) whose fields have
  those four `id`s; the form is the site's own file, and the kit writes none. A site that names no
  repository has no such button.

The kit's words for the note are `note.label`, `note.row`, `note.from`, `note.sentence`, `note.printed`,
`note.original.show`, `note.original.hide`, `note.correct` and `note.correct.for`
(`src/kit/i18n/note.ts`); a site may word each anew, in every language. A site in one language is built
without the note, its words and its rules, also where its `parts.tsx` names the note already: there is
no page it could stand on. A site that wants another note writes the part itself ("put parts of the
site's own into the page" has what the part is given).

### count visits without cookies
A site may have its visits counted at [GoatCounter](https://www.goatcounter.com), which sets no cookie and
keeps nothing in the browser, so no visitor is asked. The site names the address the counter takes a count
at, in `src/game/config.ts`:

```ts
count: { visits: 'https://<code>.goatcounter.com/count' },
```

`<code>` is the code of the site's own GoatCounter site, which keeps "Sessions" on: there a visitor is
counted once for a path in eight hours. From then on:

- **One request for a page load.** A page of the published site sends it once it is seen (a tab opened in
  the background waits until it is looked at): `POST <address>?p=/`, with no body, no cookie and no
  `Referer` header. `p` is `/` for every page of the site: a card's own address, the credits and an address
  that leads nowhere are counted as the site, never as themselves. Two fields may come with it: `r`, the
  site a visitor came from, and `b=153` from a browser that says it is automated, which the counter then
  leaves out of its numbers. Of the page a visitor came from the host alone is passed on
  (`https://forum.example`); a sister site on the same host (one of `site.otherSites`) is passed on by its
  folder (`https://<account>.github.io/<repo>/`), and a page of this site itself is not passed on, where
  the browser names that page. A browser does not always: a page of the kit names the site's host and no
  more to the next page while its address holds a view ("know what a link tells the next page"), and
  the sender is told what the page is told. So in a site that is a folder of its host, a card opened in a
  new tab from a list with a search or a filter is counted with `r=https://<account>.github.io`, and so
  is a reload of that tab: the site's own host, as for a visitor from any page of that host that is no
  sister site's. Where every address of the list holds a view (sections with `remember`, a site that
  writes a filter into the address of a first visit), that is every such tab. A sister site built on the
  kit is named by its host alone the same way while its address holds a view. A site with a host of its
  own passes nothing on from itself.
- **Nothing of what a visitor looks for.** The request is put together from fixed words. Of the address
  bar the sender reads the host name and nothing else: no search text, no filter, no section, no language,
  no fragment, and no title. A search, a filter, a card opened from the list, a change of language, Back
  and Forward send nothing, in a site that hands the count no list of what is used. With a list they are
  told by a name of it, and still by no word a visitor typed: "count what is used".
- **Only the published site counts.** The host name of the page has to be the one of `site.origin`, and
  the page must not stand inside a frame. `npm run dev`, `npm run preview`, a copy of the site under
  another host name and a page that another page shows in a frame send nothing, and say nothing of a
  count.
- **A counter that is down, slow or blocked changes nothing** for the visitor. The request is tried once.
  A browser writes a request that failed into its console by itself; nothing else shows.
- **The page says so.** The footer of every page gets one line (`count.said`): "Every visit is counted
  without cookies by GoatCounter, with the site you came from and your country. That count stores nothing
  in your browser." (The country is what the counter makes of the internet address a request comes from;
  the site sends none.) In a site that has Google Analytics as well, the question says the same line
  first, under a heading that asks about Google Analytics by name (`count.consent.title`: "May Google
  Analytics count your visit too?"), and goes on with `count.consent`. "No thanks" then declines Google
  Analytics; the count without cookies goes on, and the footer keeps saying so. A site may word these
  texts anew in `texts` and may not empty one: `test:data` fails on an empty one, in any of the site's
  languages. A sentence of the site's own has to hold for what is sent, and promises no "only" and no
  "nothing else". The pages as the build writes them, for a visitor without scripts, say nothing of the
  count: without the script nothing is counted. A site that hands the count a list of what is used says
  a longer line in the same places ("count what is used").

**A second address, for page views.**
`count: { visits: '…', views: 'https://<code>.goatcounter.com/count' }` names a second GoatCounter site, one
with "Sessions" off, where every request is counted. Several sites may share it: with every page load the
site sends `p=<its folder>-view-<kind of page>&e=true` there, the kind being one of `list`, `card`,
`credits` and `notfound` (a site with a host of its own is named by the host). The kind is read from the
address and from nothing the page draws: the address of a card the site does not have is a page view of
the kind `card`. The line on the page then
names the page view (`count.said.views`). Left out or empty, no page view is counted, and a second address
without the first counts nothing.

**A site without an address gets nothing of this.** The sender, the texts and the style rules are cut out
of what such a site is built from, and the build does not read their modules for it at all: it reads a
stand-in for each, which holds no word of the count and brings no other module along
(`src/kit/core/uncounted.ts`). Its `dist/` is the same files, byte for byte, as before the kit had this
setting, and a browser test looks through the built script.

**To switch the count off:**

1. take the `count` line out of `src/game/config.ts` (or empty the address: `count: { visits: '' }`);
2. `npm run build`, and publish the build the way the site publishes ("publish the site").

Nothing else has to change. The pages then send nothing and say nothing of a count, and the browser tests
of a site without an address run in place of the others. What was counted so far stays at GoatCounter, and
is deleted there. A document of the site's own that speaks of the count (a README, a privacy note) is the
site's to bring in line.

**The tests.** No browser test sends a request to a counter. The fixtures stop every request to another
host than this machine's before it leaves the browser. `e2e/count.spec.ts` shows the build under the
published address (`test.use({ published: true })`: this machine's server answers it from `dist/`) and
answers the count addresses by a stand-in that keeps what it is sent. The tests need nothing of a site but
its config: the count address, `site.origin`, `site.basePath` and the fixtures of `e2e`. A spec of the
site's own has the same door: `watch.counted` is what the stand-in was sent,
`standInForCounter(context, 429)` makes it fail, and `cutOff(context)` has the requests that were stopped.
A spec that shows the build under the published address keeps the service worker blocked, as every test
is given its browser (`serviceWorkers: 'block'` in `playwright.config.ts`): a test's routes are not shown
the requests a service worker takes, and under the published address those would ask the published host.
A test may end while its page still asks the published address for something (a picture, a font): the
request is left behind, and fails no test. What the service worker does with a count is held without a
browser, in `test/kit.test.mjs`: a request that is no `GET`, or goes to another host, it leaves alone.

Three things to know. The count address is in the page's script, as it must be: it is no secret, and
whoever reads it can send it requests, which the counter's own limits are for. The counter takes four
requests in a second from one browser, and the sender sends no more than that. And who may see the numbers
and how long they are kept is set at GoatCounter, not here.

### count what is used
A site whose visits are counted without cookies ("count visits without cookies") may have the count told
what is used as well: which of its controls a visitor used and which of its screens were drawn, each by
a name. It is one more line of the count in `src/game/config.ts`:

```ts
count: {
  visits: 'https://<code>.goatcounter.com/count',
  uses: { filters: 'every', sorts: 'every', cards: 'every', languages: 'every', sites: 'every', own: ['deck-opened'] },
},
```

Left out, no name of use is sent and the site sends and says what it did. An empty list (`uses: {}`) is
a list: the kit's own names are sent, and none of the site's.

**The list is the site's**, written where a reader of the config sees it. Each line may be left out:

| Line | What it lists | The names it gives |
|---|---|---|
| `filters` | `'every'`, or the filters by their id: `{ type: 'every', trait: ['swift', 'night'], cost: [] }` | `filter-<id>` for each listed filter, and `filter-<id>-<value>` for the listed values of a chips filter (`[]`: the filter's name alone; a range and a switch have no values). The choice of sections is listed here, by its id |
| `sorts` | `'every'`, or sort orders by their id | `sort-<id>` |
| `cards` | `'every'`, or cards by their id | `view-card-<id>` |
| `languages` | `'every'`, or languages by their code | `language-shown-<code>` and `language-picked-<code>` |
| `sites` | `'every'`, or sister sites of `site.otherSites` by their folder (by the host, for one with a host of its own) | `link-more-search-<folder>` |
| `own` | names for what the site's own parts count | each name as it is written |

`'every'` is every one the config or the data has. A member is written, and sent, the way a name says
it: in small letters, digits and hyphens (`Big_Tree` is `big-tree`, `base:harvester` is
`base-harvester`, `pt-BR` is `pt-br`). `npm run count:names` lists every name the site can send, with
what each stands for; `npm run build` says how many there are.

**The check.** `npm run build`, `npm run data:check` and `test:data` stop with a sentence on a list
that is not sound: a name that is not small letters, digits and hyphens; a name twice, in one line or
shared by two things (a name of `own` that the kit has, two card ids that come to the same name); a
member the config or the data does not have (a value of the filter's field, a sort order, a card, a
language, a sister site); a line that is no line of the list.

**The kit's own names.** Every site with a list sends these, each from the control or the screen it
names:

| Name | Sent when |
|---|---|
| `view-list`, `view-card`, `view-credits`, `view-notfound` | the screen is drawn, whether an address or a press opened it. The address of a card the site does not have is `view-notfound` here, by what is drawn; its page view at the second address is of the kind `card`, by the address |
| `view-card-<id>` | with `view-card`: the card whose details are drawn, where the list names the cards |
| `language-shown-<code>` | a page is drawn in that language, where the list names the languages |
| `list-empty` | a list that shows no card has stood for a second, however it came to be |
| `error-app` | an error that nothing caught, or a promise's rejection that nothing caught, reached the page: of the kit's code, of a part of the site's own, or whatever else the browser reports to the page. That one did, in this page load, and nothing of the error |
| `search-typed` | the visitor's keys change the search box, and words are in it. A box that is emptied, by the keys or by its button, is no typed search |
| `search-typed-text`, `search-typed-nothing` | what a typed search came to once the list has stood for a second: cards, or none |
| `search-cleared` | the button that empties the search box, whether the search was typed or an address brought it |
| `filters-opened` | the "Filters" button opens the panel |
| `filter-group-opened` | a group of filters is opened |
| `filter-<id>`, `filter-<id>-<value>` | a chip is pressed (on or off), a range is moved, a switch is pressed, a section is chosen: the filter's name, and the value's where the list names it |
| `filter-reset` | "Clear all", in the bar above the list and in an empty list |
| `sort-changed`, `sort-<id>` | another order of the list is chosen |
| `card-opened` | a card is opened from the list |
| `card-step` | the previous or the next card is asked for in a card's details, by button or arrow key |
| `card-link-copied` | a card's link was copied |
| `theme-system`, `theme-light`, `theme-dark` | a choice of the theme is pressed |
| `language-opened` | the choice of languages is opened |
| `language-picked-<code>` | a language is picked, there or in the line of a first visit |
| `note-opened`, `note-original`, `note-correction` | the kit's note under a card is pinned open by a press, the first language's text is asked for, a correction is pressed |
| `privacy-opened` | the question about Google Analytics is opened again from the footer. The answer is never told |
| `link-more-search-<folder>` | a link to a sister site in the footer, where the list names the sites |
| `link-out-source`, `link-out-licence`, `link-out-site`, `link-out-notice` | a link of the footer that leads away: the source, the licence, a link of `site.links`, a link of the notice. The kind, never the address |
| `link-out-credit`, `link-out-credit-licence`, `link-out-record` | on the credits page: where a file was taken from, a file's licence, the record of a permission |

A name with `<…>` in it is one of a family: the family's name is sent as well where it has one
(`filter-<id>`, `sort-changed`, `view-card`, `search-typed`), so it goes on counting every use while the
members say how the uses are shared out.

**With and without a press.** What is drawn is counted without one: the screen, the card, the language,
an empty list. Everything else is a press of the visitor's. A filter, a sort order, a section or a
search that an address sets is no use, and tells nothing: a link that someone was sent is not the
visitor's choice. The screen such an address opens is counted like any other.

**What is sent.** `POST <count.visits>?p=<name>&e=true`, with `b=153` from a browser that says it is
automated: to the site's own address and never to the second one, which needs not be there. The name
is bare (no folder before it), there is no field for the page a visitor came from, and the request is
the visit's in everything else: no body, no cookie, no `Referer` header. The counter reads `e=true` as
an event of that name. At the site's own address one browser behind one internet address is counted
once in eight hours for a name, so a number there is visitors who used a thing, not presses.

- **Once for a page load.** A name that was sent is not sent again until the page is loaded anew. What
  was sent is kept in the page's own memory and nowhere else: nothing is written to a storage and no
  cookie is set.
- **After the visit.** No name is sent before the page was seen and the visit has gone; what was drawn
  meanwhile is told then.
- **Four requests in a second at the most**, the visit and a page view among them, which is what the
  counter takes from one browser. A name that finds no room waits: the fixed names go first, then the
  names that say which one it was, sixteen of each at the most. One more is not kept, and its next use
  is counted. A visitor who steps through thirty cards as fast as the key repeats is counted for the
  step and for about twenty of the cards, more or fewer with the speed of the key (measured on the
  demo); the last ones are those left out.
- **Only where a visit is counted**: the published host, outside a frame, with a count address. A
  local build, a preview and a copy under another host name send no name.
- **Only while the page is there.** A request that has left goes on when the page is left. A name
  that still waits its turn is in the page's memory and goes with the page: a link that is followed
  in the same tab within the first second of a page load may not be told. And a link is told by its
  click: a middle click, a finger held on it and the browser's own menu tell nothing.
- **A counter that is down or blocked** is sent each name once, as it is sent the visit, and the
  browser writes a line into its console for each request that failed: a few dozen for a visitor
  with a blocker who uses the page much, where a site without a list has one or two. Nothing else
  shows.

**Never in a name:** a word a visitor typed (a search is told by what it came to); a mark of a visitor
or of a visit; anything the browser keeps (a storage, a cookie); an address, a title, a fragment; the
answer to the question about Google Analytics. A name is not put together from what the page is
handed: it is looked up in the list, which is made from the config and the cards as the page starts,
and what is not in the list sends nothing.

**A part of the site's own** tells its uses through the same door:

```tsx
import { countEvent } from '../kit/app/count.ts';

<button onClick={() => { countEvent('deck-opened'); openDeck(); }}>Deck</button>   // a name of `own`
countEvent('filter-has', 'night');   // a filter the site draws itself: the filter's name, and the value's
```

`countEvent(name, member?)`: `name` is one of `own`, or a family's (`filter-<id>`, `sort-changed`,
`view-card`, `language-picked`, `link-more-search`); `member` is which one it was, as the config or the
data has it (a field's value, a sort order's id, a card's id, a language's code, a sister site's `url`).
A control of the site's own that does what one of the kit's does tells the kit's name for it: a
button of the site's that clears every filter calls `countEvent('filter-reset')`.
A name the list does not have sends nothing, and so does every call in a site without a list or
without a count address: a part need not ask. Hand it no words of a visitor: nothing would be sent,
and the rule is wider than the check. Before kit 0.10.0 the function took the game first
(`countEvent(game, name)`) and sent `<folder>-<name>` to the second address every time; a part that
still calls it so fails the type check of the build.

**The page says so.** In place of the line of a site without a list, the footer and the question about
Google Analytics say (`count.said.uses`): "Every visit is counted without cookies by GoatCounter: the
site you came from, your country, your search, filters, sorting, buttons, links, pages, cards and
language, never what you type. It stores nothing in your browser." With a second address the line
names the page view in place of the pages (`count.said.views.uses`). Each kind of name has its word:
the pages are the screen that is drawn, a list that shows no card and a page whose script failed. A
site may word both anew and may not empty one; its sentence has to hold for what is sent. A site
whose own names are of a kind the line does not name words the line anew.

**To switch it off:** take `uses` out of the `count` line, `npm run build`, and publish. The visits are
counted as before, the page says the shorter line again, and nothing else has to change. What was
counted so far stays at GoatCounter.

**The tests.** `e2e/count.spec.ts` walks the page in either kind of site: every control of the kit the
page has is used and every kind of screen is opened, under the published address with the stand-in
for the counter. With a list each control has to tell its name, as the test reads the list from the
config, once for a page load, in a request that is the name and nothing else; a word typed into the
search box and into the box of the languages is in no request. With no list the same walk has to send
the visits and the page views alone. Either way the walk reads when each request left the page, by
the page's own clock: no five of a page load within a second. For a spec of the site's own, `e2e/fixtures.ts` has `usesFor`
(the names a call of the door comes to, read from the config), `used` (the names the stand-in was
sent), `everyUse` and `countsUses`:

```ts
test.use({ published: true });

test('the deck button tells the count its name', async ({ page, watch }) => {
  await page.goto(publishedHome + listQuery());
  await page.locator('[data-deck]').click();
  await expect.poll(() => used(watch.counted)).toContain('deck-opened');
});
```

### count visits with Google Analytics
`analytics: { provider: 'ga4', id: 'G-…' }` in the config. Every visitor is then asked; nothing is loaded
before a yes, and a browser sending Global Privacy Control is never asked. After a no the kit also deletes the
cookies Google Analytics left (the site's own, and the shared `_ga` when no other site of the host still has
one). The question stands in the page,
right under the header: before the choice of sections, the site's part above the search and the search box.
It covers nothing, and the keyboard reaches it before any of them. It is asked once, of everyone, about the
whole site; what belongs to a list comes after it, and moves up to the header once it is answered. A site
that puts something of its own behind the header puts it into the place `aboveSearch`: put into the page
some other way, it stands before the question, and a browser test says so. After an answer the focus goes on: from the keyboard to the search box, from a pointer to the search bar
around it, which is no input, so a phone's keyboard stays down. The footer gets a "Privacy choices" button,
which opens the question again as a small dialog. Esc or a click beside it leaves the answer as it was; a
click on the dialog's own edge or between its parts does nothing. A yes after a no lets Google
Analytics count from that moment, without a reload; a no after a yes stops it at once.

What the visitor looks for is not counted, and neither is the language they read it in. The view (the
section, the search text, the filters, the sort order, the language) is in the address, and Google's tag
learns of an address in more ways than by being told one. So in a site with Google Analytics:

- the tag is told the page's address without the view, once, as it starts: `…/` for the list, `…/card/<slug>/`
  for a card opened by its own address. What else the address held when the visitor arrived (a campaign
  mark such as `utm_source`) is passed on as it came. Whatever the tag sends later in that page load names
  that address: after a card opened by its own address is closed, a scroll of the list is still reported
  under the card's;
- the search text is `find` in the address and not `q`, which the tag would read from the address bar as
  words typed into a search box (see "add a filter");
- the kit changes the address through the browser's own History methods, taken before the tag is on the
  page, and Back, Forward and a link to a place in the page stop at the kit's listener: the tag reports no
  page view for a search, a filter, a change of section or a card opened from the list. One page load is one
  page view;
- when the browser shows the page again from its back/forward cache, the address is without the view for the
  moment the tag looks at it, and has the view again right after;
- the tab's title, which the tag sends with whatever it reports, stays in the site's first language;
- a language picked before the question is answered is kept nowhere: it rides in the address, where the
  points above hold it (see "add a language").

For the site's own code this means, with `analytics` set: a `popstate` or `hashchange` listener on `window`
is not called (one added in the capturing phase before the kit starts still is), and a wrap put around
`history.pushState` or `history.replaceState` after the kit has started does not hear the kit's changes. A
part is given the view and needs neither. A site without Google Analytics is not touched by this paragraph.

The answer is kept for this site alone: sites on one host (`<account>.github.io/<repo>/`) share the
browser's storage, so the names it is kept under carry the base path (`kit:<base path>:consent`, and the
day of the answer in `…:consent-date`), and each site asks for itself. Two settings may be added:

```ts
analytics: {
  provider: 'ga4',
  id: 'G-…',
  askAgainAfterDays: 180,   // ask anew this long after the answer; nothing is sent to Google until then
  oldAnswer: (storage) => { // for a site that asked before it moved onto the kit
    const answer = storage.getItem('my-old-key');
    return answer === 'yes' ? { answer: 'granted' } : answer === 'no' ? { answer: 'denied' } : null;
  },
}
```

Where the site's visits are counted without cookies as well (`count`), the question says so before it
asks, and asks about Google Analytics by name: see "count visits without cookies".

`oldAnswer` is called when the kit has no answer of its own; what it returns (`at`, in milliseconds, is the
day it was given) is kept under the kit's names from then on. The browser tests for the question run when
`analytics` is set, and the one for asking again when `askAgainAfterDays` is set as well. `oldAnswer` is the
site's own function: the kit's unit tests cover the rule with one of their own, and a browser test of the
site's function is the site's to write.

### work offline
With `offline: true` in the config the site works without a network after the first visit: the front page,
the script, the styles, the icons and the preloaded fonts are saved then, and any address of the site opens
from them. Pictures in `public/art/` are saved along with them while they are 2 MB or less together. A site
with more pictures saves each one when it is first shown (until the next version of the site), and a card
whose picture cannot be loaded is drawn without it. `npm run build` says which of the two the site gets.
`offline: false` writes a service worker that removes the saved files.

### publish the site
`.github/workflows/site.yml` is the site's own file: `new-site` wrote it once and `kit:update` leaves it alone.
Change it as the site needs. As it comes, it builds and tests every push and every pull request, and asks
`node scripts/publish.mjs` whether the run publishes. A pull request from a branch of the same repository
gets two runs, and they are not the same: the push builds the branch as it is, the pull request builds it
merged with the branch it goes into, which may have moved on. The answer comes from `src/game/build.ts`
(see "keep a setting out of what visitors are sent"):

```ts
deploy: { branch: 'main', onPush: false }
```

The site is published from that branch only. While `onPush` is `false` a push publishes nothing, and the
site goes out when its owner runs the workflow by hand on that branch (Actions, the workflow, "Run
workflow"). With `onPush: true` every push to the branch publishes. A site that sets no `deploy` is read as
the line above. Every job has `timeout-minutes`; nothing is installed through the system's package manager.

Whatever the site makes of its workflow, one thing is held by a test that runs in the site (`test:data`):
every step that uses `upload-pages-artifact` or `deploy-pages`, in any file of `.github/workflows/`, waits
for the answer of the step that runs `node scripts/publish.mjs`. In the job that asks:
`if: steps.<id>.outputs.publish == 'true'` on a step after it. In another job: the answer handed on as an
output of the first (`<output>: ${{ steps.<id>.outputs.publish }}`), `needs: <job>` and
`if: needs.<job>.outputs.<output> == 'true'` on the job or the step. More may be asked with `&&`; with `||`
the test fails, and so does a use it cannot read as a step of a job. A site without a workflow passes. The
test does not see a site that is published some other way (another action, a push to a branch). And it
holds the wiring, not the step that asks: a step that only names the script and writes `publish=true`
itself passes, and so does one that runs the script with a branch or an event of its own (`GITHUB_REF`,
`GITHUB_EVENT_NAME` set by `env`). It catches a slip, not an intent.

### keep a setting out of what visitors are sent
The page's script holds the whole of `src/game/config.ts`, and whatever that file imports. Three settings
are read by the build and the workflow and never by the page: `deploy`, `robots` and `ground` (the switch
of a site that shows pictures on a ground: "show a picture that has neither a licence nor a permission").
They stand in `src/game/build.ts`, which the page does not import:

```ts
import { defineBuild } from '../kit/core/define.ts';

export const build = defineBuild({
  deploy: { branch: 'main', onPush: false },
  robots: { disallow: ['ExampleBot'] },
});
```

The scripts and the tests read both files as one game (`loadGame()` in `scripts/lib/game.mjs`, `game` in
`e2e/fixtures.ts`). The file may import what it needs (a list of crawlers with who runs each): none of that
is sent to a visitor. It holds these three settings and nothing else, and it may be left out.

A site from before kit 0.5.1 has `deploy` and `robots` in `src/game/config.ts`, where they are still read,
and sent. To move them: write the file above with the site's own values and take them out of the config. A
setting that stands in both files is refused, by the build and by every test. `ground` has one place, this
file: in the config it is refused, because the build of the page reads it from here. `test:data` fails when something the page
loads imports the file (it names the way), and a browser test looks through the built script for the
crawlers and the note of the file.

### keep crawlers out
`robots: { disallow: ['ExampleBot', 'AnotherBot'] }` in `src/game/build.ts` asks the crawlers of those names
to stay out of the whole site: their group is written into `robots.txt` before the kit's own lines ("everyone is
welcome, here is the sitemap"). The kit names no crawler itself. It is a request: a crawler that ignores
`robots.txt` is not stopped by it.

`robots: { disallow: [...], note: 'Why these are asked to stay out.\nExampleBot: who runs it' }` writes the
note above that group as comment lines, each line of it after a `#` (an empty line is a lone `#`): for
whoever reads the file. No crawler reads a comment, and nothing in the note can become a rule: a line of it
ends wherever a reader of the file may end one (a carriage return alone too), and what follows is a comment
line again.

Crawlers read `robots.txt` at the top of a host and nowhere else. A site that is a folder of a host
(`https://<account>.github.io/<repo>/`) has its file where none of them looks; `npm run build` says so and
prints the lines to put into the file of the host's own site (`<account>.github.io`), which speak for this
site's folder. On a domain of its own (`basePath: '/'`) the site's file is the one that is read.

### put parts of the site's own into the page
`src/game/parts.tsx` exports `parts`: React components for the places the kit has. Each is optional, and so
is the file.

```tsx
import type { CardPartProps, ListPartProps, Parts } from '../kit/app/context.tsx';
import { TextsNote } from '../kit/ui/Note.tsx';
import { Notice } from '../kit/ui/Parts.tsx';

function Closest({ view, change }: ListPartProps) {
  return <button onClick={() => change({ ...view, q: 'lantern' })}>Did you mean “lantern”?</button>;
}

export const parts: Parts = {
  aboveSearch: () => <Notice />,
  empty: Closest,
  note: TextsNote,
  card: ({ card }: CardPartProps) => <p>{card.name}</p>,
};
```

| Place | Where it stands |
|---|---|
| `aboveSearch` | under the header and the choice of sections, above the search box |
| `aboveList` | between the search box with its filters and the list |
| `belowList` | under the list |
| `empty` | inside "No card matches", under the button that clears the question |
| `note` | in a card's details, right under the card and before `card`, while the page is in another language than the first |
| `card` | in a card's details, under the card |
| `footer` | in the footer of every page, above its row of links |

The parts beside the list are given `view` (the search words, the filters, the sort order, the section),
`section`, `cards` (what the list shows now, in its order) and `change(view)`, which asks something else the
way a click on a filter does: the list, the address and Back follow. Type them with your card:
`ListPartProps<Card>`. The kit puts each part into its place once (`<div class="kit-part"
data-part="<place>">`) and keeps it there; a part brings its own styles in `theme.css`.

The part `note` is for a site in more than one language: the place to say where a card's texts are from.
The kit has a part for it, `TextsNote` ("say which of a card's texts are not the printed edition's"). A
site that writes its own (`NotePartProps` of `src/kit/app/context.tsx`) brings its words and its mark
(a word of its texts, one of its icons with `<Icon token="…" />` from `src/kit/ui/CardParts.tsx`). The
part is given:

| Prop | What it is |
|---|---|
| `card`, `original` | the card as it is shown, and the card in the first language |
| `language` | the language of the page (never the first: the part is not drawn there) |
| `texts` | the texts of this card that the language's file has, in the file's order: `{ field, from? }`, where `from` is what the file's `"$from"` says of that text. Empty for a card the file does not have |
| `inOriginal`, `showOriginal(fields)` | the texts shown in the first language for now, and the way to ask for it: those texts of the card are shown in the first language, in place, each saying so (`lang`, `dir`); `showOriginal([])` shows the language again |
| `marked`, `mark(fields)` | the texts that are tinted for now, and the way to tint them, so the eye finds what the note speaks of (`[data-marked]` on the text; the tint is the kit's, a site may restyle it) |

What was asked of one card is not asked of the next, nor of the same card once the visitor has stepped to
another and back. A part that returns nothing leaves its place empty.

A part whose use is to be counted tells the count through the kit's door, by a name of the site's list
(`countEvent('deck-opened')`): "count what is used". In a site without such a list the call does nothing.

A part may come after the first draw and may change height later. The kit keeps the visitor's place as a
distance into the list, so after Back, Forward or a reload the same cards are on screen wherever the list
begins; a place above the list's start is kept as a distance from the top of the page. For a moment after
it has put the page back (until the page has loaded, its fonts are in and nothing has moved for a few frames)
it keeps the page at its place while the page still changes: with the list when the list moves, where it
was when something goes in above a place before the list, and at the foot of the page when the page was
shorter than that for a moment (the list is drawn first for one column, and what stands under it may come
late). The place is noted as the visitor saw it: where the browser answers `pointer: coarse` otherwise at
the moment the page is left than it did before (the phone of the browser tests stops answering it then, and
the chips above the list are lower without it), the list is taken to begin where it was last seen. A part
needs no code for this, and must have none: do not scroll the page, do not look for the part's place in the
page, and do not give the part a `tabindex` to have somewhere to put the focus (every click inside it would
then move the focus there). What changes height long after the page has loaded is left to the browser, and Safari
does not keep the place then.

### know what a link tells the next page
A browser tells the page a link leads to where the visitor came from: to another host the site alone, to a
page of the same host the whole address. The sites of one account are folders of one host, and so is a card
of this site opened in a new tab. While the address holds a view (the section, a search, a filter, a sort
order, a language), the page names the site alone to whatever the visitor goes on to: the kit keeps a
`<meta name="referrer" content="origin">` of its own in the page (marked `data-kit-referrer`). It speaks for
the whole page: for the kit's links, the links in the notice and the links a part draws, however they are
used (a click, a middle click, a finger held on a link, the menu that offers a new tab), and for a page the
site's own code opens (`window.open`, `location.assign`). On an address without a view the next page is told
what it always was: the kit's element then says `strict-origin-when-cross-origin`, which is what a browser
takes when a page says nothing, and a page whose address never held a view has no such element. A link that
has a `referrerpolicy` of its own keeps it.

That last sentence is for a link the site draws itself. The site's code gives the kit's links none (a
watcher that marks every link that leaves the site, as a site may have had before the kit kept its word):
the kit's word already covers them. The browser tests follow the kit's links to hold both halves of it. From
a view, each kind of link the kit draws tells the next page the site alone. From an address without a view
(the credits), the first link of the footer's row that leads away tells the whole address: in the test,
which points that link at a file of the same host first. On the live site the link leads to another host,
and a browser names the site alone to another host by itself. A link the site has marked tells less in the
test: the test fails, and it is a kit file (rule 2). So such marks go out when a
site takes this kit. A site that wants more (the site alone from every address) has that built in
cardsearch-kit, as rule 2 says; it does not mark the kit's links.

Three things to know. A script cannot read what the host says (a `Referrer-Policy` header), so from the
first view of a page load on, the kit's word stands in its place; GitHub Pages sends no such header. The
word is put in by the kit's script, before its first draw. A page as the build wrote it says nothing: a
visitor without scripts who arrives on an address with a view and follows a link at the end of the built
page (the notice's links, `site.links`, the link to the credits) tells a page of the same host the whole
address, and so does any visitor in the moment before the script has run. To another host a browser names
the site alone by itself. And the browser tests follow a link, open one in a new tab and open a page from a
script, in Chromium: no test can open a browser's own menu, so a tab opened from it was not seen.

### word the notice and add links
The notice is the text `footer.notice` (`{publisher}` and `{game}` are filled in). An empty line begins a new
paragraph and `[words](https://address)` is a link. It stands in the footer and at the end of every page
written at build time, so a crawler, a link preview and a visitor without scripts read it too. To have it on
the first screen as well, put `<Notice />` into a part (above). `site.links: [{ name: 'Report a wrong card',
url: 'https://…' }]` adds links of the site's own to the footer's row and to the end of the built pages.

### show a file that is not open
A picture that the site may show and nobody else may reuse (the publisher said yes for this site) is no open
file, and must not look like one. Its entry in `data/sources.json` has a `permission` in place of `licence`
and `licenceUrl`:

```json
{
  "file": "public/art/box-front.webp",
  "kind": "art",
  "title": "Box front",
  "author": "<the artist>",
  "source": "https://<where the file was taken from>",
  "permission": {
    "by": "<who allowed it>",
    "record": "docs/permissions/2026-03-publisher.md",
    "terms": "On this site only, with the credit line."
  },
  "credit": "Box front © <the publisher>"
}
```

`record` is where the permission is written down: an `https://` address (the owner's own page of terms), or
a file of the repository (a copy of the letter, with its date). `terms` may be left out. From then on:

- the credits page lists the file first, under "Shown with permission, not open", with who allowed it and
  where that is written down, and in no list that names a licence;
- the notice says on every page that the site shows files that are not open, and the built pages link to the
  credits;
- a card's details say it under the picture. A card face that draws its pictures itself has to say it too:
  `t('card.picture.permission')` under a picture whose entry has a `permission` (a browser test looks);
- `npm run build` and `npm run kit:check` name each such file, and fail while a permission is not on record;
- `test:data` asks `NOTICE` to say that such files are in the repository and are not under the licence of
  the code (a sentence with the words "permission" and "data/sources.json").

The same holds for an icon of the game (`public/icons/`), a site picture and the link-preview picture.
`npm run preview:image` makes that one as a screenshot of the front page: when it shows a picture or a text
that is not open, the preview's own entry is a permission as well. The script writes down what it did in
`data/preview.json` (the picture, its SHA-256, the files of `public/` the page had loaded), and `test:data`
fails when one of those files is shown with permission and the preview's entry names a licence, and when
the picture is no longer the one on record (take it again). Not checked: a text that is not open, and a
preview made some other way, which has no record.

### show a picture that has neither a licence nor a permission
A card's picture that nobody gave a licence for and nobody allowed the site to show is neither an open file
nor one shown with permission. The owner of a site may decide to show it all the same, and answers for
that. The kit then keeps the record true.

**Such a picture never gets a `permission`, and never a `licence`.** A permission says that someone said
yes, and nobody did. An entry that borrows that form to get past a check tells every visitor something
untrue: on the credits page, under "Shown with permission", and under the picture of every opened card.
Its entry has a `ground` in the place of both:

```json
{
  "file": "public/art/keeper.webp",
  "kind": "art",
  "title": "Keeper",
  "author": "<the artist>",
  "source": "https://<where the file was taken from>",
  "ground": {
    "words": "Shown by the decision of this site's owner; taken down the same day if <the publisher> asks.",
    "owner": "<whose the picture is>"
  },
  "credit": "Art: <the artist> / <the publisher>."
}
```

`words` is the ground, in a plain sentence of the site's own: who decided, and what happens when the owner
of the picture asks. `owner` is whose the picture is where that is someone else than its author (the
publisher); it may be left out. `author` and `source` are asked as of every picture: who made it, and the
address the file was taken from (never `original`). The record may hold more inside `ground` (the day of
the decision, what was done to the file): the page's script gets `words` and `owner` and nothing else of
it. A field beside `ground`, at the top of the entry, is sent to every visitor with the rest of the entry.

An entry names one of the three: an open licence, a permission, a ground. With a ground it has no
`licence`, `licenceUrl`, `licenceFile` or `permission`, and no `madeByModel` (what a model made has its own
door); the check names each one that is there. A ground is for a card's picture only: `kind` is `art` and
the file is in `public/art/`, where a card is whole without it (rule 7). It has no `copies`: each size of
the picture is a file of `public/art/` with an entry of its own. And it is a card's picture and nothing
else: the config names no such file as the site's icon or as its link-preview picture (`site.icon`,
`site.previewImage`). Those go out with every page and with every link to the site, with no credit line
and no ground beside them, and the switch below does not reach them. `test:data` and the build refuse
it, shown or switched off.

**What the site owes** besides the entry. `test:data` and the build hold each:

- **A way to take the pictures down the same day**, named before the first one is shown. It stands in
  `src/game/build.ts`, a file small enough to change on the repository's page from a phone:

  ```ts
  export const build = defineBuild({
    deploy: { branch: 'main', onPush: false },
    ground: { show: true },
  });
  ```

  `show: false` takes every such picture off the site with the next build. The build ships none of the
  files (they stay in the repository; `dist/` has none). The page's script is built without their entries
  and without the cards' pictures that name them, so no page asks for one, the credits page lists none,
  the picture slot stands as for a card without a picture, and a card face of the site's own is handed a
  card without the field. With `offline: true` the service worker of the new build removes what the old
  one had saved, as with every new version of the site. Two things stay as they were. The site's texts
  for the credits page (below) are texts of the config, and the page's script holds the config whole:
  the heading and the sentence are in the script, and nothing shows them; the description is still
  what the credits page says of itself. And a site whose card face draws these pictures in the
  list gave its cards the height for them (`grid.cardHeight`): the cards keep that height, with the
  room empty, until the site lowers it. `show: true` brings the pictures back. The switch
  has one place: in `src/game/config.ts` it is refused. Publishing the build is the site's own step
  ("publish the site"): the same day means the switch, the build and that step. `npm run dev` reads the
  switch and the record when it starts: start it again after a change to either.
- **The heading and the sentence of the credits page, in the site's own words**: the texts
  `credits.ground.title` and `credits.ground.intro`, in the first language at the least; another language
  may leave one out and may not empty it. The kit has no words for such pictures and none stand in: what
  is true of one site's ground is not true of the next. Say what is the case: that no licence was given,
  who decided to show the pictures, how the owner has them taken down. A third text is the site's as
  well: `credits.description`, what a search engine and a link preview say of the credits page, in the
  first language. The kit has a sentence for that one, it says "with their authors and licences", and
  on a page that lists pictures without a licence it does not stand in. The switch does not take the
  site's sentence off the page: word it so that it is true with the pictures shown and with them
  switched off (what the page lists of every file: who made it, where it comes from).
- **`NOTICE` says it**: that pictures of the repository have no licence, are not under the licence of the
  code, and are named in `data/sources.json` (a sentence with the words "no licence" or "without a
  licence", and "data/sources.json"). Whoever copies the repository reads it there, shown or switched off.

From then on:

- the credits page lists these pictures under that heading, after the files shown with permission and
  what a model made, before every list that names a licence, and in none of them. Each has its title, its
  small picture and the way to where it came from. The author, whose it is (`© <owner>`), the credit line
  and the ground stand once for the pictures that share all four: a hundred pictures of one artist are
  one group, and the ground is read once;
- the picture slot (`CardPicture`) shows the credit line under the picture in the list (`variant="grid"`),
  and the credit line with the ground after it under an opened card. The kit puts no word of its own
  before or after them, not its "Picture:" either: `credit` is the short line and `ground.words` is what
  follows it under the opened card. A card face that draws its pictures itself has to show both; the
  entry is in `useKit().sources`, found by its `file`. A browser test looks for the credit line where the
  picture is in the list, and for the line and the ground in the opened card. It sees the picture in the
  list where the card there has an `<img>` of the picture's own file: a face that shows it some other way
  (another size of it, a `<picture>`, the ground of a box) owes the line all the same, and no test looks;
- no notice of the kit's speaks of them, and the sentence about files shown with permission is not said
  for them. What every page says of the game's art is the site's to word, in `footer.notice`;
- `npm run build` and `npm run kit:check` name each such picture, every time, and the build says whether
  they are shown or switched off;
- the link-preview picture shows none, and is none. A screenshot goes out with every link to the site,
  and the switch does not reach it: `test:data` fails on a screenshot on record (`data/preview.json`) that
  shows such a picture. Take it from a build with the switch off, or of a page that shows none. A
  link-preview picture that is no screenshot is a picture someone else made, with its own entry, and no
  picture on a ground.

A site with no such entry is built byte for byte as it was before the kit had this form: the code and the
style rules for these pictures are left out of what it is sent, and a browser test holds that.

What the checks do not see: whether the ground is true, and whether anyone was asked. An entry whose
ground someone wrote in the owner's place passes every test here, and so does a `permission` that nobody
gave. The checks keep the three forms apart; which of them is the case is the owner's to say.

### show pictures made by a model
The rule is that a site shows none ("say who made each picture"). It is the default, it holds for every
site that does nothing about it, and nothing here loosens it. There is one door, for a site whose owner
has ruled that the site shows such pictures. It is for that and for nobody's convenience: not for whoever
works on the site and finds a picture quicker to write than to look for, and not for a stand-in that is
meant to go later. The ruling is the owner's own. Whoever works on the site writes down what the owner
said, with the day; nobody writes it for the owner.

**The ruling, on record.** A text file of the repository holds it: the owner's words, the day, what the
ruling covers (which pictures, on which pages), and whose approval it cites where it rests on one. The
head of `data/sources.json` names it:

```json
{
  "modelPictures": { "ruling": "docs/rulings/2026-03-pictures.md", "by": "<the owner>", "day": "2026-03-14" },
  "assets": [ … ]
}
```

The file has to be there, hold a text, and name the owner and the day as the head writes them (the day as
`YYYY-MM-DD`). It is a text of the site's own: not the record itself or any other file of data (which names
the owner and the day because the head does), and not a file of the kit, which is the same in every site.
While it is not all of that, the site is held exactly as one that names no ruling, and `test:data` says
what is wrong with the head.

**Each such picture says so**, in a field of its own:

```json
{
  "file": "public/art/baker.webp",
  "kind": "art",
  "title": "Baker",
  "author": "<the model>",
  "source": "original",
  "madeByModel": {
    "model": "<the model, by its name and version>",
    "weights": { "name": "<the weights>", "licence": "<the licence they came under>", "licenceUrl": "https://<where its text was read>" },
    "day": "2026-03-20",
    "prompt": "<the prompt>",
    "seed": 1234
  },
  "permission": {
    "by": "<the owner, as the head has it>",
    "record": "docs/rulings/2026-03-pictures.md",
    "terms": "Made for this site. Shown here by the owner's ruling; not offered for reuse."
  },
  "credit": "AI-made picture. Not the game's art."
}
```

- `madeByModel` has the `model` and the `day`, always. A generated picture has its `prompt` and its `seed`.
  A picture that a model wrote as code (an SVG file) has `"code": true` in their place. `weights` stand
  there where the model has weights the site can name, with the licence they came under. The record may hold
  more (a negative prompt, the steps, the size, a hash): the kit reads what is named here.
- The picture is not open. It names no `licence` (the test fails on one), and its `permission` is the
  ruling: `record` is the ruling's file and `by` is who ruled, as the head has them. `terms` are the
  ruling's words on what may be done with the picture.
- `source` is `original`: the picture was made for the site and taken from nowhere. `author` names the
  model. A model is no author, and the record names it in an author's place. The author is still not the
  site: not its name, not its owner's, not the kit's. The credits page shows the model and the credit line,
  not `author`: where a person worked a picture over, the credit line says so.
- `madeByModel` is a record. A field of that name that holds anything else (`true`, `null`) fails, and
  gets the entry nothing of what is said here.
- `kind` is `art`, `icon` or `site`. The door is for pictures.
- `original` and `copies` are as for any picture: the file as the model gave it, the same picture at
  another size.

An entry that says `madeByModel` in a site without the ruling on record fails `test:data`, the build and
`kit:check`, whatever the field holds and whatever licence the entry names. An entry without the field is
held as every picture always was: an author who is not the site, the address it was taken from, no "made
for the site".

**An ornament of a style sheet.** A shape a model wrote into a style sheet (a bevel from two shadows, a
banner from a turned box) is a drawing that is no file. Its entry has `ornament` in the place of `file`:

```json
{
  "kind": "site",
  "title": "The bevel of the bar",
  "author": "<the model>",
  "source": "original",
  "ornament": { "styleSheet": "src/game/theme.css", "selectors": [".bar", ".card__name::after"] },
  "madeByModel": { "model": "<the model>", "day": "2026-03-20", "code": true },
  "permission": { "by": "<the owner>", "record": "docs/rulings/2026-03-pictures.md", "terms": "…" },
  "credit": "An ornament that an AI model wrote as code."
}
```

The site names the ornament by the element it is drawn on, as the rule of the style sheet names that
element: the last part of the rule's selector (`.bar` for `.page .bar`), with a class, an id or an
attribute in it. A tag alone (`a`, `li:hover`) names every such element of the page and is refused. A name
covers the element in all its forms (`.bar.open`, `.dark .bar`, `.bar:hover`) and its made boxes
(`.bar::before`); a name that ends in a made box (`.card__name::after`) is that box alone. The test that
reads the style sheets then takes a shape in a rule about a named element for that ornament, and still
names every other shape. It also names an ornament on record that the style sheet does not draw: the
credits page would list nothing. Where an entry writes several names as one (`".bar, .banner"`), each of
them is held by itself. What the entry names in an author's place is not the site, as for a picture. An
entry with `ornament` in a site without the ruling on record fails as one with `madeByModel` does. Only a
style sheet has ornaments. A drawing in a component (an inline SVG, a canvas) stays refused: it becomes a
file of `public/` with an entry as above, `"code": true`.

**What the visitor is told**, by the kit, wherever it credits a picture:

- the credits page lists these pictures under a heading of their own, after the files shown with
  permission and before every list that names a licence: the model in an author's place, the credit line,
  who ruled and where the ruling is written down. Pictures of one model with one credit line stand
  together, and what they share is said once;
- the notice says on every page that the site shows pictures made by a model, in a sentence of its own,
  and the built pages link to the credits;
- a card's details say it under the picture. A card face that draws its pictures itself has to say it too:
  `t('card.picture.model')` under a picture whose entry has `madeByModel`, and not the line for a file
  shown with permission (a browser test looks);
- `npm run build` and `npm run kit:check` name each such picture, with the ruling, every time.

The site words what is said, in `texts`: `credits.model.title` (the heading), `credits.model.intro` (the
sentence under it: what the pictures are, how they were made, what they are not), `footer.model` (the
sentence of the notice) and `card.picture.model` (the line under a picture). The kit has an English
sentence for each. A site may change one and may not empty it: `test:data` fails on an empty one, in any
of the site's languages.

**The link-preview picture.** A screenshot of a page that shows such a picture is not open either, as with
any file that is not open ("show a file that is not open"): its own entry has a `permission` in place of a
licence, and the ruling serves as its record. A screenshot is not made by a model, so its entry has no
`madeByModel` and it stands with the files shown with permission; the site then has that sentence in its
notice too. Take the picture again after the pictures change (`npm run preview:image`). Not checked: a
screenshot of a page whose only work of a model is an ornament. The record of the screenshot lists the
files of `public/` the page had loaded, and an ornament is no file: the test leaves the entry of such a
screenshot as the site wrote it, and the site gives it the permission itself.

`test:data` also asks `NOTICE` to say that pictures of the repository were made by a model, and to name
the file of the ruling and `data/sources.json` (the word "model" and the two names): whoever copies the
repository reads it there.
The page's script gets the model's name from `madeByModel`, and whether it wrote code, and nothing else
of it. The prompts and the seeds are in the repository, for whoever wants to read how a picture was made.

What the tests do not see: a picture that a model made and whose entry does not say so. An entry with a
person's name as the author and an address the file was not taken from passes every test here. So does a
ruling that nobody gave: the test reads that a file names the owner and the day, not who wrote the file,
and it knows a file of data only where the file is JSON.
The checks catch a slip, not an intent. The rule is the one at the top of this section.

### import data
`npm run data:import -- cards.csv` reads a CSV whose header row names the fields (lists separated by `;`,
flags as `true`/`yes`/`1`), and writes `data/cards.json`. For anything else, write the import as
`src/game/import.mjs`; whatever it does, it ends with `npm run data:check`.

### keep something in the browser
What the kit keeps for a visitor (the groups of filters as they left them, the section, the language, the
answer about Google Analytics, the places in the list) it keeps under names that carry the base path
(`kit:<base path>:<name>`), because the sites of one account share a host's storage; the theme alone is
shared, on purpose. The site's own code names what it keeps the same way, and a browser test reads the names.

A browser may refuse a page its storage. Chromium with all site data blocked throws where `localStorage` or
`sessionStorage` is named, before any call of it (`typeof localStorage` throws there too), and refuses to
register a service worker. In a frame without `allow-same-origin` the same throw, and so do `document.cookie`
and the read of `navigator.serviceWorker`. The kit does without: the page is there and works, nothing is
kept, a language that was picked rides in the address, and a site with Google Analytics asks its question again
on every page load. Three browser tests walk the page in such a browser (one for each of the two above, one
where every call of the storage throws). They fail on an error of the site's own code as well: a part or a
card face that keeps something reads and writes it inside a `try`, and does without where it throws.

```ts
function keptDeck(): string | null {
  try {
    return localStorage.getItem(`kit:${game.site.basePath}:deck`);
  } catch {
    return null; // no storage: nothing was kept
  }
}
```

### tell the tests where the whole list is
The inherited browser tests open the site's plain address and expect the whole list there: every card
(of the first section, in a game with sections). A site whose own code shows a browser that has kept nothing
a part of its cards at that address fails them: the counts are another list's, a card the fixtures name may
not be in it, and Back ends at another address than the tests expect. Say a game of three boxes, whose site
begins a first visit with the base box by writing the filter on the box into the address. It names the
address that shows every card, as a query:

```ts
e2e: {
  search: { query: 'lantern', id: 'b-001' },
  // …
  whole: '?box=base,north,south',
},
```

Every inherited test that opens the list then opens that address, Back and "Clear all" are expected to end
at it, a card opened from the list carries it, and the number on the "Filters" button is expected with its
filters in it (two, where a test turns one filter on beside the box). Left out, the tests open the plain
address: a site that names no address is tested as it always was.

`test:data` holds what the address has to be:

- a query that turns filters on and nothing else: no search text, no sort order, no language;
- written as the site writes it (the filters in the order of the config, the values of a filter in the
  order of its field), because the tests compare addresses;
- the list with every card. A range is no part of it: one that leaves no card out is no filter in the
  page, which writes no parameter for it, and the check reads the address as the page does;
- not an address that turns `e2e.filter` on: the tests turn that filter on and off by itself.

And the tests show two things of the site's own code. It leaves an address that names the list alone, on a
first visit too (a link shows what its sender saw). And after "Clear all" the page is at that address again:
the kit clears every filter, the list's own with the rest, and the site puts them back, as a site does that
keeps a visitor's choice of list while the kit clears the other filters.

A filter of that address may stand in a group of filters (the number on the group is then expected with
the values the address chooses in it), and it may be one the site draws itself (`hidden: true`), as where
the choice of list is a control of the site's own. The test of a hidden filter leaves that one to the
site, which puts it back after "Clear all": it looks that the panel has no control for it and that the
number on "Filters" does not count it, and narrows and clears the site's other hidden filters.

In a site with Google Analytics such code has one more thing to keep to: it answers to a new history entry,
and not to an entry that is written over (a wrap of `history.pushState`, none of `history.replaceState`).
When the page is shown again from the back/forward cache, the kit writes the address without the view over
the entry for the moment the tag looks at it ("count visits with Google Analytics"). A rule that answered to that
address would put its list into it and tell the kit, and the kit would then hold a view without the search
text. The browser test with the stand-in for the tag fails on such a rule, at the step after the return.

Not for a game with `sections` (the first section is the plain address, and every section has its own);
`test:data` says so. A site in more than one language may name the address: the tests of the languages
open the list by it as the others do. And not read by `npm run measure` and `npm run visual:diff`: they
open the plain address, so on such a site they measure and compare the list a first visit shows, and ask
the search and the filter of the fixtures of that list.

For the site's own specs, `e2e/fixtures.ts` has both doors. `openGrid(page)` opens the plain address, which
is where the site's rule for a first visit is tested. `openList(page)` opens the whole list, and
`openList(page, '?find=lantern')` asks more of it; `listQuery('?find=lantern')` is that address as a query,
`listView(view)` a view with the list's own filters in it (for `viewQuery`), `listFilters` the number of
filters of the panel that the address turns on, and `whole` the address itself (`''` where the site names
none). `listed`, `filters` and `sorts` are about that list.

## What the tests cover

- `test/data.test.mjs`: config is sound; nothing the page loads imports `src/game/build.ts`; every card has
  its required fields, right types, allowed values and known icons; ids match the snapshot; the schema is
  current; the test fixtures exist in the data; the address of the list the browser tests work on, where the
  site names one (`e2e.whole`), turns filters on and nothing else, is written as the site writes it and shows
  every card; the list of what the count is told of use (`count.uses`), where the site has one, is sound and
  names cards the data has.
- `test/assets.test.mjs`: sources ↔ files both ways; every entry names an open licence, or a permission that is
  on record, or the ground a card's picture is shown on without either, and one of the three; `NOTICE` speaks
  of the files that are not open and of those that have no licence; a site with a picture on a ground names
  the switch in `src/game/build.ts`, words the heading and the description of the credits page itself, and
  names no such picture as its icon or its link-preview picture; every icon and picture
  resolves; a link-preview screenshot is the one on record, is not open when it shows a file that is not, and
  shows no picture on a ground; every picture
  in `public/` names an author who is not the site and the address it came from, no picture is kept outside
  `public/` but for a named original, copy or record of a permission, and the code and style sheets in `src/`
  draw nothing; SVGs carry no scripts. For a site that shows pictures made by a model: the owner's ruling is
  on record, every such entry says how it was made and names the ruling and no licence, the style sheets draw
  the ornaments on record and nothing else, `NOTICE` names the ruling, and no language empties what visitors
  are told. A site that names no ruling is held to "none".
- `test/kit.test.mjs`: no kit file edited (line endings aside); the lock file takes every package from the
  public npm registry; `KIT_WORKERS` is read; every browser context the kit's own browser tests open has
  Google's hosts cut off (rule 10); the kit's tools that open the built site in a browser cut off the hosts
  a visit could be counted at; the service worker takes no request but a `GET` for a file of the site, so
  a count goes out as the page sends it; the inherited browser tests, those of the languages too, open the
  list through `openList` and `listQuery`, never the plain address by themselves.
- `test/workflow.test.mjs`: every workflow of the site hands the site over and puts it out only on the answer
  of `scripts/publish.mjs`; a site with no workflow passes.
- `test/docs.test.mjs`: "port an existing card face" above names what `kit.css` hands down to a card.
- `test/texts.test.mjs`: every text the kit shows is in its table, and every text of the table is shown; no
  words are written straight into a component, in any script.
- `src/kit/**/*.test.ts`: search (typos, accents, ranking, whole names, numbers, two words typed as one),
  filters and counts, groups of filters (open as the visitor left them, else as the config says), sections
  (their filters, values, sorts and counts, the address, the section a visitor is remembered in and the address
  that still leads to every list), the names a parameter may not have, sorting, URL round trips (a range from
  the address is cut to what the cards hold; the search text as `find`, and an address that still says `q`),
  the language of a page (read from the address, written where the address needs it, a pick that is kept or
  rides in the address, Back and Forward, what a browser asks for and what a site begins a visit in, whether
  the visitor has picked, the direction of a language, numbers and dates), the note on a card's texts (which
  texts it names, the address of a correction and where the shown text is left out of it, what the config
  check asks of a site that takes the note), the stand-ins a site in one language is built from, the history
  behaviour of the store and the place it keeps per
  history entry (also over a reload, as a
  distance into the list, above the list's start, at the foot of the page, as the visitor saw it, and while
  the list still moves), what the tag of a site with Google Analytics is told and never hears (the address without the view,
  the browser's own History methods, Back and Forward, a return from the back/forward cache), what the next
  page is told while the address holds a view, the grid's columns, page generation (the notice and the
  site's links on every page, what is not open apart on the credits page), `robots.txt`, the settings of
  `src/game/build.ts` (read with the config's, each in one of the two files, the switch for pictures on a
  ground in that file alone), the rules for an entry of
  `data/sources.json` (also who may be the author of a picture, and what the record of a link-preview
  screenshot asks), the ground a picture is shown on with neither a licence nor a permission (the entry that
  names one of the three, what the site owes with it, that it is no site icon and no link-preview picture,
  what the page is sent of it and what it is sent with the switch off), the ruling a site shows pictures made by a model on and what the entry of such a picture
  says, the forms of a drawing made in a style sheet or a component, the ornaments on record in a style
  sheet, the consent rule (a yes after a no, the cookies deleted after a no, asking again after
  some days, an answer kept under an older name), the count without cookies (what a page load sends and
  where to, the page a visitor came from cut to its host, a hidden page, a frame, another host name, a
  site without an address and the stand-ins it is built from, a counter that fails, no more in a second
  than the counter takes, what the page says, and the addresses the config check takes), the names of use
  (the kit's own list, what a site's list comes to from its config and its cards, the check that stops a
  build, every name through the door by its own control and once for a page load, none before the visit or
  where no visit is counted, four requests in a second with the rest waiting their turn, what a typed
  search came to, an error by its fixed name, and the sentence read against everything the list can
  send), the address a site names for the list the browser tests
  work on (`e2e.whole`), whether a run of the workflow publishes and whether a
  workflow waits for that answer wherever it publishes, and that an answer and the places in the list are one
  site's (two sites on one host). A site's own `src/game/*.test.ts` run with them.
- `e2e/site.spec.ts`: what a player does, in a real browser, on the production build: search, filters, card
  details, the place in the list after closing a card, on Back and Forward and after a reload (also when
  something is put above the list, under it or both after the first draw, at a place above the list's start
  and at the foot of the page, with the filters open, when a font comes late, and in a browser that does not
  keep what is on screen in place), the grid (only the rows near the screen are in the page, also after the list has
  moved without a scroll; every card fits its height), addresses (an old one that says `q` as well), what the
  next page is told while the address holds a view, `robots.txt`, the built script without what only the
  build reads and without the files an entry keeps outside `public/`, credits (every credit line, once for the assets that share
  author, licence and line and stand together; every picture loads on a walk down the page; a picture that
  does not load leaves an empty place; what is not open stands apart, and a site whose files are all open
  says nothing of it; pictures made by a model under their own heading, in the notice and under a card's
  picture, their prompts not in the built script, and a site that shows none says nothing of them; pictures
  on a ground under the heading the site words, each with its credit line and its ground and in no other
  list, the line under such a picture in the list and the line with the ground under the opened card, a
  site that has none sent nothing of the code and the styles for them, and with the switch off no such file
  shipped, asked for, listed or known to the script), the
  notice at the end of every built page and in the footer, both themes, offline use, the names of
  what the site keeps in the browser (under its base path, but for the theme), and a browser that refuses
  the page its storage (reading it throws and a worker is refused; the storage, the cookies and the worker
  throw where they are named; every call of the storage throws): the page is there and works, and nothing
  is kept. The tests for what a site sets
  run when it is set: `analytics` (the question, which on a first visit lies over no group
  of filters and no link of the credits, at three widths, and whose answers stand on one line each from
  480 px on; and a stand-in for Google's tag, which reports every address it is given or shown and the
  page's title, and must learn nothing of the view or of the language, also when a language was picked
  before the answer and the answer is yes), `sections` (every list is walked; the
  choice, the address, the filters and counts of each section; with `remember`, the address that
  still leads to each list), a filter with `hidden`
  (read from the address, cleared, not in the panel, not counted), `filterGroups` (also a group the config opens
  or closes), parts of the site's own (each in its place, once; a part above the list that grows after the fonts
  are in, and a reload), `site.links`. It also fails on any console error, failed request (one cut short by
  leaving the page aside), HTTP error or request to another host, which the fixtures stop before it leaves
  the browser. The list these tests work on is the plain
  address, or the one the site names (`e2e.whole`: see "tell the tests where the whole list is"). For a
  site's own specs, `e2e/fixtures.ts` has
  `walkList` (to see every card), `openFilters` (the panel and every folded group, opened), `listed`, `filters`
  and `sorts` (the cards, filters and sort orders of the default section), `lists` (the address of each
  section), `openGrid` (opens the address it is given; with none, the plain one) and `openList` (opens the
  list the tests work on, with `listQuery`, `listView`, `listFilters` and `whole` beside it),
  `missedAtTheMiddle` (which of the page's controls something lies over, for a test of a first visit
  with the question unanswered: `test.use({ consent: 'ask' })`), `cardsTooTall` (the cards that need more than
  `grid.cardHeight` gives, as the page comes or in a language), `pickLanguage` (picks a language the way a
  visitor does) and `prepareContext` (for a browser context
  the spec opens itself: Google's hosts, a counter's and every other host than this machine's cut off and,
  in a site with Google Analytics, the question answered "no" ahead of time, so the page does not ask it; a
  browser test opens such a context with and without it). For a test of the count without cookies:
  `test.use({ published: true })` shows the build under the site's published address with a stand-in for
  the counter, `watch.counted` is what the stand-in was sent, `standInForCounter` changes how it answers,
  `showBuildAt` shows the build under another host name, `cutOff` has the requests the fixtures stopped and
  `keptInBrowser` what the browser holds for the page. For the names of use: `usesFor` (the names a use
  comes to, as the config's list reads it), `used` (the names the stand-in was sent), `everyUse` and
  `countsUses`.
- `e2e/count.spec.ts`: the count without cookies. In a site with a count address, with the build shown as
  the published site and a stand-in for the counter: one request for a page load, with exactly its
  fields, for the list, a card, the credits and an address that leads nowhere; no cookie and no referrer
  header with it, and no cookie of the answer kept; no name in the browser's storage that the site does
  not keep without the count; nothing of the address, the title or the page a visitor came from but that
  page's host, and of a page of the site itself what the kit's own links tell a new tab (the site's host
  from an address with a view, nothing from the credits); nothing from a search, a filter, a card, Back
  and Forward, a language or an answer to the question; nothing of the language a visit begins in or is
  offered, of a press on the line of a first visit, of the note under a card, of the first language's
  text or of a correction; a counter that refuses, fails or does not answer;
  a hidden page; a frame; a browser that is not automated; a copy under another host name and a local
  build; a request still on its way when its browser closes; what the footer says, on a 320 px
  screen and in every language, and what the question says and how it stands on a first visit where the
  site has Google Analytics. In a site without one: nothing is sent anywhere, the page says nothing of a
  count and the built script holds nothing of the sender. Each has a control that makes the stand-in
  speak. In a site that hands the count a list of what is used, these tests hold the visit and the page
  view as before and want every other request to be a name of the list, sent bare to the site's own
  address; a walk through every control of the kit and every kind of screen wants each to tell its
  name, once for a page load, and the word that was typed in no request. In a site with no list the
  same walk wants the visits and the page views and nothing else. In both, no five requests of a
  page load leave within a second.
- `e2e/languages.spec.ts`: a site in more than one language (it is skipped in a site with one). The choice of
  languages in the header: by keyboard (reached, opened, a language found by typing and chosen, the focus
  back on the button, Esc with the box empty and with words in it), by touch (a finger's height, a tap
  beside the list), and with however many languages as one box inside the window that scrolls by itself:
  on the test screens, and in every language at six widths from 600 to 1000 px, where the whole box is
  inside the window and every row can be hit. The address: `lang` where the address would
  be read as another language, a search without `lang` in the first language, a link's language for that
  visit only. Back, Forward and a reload keep the language and the place. The tab's title in the first
  language. A language written from right to left, where the site has one: the page laid out from the right,
  the cards as they are printed with their labels and the kit's line under a picture running the way their
  letters are written, the arrows, and the lines of the credits that are written from the left with their
  last sign at their end. What a card says of its texts, and the place of the site's note. The kit's note,
  in a site that takes it: one mark and no banner, its rows and sentences, no mark for a card printed
  throughout, the tint, the first language's text in place, by keyboard and mouse and by touch, where the
  panel stands, a correction as a button whose address no element holds, by touch that each button of
  the panel is a finger high with no other in its way (in three windows, on a card with two rows, with
  the rows' words as they are and at lengths that make each row stand in one line or in two: no two
  buttons meet, none reaches out of its row, and taps all over a button press that button), a site
  without a repository, and the mark and its buttons hit at their middle on a first visit. The line of a
  first visit: for a language a visit begins in and for one that is offered, its buttons, when there is
  none, on a 320 px screen, with the question unanswered. What the built script and style sheet hold of
  the two: nothing in a site in one language. Every language
  that has texts of its own, at most eight of them: nothing wider than a 320 px screen, no control out of
  the window, no word of one cut off, and every card fits its place in the grid. In a site that counts
  visits, on a first visit: the choice of languages is hit at its middle and works at the width of the
  test screen and at 1000, 768 and 600 px, a pick rides in the address until the question is answered,
  and on a 320 px screen the question keeps its two answers inside it in every one of those languages.
