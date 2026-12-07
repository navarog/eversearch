/**
 * The printed values that the publisher's documents leave out and two card lists made by players agree
 * on (data/players.json, which `npm run players:pull` writes by the rule of agreed.ts), for the page: the
 * values of an entry, the lists, and what is shown of each box.
 *
 * By name: the bundler then ships these three values and not the record around them (the checksum of
 * the comparison, what stays off), which is for a reader of the repository and for the tests.
 */
import { boxes, cards, lists } from '../../data/players.json';
import type { Resource } from './frame/text.ts';

/** A value with the repositories of the lists that state it. */
export interface Agreed<Value> {
  readonly is: Value;
  readonly lists: readonly string[];
}

/** What the lists agree on for one entry: each value is there only where they do. */
export interface PlayersValues {
  readonly id: string;
  readonly colour?: Agreed<string>;
  readonly cost?: Agreed<Partial<Readonly<Record<Resource, number>>>>;
  readonly points?: Agreed<number>;
  /** Unique (true) or Common (false). */
  readonly unique?: Agreed<boolean>;
  readonly copies?: Agreed<number>;
  /** The id of the card of the base game that a card of Legends goes with. */
  readonly base?: Agreed<string>;
}

/** The values in the order the page shows them. */
export const PLAYERS_FIELDS = ['colour', 'points', 'cost', 'unique', 'copies', 'base'] as const;
export type PlayersField = (typeof PLAYERS_FIELDS)[number];

export interface PlayersList {
  readonly repository: string;
  readonly by: string;
  /** What the list is: a text of the table names each (`es.players.what.…`). */
  readonly what: string;
  /** The licence its repository states; null where it states none. */
  readonly licence: string | null;
  readonly address: string;
  readonly notFor?: Partial<Readonly<Record<PlayersField, unknown>>>;
}

export interface PlayersBox {
  readonly box: string;
  /** How many critters and constructions the box has on this site. */
  readonly entries: number;
  /** How many of them show a value: fewer than `entries` where the lists agree on a part of the box alone. */
  readonly cards: number;
  /** How many values of each kind are shown for them. */
  readonly values: Partial<Readonly<Record<PlayersField, number>>>;
  /** Where copies are shown: what they add up to, and the rulebook's count of the box, which is as many. */
  readonly copies?: { readonly sum: number; readonly counted: string };
}

const byId = new Map((cards as readonly PlayersValues[]).map((card) => [card.id, card]));

/** The values of an entry that are from players' card lists, or nothing for an entry that has none. */
export const playersOf = (id: string): PlayersValues | undefined => byId.get(id);

/**
 * Whether a card of the list shows such a value: the list has an entry's colour and its points, each
 * with an asterisk after it (CardFace.tsx), and the line under the list says what the asterisk stands
 * for (parts.tsx).
 */
export function starredInList(id: string): boolean {
  const values = byId.get(id);
  return values !== undefined && (values.colour !== undefined || values.points !== undefined);
}

export const PLAYERS_LISTS = lists as readonly PlayersList[];
export const PLAYERS_BOXES = boxes as readonly PlayersBox[];
