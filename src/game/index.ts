/**
 * Look-ups over the entries, worked out once per card list: the entry behind
 * a link token, who names whom, the versions of a card, and how many entries
 * work with each token. The kit hands the cards over as a list; the card
 * details and the parts of the page in Site.tsx read them through this.
 */
import type { AnyCard } from '../kit/core/define.ts';
import type { Card } from './config.ts';
import { cardToken } from './relations.ts';

export interface EntryIndex {
  /** The entry behind a card token. */
  readonly byToken: ReadonlyMap<string, Card>;
  /** The entries whose text names the token. */
  readonly namedBy: ReadonlyMap<string, readonly Card[]>;
  /** The entries that are a version of the card behind the token. */
  readonly versions: ReadonlyMap<string, readonly Card[]>;
  /** How many entries work with the token, per game. */
  readonly worksWith: ReadonlyMap<string, Readonly<Record<string, number>>>;
}

const cache = new WeakMap<readonly AnyCard[], EntryIndex>();

export function entryIndex(list: readonly AnyCard[]): EntryIndex {
  const known = cache.get(list);
  if (known) return known;
  const cards = list as unknown as readonly Card[];
  const byToken = new Map<string, Card>();
  const namedBy = new Map<string, Card[]>();
  const versions = new Map<string, Card[]>();
  const worksWith = new Map<string, Record<string, number>>();
  const add = (map: Map<string, Card[]>, token: string, card: Card) => {
    const own = map.get(token);
    if (own) own.push(card);
    else map.set(token, [card]);
  };
  for (const card of cards) {
    byToken.set(cardToken(card.id), card);
    for (const token of card.names ?? []) add(namedBy, token, card);
    if (card.of) add(versions, card.of, card);
    for (const token of card.with ?? []) {
      const counts = worksWith.get(token) ?? {};
      counts[card.game] = (counts[card.game] ?? 0) + 1;
      worksWith.set(token, counts);
    }
  }
  const index = { byToken, namedBy, versions, worksWith };
  cache.set(list, index);
  return index;
}

/** Is the token a kind of card or a card colour, not one card? */
export function isClassToken(token: string): boolean {
  return token.startsWith('kind-') || token.startsWith('colour-');
}
