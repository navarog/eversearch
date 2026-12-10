// The entries of Everdell, Everdell Duo and Everdell Emerland as this site
// holds them: the counts the data repository's own tests hold the data to
// (data/expected-counts.json, from the publisher's component lists), where the
// data came from, what is known and what is not, and the links between entries.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { hasFile, loadCards, loadGame, readJson, root } from '../scripts/lib/game.mjs';
import { AI_ON } from '../src/game/ai-list.ts';
import { AI_ANY, AI_ON_CARDS, PRINTS_COPIES } from '../src/game/config.ts';
import { fetchedDays, fetchedWhen } from '../src/game/fetched.ts';
import { DOCUMENTS, LINK_NAMES, NAMES_TOKENS, OF_TOKENS, WITH_TOKENS } from '../src/game/generated.ts';
import { translatorOf } from '../src/game/speak.ts';
import { COLOUR_TOKENS, KIND_WORDS, cardToken } from '../src/game/relations.ts';
import { BOXES, GAMES, KINDS, NOT_NAMED, PLAIN_COLOURS, textTokens } from '../src/game/transform.ts';
import { cardSlugs } from '../src/kit/core/slugs.ts';

const game = await loadGame();
const cards = loadCards();
const want = readJson('data/expected-counts.json');
const provenance = readJson('data/everdell-data.json');
const sources = readJson('data/sources.json').assets;

const readText = (file) => readFileSync(path.join(root, file), 'utf8');
const byId = new Map(cards.map((card) => [card.id, card]));
const byToken = new Map(cards.map((card) => [cardToken(card.id), card]));
const count = (list, key) => list.reduce((tally, item) => ((tally[key(item)] = (tally[key(item)] ?? 0) + 1), tally), {});
/** Critters and constructions: the cards of a city. Only they have a card colour, known or not. */
const city = cards.filter((card) => card.colour !== undefined);
const promos = cards.filter((card) => card.kind === 'promo');
const other = cards.filter((card) => card.colour === undefined && card.kind !== 'promo');
const classTokens = [...COLOUR_TOKENS, ...KIND_WORDS.map(([token]) => token)];

test('there are three games, and every entry is in exactly one', () => {
  assert.deepEqual([...GAMES], ['everdell', 'duo', 'emerland']);
  assert.deepEqual(count(cards, (card) => card.game), { everdell: 451, duo: 80, emerland: 68 });
  assert.equal(cards.length, 599);
  assert.equal(city.length + other.length + promos.length, cards.length);
  for (const card of cards) {
    if (card.game !== 'everdell') assert.equal(card.box, card.game, `${card.id}: Duo and Emerland are one box each`);
    else assert.ok(!['duo', 'emerland'].includes(card.box), `${card.id}: a box of another game`);
  }
});

test('critters and constructions per box match the publisher\'s component lists', () => {
  const got = count(city, (card) => card.box);
  for (const [box, expected] of Object.entries(want.city)) assert.equal(got[box] ?? 0, expected.entries, `${box}: ${expected.source}`);
  assert.deepEqual(Object.keys(got).sort(), Object.keys(want.city).sort());
  assert.equal(city.filter((card) => card.game === 'everdell').length, want.originalLine.entries, want.originalLine.source);
  for (const [box, expected] of Object.entries(want.kinds)) {
    const inBox = city.filter((card) => card.box === box);
    assert.equal(inBox.filter((card) => card.kind === 'critter').length, expected.critter, `${box} critters: ${expected.source}`);
    assert.equal(inBox.filter((card) => card.kind === 'construction').length, expected.construction, `${box} constructions: ${expected.source}`);
  }
});

test('the cards in the deck add up where every card of a box has its number', () => {
  for (const [box, expected] of Object.entries(want.city)) {
    if (expected.cards === undefined) continue;
    const inBox = city.filter((card) => card.box === box);
    assert.ok(inBox.every((card) => card.copies !== undefined), `${box}: a card without its number`);
    assert.equal(inBox.reduce((sum, card) => sum + card.copies, 0), expected.cards, `${box}: ${expected.source}`);
  }
});

test('the other kinds of card match the publisher\'s component list, kind by kind and box by box', () => {
  for (const [kind, expected] of Object.entries(want.other)) {
    const ofKind = other.filter((card) => card.kind === kind);
    assert.equal(ofKind.length, expected.total, `${kind}: ${expected.source}`);
    assert.deepEqual(count(ofKind, (card) => card.box), expected.byBox, kind);
  }
  assert.deepEqual([...new Set(other.map((card) => card.kind))].sort(), Object.keys(want.other).sort());
  assert.ok(other.every((card) => card.game === 'everdell'), 'the lists of Duo and Emerland hold critters and constructions only');
});

test('the promo cards are all there, each marked as what it is', () => {
  assert.equal(promos.length, want.promos.entries, want.promos.source);
  assert.equal(promos.filter((card) => card.promo === 'art').length, want.promos.artCards);
  for (const card of promos) {
    assert.ok(['version', 'art', 'own'].includes(card.promo), card.id);
    assert.equal(card.promo === 'version', card.of !== undefined, `${card.id}: a version names its original, and nothing else does`);
    assert.equal(card.text, undefined, `${card.id}: the promo list gives no rules text`);
    assert.ok(card.origin, `${card.id}: where it was given out`);
  }
});

test('every kind and every box the site offers has entries, and the other way round', () => {
  assert.deepEqual([...new Set(cards.map((card) => card.kind))].sort(), [...KINDS].sort());
  assert.deepEqual([...new Set(cards.map((card) => card.box))].sort(), [...BOXES].sort());
});

test('the record of where the data came from fits the data', () => {
  assert.equal(provenance.repository, 'everdell-data');
  assert.match(provenance.commit, /^[0-9a-f]{40}$/);
  assert.ok(!Number.isNaN(Date.parse(provenance.committed)), 'the date of that commit');
  // The page says "as the publisher's documents stood on …": that is the day the documents were fetched,
  // which the data repository records per document, and never a day after the commit the data came from.
  const { first, last } = provenance.documentsFetched;
  assert.deepEqual(Object.keys(provenance.documentsFetched), ['first', 'last']);
  for (const day of [first, last]) assert.match(day, /^20\d\d-\d\d-\d\d$/, 'a day on which documents were fetched');
  assert.ok(first <= last, 'the earliest day is not after the latest');
  assert.ok(last <= provenance.committed.slice(0, 10), 'the documents were fetched before the data was committed');
  assert.equal(provenance.uncommittedChanges, false, 'the data was copied from a clean commit');
  for (const [file, sum] of Object.entries(provenance.files)) assert.match(sum, /^[0-9a-f]{64}$/, file);
  assert.deepEqual(provenance.entries, { city: city.length, other: other.length, promos: promos.length, all: cards.length });
});

test('the note names one day only when every document was fetched on that day', () => {
  // The data repository keeps a day per document. One day for all of them is true only when it is one.
  const documents = [{ id: 'a', fetched: '2026-12-03' }, { id: 'b', fetched: '2027-01-10' }, { id: 'c', fetched: '2026-12-03' }];
  assert.deepEqual(fetchedDays(documents), { first: '2026-12-03', last: '2027-01-10' });
  assert.deepEqual(fetchedDays([documents[0], documents[2]]), { first: '2026-12-03', last: '2026-12-03' });
  // As the page says it in English: its own translator writes the days and has the words around them.
  const t = translatorOf('en');
  assert.equal(fetchedWhen({ first: '2026-12-03', last: '2026-12-03' }, t), 'on 3 December 2026');
  assert.equal(fetchedWhen({ first: '2026-12-03', last: '2027-01-10' }, t), 'between 3 December 2026 and 10 January 2027');
  // A document without its day is not left out of the count in silence: the import stops.
  assert.throws(() => fetchedDays([...documents, { id: 'd' }]), /the source "d" does not name the day it was fetched/);
  assert.throws(() => fetchedDays([{ id: 'e', fetched: '3 December 2026' }]), /the source "e"/);
  assert.throws(() => fetchedDays([]), /the list of sources is empty/);
  // The sentence of the note takes those words whole, after "stood".
  assert.match(game.texts.en['es.missing.data'], /as the publisher's documents stood \{when\}\./);
});

// data/everdell-data.json is a copy too. With the data repository at hand (EVERDELL_DATA names its folder)
// the copy is read against the repository, at the commit the copy names.
const dataFolder = process.env.EVERDELL_DATA;
const needsData = { skip: dataFolder ? false : 'set EVERDELL_DATA to the folder of the data repository' };

test('with the data repository at hand: the record of where the data came from is what the recorded commit has', needsData, () => {
  const git = (...command) => execFileSync('git', ['-C', dataFolder, ...command], { maxBuffer: 256 * 1024 * 1024 });
  const show = (file) => git('show', `${provenance.commit}:${file}`);
  assert.equal(git('log', '-1', '--format=%cI', provenance.commit).toString().trim(), provenance.committed, 'the date of the commit');
  for (const [file, sum] of Object.entries(provenance.files)) {
    assert.equal(createHash('sha256').update(show(file)).digest('hex'), sum, `${file} at ${provenance.commit.slice(0, 7)}`);
  }
  assert.deepEqual(provenance.documentsFetched, fetchedDays(JSON.parse(show('sources.json')).sources), 'the days the documents were fetched');
  const cityFile = JSON.parse(show('data/cards.json'));
  const counted = { city: cityFile.cards.length, other: JSON.parse(show('data/other.json')).cards.length, promos: cityFile.promos.length };
  assert.deepEqual({ city: provenance.entries.city, other: provenance.entries.other, promos: provenance.entries.promos }, counted, 'the counts');
});

test('the entries, the counts and the generated lists are the files the import wrote: none was edited by hand', () => {
  // The import records the checksum of each file it writes. The data repository is not part of the site, so
  // the import cannot be run again here; but a value typed into an entry changes its file, and that shows.
  const sum = (file) => createHash('sha256').update(readFileSync(path.join(root, file), 'utf8').replace(/\r\n/g, '\n')).digest('hex');
  assert.deepEqual(Object.keys(provenance.written).sort(), ['data/cards.json', 'data/expected-counts.json', 'src/game/generated.ts']);
  for (const [file, written] of Object.entries(provenance.written)) {
    assert.equal(sum(file), written, `${file} is not what "npm run data:pull" wrote. Pull the data again; do not edit it.`);
  }
});

test('a name with marked letters keeps every letter in its id, its link token and its address', () => {
  // The data repository folds ö to o and ä to a: König Der Säfte is promo:konig-der-safte. A rule that
  // drops such letters gives promo:k-nig-der-s-fte, which is another id, and an id is for ever once the
  // site is public: a pull that brings it fails here.
  const card = cards.find((entry) => entry.name === 'König Der Säfte');
  assert.equal(card?.id, 'promo:konig-der-safte');
  assert.equal(cardToken(card.id), 'promo-konig-der-safte');
  assert.equal(cardSlugs(cards).get(card.id), 'konig-der-safte', 'its address is /card/konig-der-safte/');
  // And every id and every link token is plain: lower-case letters, digits, single hyphens.
  for (const entry of cards) assert.match(entry.id, /^[a-z]+(-[a-z]+)*:[a-z0-9]+(-[a-z0-9]+)*$/, entry.id);
  for (const token of Object.keys(LINK_NAMES)) assert.match(token, /^[a-z0-9]+(-[a-z0-9]+)*$/, token);
});

test('no private path found its way into the data files', () => {
  for (const file of ['data/everdell-data.json', 'data/cards.json', 'data/drawn.json', 'src/game/generated.ts', 'data/sources.json']) {
    const text = readFileSync(path.join(root, file), 'utf8');
    assert.doesNotMatch(text, /(^|["'\s(])\/(home|fast|Users|tmp|mnt|var)\//m, file);
  }
});

test('a printed field is either given or named as unknown, never both and never neither', () => {
  const problems = [];
  const says = (card, field) => (card.unknown ?? []).includes(field);
  for (const card of city) {
    if ((card.colour === 'unknown') !== says(card, 'colour')) problems.push(`${card.id}: colour`);
    if ((card.kind === 'city') !== says(card, 'kind')) problems.push(`${card.id}: kind`);
    if (card.points !== undefined && says(card, 'points')) problems.push(`${card.id}: points given and unknown`);
    if (card.cost !== undefined && says(card, 'cost')) problems.push(`${card.id}: cost given and unknown`);
    if (card.copies !== undefined && says(card, 'copies')) problems.push(`${card.id}: copies given and unknown`);
    if (card.pair !== undefined && says(card, 'pairing')) problems.push(`${card.id}: pairing given and unknown`);
    if (card.copies === undefined && !says(card, 'copies')) problems.push(`${card.id}: copies neither given nor unknown`);
    if (card.points === undefined && !says(card, 'points')) problems.push(`${card.id}: points neither given nor unknown`);
    if (card.cost === undefined && !says(card, 'cost')) problems.push(`${card.id}: cost neither given nor unknown`);
    if (!card.text) problems.push(`${card.id}: a critter or construction without its text`);
  }
  for (const card of other) {
    if (Boolean(card.text) === says(card, 'text')) problems.push(`${card.id}: text ${card.text ? 'given and' : 'neither given nor'} unknown`);
    for (const field of card.unknown ?? []) if (field !== 'text') problems.push(`${card.id}: "${field}" is a field of critters and constructions`);
  }
  for (const card of promos) if (card.unknown) problems.push(`${card.id}: the promo list has no printed fields to miss`);
  assert.deepEqual(problems, []);
});

test('what each official list leaves out is what the note on the site says it leaves out', () => {
  const unknown = (id, field) => city.filter((card) => card.game === id && (card.unknown ?? []).includes(field)).length;
  const all = (id) => city.filter((card) => card.game === id).length;
  // The Everdell Archive: no colour and no Unique or Common for any card; Duo's index the same, and no cost, points or pairing.
  for (const field of ['colour', 'rarity']) assert.equal(unknown('everdell', field), all('everdell'), `Everdell ${field}`);
  for (const field of ['colour', 'rarity', 'cost', 'points', 'pairing']) assert.equal(unknown('duo', field), all('duo'), `Duo ${field}`);
  // Emerland's index gives colour and points for every card, and neither the kind nor a cost.
  for (const field of ['kind', 'cost']) assert.equal(unknown('emerland', field), all('emerland'), `Emerland ${field}`);
  for (const field of ['colour', 'points', 'copies']) assert.equal(unknown('emerland', field), 0, `Emerland ${field}`);
  const emerland = city.filter((card) => card.game === 'emerland');
  assert.ok(emerland.every((card) => card.colour !== 'unknown' && card.points !== undefined && card.pointsUp !== undefined));
  assert.ok(city.filter((card) => card.game !== 'emerland').every((card) => card.pointsUp === undefined), 'two sides are Emerland\'s alone');
});

/**
 * Where the number of cards in the deck comes from when the entry's own document does not print it: the
 * rulebook and the PDF page that the site's note names, by box. In `base` that is the Farm alone.
 */
const COUNTED_BY = {
  duo: ['duo-rules', 2],
  legends: ['gilded', 5],
  rugwort: ['gilded', 5],
  'through-every-season': ['gilded', 5],
  'corrin-evertail': ['mistwood', 4],
  base: ['mistwood', 4],
};

test('a number of cards in the deck that the entry\'s own document does not print is said to go by a rulebook\'s count, with the page', () => {
  // An entry names one document as its source. Only the Emerland index prints, for each card, how many
  // of it there are. Every other number is one of each, because a rulebook counts as many cards of a box
  // as its list has entries, or it is the Farm's, which a rulebook names. Shown beside "Source: the Duo
  // card index" without a word, the number reads as a line of that index.
  const texts = game.texts.en;
  const numbered = cards.filter((card) => card.copies !== undefined);
  assert.equal(numbered.length, city.filter((card) => card.copies !== undefined).length, 'only critters and constructions have the number');
  assert.deepEqual([...PRINTS_COPIES], ['emerland-index']);
  const printed = numbered.filter((card) => PRINTS_COPIES.includes(card.doc));
  const counted = numbered.filter((card) => !PRINTS_COPIES.includes(card.doc));
  assert.deepEqual(printed.map((card) => card.id), city.filter((card) => card.game === 'emerland').map((card) => card.id), 'every card of Emerland, and no other');
  assert.ok(printed.some((card) => card.copies > 1), 'the index gives a number to each card: they are not all one');

  // The label beside such a number, in the details and on the page written at build time.
  assert.equal(texts['card.copies'], 'Cards in the deck');
  assert.equal(texts['card.copies.counted'], 'Cards in the deck, by a rulebook\'s count');
  assert.deepEqual([...new Set(counted.map((card) => card.game))].sort(), ['duo', 'everdell']);
  assert.equal(texts['field.copies'], 'Cards in the deck (Everdell and Everdell Duo: by a rulebook\'s count)');
  assert.ok(readText('src/game/CardFace.tsx').includes("t(PRINTS_COPIES.includes(card.doc) ? 'card.copies' : 'card.copies.counted')"), 'CardFace.tsx chooses the label by the entry\'s document');

  // One of each: the boxes whose every critter and construction has the number 1, and whose count of
  // cards in the publisher's list of contents is the count of their entries.
  const boxes = [...new Set(counted.map((card) => card.box))];
  const oneOfEach = boxes.filter((box) => city.filter((card) => card.box === box).every((card) => card.copies === 1));
  assert.deepEqual(oneOfEach.sort(), ['corrin-evertail', 'duo', 'legends', 'rugwort', 'through-every-season']);
  for (const box of oneOfEach) assert.equal(want.city[box].cards, want.city[box].entries, `${box}: ${want.city[box].source}`);
  assert.match(want.city.duo.source, /^Duo rulebook p\. 2: /);
  for (const box of ['legends', 'rugwort', 'through-every-season']) assert.match(want.city[box].source, /^Gilded Book p\. 5: /, box);
  // And one card that is in a box without numbers: the Farm of the base game, 8 by the Mistwood rulebook.
  const rest = counted.filter((card) => !oneOfEach.includes(card.box));
  assert.deepEqual(rest.map((card) => [card.id, card.copies]), [['base:farm', 8]]);
  assert.deepEqual(Object.keys(COUNTED_BY).sort(), [...oneOfEach, 'base'].sort());

  // The note on what is missing says it, for Everdell and for Duo, with the rulebook and its page.
  const everdell = texts['es.missing.everdell'];
  assert.ok(
    everdell.includes(
      ' The number that the other {counted} have is not printed in the Archive. For the Farm it is from the Mistwood rulebook, which names "the 8 original Farm cards" (PDF page 4). ' +
        'For the rest it is one of each, because a rulebook counts as many cards as the Archive has entries: of Corrin Evertail the Mistwood rulebook (PDF page 4), ' +
        'of Legends and More Legends, Rugwort and Through Every Season the list of contents in The Gilded Book (PDF page 5). ',
    ),
    everdell,
  );
  for (const box of oneOfEach.filter((id) => id !== 'duo')) assert.ok(everdell.includes(texts[`value.box.${box}`]), `the note names ${box}`);
  const duo = texts['es.missing.duo'];
  assert.ok(
    duo.endsWith(' The number of cards in the deck is not in the index: the Everdell Duo rulebook lists {cards} critter and construction cards (PDF page 2) and the index has {city} entries, so there is one of each.'),
    duo,
  );
  // The counts in those sentences are the page's own (Site.tsx): the entries with a number, and their cards.
  const page = readText('src/game/Site.tsx');
  assert.ok(page.includes('counted: own.filter((card) => card.copies !== undefined).length,'), 'Site.tsx counts the entries that have a number');
  assert.ok(page.includes('cards: own.reduce((sum, card) => sum + (card.copies ?? 0), 0),'), 'and the cards they make');
  // The README says the same, with the numbers of the entries.
  const readme = readText('README.md').replace(/\s+/g, ' ');
  const inBoxes = (...ids) => counted.filter((card) => ids.includes(card.box) && oneOfEach.includes(card.box)).length;
  for (const words of [
    `**The number of cards in the deck** for ${numbered.length} entries, and not always from the entry's own document: for the ${printed.length} cards of Emerland as its index prints it for each card; ` +
      `for the Farm of Everdell as the Mistwood rulebook names it ("the ${rest[0].copies} original Farm cards", PDF page 4); and for ${counted.length - rest.length} entries one of each, which no document prints for a card.`,
    `For those ${counted.length - rest.length} a rulebook counts as many cards as the list has entries: the Everdell Duo rulebook for its ${inBoxes('duo')} cards (PDF page 2), ` +
      `the Mistwood rulebook for the ${inBoxes('corrin-evertail')} of Corrin Evertail (PDF page 4), and the list of contents in The Gilded Book for the ${inBoxes('legends', 'rugwort', 'through-every-season')} of Legends and More Legends, Rugwort and Through Every Season (PDF page 5).`,
    'the site says so beside it ("Cards in the deck, by a rulebook\'s count")',
  ]) {
    assert.ok(readme.includes(words), `README.md, "What it shows of the games": ${words}`);
  }
});

test('with the data repository at hand: each number of cards in the deck goes by the document and the page the site names', needsData, () => {
  const show = (file) => execFileSync('git', ['-C', dataFolder, 'show', `${provenance.commit}:${file}`], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
  for (const card of JSON.parse(show('data/cards.json')).cards) {
    const mine = byId.get(card.id);
    assert.equal(mine.copies, card.copies.value ?? undefined, card.id);
    if (card.copies.value === null) continue;
    const { doc, page } = card.copies.source;
    // Printed with the card in the entry's own document, or counted by a rulebook: never said the other way.
    assert.equal(doc === card.source.doc, PRINTS_COPIES.includes(mine.doc), `${card.id}: its number is from "${doc}", its entry from "${card.source.doc}"`);
    if (doc !== card.source.doc) assert.deepEqual([doc, page], COUNTED_BY[card.box], `${card.id}: ${card.copies.basis}`);
  }
});

test('a card\'s `picture` is the art of its own printed card: only a critter or a construction of the base game has the field, and no picture that a model made is ever in it', () => {
  // One field holds it, and the entries it is in are the ones drawn in the printed card's frame
  // (test/cards.test.mjs has the 48, test/art.test.mjs what the picture is and what is said under it).
  const pictures = Object.entries(game.fields).filter(([, def]) => def.kind === 'picture').map(([name]) => name);
  assert.deepEqual(pictures, ['picture']);
  for (const card of cards) {
    if (card.picture === undefined) continue;
    assert.ok(card.game === 'everdell' && card.box === 'base' && ['critter', 'construction'].includes(card.kind), `${card.id} has a picture`);
  }
  // A picture that a model made for an entry beyond the base game is no value of the data: it stands
  // in a list of its own, which a script writes (data/ai.json; test/ai.test.mjs holds which entries
  // show one). So the field names the printed card's art and nothing else, and its switch takes
  // exactly that.
  for (const card of cards) {
    if (AI_ON[card.id] === undefined) continue;
    assert.equal(card.picture, undefined, `${card.id} shows a picture a model made and has the field of the printed card's art`);
  }
  for (const card of cards) assert.ok(card.picture === undefined || !hasFile(`public/ai/${card.picture}`), `${card.id}: its picture is a file of public/ai/`);
});

test('every entry cites a document of the publisher, and a page that document has', () => {
  for (const card of cards) {
    const doc = DOCUMENTS[card.doc];
    assert.ok(doc, `${card.id}: document "${card.doc}"`);
    if (doc.pages === null) assert.equal(card.page, undefined, `${card.id}: a web page has no page numbers`);
    else assert.ok(Number.isInteger(card.page) && card.page >= 1 && card.page <= doc.pages, `${card.id}: page ${card.page} of ${doc.pages}`);
  }
  const expected = { everdell: ['archive', 'promo-page'], duo: ['duo-index'], emerland: ['emerland-index'] };
  for (const card of cards) assert.ok(expected[card.game].includes(card.doc), `${card.id}: ${card.doc}`);
  for (const [id, doc] of Object.entries(DOCUMENTS)) {
    assert.match(doc.url, /^https:\/\/(cdn\.shopify\.com\/s\/files\/1\/0559\/8245\/6947\/files\/|tycoongames\.com\/)/, `${id}: the publisher's own address`);
    assert.ok(doc.title, id);
  }
  // The rulebooks the notes on the page quote.
  for (const id of ['gilded', 'duo-rules', 'emerland-rules']) assert.ok(DOCUMENTS[id], id);
});

test('the texts carry the site\'s icon tokens and nothing of the data\'s own notation', () => {
  for (const card of cards) {
    for (const field of ['text', 'foil', 'note']) {
      const text = card[field];
      if (text === undefined) continue;
      assert.doesNotMatch(text, /[{}]/, `${card.id}.${field}`);
      for (const token of textTokens(text)) assert.ok(game.icons[token], `${card.id}.${field}: [${token}]`);
    }
  }
});

test('links never cross from one game into another', () => {
  for (const card of cards) {
    for (const token of [...(card.with ?? []), ...(card.names ?? []), ...(card.of ? [card.of] : [])]) {
      if (classTokens.includes(token)) continue;
      const target = byToken.get(token);
      assert.ok(target, `${card.id}: "${token}" is no entry`);
      assert.equal(target.game, card.game, `${card.id} (${card.game}) is linked to ${target.id} (${target.game})`);
      assert.notEqual(target.id, card.id, `${card.id} is linked to itself`);
    }
  }
});

test('"works with" goes both ways, and holds all that an entry names and is a version of', () => {
  for (const card of cards) {
    const own = cardToken(card.id);
    const set = new Set(card.with ?? []);
    for (const token of card.names ?? []) assert.ok(set.has(token), `${card.id}: names ${token} and does not work with it`);
    if (card.of) assert.ok(set.has(card.of), `${card.id}: a version of ${card.of}`);
    for (const token of set) {
      if (classTokens.includes(token)) continue;
      assert.ok((byToken.get(token).with ?? []).includes(own), `${card.id} works with ${token}, but not the other way round`);
    }
  }
});

test('the pairings of the official text are links: Fool and Fairgrounds, and the cards the texts name', () => {
  const linked = (id) => byId.get(id).with ?? [];
  assert.equal(byId.get('base:fool').pair, 'Fairgrounds');
  assert.equal(byId.get('base:fairgrounds').pair, 'Fool');
  assert.ok(linked('base:fool').includes('base-fairgrounds'));
  assert.ok(linked('base:fairgrounds').includes('base-fool'));
  // A pairing with a kind of card ("any Critter") is a link to the kind.
  assert.equal(byId.get('base:ever-tree').pair, 'any Critter');
  assert.ok(linked('base:ever-tree').includes('kind-critter'));
  // Texts that name cards: the Harvester (called Husband in the text) and the Gatherer, both with the Farm.
  assert.deepEqual(byId.get('base:harvester').names, ['base-farm', 'base-gatherer']);
  assert.ok(linked('base:gatherer').includes('base-harvester'));
  assert.ok(linked('base:farm').includes('base-harvester'));
  // Everdell Duo has a Harvester of its own, with another text: it names a colour and no card of Everdell.
  assert.deepEqual(byId.get('duo:harvester').with, ['colour-production']);
  assert.ok(!linked('base:farm').some((token) => token.startsWith('duo-')));
});

/** All of an entry's rules text, as the links are read from it. */
const wholeText = (card) => [card.text ?? '', card.foil ?? ''].join('\n');

test('"works with" a kind or a colour holds every entry whose text names it, and no other', () => {
  // The page says "Showing the entries whose text names …". So every text is read again here for the words
  // themselves, wherever they stand, and not by the rule the import reads them with. A word in a place that
  // rule does not know fails this test until someone has decided what it means there.
  const kinds = {
    'kind-critter': /\bcritters?\b/i,
    'kind-construction': /\bconstructions?\b/i,
    'kind-event': /\bEvents?\b/,
    'kind-forest': /\bForests?\b/,
  };
  const word = (words) => new RegExp(`(?<![A-Za-z])(?:${words})s?(?![A-Za-z])`, 'i');
  // The original line and Duo print card types, each of one colour: a text names the cards by either word.
  const types = { traveler: 'tan', production: 'green', destination: 'red', governance: 'blue', prosperity: 'purple' };
  const typed = Object.fromEntries(Object.entries(types).map(([type, colour]) => [`colour-${type}`, word(`${type}|${colour}`)]));
  // The places where one of those words names no card type, each with the reason. All are still in a text.
  const noCardType = [
    [/during Production/g, 'the Production of a season, when the green cards activate: an event of the game, not a card'],
    [/activate Production for/g, 'that event again (Sundial)'],
    [/River Destinations?/g, 'a river destination of Pearlbrook: a place on the river, and a kind of its own here'],
    [/even if the Destination is occupied/g, 'the River Destination of the words just before (Ferry)'],
    [/a non-green card color/g, 'every colour but green, and so none (Scurrble Stadium)'],
    [/7 green, 4 blue, 4 red, 0 tan, and 0 purple/g, 'an example of counting, no kind of card (Bellsong City)'],
  ];
  // Emerland prints no card types and names a colour alone.
  const plain = Object.fromEntries(['tan', 'green', 'red', 'blue', 'purple', 'orange'].map((colour) => [`colour-${colour}`, word(colour)]));
  assert.deepEqual([...Object.keys(typed), ...Object.keys(plain), ...Object.keys(kinds)], classTokens, 'every class token is looked for');
  assert.deepEqual([...PLAIN_COLOURS], ['emerland']);
  const met = new Set();
  for (const card of cards) {
    const text = wholeText(card);
    const alone = PLAIN_COLOURS.includes(card.game);
    let rest = text;
    if (!alone) {
      for (const [phrase, reason] of noCardType) {
        rest = rest.replace(phrase, (found) => {
          met.add(reason);
          return '.'.repeat(found.length);
        });
      }
    }
    const colours = alone ? plain : typed;
    const expected = [...Object.keys(kinds).filter((token) => kinds[token].test(text)), ...Object.keys(colours).filter((token) => colours[token].test(rest))];
    const got = (card.names ?? []).filter((token) => classTokens.includes(token));
    assert.deepEqual([...got].sort(), expected.sort(), `${card.id}: "${text}"`);
    for (const token of got) assert.ok(card.with.includes(token), `${card.id} works with ${token}`);
  }
  assert.deepEqual([...met].sort(), noCardType.map(([, reason]) => reason).sort(), 'every exception is still met in a text');
});

test('a card type named without its colour is a link too: Toads, Carnival, Foxes, Snagged, Infestation', () => {
  const naming = (of, token) => cards.filter((card) => card.game === of && (card.with ?? []).includes(token)).map((card) => card.name);
  const names = (id) => byId.get(id).names ?? [];
  assert.match(byId.get('player-power:toads').text, /^Whenever you play a Production card, you may discard 1 card and then activate the Production card again/);
  assert.ok(names('player-power:toads').includes('colour-production'));
  assert.match(byId.get('extra-extra:carnival').text, /draw 1 card for every Production card in your city/);
  assert.deepEqual(names('extra-extra:carnival'), ['colour-production']);
  assert.match(byId.get('player-power:foxes').text, /including Destination cards/);
  assert.ok(names('player-power:foxes').includes('colour-destination'));
  assert.match(byId.get('nightweave-plan:snagged').text, /^Open Destination cards/);
  assert.deepEqual(names('nightweave-plan:snagged'), ['colour-destination']);
  assert.match(byId.get('nightweave-plot:infestation').text, /^Place a Web token on all Destination card locations/);
  assert.deepEqual(names('nightweave-plot:infestation'), ['colour-destination']);
  for (const name of ['Toads', 'Carnival']) assert.ok(naming('everdell', 'colour-production').includes(name), `Green Production cards: ${name}`);
  for (const name of ['Foxes', 'Snagged', 'Infestation']) assert.ok(naming('everdell', 'colour-destination').includes(name), `Red Destination cards: ${name}`);
  // How long each list of the picker is, in the two games that print card types.
  const lengths = (of) => Object.fromEntries(['traveler', 'production', 'destination', 'governance', 'prosperity'].map((type) => [type, naming(of, `colour-${type}`).length]));
  assert.deepEqual(lengths('everdell'), { traveler: 17, production: 33, destination: 20, governance: 15, prosperity: 20 });
  assert.deepEqual(lengths('duo'), { traveler: 1, production: 6, destination: 3, governance: 1, prosperity: 1 });
  // The word alone is something else: the Farm activates "during Production", the Ferry copies a "River Destination".
  assert.match(byId.get('base:farm').text, /during Production/);
  assert.ok(!names('base:farm').includes('colour-production'));
  assert.match(byId.get('pearlbrook:ferry').text, /River Destination, even if the Destination is occupied/);
  assert.ok(!names('pearlbrook:ferry').includes('colour-destination'));
});

test('Emerland writes its kinds in lower case and its colours without a card type: both are links', () => {
  const naming = (of, token) => cards.filter((card) => card.game === of && (card.with ?? []).includes(token)).map((card) => card.name).sort();
  assert.deepEqual(naming('emerland', 'kind-construction'), ['Dancer', 'Elder', 'Maestro', 'River Explorer', 'Thatcher', 'Travel Center']);
  assert.deepEqual(naming('emerland', 'kind-critter'), ['Performer', 'Playwright', 'Travel Center', 'Waypoint']);
  assert.deepEqual(byId.get('emerland:thatcher').names, ['kind-construction']);
  assert.match(byId.get('emerland:thatcher').text, /After you play a construction/);
  assert.deepEqual(byId.get('emerland:canopy-stadium').names, ['colour-red']);
  assert.match(byId.get('emerland:canopy-stadium').text, /at least 3 red cards/);
  assert.deepEqual(naming('emerland', 'colour-green'), ['Chipchop', 'Drummer', 'Interpreter', 'River Wharf']);
  assert.deepEqual(naming('emerland', 'colour-tan'), ['Sacred Site', 'Vine Surfer']);
  assert.deepEqual(naming('emerland', 'colour-orange'), ['Statue']);
  const colour = (card) => (card.names ?? []).some((token) => token.startsWith('colour-'));
  assert.equal(cards.filter((card) => card.game === 'emerland' && colour(card)).length, 10);
  // Each game has its own way of naming a colour, and its own tokens.
  const plainTokens = classTokens.filter((token) => /^colour-(tan|green|red|blue|purple|orange)$/.test(token));
  assert.equal(plainTokens.length, 6);
  for (const card of cards) {
    for (const token of (card.with ?? []).filter((item) => item.startsWith('colour-'))) {
      assert.equal(plainTokens.includes(token), card.game === 'emerland', `${card.id}: ${token}`);
    }
  }
  // The data's own list of colours has two gaps in the other games: the text is read as well.
  assert.match(byId.get('duo:carnival').text, /1 green production card/);
  assert.deepEqual(byId.get('duo:carnival').names, ['colour-production']);
  assert.match(byId.get('weather:drought').text, /^Green Production cards do not activate/);
  assert.ok(byId.get('weather:drought').names.includes('colour-production'));
  assert.ok(naming('duo', 'colour-production').includes('Carnival'));
  // "A non-green card color" names every colour but green, and the example of Bellsong City no kind of card.
  assert.ok(!colour(byId.get('extra-extra:scurrble-stadium')));
  assert.ok(!colour(byId.get('discovery:bellsong-city')));
});

test('a seasonal Farm that says "This Farm" speaks of itself: it is a version of the Farm, and names nobody', () => {
  const summer = byId.get('through-every-season:summer-farm-ii');
  assert.match(summer.text, /This Farm does not take up a space/);
  assert.equal(summer.of, 'base-farm');
  assert.equal(summer.names, undefined);
  assert.deepEqual(summer.with, ['base-farm']);
  for (const card of cards) if (card.of) assert.ok(!(card.names ?? []).includes(card.of), `${card.id} names the card it is a version of`);
});

test('the sort orders the style sheet leaves out for a game are the ones that change nothing there', () => {
  // theme.css hides: points for Everdell and Duo, box for Duo and Emerland, name for Emerland. With one
  // kind, the order by kind is the order by name; the order by kind is the first of the menu, the one a
  // list has without a choice, so it is the order by name that is left out.
  const own = (id) => cards.filter((card) => card.game === id);
  const distinct = (id, field) => new Set(own(id).map((card) => card[field])).size;
  const withPoints = (id) => own(id).filter((card) => card.points !== undefined).length;
  assert.ok(withPoints('everdell') <= 1, 'Everdell: at most one entry has its points in the list');
  assert.equal(withPoints('duo'), 0);
  assert.equal(withPoints('emerland'), own('emerland').length, 'Emerland: every card has its points');
  assert.ok(distinct('everdell', 'box') > 1 && distinct('everdell', 'kind') > 1);
  assert.equal(distinct('duo', 'box'), 1);
  assert.ok(distinct('duo', 'kind') > 1);
  assert.equal(distinct('emerland', 'box'), 1);
  assert.equal(distinct('emerland', 'kind'), 1);
  const css = readFileSync(path.join(root, 'src/game/theme.css'), 'utf8');
  const hidden = [...css.matchAll(/:root\[data-game='([a-z]+)'\] \.kit-results__sort option\[value='([a-z]+)'\]/g)].map((match) => `${match[1]}:${match[2]}`);
  assert.deepEqual(hidden.sort(), ['duo:box', 'duo:points', 'emerland:box', 'emerland:name', 'everdell:points']);
  assert.equal(game.sorts[0].id, 'kind', 'the order of a list without a choice is never one that is left out');
  assert.ok(!hidden.some((rule) => rule.endsWith(`:${game.sorts[0].id}`)));
  // Everdell's promo cards are one box and one kind, the same entries: the style sheet offers the box.
  const promoKind = own('everdell').filter((card) => card.kind === 'promo').map((card) => card.id);
  const promoBox = own('everdell').filter((card) => card.box === 'promo').map((card) => card.id);
  assert.deepEqual(promoKind, promoBox);
});

test('names that mean something else in a text are not taken for a card', () => {
  for (const [id, reason] of Object.entries(NOT_NAMED)) {
    assert.ok(byId.get(id), `${id} is an entry`);
    assert.ok(reason.length > 10, `${id}: say why`);
    const token = cardToken(id);
    for (const card of cards) assert.ok(!(card.names ?? []).includes(token), `${card.id} names ${id}`);
  }
  // The longest name wins, and a card does not name itself (both seen in the real texts).
  assert.ok(!(byId.get('legends:bridge-of-the-sky').names ?? []).includes('pearlbrook-bridge'));
  assert.ok(!(byId.get('pearlbrook:pirate-ship').names ?? []).includes('pearlbrook-pirate'));
});

test('the lists of link tokens are the ones the entries use, with the entries\' names', () => {
  const used = (field) => new Set(cards.flatMap((card) => (Array.isArray(card[field]) ? card[field] : card[field] ? [card[field]] : [])));
  assert.deepEqual([...WITH_TOKENS].sort(), [...used('with')].sort());
  assert.deepEqual([...NAMES_TOKENS].sort(), [...used('names')].sort());
  assert.deepEqual([...OF_TOKENS].sort(), [...used('of')].sort());
  for (const [token, name] of Object.entries(LINK_NAMES)) assert.equal(byToken.get(token)?.name, name, token);
  for (const token of WITH_TOKENS) {
    assert.ok(classTokens.includes(token) || LINK_NAMES[token], `${token} has no name`);
    assert.ok(game.texts.en[`value.with.${token}`], `${token} has no label`);
  }
});

test('the details of an entry do not show its id, which is a key of the data file and printed on no card', () => {
  assert.equal(game.site.idShown, false, 'site.idShown in src/game/config.ts');
  // The kit's line for it ("Card {id}") is never drawn, so the site has no wording of its own for it.
  assert.equal(game.texts.en['card.number'], undefined, 'a text for a line that is not shown');
  // What an id looks like, so that it is clear why: the box or the kind, a colon, the name in lower case.
  for (const card of cards) assert.match(card.id, /^[a-z0-9-]+:[a-z0-9-]+$/, card.id);
});

test('every text the site\'s own parts ask for is in the table, and every one of the table is asked for', () => {
  const read = (file) => readFileSync(path.join(root, file), 'utf8');
  const code = ['src/game/Site.tsx', 'src/game/parts.tsx', 'src/game/CardFace.tsx', 'src/game/PrintedCard.tsx', 'src/game/fetched.ts'].map(read).join('\n');
  const table = Object.keys(game.texts.en);
  const own = table.filter((key) => /^(es|card)\./.test(key));
  // Every key the code writes out: 'es.with.label', 'card.pair.critter' …
  const asked = new Set([...code.matchAll(/'((?:es|card)\.[\w.-]+)'/g)].map((match) => match[1]));
  // … and the ones it builds from a value: t(`es.missing.${id}`).
  const patterns = [...code.matchAll(/`((?:es|card)\.[\w.-]*)\$\{/g)].map((match) => match[1]);
  const plural = (key) => table.includes(`${key}.one`) && table.includes(`${key}.other`);
  const missing = [...asked].filter((key) => !table.includes(key) && !plural(key));
  assert.deepEqual(missing, [], 'asked for and not in the table');
  const unused = own.filter(
    (key) => !asked.has(key) && !asked.has(key.replace(/\.(one|other)$/, '')) && !patterns.some((prefix) => key.startsWith(prefix)),
  );
  assert.deepEqual(unused, [], 'in the table and never asked for');
  assert.ok(asked.size > 40, `only ${asked.size} keys found: the pattern does not fit the code`);
});

test('the pictures the site ships are the symbols, what is on the record as made by a model, and the cards\' own art on its ground: public/ has no other folder of pictures', () => {
  // A picture of the page is a symbol (public/icons/) or a drawing of the page, and a model made both:
  // each is on its record and said on the page (test/pictures.test.mjs holds both). Or it is the art
  // of a printed card (public/art/), which nobody licensed: each such file is on the record with the
  // ground it is shown on (test/art.test.mjs). Or it is a picture that a model made for an entry
  // beyond the base game (public/ai/), on the record as a model's with the owner's ruling as its
  // permission (test/ai.test.mjs). An entry of kind "art" is one of the two, by its folder: the art
  // of a printed card with a licence, a permission or a model's name would be a picture that no rule
  // covers, and so would a model's picture on a ground.
  const made = (asset) => asset.file.startsWith('public/ai/');
  const art = sources.filter((asset) => asset.kind === 'art');
  assert.deepEqual(art.filter((asset) => !made(asset) && (asset.ground === undefined || asset.licence !== undefined || asset.permission !== undefined || asset.madeByModel !== undefined)).map((asset) => asset.file), []);
  assert.deepEqual(art.filter((asset) => made(asset) && (asset.ground !== undefined || asset.licence !== undefined || asset.permission === undefined || asset.madeByModel === undefined)).map((asset) => asset.file), []);
  assert.deepEqual(sources.filter((asset) => asset.ground !== undefined && !asset.file.startsWith('public/art/')).map((asset) => asset.file), []);
  assert.deepEqual(sources.filter((asset) => asset.file && made(asset) && asset.kind !== 'art').map((asset) => asset.file), []);
  // What public/ holds, by its entries: the pictures a model made for cards, the cards' art, the drawings, the fonts, the symbols, the link preview.
  const places = [...new Set(sources.flatMap((asset) => (asset.file ? [asset.file.split('/').slice(0, 2).join('/')] : [])))].sort();
  assert.deepEqual(places, [...(hasFile('public/ai') ? ['public/ai'] : []), ...(hasFile('public/art') ? ['public/art'] : []), 'public/drawn', 'public/fonts', 'public/icons', 'public/preview.jpg']);
  assert.equal(hasFile('public/ai'), AI_ANY, 'the folder is there while the list holds a picture, and not without one');
  assert.match(game.texts.en['credits.intro'], /The background and the ornaments are AI-made for this site and are not the game's art/);
  // While the site holds pictures a model made for cards, the page's first sentences say where they stand, and that they are not the game's art.
  assert.equal(/The pictures for cards beyond Everdell's base game stand there as well: an image model generated them for this site, and they are not the game's art\./.test(game.texts.en['credits.intro']), AI_ANY);
  // The note on what is missing says the same of the background, and of the pictures on cards while cards show them.
  assert.equal(
    game.texts.en['es.missing.drawn'],
    AI_ON_CARDS
      ? "The background, the ornaments and the pictures on some cards beyond Everdell's base game are AI-made for this site and are not the game's art; the credits page names them."
      : "The background and the ornaments are AI-made for this site and are not the game's art; the credits page names them.",
  );
});

// What holds for the site as a public one (the notice on every page, how visits are counted, from
// where it is published, the record of the publisher's documents) is in test/publish.test.mjs.
