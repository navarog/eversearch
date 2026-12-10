/**
 * What an entry shows for a picture: one rule, for every entry of the three games.
 *
 *   printed   one of the 48 critters and constructions of Everdell's base game: the frame of the
 *             printed card, with the card's own art while that art is shown (PrintedCard.tsx)
 *   own       an entry of Duo or Emerland that carries the name of one of the 48: the art of its own
 *             printed card, where the record holds one (data/prints.json, `own`)
 *   base      such an entry without art of its own: the art of the base game's card, where the record
 *             holds a check that the two printed cards have the same picture (`checks`)
 *   ai        an entry whose name has a picture that an AI model made for this site (data/ai.json),
 *             with the words that say so
 *   words     every other entry: words on a sheet, and a forest location its board
 *
 * An entry with the name of a base card never shows a picture a model made, also when a list names one
 * for it: the card has printed art of that name, and a model's picture beside the name would pass for
 * it. Such an entry is told by its id: the part after the colon is the id part of one of the 48
 * (`duo:castle` beside `base:castle`), or the record names it as a base card in another spelling
 * (`same`: Duo's Clocktower is the base game's Clock Tower).
 *
 * The art of a printed card, the entry's own or the base card's, is the publisher's and goes with the
 * switch for the cards' art; a model's picture goes with its own setting (shown.ts). Nothing here
 * reads a file or the page: the records are handed in, so the unit tests hold every branch with
 * records of their own (shows.test.ts), and here.ts hands in the site's.
 */

/** What the rule reads of an entry. */
export interface Entry {
  readonly id: string;
  readonly game: string;
  readonly box?: string;
  readonly kind: string;
}

/** An entry that is a base card in another spelling. */
export interface SameLine {
  readonly entry: string;
  readonly base: string;
}
/** The art of an entry's own printed card: a file of public/art/. */
export interface OwnLine {
  readonly entry: string;
  readonly file: string;
  /** What the picture shows, in a few words: its alternative text. */
  readonly shows?: string;
}
/** A check that an entry's printed card has the picture of the base game's card. */
export interface CheckLine {
  readonly entry: string;
  readonly base: string;
}

export interface Records {
  /** The 48, by the part of their id after the colon. */
  readonly base: ReadonlyMap<string, string>;
  readonly same: ReadonlyMap<string, string>;
  readonly own: ReadonlyMap<string, string>;
  readonly checks: ReadonlyMap<string, string>;
  /** The entries a list names a model's picture for, each with the picture. */
  readonly ai: Readonly<Record<string, string>>;
  readonly artShown: boolean;
  readonly aiShown: boolean;
}

export type Shows =
  | { readonly as: 'printed' }
  | { readonly as: 'own'; readonly file: string }
  | { readonly as: 'base'; readonly of: string }
  | { readonly as: 'ai'; readonly picture: string }
  | { readonly as: 'words' };

/** The game and the box of the 48, and the kinds of a card of a city. */
export const BASE_GAME = 'everdell';
export const BASE_BOX = 'base';
const CARD_KINDS = ['critter', 'construction'];
/** The games whose entries can carry the name of a base card. */
const OTHER_GAMES = ['duo', 'emerland'];

const part = (id: string): string => id.slice(id.indexOf(':') + 1);

/** Whether an entry is one of the 48: a critter or a construction of Everdell's base game. */
export const isBase = (card: Entry): boolean => card.game === BASE_GAME && card.box === BASE_BOX && CARD_KINDS.includes(card.kind);

/** The records as the rule reads them, from the site's data. */
export function recordsOf(given: {
  readonly cards: readonly Entry[];
  readonly prints: { readonly same?: readonly SameLine[]; readonly own?: readonly OwnLine[]; readonly checks?: readonly CheckLine[] };
  readonly ai: Readonly<Record<string, string>>;
  readonly artShown: boolean;
  readonly aiShown: boolean;
}): Records {
  return {
    base: new Map(given.cards.filter(isBase).map((card) => [part(card.id), card.id])),
    same: new Map((given.prints.same ?? []).map((line) => [line.entry, line.base])),
    own: new Map((given.prints.own ?? []).map((line) => [line.entry, line.file])),
    checks: new Map((given.prints.checks ?? []).map((line) => [line.entry, line.base])),
    ai: given.ai,
    artShown: given.artShown,
    aiShown: given.aiShown,
  };
}

/**
 * The card of the base game whose name an entry carries: for an entry of Duo or Emerland with the id
 * part of one of the 48, and for an entry the record names as a base card in another spelling.
 * Undefined for every other entry, and for the 48 themselves.
 */
export function baseOf(card: Entry, records: Records): string | undefined {
  if (isBase(card)) return undefined;
  const spelled = records.same.get(card.id);
  if (spelled !== undefined) return spelled;
  return OTHER_GAMES.includes(card.game) ? records.base.get(part(card.id)) : undefined;
}

/** What an entry shows. */
export function shows(card: Entry, records: Records): Shows {
  if (isBase(card)) return { as: 'printed' };
  const base = baseOf(card, records);
  if (base !== undefined) {
    // First its own printed art, second the base card's by a check, else words. Never a model's picture.
    const own = records.own.get(card.id);
    if (records.artShown && own !== undefined) return { as: 'own', file: own };
    if (records.artShown && records.checks.get(card.id) === base) return { as: 'base', of: base };
    return { as: 'words' };
  }
  const picture = records.ai[card.id];
  if (records.aiShown && picture !== undefined) return { as: 'ai', picture };
  return { as: 'words' };
}
