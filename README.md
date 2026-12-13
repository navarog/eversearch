# Eversearch

An unofficial fan site for the cards of **Everdell**, **Everdell Duo** and **Everdell Emerland**: look up what a
card does and which other cards it works with. It is at <https://navarog.github.io/eversearch/>.

This is not an official Tabletop Tycoon site and has no official connection to Everdell. It is not endorsed by
Tabletop Tycoon, Inc. (Tycoon Games) or by Starling Games, its imprint. The games' names, card names, texts,
rules, icons and art belong to the publisher.

## What a player gets

- **Three games that do not mix.** A switch at the top chooses Everdell (451 entries, its expansions as box
  filters), Everdell Duo (80) or Everdell Emerland (68). The choice is in the address (`?game=duo`), and
  the browser keeps the game and the boxes a visitor chose: the site's own address leads to them at the
  next visit. An address that names a game or a box shows what it says to whoever opens it and keeps
  nothing; a game without a box is the game with every box, and the three games together are
  `?game=everdell,duo,emerland`. A search, the other filters and the order of the list are in the address
  alone. A browser that has kept nothing is shown Everdell with the base game at the site's own address,
  79 of the 599 entries, and the address then says so (`?game=everdell&box=base`). In the list of all
  three each entry is marked with its game (an entry of Everdell with its box).
- **"Reset to Everdell · Base game"**, a button above the search box on every list: one press shows the
  79 entries of Everdell's base game with no search and no other filter, and that is what the browser
  keeps from then on.
- **Search** over names and all rules text, tolerant of typos.
- **Works with.** For any card, kind of card or card colour: the entries whose text names it, the entries its
  own text names, its pairing, and its other versions. From an entry it is one tap to each of them.
- **A list in groups.** Critters first, then constructions, special events, basic events, the other kinds
  of a box, and the forest cards last; inside a group by name. The menu "Sort by" has the plain order by
  name, and a search puts the best match first.
- **The base game's cards as they are printed.** The 48 critters and constructions of Everdell's base game
  stand in the frame of the printed card, in the list and opened: the name on its band, the cost, the
  points, the colour and the symbol of the card type, the text, the pairing, and the card's own picture.
  A forest location is a board on its post, named by what it gives: opened, in a list of forest
  locations and in a list with the base game's cards. Every other entry is words on a sheet, and so is
  a forest location in the list of a box that has only a few of them (Pearlbrook, Bellfaire, Newleaf).
- **A picture on other critters and constructions, marked AI-made.** An entry beyond the base game whose
  name is on the site's list of such pictures has a picture on its sheet that an AI model made for this
  site: small beside the text in the list of a box, larger in a list with the base game's cards and in
  the opened entry, each time with the words that say so. It is not the game's art: no printed card
  was read for it.
- **A page per entry** with its own address, and a link to the page of the official document it comes from.
- **Honest gaps.** The publisher's card reference for Everdell leaves out what is printed on the cards (cost,
  base points, card colour, Unique or Common, most pairings), and so does the index of Everdell Duo. An entry
  names what is missing and guesses nothing in its place, and a game gets no filter that would depend on a
  field its list does not have. For the 48 critters and constructions of the base game the frame of the
  card shows those values, read from each card's page on the rules site Dized. For 51 critters and
  constructions of other boxes the site shows some of them where two card lists made by players agree,
  each marked "from players' card lists (two agree)". The search and the filters have neither. Everdell
  Farshore and Everdell Silverfrost are not here: there is no official card list for them.

## What it shows of the games, and what it does not

Counted from `data/cards.json`:

- **599 entries**: 451 of Everdell (402 from The Everdell Archive and the names of the 49 promo cards from the
  product page of the Promo Compilation Pack), 80 of Everdell Duo and 68 of Everdell Emerland, from their card
  indexes. The table under "The data" names the documents.
- **Of each entry, what its document gives:** the name, the game and the box, the kind of card, and the rules
  text, word for word (530 entries have a rules text; the promo cards and 20 Nightweave activity cards have
  none in the documents, and so none here). With it come the text of a card's foil version (22 entries) and
  the reminder a document prints for a whole group of cards (three reminders, on 62 entries): about 18,000
  words of the publisher's text in all. Where a document gives them: the heading the card stands under,
  the points (the 68 cards of Emerland, and one of Everdell), a cost that a text states (1), a pairing that
  a text states (11), the card colour (the 68 cards of Emerland), and where a promo card was given out (49).
- **The number of cards in the deck** for 185 entries, and not always from the entry's own document: for
  the 68 cards of Emerland as its index prints it for each card; for the Farm of Everdell as the Mistwood
  rulebook names it ("the 8 original Farm cards", PDF page 4); and for 116 entries one of each, which no
  document prints for a card. For those 116 a rulebook counts as many cards as the list has entries: the
  Everdell Duo rulebook for its 80 cards (PDF page 2), the Mistwood rulebook for the 5 of Corrin Evertail
  (PDF page 4), and the list of contents in The Gilded Book for the 31 of Legends and More Legends, Rugwort
  and Through Every Season (PDF page 5). Where the number is not from the entry's own document, the site
  says so beside it ("Cards in the deck, by a rulebook's count"), and the note on what is missing names
  the rulebook and the page.
- **What the site adds of its own:** a few plain facts read from the rules text ("when played", "at game
  end"), the links between entries whose texts name each other, and for each entry the link to its page in the
  publisher's document.
- **The art of 48 cards, without a licence.** Each critter and construction of Everdell's base game shows
  the picture of its printed card, by Andrew Bosley, © Tabletop Tycoon, Inc. No licence was given for
  these pictures and nobody was asked: they are shown on the decision of the site's owner (5 December
  2026), every page says so, and the publisher can have them removed the same day ("How to take the
  cards' art off" below). The middle of each picture is the picture panel of the printed card; around it
  the picture is extended for this site, and a record says how for each card ("The pictures" below).
- **Pictures that an AI model made, on entries beyond the base game.** A critter or a construction whose
  name is on the list in `data/ai.json` shows a picture that an image model generated for this site from
  words alone. No printed card was read for it: it is not the game's art, and "AI-made" stands with
  it wherever it is shown. An entry of Everdell Duo or
  Everdell Emerland that carries the name of one of those 48 cards never shows such a picture ("The
  pictures" below).
- **No whole card face, no logo, and no file of the publisher's as an icon.** The frame of a card, the
  board of a forest location and the symbols are drawings that an AI model wrote as code after the look
  of the games' own, which are the publisher's design, and the page's background and ornaments are
  AI-made for this site. Every page says both.
- **What is printed on those 48 cards and the publisher's lists leave out** (card colour, cost, points,
  Unique or Common, pairing, the number in the deck, the words on the card) was read from each card's
  own page on the rules site Dized (rules.dized.com), with the page and the day in `data/printed.json`. It is shown
  in the frame and nowhere else: under the frame the entry says what the lists leave out, as every
  other entry does.
- **What two card lists made by players agree on**, for critters and constructions beyond the base
  game: 195 values on 51 entries of Pearlbrook, Newleaf, Legends, Extra! Extra! and the Rugwort pack (the
  card colour of 50, the base points of 49, Unique or Common for 41, the number of cards in the deck for
  38, the cost of 7, and for 10 cards of Legends the card of the base game each goes with). The
  publisher's documents have none of these. A value is shown only where two lists that do not copy one
  another say the same, and never without its mark, "from players' card lists (two agree)", which under
  an opened entry leads to the credits page: it names the four lists with their licences
  (<https://navarog.github.io/eversearch/credits/#players-lists>). In a list of cards the mark is an
  asterisk after the value, and a line under the list says what it stands for. These are facts; no text
  and no code of a list is here ("The data" below).
- **A notice on every page**, with and without scripts: that the site is not official (in the words that
  begin the paragraph above), who designed the games, that their names, texts and art belong to the
  publisher, links to the publisher's documents, and what the site shows of the cards' art: on its
  owner's decision and without the publisher's permission.
- The site is free and has no advertising. Its visits, its page views and what is used on it are
  counted at GoatCounter, without cookies: for a page load a page of the published site sends the
  counter the visit with the site a visitor came from and a page view with the kind of page, and the
  counter works out the country. After the visit the page sends a name for each control that is used
  and each screen that is drawn, a filter's value, a sort order and an opened entry among them, each
  name once for a page load. No word a visitor typed is in a request: a search is told as one that
  found entries or found none. Nobody is asked, because the count keeps nothing in the browser
  ("Publishing" below has the requests and the names). What a visitor looked for is
  in the page's address, and the page they go on to is not told it: while the address holds a search, a
  game or a filter, a link names only the host a visitor came from ("Publishing" below). Its code is
  under the MIT licence; the publisher's names and texts are not (see `NOTICE`).

The publisher was not asked before the site went up. Whatever the publisher wants changed or removed is
changed or removed, and if it wants the site gone, the site is taken down the same day: "How to take this
site down" below has the steps. The cards' art alone comes off in one commit: "How to take the cards' art
off".

The site says so to the publisher on every page. In the footer, under the notice and the row of the other
card searches, stands the line "Tabletop Tycoon: if you want anything here changed or removed, or the site
taken down, say so and it is done the same day." The words "say so" lead to the page for a new issue in this
repository (<https://github.com/navarog/eversearch/issues/new>); whoever writes there needs an account with
GitHub. The line is drawn by the site's script. The pages written at build time, which a visitor without
scripts reads, end with the notice and do not have it.

## Development

```sh
npm ci
npx playwright install chromium   # once, for the browser tests
npm run dev                       # development server
npm test                          # lint, data tests, unit tests, build, browser tests
KIT_WORKERS=4 npm test            # the same, four browsers at a time: for a machine busy with other work
npm run test:languages            # the site in two made-up languages, built and tried in a copy ("A second language")
```

Node 22.18 or newer. The site is built on cardsearch-kit, a kit of the same author for card search sites.
The kit has no public repository; its files are in this one under `src/kit/` (`kit.json` names its version
and lists them), under the MIT licence. Everything about the game is in `src/game/`, `data/` and `public/`;
the rest is the kit and is not edited here (`npm run kit:check`), but for the workflow in
`.github/workflows/site.yml`, which is the site's own. `docs/KIT.md` explains the layout and how to add a
field, a filter, an icon or a picture; `CLAUDE.md` has the notes about this site.

## The data

`data/cards.json` is not edited by hand. It is written from the card data repository (everdell-data), where
the publisher's own documents, and nothing else, are read into entries, each against its document and page.
That repository is not public. With it at hand:

```sh
npm run data:pull -- <path to everdell-data>
```

The script writes the entries, the link tokens and the list of source documents (`src/game/generated.ts`) and
the counts the data repository's own tests use (`data/expected-counts.json`), and ends with the data check. It
records in `data/everdell-data.json` the commit it copied from and the checksum of each file it wrote.
`npm run test:data` holds the entries to those counts and the files to those checksums: an entry edited by
hand fails it.

**What a reader without the data repository can check.** `data/everdell-data.json` lists fifteen
documents of the publisher (`documents`), the data repository's list of its sources: the address of each,
the day it was downloaded, its size and its SHA-256. The entries cite four of them (`doc`). The other eleven
are rulebooks: the data repository's record says that it used nine for counts of cards, for rules of the
game and for checks, and two it did not use for the data and lists for reference (the Bellfaire and the
Spirecrest rulebook). The note in that file gives the same numbers, counted by the import. The site shows
that list to its visitors, and says over it which documents the entries cite, by their titles, and what
the others are: the credits page has it
under "The publisher's documents" (<https://navarog.github.io/eversearch/credits/#documents>), a row for
each document with its title, its address, the day, the size and the SHA-256, whole, drawn from the record.
The list is drawn by the site's script; the copy of the credits page written at build time, for a visitor
without scripts, does not have it. Every entry of `data/cards.json` names its document (`doc`) and the
page of the PDF (`page`), and the site links that page from the entry. The note on what is missing names the
day the documents were downloaded ("as the publisher's documents stood on 3 December 2026"), and both days
once they differ; it leads to the list, which says the same over its rows. With the data repository at hand,
`EVERDELL_DATA=<path to everdell-data> npm run test:data` reads the record against it at the commit it names
(without the folder those tests are skipped).

The documents the entries, the notice and the note on what goes together link (the credits page links all
fifteen; the links were not checked live when the site was built):

| Document | Used for |
|---|---|
| [The Everdell Archive](https://cdn.shopify.com/s/files/1/0559/8245/6947/files/The_Everdell_Archive_web_res.pdf?v=1658928003) | the 402 entries of Everdell that are not promo cards: name, box, rules text |
| [Everdell Duo complete card index](https://cdn.shopify.com/s/files/1/0559/8245/6947/files/Duo-Complete_Card_Index-V05-20250527_Web.pdf?v=1748370122) | the 80 cards of Everdell Duo |
| [Everdell Emerland card index](https://cdn.shopify.com/s/files/1/0559/8245/6947/files/Emerland-Card_Index.pdf?v=1761663239) | the 68 cards of Everdell Emerland |
| [Promo Compilation Pack, product page](https://tycoongames.com/products/everdell-promo-compilation-pack-standard) | the names of the 49 promo cards |
| [The Gilded Book](https://cdn.shopify.com/s/files/1/0559/8245/6947/files/The_Gilded_Book_web_res.pdf?v=1658928007), the [Duo](https://cdn.shopify.com/s/files/1/0559/8245/6947/files/Duo_Rulebook_V06_20240712-Web.pdf?v=1723217162) and [Emerland](https://cdn.shopify.com/s/files/1/0559/8245/6947/files/Emerland-CE-Rulebook-WEB.pdf?v=1761663226) rulebooks | who designed the games, the publisher's name, which boxes go together |

The publisher's name is written as its rulebooks print it: "© 2018-2022 Tabletop Tycoon, Inc." and "Starling
Games is an imprint of Tabletop Tycoon, Inc." (The Gilded Book, PDF page 85), "©2024 by Tabletop Tycoon, Inc."
(Everdell Duo rulebook, PDF page 15), "Copyright 2025 by Tycoon Games." (Everdell Emerland rulebook, PDF
page 12).

The designers are named as the same books credit them. The Gilded Book, PDF pages 82 to 85: "Design: James
A. Wilson" for Everdell, Pearlbrook, Spirecrest, Bellfaire, and "Newleaf and Mistwood expansion packs: Corrin
Evertail, Through Every Season, More Legends"; for "Mistwood: Nightweave's Lair" it has "Design &
Development: Rob Bell, Chrissy Peske" and "Additional Development: James A. Wilson". Those four pages name
no designer for The Complete Collection, and have no credits of their own for the first Legends pack,
Extra! Extra!, the Rugwort pack or the promo cards. Everdell Duo rulebook, PDF page 15: "Game Design: James
and Clarissa A. Wilson". Everdell Emerland rulebook, PDF page 12: "Design: James & Clarissa A. Wilson".

**What is printed on the 48 cards of the base game** and the lists leave out is in `data/printed.json`:
one record for each card, read from the card's own page on the rules site Dized (rules.dized.com), with
the page and the day. Dized is a site of its own and not the publisher's: these 48 records are one of the
two parts of the data that are not from a document of the publisher's, and they are read there on the
owner's word (ruled by the site's owner, 5 Dec 2026). `npm run printed:pull -- <the reading's file>` writes it with its checksum, and
`test/cards.test.mjs` holds it; it has no picture and no address of one. `data/cards.json` is not
changed by it. The pictures are credited as the publisher's rulebook credits them: "Illustration: Andrew
Bosley" (Everdell core game rulebook, PDF page 23).

**What card lists made by players agree on** is in `data/players.json`, the other part of the data that
is not from a document of the publisher's (ruled by the site's owner, 5 Dec 2026): 195 values on 51
entries, each with the lists that state it. The lists are files of four public repositories, each read at
one commit, which the record names: `tadeaustria/EverdellScore` (a web app that counts a score, GPL-3.0),
`ymichael/everdell` (a web version of the game, MIT), `Anwealso/everdell-ai` (a card list in a
spreadsheet, MIT) and `philliparaujo/everdell` (a web version of the game; its repository states no
licence). The rule is in `src/game/agreed.ts`: a value goes on where two lists of two authors state it
and no list states another. One list alone is not enough, and neither is one list with a rulebook that
someone typed out beside it: the record names the six values that would need such a rulebook, the one
value the lists differ on, and what the owner ruled off by name, each without its value; the values
that one list alone states are a count in it, and none is named. One list is not
counted for the cost and for Unique or Common, where it has too few of the 48 printed cards of the base
game right. Facts only: no line, no name of a field and no layout of a list is in this repository, and
no text of one. Where the number of cards in the deck is shown for a box, the numbers add up to the
count of the publisher's rulebook (20 for Pearlbrook, 59 for Newleaf, 15 for Extra! Extra!), which the
site's own record has (`data/expected-counts.json`). `npm run players:pull -- <the comparison's file>`
writes the record with its checksum from a comparison of the lists that is kept outside this repository,
and `test/players.test.mjs` holds it. `data/cards.json` is not changed by it: an entry still names what
the publisher's lists leave out, and the mark on the page says where such a value is from.

Found a mistake in a text? Open an issue with the entry and the page of the official document. The text is
then corrected in the data repository, against that document, and pulled in again. A way for players to send
in what is printed on their own cards is planned and not built.

## The pictures

The site shows three kinds of picture, each on a record and each told to the visitor: the cards' own art;
drawings that an AI model wrote as code after the look of the game's own (the frame of a card and the
symbols); and what is AI-made for this site and follows nothing of the game (the background, the
ornaments, and the pictures on entries beyond the base game whose names are on the site's list of
them). It shows no whole card face and no logo, and uses no file of the publisher's as an icon. Two
icons of an open set are in the repository beside them, as the marks of a second language (the last
point below). The site has no other picture: the three games, the note on what is missing and a search
that finds nothing are words.

- **The cards' own art** (`public/art/`). For each of the 48 critters and constructions of Everdell's
  base game: the picture of its printed card, by Andrew Bosley, which belongs to Tabletop Tycoon, Inc.
  No licence was given for these pictures and nobody was asked. They are shown on a fan site by the
  decision of its owner (5 December 2026) and are removed the same day if the publisher asks. A program
  cut the picture panel out of the card, and the middle of each picture is that panel, unchanged. Around
  it the picture is extended to the size of the whole card, so that it fills the frame: for 34 cards by
  an image-editing model from the printed picture (Qwen/Qwen-Image-Edit-2511, Apache-2.0), for 9 by the
  model in a part of the extension and by mirroring and blurring the card's own art in the rest, for 5
  by mirroring and blurring alone. `data/art.json` says which for each card. At the foot of 22
  constructions stands the face of the paired critter: a round piece of that critter's picture, cut by a
  program and made smaller, with nothing in it extended. A picture is three WebP files (280, 400 and
  733 px wide); the 166 files of the folder are 4,381,198 bytes. Under every card that shows its picture
  stands "Art: Andrew Bosley / Tabletop Tycoon; edges extended for this site.", and under an opened card
  the sentence "Shown on a fan site; the publisher can have it removed the same day." follows it. The
  credits page lists the pictures under "The cards' own art: shown without a licence", in no list that
  names a licence and never as shown with someone's permission. One setting takes them all off
  ("How to take the cards' art off" below); a card then shows a tinted area with the words of what its
  picture shows.
- **The pictures a model made for entries beyond the base game** (`public/ai/`). An entry that is a
  critter or a construction, is none of the 48, and whose name is on the list of `data/ai.json` shows
  the picture of that name on its sheet; the entries of one name in two games share its files. An image
  model generated each picture for this site from words alone (Qwen/Qwen-Image-2512, whose weights came
  under Apache-2.0): no picture went into the model and no printed card was read for it. So a picture is
  not the game's art. It is 1024 by 1024 px as the
  model gave it; that file is not in the repository, and the list has its SHA-256 with the prompt, the
  seed and the day. A program cut out of it the columns that the open part of a printed card's frame
  would show, every row of them, scaled the cut to three heights (223, 319 and 584 px) and wrote each as
  a WebP file. Nothing was painted, retouched or enlarged.
  42 pictures on 51 entries, each in three WebP files; the 126 files of the folder are 3,841,356 bytes.
  The entries are 21 of Everdell (6 of Legends and More Legends, 5 of Newleaf, 3 of Pearlbrook, 3 of
  Through Every Season, 2 of Corrin Evertail, 2 of Extra! Extra!), 14 of Everdell Duo and 16 of Everdell
  Emerland.
  In the list of a box the picture is small, beside the text, with "AI-made" under it. In a list that
  holds the base game's cards, where every card has the printed card's height, it stands between the
  band and the name with "AI-made for this site. Not the game's art." under it. The opened entry has it
  above the name, as wide as the sheet, with that line and "Made by an AI model." A screen reader is
  told "A picture made by an AI model for this site." and nothing of what it shows. The credits page
  lists the files under "Made by an AI model", with the model and the owner's ruling. A setting takes
  them off the cards and one command takes them out of the site ("How to take the AI-made pictures off"
  below).
- **An entry that carries the name of a card of the base game shows no such picture.** 45 entries of
  Everdell Duo and Everdell Emerland carry the name of one of the 48; Duo's Clocktower is among them,
  because a line of `data/prints.json` (`same`) names it as the base game's Clock Tower. The printed
  card of such an entry has art under that name, and a model's picture beside the name would pass for
  it. Such an entry shows the art of its own printed card where the record holds one (`own`: the file,
  on the record as the cards' own art is, and what it shows); else the art of the base game's card where
  the record holds a check that the two printed cards have the same picture (`checks`: the two cards
  that were looked at side by side, by whom, on which day, from what); else words. Both lists of the
  record are empty, so each of the 45 is words on a sheet. The step that takes a list refuses a row for
  such a name, and the page would show none that a list named.
- **The frame of a card and the board of a forest location** are one style sheet (`src/game/frame.css`):
  a drawing that an AI model wrote as code after the look of the printed card, which is the publisher's
  design. The places of its parts and the colours named as the print's own were measured on pictures of
  printed cards, but for the cost boards of a construction, which the site sets under each other with
  one gap; no pixel and no path of a publisher's file is in it.
- **The symbols** are drawings after the look of the game's own symbols, which are the publisher's design:
  a picture of the printed symbol was looked at, and the drawing was written and corrected by eye. No pixel
  and no path of a publisher's file is in one, and nothing was traced. Nine stand in a text (twig, resin,
  pebble, berry, card, point, open, four players or more, Nightweave), and nine are the signs of a card's
  frame and of a forest board, which no text names (any resource, the worker space, the symbol of each of
  the five card types in white, and the sign OPEN as a board and its rim). One follows no printed symbol:
  the spider of the Nightweave is a figure of this site's own, and its credit line says so.
- **The background and the ornaments** are AI-made for this site: the trees behind the top of the page and
  the sprig beside the name, each drawn for the light and for the dark page, the same sprig on a tile as
  the icon in the browser's tab, the edges of the wooden bar that the search box stands on, and the ends
  of the trees, which thin into the page in a window wider than the drawing. None of them is the game's
  art.
- **The link-preview picture** (`public/preview.jpg`, 1200 by 630) is set from them: the trees of the
  light page, the sprig and the site's name, with the sentence about what a model made under them. A link
  preview is shown where no page of the site is, so the sentence stands in the picture.
- **The two marks of a second language** (`public/icons/globe.svg` and `public/icons/info.svg`) are no
  drawing of this site and no model's work. They are icons of the game-icons.net set, under the Creative
  Commons Attribution 3.0 licence: "World" by Lorc, for the choice of languages in the header, and "Info"
  by Delapouite, for the note under a card whose texts are not all the printed edition's ("A second
  language" below). The site is in one language, so no page draws either; the credits page lists both
  under "Under an open licence", each with its author, and the build ships the two files.

A card colour is a round mark of that colour beside the colour's name, set by a style rule, and the mark
that opens the note on what is missing is a plus sign of the page's type. Neither is a picture. The colour
marks stand out 3:1 or more from the grounds they are on, in both themes; `test/pictures.test.mjs` holds
that. A symbol is a drawing of several colours with an outline of its own, one file for a light ground and
for a dark one: no one colour of it can be held against a ground, and no test of the repository measures
it ("The symbols" below).

**What a model made is said on every page.** The site shows such pictures on its owner's ruling, which
is written down in `docs/rulings/2026-12-04-pictures.md`, and it says so in three places. A round button
with the letter i, at the top of the list, opens one sentence and the way to the credits. While the site
holds a picture that a model made for a card, the sentence is "The background, the ornaments and the
pictures for cards beyond Everdell's base game are AI-made for this site. None of them is the game's
art."; without one it is "The background and the ornaments are AI-made for this site. None of them is
the game's art." The notice has the
same sentence as its last paragraph, in the footer and at the end of every page written at build time,
which is what a visitor without scripts reads; the paragraph before it says what the site shows of the
cards' art, and that the frame and the symbols are drawn in code by an AI model after the look of the
games' own symbols. While the art is shown, the button has a second line: that the pictures on the 48
critters and constructions of the base game are the printed cards' own art, shown without a licence. A
picture that a model made for a card says so itself, under the picture. And the credits page lists each of them first, under "Made
by an AI model", with the model, the owner's ruling and what may be done with them: they are not offered
for reuse. On a screen from 480 px the button stands in the header's row, beside the choice of the theme;
on a narrower one it stands at the end of the row above the search box.

**The trees and the sprig stand on the page the script draws.** While the footer is in the page, the
site's part in it marks the page's body, and the style sheet names the two drawings for a marked body
only. The pages written at build time have no place for a part: they have the page's plain colour, on
which their links read, and ask for neither drawing. The site's icon is the sprig on a tile
(`site.icon`), and every page names it.

**And it is on a record.** `npm run drawn:make` (`src/game/make-drawn.mjs`) writes the five drawings into
`public/drawn/`, each from colours that the script names and the trees from a seed, the link-preview
picture, their entries in `data/sources.json` and their record, `data/drawn.json`. An entry names the
model in an author's place, says how the picture was made (`madeByModel`: the model, the day, written as
code) and names the owner's ruling as its permission; an ornament of the style sheet has such an entry
too, with the rule's element in the place of a file. The model and the day are the ones the history of
this repository names for the commits that brought them. The record has every drawing with where it is
shown (in the page, in the tab), its seed, its colours, its size and its SHA-256. For the link preview a
browser is shown a page that holds the two drawings of the light page, two fonts of the site, the name
and the sentence, and what it shows is saved as a JPEG; the record has the SHA-256 of each drawing and
font, the words, the SHA-256 of that page and of the JPEG. `npm run drawn:make -- --no-browser` writes
everything but the picture, and stops when the picture would be another than the one the record
describes. The trees end in the colour of the page and the words of the link preview are in its ink, both
of which the script reads from `src/game/theme.css`: run it again when one of them changes. A new one
goes onto the record first: a drawing as an entry of `drawings` in that script, an ornament as an entry
of `ORNAMENTS`. The kit's `npm run preview:image` (a screenshot of the front page) is not used here: it
would write a picture that no record describes.

**The pictures for cards come in by one step, with a list.** `npm run ai:take -- <the list> <the folder
of the pictures> <the records>` (`src/game/take-ai.mjs`) reads a list with a row for each picture (the
card's name, the part of its id after the colon, and which picture of the folder is the one for it),
the pictures with the record that lies beside each, and the records of all of them. It takes a row only
when everything agrees: the picture is the file its record and its line name (SHA-256), 1024 by 1024 px,
made by Qwen/Qwen-Image-2512 with weights under Apache-2.0, from words alone, with no picture that went
into the model. It refuses a row for the name of a card of the base game and for an entry that
`data/prints.json` names as one, for a name that no critter or construction of the site has, and for a
second row of one card. When a row fails it says every fault and writes nothing. Else it cuts, scales
and encodes with ImageMagick, stops when the files are past their budget (no file above 92,000 bytes,
the three files of a picture at most 150,000, all files at most 4,500,000), and writes the files of
`public/ai/`, the list `data/ai.json`, their entries in `data/sources.json` and `src/game/ai-list.ts`,
which is what the page reads. Whatever the list held before, the site then has the pictures of the
list and no other: a name that left it loses its files and its entries, and run again with the same
list the step changes nothing. `npm run ai:take -- --none` is the list without a row. Nothing of the
run that made a picture is kept: no id of a job, no path of a machine. The one sentence about what a
model made names these pictures while the site holds one: after the first picture came or the last
one went, `npm run drawn:make` sets the sentence into the link-preview picture again, and the step
says so.

The kit's data tests hold who made each picture: they fail for a file in `public/` without an author who
is someone else or a model on record, for an entry that names not exactly one of an open licence, a
permission and the ground a card's picture is shown on without either, for a picture file anywhere else in the repository that no entry
names, for an inline SVG, a canvas or a picture as a data address in the site's code, and for a shape in
a style sheet that no entry names as an ornament (`docs/KIT.md`, "say who made each picture" and "show
pictures made by a model", lists the forms). The rule is wider than the test: a shape made in a way the
test does not know is a drawing all the same, and goes onto the record or is not written.
`test/pictures.test.mjs` holds what is the site's own: a drawing is the file `drawn:make` writes and its
entry the one that script writes, the link preview is the picture its record describes and its words are
the site's name and the sentence, the sentence of the button is the notice's word for word, and the style
sheet names the trees and the sprig for a marked body only. `e2e/theme.spec.ts` holds the page to the
record: every picture a page asks for is a file of `public/` with its entry, a page read without scripts
asks for neither the trees nor the sprig, says the sentence and names the site's icon, the link preview
as it is served is what a browser shows of the recorded page (a changed word, one changed letter or an
ink a shade off is past the limits of that comparison), the round button opens and closes with the
keyboard and lies on no other control at any width, and its sentence is word for word the notice's.
For the pictures a model made for cards, `src/game/shows.test.ts` holds what an entry shows, branch by
branch; `test/ai.test.mjs` holds the files to the list, the entries to the step, the one model, the
budget, the record of own prints and checks, the two settings, and each refusal of the step with a row
made up for it; and `e2e/ai.spec.ts` walks the list of every box that has such a picture, the lists of
Duo and Emerland and the list of all of Everdell, card by card on both test screens, and opens every
entry of the list: the picture is loaded and whole inside its card, its words stand under it, the name
and the text are clear of it, and an entry with a base card's name asks for none.

**Words on the trees.** The page's ink and its soft ink read on every colour the two drawings are drawn
in, 4.5:1 or more; `test/theme.test.mjs` works that out from the colours as they are written, with every
other pair of ink and ground of the two pages. Two things do not read everywhere on the trees. What is
written in the colour of a link has a ground of its own near the top of a page, or the ink of the words
around it. And the trees of the dark page have a warm light laid over their sky: the page's ink reads on
it, the soft ink does not where the light is strongest, and no words in the soft ink stand there. The
trees are as wide as the window up to 1920 px and stop growing there, so a wider window puts no other
part of them under the words. `e2e/theme.spec.ts` reads the pixels under the words on the built page, in
both themes, at widths from 320 to 1920 px (every sixteenth, and both sides of each width at which a
style sheet changes the page), in a window that keeps a strip for its scrollbar and in windows that
keep none (with a finger, with a mouse), and in four wider windows up to 3840 px.
`THEME_WIDTHS=all npx playwright test e2e/theme.spec.ts` reads every width from 320 to 1920 px, and is
run when a drawing, a palette or the top of the page changes.

```sh
npm run art:make                     # the entries of the cards' pictures, held to data/art.json
npm run frame:make                   # the style sheet of a card's frame, and its entry
npm run icons:make                   # the symbols, from the drawings in src/game/signs.mjs
npm run drawn:make                   # the AI-made drawings, the link-preview picture and their record
npm run drawn:make -- --no-browser   # the same without a browser: the link-preview picture is left as it is
npm run ai:take -- <the list> <the folder of the pictures> <the records>   # the AI-made pictures for cards
npm run ai:take -- --none            # no such picture: the files, the list and the entries go
```

**The symbols.** `src/game/signs.mjs` holds each drawing as SVG shapes, with what it shows in words.
`npm run icons:make` (`src/game/make-signs.mjs`) writes the files of `public/icons/` from it and from
nothing else, each with a comment that says what it is, and writes the entry of each in
`data/sources.json` in the form of a picture that a model made: the model in an author's place, the day,
that it was written as code, the owner's ruling as its permission, no licence. Seven of the frame's files
are a drawing taken apart or given a colour: the symbol of a card type in white, for the gem that a
card's style sheet draws, and the sign OPEN as two layers, its board and its rim. Every file of the
folder is an icon of the config (`icons` in `src/game/config.ts`), which is what the kit asks of that
folder, and `test/pictures.test.mjs` holds the folder, the config and the entries to the script: a shape
touched by hand fails there. The same script writes the two marks of a second language, which are not
drawn here: each is the file of the game-icons.net set as it was fetched (`data/icons/game-icons/`, with
the set's licence file; `data/icons/fetched.tsv` has the line of each fetch), with its shape unchanged
and its colour set to one grey that is told from the sheet of the credits page, light and dark. On a
page a mark is drawn in the colour of the words around it (`ink` in the config). The script stops for a
mark whose fetched file is missing, has no line of its fetch or is not the bytes of that line. A symbol is shown as its file has it, on a card, which is a light sheet on
both pages, and on the credits page, light or dark; no style rule gives it another colour. When they were
drawn, the symbols were measured from their pixels at 16, 24 and 48 px on the grounds of this site (a
card, a panel and the page, light and dark): how many pixels of a symbol, and how much of its edge, stand
out 3:1 from the ground. No test of the repository holds that: a changed drawing is measured again by
whoever changes it.

**Where the files come from.** Two kinds of picture were taken from somewhere: the two marks of a second
language, from the repository of the game-icons.net set (above), and the files of `public/art/`: the
picture of each card as the card's page on the rules site Dized showed it. A
tool that is not in this repository cut, extended and resampled them, from records that are not public,
and wrote `data/art.json`: for each card what was done to its picture, and its files with their size
and SHA-256. `npm run art:make` (`src/game/make-art.mjs`) reads no picture; it holds every file to that
record and writes the entries of `data/sources.json`: the artist, the card's page as the source, what
was done to the file, and in the place of a licence the ground the file is shown on. Such an entry never
has the form of a permission: nobody gave one. `test/art.test.mjs` holds the folder, the record and the
entries to each other, and `e2e/cards.spec.ts` the cards on the built page, with the art shown and with
it off. The symbols are written by `icons:make`, the frame by `frame:make`, the drawings and the link
preview by `drawn:make`. The pictures of `public/ai/` were taken from nowhere: a model made them for
this site, and `ai:take` wrote their files from the pictures it was handed. The fonts came from their
npm packages, which their entries in `data/sources.json` name.

## Publishing

The site is published to GitHub Pages by `.github/workflows/site.yml`, from the branch `main`:

- Every push to a branch and every pull request is built and tested: lint, the data tests, the unit tests
  and the build in one job, then the browser tests against the build in several jobs side by side, each
  with a part of the list. Those jobs build nothing: each fetches the one build, compares a checksum of
  what it fetched with the build's, and tests those files, which are the files that are published.
- A push to `main` is then published, and so is a run of the workflow started by hand on `main` (Actions,
  the workflow, "Run workflow"). Nothing else is: the workflow asks `node scripts/publish.mjs`, which reads
  `deploy: { branch: 'main', onPush: true }` in `src/game/config.ts`. A run that fails a test publishes
  nothing.
- The repository's Pages setting has to be "GitHub Actions" (Settings, Pages, "Build and deployment",
  "Source"): the workflow hands the built site to GitHub with `actions/upload-pages-artifact` and puts it out
  with `actions/deploy-pages`.
- Visits, page views and what is used are counted without cookies, at GoatCounter: `count: { visits:
  'https://navarog-eversearch.goatcounter.com/count', views: 'https://navarog.goatcounter.com/count', uses: USES }`
  in `src/game/config.ts` (`docs/KIT.md`, "count visits without cookies" and "count what is used").
  `visits` is the address of this site's own GoatCounter site, `views` of a second one, for the page
  views of all its owner's card searches, and `USES`, in the same file, is the list of the names that
  the first address is told of what is used. The addresses are no secret, and the count needs no key.
  - **What a page load sends.** A page of the published site sends the visit and a page view for a page
    load, once the page is seen, each with no body, no cookie and no `Referer` header: the visit to the
    first address, `POST …/count?p=/`, and a page view to the second,
    `POST …/count?p=eversearch-view-list&e=true`.
    In the visit `p` is `/` for every page. `r` comes with it where the browser names the page a visitor
    came from, and is that page's host and no more: `https://forum.example`, one of the four other card
    searches by its folder on this host, and never a page of this site. This site's own host is passed
    on: a page whose address holds a game or a search names its host alone to the next page, so an entry
    opened in a new tab from a list, and a reload of that tab, is counted with
    `r=https://navarog.github.io`. The page view's `p` names this site and the kind of page that was
    loaded, in one of four fixed words (`list`, `card`, `credits`, `notfound`), and nothing else of the
    page: not which entry. It has no `r`. `b=153` comes from a browser that says it is automated, which
    the counter leaves out of its numbers. The browser adds what it adds to a request of this kind (its
    name and system, the languages it asks for, `Origin: https://navarog.github.io`), and the counter
    works out the country from the internet address the request comes from.
  - **What is used.** After the visit the first address is sent a name for what a visitor uses and for
    what is drawn: `POST …/count?p=<name>&e=true`, with `b=153` from an automated browser and nothing
    else. It has no `r`, no body, no cookie and no `Referer` header. A name is a fixed word of a list
    that is made from the config and `data/cards.json` as the page starts, and `npm run count:names`
    prints the list:
    - the kit's names for its controls and screens, among them `search-typed`, `search-cleared`,
      `filters-opened`, `filter-reset`, `sort-changed`, `card-opened`, `card-step`, `card-link-copied`,
      `view-list`, `view-card`, `view-credits`, `view-notfound`, `list-empty` and `error-app`
      (`docs/KIT.md` has the table);
    - which one it was, read from the site's own data: a filter with its value (`filter-game-duo`,
      `filter-box-pearlbrook`, `filter-kind-critter`, `filter-colour-green`, `filter-trait-legendary`),
      a sort order (`sort-points`), the entry whose details are drawn, by its id in the data
      (`view-card-base-farm`), the theme (`theme-dark`), the language (`language-shown-en`), one of the
      other card searches (`link-more-search-wingsearch`) and the kind of a link that leads away
      (`link-out-source`);
    - the names of this site's own controls (`own` in `USES`, where each is said): `info-opened`,
      `missing-opened`, `credits-documents`, `credits-players`, `card-related`, `card-with-list`,
      `link-card-page`, `link-card-source`, `link-rulebook`, `link-document`, `link-players-list` and
      `link-say-so`. A link is named by its kind, never by its address.

    A search is told as `search-typed` and, once the list has stood for a second, as
    `search-typed-text` (entries were found) or `search-typed-nothing`. "Works with" is told as
    `filter-with` and never by what was picked. "Reset" is told as `filter-reset`, the name of the
    kit's "Clear all". Each name is sent once for a page load and none before the visit. No more than
    four requests leave in a second, the visit and the page view among them: a name that finds no room
    waits its turn, sixteen fixed names and sixteen of the others at the most. One more is not kept,
    and its next use is counted. At the site's own address the counter counts one browser behind one
    internet address once in eight hours for a name: a number there is visitors who used a thing, not
    presses.
  - **What is not.** Of the page's address the sender reads the host name, to tell the published site
    from a copy of it, and nothing else. No word that was typed is in a request, no address, no title,
    nothing that the browser keeps, and no mark of a visitor or of a visit. A game, a filter, "works
    with", a sort order or a search that an address brings is no use and tells nothing, and neither
    does the game that the browser has kept for an address without one: the screen that is drawn is
    told, like any other. A change of the address sends no visit and no page view: the switch between the
    games, "Reset", a search, an entry or the credits opened from a list, Back and Forward load no
    page. A local build, `npm run preview` and a copy under another host name send nothing.
  - **Nobody is asked**, because the count loads no script of the counter's and keeps nothing in the
    browser. The footer of every page of the published site says it in one line, after the notice:
    "Every visit is counted without cookies by GoatCounter: a page view, the site you came from, your
    country, your search, filters, sorting, buttons, links, cards and language, never what you type.
    It stores nothing in your browser." The pages written at build time, which a visitor without
    scripts reads, do not have the line: without the script nothing is counted.
  - **No test asks the counter.** The browser tests show the build under its published name on this
    machine. A stand-in answers for the counter, or the request is refused, and what was sent is kept
    and looked at.
  - **To switch the names of what is used off** and keep the visits and the page views, take
    `uses: USES` out of the `count` line and, in the same commit, what is said of the names here, in
    the sentence under "What it shows of the games, and what it does not" and in `CLAUDE.md`
    ("Publishing"), with the setting and the footer's line as `test/publish.test.mjs` holds them. A
    page load then sends the visit and a page view and nothing after them, and the footer's line is
    the kit's sentence without what is used. With `uses` out and the rest as it is,
    `npm run test:data` fails, and a run that fails publishes nothing.
  - **To switch the page views off** and keep the visits, take `views` out of the `count` line and, in
    the same commit, what is said of the page views here and in `CLAUDE.md` ("Publishing"), and the
    second address with what it is sent in the two tests that name it (`test/publish.test.mjs`,
    `e2e/everdell.spec.ts`). A page load then sends the visit and no page view,
    and the footer's line is the kit's sentence without the page view. With `views` out and the rest
    as it is, `npm run test:data` and the browser tests of the count fail, and a run that fails
    publishes nothing.
  - **To switch the count off**, take the `count` line out of the config and, in the same commit, what
    is said of the count: this point, the sentence about it under "What it shows of the games, and what
    it does not", and the point about it in `CLAUDE.md` ("Publishing"). While the line is out and
    either file still names GoatCounter, `npm run test:data` fails, and a run that fails publishes
    nothing: the count stays on. With the line and those words out the tests pass, and the published
    pages send nothing and say nothing of a count.
- Google Analytics is not used. cardsearch-kit, which this site is built on, has no way to count with it
  since 0.11.0: a config that names `analytics` is refused by the build and by `npm run test:data`.
- What a visitor looked for is not told to the page they go on to. A browser tells the page a link leads
  to where the visitor came from; to a page of the same host it gives the whole address, and here the
  address holds the search, the game, the filters and the sort order. The four other card searches in
  the footer are on this host, and they count their visits too. So while the address holds any of that,
  the page says that only the host is to be named, and whatever the visitor goes on to learns
  `https://navarog.github.io/` and no more. The kit does this, for every link of the page and for a page
  that a script opens (`docs/KIT.md`, "know what a link tells the next page"). From an address that holds
  none of it (the credits; a list and an entry are given their game on arrival) a page of this host is
  told that address, and another host only the host, by the browser's own rule. The site's own links to the publisher's documents (an entry's source,
  the list on the credits page, "What goes together") tell the publisher nothing at all. A browser test
  shows the build under its live name, follows links to a stand-in and reads what arrives. The kit's
  script puts that word into the page: the pages written at build time, which are what a visitor without
  scripts reads, have no link to those four sites; a test reads them for one.
- `robots.txt`: the site is a folder of a host, where no crawler reads the file. `npm run build` says so and
  prints the sitemap line for the file of the host's own site (`navarog.github.io`).

## How to take the cards' art off

For the day the publisher asks for the pictures to go, or the owner decides it, and the rest of the site
stays. It is one commit, small enough to make on the repository's page from a phone.

1. **Turn the switch.** In `src/game/shown.ts` change the one line of code to
   `export const ART_SHOWN = false;`. Nothing else changes: the tests hold with the switch on and off.
2. **Test, where there is time.** `npm test` on a branch. Without it the run that the push starts is the
   test: it builds and tests before it publishes, and a run that fails publishes nothing, so look that
   it ends green.
3. **Push the commit to `main`.** The run publishes the site without the art a few minutes later
   ("Publishing" above).
4. **Look.** Open the site in a private window. Each of the 48 cards shows a tinted area with the words
   of what its picture shows; the notice says "The site shows no card's art"; the credits page has no
   list of the cards' art; and the page asks for no address under `art/` (one typed in by hand answers
   "404").

What the build does with the switch off: it ships no file of `public/art/`, builds the page's script
without the pictures' entries and without the name of a card's picture, and its service worker removes
what the one before it saved in a visitor's browser (`docs/KIT.md`, "show a picture that has neither a
licence nor a permission"). The kit's browser tests hold that for a build with the switch off, and
`e2e/cards.spec.ts` what a card shows then.

What the commit does not gain:

- **The files stay in the repository.** `public/art/`, `data/art.json` and the entries are still on
  `main`, which is what lets the switch bring the art back. Taking them out of the tree is a second,
  larger change (the record, the entries, the cards' pictures in `data/cards.json` and the tests of the
  art go with them) and was not tried.
- **A file of an earlier commit stays reachable.** GitHub shows any file of any commit of a public
  repository to whoever has its address, also once the file is gone from `main`. Only step 3 of "How to
  take this site down" ends that (the repository private, or deleted); rewriting the history would too,
  and was not tried.
- **A build of the last day stays a file of its run.** Each run hands its build to the jobs of the
  browser tests as a file of that run (`site`), and the workflow has GitHub keep that file one day
  (`retention-days: 1`). A build from before the switch has the art in it for that long. Who can fetch
  such a file from a run's page was not checked.
- **How long GitHub Pages goes on answering for a file after the new build is out** was not checked.
- **A visitor's browser keeps what it saved.** The site saves a picture for use without a network when
  it is first shown. A browser that comes back with a network takes the new build, which removes those
  copies; one that stays without a network goes on showing them. Nothing done on GitHub reaches into a
  browser.
- **Copies outside the owner's reach**: a clone or a fork of the repository, a web archive, the picture
  cache of a search engine, a visitor's download. "How to take this site down" says what is known of
  each.

The switch brings the art back the same way (`true`), on the owner's word alone. It takes off the cards'
own art and nothing else: the pictures that a model made for entries beyond the base game stay, and
have a setting of their own (below).

## How to take the AI-made pictures off

For the day the owner decides that the pictures a model made for cards go, all of them or a few. There
are two steps, and the first is enough to have no card show one.

1. **Turn the setting.** In `src/game/shown.ts` change the line to `export const AI_SHOWN = false;`.
   Nothing else changes: the tests hold with the setting on and off. It is one commit, small enough to
   make on the repository's page from a phone.
2. **Test, where there is time.** `npm test` on a branch. Without it the run that the push starts is the
   test, and a run that fails publishes nothing.
3. **Push the commit to `main`.** A few minutes later no card shows such a picture and no list and no
   opened entry asks for one: every entry beyond the 48 is words on a sheet, as it is where the list
   has no picture for its name.
4. **Take the files out**, where they are to leave the site and not only the cards:
   `npm run ai:take -- --none` removes the files of `public/ai/`, the list and the entries, and
   `npm run drawn:make` sets the sentence about what a model made into the link-preview picture
   without them (it starts a browser). `npm test` then names, one at each run, what still speaks of
   such pictures: the paragraph of `NOTICE` on `public/ai/`, and the numbers of the list in this file
   and in `CLAUDE.md`. With those out, `npm test` passes, and the commit goes to `main`. The built site
   then has no such file, the credits page lists none, the notice names the background and the
   ornaments alone, and the page asks for no address under `ai/` (one typed in by hand answers "404").

To take off some and keep the others, run the step with a list that leaves those rows out
(`npm run ai:take -- <the list> <the folder of the pictures> <the records>`): the files and the
entries of a name that left the list go, and the others stay as they are.

What the two do not gain:

- **The setting does not take the files out of the built site.** With `AI_SHOWN` off the build still
  ships `public/ai/`, the credits page still lists and shows each file under "Made by an AI model", and
  the notice still names the pictures for cards: the kit ships every file of `public/` and lists every
  entry of `data/sources.json`, and it has a switch for the cards' own art alone. So the credits page
  says that the pictures stand on no card at present, and step 4 is what takes them out. A setting that
  did both in one line would need a place for it in cardsearch-kit.
- **The files do not come back from the repository.** The pictures as the model gave them are not kept
  here. After step 4 the pictures return by reverting that commit, or by running the step again with
  the list, the pictures and their records.
- **A file of an earlier commit stays reachable**, a build of the last day stays a file of its run, a
  visitor's browser keeps what it saved, and copies are outside the owner's reach: what "How to take
  the cards' art off" above says of each holds here as well.

`ART_SHOWN` and `AI_SHOWN` are apart: each takes off its own kind and leaves the other.

## How to take this site down

For the day the publisher asks for it, or the owner decides it. The line for the publisher in the footer of
every page leads to this repository's issues, so that is where such a request arrives. The order takes the
pages off the web first, then the repository, which holds the same names and texts in `data/cards.json` and
the cards' pictures in `public/art/`. The
steps were read in GitHub's documentation on 4 December 2026; the address under each step is where.

1. **Unpublish the site.** On GitHub, in the repository's Pages settings (Settings, then Pages in the
   sidebar), next to the message "Your site is live at", open the menu and choose "Unpublish site". GitHub:
   "your current deployment is removed and the site will no longer be available. Any existing repository
   settings or content will not be affected." Who can: "People with admin or maintainer permissions for a
   repository"; this repository belongs to one account, so that is its owner.
   (docs.github.com/en/pages/getting-started-with-github-pages/unpublishing-a-github-pages-site)
2. **Keep it down.** GitHub: "A successful workflow run in the repository for your site will create a new
   deployment." Until step 3 is done, push nothing to `main` and do not run the workflow by hand. If the
   repository has to stay public for a while, first push a commit that sets `deploy` to
   `{ branch: 'main', onPush: false }` in `src/game/config.ts`: the run that this push starts reads the new
   setting and publishes nothing. In the same commit change `const ON_PUSH = true;` to `false` in
   `test/publish.test.mjs`: that test holds the setting, and without the second change the run fails at
   its data tests, as does every run after it. A failed run publishes nothing either, so a red run on that
   day is no harm, only noise. A run started by hand on `main` would still publish. (Same page; the rule
   is `src/kit/core/deploy.ts`.)
3. **Make the repository private, or delete it.** Either takes the names and texts in the repository off the
   web. Who can: the owner of the account for a change of visibility (the page does not say it in so many
   words for a repository of a personal account: not checked beyond that); for deleting, GitHub says "admin
   permissions for the repository".
   - Private: Settings, General, "Danger Zone", "Change visibility", "Make this repository private". GitHub
     says that on its free plan "Any published GitHub Pages site will be automatically unpublished", which
     makes step 1 hold. Which plan the owner's account has was not checked: on a paid plan a private
     repository can publish Pages, so do step 1 in any case.
     (docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/managing-repository-settings/setting-repository-visibility)
   - Deleted: Settings, General, "Danger Zone", "Delete this repository". "Some deleted repositories can be
     restored within 90 days of deletion."
     (docs.github.com/en/repositories/creating-and-managing-repositories/deleting-a-repository)
   Deleting the Pages site without touching the repository is a third way to make step 1 last: Settings,
   Pages, "Source": "Deploy from a branch", branch "None", Save.
   (docs.github.com/en/pages/getting-started-with-github-pages/deleting-a-github-pages-site)
4. **Look.** Open <https://navarog.github.io/eversearch/> and a card's address in a private window: both
   should answer "404". How long GitHub takes to stop serving an unpublished site is not in the pages read
   here: not checked.

What none of these steps undoes:

- **Copies that others took**: a clone or a download of the repository, a saved page. They are on other
  people's machines.
- **The copy in a visitor's browser.** The site saves itself for use without a network (`offline: true`).
  With a network a browser asks GitHub for the page and gets the "404"; without one it still opens the copy
  it saved, until the visitor clears the site's storage. Nothing done on GitHub reaches into a browser.
  (`scripts/lib/sw-template.js`)
- **Public forks.** GitHub: "Deleting a public repository will not delete any forks of the repository", and
  when a repository is made private, "Public forks are not made private": they "stay public in a separate
  network". A fork is its owner's to delete. A copyright owner can name forks in a takedown notice to GitHub;
  GitHub "will not automatically disable forks when disabling a parent repository".
  (The pages on deleting a repository and on its visibility, above;
  docs.github.com/en/pull-requests/reference/forks;
  docs.github.com/en/site-policy/content-removal-policies/dmca-takedown-policy)
- **Web archives.** The Internet Archive's Wayback Machine may have saved pages of the site. It takes
  requests to exclude a site's archives at info@archive.org, with the addresses and the time span, and says:
  "We do not make any guarantees beforehand about the outcome of a request."
  (help.archive.org/help/how-do-i-request-to-remove-something-from-archive-org/) Other archives: not checked.
- **What a search engine has stored.** Google names its "Removals tool" for taking "a page hosted on your
  site" out of its results "within a day", for about six months, and says that the lasting way is to
  "Remove or update the content on your page", which the steps above do. How the tool is used for a folder
  of `navarog.github.io`, and how long Google shows a page that is gone, was not checked.
  (developers.google.com/search/docs/crawling-indexing/remove-information) Other search engines: not checked.

## A second language

English only. What a second language brings is built and waits for one: the kit's choice of languages
and its line on a first visit, the kit's note under a card that says which of its texts are not the
printed edition's, with a button to suggest a better wording, the form that button opens
(`.github/ISSUE_TEMPLATE/translation.yml`), and the site's own parts in the language shown. With one
language in the list none of it is on a page, nothing is kept or read for a language, and no address
(`?lang=…`), nothing a browser kept and no language a browser asks for shows another:
`test/languages.test.mjs` and `e2e/second-language.spec.ts` hold that, and hold the list to English
until a change adds a language with all of the following.

**What a change that adds a language has to add.**

1. The owner's word on where the card texts may come from. The rule today: from the publisher's own
   translated material, of which none has been collected. Whether a text from anywhere else (a machine,
   players) is shown under the note is the owner's to decide, and is decided before such a text is in
   the repository.
2. The list: the language's code in `languages` of `src/game/config.ts`, and in `languageSettings` what
   is not said by the code: the tag its numbers and days go by (`locale`), `dir: 'rtl'` for a language
   written from right to left that the kit does not know, `fromBrowser: true` only for a language whose
   texts someone who reads it stands behind (a visit then begins in it by itself where the browser asks
   for it), `partial: true` while only a part of the site is in it.
3. The table: `texts.<code>` in the same file, with the site's texts and the kit's (`src/kit/i18n/`; a
   text the table leaves out is shown in English). Among them: what the language calls itself
   (`language.<code>`, and in the English table what English calls it, and `language.en` in both), the
   names of the fifteen kinds and colours a text can name (`value.with.<token>`: `CLASS_NAMES` has the
   English ones), the marks between words (`es.list`, `es.list.names`, `es.list.dot`, `es.labelled`,
   `es.stop`, `es.gap`), and in the English table a `note.from.<word>` for every word the card texts
   use for what a text is from, but for `printed`.
4. The card texts: `data/cards.<code>.json` as `{ "<id>": { "name": …, "text": …, "$from": { "name":
   "printed", "text": "printed" } } }`, registered in `src/game/data.ts`. `$from` says of each text what
   it is from, and `printed` is the word for the printed edition (`note.printed` in the config); which
   edition, and where it was read, belongs on a record beside the file, as for every other value here.
   An entry or a text the file does not have is shown in English and says so (`lang`).
5. The tests that hold the site to one language (`test/languages.test.mjs`, and the tests of the site
   as it ships in `e2e/second-language.spec.ts`), brought in line with the new list, and what this
   file and `CLAUDE.md` say of the languages.

**What then appears.** In the header the choice of languages, with the globe before the language's
name; a pick is written over the current address. On a first visit from a browser that asks for the
language, one line under the search box: that the page is shown in it, or that the site is also in it.
Under an opened card whose shown texts are not all the printed edition's, one mark (the "i" of the
icon set) and no banner: its panel names each such text with what it is from, has a button for each to
suggest a better wording, and a button that shows those texts in English in place. A card printed
throughout has no mark. The site's own parts (the games, "Reset", "works with", the note on what is
missing, what goes together, and on the credits page the publisher's documents and the players' card
lists) are in the language shown, with its numbers and its days; a title, an address and a checksum of
the record stay as they are and say that they are English. (In English a day of the record has the day
first, "3 December 2026", and the day a printed card was read has the month first, "December 5, 2026":
both as the site has them in one language.) On a page written from right to left they
read from the right. The pages written at build time, the addresses and the tab's title stay English.
What a text names (the links between entries) is read from the English texts and stays as it is. The
48 cards in the printed card's frame keep the words read off the English card, which say that they
are English; the entry's text in the language stands under the frame. A forest board has its heading
(`frame.forest`) and its text in the language, and shows what it gives as signs only where its text is
the English one: the signs are read from the English words.

**What is kept in the browser.** No cookie and no database, at any moment of a visit. Everything
else by its name:

- `kit:theme` (local storage): the theme a visitor chose, under a name without the site's folder:
  another site of this host that is built on the same kit would follow the choice. Kept at a press on
  "Light" or "Dark". A press on "Auto" removes it.
- `kit:/eversearch/:game` (local storage): the game a visitor chose, which an address without a game
  is given on the next visit. Kept at a press on a game, on a box in the filter panel or on "Reset".
  It stays until the site's data is cleared in the browser's settings.
- `kit:/eversearch/:boxes` (local storage): the boxes of that game a visitor chose. Kept with the
  game, at the same presses, and removed there when every box is chosen. It stays until the site's
  data is cleared in the browser's settings.
- `kit:/eversearch/:scroll` (session storage): the place in the list of each page of the tab's
  history, for Back, Forward and a reload. Kept when a page is left or loaded again. It goes when the
  tab is closed.
- `kit:/eversearch/:<version>` (cache storage): the site's own files, so that the site works without
  a network. Kept at the first visit, and a file more when it is first shown. The next version of
  the site puts its own in its place, and it goes when the site's data is cleared in the browser's
  settings.
- `sw.js` (service workers): the worker that answers the site's own addresses from those files when
  there is no network. Kept at the first visit. It goes when the site's data is cleared in the
  browser's settings.

A new version of the site asks the host for each file it saves, also for one that the browser still
holds a copy of: what the cache keeps is the file as the host has it for that version.

With a second language, one name more:

- `kit:/eversearch/:language` (local storage): the language a visitor picked. Kept at the press. It
  stays until the site's data is cleared in the browser's settings.

Nothing else is kept for a language. A language that an address names (`?lang=…`) is shown for that
visit and kept nowhere. The list is `data/browser.json`, with the hosts a page asks beside it:
`e2e/browser.spec.ts` walks the built site and fails for a name or a host that the list does not
have, and `npm run test:data` fails while this part and the list say different things.

**How a correction is suggested.** The button in the note's panel is a button and no link. Its press
puts the address of a new issue of this repository together and opens it in a new tab (`noopener`):
the form `translation.yml`, with the language's code, the card's id, the label of the text and the
text as it is shown filled in, and the suggestion left empty for the visitor. No element of the page
holds that address, and the page itself sends nothing of it. The count without cookies is told that a
correction was pressed, by a fixed name, and the language by its code; of the text and of the address
it learns nothing (`e2e/count.spec.ts`). The form asks where the wording is from ("the printed edition" and
which one, or "my own wording") and has a box to tick for "This is the printed wording, word for
word.". What GitHub does with the address (that it fills the fields of the form by their `id`) was not
tried: nothing here asks GitHub.

**How it is tried.** No real language is in the repository, so the site in more than one is tried in
a copy: `npm run test:languages` (`test/languages-copy.mjs`) copies the repository into a folder of its
own, gives the copy two made-up languages (every word longer; every word in Arabic letters, written
from right to left) with card texts from three made-up sources, builds it and runs the kit's browser
tests of the languages and of the count there, and the site's own (`e2e/second-language.spec.ts`). The
languages are in that script alone: no file the site is built from names one. The workflow does not run
the copy: run it after a change to the site's own parts, to the header or to a text.

## Licence

The code is MIT (see `LICENSE`). Everdell, its names, card names, texts, rules, icons and art belong to
Tabletop Tycoon, Inc.; they are not covered by the MIT licence (see `NOTICE`). Every picture, icon and font on
the site is listed with its author and source in `data/sources.json` and on the site's credits page: with
its licence, or for what a model made with the ruling it is shown on, or for the cards' own art with the
plain statement that no licence was given. The pictures
in `public/art/` are the publisher's art and are in this repository without a licence: nobody may take
them from here as free to use. The fonts are under the SIL Open Font License. The two marks of a second
language are icons of the game-icons.net set under the Creative Commons Attribution 3.0 licence, by Lorc
and by Delapouite, and stay under it. The symbols, the frame of a card, the background, the ornaments,
the link-preview picture and every picture of `public/ai/` were made by an AI model for this site and
are shown on its owner's ruling: they are not offered for reuse, and the MIT licence does not cover
them.
