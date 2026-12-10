/**
 * Everything about Everdell that the site needs to know.
 *
 *  1. `site`: names, the publisher, where the site lives.
 *  2. `fields`: what an entry has. The entries are written by `import.mjs`
 *     from the card data repository; `transform.ts` says how.
 *  3. `filters`, `sorts`, `icons`, `texts`: what the player can do with them.
 *  4. `e2e`: a known card and the like, for the browser tests.
 *
 * Three games share the site and never mix: Everdell with its expansions,
 * Everdell Duo, Everdell Emerland. `game` is a filter like any other for the
 * kit; `Site.tsx` turns it into the switch at the top, and the browser keeps
 * the game and the boxes a visitor chose (`kept.ts`).
 *
 * Nothing here may import a picture or a style sheet: Node reads this file
 * as it is.
 */
import { defineGame, field, type CardOf } from '../kit/core/define.ts';
import { AI_ON } from './ai-list.ts';
import { DOCUMENTS, LINK_NAMES, NAMES_TOKENS, OF_TOKENS, WITH_TOKENS } from './generated.ts';
import { placeHeight } from './place.ts';
import { AI_SHOWN, ART_SHOWN } from './shown.ts';
import { BOXES, COLOURS, GAMES, KINDS, PROMO, TRAITS, UNKNOWN } from './transform.ts';

export const fields = {
  id: field.id(),
  name: field.text({ search: 4 }),
  game: field.oneOf(GAMES),
  kind: field.oneOf(KINDS),
  box: field.oneOf(BOXES),
  /** Critters and constructions only. `unknown`: printed on the card, in no official list. */
  colour: field.oneOf(COLOURS, { optional: true }),
  /** The heading the card stands under in the reference: "Foothills", "Autumn". */
  group: field.text({ optional: true, search: 1 }),
  /** Other names the official text uses for the card. */
  aka: field.text({ optional: true, search: 3 }),
  text: field.text({ optional: true, search: 2, icons: true }),
  /** Nightweave plans: the paragraph that foils the plan. */
  foil: field.text({ optional: true, search: 1, icons: true }),
  /** What the reference says about every card of this kind. */
  note: field.text({ optional: true, icons: true }),
  /** Base points; for Emerland the basic side. */
  points: field.number({ optional: true, min: 0 }),
  /** Emerland: the upgraded side. */
  pointsUp: field.number({ optional: true, min: 0 }),
  /** How many of the card are in the deck: printed for the card (`PRINTS_COPIES`), or by a rulebook's count. */
  copies: field.number({ optional: true, min: 1 }),
  /** Only where an official text states the cost. */
  cost: field.text({ optional: true }),
  /** The pairing as the official text states it: a card, or a class of cards. */
  pair: field.text({ optional: true }),
  /** Promo cards: where the card was given out. */
  origin: field.text({ optional: true, search: 1 }),
  promo: field.oneOf(PROMO, { optional: true }),
  /** Plain facts read from the rules text and the icons beside the name; not printed fields. */
  traits: field.manyOf(TRAITS, { optional: true }),
  /** What the entry's text names: cards, kinds of card, card colours. */
  names: field.manyOf(NAMES_TOKENS, { optional: true }),
  /** Everything the entry works with: what it names, what names it, its pairing, its versions. */
  with: field.manyOf(WITH_TOKENS, { optional: true }),
  /** The card this one is a version of (seasonal Farms, promo cards). */
  of: field.oneOf(OF_TOKENS, { optional: true }),
  /** Printed fields that no official list gives. */
  unknown: field.manyOf(UNKNOWN, { optional: true }),
  /** The official document the entry comes from, and the page of its PDF. */
  doc: field.oneOf(['archive', 'duo-index', 'emerland-index', 'promo-page']),
  page: field.number({ optional: true, min: 1 }),
  /**
   * The card's own art, a file of public/art/: the 48 critters and constructions of Everdell's base game
   * have one while the switch for the art is on (shown.ts). The import writes the name from the record
   * of the pictures (data/art.json); the build takes the field out of every card when the switch is off.
   */
  picture: field.picture(),
};

export type Card = CardOf<typeof fields>;
export type GameId = (typeof GAMES)[number];

/** What a link token is called when it stands for a kind or a colour, not for one card. */
const CLASS_NAMES: Readonly<Record<string, string>> = {
  'colour-traveler': 'Tan Traveler cards',
  'colour-production': 'Green Production cards',
  'colour-destination': 'Red Destination cards',
  'colour-governance': 'Blue Governance cards',
  'colour-prosperity': 'Purple Prosperity cards',
  // Emerland prints no card types: its texts say "3 red cards".
  'colour-tan': 'Tan cards',
  'colour-green': 'Green cards',
  'colour-red': 'Red cards',
  'colour-blue': 'Blue cards',
  'colour-purple': 'Purple cards',
  'colour-orange': 'Orange cards',
  'kind-critter': 'Critters',
  'kind-construction': 'Constructions',
  'kind-event': 'Events',
  'kind-forest': 'Forest locations',
};

/** The words for a link token: a card's name, or the name of a kind or colour. */
export function linkName(token: string): string {
  return LINK_NAMES[token] ?? CLASS_NAMES[token] ?? token;
}

const linkTexts: Record<string, string> = {};
for (const token of WITH_TOKENS) linkTexts[`value.with.${token}`] = linkName(token);
for (const token of NAMES_TOKENS) linkTexts[`value.names.${token}`] = linkName(token);
for (const token of OF_TOKENS) linkTexts[`value.of.${token}`] = linkName(token);

/** What the site calls the publisher's documents its entries come from. */
const DOC_NAMES = {
  archive: 'The Everdell Archive',
  'duo-index': 'Everdell Duo card index',
  'emerland-index': 'Everdell Emerland card index',
  'promo-page': 'Promo Compilation Pack, product page',
} as const;
/**
 * The documents that print for each card how many of it are in the deck: the Emerland index has a column
 * for it. An entry of another document that has a number has it from a rulebook's count of the cards (a
 * list of contents with as many cards as the document has entries, or the Mistwood rulebook's "8 original
 * Farm cards"). Its details say so beside the number, where the entry's own document is named as its
 * source; the note on what is missing names the rulebooks and their pages.
 */
export const PRINTS_COPIES: readonly string[] = ['emerland-index'];

/** A document as a link of the notice: `[words](https://address)`, which the kit draws as a link. */
const docLink = (id: keyof typeof DOC_NAMES) => `[${DOC_NAMES[id]}](${DOCUMENTS[id]!.url})`;

/**
 * The first line of every footer, and of the notice at the end of every page written at build time. It is
 * the line the owner's Wingsearch has in its footer ("This is not an official Stonemaier Games app and has
 * no official connection to Wingspan"), with this game and its publisher. The publisher's name is the one
 * its rulebooks print: "© 2018-2022 Tabletop Tycoon, Inc." (The Gilded Book, PDF page 85), "Starling Games
 * is an imprint of Tabletop Tycoon" (Everdell Duo rulebook, PDF page 15).
 */
export const NOT_OFFICIAL = 'This is not an official Tabletop Tycoon site and has no official connection to Everdell.';

/**
 * Who designed the games, as the publisher's own books credit them (README.md, "The data", has the pages).
 * The Gilded Book credits one box of Everdell to others than the game's designer: "Mistwood: Nightweave's
 * Lair", "Design & Development: Rob Bell, Chrissy Peske". The words in the brackets are the book's name
 * of that box: its other Mistwood packs are credited to James A. Wilson, so "Mistwood" alone says too much.
 */
export const DESIGNED_BY =
  "Everdell was designed by James A. Wilson (Mistwood: Nightweave's Lair by Rob Bell and Chrissy Peske), Everdell Duo and Everdell Emerland by James and Clarissa A. Wilson.";

/**
 * What the site says on every page of the pictures on its cards: the notice's fourth paragraph (the
 * wording is the owner's). Its first two sentences are about the cards' own art and are
 * said while the art is shown (shown.ts): no licence was given for it, and no sentence of the site
 * reads as if the publisher or the rules site had allowed it. With the art off the paragraph says what
 * is drawn and that no art is shown.
 */
export const ART_SAID =
  "The site shows the art of each card's picture panel, by Andrew Bosley, © Tabletop Tycoon, Inc., on the site owner's decision and without the publisher's permission; the publisher can have it removed the same day. The middle of each picture is the printed picture; its edges are extended for this site.";
export const FRAME_SAID = "The frame and the symbols are drawn in code by an AI model after the look of the games' own symbols, which are the publisher's design.";
export const PICTURES = ART_SHOWN ? `${ART_SAID} ${FRAME_SAID} The site shows no whole card face and no logo.` : `${FRAME_SAID} The site shows no card's art, no whole card face and no logo.`;

/**
 * The site's notice: an empty line begins a paragraph. The kit shows it in the footer and writes it, whole,
 * at the end of every page it writes at build time (what a crawler, a link preview's reader and a visitor
 * without scripts get), so nothing else of the site says it there a second time.
 */
const NOTICE = [
  NOT_OFFICIAL,
  `Eversearch is a fan site, not endorsed by the publisher, Tabletop Tycoon, Inc. (Tycoon Games), or by Starling Games, its imprint. ${DESIGNED_BY} The games' names, texts and art belong to the publisher.`,
  `Card names and rules text are the publisher's own, taken from ${docLink('archive')}, the ${docLink('duo-index')}, the ${docLink('emerland-index')} and the ${docLink('promo-page')}.`,
  PICTURES,
].join('\n\n');

/**
 * Where "say so" in the line below leads: the page for a new issue in the site's repository. It is the
 * way to reach the site's owner that names nothing of the owner's; whoever writes there needs an account
 * with GitHub.
 */
export const SAY_SO = 'https://github.com/navarog/eversearch/issues/new';

/**
 * The line for the publisher, under the notice in the footer of every page (`parts.tsx`): what the
 * publisher wants changed or removed is changed or removed, and the site is taken down the same day if it
 * wants that (README.md, "How to take this site down", has the steps). The words in square brackets are a
 * link, written as in the notice. It is no paragraph of the notice, which says whose the game is, and it
 * says nothing of that.
 */
export const TAKE_DOWN = `Tabletop Tycoon: if you want anything here changed or removed, or the site taken down, [say so](${SAY_SO}) and it is done the same day.`;

/**
 * Whether the site holds pictures that an AI model made for cards (the list that `npm run ai:take`
 * writes), and whether the cards show them (shown.ts). While the list holds one, its files are in
 * the built site and on the credits page, whatever the setting: what is said of the site's pictures
 * as a whole goes by the list, what is said of the cards by both.
 */
export const AI_ANY = Object.keys(AI_ON).length > 0;
export const AI_ON_CARDS = AI_ANY && AI_SHOWN;

/**
 * What the site says of the pictures a model made, in one sentence, in two places: the round button
 * above the search box opens it (`es.info.sentence`), and the kit's notice says it on every page
 * (`footer.model`). The link preview has it inside the picture (`PREVIEW` in make-drawn.mjs). It is
 * the first of the two while the site holds no picture that a model made for a card, and the second
 * while it holds one.
 */
export const AI_MADE_PLAIN = "The background and the ornaments are AI-made for this site. None of them is the game's art.";
export const AI_MADE_WITH_CARDS = "The background, the ornaments and the pictures for cards beyond Everdell's base game are AI-made for this site. None of them is the game's art.";
export const AI_MADE = AI_ANY ? AI_MADE_WITH_CARDS : AI_MADE_PLAIN;

/** The line under a picture that a model made for a card, where it has the room: the credit line of its entry, word for word. */
export const AI_CREDIT = "AI-made for this site. Not the game's art.";

/**
 * What the count without cookies is told of what is used (`count.uses` below; docs/KIT.md, "count
 * what is used"). The kit has names of its own for its controls and screens. This list adds which one
 * of the site's own things it was, each read from this config and from data/cards.json and from
 * nowhere else: a filter and its value, a sort order, an entry by its id of the data, the language,
 * one of the other card searches. "Works with" is told by its name alone, never by what was picked
 * (`with: []`). `own` has a name for each control of the site's own that the kit has none for; tell.ts
 * has the calls, and each name stands for:
 *
 *   info-opened         the round button about what a model made is opened
 *   missing-opened      the note on what is missing is opened
 *   credits-documents   the note's link to the list of the publisher's documents on the credits
 *   credits-players     the mark of a value from players' card lists, followed to the credits
 *   card-related        in an entry's details, a link to another entry
 *   card-with-list      in an entry's details, a link to the list of what works with a kind, a
 *                       colour or the entry
 *   link-card-page      "Original card": the page of a card of the base game on the rules site
 *   link-card-source    the source under an entry: its document, at its page
 *   link-rulebook       a page of a rulebook, under "what goes together"
 *   link-document       the address of a document in the list on the credits
 *   link-players-list   a card list made by players, on the credits
 *   link-say-so         "say so" in the footer's line for the publisher
 *
 * A name says which control or which kind of link, never the address it leads to. `npm run
 * count:names` lists every name this comes to; test/uses.test.mjs and e2e/uses.spec.ts hold the list,
 * its callers and what a page sends.
 */
export const USES = {
  filters: { game: 'every', box: 'every', kind: 'every', colour: 'every', trait: 'every', with: [] },
  sorts: 'every',
  cards: 'every',
  languages: 'every',
  sites: 'every',
  own: [
    'info-opened',
    'missing-opened',
    'credits-documents',
    'credits-players',
    'card-related',
    'card-with-list',
    'link-card-page',
    'link-card-source',
    'link-rulebook',
    'link-document',
    'link-players-list',
    'link-say-so',
  ],
} as const;

export const game = defineGame({
  site: {
    name: 'Eversearch',
    game: 'Everdell',
    publisher: 'Tycoon Games',
    description:
      'Look up the cards of Everdell, Everdell Duo and Everdell Emerland: search names and rules text, and see which cards work together. An unofficial fan site.',
    origin: 'https://navarog.github.io',
    basePath: '/eversearch/',
    sourceUrl: 'https://github.com/navarog/eversearch',
    licence: { name: 'MIT', url: 'https://github.com/navarog/eversearch/blob/main/LICENSE' },
    otherSites: [
      { name: 'Wingsearch', url: 'https://navarog.github.io/wingsearch/' },
      { name: 'Wyrmsearch', url: 'https://navarog.github.io/wyrmsearch/' },
      { name: 'Finsearch', url: 'https://navarog.github.io/finsearch/' },
      { name: 'Expeditions', url: 'https://navarog.github.io/expeditions/' },
    ],
    // The sprig on a tile: a drawing a model wrote as code, on the record as that (data/sources.json).
    // `npm run drawn:make` writes it.
    icon: 'drawn/icon.svg',
    // The trees of the light page, the sprig and the name, with the sentence about what a model made set
    // into the picture: a link preview is shown where no page of the site is. `npm run drawn:make` writes it.
    previewImage: 'preview.jpg',
    // An entry's id is a key of the data file ("base:harvester"), printed on no card: the details do not show it.
    idShown: false,
    themeColor: { light: '#efe2c0', dark: '#16221a' },
    preloadFonts: ['fonts/atkinson-hyperlegible-next-latin-wght-normal.woff2', 'fonts/fraunces-latin-wght-normal.woff2'],
  },
  // One language. What a second one takes is in README.md, "A second language"; test/languages.test.mjs
  // holds the list at one until a change adds a language with all of that.
  languages: ['en'],
  // The marks of the two controls a second language brings: the globe on the choice of languages in the
  // header, the i of the note under a card. A site in one language draws neither control.
  marks: { language: 'globe', note: 'info' },
  // The note under a card whose texts are not all the printed edition's (the kit's part, named in
  // parts.tsx; docs/KIT.md, "say which of a card's texts are not the printed edition's"). `printed` is
  // the word a file of card texts has for a text of the printed edition ("$from"). A better wording is
  // suggested as an issue of the site's repository, through its form
  // (.github/ISSUE_TEMPLATE/translation.yml): the page builds the address at the press and sends nothing.
  note: { printed: ['printed'], corrections: { repository: 'navarog/eversearch' } },
  fields,
  filters: [
    // The switch shows one game at a time. The filter takes more than one so that the list of all three
    // has an address that says so, `?game=everdell,duo,emerland`: an address that names no game leads a
    // visitor to the game the browser has kept (kept.ts).
    { id: 'game', kind: 'chips', field: 'game', select: 'many' },
    { id: 'box', kind: 'chips', field: 'box', select: 'many' },
    { id: 'kind', kind: 'chips', field: 'kind', select: 'many' },
    // A colour is a plain mark of that colour beside its name (theme.css), not a picture.
    { id: 'colour', kind: 'chips', field: 'colour', select: 'many' },
    { id: 'trait', kind: 'chips', field: 'traits', select: 'many', match: 'all' },
    { id: 'with', kind: 'chips', field: 'with', select: 'one' },
  ],
  sorts: [
    // The games never mix: in the one view that holds all three, each game's entries stand together.
    // The first order is the one a visitor gets without choosing: a list stands in groups, one for each
    // kind, in the order of `KINDS` (transform.ts: critters, constructions, special events, basic events,
    // every other kind, the forest cards last), and inside a group as the order by name has it.
    { id: 'kind', by: [{ field: 'game' }, { field: 'kind' }, { field: 'doc' }, { field: 'name' }] },
    // `doc` puts the promo cards (names like "(Blank) (Husband Art)", no text) after the cards of the reference.
    { id: 'name', by: [{ field: 'game' }, { field: 'doc' }, { field: 'name' }] },
    { id: 'box', by: [{ field: 'game' }, { field: 'box' }, { field: 'name' }] },
    { id: 'points', by: [{ field: 'points', dir: 'desc' }, { field: 'game' }, { field: 'name' }] },
  ],
  // The icons: every file of public/icons/. The signs are drawings that an AI model wrote as code, all
  // but the Nightweave after the look of the game's own symbol, which is the publisher's design; the two
  // marks at the end are icons that people made, taken from an open set. `npm run icons:make` writes the
  // files (src/game/make-signs.mjs has the lists, and a test holds them together).
  icons: {
    // the symbols that stand in a text as a token, and the coin beside a card's points
    twig: { alt: 'twig' },
    resin: { alt: 'resin' },
    pebble: { alt: 'pebble' },
    berry: { alt: 'berry' },
    card: { alt: 'card' },
    point: { alt: 'points' },
    open: { alt: 'open sign' },
    '4p': { alt: 'with 4 or more players' },
    nightweave: { alt: 'Nightweave' },
    // the signs of a card's frame and of a forest board, which no text names
    any: { alt: 'any resource' },
    worker: { alt: 'worker space' },
    'symbol-tan': { alt: 'Traveler' },
    'symbol-green': { alt: 'Production' },
    'symbol-red': { alt: 'Destination' },
    'symbol-blue': { alt: 'Governance' },
    'symbol-purple': { alt: 'Prosperity' },
    'open-board': { alt: 'sign OPEN' },
    'open-rim': { alt: 'rim of the sign OPEN' },
    // the marks of two controls of a site in more than one language (`marks` above): two icons of the
    // game-icons.net set, each by its artist, drawn in the colour of the words around them
    globe: { alt: 'language', ink: true },
    info: { alt: 'note', ink: true },
  },
  // Every card in a view has one height, so the tallest decides it. The browser test
  // "every card fits its place in the grid" fails when a card needs more than it gets.
  // One height at every width: the name keeps to one line and the text to five (theme.css), so a narrow card needs no more.
  // A list that can hold a card in the printed card's frame, and a list of forest locations alone,
  // give every card the taller place those need; every other list keeps the lower one (place.ts).
  grid: { minCardWidth: 264, cardHeight: placeHeight },
  texts: {
    en: {
      // ---- the kit's own texts, reworded for this site
      'site.skip': 'Skip to the entries',
      'search.label': 'Search names and rules text',
      // Short enough to stand whole beside the Filters button and its badge at 390 px. At 320 px it is cut
      // ("Search names and te"); the label read aloud is whole at every width.
      'search.placeholder.one': 'Search names and text',
      'search.placeholder.other': 'Search names and text',
      // The kit counts the game and "works with" among the filters; the badge shows the panel's own count
      // (theme.css), so what is read aloud carries no number that could differ from the one shown.
      'filters.on.one': 'some are on',
      'filters.on.other': 'some are on',
      'results.count.one': '{count} entry',
      'results.count.other': '{count} entries',
      'results.of': 'of {total} in the three games',
      'results.list': 'Entries',
      'empty.title': 'Nothing matches',
      'empty.hint': 'Check the spelling, take a filter away, or look in another box or another of the three games.',
      'dialog.previous': 'Previous entry',
      'dialog.next': 'Next entry',
      'notFound.card': 'There is no entry at this address. It may have been renamed.',
      'notFound.back': 'Show all entries',
      'credits.back': 'Back to the entries',
      'credits.intro':
        'Where the pictures, the symbols, the fonts and the software of this site come from. The background and the ornaments are AI-made for this site and are not the game\'s art: they stand first, under “Made by an AI model”, with the picture that a link to this site is shown with, which is made of them.' +
        (AI_ANY ? ' The pictures for cards beyond Everdell\'s base game stand there as well: an image model generated them for this site, and they are not the game\'s art.' : '') +
        ' The symbols and the frame of a card stand there too: each is a drawing that an AI model wrote as code, all but the spider of the Nightweave after the look of the game\'s own, which is the publisher\'s design, and no file of the game is in it. Under these lists stand the publisher\'s documents, each with its checksum. After them stand the card lists made by players that some printed values of cards beyond the base game are from.',
      // The cards' own art on the credits page: the heading and the sentence are the site's (the kit has
      // no words for a picture shown with neither a licence nor a permission). They say what is the case.
      'credits.ground.title': 'The cards\' own art: shown without a licence',
      'credits.ground.intro':
        'The pictures on the cards of Everdell\'s base game are the art of the printed cards, by Andrew Bosley, and belong to Tabletop Tycoon, Inc. No licence was given for them and nobody was asked. They are shown on this fan site by its owner\'s decision of 5 December 2026, and are removed the same day if the publisher asks. The middle of each picture is the printed picture, cut out by a program; around it the picture is extended for this site, by an image-editing model from the printed picture or by mirroring and blurring the card\'s own art. Nobody may take them from here as free to use.',
      // What a search engine and a link preview say of the credits page: true with the art shown and with it off.
      'credits.description': 'The pictures, symbols, fonts and software used by {site}: who made each, and where it comes from.',
      // What stands under "Made by an AI model": drawings written as code and, while the site holds
      // them, the pictures an image model generated for cards. True with those shown on the cards and
      // with them taken off the cards, which leaves their files and their lines here (shown.ts).
      'credits.model.intro': AI_ANY
        ? 'AI models made these pictures for this site, and none of them is the game\'s art. The drawings, the symbols and the frame of a card were written as code. The pictures for cards beyond Everdell\'s base game were generated by an image model from words alone: no printed card was read for them. No person drew any of these. The owner of this site decided to show them. They are not offered for reuse.' +
          (AI_SHOWN ? '' : ' The pictures for cards stand on no card at present.')
        : 'An AI model wrote these pictures as code for this site; no person drew them, and none of them is the game\'s art. The owner of this site decided to show them. They are not offered for reuse.',
      // An entry's author stands after its title, as a name in brackets.
      'credits.by': '({author})',
      'footer.notice': NOTICE,
      // What the kit's notice says of pictures a model made, on every page: the sentence the round button opens, word for word.
      'footer.model': AI_MADE,
      'page.noScript': 'The card search needs JavaScript. Each entry also has a page of its own, listed in the sitemap.',

      // ---- filters and sort orders
      'filter.game': 'Game',
      'filter.box': 'Box',
      'filter.box.hint': 'any of the chosen',
      'filter.kind': 'Kind',
      'filter.colour': 'Card colour',
      'filter.colour.hint': 'critters and constructions',
      'filter.trait': 'The text says',
      'filter.trait.hint': 'read from the rules text, all of the chosen',
      'filter.with': 'Works with',
      // The first is the order of a list that no order was chosen for: its name says what a group keeps inside.
      'sort.kind': 'Kind, then name',
      'sort.name': 'Name',
      'sort.box': 'Box',
      'sort.points': 'Points, where known',

      // ---- field labels. The kit uses them on the pages it writes at build time, and nowhere else: one line
      // per field in the page's text, the first two also in its description (the link preview).
      'field.game': 'Game',
      'field.kind': 'Kind',
      'field.box': 'Box',
      'field.colour': 'Card colour',
      'field.points': 'Points',
      'field.pointsUp': 'Points, upgraded side',
      // One label for every entry here, so it says for which games the number is no line of the entry's
      // own document ("Source" stands under it on the same page).
      'field.copies': 'Cards in the deck (Everdell and Everdell Duo: by a rulebook\'s count)',
      'field.traits': 'The text says',
      'field.names': 'Its text names',
      'field.with': 'Works with',
      'field.of': 'A version of',
      'field.unknown': 'Not in any official list',
      'field.doc': 'Source',
      'field.page': 'PDF page',
      'field.promo': 'Promo card',
      // The texts of an entry by their labels: the note under a card in another language names each text
      // that is not the printed edition's by its label, and a correction is filed under it.
      'field.name': 'Name',
      'field.text': 'Card text',
      'field.foil': 'Foil',
      'field.note': 'Note on every card of this kind',
      'field.aka': 'Other names',
      'field.group': 'Heading',
      'field.origin': 'Given out with',
      'field.cost': 'Cost',
      'field.pair': 'Pairing',

      'value.game.everdell': 'Everdell',
      'value.game.duo': 'Everdell Duo',
      'value.game.emerland': 'Everdell Emerland',

      'value.box.base': 'Base game',
      'value.box.pearlbrook': 'Pearlbrook',
      'value.box.spirecrest': 'Spirecrest',
      'value.box.bellfaire': 'Bellfaire',
      'value.box.newleaf': 'Newleaf',
      'value.box.mistwood': 'Mistwood',
      'value.box.legends': 'Legends and More Legends',
      'value.box.extra-extra': 'Extra! Extra!',
      'value.box.rugwort': 'Rugwort',
      'value.box.corrin-evertail': 'Corrin Evertail',
      'value.box.through-every-season': 'Through Every Season',
      'value.box.promo': 'Promo cards',
      'value.box.duo': 'Everdell Duo',
      'value.box.emerland': 'Everdell Emerland',

      'value.kind.critter': 'Critter',
      'value.kind.construction': 'Construction',
      'value.kind.city': 'Critter or construction',
      'value.kind.special-event': 'Special event',
      'value.kind.basic-event': 'Basic event',
      'value.kind.forest': 'Forest card',
      'value.kind.player-power': 'Player power',
      'value.kind.wonder': 'Wonder',
      'value.kind.river-destination': 'River destination',
      'value.kind.adornment': 'Adornment',
      'value.kind.discovery': 'Discovery',
      'value.kind.weather': 'Weather',
      'value.kind.visitor': 'Visitor',
      'value.kind.nightweave-personality': 'Nightweave personality',
      'value.kind.nightweave-plan': 'Nightweave plan',
      'value.kind.nightweave-plot': 'Nightweave plot',
      'value.kind.nightweave-activity': 'Nightweave activity',
      'value.kind.promo': 'Promo card',

      'value.colour.tan': 'Tan',
      'value.colour.green': 'Green',
      'value.colour.red': 'Red',
      'value.colour.blue': 'Blue',
      'value.colour.purple': 'Purple',
      'value.colour.orange': 'Orange',
      'value.colour.unknown': 'Not listed',

      'value.traits.open-destination': 'Open destination',
      'value.traits.owner-gains-on-visit': 'Owner gains when visited',
      'value.traits.worker-location': 'Place a worker here',
      'value.traits.when-played': 'When played',
      'value.traits.during-production': 'During Production',
      'value.traits.end-game': 'At game end',
      'value.traits.no-city-space': 'Takes no city space',
      'value.traits.legendary': 'Legendary',
      'value.traits.big-critter': 'Big Critter',

      'value.unknown.colour': 'card colour',
      'value.unknown.cost': 'cost',
      'value.unknown.points': 'base points',
      'value.unknown.rarity': 'Unique or Common',
      'value.unknown.pairing': 'pairing',
      'value.unknown.copies': 'cards in the deck',
      'value.unknown.kind': 'critter or construction',
      'value.unknown.text': 'rules text',

      'value.promo.version': 'another version of a card',
      'value.promo.art': 'art card',
      'value.promo.own': 'card of its own',

      'value.doc.archive': DOC_NAMES.archive,
      'value.doc.duo-index': DOC_NAMES['duo-index'],
      'value.doc.emerland-index': DOC_NAMES['emerland-index'],
      'value.doc.promo-page': DOC_NAMES['promo-page'],

      ...linkTexts,

      // ---- the card
      'card.kind.city': 'City card',
      'card.aka': 'Also called {names} in the official text.',
      'card.foil': 'Foil',
      'card.note': 'For every card of this kind',
      'card.points': 'Base points',
      'card.pointsBoth': '{basic} on the basic side, {upgraded} upgraded',
      'card.copies': 'Cards in the deck',
      'card.copies.counted': 'Cards in the deck, by a rulebook\'s count',
      'card.cost': 'Cost',
      'card.cost.nothing': 'nothing: the text says it "does not cost anything to play into your city"',
      'card.colour': 'Card colour',
      'card.pair.critter': 'Played for free with an occupied token on',
      'card.pair.construction': 'An occupied token here plays for free',
      'card.origin': 'Given out with',
      'card.promo.version': 'A promo version of {name}. The official reference says of promo cards: "Functionally they operate the same as the original cards."',
      'card.promo.art': 'An art card of the promo pack. It has no rules text.',
      'card.promo.own': 'A promo card listed under its own name. Its text is in no official list.',
      'card.of': 'A version of',
      'card.names': 'Its text names',
      'card.namedBy': 'Named in the text of',
      'card.versions': 'Other versions',
      'card.all.one': 'Show the {count} entry that works with {name}',
      'card.all.other': 'Show all {count} entries that work with {name}',
      'card.unknown': 'Not in any official list: {fields}.',
      'card.unknown.why.printed': 'These are printed on the card only.',
      'card.unknown.why.text': 'The official reference pictures this card without its text.',
      'card.source': 'Source',
      'card.source.page': '{title}, PDF page {page}',
      'card.linked.one': 'works with {count}',
      'card.linked.other': 'works with {count}',
      // The values of a card that are from players' card lists, under their mark in an opened card.
      'card.players.colour': 'Card colour',
      'card.players.points': 'Base points',
      'card.players.cost': 'Cost',
      'card.players.unique': 'Unique or Common',
      'card.players.unique.yes': 'Unique',
      'card.players.unique.no': 'Common',
      'card.players.copies': 'Cards in the deck',
      // Of a card of Legends: one list names the card of the base game as the one it replaces, the other as
      // the one it is free with. The label says what both say.
      'card.players.base': 'Goes with the card of the base game',

      // ---- a card in the printed card's frame, and a forest board (src/game/PrintedCard.tsx)
      'frame.cost': 'Cost: {cost}',
      'frame.cost.nothing': 'nothing',
      'frame.twig.one': '{count} twig',
      'frame.twig.other': '{count} twigs',
      'frame.resin.one': '{count} resin',
      'frame.resin.other': '{count} resin',
      'frame.pebble.one': '{count} pebble',
      'frame.pebble.other': '{count} pebbles',
      'frame.berry.one': '{count} berry',
      'frame.berry.other': '{count} berries',
      'frame.points.one': '{count} point',
      'frame.points.other': '{count} points',
      'frame.token': 'point token',
      'frame.copies.one': '{count} copy in the deck',
      'frame.copies.other': '{count} copies in the deck',
      'frame.gem.tan': 'Traveler card, tan',
      'frame.gem.green': 'Production card, green',
      'frame.gem.red': 'Destination card, red',
      'frame.gem.blue': 'Governance card, blue',
      'frame.gem.purple': 'Prosperity card, purple',
      'frame.printed.as': 'Printed on the card as',
      'frame.printed.short': 'printed:',
      // The heading of a forest board: the kind's words, with which the name of every forest location begins (frame/forest.ts).
      'frame.forest': 'Forest location',
      'frame.worker': 'worker space',
      // Two symbols of a printed text that the site has no drawing for, in the few words the frame shows
      // for each (frame/text.ts has which symbol): what the symbol looks like, and nothing of what it means.
      'frame.symbol.card-down': 'card, arrow down',
      'frame.symbol.card-down.ranger': 'card, arrow down, padlock: Ranger',
      'frame.worker.second': 'second worker space, with 4 or more players',
      'frame.open': 'Sign OPEN with a point token 1. {sentence}',
      'frame.animal': 'Its animal: {animal}',
      'frame.portrait': 'Portrait: {name}, from the picture on its own card.',
      'frame.portrait.none': 'The round portrait of its critter, {name}, is not shown.',
      'frame.portrait.is': 'The round portrait: {words}',
      'frame.portrait.copy': 'A small copy of the picture on the card of its critter, {name}.',
      'frame.picture.off': 'Picture not shown',
      'frame.original': 'Original card',
      'frame.original.where': ': {name}, on the rules site Dized',
      'frame.or': 'or',
      'frame.read':
        'The card above is drawn from the printed card: its colour, cost, points, Unique or Common, pairing, number in the deck and words were read off the card on its page of the rules site Dized on {day}.',

      // ---- the marks between the site's own words: a language has its own (a comma, a colon, a full
      // stop, a space between two sentences or none), so none is typed into a part of the page.
      'es.list': ', ',
      'es.list.names': '; ',
      'es.list.dot': ' · ',
      'es.labelled': '{label}: ',
      'es.stop': '.',
      'es.gap': ' ',
      // When the publisher's documents were fetched (src/game/fetched.ts): one day, or the first and the last.
      'es.fetched.on': 'on {day}',
      'es.fetched.between': 'between {first} and {last}',

      // ---- the parts of the page that are this site's own (src/game/Site.tsx)
      'es.switch.label': 'Game',
      'es.switch.all': 'All three games are shown. They are not played together: pick yours.',
      'es.switch.count': '{count} entries',
      // The button that leads to one list from every other: Everdell with the base game (`START` in kept.ts).
      // Its name is made of the names of that game and that box. The second text is what a screen reader is
      // told of the button while that list is on screen and a press changes nothing.
      'es.reset': 'Reset to {game} · {box}',
      'es.reset.here': 'This list is on screen now, with no search and no other filter: there is nothing to reset.',
      'es.with.label': 'Works with',
      'es.with.none': 'anything',
      'es.with.group.colours': 'A card colour',
      'es.with.group.kinds': 'A kind of card',
      'es.with.group.cards': 'A card',
      'es.with.showing': 'Showing what works with {name}: the entries that name it, the ones its text names, its pairing and its versions.',
      'es.with.showing.class': 'Showing the entries whose text names {name}.',
      'es.with.clear': 'Show everything again',
      'es.missing.summary': 'What is missing here, and why',
      'es.missing.everdell':
        'The publisher\'s card reference, The Everdell Archive, gives every card\'s name, box and rules text. It says it leaves out "basic information printed on the cards such as building cost or basic end game point value". So for the {city} critters and constructions of Everdell the publisher\'s documents give this site no card colour and no Unique or Common, no cost for {cost} of them, no base points for {points}, no pairing for {pairing}, and no number of cards in the deck for {copies}. The number that the other {counted} have is not printed in the Archive. For the Farm it is from the Mistwood rulebook, which names "the 8 original Farm cards" (PDF page 4). For the rest it is one of each, because a rulebook counts as many cards as the Archive has entries: of Corrin Evertail the Mistwood rulebook (PDF page 4), of Legends and More Legends, Rugwort and Through Every Season the list of contents in The Gilded Book (PDF page 5). The {text} Nightweave activity cards are pictured in the Archive without their text.',
      'es.missing.duo':
        'The Everdell Duo card index gives the name, critter or construction, and rules text of all {city} cards. Card colour, cost, base points, Unique or Common and pairing are printed on the cards only, so they are not here. The number of cards in the deck is not in the index: the Everdell Duo rulebook lists {cards} critter and construction cards (PDF page 2) and the index has {city} entries, so there is one of each.',
      'es.missing.emerland':
        'The Everdell Emerland card index gives the name, card colour, points and rules text of all {city} cards. It does not say which are critters and which are constructions, and it gives no costs.',
      'es.missing.other':
        'Everdell Farshore and Everdell Silverfrost are not here at all: the publisher has published no card list for them.',
      'es.missing.help':
        'What is missing is printed on the cards themselves. A way for players to send it in from their own cards is planned and not built yet.',
      'es.missing.data':
        'Card data: {entries} entries, as the publisher\'s documents stood {when}. The links to those documents were not checked when the site was built.',
      'es.missing.documents': 'The {count} documents, each with its checksum',
      'es.documents.title': 'The publisher\'s documents',
      'es.documents.stood': 'Card data as the publisher\'s documents stood {when}.',
      'es.documents.about':
        '{count} documents of the publisher, each with its address, the day it was downloaded, its size and its SHA-256 checksum. The entries cite {cited} of them: {names}. The other {others} are rulebooks. For the card data they were used for counts of cards, for rules of the game and for checks, or not at all: those are listed for reference. A file with another checksum is another version of the document. The links to them were not checked when the site was built.',
      'es.documents.address': 'Address',
      'es.documents.day': 'Downloaded',
      'es.documents.size': 'Size',
      'es.documents.bytes': '{bytes} bytes',
      'es.documents.sha256': 'SHA-256',
      'es.documents.webpage': 'A web page: the checksum is of the page as it was saved that day, and a later download is not the same bytes.',
      // ---- the values from card lists made by players (src/game/CardFace.tsx, and Site.tsx on the credits page)
      // The mark of such a value, in the owner's words (ruled by the site's owner, 5 Dec 2026).
      'es.players.mark': 'from players\' card lists (two agree)',
      'es.players.title': 'Values from players\' card lists',
      'es.players.about':
        'Some values that are printed on a card are not in the publisher\'s documents this site is made from: the card colour, the base points, the cost, Unique or Common, the number of cards in the deck, and for a card of Legends the card of the base game it goes with. For cards of boxes beyond the base game ({boxes}) the site shows such a value from card lists made by players. These are facts taken from the lists, and a value is shown only where two lists that do not copy one another say the same. It is marked “{mark}”: under an opened card in those words, in a list of cards with an asterisk (*). The lists:',
      // A box of which the lists agree on a part of the cards alone, in a row of boxes and in its own line.
      'es.players.box.part': '{cards} of the {entries} cards of {box}',
      'es.players.box.of': '{cards} of its {entries} cards',
      'es.players.what.score': 'A web app that counts the score of a game, by {by}.',
      'es.players.what.play': 'A web version of the game to play, by {by}.',
      'es.players.what.sheet': 'A card list in a spreadsheet, by {by}.',
      'es.players.licence': 'Licence: {licence}.',
      'es.players.licence.none': 'No licence stated.',
      'es.players.notFor': 'Not counted for: {fields}.',
      'es.players.taken': 'No text and no code was taken from them.',
      'es.players.shown': 'What is shown, by box:',
      'es.players.count': '{field} for {count}',
      'es.players.field.colour': 'card colour',
      'es.players.field.points': 'base points',
      'es.players.field.cost': 'cost',
      'es.players.field.unique': 'Unique or Common',
      'es.players.field.copies': 'cards in the deck',
      'es.players.field.base': 'the card of the base game it goes with',
      'es.players.adds':
        'The numbers of cards in the deck add up to {sum}, as many cards as the publisher\'s rulebook counts for the box ({counted}).',
      // ---- a picture that an AI model made for a card (CardFace.tsx): what a screen reader is told in
      // its place, the line under it, and the two words under the small picture of a low place
      'es.ai.alt': 'A picture made by an AI model for this site.',
      'es.ai.credit': AI_CREDIT,
      'es.ai.mark': 'AI-made',
      // The kit's line under a picture that a model made, which an opened entry says after the credit line.
      'card.picture.model': 'Made by an AI model.',
      'es.info.title': 'About the pictures',
      'es.info.sentence': AI_MADE,
      // Under it while a card's own art is shown: what the pictures on the cards are.
      'es.info.art':
        'The pictures on the 48 critters and constructions of Everdell\'s base game are the printed cards\' own art, by Andrew Bosley, © Tabletop Tycoon, Inc., shown without a licence; their edges are extended for this site.',
      'es.about.title': 'What goes together',
      'es.about.combine':
        'What goes together: Everdell\'s expansions all add to the base game, and the rulebook recommends only one of Pearlbrook, Spirecrest or Newleaf per game ({gilded}). Everdell Duo and Everdell Emerland are games of their own: their rulebooks list how they differ from Everdell ({duo}; {emerland}) and give no rule for combining them with it.',
      'es.ref.gilded': 'The Gilded Book, PDF page {page}',
      'es.ref.duo': 'Everdell Duo rulebook, PDF page {page}',
      'es.ref.emerland': 'Everdell Emerland rulebook, PDF page {page}',
      'es.missing.drawn': AI_ON_CARDS
        ? 'The background, the ornaments and the pictures on some cards beyond Everdell\'s base game are AI-made for this site and are not the game\'s art; the credits page names them.'
        : 'The background and the ornaments are AI-made for this site and are not the game\'s art; the credits page names them.',
      'es.missing.frame':
        'The 48 critters and constructions of Everdell\'s base game are drawn in the frame of the printed card. What the frame shows and the Archive leaves out (card colour, cost, points, Unique or Common, pairing, the number in the deck) was read from each card\'s page on the rules site Dized; it is not in the search or the filters.',
      'es.missing.art':
        'The picture on each of them is the printed card\'s own art, by Andrew Bosley, © Tabletop Tycoon, Inc., shown without a licence; its edges are extended for this site. The credits page says in what ways; which of them it is for each card is written down in the site\'s repository, in data/art.json.',
      'es.missing.players':
        'For {cards} critters and constructions of other boxes the site shows some of these values all the same, from card lists made by players: only where two lists that do not copy one another say the same, and marked “{mark}”, in a list with an asterisk (*). They are not in the search or the filters; the credits page names the lists and the boxes.',
      'es.missing.symbols':
        'The symbols are drawings that an AI model wrote as code after the look of the game\'s own symbols, which are the publisher\'s design; the spider of the Nightweave is this site\'s own figure. No file of the game is in them; the credits page names each one.',

      // ---- the site's lines in the kit's place for them in the footer (src/game/parts.tsx)
      'es.foot.takedown': TAKE_DOWN,
    },
  },
  offline: true,
  // Visits, page views and what is used are counted without cookies, at GoatCounter (docs/KIT.md, "count
  // visits without cookies", "count what is used"), and the page says so in its footer. The visit goes
  // to `visits`, the site's own GoatCounter site. A page view goes to `views`, a second one, for the
  // page views of all the owner's card searches: it names this site and the kind of page that was
  // loaded (a list, a card, the credits, no page), never which card. `uses` is the list of the names
  // that the site's own address is told of what is used (`USES` above): each name once for a page load,
  // none with a word that was typed. Each address is one to send to, no secret and no key. The line
  // out, nothing is sent and no page says anything of a count; `uses: USES` out of it, no name of use
  // is sent. README.md says to a reader what is sent, and test/publish.test.mjs holds the setting and
  // those sentences together.
  count: { visits: 'https://navarog-eversearch.goatcounter.com/count', views: 'https://navarog.goatcounter.com/count', uses: USES },
  // Google Analytics is off. Whether it ever is on is the owner's to decide: test/publish.test.mjs holds
  // this at null, and CLAUDE.md ("Publishing") has what changes with it, two things in bridge.ts first:
  // the site's own changes of the address would reach Google's tag.
  analytics: null,
  // The site is published from `main`, on every push to it, as the owner's other sites are; a pull request
  // and a push to any other branch are built and tested, never published (scripts/publish.mjs).
  deploy: { branch: 'main', onPush: true },
  e2e: {
    search: { query: 'glistendew', id: 'legends:amilla-glistendew' },
    typo: { query: 'glistendw', id: 'legends:amilla-glistendew' },
    nonsense: 'zzqxjv kwpfh',
    filter: { id: 'kind', value: 'forest' },
    iconCard: 'nightweave-plot:web-levy',
    // The list of every entry, for the kit's browser tests: the site's own address shows a first visit
    // Everdell with the base game (`FIRST_VISIT` in kept.ts).
    whole: '?game=everdell,duo,emerland',
  },
});
