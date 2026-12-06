/**
 * What is printed on the 48 critters and constructions of Everdell's base game (data/printed.json, which
 * `npm run printed:pull` writes), and the short line of what each card's picture shows
 * (data/picture-words.json). The frame of a card is drawn from these.
 */
import { cards } from '../../data/printed.json';
import { cards as words } from '../../data/picture-words.json';
import type { Resource } from './frame/text.ts';

export { RESOURCES, SHORT_FOR, pieces, splitPrinted, type Piece, type PrintedText, type Resource } from './frame/text.ts';

export type Colour = 'tan' | 'green' | 'red' | 'blue' | 'purple';

export interface Printed {
  readonly id: string;
  /** The name on the card: the site's entry has another for two cards. */
  readonly name: string;
  readonly type: 'critter' | 'construction';
  readonly colour: Colour;
  /** "UNIQUE CRITTER" and the like. */
  readonly line: string;
  readonly unique: boolean;
  readonly points: number;
  readonly copies: number;
  readonly cost: Partial<Readonly<Record<Resource, number>>>;
  readonly pairing: string;
  /** The words on the card, a symbol in square brackets. */
  readonly text: string;
  readonly flavour?: string;
  /** The sentence of the card's page for its printed sign OPEN. */
  readonly open?: string;
  readonly shows: string;
  readonly animal?: string;
  readonly portrait?: string;
  /** The card's page on the rules site Dized, and the day it was read. */
  readonly page: string;
  readonly read: string;
}

const byId = new Map((cards as readonly Printed[]).map((card) => [card.id, card]));

/** The printed card of an entry, or nothing for an entry that is not one of the 48. */
export const printedOf = (id: string): Printed | undefined => byId.get(id);

/** The short line of what a card's picture shows. */
export const pictureWords = (id: string): string | undefined => (words as Readonly<Record<string, string>>)[id];
