/**
 * "Works with": which entries belong together, read from the official text.
 *
 * Three things link entries of one game:
 *   - a text names another card ("if you have a Farm in your city"), a kind of
 *     card ("any Critter") or a card colour ("each purple Prosperity card");
 *   - a pairing: the construction that lets a critter be played for free, and
 *     the other way round;
 *   - a card is a version of another (the seasonal Farms, the promo cards).
 *
 * The games never mix: a name is only looked for among the entries of the
 * same game. Everything here is plain data in, plain data out, so the import
 * script and the tests run it in Node as it is.
 */

export interface LinkEntry {
  readonly id: string;
  readonly game: string;
  readonly name: string;
  /** Other names the official text uses for the card ("Husband" for Harvester). */
  readonly aliases?: readonly string[];
  /** All of the entry's rules text. */
  readonly text: string;
  /** Card colours the text names, as the data lists them. */
  readonly colours?: readonly string[];
  /** The pairing as the data gives it: a card's name, or a class ("any Critter"). */
  readonly pairing?: string;
  /** Id of the card this one is a version of. */
  readonly versionOf?: string;
  /** Never looked for in other texts (promo cards: their names are people and places). */
  readonly unnamed?: boolean;
}

export interface Links {
  /** What the entry's own text names: cards, kinds and colours, as tokens. */
  readonly names: readonly string[];
  /** Everything the entry works with: `names`, the cards that name it, its pairing, its versions. */
  readonly with: readonly string[];
  /** The card it is a version of, as a token. */
  readonly of?: string;
  /** The cards its pairing names, as tokens. */
  readonly pair: readonly string[];
}

/**
 * Kinds of card a text can name, with the word the texts use. "Critter" and
 * "Construction" are the game's words however they are written (Emerland's
 * index writes "after you play a construction"). "Event" and "Forest" are
 * read with their capital only: in lower case they are ordinary words.
 */
export const KIND_WORDS: readonly (readonly [token: string, word: string, anyCase: boolean])[] = [
  ['kind-critter', 'Critter', true],
  ['kind-construction', 'Construction', true],
  ['kind-event', 'Event', false],
  ['kind-forest', 'Forest', false],
];

/**
 * The card colours, and the card type the original line and Duo print for
 * each: "green Production cards", or the type alone, "a Production card".
 * Emerland names a colour alone ("3 red cards") and has a sixth one.
 */
export const COLOURS: readonly (readonly [colour: string, type: string | null])[] = [
  ['tan', 'traveler'],
  ['green', 'production'],
  ['red', 'destination'],
  ['blue', 'governance'],
  ['purple', 'prosperity'],
  ['orange', null],
];

/** `colour-production` is the green Production cards, however a text names them; `colour-green` is "green cards" of a game without card types. */
export const COLOUR_TOKENS: readonly string[] = [
  ...COLOURS.flatMap(([, type]) => (type ? [`colour-${type}`] : [])),
  ...COLOURS.map(([colour]) => `colour-${colour}`),
];

/** The token of a card: its id in the letters a filter value and an address may hold. */
export function cardToken(id: string): string {
  return id.replace(/[^A-Za-z0-9_]+/g, '-');
}

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** A name as a whole word, as written (or in any case), with an optional plural or possessive ending. */
function nameMatcher(name: string, anyCase = false): RegExp {
  return new RegExp(`(?<![A-Za-z])${escape(name)}(?:es|s)?(?![A-Za-z])`, anyCase ? 'gi' : 'g');
}

/** The ways a text may write a name: as it is, and without a leading "The". */
function forms(name: string): string[] {
  const short = name.replace(/^The /, '');
  return short !== name && short.length >= 6 ? [name, short] : [name];
}

/** The kinds of card a text names, as tokens, in the order of KIND_WORDS. */
export function namedKinds(text: string): string[] {
  return KIND_WORDS.filter(([, word, anyCase]) => nameMatcher(word, anyCase).test(text)).map(([token]) => token);
}

/**
 * The card colours a text names, as tokens, in the order of COLOURS.
 *
 * With card types (the original line, Duo) a text names a colour's cards in
 * two ways: the colour with its type beside it ("3 green Production and 2
 * tan Traveler cards", "any green Production Critter", "1 green production
 * card"), or the type alone before "card" ("whenever you play a Production
 * card", "Open Destination cards"). A type word with neither its colour
 * before it nor "card" after it is something else: "during Production" is
 * the event of a season, a "River Destination" a place on the river.
 *
 * Without card types (`plain`: Emerland) a colour counts before "card": "at
 * least 3 red cards".
 *
 * "A non-green card color" names every colour but green, and so none; a bare
 * "7 green, 4 blue" in an example is not a kind of card either.
 */
export function namedColours(text: string, plain = false): string[] {
  const found: string[] = [];
  const names = (words: string) => new RegExp(`(?<![A-Za-z-])${words}(?![A-Za-z])`, 'i').test(text);
  for (const [colour, type] of COLOURS) {
    if (plain) {
      if (names(`${colour}\\s+cards?`)) found.push(`colour-${colour}`);
    } else if (type && (names(`${colour}\\s+${type}`) || names(`${type}\\s+cards?`))) {
      found.push(`colour-${type}`);
    }
  }
  return found;
}

interface Needle {
  readonly form: string;
  readonly id: string;
}

/**
 * The ids of the cards a text names. Longer names are looked for first and
 * taken out of the text, so "Pirate Ship" is not also a "Pirate" and the
 * "Bridge of the Sky" is not a "Bridge". The entry's own name is taken out
 * before anything else: a card that speaks of itself names nobody. So is the
 * name of the card it is a version of: "This Farm" on a seasonal Farm is the
 * card itself, and the two are linked as versions anyway.
 */
function namedIds(entry: LinkEntry, needles: readonly Needle[], original?: LinkEntry): string[] {
  let text = entry.text;
  const blank = (match: string) => ' '.repeat(match.length);
  const self = [entry, ...(original ? [original] : [])].flatMap((card) => [card.name, ...(card.aliases ?? [])]);
  const own = self.flatMap(forms).sort((a, b) => b.length - a.length);
  for (const form of own) text = text.replace(nameMatcher(form), blank);

  const found: string[] = [];
  for (const { form, id } of needles) {
    if (id === entry.id) continue;
    let hit = false;
    text = text.replace(nameMatcher(form), (match) => {
      hit = true;
      return blank(match);
    });
    if (hit && !found.includes(id)) found.push(id);
  }
  return found;
}

export interface LinkOptions {
  /**
   * Ids that are never taken as named, with the reason. For names that the
   * texts use for something else (the Market is also a place on a board).
   */
  readonly notNamed?: Readonly<Record<string, string>>;
  /** The games whose texts name a card colour alone ("3 red cards"), with no card type beside it. */
  readonly plainColours?: readonly string[];
}

/** The links of every entry, by id. */
export function linkEntries(entries: readonly LinkEntry[], options: LinkOptions = {}): Map<string, Links> {
  const skip = options.notNamed ?? {};
  const byId = new Map(entries.map((entry) => [entry.id, entry]));
  const names = new Map<string, string[]>();
  const withs = new Map<string, Set<string>>();
  const ofs = new Map<string, string>();
  const pairs = new Map<string, string[]>();
  for (const entry of entries) {
    names.set(entry.id, []);
    withs.set(entry.id, new Set());
    pairs.set(entry.id, []);
  }
  const join = (a: string, b: string) => {
    if (a === b) return;
    withs.get(a)!.add(cardToken(b));
    withs.get(b)!.add(cardToken(a));
  };

  const games = [...new Set(entries.map((entry) => entry.game))];
  for (const game of games) {
    const pool = entries.filter((entry) => entry.game === game);
    const needles: Needle[] = pool
      .filter((entry) => !entry.unnamed && !(entry.id in skip))
      .flatMap((entry) => [entry.name, ...(entry.aliases ?? [])].flatMap(forms).map((form) => ({ form, id: entry.id })))
      // Longest first; among equals the data order decides, so the result never depends on a sort's whim.
      .sort((a, b) => b.form.length - a.form.length);
    const byName = new Map<string, string>();
    for (const { form, id } of needles) if (!byName.has(form)) byName.set(form, id);

    const plain = (options.plainColours ?? []).includes(game);
    for (const entry of pool) {
      const own = names.get(entry.id)!;
      const original = entry.versionOf ? byId.get(entry.versionOf) : undefined;
      for (const id of namedIds(entry, needles, original?.game === game ? original : undefined)) {
        own.push(cardToken(id));
        join(entry.id, id);
      }
      for (const token of namedKinds(entry.text)) {
        own.push(token);
        withs.get(entry.id)!.add(token);
      }
      // The colours the data lists, and the ones read from the text: the data's list has gaps.
      const listed = (entry.colours ?? []).map((colour) => {
        const token = `colour-${colour}`;
        if (!COLOUR_TOKENS.includes(token)) throw new Error(`${entry.id}: unknown colour "${colour}"`);
        return token;
      });
      const colours = new Set([...listed, ...namedColours(entry.text, plain)]);
      for (const token of COLOUR_TOKENS) {
        if (!colours.has(token)) continue;
        own.push(token);
        withs.get(entry.id)!.add(token);
      }
      // A pairing that is a card's name links the two cards; a class of cards ("any Critter") is in the text already.
      const partner = entry.pairing ? byName.get(entry.pairing) : undefined;
      if (partner && partner !== entry.id) {
        pairs.get(entry.id)!.push(cardToken(partner));
        join(entry.id, partner);
      }
    }
  }

  for (const entry of entries) {
    if (!entry.versionOf) continue;
    const original = byId.get(entry.versionOf);
    if (!original) throw new Error(`${entry.id}: no entry "${entry.versionOf}" to be a version of`);
    if (original.game !== entry.game) throw new Error(`${entry.id}: a version of a card of another game`);
    ofs.set(entry.id, cardToken(original.id));
    join(entry.id, original.id);
  }

  const result = new Map<string, Links>();
  for (const entry of entries) {
    result.set(entry.id, {
      names: names.get(entry.id)!,
      with: [...withs.get(entry.id)!],
      of: ofs.get(entry.id),
      pair: pairs.get(entry.id)!,
    });
  }
  return result;
}
