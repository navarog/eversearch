# Eversearch

An unofficial fan site for the cards of Everdell, Everdell Duo and Everdell Emerland (publisher: Tabletop
Tycoon, Inc., also "Tycoon Games"; Starling Games is its imprint), built on cardsearch-kit. It is public:
<https://navarog.github.io/eversearch/>, served from `/eversearch/`, and a push to `main` publishes it
("Publishing" below). What is committed to `main` is on the web a few minutes later.

Read `docs/KIT.md` first: commands, layout, the rules, and how to add a field, a filter, an icon, a language.

@docs/KIT.md

## This site

- Edit only `src/game/`, `data/`, `public/`, `docs/rulings/`, your own files in `test/` and `e2e/` (`everdell.test.mjs`,
  `relations.test.mjs`, `pictures.test.mjs`, `cards.test.mjs`, `art.test.mjs`, `ai.test.mjs`, `publish.test.mjs`,
  `takedown.test.mjs`,
  `theme.test.mjs`, `players.test.mjs`, `uses.test.mjs`, `languages.test.mjs` and the script `languages-copy.mjs`,
  `everdell.spec.ts`, `theme.spec.ts`, `cards.spec.ts`, `first-visit.spec.ts`, `kind-order.spec.ts`,
  `players.spec.ts`, `second-language.spec.ts`, `ai.spec.ts`, `uses.spec.ts`, `browser.spec.ts`, and `home.ts` and
  `png.ts`, which the specs share),
  `.github/workflows/site.yml` (the site's own: `kit:update` leaves it alone),
  `.github/ISSUE_TEMPLATE/translation.yml` (the form for a better wording of a card's text), this file,
  `README.md` and `NOTICE`.
  Everything listed in `kit.json` belongs to the kit: `npm run kit:check` fails when it is edited. A fix to
  shared code is made in cardsearch-kit and arrives with `npm run kit:update -- <path to cardsearch-kit>`.
  In `package.json` only add script names of your own (`data:pull`, `icons:make`, `drawn:make`,
  `frame:make`, `printed:pull`, `players:pull`, `art:make`, `ai:take`, `test:languages`):
  `kit:update` sets the kit's scripts back.
- Game data comes from the publisher's own material only, with two exceptions on the owner's word (ruled
  by the site's owner, 5 Dec 2026). The first: what is printed on the 48 base cards and the publisher's lists leave
  out is read from each card's page on the rules site Dized (`rules.dized.com`). Dized is a site of its
  own, not the publisher's: no file calls it the publisher's, and each such value is on the record as
  read from a Dized card page, with the page's address and the day (`data/printed.json`).
  The second: beyond the base game, a printed value that the publisher's lists leave out is shown where
  two card lists made by players state the same, under its mark (`data/players.json`; "The values from
  players' card lists" below).
  `test/cards.test.mjs` fails for the wordings it lists (`THE_PUBLISHERS`): the publisher, by that
  word or by its name, "its", "their" or "official" right before the words for the site, and the
  publisher's beside "Dized". The rule is wider than the test: the same said the other way round,
  with "of the publisher" after those words, passes it and is as wrong. Record where each batch
  came from in the commit.
- A file says what is, not what was. A comment, a note or a test's message that speaks of an earlier state
  of the site ("the icons it once had", "no longer", "the notice it printed before") points at nothing a
  reader of the repository can look up. Say the rule, and what would go wrong without it.
  `test/publish.test.mjs` holds two wordings of that, and `test/takedown.test.mjs` others for the files
  that speak of the line for the publisher; the rule is wider than the tests.

## What may be shown (the owner's rule for this site)

Card names, rules text, traits and links, in a layout that follows the printed card. Three kinds of
picture may be on a card, each on the record and each told to the visitor. (1) The card's own art: the
picture panel of a printed card, cut by a program, unchanged in its middle; around it the picture is
extended for this site, by an image-editing model from the printed picture or by mirroring and blurring
the card's own art, and the record says which for each card. (2) The frame and the signs: drawings
written as code by an AI model after the look of the game's own symbols, which are the publisher's
design; no pixel and no path of a publisher's file is in them. (3) A picture a model made stands in only
where a card's own art cannot be shown, and says so on the picture. Never: a whole card face, a logo, a
publisher's file used as an icon, anything from a host that refused us. One setting takes every picture
of the publisher's off the same day (ruled by the site's owner, 5 Dec 2026), and a second one takes the
pictures of the third kind off the cards.

As it is built: the art is on the 48 critters and constructions of Everdell's base game ("The cards' own
art" below). A picture of the third kind is on the critters and constructions beyond the base game whose
names are on the list of `data/ai.json`, and never on an entry that carries the name of one of the 48
("The pictures a model made for entries beyond the base game" below). The two settings are in
`src/game/shown.ts`. `ART_SHOWN` takes off the cards' art, which is every picture here that is the
publisher's. `AI_SHOWN` takes the pictures of the third kind off the cards, and one command takes their
files out of the site. The frame and the signs, which are drawings of this site's own, stay with both
off. Beside the cards, the page has a background and ornaments that a model made. Whatever a model made is shown on the owner's ruling
(`docs/rulings/2026-12-04-pictures.md`), in one way only: it is on the record as made by a model and
every page says so (the background and the ornaments, below; the link preview, which is shown where no
page is, says it in the picture). The publisher was not asked before the site went up. What the
publisher wants changed or removed is changed or removed, and the site is taken down the same day if it
wants that (`README.md`, "How to take this site down").

- Every page carries the notice: the text `footer.notice` (`NOTICE` in `src/game/config.ts`), in four
  paragraphs, and after them the kit's paragraph about what a model made (below). The first is the line that the site is not official (`NOT_OFFICIAL`: "This is not an official
  Tabletop Tycoon site and has no official connection to Everdell."); the second names the publisher and
  the designers and says whose the names, texts and art are; the third links the publisher's documents;
  the fourth says what the site shows of the cards (`PICTURES`): "The site shows the art of each card's
  picture panel, by Andrew Bosley, © Tabletop Tycoon, Inc., on the site owner's decision and without the
  publisher's permission; the publisher can have it removed the same day. The middle of each picture is
  the printed picture; its edges are extended for this site. The frame and the symbols are drawn in code
  by an AI model after the look of the games' own symbols, which are the publisher's design. The site
  shows no whole card face and no logo." The wording is the owner's. Its first two sentences (`ART_SAID`)
  stand while the art is shown and go with the switch, which puts "no card's art" into the last.
  The designers are named as the publisher's books credit them (`DESIGNED_BY`; `README.md`, "The data", has
  the pages): a name is added or changed there only with the page that prints it.
  The kit prints it in the footer and at the end of every page it writes at build time (the front page,
  `404.html`, the credits, a page per entry), which is what a crawler and a visitor without scripts read.
  A link preview shows a page's description, and the notice is not in it: the front page's ends "An
  unofficial fan site." (`site.description`), an entry's is its game, its kind and its text, written by
  the kit.
- It is said once. No part of the site repeats it (`About` in `src/game/Site.tsx` says what goes together,
  and no more), and no label, title or description carries a second wording of it. The publisher's name is
  written as its rulebooks print it (`README.md`, "The data", has the pages). The list of the publisher's
  documents on the credits page ("The data: never by hand" below) is the record of the files, not a second
  notice: it names each file and says nothing of whose the game is. On that page the Archive's address
  stands twice, in the notice's link and in its row.
- The first line stands first in the footer, under the footer's rule: centred, 16 px on 24 px, upright, on
  one line on a wide screen. That is the place and the size of the same line in the footer of Wingsearch,
  measured on a build of it (`theme.css`). The foot is a board of wood with one ink for all its words: the
  line has that ink and is the largest of the foot. On a page written at build time, which has no board,
  it has the page's ink.
- `test/publish.test.mjs` and `e2e/everdell.spec.ts` hold all three. `game` stays the first field: the
  description of an entry's page then begins with its game ("Game: Everdell Duo. Kind: …"), which tells
  apart the names that two games share.
- The promise above is said to the publisher on every page, in one line of the footer (`TAKE_DOWN` in
  `src/game/config.ts`): "Tabletop Tycoon: if you want anything here changed or removed, or the site taken
  down, say so and it is done the same day." "say so" leads to the repository's page for a new issue
  (`SAY_SO`). The line publishes nothing of the owner's: an e-mail address or a name goes into it only on
  the owner's word. It is no paragraph of the notice, which stays four, and says nothing of whose the game
  is. It is a part in the kit's `footer` place (`src/game/parts.tsx`; "Three games in the kit's one list"
  below), so it stands where the kit has that place: under the row "More card searches" and above the row
  of links, with that row between it and the notice. To stand right under the notice it would have to be
  moved by the style sheet, and the keyboard would then reach it out of the order a visitor sees; the kit
  would have to draw the place there. The kit's script draws the part: the pages written at build time
  have no place for one, and there the line is missing until the kit has such a place. Its link is a plain
  link, as the kit's own are: no `rel`, no `referrerpolicy`, so the kit's word decides what GitHub is told
  ("Publishing" below), which is what the link "Source code" tells it. A click on it is told to the count
  by the name `link-say-so` (`tell.ts`; "Publishing" below). Its two words stay on one row
  (`theme.css`): a link that ends one row and begins the next is two boxes, and a press at the middle of
  the box around both meets no link. `test/takedown.test.mjs` holds the words, the address and what
  `README.md` and this file say of the line; `e2e/everdell.spec.ts` holds it on a list, on an opened
  entry, on the credits and on the page "not found", in both themes, the way to it by keyboard, the link
  on one row at every width of the line and what the page it leads to is told.
- A picture that a model made is AI-made, and a drawing written in code is such a picture: an SVG, a
  canvas, and an ornament, which is what a style rule draws beyond colouring and rounding a box
  (gradients, clip paths, turned borders, shadows laid over each other). The site has five drawings (the
  trees behind the top of the page and the sprig beside the name, each for the light and for the dark
  page, and the sprig on a tile for the browser's tab), two ornaments (the edges of the wooden bar, and
  the ends of the trees thinning into the page in a window wider than the drawing) and one picture set
  from the drawings, the link preview. They are allowed because of three things, and none may go:
  - the ruling. The owner ruled that the site shows them; the file above has what he asked and his own
    words, and the head of `data/sources.json` names it (`modelPictures`). Nobody writes a ruling for
    the owner;
  - the record, in the kit's form (`docs/KIT.md`, "show pictures made by a model"). `npm run
    drawn:make` (`src/game/make-drawn.mjs`) writes the drawings into `public/drawn/`, the link preview
    `public/preview.jpg`, the entry of each in `data/sources.json` (the model in an author's place,
    `madeByModel` with the model, the day and `"code": true`, the ruling as its permission, no licence),
    an entry of the same form for each ornament, which names the rule's element in `theme.css` in the
    place of a file, and their record `data/drawn.json` (each drawing with where it is shown, its seed,
    colours, size and SHA-256; each ornament with its rule; the link preview with what it is set from).
    The model and the day are read from the repository's history, never guessed. Edit no file in
    `public/drawn/`, and not `public/preview.jpg`. The trees end in the page's colour and the words of
    the link preview are in its ink, which the script reads from `theme.css`: run it again when
    `--kit-bg`, `--kit-ink` or `--kit-line` changes;
    - the page saying so, in one sentence (`AI_MADE` in `config.ts`). While the site holds no picture
    that a model made for a card, it is: "The background and the ornaments are AI-made for this site.
    None of them is the game's art." While the list of `data/ai.json` holds one, the sentence names
    those pictures too (`AI_MADE_WITH_CARDS`): "The background, the ornaments and the pictures for cards
    beyond Everdell's base game are AI-made for this site. None of them is the game's art." It goes by
    the list and not by the setting `AI_SHOWN`: with the setting off the files are still in the built
    site and on the credits page. It stands in two places: a round button
    with the letter i above the search box opens it with the way to the credits (`es.info.sentence`,
    `src/game/parts.tsx`), and the kit's notice has it as its last paragraph (`footer.model`), in the
    footer and at the end of every page written at build time. The credits page lists what a model
    made first, under a heading of its own. The first wording is the owner's; the second adds the
    pictures for cards to it, and is the owner's to word anew. The sentence is true of every drawing,
    ornament and picture for a card of the records, and stays so: what is drawn next is one of those,
    or the sentence changes with it, in the text, in `SENTENCES` of `make-drawn.mjs` and in
    `e2e/theme.spec.ts`. The site's icon is the sprig, an ornament; the link preview is the
    background, the sprig and words.

  The trees and the sprig stand on the page the kit's script draws. The site's part in the footer
  marks the page's body while it is in the page (`data-es-ai-said`, set and taken off in `Foot` of
  `parts.tsx`), and `theme.css` names the two drawings for a marked body only, and lays the ornament
  over them there. The pages written at build time have no place for a part, so they have no mark:
  the page's plain colour, on which their links read, and neither drawing. A rule that names a
  drawing for every page would show it there, under a link that does not read on it.

  Two pictures are named in the head of every page, which the kit writes, also on the pages written at
  build time: the icon and the link preview. So:
  - the site's icon is the drawing for the tab, `public/drawn/icon.svg` (`site.icon` in `config.ts`,
    `where: "tab"` on the record). No code of the site changes the icon a page names;
  - the link preview is shown by other sites, where no line of this one stands. The sentence is set
    into the picture, word for word, under the name: `PREVIEW` in `make-drawn.mjs` has the words,
    `test/pictures.test.mjs` holds them to `site.name` and `es.info.sentence`. The script reads
    `data/ai.json` for which of the two wordings holds: run it again after the first picture for a
    card came or the last one went (`npm run ai:take` says so). A browser is shown a
    page that holds the two drawings of the light page and two fonts of the site, and what it shows is
    saved as a JPEG of 1200 by 630; the record has the SHA-256 of each part, of that page and of the
    JPEG. The data tests run before a browser is installed (`site.yml`): they hold the page's SHA-256
    and the file's, and `npm run drawn:make -- --no-browser` writes all but the picture and stops
    when the picture would be another. `e2e/theme.spec.ts` shows the page to a browser again and
    compares what it shows with the file, point by point. Its limits stand with what was measured for
    them, in the spec: a changed word, one changed letter, an ink 8 of 255 off and another drawing are
    past them. So is a browser that sets letters elsewhere, Chromium's full browser for one: the
    picture is made and tested by the headless shell that Playwright starts without a window. Do not
    use the kit's `npm run preview:image` here: it writes a screenshot of the front page over the
    picture, which no record describes.

  A new drawing or ornament of the page goes onto the record first (`drawings` and `ORNAMENTS` in that
  script), or it is not written. None is a card's picture or a symbol of a text, and none is made after
  the game: open no picture of the publisher's for it, trace no shape, take no colour and no lettering
  from the game. What is drawn after the look of the game's own is of the second kind of the rule and
  has its own scripts and records: the symbols (`icons:make`, below) and the frame of a card
  (`frame:make`, "The cards in the printed card's frame"). A new symbol or a new part of the frame is a
  drawing written as code there, on the record as a model's, with what it follows said in its credit
  line; a publisher's file is never used as one, and nothing is traced.
  The kit's data tests fail for a picture in `public/` whose entry names neither someone else as its
  author nor a model with the ruling, for a picture file elsewhere in the repository that no entry
  names, for a drawing in the site's code, and for a shape of a style sheet that no entry names as an
  ornament (`src/kit/core/drawings.ts` has the forms). `test/pictures.test.mjs` fails for a drawing
  that is not the file `drawn:make` writes, for an entry of a drawing or an ornament that is not the
  one that script writes, for an entry that says a model made it and is not that script's, for a link
  preview that is not the picture its record describes, for a sentence of the button that is not the
  notice's, for a rule of the style sheet that names a drawing and is not kept to the marked body, and
  for an ornament on a part that a page written at build time has. The rule is wider than the test: a
  shape made in a way the test does not know is a drawing all the same.
  `e2e/theme.spec.ts` holds the built page to the record: every picture a page asks for is a file of
  `public/` with its entry, a page read without scripts asks for neither the trees nor the sprig, says
  the sentence in its notice and names the site's icon, the button opens and closes with the keyboard,
  is hit at its middle on a first visit and lies on no other control above the list at any width, and
  its sentence is word for word the notice's. The browser of the tests draws no tab: what a tab shows
  of the icon was looked at by nobody, and neither was a link preview on a site that shows one.
- The symbols in `public/icons/` are drawings that an AI model wrote as code after the look of the
  game's own symbols, which are the publisher's design: a picture of the printed symbol was looked at,
  and the drawing was written and corrected by eye. No pixel and no path of a publisher's file is in
  one, and nothing was traced. One follows no printed symbol and says so in its credit line: the spider
  of the Nightweave (`OWN_FIGURE`). `src/game/signs.mjs` has the shapes, and `npm run icons:make`
  (`src/game/make-signs.mjs`) writes the files from it, and their entries in `data/sources.json` in the
  kit's form for a picture that a model made (the model, the day, `"code": true`, the ruling as its
  permission, no licence). Edit no file in `public/icons/`: `test/pictures.test.mjs` compares each with
  what the script writes. Every file of the folder is an icon of the config, as the kit asks of that
  folder: nine stand in a text as a token (`TOKENS`: twig, resin, pebble, berry, card, point, open, 4p,
  nightweave), and nine are the signs of a card's frame and of a forest board, which no text names
  (`FRAME_SIGNS`: any, worker, `symbol-<colour>` for each of the five card types, white for the gem
  that a style sheet draws, and `open-board` and `open-rim`, the sign OPEN in two layers). A sign is a
  drawing of several colours with an outline of its own, one file for a light ground and for a dark
  one, and it is shown as the file has it: `theme.css` gives it no other colour, and the same test
  fails for a rule that does. Two more files of the folder are no drawing and no model's work: the
  marks of a second language (`MARKS` in `make-signs.mjs`: `globe` for the choice of languages, `info`
  for the note under a card), icons of the game-icons.net set by Lorc and by Delapouite, CC BY 3.0. The
  files as they were fetched are in `data/icons/game-icons/` with the set's licence file, and
  `data/icons/fetched.tsv` has the line of each fetch. `icons:make` writes each mark from its fetched
  file, the shape as it is and the colour set to one grey, with its entry (the artist, the address it
  was fetched from, the licence, what was changed), and stops for a file that is missing, has no line
  of its fetch or is not the bytes of that line. On a page a mark has the colour of the words around it
  (`ink` in the config). Another mark is another file of that set, or of a set as open, fetched and
  logged the same way: never a drawing of this site's, by hand or by a model. `test/pictures.test.mjs`
  holds the two to their fetched files, their entries, their credit on the credits page and `NOTICE`.
  The signs were measured from their pixels at 16, 24 and 48 px on the site's grounds when they were
  drawn (how many pixels of each, and how much of its edge, stand out 3:1); no test of the repository
  holds that, so a changed drawing is measured again by whoever changes it. A new sign is a drawing in
  `signs.mjs`, with its name in that script and in the config.
- A card colour is a round mark of that colour beside its name (`.es-swatch`, and the chips of the colour
  filter). The six colours stand out 3:1 or more from a card and from a chip in both themes, held by the
  same test (the bands of the cards have darker colours of their own, under white text); on a chip that
  is on, the ring around the mark does it. A pairing is words. The mark before "what is missing" is a
  plus or a minus sign with an empty spoken text (`content: '+' / ''`), so a screen reader says the
  summary's words and no "plus".
- The cards' own art (`public/art/`): for each of the 48 critters and constructions of Everdell's base
  game the picture of its printed card in three widths, and for 22 constructions the face of the paired
  critter. By Andrew Bosley; they belong to Tabletop Tycoon, Inc. No licence was given for them and
  nobody was asked: they are shown by the owner's decision (ruled by the site's owner, 5 Dec 2026) and
  are removed the same day if the publisher asks. So:
  - an entry of such a file in `data/sources.json` has the kit's form for a picture with neither a
    licence nor a permission (`ground`; `docs/KIT.md` has the section). It never gets a `permission`
    and never `madeByModel`: nobody allowed the picture, and it is no model's picture. No sentence of
    the site, of a file or of a commit may read as if the publisher or the rules site had allowed it;
  - the files and `data/art.json` are written by a tool that is not in this repository, from records
    that are not public. `data/art.json` says for each card how its edges were extended (by the
    image-editing model all round, by the model in part and by mirroring and blurring in the rest, or
    by mirroring and blurring alone), and has each file's size and SHA-256. `npm run art:make`
    (`src/game/make-art.mjs`) holds the files to it and writes their entries, and the list of the
    constructions whose banner gets a thin light edge (`src/game/frame/edge.ts`: where more than half
    of the pixels around the banner stand less than 1.25:1 from its brown, as the record states).
    Edit no file of `public/art/`, not `data/art.json`, and no entry of a picture. After the record
    changed, run `npm run art:make` and `npm run data:pull`: a card names its widest file as its
    `picture`. No name of a file of the publisher's and no address of a picture comes into the
    repository: an entry's source is the card's page;
  - the visitor is told: under every card that shows its picture the entry's credit line ("Art: Andrew
    Bosley / Tabletop Tycoon; edges extended for this site."), under an opened card the sentence of the
    ground after it, in the notice its fourth paragraph, behind the round button a second line
    (`es.info.art`), in the note on what is missing a sentence (`es.missing.art`), and on the credits
    page the pictures under a heading of the site's own wording (`credits.ground.title`,
    `credits.ground.intro`). The art is never called AI-made, and its extended edges are told as what
    they are. The credit lines stand in `make-art.mjs` and reach the page through the entries alone: a
    file that the page loads does not repeat them (with the switch off the kit builds the page without
    the entries, and its test looks through the script for their lines);
  - one switch takes the art off: `ART_SHOWN` in `src/game/shown.ts`, which `src/game/build.ts` hands
    to the kit (`ground.show`) and the notice follows. Off, the build ships no file of `public/art/`,
    no page asks for one, and each card shows its tint with the words of what its picture shows
    (`data/picture-words.json`). Every test holds with the switch on and off: the commit that turns it
    is published by a green run. `README.md`, "How to take the cards' art off", has the steps and what
    they do not gain; keep it true.

  `test/art.test.mjs` holds the files, the record, the entries, the switch, and what `NOTICE` and
  `README.md` say. `e2e/cards.spec.ts` holds the cards on the built page, in the list and opened, on
  both pages and both test screens: every part of the frame at its place, no pixel of a face showing
  the ground, nothing outside its card, the credit, the sign OPEN's rim by a floor, and what a page
  asks for with the art shown and off. It also presses the credit under a card, which is no control
  (the link that opens a card lies over the whole of it), and then Tab, with the card brought under
  the search bar first: the kit's test of that presses a card that is whole on the screen at one
  place of the list, and on a phone a list of printed cards has none there (a card is two thirds of
  the screen high), so the kit's test is skipped on that screen. With the art off a card has no
  credit and nothing is pressed. It compares no two pictures of a page to the pixel: a browser paints
  a card with a blended part (the rim, on the Inn and the Post Office) through a layer of its own, a
  pixel beside such a card differs by 1 or 2 of 255 from one picture to the next, and a long list of
  pictures is painted a little differently each time. And after one drawing of a card has changed,
  a browser may paint the box of that drawing alone again: what reaches out of the box (the gem
  and the lobe, over the sign OPEN) then has other pixels at its edges than in a card painted
  whole, by up to 16 of 255. The test of the rim hides the rim's drawing, so it has the card
  painted anew before each picture. A limit there is coarse, and a place that
  fails is pictured again before it counts.
- Beside the cards' art, the pictures a model made for entries beyond the base game, the symbols, the
  two marks of a second language and the drawings, the site has no picture: the three games, the note on
  what is missing and a search that finds nothing are words. Only a critter or a construction of
  Everdell's base game has a `picture`, the field of `data/cards.json`: it is the art of the card's own
  printed card, and a picture that a model made is never in it (the list of `data/ai.json` names the
  entries of each). `test/everdell.test.mjs` fails for another, and for a folder of `public/` that is
  none of the five the site has (`public/ai/` is there while the list holds a picture), and
  `e2e/everdell.spec.ts` when a page asks for a picture that is neither a symbol, a drawing, the art of
  a framed card nor a model's picture in its own figure on an entry of the list.

## The data: never by hand

- `npm run data:pull -- <path to everdell-data>` writes `data/cards.json`, `data/everdell-data.json` (the
  commit it came from), `data/expected-counts.json` and `src/game/generated.ts`, then the schema and the data
  check. `src/game/transform.ts` is the whole mapping; `src/game/relations.ts` reads the links.
- The data repository (everdell-data) is not public. What a reader without it can use is in the records
  here: `documents` in `data/everdell-data.json` lists
  fifteen documents of the publisher, the data repository's list of its sources (address, day of the
  download, size, SHA-256), and every entry names its document and page. The import writes that list;
  `test/publish.test.mjs` holds it. Name the repository where a command needs it, and never as an
  address. The page needs three values of that file, the list of documents, the days and the count, and
  imports them by name (`Site.tsx`): a default import would send the rest of the record to every
  visitor (the commit of the data repository, the checksums of its files), and `e2e/everdell.spec.ts`
  fails then.
- Say of the fifteen documents only what holds for each of them. The entries cite four (`doc`). The other
  eleven are rulebooks: the data repository's record (`usedFor` in its `sources.json`) says that it used
  nine for counts of cards, for rules of the game and for checks, and two not for the data ("Listed for
  reference"). A sentence that has the entries come from all fifteen says of those two what the record
  does not, and one that has the nine used for counts alone leaves out the rules and the checks that
  the record names. The page counts the cited ones from the entries and names each by its title in the
  record (`cited` in `Site.tsx`). It points at no other part of the page for them: at the foot of every
  page the notice links those four, and above it "What goes together" links three rulebooks that no
  entry cites, so "the ones linked at the foot" would be seven (`e2e/everdell.spec.ts` reads every link
  to a document under the list). The import counts both kinds into the record's note (`othersUse` in
  `src/game/used.ts`: a document that no entry cites and whose `usedFor` names no count and does not
  say "Not used for the data" stops the import), and `test/publish.test.mjs` holds the words of the
  page, the note, the README, `NOTICE` and this file to those counts, and with the data repository at
  hand to its record, whose words about each of the eleven it keeps.
- The number of cards in the deck is printed for each card in one document only, the Emerland index
  (`PRINTS_COPIES` in `config.ts`). Every other number goes by a rulebook's count: one of each where a
  rulebook counts as many cards of a box as the list has entries, and the Farm's, which the Mistwood
  rulebook names. The entry's "Source" is its own document, so the site says where such a number is from
  beside it (the label in the details, the label on the pages written at build time, which is one for all
  entries and names the two games), and the note on what is missing names the rulebook and the page.
  `test/everdell.test.mjs` holds those words to the entries, and with the data repository at hand to the
  document and the page of each number.
- The site says "as the publisher's documents stood on" a day, and names each document with its checksum.
  The day is in the note on what is missing and over the list; the list is on the credits page, under the
  kit's lists ("The publisher's documents", `Documents` in `Site.tsx`, address `…/credits/#documents`): a
  row for each document of the record with its title, its address as a link, the day it was downloaded,
  its size in bytes and its SHA-256, whole, as text a visitor can select. The rows are the record's and
  nothing in them is typed, cut short or left out; `e2e/everdell.spec.ts` compares the built page with
  `documents` value by value on both test screens, and reads the list at 320 px as well for words that
  stand outside the screen. A web page among the documents says under its row what its checksum is of
  (no two downloads of a page are the same bytes). Both places say that the links were not checked when
  the site was built: nothing asks the publisher's addresses, and no test does. A test could, by one
  wrong click: the notice links those addresses on every page. So the site's specs refuse a request to
  any address but the build's own before it is sent (`e2e/home.ts`: in the context a test is given and
  in each context a spec opens; the one test of `e2e/browser.spec.ts` whose browser the kit's
  fixtures start without a route has a browser that finds no host but this machine's), and look a text up through a helper that throws for a key no table
  has: a locator filtered by a text that is not there is every link of its place. `test/publish.test.mjs`
  holds both for every spec of the site's own, and `e2e/everdell.spec.ts` asks an address of the
  machine's own and sees the request refused. The kit's spec has the kit's fixtures, which fail a test
  once such a request is sent.
- The list is in the credits page and no page of its own: the kit has the routes, and an address it does
  not know is the page "not found". It is drawn by the script. The copy of the credits page that the kit
  writes at build time (what a visitor without scripts reads) has the kit's lists and the notice, and no
  place for a part of the site: there the list is missing until the kit has such a place.
- The note on what is missing leads to the list (the link at the end of its sentence on the data). Asked
  for that way, or by arriving at the address that names it, the page goes to the list's heading once,
  after the credits above are drawn, and the keyboard goes on from there. The mark of a value from
  players' card lists leads to its paragraph of the same page in the same way (`useAsked` in `Site.tsx`
  is the one step for both). Those are the two places where the
  site's code moves the page, and it does so for a visitor who asked: never on a reload, on Back or on
  Forward. There the kit puts the page where it was left, and `e2e/everdell.spec.ts` holds that for the
  credits page: Back and Forward from a place in the kit's lists, from the top of the list of documents,
  from two places in it and from the foot, a reload from the list and from the foot, and Back and
  Forward after the link was followed ("Three games in the kit's one list" below says what that takes).
- The day comes from `documentsFetched` in `data/everdell-data.json`: the earliest and the latest day on
  which the data repository fetched a document, not the day of its last commit (a commit that renames an
  id reads no document). While both are the same day the site names it; when they differ it says
  "between … and …" (`src/game/fetched.ts`), because one day would be untrue of the documents fetched on
  another. A source without its day stops the import.
- `data/everdell-data.json` is a copy: `EVERDELL_DATA=<path to everdell-data>
  npm run test:data` reads it against the data repository at the commit it names. Run it after every
  `data:pull`; without the folder that test is skipped.
- The import records the SHA-256 of the three files it writes (`written` in `data/everdell-data.json`), and
  `test/everdell.test.mjs` compares them: a value typed into an entry fails the test. It does the same for
  the list of documents (`documentsWritten`, held by `test/publish.test.mjs`): an address, a size or a
  SHA-256 changed by hand fails without the data repository at hand. After any change to
  `transform.ts` or `relations.ts`, pull the data again.
- The links are read from the texts: card names as written; "critter" and "construction" in either case
  (Emerland writes them in lower case), "Event" and "Forest" with their capital. A card colour, in Everdell
  and Duo: the colour with its card type beside it ("green Production"), or the card type alone before
  "card" ("whenever you play a Production card"); in Emerland the colour alone before "card" ("3 red
  cards", `PLAIN_COLOURS`). The data's own list of colours (`mentions`) is taken as well; it has gaps.
- The page says "the entries whose text names …", so the test does not repeat the import's rule. It reads
  every text for the kind, type and colour words wherever they stand and wants a link for each, but for
  the places it lists with their reason ("during Production" is an event of a season, a "River
  Destination" a place on the river). A word in a new place fails the test until someone has decided.
- Show nothing the data does not have. A printed field the official lists leave out is listed in the card's
  `unknown` and named on the entry; no value is put in its place. A value that two card lists made by
  players agree on stands apart from the entry's own, under its mark ("The values from players' card
  lists" below); the entry names the field as left out all the same. A filter that depends on such a field is not
  offered for that game (`theme.css` hides the filter groups per game: boxes for Everdell only, card colour
  for Emerland only, kinds not for Emerland, traits for Everdell and Duo).
- `colour: "unknown"` and `kind: "city"` are the site's words for "not in the list" (a critter or
  construction whose colour, or whose kind, the list does not give).
- A name that a text uses for something else is kept from becoming a link in `NOT_NAMED` of `transform.ts`,
  with the reason (the Market is a river destination, and also a place on the Newleaf board).
- 75 names are shared: 67 between games (Everdell and Duo both have a Harvester), 8 by a promo card and its
  art card inside Everdell. The kit then appends the id to the address, for 154 entries:
  `/card/harvester-base-harvester/`.

## The values from players' card lists

What is printed on a critter or a construction beyond the base game (the card colour, the cost, the base
points, Unique or Common, the number in the deck) is in none of the publisher's documents. Such a value
is shown where two card lists made by players state the same, and only there (ruled by the site's owner,
5 Dec 2026): 195 values on 51 entries of Pearlbrook, Newleaf, Legends, Extra! Extra! and the Rugwort pack.

- The lists are files of four public repositories, each read at one commit: `tadeaustria/EverdellScore`
  (a web app that counts a score, GPL-3.0), `ymichael/everdell` (a web version of the game, MIT),
  `Anwealso/everdell-ai` (a card list in a spreadsheet, MIT) and `philliparaujo/everdell` (a web version
  of the game; its repository states no licence). Facts only: a colour, a number, a name the site has
  already. No line, no name of a field and no layout of a list comes into the repository, no text of one,
  and none of the names a list has for a card in another language. The record names each list's file
  and commit, and quotes nothing.
- The rule is `src/game/agreed.ts`, with no value of a card in it. A witness is what one of the four
  lists states, for a field that list is counted for. Two lists of one author are one witness. Witnesses
  that differ leave the value off, however many agree. A rulebook that someone typed out is no witness:
  it is the publisher's text at second hand, and a value whose second witness it would be has one
  source and stays off. `src/game/agreed.test.ts` holds each case.
- `npm run players:pull -- <the comparison's file>` (`src/game/import-players.mjs`) writes
  `data/players.json`, never by hand: the four lists, a record for each entry with the lists behind each
  value, what stays off and why (the values of one list alone as a count, every other by its place,
  never by its value), the sums, and the SHA-256 of the records.
  The comparison is a file kept outside the repository: what each list states of each card, and what the
  typed-out rulebook states beside them. The script works every mark out by the rule and stops where the
  comparison's own mark is another, names each value that would be on if the typed-out rulebook counted
  (six; with the typed-out rulebook as a witness the rule gives 201 values), and takes a value only for
  a field the entry names as left out (`unknown`). `--check` writes nothing and fails when the
  record is another: `PLAYERS_COMPARISON=<the comparison's file> npm run test:data` runs it, and without
  the file that test is skipped. After a `data:pull` that brings a value the record has, `npm run
  test:data` fails until the record is written again.
- One list is not counted for the cost and for Unique or Common (`notFor`): of the 48 printed cards of
  the base game it has 14 costs and 42 of those words right. Ruled off by name (`RULED_OFF`): the points
  of Bridge of the Sky, where two lists have 0, the number a program starts its sum with; and everything
  of Darkdeep Prison, which stays the Construction of the publisher's list. Nothing of an entry that is
  no critter and no construction is taken: the points of an event, of a Discovery or of a Visitor are in
  the entry's text, which is the publisher's, or nowhere.
- `data/cards.json` is not changed by it. The entry still names the field as left out, and the search,
  the filters, the orders, the addresses and the pages written at build time have none of these values.
  The band of a card keeps the colour of its kind: a band in the card's colour would be the value
  without its mark.
- The mark is "from players' card lists (two agree)" (`es.players.mark`; the wording is the owner's),
  and no such value stands without it. Under an opened entry the values stand in a list of their own,
  apart from what the documents give (`FromPlayers` in `CardFace.tsx`): the mark is its heading and a
  link to `…/credits/#players-lists`, 44 px high under a finger, with an asterisk before its words. In
  a card of the list the mark is that asterisk after the value, with the words for a screen reader. A
  pointer and a finger are shown nothing there: the link that opens a card lies over the whole of it,
  so a press on the asterisk opens the card, and a `title` on it would be shown to nobody. What the
  asterisk stands for is said where it can be read: in one line under a list that holds such a value
  (`Starred` in `parts.tsx`, the kit's place `belowList`), which is the asterisk with the mark's words
  and the same link, 44 px high for every pointer; under the opened card; and in the note on what is
  missing. A list without such a value has no line. The line stands at the list's end, so nothing on
  the first screen of a list says what the asterisk is: a line above the list would cost the lists of
  Everdell a row there ("Three games in the kit's one list" below). A card of Legends names the card
  of the base game it goes with: one list has it as the card it replaces, the other as the card it is
  free with, and the label says no more than both do.
- The credits page has the paragraph (`Players` in `Site.tsx`, under the publisher's documents): which
  values, the rule, the four lists by the name of their repository with the licence each states ("No
  licence stated." for one), "No text and no code was taken from them.", and what is shown of each box,
  in the record's numbers. A box of which the lists agree on a part of the cards alone is named with
  both numbers ("10 of the 20 cards of Legends and More Legends": the ten of Legends have values, the
  ten of More Legends are in one list alone): the box's name by itself would say of every card what
  holds for some. Where the number of cards in the deck is shown for a box, it is shown for
  every card of the box and the numbers add up to the count of the publisher's rulebook, which the
  site's own record has (`data/expected-counts.json`): 20 for Pearlbrook, 59 for Newleaf, 15 for Extra!
  Extra!. The import stops otherwise, and the page says it for those boxes alone. The paragraph is
  drawn by the script: the copy of the credits page written at build time does not have it, as it does
  not have the list of documents. The note on what is missing says it in one sentence
  (`es.missing.players`): how many cards, the rule, the mark and its asterisk. It names no box, which
  the credits page does, and is kept that short: on a phone the open note stands between the top of
  the page and the list, and the kit has a card in the page only while the list begins within the
  screen and three rows under it. With the note open, Duo's list begins 1540 px down on the phone of
  the tests and has its first row in the page up to 1588 px; two tests of `e2e/everdell.spec.ts` come
  back to that list from the credits and look for a card. Three lines more in the note fail them.
- `test/players.test.mjs` holds the record to its checksum, to the rule and to the entries, what stays
  off, the sums, the mark, and what `NOTICE`, `README.md` and this file say of the lists.
  `e2e/players.spec.ts` holds the built page on both test screens: the values of an opened card against
  the record, the mark as a link by keyboard and under a finger, the way to the paragraph and back, the
  mark on a first visit by a card's plain address, the asterisk in the list and what a pointer meets at
  its middle, the line under the list as a link by keyboard and under a finger, the mark and the line
  at eight widths from 320 to 1920 px, that nothing of what stays off is on a card, the paragraph with
  the four lists, and a 320 px screen on the dark page.
  `e2e/everdell.spec.ts` reads the colours of these parts with the site's others, in both themes.

## Three games in the kit's one list

The kit has lists that are never looked through together (`sections`) and places for a site's own parts
(both in `docs/KIT.md`). This site has no sections, and parts in three of the places
(`src/game/parts.tsx`): in `aboveSearch` the round button about what a model made, in `belowList` the
line that says what the asterisk of a value from players' card lists stands for, and in `footer` the
site's line for the publisher. The kit draws those parts with its page (the line with a list, the other
two on every page), so they need none of what follows: no code places them, shows them by the address or
listens for the address, and they change with the kit's page on Back and Forward. The three games are one
list of the kit, kept apart by a filter, and the site's other parts stand beside the kit's page. What
follows is how that works:

- `game` is a kit filter; the kit's own chips for it, and for `with`, are hidden in `theme.css`. The
  switch shows one game at a time. The filter takes more than one value so that the list of all three
  has an address that says so (`?game=everdell,duo,emerland`). The switch, "Reset", the "works with"
  picker, the notes, and on the credits page the list of the publisher's documents and what is said of
  the players' card lists, are this site's own (`src/game/Site.tsx`).
- `src/game/mount.ts` puts them beside the kit's header and footer. The first card's layout effect
  places them (`ensurePlaced`, called from `CardFace.tsx`), so they are in the page when the kit puts it
  back after a reload. What still changes after that is the kit's to deal with, a late font for one: it
  keeps a place in the list as a distance into the list, a place above the first card as a distance
  from the top of the page and the foot of the page as the foot, and holds each while the page settles
  (`docs/KIT.md`, "put parts of the site's own into the page"). `e2e/everdell.spec.ts` reloads from above
  the first card and from the foot. Never put the page back from the site's code: that works against
  the kit, and its reload tests fail.
- All of these parts are in the page on every page, and the style sheet shows each by what the kit has
  drawn (`theme.css`, "which of the site's parts show"): the parts under the header where the kit has its
  search box, the list of documents where it has its credits. The reason is Back and Forward. `bridge.ts`
  hears of them before the kit has noted the place on the page it leaves. A part that `Site.tsx` drew or
  left out by the address would change that page first, and the kit would note the place of a page that
  is already another: the credits page would come back 116 px off on a wide screen and 177 px on a phone,
  or at the foot of a page without the list of documents. So:
  - no part is drawn or left out by the route. `data-on` names the route for a browser without `:has()`:
    of the browsers the kit builds for (`vite.config.ts`) that is Firefox before 121. There the parts
    change by the address, and the place comes back off as said above. No browser of that kind is at
    hand, and no test runs that branch. Two things read the attribute: the style sheet's rule for such
    a browser, and `e2e/everdell.spec.ts`, which wants it to say what is seen on the credits, a list,
    a card and the page "not found";
  - on a page without a list the marks on the page's root stay as they are (`mark` in `bridge.ts`), and
    the parts under the header stay drawn for the list last on screen (`list` in the bridge's snapshot),
    with the note on what is missing open or closed as the visitor left it.

  `e2e/everdell.spec.ts` goes Back and Forward from five places on the credits page and from three above
  the first card, in a browser that keeps what is on screen in place and in one that does not.
- Between two lists (two games, or a game and all three) the order is the wrong one, and the site cannot
  set it right from where it stands: the parts under the header and the root's marks are the new list's a
  moment before the kit notes the place on the old one. A place in a list comes back where it was left
  wherever the browser keeps what is on screen in place (the kit keeps it as a distance into the list).
  Above the list it can come back off by what the two lists differ in there: 29 px, measured in Duo at
  1280 px with all three in between. In a browser that leaves the page where it is, a place in a list
  comes back up to 64 px off for the same reason. The same spec holds the limit (70 px) for three pairs
  of lists. The cure is to draw the parts under the header in the kit's own tree (its place
  `aboveSearch`, and `sections` for the games): they then change with the kit's page.
- The badge on the Filters button shows the filters of the panel only: `bridge.ts` counts them
  (`--es-panel-filters`), `theme.css` draws the number in place of the kit's, which counts the game too.
- `src/game/bridge.ts` joins the two through the address: it wraps `history.pushState/replaceState` to hear
  of the kit's changes, and changes the view by writing the address and sending the `popstate` the kit
  listens for.
- The browser keeps the game and the boxes a visitor chose (`localStorage`, keys `kit:/eversearch/:game`
  and `kit:/eversearch/:boxes`; asked by the site's owner, 5 Dec 2026). `src/game/kept.ts` has the rules,
  with no browser in them, `src/game/kept.test.ts` holds each, and `e2e/first-visit.spec.ts` holds them
  on the built page:
  - what is kept changes by the visitor's own hand and at no other time: a press on the switch (the game,
    with every box), a press on a box in the filter panel (the kit draws those chips and tells a site
    nothing of a press, so `bridge.ts` reads it from one list turning into the next while the visitor
    stands on the list: the same game, other boxes, every other filter as it was), and "Reset". A link
    in an entry's details can lead from the one list to the other as well: over a list of what works
    with critters, "Critters" leads to that list with every box. The details lie over the list, where
    no box can be pressed, and from there nothing is kept. A search, the other filters and the order
    are in the address alone;
  - an address that names a game or a box says the whole choice and keeps nothing: `?game=everdell` is
    Everdell with every box, a box names its game, more than one game is all three. So an address shows
    one list to whoever opens it. An address that names neither is given what is kept, on arrival: the
    list gets the kept game and boxes, a card a list that holds it (the kept one where it does, else the
    card's game with every box). A reload, Back and Forward are no arrival: they show the address as it
    is, and keep nothing;
  - when the kit goes to a list without a game while the list or card last on screen had one, the list
    keeps that game and those boxes (so "Clear all" keeps both, and so does the way back from the
    credits). The list of all three stays whole while it is searched and sorted;
  - "Reset to Everdell · Base game" (`Reset` in `Site.tsx`, `START` in `kept.ts`) begins the row under
    the games on every list: it shows Everdell with the base game and nothing else asked, in the first
    order, and that is what is kept from then on. While that list is on screen the button stays where
    it is with `aria-disabled` and a sentence for a screen reader (`es.reset.here`), and a press does
    nothing: the `disabled` of a button would take it out of the keyboard's path, and the focus with it;
  - a browser that has kept nothing is shown Everdell with the base game at an address that names no
    game (`FIRST_VISIT` in `kept.ts` is `START`; asked by the site's owner, 5 Dec 2026): the plain
    address becomes `?game=everdell&box=base`, and a card opened by its address gets that list where
    the list holds it, else the card's game with every box. The list of all three is the address that
    names the three. The kit's inherited tests work on the list of every entry and are told where it
    is: `e2e.whole` in `config.ts` is `?game=everdell,duo,emerland` (`docs/KIT.md`, "tell the tests
    where the whole list is"). In the site's own specs `openGrid(page)` opens the plain address, which
    is what a first visit shows, and `openList(page)` the list of all three; `e2e/first-visit.spec.ts`
    holds the rule with a choice for a first visit and with none.
- The kit's inherited tests set limits that are easy to break:
  - the address the config names for them (`e2e.whole`) must show every entry, be written as the site
    writes it, and stay as it is when it is opened: the site leaves an address that names a game alone;
  - from the search box, the first card must be reached in 40 presses of Tab on a wide screen, where the
    filter panel is open. The kit tests the list of all three (21 presses: while all three games are shown only
    the kinds are offered, 18 chips). Everdell has the most filters and is at 40 exactly (37 chips; the kind
    "Promo card" is left out there, being the same 49 entries as the box "Promo cards"). Duo 8, Emerland 9.
    `e2e/everdell.spec.ts` counts all four: one more chip for Everdell breaks it;
  - one card height at every width (`grid.cardHeight`): the name keeps to one line, the text to five.
- What stands above the list decides how much of it is on the first screen. With a mouse the chips are
  lower than the kit's (`theme.css`), and on a phone a game alone, or a game with its boxes, shows its
  count on the line of the sort order. First card at 1280×800: 501 px with Everdell chosen, 466 px with
  its base game alone, 326 px for Duo and Emerland; at 390×844: 406 px with a game chosen, 408 px with
  all three. The first row of cards begins on the first screen with the name of each card on it; it
  is whole there where the cards are words on a sheet (Duo, Emerland), and not where a list has the
  printed card's height ("The cards in the printed card's frame" below; `e2e/everdell.spec.ts`).
  "Reset" begins the row of "works with": from about 800 px the two and the
  way to the note share that row, and under that width "Reset" costs a row of 44 to 48 px.
  From 1280 px the games stand in the header's row ("The look" below); under that width they have a row
  of their own, and at 1000 px Everdell's first card begins at 651 px with a mouse. The place changes
  with the width in steps, as a row above the list wraps or a control gets its own line.
  `e2e/theme.spec.ts` has those steps for eight lists from 320 to 1920 px (`LISTS`: the three games,
  Everdell's base game, all three, Everdell with "works with" on, and two views of Everdell in which a
  filter has no value left and is not drawn, its forest cards and its promo cards), each with the place
  of the first card as its limit:
  what stands above the list may take less room, never more. It has them for three kinds of window,
  because a row wraps by the width of the page and a style sheet changes the page by the width of the
  window: one that keeps 15 px for its scrollbar, which the wide screen of the tests is; one that keeps
  none and has a finger, which the phone is; and one that keeps none and has a mouse, which the wide
  screen's project opens beside its own (`withoutStrip`). Without the strip a wrap comes some 15 px
  sooner, and from 760 px, where the filters stand open, their chips are taller under a finger. Each
  kind goes through all the widths. The round button's box is read in the first two: nothing that the
  button stands beside goes by the pointer. A part that is a few pixels wider can cost a row in a band
  of widths that no test screen has: `THEME_WIDTHS=all` goes through every width.
  A sort order that changes nothing in a game is hidden there (`theme.css`; a data test holds the
  reasons).
- Nothing above the list follows the pointer (`@media (pointer: …)`) on a narrow screen: the height of
  the site's controls there goes by the width, so the list begins at one place for finger and mouse, and
  `e2e/everdell.spec.ts` holds it there. The test browser that plays a phone stops saying "coarse" as a
  page is left, and a rule for fingers above the list changes the page's height at that moment (4 px for
  each row of the site's controls). The kit notes the place as the visitor saw it either way
  (`docs/KIT.md`, "put parts of the site's own into the page"), and its reload tests pass with such a
  rule; the site's test of the list's place fails. From 760 px "Reset" is 44 px high under a finger and
  40 px with a mouse, and its row is as high for the one as for the other: the button reaches 2 px into
  the space above the row and 2 px into the space under it (`theme.css`), so the list begins no lower
  for it. `e2e/first-visit.spec.ts` holds the height, and the limits of `e2e/theme.spec.ts` the place of
  the list under a finger.

## The order of a list

- A list stands in groups, one for each kind, in the order of `KINDS` (`src/game/transform.ts`): critters,
  constructions, special events, basic events, every other kind, and the forest cards last (asked by the
  site's owner, 5 Dec 2026). Emerland's list does not tell critters from constructions: its one kind
  stands where those two do. The games never mix, and inside a group the entries stand as the order by
  name has them (the game, the document, the name). It is the first of `sorts` in `config.ts` (`kind`,
  "Kind, then name"): the order of a list that no order was chosen for, which needs no name in the
  address, the one that "Reset" leads to, and the one that "previous" and "next" in an opened entry
  follow.
- The kit sorts a field of the kind `oneOf` by the order its values are declared in. So the order of
  `KINDS` is the order of the groups and of the chips of the kind filter, both: a new kind goes before
  `forest`, and a kind moved in that list moves its group and its chip. The chips wrap by their order,
  so a moved kind can cost the open filters a row, and the first row of cards its place: with the forest
  cards at the end, Everdell's kinds need a column a little wider than the two beside them, and have it
  from 1229 px (`theme.css`; the widths go by the pointer, as the chips do). They have it while all
  three filters show: a filter without a value left is not drawn and the kit gives its room to the
  others, so a rule for three columns that took hold there would leave one empty. The limits of
  `e2e/theme.spec.ts` are the places measured with the chips in this order: run it with
  `THEME_WIDTHS=all` after a kind is added or moved.
- The other orders are the ones their names in an address stand for: `name` (the game, the document, the
  name), `box`, `points`. A search ranks by how well an entry matches until an order is chosen. In
  Emerland, which has one kind, the order by name is the same list as the first and is left out of the
  menu ("Three games in the kit's one list" above).
- A group has no heading. The kit's list is one list of cards of one height, each at a place worked out
  from its number, with only the rows near the screen in the page: it has no row that is not a card. A
  heading laid over the list by the site's styles would lie over cards, and the place that the kit
  keeps on Back, Forward and a reload would know nothing of it. Headings are for cardsearch-kit to
  build (rule 2 of `docs/KIT.md`). What tells the groups apart is the band of each card, which names
  its kind.
- `src/game/order.test.ts` holds the order for every game and every box, entry by entry, against the
  order by name worked out without the kit's sort. `e2e/kind-order.spec.ts` holds it in the browser on
  both test screens: the base game's five groups, all of Everdell, Duo, "previous" and "next", the menu,
  a search, and a browser that speaks Slovak, which has a letter "ch" after "h" (the names are sorted by
  the site's language, not the browser's). Its views are opened by their address, with the game in it.

## The cards in the printed card's frame

The 48 critters and constructions of Everdell's base game are drawn in the frame of the printed card,
in the list and opened, and a forest location (22 entries, in four boxes) as a board on its post:
opened, and in a list that has the room for one. Every other entry is words on a sheet, with a picture
on that sheet where the entry shows one ("The pictures a model made for entries beyond the base game"
below; `CardFace.tsx` chooses; `place.ts` has the boxes and kinds).

- The frame is a style sheet, `src/game/frame.css`, which `npm run frame:make`
  (`src/game/make-frame.mjs`) writes from numbers: the places of the parts as shares of the card's
  width (`frame/geometry.ts`), the print's colours and copy marks (`frame/spec.ts`), the sizes of the
  type and what is worked out for one card (`frame/fit.ts`: the size and the middle of its name, its
  pairing, its marks). Edit no rule of `frame.css`. The script writes the frame's entry in
  `data/sources.json` as well: one ornament with every shape of the sheet named, on the record as
  written by a model after the look of the printed card, with the colours that are the print's own
  (`printColours`). The entry's day is `DAY` in the script: the day of the newest change to the style
  sheet in the repository's history. Whoever changes the sheet sets it, in the same commit: no test
  reads the history, so a day left behind fails nothing. The component (`PrintedCard.tsx`) draws
  nothing: a sign is a file of `public/icons/`, a shape a rule of the sheet.
- A card's cost boards stand under each other in the order of the cost, with one gap between any two,
  whatever the two resources are (`costConstruction.gap` in `frame/geometry.ts`, a number of the
  site's own: 6 px of the print's 733). They are one column of the style sheet (`.ec-planks`), and no
  rule gives a board a place or a margin of its own. The print sets a cost another way: each resource
  has a row there, a card that does not cost a resource leaves its row empty, and the rows are not
  evenly apart. From the print a construction's first board has its top, which is the top of the
  twigs' row, and each board the height of its resource's row; a critter's one board stands where
  the print has it. So a construction that costs no twigs begins higher than on its printed card.
  `costBoards` in `frame/geometry.ts` is that arithmetic for any cost. `test/cards.test.mjs` holds
  the table and the style sheet to it, and `e2e/cards.spec.ts` the painted cards, in the list and
  opened: the 48, and on a critter and on a construction every cost that no printed card has (one to
  four boards, in every order of the four resources: the component draws a cost in the record's
  order, and a rule that set the boards by their resource in that order would pass on the 48). In
  the copy with more languages `e2e/second-language.spec.ts` holds a list and two opened cards in
  each of them. Where a file says that the places of the frame's parts were measured on printed
  cards (the frame's entry, the head of `make-frame.mjs`, `README.md`, `NOTICE`), it names the cost
  boards of a construction as what was not, and the entry says where a card's first board stands;
  `test/cards.test.mjs` holds the four.
- What a card's frame shows and the publisher's lists leave out (colour, cost, points, Unique or
  Common, pairing, the number in the deck, the words printed on the card, what its picture shows) is
  in `data/printed.json`: one record for each card, read from the card's own page on the rules site
  Dized, with the page and the day. `npm run printed:pull -- <the reading's file>`
  (`src/game/import-printed.mjs`) writes it and its checksum; never by hand. No picture and no address
  of one is in it. `data/cards.json` is not changed by it: an opened card says under the frame what the
  lists leave out, as on every other entry, and that the frame's values were read from the card's page, with the day.
  `data/picture-words.json` has one short line of what each picture shows.
- A printed text is taken apart by `frame/text.ts`: the small line in italics, a worker space or a
  point token that stands above the text, and each symbol in square brackets. Four symbols have no
  drawing and stand as words in a small box (`test/cards.test.mjs` lists them with the reason). The
  words are the record's, but for two that the record describes in a sentence ("symbol: a card with an
  arrow pointing down", on the Ranger and the Dungeon): set into a card's text, a sentence reads as
  words of the card. The frame shows a few words of the site's for each (`SHORT_FOR` in
  `frame/text.ts`, the texts `frame.symbol.…`), made of words the record has for the symbol, and a
  screen reader and the pointer are given the record's words. The record is not changed for it.
- An opened card is the frame as large as the window allows, growing with its text, the link
  "Original card" to the card's page (`rel="noreferrer"`), and under it a sheet (`.es-sheet`) with
  what the entry has on every other card: its own text from the publisher's list, the links, the
  note, what is missing, the source.
- The kit gives every card of a list one height. Two kinds of list have the printed card's (1024 of
  733, a little more on a card narrower than 300 px, and the room for the credit under it): a list
  that can hold one of the 48, and a list of forest locations alone (the only kind its address
  names). Every other list keeps 232 px. `placeHeight` (`place.ts`) reads which from the list's
  address (the game, the boxes, the kinds) when the kit asks for the height, and reads it as the kit
  does: a value that is no game, box or kind of the config is no filter (`kind=event`, a capital, a
  stop taken into a link), and the kit shows the list without it. Read as it stands, such a value
  would give the low place to a list that holds the 48, and each printed card would be cut there at
  232 px. So no printed card stands in a low place, whatever an address names: `test/cards.test.mjs`
  holds that over the kit's own reading of the addresses it builds from the three filters: each
  known value, and unknown ones in each place, among them a known value with a capital, which a
  rule that read values without their case would take for a box, a kind or a game without printed
  cards. `e2e/cards.spec.ts` opens three such addresses and types a letter into the
  search, which the kit shows a moment before it writes the address. A box whose only such
  entries are its few forest locations keeps the low place (Pearlbrook has 4 among 46 entries,
  Bellfaire 4 among 29, Newleaf 3 among 74): there a forest location is words on a sheet, as the
  entries around it, and its board is in the opened entry. `CardFace.tsx` asks the same rule
  (`tallHere`), so a board is never drawn into a low place; `e2e/cards.spec.ts` opens the three
  boxes, and goes from a list of forest locations to the whole box and back in the page. In a list
  of Everdell with every box, which holds the 48, an entry of words stands in a place as high as a
  printed card: 449 px against 232 px on a wide screen and 546 px on a phone, for 451 entries. A
  wider card is never lower: the kit's test of the height walks the whole list once for every width
  from which a card would get less, and on the phone of the tests one such walk more does not fit
  the test's time.
- In the list a text that needs more room than its sheet has is cut at a whole line with an ellipsis
  (`useLinesThatFit` in `PrintedCard.tsx`) and is whole in the opened card. On the wide test screen
  that is eight of the 48 (the Cemetery, the Chapel, the Clock Tower, the Crane, the Dungeon, the
  Monastery, the Post Office, the University; the Cemetery and the Monastery keep one line), on the
  phone's five. With the art off a card has no credit under it and its face has that room as well:
  the Dungeon alone is cut on the wide screen, three cards on the phone's (`CUT` in
  `e2e/cards.spec.ts`, which fails when a changed size of the type or of the sheet costs or gains a
  card). The lines that fit are counted when the card is drawn, and again
  when the text's part of the sheet or anything in it changes its height: a text counted for one
  height and drawn at another is cut through the middle of a line, with no ellipsis. So what stands
  above a text has its height from the style sheet before its picture is there (the sign of a worker
  space: the ratio of its drawing's box, which `frame:make` reads from `signs.mjs`).
  `e2e/cards.spec.ts` opens lists by their address with that sign's file held back, reloads far down
  a list and makes the words wider after the cards are drawn, and finds no text under its sheet.
- The name is the heading and, in the list, the link that opens the card. The heading is a line
  without a height at the band's middle and the name lies across it, so the link has the name's box:
  the kit's tests press a card's link at its middle. `e2e/cards.spec.ts` holds the name inside its
  band, its middle at the band's, and the words of the text inside their sheet: the frame's own
  sheet is held by a data test, a rule of `theme.css` or a font is not.
- A forest location has no name in the publisher's documents. The import names each by the kind's
  words and what it gives ("Forest location: 3 berries"; `forestName` in `frame/forest.ts`, called
  from `transform.ts`), which is its heading, its address and its name for "previous" and "next". Its
  board shows what it gives in signs where the whole text is gains, and in words otherwise; the text
  stands on the sheet under it.
- `test/cards.test.mjs` holds the style sheet and its entry to the script, the record of the 48 to
  its checksum and to the entries, the texts taken apart, the inks of the frame against their parts,
  the forest names, and which addresses get the taller place.

## The pictures a model made for entries beyond the base game

A critter or a construction beyond the base game shows a picture that an AI model made for this site
where a list names one for its name, with the words that say so: the third kind of "What may be shown"
above. As built: 42 pictures on 51 entries (21 of Everdell, 14 of Everdell Duo, 16 of Everdell Emerland).

- What an entry shows is one function, `shows` in `src/game/shows.ts`, with nothing of the page in it.
  One of the 48: the printed card. An entry that carries the name of one of the 48: the art of its own
  printed card where the record holds one, else the base card's art where the record holds a check that
  the two printed cards have the same picture, else words. An entry of the list: its picture. Every
  other entry: words. `src/game/here.ts` hands it the site's records, `CardFace.tsx` draws what it
  answers, and `src/game/shows.test.ts` holds every branch with records of its own.
- An entry that carries the name of a card of the base game never shows a model's picture: the printed
  card has art under that name, and the picture would pass for it. Such an entry is one of Duo or
  Emerland with the id part of one of the 48 (44 entries), or one that `data/prints.json` names as a
  base card in another spelling (`same`: Duo's Clocktower). No code names a card. The step that takes a
  list refuses a row for such a name, and the function shows none that a list named. `own` and `checks`
  of that record are empty. A line of `own` names the entry, a file of `public/art/` whose entry stands
  on a ground as the cards' art does, and what the picture shows. A line of `checks` names the entry,
  the base card with its name, the two printed cards that were looked at side by side, by whom, on which
  day and from what; a rulebook, a shop and a card database are no source. `test/ai.test.mjs` holds the
  form with lines made up there. Who may make such a check is the owner's to say.
- `npm run ai:take -- <the list> <the folder of the pictures> <the records>` (`src/game/take-ai.mjs`)
  is the one step, never by hand. It checks every row: the picture against its record and its line by
  SHA-256, 1024 by 1024 px, the one model `Qwen/Qwen-Image-2512` with weights under Apache-2.0, made from
  words alone. It refuses the name of a base card. It cuts, scales and encodes with ImageMagick (the
  columns 41 to 982 of a construction's picture and 32 to 990 of a critter's, every row; heights of 223,
  319 and 584 px; WebP at quality 82, no metadata), holds the budget, and writes `public/ai/`,
  `data/ai.json`, the entries of `data/sources.json` and `src/game/ai-list.ts`, which the page reads.
  Edit none of the four. An entry has the kit's form for a picture made by a model: the model in an
  author's place, `madeByModel` with the weights and their licence, the day, the prompt and the seed,
  the ruling as its permission, no licence and no `original`. The site then has the pictures of the list
  and no other; `-- --none` is the list without a row. The picture as the model gave it is never
  committed, and nothing of the run that made it comes into the repository: no id of a job, no number
  of a try, no path of a machine (`test/ai.test.mjs` reads every file of `data/` for such a field).
- No picture is changed: cut, scale and encode are the only steps, and no rule of the style sheet cuts
  into one. That holds on the credits page as well, where the kit has the small picture of a file fill
  its box: a rule of `theme.css` shows these whole there. No file and no test of the repository holds
  a list of names that have no picture, or says why a name has none.
- A model's picture is in no field of `data/cards.json`: the kit holds a card's `picture` to
  `public/art/`, and that folder is the printed cards' art alone.
- Where it stands (`SheetPicture` in `CardFace.tsx`, the rules of `.es-pic` in `theme.css`). In a low
  place: 84 px wide beside the text, under the name's line, with "AI-made" under it (`es.ai.mark`). In a
  place with the printed card's height: between the band and the name, as high as the room the sheet
  leaves (the place less `SHEET_HEIGHT`), with its credit line under it (`es.ai.credit`: "AI-made for
  this site. Not the game's art."). Opened: above the name, as wide as the sheet, with that line and the
  kit's "Made by an AI model." (`card.picture.model`). Its alternative text is `es.ai.alt`, "A picture
  made by an AI model for this site.". Nothing says what a picture shows, because no printed card was
  read for it, and no sentence calls it the card's art, the game's art or an illustration of the card.
  For the same reason no sentence compares a picture with its printed card, one way or the other:
  "it does not show what the printed card shows" claims as much as "it shows it", and nobody
  compared the two (`test/ai.test.mjs` reads the texts, `NOTICE`, `README.md` and the list's note for
  either).
  It is drawn only while its entry is among the credits.
- `AI_SHOWN` in `src/game/shown.ts`, off: no entry shows such a picture, and no list and no opened
  entry asks for one. The files stay in the built site, the credits page lists them and says that they
  stand on no card at present, and the notice keeps naming them: the kit ships every file of `public/`
  and lists every entry of the record, and its switch (`ground.show`) reaches a picture on a ground
  alone. `npm run ai:take -- --none` and `npm run drawn:make` take the files, the list, the entries and
  the words out. `ART_SHOWN` leaves these pictures, and `AI_SHOWN` the cards' art. `README.md`, "How to
  take the AI-made pictures off", has the steps; keep it true.
- `test/ai.test.mjs` holds which entries show a picture (the 48, and exactly the list's), the files
  with their bytes and SHA-256 and that the folder holds no other, the entries in the kit's form with
  the one model, the budget, what the list never keeps, what the words that went into the model never
  name (a game of the site, the publisher, its imprint, the artist of the printed cards, Dized) and
  what the model was told to leave out (writing, a mark, a frame, a person), the record of prints and
  checks, the words, the settings, each refusal of the step with a row made up for it, and what
  `NOTICE`, `README.md` and this file say. The step itself does not read a prompt for those names:
  a record that has one is taken, and the data test fails. `e2e/ai.spec.ts` holds the built page on both test screens: every card of the list of each
  box with such a picture, of Duo, of Emerland and of all of Everdell, and every opened entry of the
  list (the picture loaded and whole inside its card, its words under it and whole, the name and the
  text clear of it, no card higher than its place); that an entry with a base card's name and the
  Clocktower ask for none; and that each of the three sizes is asked for by a view at one or at two
  device pixels a CSS pixel. With the setting off, or with an empty list, the same tests find no such
  picture and no request for one.

## The look: two pages, the trees, the wood

`src/game/theme.css` names the colours of two pages: a parchment clearing (light) and a deep forest (dark).
Behind the top of a page stand trees, a search bar of wood under the header, and the foot of the page
is a board of wood. The cards are the same light sheets on both pages. A page as the build wrote it has
the light page's colours and no trees ("What may be shown" above).

- Every colour is a property of the theme's block (`:root`, `:root[data-theme='dark']`), and
  `test/theme.test.mjs` works out every pair: an ink on its ground 4.5:1 or more (`WORDS`), a mark on
  its ground 3:1 or more (`MARKS`). A colour that no pair names fails the test: a new colour goes into
  the list with what stands on it. `themeColor` in `config.ts` is each page's `--kit-bg`.
- A card sets the kit's properties anew from `--es-card-…` (`.kit-card` in `theme.css`), so whatever the
  kit or the site draws inside a card has the card's colours on both pages. The search bar does the same
  for what is chosen in it, and the bar and the foot take the ink of the wood for their focus ring: the
  page's ring does not show on wood.
- The trees are the page's background (`--kit-bg-image`): as wide as the window between two widths.
  Below `--es-backdrop-width` they stop getting smaller. Above `--es-backdrop-most` (1920 px) they stop
  growing and stand in the middle of the window, their two ends thinning into the page: the page is
  1240 px at the most, so from there on its words stand on the same part of the drawing whatever the
  window. Words stand on the trees. The page's ink and its soft ink read on every colour the two
  drawings are drawn in (`test/theme.test.mjs`, from `drawings` in `src/game/make-drawn.mjs`: a colour
  changed there is worked out again). Two things do not read everywhere on them. The colour of a link
  does not on the darker trees of the light page: near the top of a page, what is written in that
  colour has a ground of its own (a sheet, a control) or takes the ink of the words around it and is
  told by its line. And on the light that is laid over the sky of the dark page the data test holds
  the page's ink alone: the soft ink does not read where that light is strongest, and no words in it
  may stand there. `e2e/theme.spec.ts` reads the pixels under the words on the built page: a list with
  everything above it open, in both themes, at widths from 320 to 1920 px (every sixteenth, and both
  sides of each width at which a style sheet changes the page) in the three kinds of window that
  "Three games in the kit's one list" above names, the other views at eight widths, and five views in
  four wider windows up to 3840 px. A page without scripts is the light page for every
  visitor (the kit's script chooses the dark one) and has no trees; the same spec reads four such
  pages. `THEME_WIDTHS=all npx playwright test e2e/theme.spec.ts` reads every width from 320 to
  1920 px: run it after a change to a drawing, a palette or what stands at the top of a page.
- The wooden bar is the kit's search bar with a board under it (`.kit-searchbar::before`). From 600 px
  the kit sets the bar's margin and padding with `!important`, which the site's sheet cannot change:
  the board keeps to the inside of that box.
- The round button and the games stand in the header's row, and the style sheet lifts them there
  (they are placed against `.kit-page`; the kit has no place in its header): the button from 480 px,
  the games from 1280 px, the width from which the row is as wide in every window. Under 480 px the
  button stands at the end of the row above the search box. That row begins with the way to the note
  on what is missing, which is as wide as its words and no wider: a control with a box of its own
  there reaches under the button, and costs a row above the list where it no longer fits beside
  "works with". "Reset", which begins the row under the games, keeps a row to itself under 480 px for
  that reason: beside it the way to the note would end where the button stands. From 480 px the
  sentence about what "works with" shows has a row of its own under those controls, as wide as the
  page: inside the picker's box, which shares its row with "Reset", it would run into more lines.
  While the note is open, which then has a row to itself, the sentence stands between the picker and
  the note: under the note the keyboard would reach its link before the note that stands above it
  (`e2e/first-visit.spec.ts`). What is lifted keeps its place in the keyboard's order, which is the
  page's: the name, the theme, the games, "Reset", "works with" and the link of its sentence, the
  note, the button, the search box. `e2e/theme.spec.ts` holds that the games touch neither the name
  nor the choice of the theme from 1280 to 1920 px, that each of them is hit at its middle, and that
  the button's box crosses no other control above the list from 320 to 1920 px, with the note closed
  and open.
- On a phone the credits are a sheet from edge to edge. An inherited test jumps to the foot of that
  page and wants every picture of the list loaded; a browser loads those within its reach of the first
  screen and of the last, and a list that wraps into more lines has pictures out of both.

## Publishing

- The site is at `https://navarog.github.io/eversearch/`, its repository at
  `https://github.com/navarog/eversearch`. `.github/workflows/site.yml` is the site's own file. It
  builds and tests every push and every pull request, and publishes when `scripts/publish.mjs` says
  so. The config has
  `deploy: { branch: 'main', onPush: true }`: a push to `main` publishes, and so does a run of the
  workflow started by hand on `main`. No other branch, no tag and no pull request does.
  `test/publish.test.mjs` holds the setting, the answers of the rule, the workflow's shape and its
  limits. The repository's Pages source is "GitHub Actions".
- A run is three kinds of job. `build` lints, runs the data tests and the unit tests, builds the site
  and hands `dist/` on. `browser-tests` is several jobs side by side, one for each number in the
  shards of its matrix, because a run waits for its slowest job: each runs its part of the list
  (`npm run test:e2e -- --shard=<its number>/<the number of jobs>`). `deploy` puts the site out. On
  a person's machine nothing is cut: `npm test` and `npm run test:e2e` run the whole list. What makes
  those jobs the whole test of what is published, each held by `test/publish.test.mjs` with the
  faults it fails on:
  - Every test is in exactly one job. The test has Playwright list the whole list and each part (no
    browser starts for that): the whole list first and by itself, into a folder of the run's own
    that starts empty, as a runner of GitHub does. Listings that compile the same specs at one time
    remove each other's files, and a test is then listed at a line that is not its own; a machine
    that has run the browser tests has them compiled and never shows it. The shards are 1, 2, 3 and
    so on, and the number of parts is GitHub's count of the jobs. What would be quiet is a number
    written twice in the place of another, or the count written out beside a shorter list: a part
    that no job runs, in a run that is green. A number left out is loud: the last job asks for a
    part past the count, and Playwright ends it with an error.
  - One build. `build` takes a checksum of `dist/` and hands the folder on as a file of the run; its
    next step uploads the same folder for Pages. A job of the browser tests builds nothing: it
    fetches that file, stops when its checksum is not the build's, and tests it. So the files the
    tests ran against are the files that are published. The file is kept one day (`README.md`, "How
    to take the cards' art off", says what that means for a build with the art in it).
  - The site waits for every job. `deploy` needs all the others, and its `if` names no status
    function: GitHub then skips it when one of them has not passed. That rule is GitHub's; nothing
    here holds it, and no run was made to fail to see it: the first run on `main` with a red part
    shows `deploy` skipped. No job and no step has `continue-on-error`. A test cannot run GitHub: the
    test reads the letters of the workflow, and a run on GitHub shows the jobs.
  - Time. GitHub ends a job at its limit, whatever the tests say: a run in which no test fails is
    then a failed check, and on `main` a run that publishes nothing. Playwright cuts the list by the
    number of tests, and their time is uneven (`e2e/theme.spec.ts` and `e2e/cards.spec.ts` take more
    than half of it), so the part with the wide screen's theme tests is the slowest however many
    parts there are. The test reckons each part from the tests in it, every test at the pace of its
    file (`SLOWEST_SECONDS_A_TEST_OF`: timed on a desktop, and made slower by as much as the slowest
    run measured on GitHub's runner was slower than that desktop; no file was timed on the runner),
    and fails when a part would fill more than half of its step's limit, which is well before a run
    meets the limit.
    Whoever adds browser tests and sees it fail adds a number to the shards (the comment above the
    jobs says what a part more gains), or gives the step more minutes and the job with it (its limit
    stays above its steps' limits together). A new spec file gets its pace in that table.
- Work on a branch. A commit on `main` is public once its run has passed, so the tests are the last look
  anyone gets: run `npm test` before a merge.
- Visits, page views and what is used are counted without cookies, at GoatCounter (`docs/KIT.md`,
  "count visits without cookies" and "count what is used"): `count: { visits:
  'https://navarog-eversearch.goatcounter.com/count', views: 'https://navarog.goatcounter.com/count',
  uses: USES }` in `config.ts`. `visits` is the address of the site's own GoatCounter site, which
  keeps "Sessions" on; `views` is the address of a second one, with "Sessions" off, for the page views
  of all the owner's card searches; `USES`, in the same file, is the list of the names that `visits`
  is told of what is used. Nothing in the repository can check either setting of the counter. The
  addresses are no secret and no key, and the count needs none.
  - A page of the published site sends the visit and a page view for a page load, once the page is
    seen, each with no body, no cookie and no `Referer` header. To `visits`: `POST …/count?p=/`, and
    with it at the most `r`, the host of the page a visitor came from (a sister site by its folder).
    To `views`: `POST …/count?p=eversearch-view-<kind>&e=true`, the kind of page that was loaded in one
    of four fixed words (`list`, `card`, `credits`, `notfound`), and no `r`. Both have `b=153` from an
    automated browser. Every address of a list holds a view here (the game), and a page with a view
    names its host alone to the next page: an entry opened in a new tab, and a reload of that tab, is
    counted with `r=https://navarog.github.io`.
  - After the visit, `visits` is sent a name for what is used and for what is drawn:
    `POST …/count?p=<name>&e=true`, with `b=153` and no other field, no body, no cookie and no
    `Referer` header. Each name once for a page load, no more than four requests in a second (a name
    that finds no room waits its turn), none before the page was seen. At that address the counter
    counts one browser behind one internet address once in eight hours for a name: a number is
    visitors who used a thing, not presses. A name is looked up in a list that is made from the config
    and `data/cards.json` as the page starts, and what is not in the list sends nothing
    (`npm run count:names` prints it):
    - the kit's names for its controls and screens (`docs/KIT.md` has the table): the search
      (`search-typed`, and `search-typed-text` or `search-typed-nothing` for what it came to), the
      filters, the order, an entry opened, stepped to or copied, the screens, an empty list, an error;
    - which one it was, as `USES` lists it: every filter with its values (`filter-kind-critter`), but
      "works with" by its name alone (`filter-with`, never what was picked); every sort order
      (`sort-points`); every entry whose details are drawn, by its id of `data/cards.json` and nothing
      else (`view-card-base-farm`); the language (`language-shown-en`); each of the other card searches
      (`link-more-search-wingsearch`). With one language in the list the choice of languages and the
      note under a card are not drawn, and their names (`language-opened`, `language-picked-en`,
      `note-opened`, `note-original`, `note-correction`) have no control to send them;
    - the names of the site's own controls (`own` in `USES`, each said in the comment there), which
      the kit cannot know: the round button, the note on what is missing, the marks that lead to the
      credits, the links of an entry's details, and each kind of link that leads away.

    A control of the site's own tells its use through `src/game/tell.ts`, at a press of the visitor's
    and with a name written out at the call: the games tell `filter-game` with the game, "Reset" tells
    `filter-reset` as the kit's "Clear all" does, "works with" tells `filter-with` where something is
    picked and nothing where it is taken off again (the picker set back to "anything", the link "Show
    everything again"). A name goes once for a page load, so a step that wants a control to tell
    nothing stands in a page load in which that name has not gone: after it, nothing would show a
    second one. A new control gets
    a name in `own` (small letters, digits and hyphens; a link by its kind, never by its address), its
    line in the comment there, a call at its press and a step in `e2e/uses.spec.ts`. Never hand the
    door a word a visitor typed, an address, a title or anything the browser keeps, and never put a
    name together: a name that is not in the list is not sent, and the rule is wider than that check.
    What an address sets, or what the browser has kept for an address without a game, is no press and
    tells nothing; the screen it opens is told by the kit.
  - Of the address the sender reads the host name and nothing else. It loads no script of the
    counter's, wraps no History method and listens for no `popstate`. So the site's own changes of the
    address send no visit and no page view: the game that an address without one is given on arrival,
    the switch between the games, "Reset", "works with". Neither does an entry or the credits opened
    from a list: a page view is sent with the visit, for the kind of page the address opened, and for
    nothing after it. Of such a change the count is told what the kit's store draws then (the kind of
    screen, and an entry by its id), and by the control that was pressed its name.
  - Only the published site counts: the page's host name is the one of `site.origin`, and the page
    stands in no frame. A local build, `npm run preview` and a copy under another host name send
    nothing, no name of use either, and say nothing of a count.
  - The page says so in one line of the footer, the kit's (`count.said.views.uses`): "Every visit is
    counted without cookies by GoatCounter: a page view, the site you came from, your country, your
    search, filters, sorting, buttons, links, cards and language, never what you type. It stores
    nothing in your browser." It stands after the paragraphs of the notice and before the row "More
    card searches", in the notice's type and the foot's ink, and only where a count is sent. So a spec
    that opens the build on this machine sees the footer without it, and a page written at build time
    does not have it: without the script nothing is counted. It is no paragraph of the notice, and the
    site words no sentence of its own in its place. The site's own names are buttons and links, which
    the sentence names: a control of another kind gets its word there first.
  - `views` and `uses` are no settings to change alone. Without `views` a page load sends no page
    view and the footer's line is the kit's sentence without it (`count.said.uses`). Without `uses` no
    name of use is sent and the line is the kit's `count.said.views`. Either goes out in one commit
    with what `test/publish.test.mjs` holds of the setting and of the line, and with what `README.md`
    and this point say of it; `views` with the second address in `e2e/everdell.spec.ts` as well.

  `README.md` says it to a reader in two places ("What it shows of the games, and what it does not",
  "Publishing"). `test/publish.test.mjs` holds the line and the two files to each other, both ways.
  With the line: the two addresses and the list, the README's sentences and the footer's line as both
  files quote it. With the line out, or emptied (`count: { visits: '' }`): that neither file names
  GoatCounter. Another address, one of the two alone, or the line without its list fails it whatever
  the files say: the test names both addresses (`COUNTED_AT`, `VIEWED_AT`) and the list.
  `test/uses.test.mjs` holds the list: what it comes to, that an entry's name is its id of the data,
  that every name of `own` has a control that tells it, that every call in `src/game/` hands the door
  a name written out there and nothing else, and what the two files say of the names.
  `e2e/everdell.spec.ts` shows the build under its live name with a stand-in for the
  counter: a first visit at the plain address sends the visit and the page view, each with its fields
  and nothing else; the switch between the games, "works with", a search, an opened entry, "Reset",
  Back, Forward and ten seconds of the page's timers send neither again, and beside them names of the
  list alone; a reload sends the two again, without a cookie,
  though the stand-in's answers to the first two offered one, and the browser holds none; an entry
  opened in a new tab from the list of a first visit, and a reload of that tab, is counted with the
  site's host in `r` and as a page view of the kind `card`; the footer has the line on a list, an opened
  entry, the credits and the page "not found", in both themes, and each of those page loads is a page
  view of its kind; and the two tests of what the next page is told keep the count's requests apart from
  the ones they refuse, and hold what each was sent (they refuse the request, so no cookie is on offer
  there). `e2e/uses.spec.ts` holds the names the same way, on both test screens: each control of the
  site's own tells its name, once for a page load; no word that was typed is in a request, a space
  alone is no kind of search and a box emptied by the keys tells nothing; what an address sets and
  what the browser has kept tell nothing, neither does "works with" taken off again where an address
  had set it, and no address is in a request; no cookie is sent or kept
  and the browser's storage has the names it has on a build that counts nothing; a page that nobody
  sees tells nothing, and the visit goes first; two browsers that do the same send the same. The
  kit's own spec walks the kit's controls (`e2e/count.spec.ts`). No test and no command of this
  repository asks the counter. To switch the count off, take
  the line out of the config (`docs/KIT.md` has the steps) and, in the same commit, what `README.md`
  and this point say of the count: until both are out `npm run test:data` fails, and a run that fails
  publishes nothing. With the line, and with the line and those words out, every test passes.
- Google Analytics is not used. cardsearch-kit, which this site is built on, has no way to count with it
  since 0.11.0: a config that names `analytics` is refused by the build and by `npm run test:data`. No
  file of the repository names that counter: none of its hosts, no word of its tag, no id of its form.
  `test/publish.test.mjs` reads every file for them with the kit's search (`test/googles-counter.mjs`),
  and a line that names one turns it red: say what is meant in other words.
- What a browser holds of the site, and which hosts a page asks, is one list: `data/browser.json`. No
  cookie and no database; three names in the local storage, each kept at a press (`kit:theme`,
  `kit:/eversearch/:game`, `kit:/eversearch/:boxes`), one in the session storage for the place in the
  list, and the cache and the worker that let the site work without a network. `e2e/browser.spec.ts`
  walks the built site against the list on both test screens: a first visit, the games and the boxes,
  a search with the filters and the order, the theme, an entry and back, Back and Forward, a link to
  another card search, the other kinds of page, each on this machine and under the published name
  with a stand-in for the counter, and the site with its service worker on. Each walk is made by a
  browser that has kept nothing and by one that comes with things kept for the host that the site
  does not write: an answer about Google Analytics under the two names by which cardsearch-kit kept
  one up to 0.10.0 (for a made-up folder of the host and for this site's own), and cookies under the
  names of that counter's. They are made up and are no other site's record: what another site of
  the host keeps has names of its own, which nothing here knows. The site neither reads nor removes
  what it did not write, and the walk holds that. A name or a host that the list does not have
  fails it. One test more of that spec is about the files in the cache, not about its name: after a
  new version of the site, a drawing that the page shows and the worker saves when it is first shown
  (`drawn/sprig-light.svg`, which the worker's list does not hold) is the new version's, asked of the
  host past the copy the browser kept. It runs in the browser that the kit's fixtures start for such
  a test (`openWithBrowserCache`; `docs/KIT.md`, rule 10): the kit's guard and `e2e/home.ts` cut a
  context off by routes, a route switches the browser's own cache off, and behind one the test
  would pass on a worker that takes the browser's copy for its own. That browser finds no host but
  this machine's, and a request to another fails the test. `test/publish.test.mjs` holds that this
  is the one test that asks for it. Should the drawing go into the worker's list or off the page,
  the test says so: give it another file that a page shows and the list does not hold. `README.md` ("What is kept in the browser") says the list in words, and
  `test/publish.test.mjs` holds the two together, line by line. The theme's name alone has no folder
  of the site in it: the kit keeps it so that a site of the host that is built on the same kit
  follows one choice, and the list says that of the name and names no site. What the site keeps
  next, or asks next, goes into the list and the README in the same commit.
- What a visitor looked for is not told to the page they go on to, and the kit sees to it. The sister
  sites in the footer are on this host and count visits, and a browser gives a page of the same host the
  whole address a visitor came from: here the search, the game, the filters. While the address holds a
  view (the game, a search, a filter, "works with", a sort order), the kit keeps
  `<meta name="referrer" content="origin">` in the page, and whatever the visitor goes on to is told
  `https://navarog.github.io/` and no more (`docs/KIT.md`, "know what a link tells the next page"). From
  an address without a view (the credits; a list and an entry are given their game on arrival, also on
  a first visit) a page of this host is told that address, a sister
  site as well as an entry opened in a new tab, and another host the host alone, which is the browser's
  own rule. No code of the site gives a link of the kit's a `referrerpolicy`: such a link keeps its own
  word, and the kit's inherited test, which follows a link of the footer from the credits, fails then. A
  link the site draws itself may say less: its links to the publisher's documents have
  `rel="noreferrer"` and tell the publisher nothing. `e2e/everdell.spec.ts` shows the build under its
  live name, plays the next page with a stand-in, reads what it is told from a search, from a game
  chosen with the site's own switch, from a filtered game and from the credits, and ends by giving one
  link the word `unsafe-url` to see the search arrive. The kit's word needs its script: the pages
  written at build time, which a visitor without scripts reads, have no link to a sister site, and the
  same spec reads them all for one. Whoever puts something new into the address has this to keep: the
  kit takes for a view what the config declares (`game` and `with` are filters), and a parameter it does
  not know is told to the next page with the rest of the address.
- No file links a repository that is not public. `test/publish.test.mjs` lists the repositories on GitHub
  that a file may link (`ON_GITHUB`); a new one goes onto the list after someone has seen that it is public.
  cardsearch-kit is not: its name is written without a link. No file holds a path of someone's machine.
- `robots.txt`: the site is a folder of a host (`navarog.github.io/eversearch/`), where no crawler reads
  the file; `npm run build` says so and prints the sitemap line for the host's own file. The config names no
  crawler to keep out (`robots.disallow`).
- The addresses of the publisher's documents come from the data repository's record of its sources
  (`documents` in `data/everdell-data.json`). When the publisher moves a document, the address is corrected
  there and arrives with `data:pull`.
- Taking the site down: `README.md`, "How to take this site down". Keep it true when the workflow or the
  hosting changes; a test holds its steps in their order.

## A second language

The site is in one language, and `README.md` ("A second language") says what a change that adds one
has to bring, what then appears, what is kept in the browser and how a correction is suggested. Keep
it true. The texts would have to come from the publisher's own translated material: whether a text
from anywhere else is shown under the note is the owner's to decide, and nobody decides it in the
owner's place.

- With one language in the list nothing of this is on a page: no choice of languages, no line of a
  first visit, no mark under a card, nothing kept or read for a language, and no other language by an
  address, by what a browser kept or by what a browser asks for. `test/languages.test.mjs` holds the
  list, the table and the card texts to English, that no language has a setting, and that no file
  the site is built from names a made-up language; `e2e/second-language.spec.ts` holds the built
  site in a browser, and reads `dist/`. The kit builds a site in one language without the note, the
  line and their rules (`docs/KIT.md`), so naming the note in `parts.tsx` costs such a site nothing.
- What a second language brings is the kit's: `note: TextsNote` in `src/game/parts.tsx`, and in
  `config.ts` `note` (the word `printed` for the printed edition, and this repository for
  corrections) and `marks` (the two icons). English has no entry in `languageSettings`: the kit
  writes its numbers and its days by the tag `en`, and a second language names its own settings there.
  The form a correction opens is the site's own file, `.github/ISSUE_TEMPLATE/translation.yml`. The
  kit's button names four of its fields by their `id` (`language`, `card`, `field`, `current`), and
  `test/languages.test.mjs` holds the file to the address the kit builds: a field renamed in the form
  would be left empty without a word from anyone. The form has no label and no assignee: the
  repository may have neither.
- The site's own parts beside the kit's page are not in the kit's tree, where a part is handed its
  texts. `src/game/speak.ts` gives them a translator for each language, made as the kit makes its
  own, and tells them when the language changes: it watches `<html lang>`, which the kit sets before
  its first draw and with every pick. A site in one language watches nothing. The names of the cards
  in a language come from its file of card texts, by the kit's own loader. In `Site.tsx` a part takes
  its words from `useWords()`; in the kit's tree (`CardFace.tsx`, `PrintedCard.tsx`, `parts.tsx`)
  from `useKit()`.
- So no word, no number and no day is typed into a part, and `test/languages.test.mjs` reads the
  four files for it. A list is joined by a text (`es.list`, `es.list.names`, `es.list.dot`), a label
  ends as `es.labelled` says, two sentences stand `es.gap` apart. A sentence with a number is said
  with `say` (in `Site.tsx`) or `written` and `byCount` of `speak.ts`, which write the number as the
  language does; a day with `t.date`, by the language's tag. A value printed on a card is the card's
  and keeps its digits. In English a visitor reads a day in two forms, and each stays as it is: a
  day of the record with the day first ("3 December 2026": `fetchedDay` in `fetched.ts` names the
  form, the credits and the note on what is missing show it), and the day a printed card was read
  as the kit writes an English day, the month first ("December 5, 2026", in the sentence under each
  card of the printed frame). `test/languages.test.mjs` and `e2e/cards.spec.ts` hold both; one form
  for both changes words a visitor reads, and is the owner's to decide. The same test lists every
  place of `src/game/` that names a language's tag or asks the browser for a language's rules, each
  with why it may: `fetched.ts` for that English day; the import sorts the record's links by their
  English names, once, for every visitor; "works with" sorts its cards by their names in the
  language shown.
- A value of the record is written in English whatever the page is in: the title of a document, an
  address, a checksum, the name of a repository. On a page in another language it says so, in an
  element of its own by `lang` and `dir` (`ofRecord`), inside a sentence by the two signs that set it
  apart (`apart`). A text of a card that the site draws in an element of its own (the foil text, the
  note, a cost, the heading of the publisher's list, the other names) says what it is through the
  kit's `useCardText` (`Said` in `CardFace.tsx`), as the kit's parts do for the name and the text: the
  note's tint and its button for the first language's text go by that. The frame of a card of the
  base deck shows the words of the printed card, which the record has in English (the line of its
  kind, its text, its flavour text, the printed name): each says so too, and a sign inside those
  words whose name is a text of the table names the language of the page again (`ofPage`). The
  entry's own text stands under the frame, in the language. A forest board has the entry's text on
  its sheet, through `useCardText` like the others, and its heading is the text `frame.forest`: the
  kind's words in the language the entry's name is in. What the board gives is read from the English
  text (`frame/forest.ts`), so an entry in another language has its text in words on the board, and
  the picture's words (`alt`) of a framed card are English. In the first language each of these adds
  nothing to the page.
- A link of the site's own carries the language where the address carries it (`inLanguage` in
  `Site.tsx`, `listOf` in `CardFace.tsx`): the kit names the language in an address only where the
  address would be read as another without it.
- The style sheet names no left and no right for what stands in the header's row and above the list:
  the round button, the room the choice of theme leaves for it and the games are placed by the
  start and the end of the line (`inset-inline`, `margin-inline`). With a choice of languages in the
  row the games stand at the beginning of their room (`.es-switch[data-languages]`); the room is
  that of three names about as long as the English ones.
- The site in more than one language is tried in a copy: `npm run test:languages`
  (`test/languages-copy.mjs`). The script writes two made-up languages into a copy of the repository
  (`qaa`, every word longer, which a visit begins in; `qab`, in Arabic letters from right to left,
  which is offered), card texts from three made-up sources for two entries in three, and made-up
  count addresses; it builds the copy and runs `e2e/languages.spec.ts`, `e2e/count.spec.ts` and
  `e2e/second-language.spec.ts` there, and fails on a test that is skipped though the copy has what
  it needs (`MAY_SKIP` lists the others with why). The script changes `config.ts` and `data.ts` by
  the lines it names: a line written another way stops it, and `test/languages.test.mjs` holds the
  two it can. No real language's words go into it, and no file of `src/`, `data/` or `public/` reads
  it. The workflow does not run it: a job that builds a second site is the owner's to add. Run it
  after a change to the site's own parts, to what stands in the header's row or to a text, and
  `-- --keep` leaves the copy to look at.
