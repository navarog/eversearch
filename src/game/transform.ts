/**
 * From the card data repository to the site's cards.
 *
 * The data repository (everdell-data) holds what the publisher's documents
 * say, field by field, with a source or a reason for every gap. This file
 * turns it into the flat cards the kit wants. It invents no value: a printed
 * field the data does not have is listed under `unknown`, and the site says
 * so. Two things are the site's own and say so where they are made: the name
 * of a forest location, which no document gives, and the name of the file of
 * a card's picture (data/art.json).
 *
 * Plain data in, plain data out: `import.mjs` writes the result to
 * data/cards.json and records the checksum of what it wrote in
 * data/everdell-data.json. A test compares the two, so an entry edited by
 * hand does not pass. (The test cannot run this again: the data repository
 * is not part of the site.)
 */
import { COLOUR_TOKENS, KIND_WORDS, cardToken, linkEntries, type LinkEntry } from './relations.ts';
import { forestName } from './frame/forest.ts';

// ------------------------------------------------- the data repository's shapes

interface Source {
  readonly doc: string;
  readonly page?: number;
}
interface Printed<Value> {
  readonly value: Value | null;
  readonly needs?: string;
  readonly applies?: false;
}
export interface CityCard {
  readonly id: string;
  readonly game: string;
  readonly box: string;
  readonly name: string;
  readonly parent: string | null;
  readonly kind: string | null;
  readonly text: string;
  readonly sides?: { readonly basic: { readonly points: number }; readonly upgraded: { readonly points: number } };
  readonly icons: readonly string[];
  readonly source: Source;
  readonly aliases: readonly { readonly name: string }[];
  readonly traits: readonly string[];
  readonly mentions: readonly string[];
  readonly colour: Printed<string>;
  readonly cost: Printed<Readonly<Record<string, number>>>;
  readonly points: Printed<number | { readonly basic: number; readonly upgraded: number }>;
  readonly rarity: Printed<string>;
  readonly pairing: Printed<string>;
  readonly copies: Printed<number>;
}
export interface PromoCard {
  readonly id: string;
  readonly name: string;
  readonly origin: string;
  readonly artCard: boolean;
  readonly aliasOf: string | null;
  readonly source: Source;
}
export interface OtherCard {
  readonly id: string;
  readonly box: string;
  readonly type: string;
  readonly group: string | null;
  readonly name: string;
  readonly icons: readonly string[];
  readonly text: string;
  readonly foil?: string;
  readonly textNeeds?: string;
  readonly source: Source;
  readonly traits: readonly string[];
  readonly mentions: readonly string[];
}
export interface SectionNote {
  readonly section: string;
  readonly page: number;
  readonly text: string;
}
export interface SourceDocument {
  readonly id: string;
  readonly title: string;
  readonly url: string;
  readonly pages?: number | null;
}
export interface DataRepository {
  readonly city: { readonly cards: readonly CityCard[]; readonly promos: readonly PromoCard[] };
  readonly other: { readonly cards: readonly OtherCard[]; readonly notes: readonly SectionNote[] };
  readonly sources: { readonly sources: readonly SourceDocument[] };
}

// ------------------------------------------------------------ the site's values

export const GAMES = ['everdell', 'duo', 'emerland'] as const;
export const BOXES = [
  'base',
  'pearlbrook',
  'spirecrest',
  'bellfaire',
  'newleaf',
  'mistwood',
  'legends',
  'extra-extra',
  'rugwort',
  'corrin-evertail',
  'through-every-season',
  'promo',
  'duo',
  'emerland',
] as const;
/**
 * `city` is a critter or a construction, where the official list does not say which (Emerland).
 *
 * The order is the one a list stands in, group by group, and the order of the chips of the kind filter:
 * critters, constructions, special events, basic events, every other kind, and the forest cards last
 * (asked by the site's owner, 5 Dec 2026). A new kind goes before `forest`.
 */
export const KINDS = [
  'critter',
  'construction',
  'city',
  'special-event',
  'basic-event',
  'player-power',
  'wonder',
  'river-destination',
  'adornment',
  'discovery',
  'weather',
  'visitor',
  'nightweave-personality',
  'nightweave-plan',
  'nightweave-plot',
  'nightweave-activity',
  'promo',
  'forest',
] as const;
/** `unknown`: a critter or construction whose colour is printed on the card only. */
export const COLOURS = ['tan', 'green', 'red', 'blue', 'purple', 'orange', 'unknown'] as const;
export const TRAITS = [
  'open-destination',
  'owner-gains-on-visit',
  'worker-location',
  'when-played',
  'during-production',
  'end-game',
  'no-city-space',
  'legendary',
  'big-critter',
] as const;
/** Printed fields the official lists leave out; `text` for a card the reference only pictures. */
export const UNKNOWN = ['colour', 'cost', 'points', 'rarity', 'pairing', 'copies', 'kind', 'text'] as const;
export const PROMO = ['version', 'art', 'own'] as const;

/**
 * Names that are never taken as naming a card. The Market is a river
 * destination of Pearlbrook, and also a place on the Newleaf board; the three
 * texts that say "Market" (Spiders, Whisper, Suffocating Swarm) list it among
 * board locations ("Market, Station, or Knoll").
 */
export const NOT_NAMED: Readonly<Record<string, string>> = {
  'river-destination:market': 'the texts mean the Market location of the Newleaf board',
};

/** Emerland's index names a card colour alone ("at least 3 red cards"); the other two print the card type, with or without its colour. */
export const PLAIN_COLOURS: readonly string[] = ['emerland'];

export interface SiteCard {
  id: string;
  name: string;
  game: string;
  kind: string;
  box: string;
  colour?: string;
  group?: string;
  aka?: string;
  text?: string;
  foil?: string;
  note?: string;
  points?: number;
  pointsUp?: number;
  copies?: number;
  cost?: string;
  pair?: string;
  origin?: string;
  promo?: string;
  traits?: string[];
  names?: string[];
  with?: string[];
  of?: string;
  unknown?: string[];
  doc: string;
  page?: number;
  /** The file of the card's picture in public/art/. */
  picture?: string;
}

export interface SiteData {
  readonly cards: SiteCard[];
  /** The values of `with`: colours, kinds, then every card that takes part in a link. */
  readonly withTokens: string[];
  /** The values of `names`: what some text names. */
  readonly namesTokens: string[];
  /** The values of `of`: the cards that have other versions. */
  readonly ofTokens: string[];
  /** The name behind each card token. */
  readonly linkNames: Record<string, string>;
  /** The documents the entries cite, and the rulebooks the site quotes. */
  readonly documents: Record<string, { title: string; url: string; pages: number | null }>;
}

/**
 * Icons in the text: the data writes `{twig}`, the kit `[twig]`. Icons that
 * follow each other get a space between them, so that read aloud and in a
 * search they stay words. Two tokens stand for pictures of the game's own
 * (an expansion's symbol, the row of Big Critter figures): the site draws no
 * copy of those, and the words around them already say what is meant.
 */
export function siteText(text: string): string {
  return text
    .replace(/ ?\{(?:exp:[a-z-]+|big-critters)\} ?/g, (match) => (match.startsWith(' ') && match.endsWith(' ') ? ' ' : ''))
    .replace(/\}\{/g, '} {')
    .replace(/\{([A-Za-z0-9_-]+)\}/g, '[$1]')
    .trim();
}

/** The icon tokens a converted text uses. */
export function textTokens(text: string): string[] {
  return [...text.matchAll(/\[([A-Za-z0-9_-]+)\]/g)].map((match) => match[1]!);
}

function costText(cost: Readonly<Record<string, number>>): string {
  const parts = Object.entries(cost).map(([resource, amount]) => `${amount} ${resource}`);
  return parts.length > 0 ? parts.join(', ') : 'nothing';
}

/** Leaves out what is empty, so a card only carries what it has. */
function lean(card: SiteCard): SiteCard {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(card)) {
    if (value === undefined || value === '' || (Array.isArray(value) && value.length === 0)) continue;
    out[key] = value;
  }
  return out as unknown as SiteCard;
}

/**
 * `pictures` is the site's own: for each entry that has one, the name of the file of its picture in
 * public/art/ (the import reads it from data/art.json).
 */
export function buildSite(data: DataRepository, pictures: Readonly<Record<string, string>> = {}): SiteData {
  const { cards: city, promos } = data.city;
  const { cards: other, notes } = data.other;
  const noteOf = (section: string) => notes.find((note) => note.section === section)?.text;
  const forestNote = noteOf('forest');
  const visitorNote = noteOf('visitor');
  const bigCritterNote = noteOf('discovery');

  const cards: SiteCard[] = [];
  const links: LinkEntry[] = [];
  const farm = (game: string, name: string) => city.find((card) => card.game === game && card.name === name && card.parent === null)?.id;

  for (const card of city) {
    const unknown: string[] = [];
    for (const key of ['colour', 'cost', 'points', 'rarity', 'pairing', 'copies'] as const) {
      if (card[key].value === null && card[key].needs === 'printed card') unknown.push(key);
    }
    if (card.kind === null) unknown.push('kind');
    const points = card.points.value;
    const traits = [...card.traits];
    cards.push({
      id: card.id,
      name: card.name,
      game: card.game,
      kind: card.kind ?? 'city',
      box: card.box,
      colour: card.colour.value ?? 'unknown',
      aka: card.aliases.map((alias) => alias.name).join(', '),
      text: siteText(card.text),
      points: typeof points === 'number' ? points : points?.basic,
      pointsUp: typeof points === 'object' && points !== null ? points.upgraded : undefined,
      copies: card.copies.value ?? undefined,
      cost: card.cost.value ? costText(card.cost.value) : undefined,
      pair: card.pairing.value ?? undefined,
      traits,
      unknown,
      doc: card.source.doc,
      page: card.source.page,
      picture: pictures[card.id],
    });
    links.push({
      id: card.id,
      game: card.game,
      name: card.name,
      aliases: card.aliases.map((alias) => alias.name),
      text: card.text,
      colours: card.mentions,
      pairing: card.pairing.value ?? undefined,
      versionOf: card.parent ? farm(card.game, card.parent) : undefined,
    });
  }

  for (const card of other) {
    const bigCritter = card.icons.includes('big-critter');
    const note = card.type === 'forest' ? forestNote : card.type === 'visitor' ? visitorNote : bigCritter ? bigCritterNote : undefined;
    // A forest location has no name in the publisher's documents; the list numbers them. The site names
    // each by what it gives ("Forest location: 3 berries"), which is what its board shows.
    const name = card.type === 'forest' ? forestName(siteText(card.text)) : card.name;
    cards.push({
      id: card.id,
      name,
      game: 'everdell',
      kind: card.type,
      box: card.box,
      group: card.group ?? undefined,
      text: siteText(card.text),
      foil: card.foil ? siteText(card.foil) : undefined,
      note: note ? siteText(note) : undefined,
      traits: bigCritter ? [...card.traits, 'big-critter'] : [...card.traits],
      unknown: card.textNeeds === 'printed card' ? ['text'] : [],
      doc: card.source.doc,
      page: card.source.page,
    });
    links.push({
      id: card.id,
      game: 'everdell',
      name,
      text: [card.text, card.foil ?? ''].join('\n'),
      colours: card.mentions,
    });
  }

  for (const card of promos) {
    cards.push({
      id: card.id,
      name: card.name,
      game: 'everdell',
      kind: 'promo',
      box: 'promo',
      origin: card.origin,
      promo: card.artCard ? 'art' : card.aliasOf ? 'version' : 'own',
      doc: card.source.doc,
      page: card.source.page,
    });
    links.push({ id: card.id, game: 'everdell', name: card.name, text: '', versionOf: card.aliasOf ?? undefined, unnamed: true });
  }

  // The links, and the tokens they are made of.
  const linked = linkEntries(links, { notNamed: NOT_NAMED, plainColours: PLAIN_COLOURS });
  const tokenOf = new Map(cards.map((card) => [cardToken(card.id), card]));
  if (tokenOf.size !== cards.length) throw new Error('two entries would share a link token');
  // A token is offered when some entry works with it. Links between cards go both ways, so every linked card is one.
  const used = new Set<string>();
  for (const card of cards) for (const token of linked.get(card.id)!.with) used.add(token);
  const collator = new Intl.Collator('en', { sensitivity: 'base', numeric: true });
  const cardTokens = [...used]
    .filter((token) => tokenOf.has(token))
    .sort((a, b) => {
      const [x, y] = [tokenOf.get(a)!, tokenOf.get(b)!];
      return GAMES.indexOf(x.game as never) - GAMES.indexOf(y.game as never) || collator.compare(x.name, y.name) || (a < b ? -1 : 1);
    });
  const classTokens = [...COLOUR_TOKENS, ...KIND_WORDS.map(([token]) => token)].filter((token) => used.has(token));
  const withTokens = [...classTokens, ...cardTokens];
  const order = new Map(withTokens.map((token, index) => [token, index]));
  const sorted = (tokens: readonly string[]) => [...tokens].sort((a, b) => order.get(a)! - order.get(b)!);

  for (const card of cards) {
    const own = linked.get(card.id)!;
    card.names = sorted(own.names);
    card.with = sorted(own.with);
    card.of = own.of;
  }

  const cited = new Set(cards.map((card) => card.doc));
  // The rulebooks the site quotes on its own pages (who designed the games, what may be combined).
  for (const id of ['gilded', 'duo-rules', 'emerland-rules', 'farshore-rules', 'silverfrost-rules']) cited.add(id);
  const documents: SiteData['documents'] = {};
  for (const source of data.sources.sources) {
    if (cited.has(source.id)) documents[source.id] = { title: source.title, url: source.url, pages: source.pages ?? null };
  }
  for (const id of cited) if (!documents[id]) throw new Error(`no source document "${id}"`);

  const named = new Set(cards.flatMap((card) => card.names ?? []));
  const versioned = new Set(cards.flatMap((card) => (card.of ? [card.of] : [])));
  return {
    cards: cards.map(lean),
    withTokens,
    namesTokens: withTokens.filter((token) => named.has(token)),
    ofTokens: withTokens.filter((token) => versioned.has(token)),
    linkNames: Object.fromEntries(cardTokens.map((token) => [token, tokenOf.get(token)!.name])),
    documents,
  };
}
