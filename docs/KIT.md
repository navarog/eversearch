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
  i18n/en.ts    every text the kit shows
  styles/kit.css
src/game/       THE GAME: the only source folder a site edits
  config.ts     site names, base path, fields, filters, sorts, sections, icons, texts, test fixtures
  CardFace.tsx  how a card is drawn, from the kit's card parts
  parts.tsx     the site's own parts for the kit's places (may be left out)
  theme.css     colours, fonts, card type colours
  data.ts       loaders for card translations
data/
  cards.json            the cards
  cards.schema.json     generated from the fields (npm run data:schema)
  ids.snapshot.json     accepted id → name list (npm run data:accept)
  sources.json          where every file in public/ comes from
public/         icons/<token>.svg, art/<picture>, fonts/, favicon.svg, preview.png
scripts/        build-pages, serve, data, kit, publish, visual-diff, measure, import-csv (the kit's)
test/           data, assets and kit tests (the kit's; add your own files beside them)
e2e/            the inherited browser tests (the kit's; add your own specs beside them)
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
   place of the licence: see "show a file that is not open". The credits page is generated from this file.
4. **Card ids are for ever.** Never reuse or renumber one. A changed name changes the card's address. Both show
   up as a failing snapshot test; accept a deliberate change with `npm run data:accept`.
5. **Icons in text are `[token]`.** A token must be in `icons` of the config and have its file in
   `public/icons/` (`<token>.svg`, or the file the config names). An unknown token fails `test:data`; it
   never renders as a broken image.
6. **No tracking by default, no third-party requests.** Fonts are served by the site. The browser tests fail on
   any request to another host. If a game sets `analytics`, nothing loads before the visitor agrees.
7. **Cards are drawn by the site.** Do not add scans of printed cards unless the publisher's rules allow it.
   A card must look right with no picture at all: a picture that does not load is left out, never shown broken.
8. **Game data comes from the publisher's own material** (rulebooks, official lists, FAQ) and nowhere else.
9. **`src/game/config.ts` and `src/kit/core/` are read by Node as they are:** only erasable TypeScript, imports
   with the `.ts` extension, no imports of styles or pictures.
10. **Browser tests never send analytics**: the fixtures cut off Google's hosts in the context every test is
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
`s`, `search`, `query` and `keyword` are refused: visit counting reads a parameter of such a name as words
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
`public/icons/power.webp`.

### add a picture to a card
Put the file in `public/art/`, name it in the card (`"picture": "file.webp"`), add its entry to
`data/sources.json`. The credit line shows under the picture in the card's details and on the credits page.
Where the picture shows is up to `CardFace.tsx`. When only some cards have one, keep it to the details
(`variant === 'full'`), as the demo does: in the grid it would make every card as tall as the ones with a
picture (see "choose the card height").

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
more lines: `(width) => (width >= 345 ? 236 : 276)`.

To choose it, set a guess and run `npm run build && npx playwright test -g "fits its place"`. The test walks
the whole list on the test screens and at every card width where the height is tightest (the narrowest card,
and each width from which `cardHeight` gives less), and names every card that needs more, with the pixels.
Then keep the grid dense, most of all for a phone: card text is cut after six lines with an ellipsis and is
whole in the details, and what only a few cards have (a picture, a long note) is better left to the details
than paid for with empty space on every other card.

### change the look
`src/game/theme.css`: set the `--kit-*` properties for `:root` and for `:root[data-theme='dark']`, add
`@font-face` rules, colour the card types with `.kit-card[data-tone='<type>'] { --tone: … }`. The browser tests
check text contrast (4.5:1) in both themes. `grid` in the config sets the card's minimum width and its height.

### add a language
List it in `languages`, add its table to `texts` (keys as in `src/kit/i18n/en.ts` plus the game's own; a missing
key falls back to the first language, then to English). For card texts, write `data/cards.<lang>.json` as
`{ "<id>": { "name": "…", "text": "…" } }` and register it in `src/game/data.ts`. Addresses keep the names of
the first language.

### switch visit counting on
`analytics: { provider: 'ga4', id: 'G-…' }` in the config. Every visitor is then asked; nothing is loaded
before a yes, and a browser sending Global Privacy Control is never asked. After a no the kit also deletes the
cookies the counting left (the site's own, and the shared `_ga` when no other site of the host still has
one). The question stands in the page,
under the header and before the search box: it covers nothing, and the keyboard reaches it before the search
box. After an answer the focus goes on: from the keyboard to the search box, from a pointer to the search bar
around it, which is no input, so a phone's keyboard stays down. The footer gets a "Privacy choices" button,
which opens the question again as a small dialog. Esc or a click beside it leaves the answer as it was; a
click on the dialog's own edge or between its parts does nothing. A yes after a no counts from that moment,
without a reload; a no after a yes stops the counting at once.

What the visitor looks for is not counted. The view (the section, the search text, the filters, the sort
order) is in the address, and Google's tag learns of an address in more ways than by being told one. So in
a site that counts visits:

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
  moment the tag looks at it, and has the view again right after.

For the site's own code this means, with `analytics` set: a `popstate` or `hashchange` listener on `window`
is not called (one added in the capturing phase before the kit starts still is), and a wrap put around
`history.pushState` or `history.replaceState` after the kit has started does not hear the kit's changes. A
part is given the view and needs neither. A site that counts nothing is not touched by this paragraph.

The answer is kept for this site alone: sites on one host (`<account>.github.io/<repo>/`) share the
browser's storage, so the names it is kept under carry the base path (`kit:<base path>:consent`, and the
day of the answer in `…:consent-date`), and each site asks for itself. Two settings may be added:

```ts
analytics: {
  provider: 'ga4',
  id: 'G-…',
  askAgainAfterDays: 180,   // ask anew this long after the answer; nothing is counted until then
  oldAnswer: (storage) => { // for a site that asked before it moved onto the kit
    const answer = storage.getItem('my-old-key');
    return answer === 'yes' ? { answer: 'granted' } : answer === 'no' ? { answer: 'denied' } : null;
  },
}
```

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
merged with the branch it goes into, which may have moved on. The answer comes from the config:

```ts
deploy: { branch: 'main', onPush: false }
```

The site is published from that branch only. While `onPush` is `false` a push publishes nothing, and the
site goes out when its owner runs the workflow by hand on that branch (Actions, the workflow, "Run
workflow"). With `onPush: true` every push to the branch publishes. A config without `deploy` is read as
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

### keep crawlers out
`robots: { disallow: ['ExampleBot', 'AnotherBot'] }` in the config asks the crawlers of those names to stay
out of the whole site: their group is written into `robots.txt` before the kit's own lines ("everyone is
welcome, here is the sitemap"). The kit names no crawler itself. It is a request: a crawler that ignores
`robots.txt` is not stopped by it.

Crawlers read `robots.txt` at the top of a host and nowhere else. A site that is a folder of a host
(`https://<account>.github.io/<repo>/`) has its file where none of them looks; `npm run build` says so and
prints the lines to put into the file of the host's own site (`<account>.github.io`), which speak for this
site's folder. On a domain of its own (`basePath: '/'`) the site's file is the one that is read.

### put parts of the site's own into the page
`src/game/parts.tsx` exports `parts`: React components for the places the kit has. Each is optional, and so
is the file.

```tsx
import type { CardPartProps, ListPartProps, Parts } from '../kit/app/context.tsx';
import { Notice } from '../kit/ui/Parts.tsx';

function Closest({ view, change }: ListPartProps) {
  return <button onClick={() => change({ ...view, q: 'lantern' })}>Did you mean “lantern”?</button>;
}

export const parts: Parts = {
  aboveSearch: () => <Notice />,
  empty: Closest,
  card: ({ card }: CardPartProps) => <p>{card.name}</p>,
};
```

| Place | Where it stands |
|---|---|
| `aboveSearch` | under the header and the choice of sections, above the search box |
| `aboveList` | between the search box with its filters and the list |
| `belowList` | under the list |
| `empty` | inside "No card matches", under the button that clears the question |
| `card` | in a card's details, under the card |
| `footer` | in the footer of every page, above its row of links |

The parts beside the list are given `view` (the search words, the filters, the sort order, the section),
`section`, `cards` (what the list shows now, in its order) and `change(view)`, which asks something else the
way a click on a filter does: the list, the address and Back follow. Type them with your card:
`ListPartProps<Card>`. The kit puts each part into its place once (`<div class="kit-part"
data-part="<place>">`) and keeps it there; a part brings its own styles in `theme.css`.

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
order), the page names the site alone to whatever the visitor goes on to: the kit keeps a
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
(the credits), the first link of the footer's row that leads away tells the whole address, and a link the
site has marked tells less there: the test fails, and it is a kit file (rule 2). So such marks go out when a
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
that is not open, the preview's own entry is a permission as well. Nothing checks that for you.

### import data
`npm run data:import -- cards.csv` reads a CSV whose header row names the fields (lists separated by `;`,
flags as `true`/`yes`/`1`), and writes `data/cards.json`. For anything else, write the import as
`src/game/import.mjs`; whatever it does, it ends with `npm run data:check`.

## What the tests cover

- `test/data.test.mjs`: config is sound; every card has its required fields, right types, allowed values and
  known icons; ids match the snapshot; the schema is current; the test fixtures exist in the data.
- `test/assets.test.mjs`: sources ↔ files both ways; every entry names an open licence or a permission that
  is on record, never both; `NOTICE` speaks of the files that are not open; every icon and picture resolves;
  SVGs carry no scripts.
- `test/kit.test.mjs`: no kit file edited (line endings aside); the lock file takes every package from the
  public npm registry; `KIT_WORKERS` is read; every browser context the kit's own browser tests open has
  Google's hosts cut off (rule 10).
- `test/workflow.test.mjs`: every workflow of the site hands the site over and puts it out only on the answer
  of `scripts/publish.mjs`; a site with no workflow passes.
- `test/docs.test.mjs`: "port an existing card face" above names what `kit.css` hands down to a card.
- `test/texts.test.mjs`: every text the kit shows is in its table, and every text of the table is shown.
- `src/kit/**/*.test.ts`: search (typos, accents, ranking, whole names, numbers, two words typed as one),
  filters and counts, groups of filters (open as the visitor left them, else as the config says), sections
  (their filters, values, sorts and counts, the address, the section a visitor is remembered in and the address
  that still leads to every list), the names a parameter may not have, sorting, URL round trips (a range from
  the address is cut to what the cards hold; the search text as `find`, and an address that still says `q`),
  the history behaviour of the store and the place it keeps per history entry (also over a reload, as a
  distance into the list, above the list's start, at the foot of the page, as the visitor saw it, and while
  the list still moves), what a counting site's tag is told and never hears (the address without the view,
  the browser's own History methods, Back and Forward, a return from the back/forward cache), what the next
  page is told while the address holds a view, the grid's columns, page generation (the notice and the
  site's links on every page, what is not open apart on the credits page), `robots.txt`, the rules for an
  entry of
  `data/sources.json`, the consent rule (a yes after a no, the cookies deleted after a no, asking again after
  some days, an answer kept under an older name), whether a run of the workflow publishes and whether a
  workflow waits for that answer wherever it publishes, and that an answer and the places in the list are one
  site's (two sites on one host). A site's own `src/game/*.test.ts` run with them.
- `e2e/site.spec.ts`: what a player does, in a real browser, on the production build: search, filters, card
  details, the place in the list after closing a card, on Back and Forward and after a reload (also when
  something is put above the list, under it or both after the first draw, at a place above the list's start
  and at the foot of the page, with the filters open, when a font comes late, and in a browser that does not
  keep what is on screen in place), the grid (only the rows near the screen are in the page, also after the list has
  moved without a scroll; every card fits its height), addresses (an old one that says `q` as well), what the
  next page is told while the address holds a view, `robots.txt`, credits (every credit line; a picture that does not
  load leaves an empty place; what is not open stands apart, and a site whose files are all open says nothing
  of it), the notice at the end of every built page and in the footer, both themes, offline use, the names of
  what the site keeps in the browser (under its base path, but for the theme). The tests for what a site sets
  run when it is set: a second language, `analytics` (the question; and a stand-in for Google's tag, which
  reports every address it is given or shown and must learn nothing of the view), `sections` (every list is
  walked; the choice, the address, the filters and counts of each section; with `remember`, the address that
  still leads to each list), a filter with `hidden`
  (read from the address, cleared, not in the panel, not counted), `filterGroups` (also a group the config opens
  or closes), parts of the site's own (each in its place, once; a part above the list that grows after the fonts
  are in, and a reload), `site.links`. It also fails on any console error, failed request (one cut short by
  leaving the page aside), HTTP error or request to another host. For a site's own specs, `e2e/fixtures.ts` has
  `walkList` (to see every card), `openFilters` (the panel and every folded group, opened), `listed`, `filters`
  and `sorts` (the cards, filters and sort orders of the default section), `lists` (the address of each
  section) and `prepareContext` (for a browser context the spec opens itself: Google's hosts cut off and, in
  a site that counts visits, the question answered "no" ahead of time, so the page does not ask it; a
  browser test opens such a context with and without it).
