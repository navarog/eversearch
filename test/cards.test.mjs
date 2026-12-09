// What holds for the cards that are drawn in the printed card's frame, and for the forest locations
// that are drawn as boards: the style sheet of the frame and its place on the record, what is printed
// on the 48 cards and where it was read, and which lists give their cards the taller place.
//
// The frame is a drawing that a model wrote as code after the look of the printed card. That the style
// sheets draw nothing but what is on the record is the kit's rule (test/assets.test.mjs); this file
// holds the record to the script that writes it. What a card's picture is and what is said under it is
// in test/art.test.mjs.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { loadCards, loadGame, readJson, root } from '../scripts/lib/game.mjs';
import { gridTightWidths } from '../src/kit/core/define.ts';
import { iconFile } from '../src/kit/core/text.ts';
import { parseView, viewQuery } from '../src/kit/core/url.ts';
import { passes, sectionFacts } from '../src/kit/core/view.ts';
import { forestName, givesOf, KIND_WORDS } from '../src/game/frame/forest.ts';
import { TINT } from '../src/game/frame/fit.ts';
import { U, costBoards } from '../src/game/frame/geometry.ts';
import { DRAWN, OURS, PRINT } from '../src/game/frame/spec.ts';
import { RESOURCES, SHORT_FOR, pieces, splitPrinted } from '../src/game/frame/text.ts';
import { MODEL, RULING } from '../src/game/make-drawn.mjs';
import { DAY, SHAPES, STYLE_SHEET, entry, frameCss, isFrame } from '../src/game/make-frame.mjs';
import { BOARD_KIND, FACE_RATIO, FRAMED, SHEET_HEIGHT, framedHeight, isFramed, placeHeight, tallList } from '../src/game/place.ts';

const game = await loadGame();
const cards = loadCards();
const sources = readJson('data/sources.json').assets;
const printed = readJson('data/printed.json');
const words = readJson('data/picture-words.json');
const text = (file) => readFileSync(path.join(root, file), 'utf8');

/** The 48: the critters and the constructions of Everdell's base game. */
const framed = cards.filter((card) => isFramed(card) && card.kind !== 'forest');
const boards = cards.filter((card) => card.kind === 'forest');

test('the frame is the style sheet frame:make writes, on the record as written by a model after the look of the printed card', () => {
  assert.equal(text(STYLE_SHEET), frameCss(), `${STYLE_SHEET} is not the file frame:make writes: run "npm run frame:make"`);
  // One entry, the script's, with every shape of the style sheet named in it: the kit's test then takes
  // a shape in a rule about a named element for the frame, and names every other.
  assert.deepEqual(sources.filter(isFrame), [entry()], 'data/sources.json: run "npm run frame:make"');
  const made = entry();
  assert.deepEqual(
    { kind: made.kind, author: made.author, source: made.source, ornament: made.ornament, permission: made.permission, licence: made.licence, file: made.file },
    { kind: 'site', author: MODEL, source: 'original', ornament: { styleSheet: STYLE_SHEET, selectors: SHAPES }, permission: RULING, licence: undefined, file: undefined },
    "the model in an author's place, the ruling as its permission, and no licence",
  );
  assert.deepEqual({ model: made.madeByModel.model, day: made.madeByModel.day, code: made.madeByModel.code }, { model: MODEL, day: DAY, code: true });
  // What the page says of it, and what it must not say: drawn after the print, and no file of the game in it.
  assert.match(made.credit, /^AI-made for this site: written as code by an AI model after the look of the printed card, which is the publisher's design\. No file of the game is in it\.$/);
  // The colours that are the print's own are named as such on the record: the dark tone of each type's
  // gem and the middle of the green one. A colour changed in spec.ts changes the record, and fails here.
  assert.deepEqual(made.madeByModel.printColours.gemDark, { blue: '#25404d', green: '#3b4d27', purple: '#362550', red: '#512027', tan: '#4e4430' });
  assert.equal(made.madeByModel.printColours.band.green, '#65823e');
  assert.deepEqual(made.madeByModel.printColours.gemDark, PRINT.gemDark);
  for (const colour of Object.values(PRINT.gemDark)) assert.ok(frameCss().includes(colour), `${STYLE_SHEET} draws no gem in ${colour}`);
  // The sign of a worker space above a text is as wide as its place, and as high as its drawing is
  // for that width. The style sheet has the ratio of the file the page loads: a sign without a height
  // before its picture is there moves the text under it once the picture comes, after the lines that
  // fit were counted.
  const [, , wide, high] = /viewBox="([^"]+)"/.exec(text('public/icons/worker.svg'))[1].split(' ').map(Number);
  assert.match(frameCss(), new RegExp(`\\.ec-workersign \\.ec-sign \\{[^}]*\\baspect-ratio: ${wide} / ${high};`), `${STYLE_SHEET}: the worker space keeps ${wide} by ${high} before its picture is there`);
  // The style sheet names no file: a sign is a file of public/icons/ that the card's component puts into
  // the page, and a card's picture a file of public/art/.
  assert.doesNotMatch(frameCss(), /url\(|@import/, `${STYLE_SHEET} names a file`);
  // The card's component draws nothing itself (the kit's test reads it for a drawing): every sign it
  // asks for is an icon of the config.
  const component = text('src/game/PrintedCard.tsx');
  const asked = [...component.matchAll(/<Sign id="([\w-]+)"/g)].map((found) => found[1]);
  assert.ok(asked.length > 5, 'the pattern does not fit PrintedCard.tsx');
  for (const id of [...asked, ...RESOURCES, 'any', 'card', ...Object.keys(PRINT.gemDark).map((colour) => `symbol-${colour}`)]) {
    assert.ok(game.icons[id], `the frame asks for the sign "${id}", which is no icon of config.ts`);
    assert.equal(iconFile(game.icons, id), `icons/${id}.svg`);
  }
});

test('the cost boards of a card stand under each other in the order of the cost, with one gap between any two: by the table for every cost, and by the style sheet, which gives no board a place or a margin of its own', () => {
  // On the print each resource has a row of its own and the rows are not evenly apart (geometry.ts has
  // them): boards set into those rows would stand 26 px and 6 px apart on a card that costs all three,
  // and a card without twigs or resin would have a hole in its column. So the frame sets the boards by
  // their turn, not by their resource.
  const { gap, slots, plankPad, plank } = U.costConstruction;
  const rows = Object.values(slots).map((row) => (row.top + row.bottom) / 2);
  assert.ok(Math.abs(rows[1] - rows[0] - (rows[2] - rows[1])) > 0.02, "the print's rows are not evenly apart: were they, the boards could keep them");
  // Every cost a column can be handed: each arrangement of one to four of the four resources. A card's
  // component draws a cost in the record's order (RESOURCES), and the table sets any order by the same
  // rule: a table that set the boards by the record's order, whatever it was handed, fails here.
  const arrangements = (left) => left.flatMap((resource) => [[resource], ...arrangements(left.filter((other) => other !== resource)).map((rest) => [resource, ...rest])]);
  const costs = arrangements(RESOURCES);
  assert.deepEqual([costs.length, new Set(costs.map((cost) => cost.join(' '))).size, new Set(costs.map((cost) => cost[0])).size, Math.max(...costs.map((cost) => cost.length))], [64, 64, 4, 4]);
  const near = (a, b) => Math.abs(a - b) < 1e-9;
  const highOf = (kind, resource) => (kind === 'construction' && slots[resource] ? slots[resource].bottom - slots[resource].top + 2 * plankPad : U.costCritter.plank.bottom - U.costCritter.plank.top);
  for (const kind of ['critter', 'construction']) {
    for (const cost of costs) {
      const stack = costBoards(kind, cost);
      const what = `a ${kind} that costs ${cost.join(', ')}`;
      assert.equal(stack.length, cost.length, what);
      stack.forEach((board, turn) => {
        assert.ok(board.bottom > board.top && near(board.left, plank.left) && near(board.right, plank.right), `${what}: board ${turn + 1} keeps its left and right edge`);
        if (turn > 0) assert.ok(near(board.top - stack[turn - 1].bottom, gap), `${what}: ${board.top - stack[turn - 1].bottom} above board ${turn + 1}, and the gap is ${gap}`);
        assert.ok(near(board.bottom - board.top, highOf(kind, cost[turn])), `${what}: board ${turn + 1} is as high as a board for ${cost[turn]}`);
      });
      // The column lies on the card: under the signpost of a critter, above the gem of the type symbol, and on a
      // construction above the sign OPEN, which two of them have.
      const [from, to] = kind === 'critter' ? [U.post.bottom, U.gem.top] : [0, Math.min(U.open.top, U.gem.top)];
      assert.ok(stack[0].top > from && stack.at(-1).bottom < to, `${what}: its boards reach from ${stack[0].top} to ${stack.at(-1).bottom}, and their room from ${from} to ${to}`);
      // A construction's first board begins where the print has the twigs' board, whatever its resource is.
      if (kind === 'construction') assert.ok(near(stack[0].top, slots.twig.top - plankPad), `${what}: its first board begins at ${stack[0].top}`);
    }
  }
  // What is printed stays the print's: a critter's one board, and on a construction the board of the twigs with its height and each other board's height.
  const [one] = costBoards('critter', ['berry']);
  for (const edge of ['left', 'right', 'top', 'bottom']) assert.ok(near(one[edge], U.costCritter.plank[edge]), `a critter's one board, ${edge}: ${one[edge]}`);
  for (const [resource, row] of Object.entries(slots)) {
    const [board] = costBoards('construction', [resource]);
    assert.ok(near(board.bottom - board.top, row.bottom - row.top + 2 * plankPad), `a construction's board for ${resource} is as high as its row on the print with the pad`);
  }

  // The style sheet: one column for the boards of a card, with the table's gap.
  const rules = [...frameCss().matchAll(/([^{}]+)\{([^{}]*)\}/g)].flatMap(([, selectors, body]) => selectors.replace(/\/\*[\s\S]*?\*\//g, '').split(',').map((selector) => [selector.trim(), body]));
  const column = rules.filter(([selector]) => selector.endsWith('.ec-planks'));
  assert.ok(column.length > 0 && /display: flex;/.test(column[0][1]) && /flex-direction: column;/.test(column[0][1]), `${STYLE_SHEET}: the boards of a card stand in one column (.ec-planks)`);
  const written = /(?:^|\s)gap: ([\d.]+)cqw;/.exec(column[0][1]);
  assert.ok(written && Math.abs(Number(written[1]) / 100 - gap) < 0.00002, `${STYLE_SHEET}: the column's gap is the table's, ${gap} of the card's width`);
  // No rule about a board gives it a place or a margin: the column sets each under the one before it. A
  // place by the board's resource is the fault this guards: the gaps then go by the resources, not by one number.
  const aboutBoard = rules.filter(([selector]) => /\.ec-plank(?:--[\w-]+)?(?::[\w-]+(?:\([^)]*\))?)*$/.test(selector));
  assert.ok(aboutBoard.length >= 4, `${STYLE_SHEET}: the rules about a cost board were not found`);
  for (const [selector, body] of aboutBoard) {
    assert.doesNotMatch(body, /(?:^|[;\s])(?:top|bottom|inset[\w-]*|margin[\w-]*|transform|translate|order|align-self)\s*:|position:\s*(?:absolute|fixed|sticky)/, `${STYLE_SHEET}: "${selector}" gives a cost board a place or a margin of its own`);
  }
  // The card's component draws every board inside that column.
  assert.match(text('src/game/PrintedCard.tsx'), /<span className="ec-planks" aria-hidden="true">\s*\{cost\.map\(/, 'PrintedCard.tsx draws the boards of a cost inside the column');
});

test("wherever a file says that the places of the frame's parts were measured on printed cards it names the cost boards, which stand by a rule of the site's own, and the record says where a card's first board stands", () => {
  // The print has a row for each resource and leaves it empty on a card that does not cost it. The frame
  // sets a card's boards under each other from the twigs' row downward. So no board but the twigs' own
  // stands where its printed card has it: not the boards under a card's first, and not the first board
  // of a construction that costs no twigs, which stands in a row its printed card leaves empty.
  const { slots, plankPad } = U.costConstruction;
  for (const resource of ['resin', 'pebble']) {
    const [first] = costBoards('construction', [resource]);
    assert.ok(first.top < slots[resource].top - plankPad - 0.05, `a construction that costs ${resource} first: its first board begins at ${first.top}, far above the print's row for ${resource}`);
  }
  const [twigs] = costBoards('construction', ['twig']);
  assert.ok(Math.abs(twigs.top - (slots.twig.top - plankPad)) < 1e-9, "the twigs' board stands in the print's row for twigs");
  // A critter's one board is the print's, so the exception is a construction's boards.
  assert.deepEqual(costBoards('critter', ['berry']), [U.costCritter.plank]);
  // The record: the exception is the cost boards, not "the boards under a card's first", and it says where the first stands.
  const after = entry().madeByModel.after;
  assert.match(after, /but for the cost boards of a construction: the print has a row for each resource and leaves it empty on a card that does not cost it, and the frame sets a card's boards under each other with one gap, the first where the print has the twigs' board\./, "data/sources.json: what the frame's entry says of the cost boards");
  // Each file that says the places were measured: the frame's entry, the head of its script, README.md and NOTICE.
  const head = /^(?:#![^\n]*\n)?((?:\/\/[^\n]*\n)+)/.exec(text('src/game/make-frame.mjs'))[1].replace(/^\/\/ ?/gm, '');
  for (const [file, whole] of Object.entries({ "data/sources.json, the frame's entry": after, 'src/game/make-frame.mjs, its head': head, 'README.md': text('README.md'), NOTICE: text('NOTICE') })) {
    const flat = whole.replace(/\s+/g, ' ');
    const said = [...flat.matchAll(/measured on pictures of (?:the )?printed cards/g)];
    assert.ok(said.length > 0, `${file} does not say that the places of the frame's parts were measured on pictures of printed cards: the pattern does not fit`);
    for (const one of said) {
      assert.match(flat.slice(one.index), /^measured on pictures of (?:the )?printed cards[^.;]*\bbut for [^.;]*\bcost boards\b/, `${file}: "${flat.slice(Math.max(0, one.index - 60), one.index + 120)}" names no exception for the cost boards`);
    }
  }
});

test('every ink of the frame reads on the part it stands on: words 4.5:1, a mark 3:1', () => {
  // The frame's colours are numbers of spec.ts, measured on the print or the site's own. A word of the
  // frame stands on a part of the frame and beside the card's picture, so a test that reads the pixels
  // around a word (e2e/theme.spec.ts) cannot hold it: the pairs are worked out here.
  const channels = (colour) => [1, 3, 5].map((at) => Number.parseInt(colour.slice(at, at + 2), 16));
  const light = (colour) => {
    const [red, green, blue] = channels(colour).map((value) => (value / 255 <= 0.03928 ? value / 255 / 12.92 : ((value / 255 + 0.055) / 1.055) ** 2.4));
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  };
  const ratio = (a, b) => (Math.max(light(a), light(b)) + 0.05) / (Math.min(light(a), light(b)) + 0.05);
  const WORDS = [
    ...Object.entries(DRAWN.band).map(([colour, band]) => [`the name on the ${colour} band`, DRAWN.name, band]),
    ['Unique or Common on the text sheet', DRAWN.kind, DRAWN.parchment],
    ['the text on its sheet', OURS.ink, DRAWN.parchment],
    ['the small line and the line in italics on the sheet', OURS.inkSoft, DRAWN.parchment],
    ['a number on a cost board', DRAWN.costDigit, DRAWN.plank],
    ['the words of a symbol in their box', '#ffffff', DRAWN.plank],
    ['the points on the coin', DRAWN.coinDigit, DRAWN.coin],
    ['the pairing on the signpost', DRAWN.postLetters, DRAWN.post],
    ['the pairing on the banner', DRAWN.bannerLetters, DRAWN.banner],
    // Where the picture is not shown: its words on the card's tint.
    ...Object.entries(TINT).flatMap(([colour, tint]) => [
      [`what the picture shows, on the ${colour} tint`, OURS.ink, tint],
      [`"Picture not shown" on the ${colour} tint`, OURS.inkSoft, tint],
    ]),
  ];
  for (const [what, ink, ground] of WORDS) assert.ok(ratio(ink, ground) >= 4.5, `${what}: ${ink} on ${ground} is ${ratio(ink, ground).toFixed(2)}:1`);
  assert.ok(ratio(DRAWN.marks, DRAWN.lobe) >= 3, `the copy marks on their root: ${ratio(DRAWN.marks, DRAWN.lobe).toFixed(2)}:1`);
  // The print's own green band and root would not hold them, which is why the drawn ones differ (spec.ts).
  assert.ok(ratio(PRINT.name, PRINT.band.green) < 4.5 && ratio(PRINT.marks, PRINT.lobe) < 3);
  // The style sheet takes each colour from those numbers.
  for (const colour of [...Object.values(DRAWN.band), DRAWN.parchment, DRAWN.plank, DRAWN.coin, DRAWN.post, DRAWN.banner, DRAWN.lobe, OURS.ink, OURS.inkSoft]) assert.ok(frameCss().includes(colour), `${STYLE_SHEET} has no ${colour}`);
});

test('what is printed on the 48 is the record printed:pull wrote: a record for each critter and construction of the base game, each with its page and the day it was read, and no picture', () => {
  assert.equal(printed.written, createHash('sha256').update(JSON.stringify(printed.cards)).digest('hex'), 'data/printed.json was changed by hand: run "npm run printed:pull" with the reading');
  assert.deepEqual(printed.cards.map((card) => card.id).sort(), framed.map((card) => card.id).sort(), 'a record for each of the 48, and for no other entry');
  assert.deepEqual(printed.sums, { cards: 48, copies: 128 });
  assert.equal(printed.cards.reduce((sum, card) => sum + card.copies, 0), printed.sums.copies, 'the cards of the base deck, counted from the marks');
  const byId = new Map(framed.map((card) => [card.id, card]));
  const names = new Set(printed.cards.map((card) => card.name));
  for (const card of printed.cards) {
    const mine = byId.get(card.id);
    assert.equal(card.type, mine.kind, card.id);
    // The name on the card is the entry's, or one the entry gives as another name (Husband, Wife).
    const plain = (name) => name.toLowerCase().replace(/[^a-z0-9]/g, '');
    assert.ok([mine.name, ...(mine.aka ?? '').split(/,\s*/)].some((name) => plain(name) === plain(card.name)), `${card.id}: "${card.name}" is no name of the entry`);
    assert.ok(['tan', 'green', 'red', 'blue', 'purple'].includes(card.colour), `${card.id}: colour`);
    assert.equal(card.line, `${card.unique ? 'UNIQUE' : 'COMMON'} ${card.type.toUpperCase()}`, card.id);
    // The Fool is worth less than nothing.
    assert.ok(Number.isInteger(card.points) && card.points >= -2 && Number.isInteger(card.copies) && card.copies >= 1, `${card.id}: points and copies`);
    for (const [resource, count] of Object.entries(card.cost)) assert.ok(RESOURCES.includes(resource) && Number.isInteger(count) && count > 0, `${card.id}: cost ${resource}`);
    // The pairing names a printed card of the other kind, or says "Any".
    for (const name of card.pairing.split(' / ')) assert.ok(name === 'Any' || (names.has(name) && printed.cards.find((other) => other.name === name).type !== card.type), `${card.id}: pairing "${name}"`);
    // Where it was read: the card's own page, and the day. A page's address, never a picture's.
    assert.match(card.page, /^https:\/\/rules\.dized\.com\/game\/[\w-]+\/[\w-]+\/[a-z0-9-]+$/, `${card.id}: its page`);
    assert.ok(card.read >= printed.read.first && card.read <= printed.read.last && /^\d{4}-\d\d-\d\d$/.test(card.read), `${card.id}: the day it was read`);
    assert.ok(card.shows.length > 20, `${card.id}: what its picture shows`);
  }
  assert.equal(new Set(printed.cards.map((card) => card.page)).size, 48, 'a page for each card');
  // No picture is in the record and no address of one: the only addresses are the 48 pages.
  const file = text('data/printed.json');
  assert.doesNotMatch(file, /\.(?:webp|png|jpe?g|gif|avif|svg|bmp)\b/i, 'data/printed.json names a picture file');
  assert.equal(file.split('https://').length - 1, 48, 'an address beside the pages');
  // The details of an opened card say where the frame's values were read, with the day.
  assert.match(game.texts.en['frame.read'], /\{day\}/);
});

/** Every file below a folder of the repository, as paths from its root. */
function walk(folder) {
  const found = [];
  for (const item of readdirSync(path.join(root, folder), { withFileTypes: true })) {
    const at = `${folder}/${item.name}`;
    if (item.isDirectory()) found.push(...walk(at));
    else found.push(at);
  }
  return found;
}

/**
 * The ways a sentence makes the rules site the publisher's. Dized (rules.dized.com) is a site of its
 * own: a reader who is told otherwise takes the 48 records for the publisher's word, and the art's
 * source for a page of the publisher's. Read with every run of white space as one space, so a
 * sentence that wraps is read whole.
 */
const THE_PUBLISHERS = [
  /publisher(?:'|\\'|\u2019)?s?(?: own)? rules site/i,
  /\b(?:its|their) (?:own )?rules site/i,
  /publisher(?:'|\\'|\u2019)s(?: own)? (?:site )?(?:Dized|rules\.dized\.com)/i,
  /(?:Dized|rules\.dized\.com)[`)]*,? (?:the|a) (?:publisher|Tabletop Tycoon|Tycoon Games|Starling Games)(?:'|\\'|\u2019)s/i,
  /(?:Tabletop Tycoon|Tycoon Games|Starling Games)(?:, Inc\.)?(?:'|\\'|\u2019)s? (?:own )?rules site/i,
  /official[ ]rules[ ]site/i,
];

test('the rules site is named as it names itself, Dized, and no file calls it the publisher\'s: the 48 records say they were read from Dized card pages', () => {
  const kit = new Set(Object.keys(readJson('kit.json').files));
  const files = ['README.md', 'CLAUDE.md', 'NOTICE', ...walk('src/game'), ...walk('data'), ...walk('docs/rulings'), ...walk('test'), ...walk('e2e'), ...walk('public')]
    .filter((file) => !kit.has(file) && /\.(md|json|tsv|ts|tsx|mjs|css|svg|txt)$|^NOTICE$/.test(file));
  assert.ok(files.includes('src/game/config.ts') && files.includes('data/printed.json') && files.includes('src/game/frame.css'), 'the files that are read');
  for (const file of files) {
    const plain = text(file).replace(/\s+/g, ' ');
    for (const wording of THE_PUBLISHERS) {
      const found = wording.exec(plain);
      assert.equal(found, null, `${file} calls the rules site the publisher's: "${plain.slice(Math.max(0, (found?.index ?? 0) - 40), (found?.index ?? 0) + 60)}"`);
    }
  }
  // The record: what each record is, and where the 48 were read.
  assert.match(printed.note, /Each record is one Dized card page, a page of the rules site Dized, which is not the publisher's/);
  assert.equal(printed.source, 'Dized card pages of Everdell: the rules site Dized, rules.dized.com');
  // What a visitor is told names the site: under an opened card, on the link to the card's page, and
  // in the note on what is missing.
  for (const key of ['frame.read', 'frame.original.where', 'es.missing.frame']) assert.match(game.texts.en[key], /\bthe rules site Dized\b/, `${key} names the rules site`);
  // Whoever copies the repository, and whoever works on it next, reads whose site it is and on whose
  // word it was read: the rule for game data names it as an exception, the first of two (the other is
  // what card lists made by players agree on: test/players.test.mjs).
  const plain = (file) => text(file).replace(/\s+/g, ' ');
  assert.match(plain('NOTICE'), /the rules site Dized \(rules\.dized\.com\), which is a site of its own and not the publisher's \(data\/printed\.json names the page and the day\)/);
  assert.match(plain('README.md'), /the rules site Dized \(rules\.dized\.com\), with the page and the day\. Dized is a site of its own and not the publisher's: these 48 records are one of the two parts of the data that are not from a document of the publisher's, and they are read there on the owner's word \(ruled by the site's owner, 5 Dec 2026\)\./);
  assert.match(plain('CLAUDE.md'), /Game data comes from the publisher's own material only, with two exceptions on the owner's word \(ruled by the site's owner, 5 Dec 2026\)\. The first: what is printed on the 48 base cards and the publisher's lists leave out is read from each card's page on the rules site Dized \(`rules\.dized\.com`\)\. Dized is a site of its own, not the publisher's/);
});

test('a printed text is taken apart whole: the small line, the signs above it, and every symbol as a drawing or as the words listed here', () => {
  // A symbol the frame has no drawing for stands as the record's words in a small box. The four, and why:
  const IN_WORDS = {
    'green Production symbol': 'the type symbol is white, for the gem; on the text sheet it would not show',
    'purple Prosperity symbol': 'the same',
    'symbol: a card with an arrow pointing down': 'the set of signs has no drawing of it',
    'the same symbol with a padlock and the word RANGER': 'the same',
  };
  const inWords = new Set();
  for (const card of printed.cards) {
    const { small, lead, main } = splitPrinted(card.text);
    // The record's marks for the small line are no words of the card.
    for (const part of [small ?? '', main]) assert.doesNotMatch(part, /\(small italic line\)|\(main text\)/, `${card.id}: a mark of the record in the text`);
    assert.ok(main.length > 0, `${card.id}: no text`);
    if (small !== null) assert.ok(small.length > 0 && !small.includes('['), `${card.id}: the small line is words`);
    if (lead && 'second' in lead) assert.match(lead.second, /^worker space, marked with a padlock and the word [A-Z]+$/, `${card.id}: the second worker space`);
    for (const piece of [...pieces(small ?? ''), ...pieces(main)]) {
      if (!('token' in piece)) {
        assert.doesNotMatch(piece.words, /[[\]]/, `${card.id}: a bracket left in "${piece.words}"`);
        continue;
      }
      const drawn = RESOURCES.includes(piece.token) || ['any resource', 'card'].includes(piece.token) || /^point token(?: \d+)?$/.test(piece.token) || piece.token.startsWith('worker space');
      if (!drawn) inWords.add(piece.token);
    }
  }
  assert.deepEqual([...inWords].sort(), Object.keys(IN_WORDS).sort(), 'a symbol in words that is not on the list: decide whether the frame draws it');
  // The words in the box are a symbol's name, a few words: a sentence there reads as words of the card.
  // Where the record describes a symbol in a sentence, the frame shows a text of the site in its place
  // (SHORT_FOR), made of words the record has for that symbol, and the record's words stay what a
  // screen reader is told. "The same symbol" is the one named before it.
  const MOST = 36;
  const wordsOf = (line) => line.toLowerCase().match(/[a-z]+/g);
  const before = 'symbol: a card with an arrow pointing down';
  for (const token of inWords) {
    const key = SHORT_FOR[token];
    const shown = key ? game.texts.en[key] : token;
    assert.ok(typeof shown === 'string' && shown.length > 0 && shown.length <= MOST, `[${token}] stands in the frame as "${shown}": more than ${MOST} characters, or no text`);
    if (!key) continue;
    const has = new Set([...wordsOf(token), ...(token.startsWith('the same symbol') ? wordsOf(before) : [])]);
    for (const word of wordsOf(shown)) assert.ok(has.has(word), `"${shown}" for [${token}]: the record does not say "${word}" of that symbol`);
  }
  for (const token of Object.keys(SHORT_FOR)) assert.ok(inWords.has(token), `SHORT_FOR names [${token}], which no printed text has as a symbol in words`);
  // The record keeps the reading's words.
  assert.ok(printed.cards.some((card) => card.text.includes(`[${before}]`)), 'data/printed.json has the symbol as it was read');
  // Two cards have a small line and worker spaces between it and the text, with no mark for the text.
  assert.deepEqual(splitPrinted('(small italic line) Stays. [worker space] [worker space, marked with a padlock and the word MONK] Give 2.'), {
    small: 'Stays.',
    lead: { worker: true, second: 'worker space, marked with a padlock and the word MONK' },
    main: 'Give 2.',
  });
  assert.deepEqual(splitPrinted('(small italic line) May share. (main text) [point token 3] if paired.'), { small: 'May share.', lead: { points: 3 }, main: 'if paired.' });
  assert.deepEqual(splitPrinted('Draw 2 [card].'), { small: null, lead: null, main: 'Draw 2 [card].' });
});

test('the words of what a picture shows: one short line for each of the 48, shown where the picture is not', () => {
  assert.deepEqual(Object.keys(words.cards).sort(), framed.map((card) => card.id).sort());
  for (const [id, line] of Object.entries(words.cards)) {
    assert.ok(typeof line === 'string' && line.length >= 20 && line.length <= 140, `${id}: "${line}"`);
    assert.doesNotMatch(line, /\n|https?:/, id);
  }
  assert.ok(game.texts.en['frame.picture.off'].length > 0);
});

test('a forest location is named by what it gives, and its board shows that in signs where the whole text is gains', () => {
  // No document of the publisher names a forest location: the import names each by the kind's words and
  // what it gives (transform.ts), so that a heading, an address and "previous" and "next" tell them apart.
  for (const card of boards) {
    assert.equal(card.name, forestName(card.text), `${card.id}: its name is not the one the import writes: pull the data again`);
    assert.ok(card.name.startsWith(`${KIND_WORDS}: `) && card.name.length <= 80, `${card.id}: "${card.name}"`);
    const { signs, label } = givesOf(card.text);
    assert.ok(label.length > 0, card.id);
    // Signs only where they say all of it: every sign is an icon of the config, and no way is empty.
    for (const way of signs ?? []) {
      assert.ok(way.length > 0, card.id);
      for (const item of way) assert.ok(game.icons[item.what] && item.n >= 1, `${card.id}: ${item.n} ${item.what}`);
    }
    assert.ok(signs === null || signs.length <= 2, `${card.id}: more than two ways`);
    assert.ok(isFramed(card), `${card.id}: a forest location of a box that place.ts does not know: its list would keep the lower place`);
  }
  assert.deepEqual(givesOf('Gain 2 twigs and 1 resin.'), { signs: [[{ n: 2, what: 'twig' }, { n: 1, what: 'resin' }]], label: '2 twigs and 1 resin' });
  assert.deepEqual(givesOf('Gain either 2 berries or 1 pebble.').label, '2 berries or 1 pebble');
  assert.equal(givesOf('Copy any Basic location (as if you were there). Draw 1 card from the main deck.').signs, null);
  assert.equal(forestName('Copy any Basic location (as if you were there). Draw 1 card from the main deck.'), 'Forest location: copy any Basic location');
  // In the game of the 48 the names stay apart, so that an address leads to one board.
  const mine = boards.filter((card) => card.game === 'everdell').map((card) => card.name);
  assert.equal(mine.length, 22);
});

/**
 * The game, the boxes and the kinds of an address as the kit reads them, and the entries those three
 * leave in its list. The address is read the way the page reads it: with what the data holds, which
 * the kit's script hands to its store (src/kit/main.tsx).
 */
const PLACE_FILTERS = ['game', 'box', 'kind'].map((id) => game.filters.find((filter) => filter.id === id));
const KNOWN = sectionFacts(game, cards);
function listOf(query) {
  const view = parseView(game, query, (section) => KNOWN[section]);
  return { kinds: view.chips.kind ?? [], entries: cards.filter((card) => PLACE_FILTERS.every((filter) => passes(card, filter, view))) };
}
/** Whether the list of an address has the taller place by its entries: it holds one of the 48, or it holds forest locations and names no other kind. */
function held(query) {
  const { kinds, entries } = listOf(query);
  return entries.some((card) => isFramed(card) && card.kind !== BOARD_KIND) || (kinds.length > 0 && kinds.every((kind) => kind === BOARD_KIND) && entries.some(isFramed));
}

test('a list that can hold one of the 48, and a list of forest locations alone, give every card the taller place; a box whose only such entries are a few forest locations keeps the lower one', () => {
  // The boxes and kinds of place.ts are the ones the data has: the 48 and every forest location.
  const have = {};
  for (const card of cards.filter(isFramed)) (have[card.box] ??= new Set()).add(card.kind);
  assert.deepEqual(Object.fromEntries(Object.entries(have).map(([box, kinds]) => [box, [...kinds].sort()])), Object.fromEntries(Object.entries(FRAMED).map(([box, kinds]) => [box, [...kinds].sort()])), 'FRAMED of place.ts and the entries');
  assert.equal(framed.length, 48);
  assert.equal(cards.filter((card) => card.kind === 'forest' && !isFramed(card)).length, 0);
  // Read from the address a list has: the game, the boxes and the kinds. A search and the other filters change nothing.
  const tall = [
    '',
    '?game=everdell',
    '?game=everdell&box=base',
    '?game=everdell,duo,emerland',
    '?game=everdell&box=base&kind=critter',
    '?game=everdell&box=base,pearlbrook',
    '?game=everdell&kind=forest',
    '?game=everdell&box=base&kind=forest',
    '?game=everdell&box=pearlbrook&kind=forest',
    '?game=everdell&box=bellfaire,newleaf&kind=forest',
    '?game=everdell&box=base&find=farm&trait=open&sort=name',
    '?find=farm',
  ];
  const low = [
    '?game=duo',
    '?game=emerland',
    '?game=everdell&box=spirecrest',
    '?game=everdell&box=base&kind=special-event,basic-event',
    '?game=everdell&box=bellfaire&kind=critter',
    '?game=everdell&box=mistwood,promo',
    '?game=duo&find=farm',
    // A box whose only tall entries would be its few forest locations, alone or with others like it.
    '?game=everdell&box=pearlbrook',
    '?game=everdell&box=bellfaire',
    '?game=everdell&box=newleaf',
    '?game=everdell&box=pearlbrook,bellfaire,newleaf,spirecrest',
    '?game=everdell&box=pearlbrook&find=ferry',
    // Forest locations with another kind beside them, where the list holds none of the 48.
    '?game=everdell&box=base&kind=special-event,forest',
    '?game=everdell&box=spirecrest&kind=forest',
  ];
  for (const query of tall) assert.equal(tallList(query), true, `"${query}" has the taller place`);
  for (const query of low) assert.equal(tallList(query), false, `"${query}" keeps the lower place`);
  // Checked against the entries: an address is tall exactly when its list holds one of the 48, or
  // holds forest locations and names no other kind.
  for (const query of [...tall, ...low]) assert.equal(tallList(query), held(query), `"${query}" against the entries`);
  // What the lower place saves, in entries: a box alone, with the forest locations it has. Each of
  // them is a few boards among entries of words, and none has one of the 48.
  const alone = Object.fromEntries(['pearlbrook', 'bellfaire', 'newleaf'].map((box) => [box, [cards.filter((card) => card.box === box).length, cards.filter((card) => card.box === box && card.kind === BOARD_KIND).length]]));
  assert.deepEqual(alone, { pearlbrook: [46, 4], bellfaire: [29, 4], newleaf: [74, 3] });
  assert.equal(BOARD_KIND, 'forest');
  // The taller place is the printed card's 1024 : 733 and the room for the credit; a narrow card gets a
  // little more. The lower one is the place of words on a sheet. Where no address is (here), the taller.
  assert.equal(game.grid.cardHeight, placeHeight);
  assert.equal(placeHeight(366), framedHeight(366));
  assert.equal(framedHeight(733), 1024 + 4 + 15);
  assert.equal(framedHeight(366), Math.ceil((366 * 1024) / 733) + 4 + 30);
  assert.deepEqual(FACE_RATIO.at(-1), [300, 1024 / 733]);
  // A wider card is never lower: the kit's test of the list's height walks every width from which a
  // card gets less, and each walk is the whole list once more.
  for (let width = 240; width < 800; width += 1) {
    assert.ok(framedHeight(width) > SHEET_HEIGHT, `${width} px`);
    assert.ok(framedHeight(width + 1) >= framedHeight(width), `a card of ${width + 1} px is lower than one of ${width} px`);
  }
  assert.deepEqual(gridTightWidths(game.grid, 'en'), [game.grid.minCardWidth]);
  assert.equal(SHEET_HEIGHT, 232);
});

test('the place of a list is read from its address as the kit reads it: a game, a box or a kind that the site does not have is no filter, and none of the 48 printed cards stands in the lower place whatever an address names', () => {
  // The kit drops a value of an address that the config does not have (parseView in
  // src/kit/core/url.ts), and a filter left without a value is no filter: the list is shown without
  // it. A rule for the place that took such a value for a box or a kind without printed cards would
  // give the lower place to a list that holds them, and each of them would be cut there at 232 px:
  // the upper part of its picture, and no name, no points, no text. The lists here are the kit's
  // own reading of each address (`listOf` above), not a second reading of the test's.
  assert.equal(PLACE_FILTERS.every((filter) => filter?.kind === 'chips'), true, 'the game, the box and the kind are chips filters of the config');
  const the48 = new Set(printed.cards.map((card) => card.id));
  assert.equal(the48.size, 48);
  const holdsPrinted = (query) => listOf(query).entries.some((card) => the48.has(card.id));
  // As a link brings them: a kind in other words, a capital, a stop or a bracket taken into the
  // link, a value of some other site, a parameter written twice (the first one is read), an empty one.
  const odd = [
    '?game=everdell&box=base&kind=event',
    '?game=everdell&box=bogus',
    '?game=everdell&box=base&kind=Critter',
    '?game=everdell&box=base&kind=critter.',
    '?game=everdell&box=base)',
    '?game=everdell&box=Base',
    '?game=bogus',
    '?game=Everdell&box=base',
    '?game=everdell&box=base&kind=bogus&kind=special-event',
    '?game=everdell&box=base&kind=',
    '?game=everdell&box=base&kind=special+event',
    '?game=everdell&box=pearlbrook.&kind=event',
    '?box=bogus&kind=bogus',
    // A value of the config written with a capital is no value of it. Read without its case, each of
    // these would name a box, a kind or a game without printed cards, and the place would be the lower one.
    '?game=everdell&box=Pearlbrook',
    '?game=everdell&box=base&kind=Special-Event',
    '?game=Duo',
    '?game=Emerland&box=base',
  ];
  for (const query of odd) {
    assert.equal(holdsPrinted(query), true, `"${query}": the kit shows a list with printed cards in it`);
    assert.equal(tallList(query), true, `"${query}" shows printed cards and has the taller place`);
  }
  // An unknown value beside a known one is dropped, and the known one decides.
  assert.equal(tallList('?game=everdell&box=pearlbrook,bogus'), false);
  assert.equal(tallList('?game=everdell&box=base&kind=special-event,bogus'), false);
  assert.equal(tallList('?game=duo,bogus'), false);
  assert.equal(tallList('?game=everdell&box=pearlbrook&kind=forest,bogus'), true);
  assert.equal(tallList('?game=everdell&box=base&kind=critter%2Cbogus'), true);
  // The other way round: "Forest" is no kind, so the kit shows the whole box and not its forest
  // locations alone, and a box without printed cards keeps the lower place.
  assert.equal(holdsPrinted('?game=everdell&box=pearlbrook&kind=Forest'), false);
  assert.equal(tallList('?game=everdell&box=pearlbrook&kind=Forest'), false);

  // Addresses of the three, each built from one value of every list below: each value of the config
  // alone, some together, and unknown ones in every place, among them values of the config with a
  // capital whose place differs when they are read (`Duo`, `Pearlbrook`, `Special-Event`, `Forest`)
  // and ones whose place does not. The rule, held for each: a list with one of the 48 in it has the
  // taller place. And the place is the one of the address that the kit writes for what it read, and
  // the one that the entries give.
  const values = (id) => game.fields[id].values;
  const games = ['', ...values('game'), 'everdell,duo,emerland', 'bogus', 'Everdell', 'everdell,bogus', 'duo,bogus', 'bogus,emerland', 'Duo'];
  const boxes = ['', ...values('box'), 'bogus', 'Base', 'base,bogus', 'pearlbrook,bogus', 'base,pearlbrook', 'pearlbrook,bellfaire,newleaf', 'bogus,spirecrest', 'base)', 'duo,base', 'Pearlbrook'];
  const kinds = ['', ...values('kind'), 'event', 'Critter', 'critter,bogus', 'forest,bogus', 'forest.', 'special-event,forest', 'critter,forest', 'bogus,basic-event', 'construction,special-event', 'Special-Event', 'Forest'];
  let read = 0;
  let printedLists = 0;
  for (const g of games) {
    for (const b of boxes) {
      for (const k of kinds) {
        const query = `?${[g && `game=${g}`, b && `box=${b}`, k && `kind=${k}`].filter(Boolean).join('&')}`;
        read += 1;
        if (holdsPrinted(query)) {
          printedLists += 1;
          assert.equal(tallList(query), true, `"${query}": its list holds printed cards, which the lower place would cut`);
        }
        const written = viewQuery(game, parseView(game, query, (section) => KNOWN[section]));
        assert.equal(tallList(query), tallList(written === '' ? '' : `?${written.replace(/^\?/, '')}`), `"${query}" has the place of the address the kit writes for it ("${written}")`);
        assert.equal(tallList(query), held(query), `"${query}" against the entries`);
      }
    }
  }
  assert.equal(read, games.length * boxes.length * kinds.length);
  // Both kinds of list are among them, each many times.
  assert.ok(printedLists >= 400 && printedLists < read - 400, `${printedLists} of ${read} addresses show printed cards`);
});
