// "Works with" and the pairings: the rules of src/game/relations.ts and of the
// text conversion in src/game/transform.ts, on small made-up entries where
// each rule shows by itself. The entries of the games themselves are checked
// in everdell.test.mjs.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cardToken, linkEntries, namedColours, namedKinds } from '../src/game/relations.ts';
import { siteText, textTokens } from '../src/game/transform.ts';

const entry = (id, name, text = '', more = {}) => ({ id, game: id.split(':')[0] === 'duo' ? 'duo' : 'everdell', name, text, ...more });
const links = (entries, options) => linkEntries(entries, options);
const of = (result, id) => result.get(id);

test('a card token is the id in the letters an address may hold', () => {
  assert.equal(cardToken('base:farm'), 'base-farm');
  assert.equal(cardToken('special-event:a-well-run-city'), 'special-event-a-well-run-city');
  assert.equal(cardToken("promo:o'hare"), 'promo-o-hare');
});

test('a text that names a card links the two, both ways', () => {
  const result = links([entry('base:farm', 'Farm', 'Gain 1 berry.'), entry('base:husband', 'Husband', 'If you have a Farm in your city, gain 1.')]);
  assert.deepEqual(of(result, 'base:husband').names, ['base-farm']);
  assert.deepEqual(of(result, 'base:husband').with, ['base-farm']);
  // The Farm names nobody, and still works with the card that names it.
  assert.deepEqual(of(result, 'base:farm').names, []);
  assert.deepEqual(of(result, 'base:farm').with, ['base-husband']);
});

test('plurals and possessives of a name count, parts of other words do not', () => {
  const cards = [
    entry('base:farm', 'Farm'),
    entry('base:inn', 'Inn'),
    entry('a:one', 'One', 'Gain 2 twigs for each of your Farms.'),
    entry('a:two', 'Two', "Copy the Farm's ability."),
    entry('a:three', 'Three', 'The Farmer and the Innkeeper begin the Inning.'),
    entry('a:four', 'Four', 'Visit an inn.'),
  ];
  const result = links(cards);
  assert.deepEqual(of(result, 'a:one').names, ['base-farm']);
  assert.deepEqual(of(result, 'a:two').names, ['base-farm']);
  assert.deepEqual(of(result, 'a:three').names, [], 'Farmer, Innkeeper and Inning are other words');
  assert.deepEqual(of(result, 'a:four').names, [], 'a name is written with its capital');
});

test('the longest name wins: a Pirate Ship is not a Pirate', () => {
  const cards = [
    entry('p:pirate', 'Pirate'),
    entry('p:pirate-ship', 'Pirate Ship'),
    entry('a:one', 'One', 'Move the Pirate Ship to an opponent.'),
    entry('a:two', 'Two', 'Discard a Pirate, then visit the Pirate Ship.'),
  ];
  const result = links(cards);
  assert.deepEqual(of(result, 'a:one').names, ['p-pirate-ship']);
  assert.deepEqual([...of(result, 'a:two').names].sort(), ['p-pirate', 'p-pirate-ship']);
});

test('a card that speaks of itself names nobody, not even a shorter card inside its own name', () => {
  const cards = [
    entry('base:bridge', 'Bridge'),
    entry('legends:bridge-of-the-sky', 'Bridge of the Sky', 'When played, the Bridge of the Sky gains 2 points.'),
    entry('base:king', 'King'),
    entry('legends:king-rhun', 'King Rhun', 'King Rhun is worth 1 point for each Event.'),
  ];
  const result = links(cards);
  assert.deepEqual(of(result, 'legends:bridge-of-the-sky').names, []);
  assert.deepEqual(of(result, 'legends:bridge-of-the-sky').with, []);
  assert.deepEqual(of(result, 'legends:king-rhun').names, ['kind-event']);
  assert.deepEqual(of(result, 'base:king').with, []);
});

test('another name of a card in the official text finds it too', () => {
  const cards = [
    entry('base:harvester', 'Harvester', '', { aliases: ['Husband'] }),
    entry('base:gatherer', 'Gatherer', 'May share a space with a Husband.'),
  ];
  const result = links(cards);
  assert.deepEqual(of(result, 'base:gatherer').names, ['base-harvester']);
  assert.deepEqual(of(result, 'base:harvester').with, ['base-gatherer']);
});

test('a name that begins with "The" is also found without it, when what is left is long enough', () => {
  const cards = [
    entry('base:the-ever-tree', 'The Ever Tree'),
    entry('base:the-inn', 'The Inn'),
    entry('a:one', 'One', 'Place a worker on your Ever Tree.'),
    entry('a:two', 'Two', 'Stay at an Inn.'),
  ];
  const result = links(cards);
  assert.deepEqual(of(result, 'a:one').names, ['base-the-ever-tree']);
  assert.deepEqual(of(result, 'a:two').names, [], '"Inn" alone is too short to stand for "The Inn"');
});

test('the games never mix: a name is looked for among the entries of the same game only', () => {
  const cards = [
    entry('base:farm', 'Farm'),
    entry('duo:farm', 'Farm'),
    entry('duo:harvester', 'Harvester', 'Gain 1 berry for each Farm in your city.'),
    entry('base:harvester', 'Harvester', 'Gain 1 twig for each Farm in your city.'),
  ];
  const result = links(cards);
  assert.deepEqual(of(result, 'duo:harvester').names, ['duo-farm']);
  assert.deepEqual(of(result, 'base:harvester').names, ['base-farm']);
  assert.deepEqual(of(result, 'base:farm').with, ['base-harvester']);
  assert.deepEqual(of(result, 'duo:farm').with, ['duo-harvester']);
});

test('a pairing that names a card links both cards, whatever the texts say', () => {
  const cards = [
    entry('base:fairgrounds', 'Fairgrounds', 'Draw 2 cards.', { pairing: 'Fool' }),
    entry('base:fool', 'Fool', 'Play this card into an opponent’s city.', { pairing: 'Fairgrounds' }),
  ];
  const result = links(cards);
  assert.deepEqual(of(result, 'base:fairgrounds').pair, ['base-fool']);
  assert.deepEqual(of(result, 'base:fool').pair, ['base-fairgrounds']);
  assert.deepEqual(of(result, 'base:fairgrounds').with, ['base-fool']);
  assert.deepEqual(of(result, 'base:fool').with, ['base-fairgrounds']);
  // A pairing is not a naming: neither text says the other's name.
  assert.deepEqual(of(result, 'base:fool').names, []);
});

test('a pairing with a class of cards names no single card', () => {
  const cards = [
    entry('base:ever-tree', 'Ever Tree', 'Worth 1 point for each purple Prosperity card.', { pairing: 'any Critter', colours: ['prosperity'] }),
    entry('base:wanderer', 'Wanderer', 'Draw 3 cards.'),
  ];
  const result = links(cards);
  assert.deepEqual(of(result, 'base:ever-tree').pair, []);
  assert.deepEqual(of(result, 'base:ever-tree').names, ['colour-prosperity']);
  assert.deepEqual(of(result, 'base:wanderer').with, []);
});

test('kinds of card in a text are links to the kind', () => {
  assert.deepEqual(namedKinds('Play any Critter or Construction for 3 fewer.'), ['kind-critter', 'kind-construction']);
  assert.deepEqual(namedKinds('For each Event you achieved, and each Forest location.'), ['kind-event', 'kind-forest']);
  assert.deepEqual(namedKinds('Critters and Constructions.'), ['kind-critter', 'kind-construction']);
  assert.deepEqual(namedKinds('Gain 2 twigs.'), []);
  const result = links([entry('a:one', 'One', 'Play a Critter.')]);
  assert.deepEqual(of(result, 'a:one').names, ['kind-critter']);
  assert.deepEqual(of(result, 'a:one').with, ['kind-critter']);
});

test('critters and constructions are named in either case, events and forest cards with their capital only', () => {
  // Emerland's index writes the two kinds in lower case.
  assert.deepEqual(namedKinds('Basic: After you play a construction, draw 1 card.'), ['kind-construction']);
  assert.deepEqual(namedKinds('Gain 3 points if you have at least 4 upgraded critters in your city.'), ['kind-critter']);
  assert.deepEqual(namedKinds('1 of any resource for each construction drawn, and 1 emerald for each critter drawn.'), ['kind-critter', 'kind-construction']);
  // "event" and "forest" are ordinary words; under construction is not a Construction.
  assert.deepEqual(namedKinds('In the event of a tie, walk through the forest.'), []);
  assert.deepEqual(namedKinds('A reconstruction of the critterly kind.'), []);
});

test('the colours the data lists are taken, and a colour the site does not know stops the import', () => {
  const result = links([entry('a:one', 'One', 'Each green Production card.', { colours: ['production'] })]);
  assert.deepEqual(of(result, 'a:one').names, ['colour-production'], 'listed and read: named once');
  assert.throws(() => links([entry('a:two', 'Two', '', { colours: ['pink'] })]), /unknown colour "pink"/);
});

test('a card colour is also read from the text: with its card type beside it, in either case', () => {
  assert.deepEqual(namedColours('Green Production cards do not activate when you play them.'), ['colour-production']);
  assert.deepEqual(namedColours('When activated, you may activate 1 green production card in the Meadow.'), ['colour-production']);
  assert.deepEqual(namedColours('Requires 2 tan Traveler and 2 blue Governance cards.'), ['colour-traveler', 'colour-governance']);
  // The data's list has gaps: the text is read as well.
  const result = links([entry('weather:drought', 'Drought', 'Green Production cards do not activate when you play them.')]);
  assert.deepEqual(of(result, 'weather:drought').names, ['colour-production']);
  assert.deepEqual(of(result, 'weather:drought').with, ['colour-production']);
});

test('a card type before "card" names its cards without the colour word', () => {
  // The publisher mostly writes "green Production card". In a few texts the colour is left out.
  assert.deepEqual(namedColours('Whenever you play a Production card, you may discard 1 card and then activate the Production card again.'), ['colour-production']);
  assert.deepEqual(namedColours('Draw 1 card for every Production card in your city, or gain 1 of any resource for each pair of Production cards.'), ['colour-production']);
  assert.deepEqual(namedColours('Open Destination cards (those with an [open] symbol) do not count against her city\'s size limit.'), ['colour-destination']);
  assert.deepEqual(namedColours('Place a Web token on all Destination card locations in each city.'), ['colour-destination']);
  assert.deepEqual(namedColours('You may activate any location, including destination cards.'), ['colour-destination'], 'in either case, as with the colour');
  assert.deepEqual(namedColours('A Traveler card, a Governance card and 2 Prosperity cards.'), ['colour-traveler', 'colour-governance', 'colour-prosperity']);
  // With neither its colour before it nor "card" after it, the word is something else.
  assert.deepEqual(namedColours('When played and during Production, gain 1 berry.'), []);
  assert.deepEqual(namedColours('You may copy any revealed River Destination, even if the Destination is occupied.'), []);
  assert.deepEqual(namedColours('Productions, destinations and a cardboard Traveler cardigan.'), []);
  assert.deepEqual(namedColours('Any non-Production card.'), [], 'every type but one is no type');
  // A game without card types does not read them.
  assert.deepEqual(namedColours('Whenever you play a Production card.', true), []);
  // In an entry the link stands among what it names and what it works with, once.
  const result = links([
    entry('player-power:toads', 'Toads', 'Whenever you play a Production card, you may activate the Production card again.'),
    entry('duo:carnival', 'Carnival', 'Activate 1 green production card, then any Production card.'),
  ]);
  assert.deepEqual(of(result, 'player-power:toads').names, ['colour-production']);
  assert.deepEqual(of(result, 'player-power:toads').with, ['colour-production']);
  assert.deepEqual(of(result, 'duo:carnival').names, ['colour-production']);
});

test('a colour word alone is no card colour where the game prints card types', () => {
  assert.deepEqual(namedColours('Name a non-green card color and draw 4 cards.'), []);
  assert.deepEqual(namedColours('If you end the game with 7 green, 4 blue, 4 red, 0 tan, and 0 purple, it is worth 4.'), []);
  assert.deepEqual(namedColours('Score the bonus points only of the purple card that you copy.'), []);
  assert.deepEqual(namedColours('Paired cards (Greenhouse and Farm) are lost. During Production, gain 1 berry.'), []);
});

test('in a game without card types a colour is named before "card", and orange is one of six', () => {
  const plain = true;
  assert.deepEqual(namedColours('Basic: Gain 3 points if you have at least 3 red cards in your city.', plain), ['colour-red']);
  assert.deepEqual(namedColours('Basic: Activate 1 green card in the plateau.', plain), ['colour-green']);
  assert.deepEqual(namedColours('At least 3 orange cards, or 2 tan cards.', plain), ['colour-tan', 'colour-orange']);
  assert.deepEqual(namedColours('Name a non-green card color.', plain), []);
  assert.deepEqual(namedColours('A redwood card, and the orange grove.', plain), []);
  // Which way a game writes its colours is said per game: the same words name nothing in the other one.
  const cards = [
    entry('emerland:statue', 'Statue', 'Gain 3 points if you have at least 3 orange cards in your city.', { game: 'emerland' }),
    entry('base:statue', 'Statue', 'Gain 3 points if you have at least 3 orange cards in your city.'),
  ];
  const result = links(cards, { plainColours: ['emerland'] });
  assert.deepEqual(of(result, 'emerland:statue').names, ['colour-orange']);
  assert.deepEqual(of(result, 'base:statue').names, []);
});

test('a version of a card links to its original, both ways, and never across games', () => {
  const cards = [
    entry('base:farm', 'Farm'),
    entry('tes:spring-farm', 'Spring Farm', 'Gain 1 berry.', { versionOf: 'base:farm' }),
    entry('promo:pumpkin-farm', 'Pumpkin Farm', '', { versionOf: 'base:farm', unnamed: true }),
  ];
  const result = links(cards);
  assert.equal(of(result, 'tes:spring-farm').of, 'base-farm');
  assert.equal(of(result, 'promo:pumpkin-farm').of, 'base-farm');
  assert.equal(of(result, 'base:farm').of, undefined);
  assert.deepEqual([...of(result, 'base:farm').with].sort(), ['promo-pumpkin-farm', 'tes-spring-farm']);
  assert.throws(() => links([entry('base:farm', 'Farm'), entry('duo:farm', 'Farm', '', { versionOf: 'base:farm' })]), /another game/);
  assert.throws(() => links([entry('a:one', 'One', '', { versionOf: 'a:gone' })]), /no entry "a:gone"/);
});

test('a version that speaks of itself by the name of its original names nobody', () => {
  const cards = [
    entry('base:farm', 'Farm', 'Gain 1 berry.'),
    entry('tes:summer-farm-ii', 'Summer Farm II', 'Gain 1 berry. This Farm does not take up a space in your city.', { versionOf: 'base:farm' }),
    entry('base:husband', 'Husband', 'If you have a Farm in your city, gain 1.'),
  ];
  const result = links(cards);
  assert.deepEqual(of(result, 'tes:summer-farm-ii').names, [], '"This Farm" is the card itself');
  assert.equal(of(result, 'tes:summer-farm-ii').of, 'base-farm');
  assert.deepEqual(of(result, 'tes:summer-farm-ii').with, ['base-farm'], 'still linked, as a version');
  assert.deepEqual(of(result, 'base:husband').names, ['base-farm'], 'another card that says Farm does name it');
});

test('an entry marked as never named is not looked for in other texts', () => {
  const cards = [
    entry('promo:harvest', 'Harvest', '', { unnamed: true }),
    entry('a:one', 'One', 'After the Harvest, gain 1 berry.'),
  ];
  assert.deepEqual(of(links(cards), 'a:one').names, []);
  const named = [entry('promo:harvest', 'Harvest'), cards[1]];
  assert.deepEqual(of(links(named), 'a:one').names, ['promo-harvest'], 'the same text does name it when the mark is off');
});

test('a name the texts use for something else can be left out, with the reason', () => {
  const cards = [
    entry('river:market', 'Market', 'Pay 1 pearl.'),
    entry('a:one', 'One', 'Place a worker on the Market, Station, or Knoll.'),
  ];
  assert.deepEqual(of(links(cards), 'a:one').names, ['river-market']);
  const result = links(cards, { notNamed: { 'river:market': 'the Market of another board is meant' } });
  assert.deepEqual(of(result, 'a:one').names, []);
  assert.deepEqual(of(result, 'river:market').with, []);
});

test('the result does not depend on the order of the entries', () => {
  const cards = [
    entry('base:farm', 'Farm', 'Gain 1 berry.'),
    entry('base:harvester', 'Harvester', 'If you have a Farm, gain 1. Play any Critter.', { aliases: ['Husband'] }),
    entry('base:gatherer', 'Gatherer', 'May share a space with a Husband. Each Farm.'),
  ];
  const forward = links(cards);
  const backward = links([...cards].reverse());
  for (const card of cards) {
    assert.deepEqual([...of(forward, card.id).with].sort(), [...of(backward, card.id).with].sort(), card.id);
    assert.deepEqual([...of(forward, card.id).names].sort(), [...of(backward, card.id).names].sort(), card.id);
  }
});

test('the data writes icons as {token}, the site as [token], apart and readable', () => {
  assert.equal(siteText('Gain 1 {twig} and 1 {resin}.'), 'Gain 1 [twig] and 1 [resin].');
  assert.equal(siteText('Pay {twig}{twig}{pebble}.'), 'Pay [twig] [twig] [pebble].');
  assert.deepEqual(textTokens(siteText('Pay {twig}{pebble} for 1 {point}.')), ['twig', 'pebble', 'point']);
});

test("the game's own pictures in a text (an expansion's symbol, the Big Critter figures) are left out, and nothing else", () => {
  assert.equal(siteText('{exp:pearlbrook} Gain 1 pearl.'), 'Gain 1 pearl.');
  assert.equal(siteText('Send your {big-critters} to a location.'), 'Send your to a location.');
  assert.equal(siteText('Take a {big-critters}.'), 'Take a.');
  assert.equal(siteText('Gain 1 {berry} {exp:newleaf}'), 'Gain 1 [berry]');
  assert.equal(siteText('No icons here.'), 'No icons here.');
});
