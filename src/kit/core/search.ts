/**
 * Search index, written by hand (docs/DESIGN.md in cardsearch-kit has the
 * measurements against two libraries).
 *
 * Every word of every searchable field goes into a small vocabulary. A query
 * word matches a vocabulary word exactly, as its beginning, somewhere inside
 * it, or with a typo or two; each way has its own score. A card must match
 * every word of the query. Accents and case never matter.
 *
 * On top of the words: a card of which a short field is the query, whole (its
 * name, another name it goes by, its number), comes before a card that has the
 * same words among others, and a typo of a whole name before a typo of the
 * beginning of a longer one. A number field with a search weight is searched by
 * its digits, and zeros in front of a number count on neither side: `7` finds
 * the card numbered 007, and `007` the one that costs 7.
 */
import type { AnyCard, Fields } from './define.ts';
import { plainText, words } from './text.ts';

export interface SearchIndex {
  /** The vocabulary. */
  readonly terms: readonly string[];
  /** For each term: card index followed by weight, flattened. */
  readonly postings: readonly (readonly number[])[];
  /**
   * Two neighbouring words of a short field written as one ("vanekite" for Vane Kite), where that is
   * no word of the vocabulary, with their postings. They are looked at only when a word matches
   * nothing as typed: found inside like other words, they would hide a typo ("rreef" is inside
   * "emberreef", and is a typo of "reef").
   */
  readonly joins: readonly string[];
  readonly joinPostings: readonly (readonly number[])[];
  /**
   * The short fields, whole: their words joined by a space, each with the card index and weight
   * of every card that has such a field, flattened.
   */
  readonly wholes: ReadonlyMap<string, readonly number[]>;
  readonly size: number;
}

export interface SearchHit {
  /** Index of the card in the list the index was built from. */
  readonly index: number;
  readonly score: number;
}

const EXACT = 1;
const PREFIX = 0.8;
const INSIDE = 0.55;
const TYPO = 0.45;
const TWO_TYPOS = 0.3;
/** How much more a match counts when the query is the whole of a short field and not a part of it. */
const WHOLE = 1.5;
/** Words shorter than this are matched inside other words only when nothing else is found. */
const MIN_INSIDE = 3;
/** Words shorter than this get no typo tolerance: too many false friends. */
const MIN_TYPO = 4;
/** From this length on, two typos are forgiven. */
const MIN_TWO_TYPOS = 8;
/** A field of this many words at the most is a name or a number, not a text: it can be matched whole. */
const SHORT_FIELD = 6;

/** A number without the zeros in front of it ("007" is "7", "0" stays "0"); any other word as it is. */
function withoutZeros(word: string): string {
  return /^0+\d+$/.test(word) ? word.replace(/^0+(?=\d)/, '') : word;
}

const typosAllowed = (length: number): number => (length >= MIN_TWO_TYPOS ? 2 : length >= MIN_TYPO ? 1 : 0);

export function buildIndex(
  cards: readonly AnyCard[],
  fields: Fields,
  icons: Readonly<Record<string, { readonly alt: string }>> = {},
): SearchIndex {
  const searched: [string, number][] = [];
  for (const [key, def] of Object.entries(fields)) {
    if ((def.kind === 'text' || def.kind === 'number') && def.search) searched.push([key, def.search]);
  }

  const byTerm = new Map<string, Map<number, number>>();
  const byJoin = new Map<string, Map<number, number>>();
  const byWhole = new Map<string, Map<number, number>>();
  const note = (into: Map<string, Map<number, number>>, term: string, index: number, weight: number) => {
    let docs = into.get(term);
    if (!docs) into.set(term, (docs = new Map()));
    if (weight > (docs.get(index) ?? 0)) docs.set(index, weight);
  };
  cards.forEach((card, index) => {
    for (const [key, weight] of searched) {
      const value = card[key];
      const text = typeof value === 'number' ? String(value) : typeof value === 'string' ? plainText(value, icons) : '';
      if (text === '') continue;
      const found = words(text);
      for (const term of found) {
        note(byTerm, term, index, weight);
        // A number is found with and without the zeros in front of it.
        const bare = withoutZeros(term);
        if (bare !== term) note(byTerm, bare, index, weight);
      }
      if (found.length > SHORT_FIELD) continue;
      // A name of two words is also typed as one ("vanekite" for Vane Kite).
      for (let i = 0; i + 1 < found.length; i++) note(byJoin, found[i]! + found[i + 1]!, index, weight);
      note(byWhole, found.map(withoutZeros).join(' '), index, weight);
    }
  });

  const flat = (docs: Map<number, number>): number[] => {
    const list: number[] = [];
    for (const [index, weight] of docs) list.push(index, weight);
    return list;
  };
  // Two words that, written as one, are a word of the vocabulary are found as that word.
  for (const [join, docs] of byJoin) {
    if (!byTerm.has(join)) continue;
    for (const [index, weight] of docs) note(byTerm, join, index, weight);
    byJoin.delete(join);
  }
  const terms = [...byTerm.keys()].sort();
  const postings = terms.map((term) => flat(byTerm.get(term)!));
  const joins = [...byJoin.keys()].sort();
  const joinPostings = joins.map((join) => flat(byJoin.get(join)!));
  const wholes = new Map<string, readonly number[]>();
  for (const [whole, docs] of byWhole) wholes.set(whole, flat(docs));
  return { terms, postings, joins, joinPostings, wholes, size: cards.length };
}

/** Cards matching every word of the query, best first. An empty query matches nothing. */
export function search(index: SearchIndex, query: string): SearchHit[] {
  const typed = words(query);
  const queryWords = [...new Set(typed)];
  if (queryWords.length === 0) return [];

  let total: Map<number, number> | null = null;
  // Whether a word was found only by what is forgiven: two words typed as one, a typo.
  const forgiven = { any: false };
  for (const word of queryWords) {
    const scores = scoreWord(index, word, forgiven);
    if (total === null) {
      total = scores;
    } else {
      // Keep only the cards that also match this word.
      for (const [card, score] of total) {
        const more = scores.get(card);
        if (more === undefined) total.delete(card);
        else total.set(card, score + more);
      }
    }
    if (total.size === 0) return [];
  }
  raiseWholes(index, typed.map(withoutZeros).join(' '), queryWords.length, total!, forgiven.any);

  const hits: SearchHit[] = [];
  for (const [card, score] of total!) hits.push({ index: card, score });
  return hits.sort((a, b) => b.score - a.score || a.index - b.index);
}

/**
 * Raises the cards of which a short field is the query, whole: "tallyman" means the card also
 * called Tallyman before the one with "Tallyman" among the words of its name, and `5` the card
 * that costs 5 before the cards that say 5 somewhere. A whole field that is a typo or two away
 * counts as well, when none is the query as typed and a word of the query had to be forgiven a
 * typo to be found at all (`typos`): words that are all found as typed are taken at their word,
 * and the fields are not gone through for them. Only cards that were found are raised: this finds
 * nothing by itself.
 */
function raiseWholes(index: SearchIndex, key: string, wordCount: number, total: Map<number, number>, typos: boolean): void {
  const raise = (list: readonly number[], quality: number) => {
    for (let i = 0; i < list.length; i += 2) {
      const before = total.get(list[i]!);
      if (before === undefined) continue;
      const score = WHOLE * quality * list[i + 1]! * wordCount;
      if (score > before) total.set(list[i]!, score);
    }
  };
  const same = index.wholes.get(key);
  if (same) {
    raise(same, EXACT);
    return;
  }
  const maxTypos = typos ? typosAllowed(key.length) : 0;
  if (maxTypos === 0) return;
  for (const [whole, list] of index.wholes) {
    if (Math.abs(whole.length - key.length) > maxTypos) continue;
    const away = typoDistances(key, whole, maxTypos)[1];
    if (away <= maxTypos) raise(list, away <= 1 ? TYPO : TWO_TYPOS);
  }
}

/**
 * Best score per card for one query word. Typos are a fallback: they are only
 * forgiven when the word, as typed, matches nothing. A correctly spelt "ball"
 * must not also bring every "bell" and "wall". Two words typed as one are
 * looked for at the same moment, and for the same reason no sooner.
 */
function scoreWord(index: SearchIndex, word: string, forgiven: { any: boolean }): Map<number, number> {
  const scores = new Map<number, number>();
  const { terms, postings, joins, joinPostings } = index;
  const addFrom = (list: readonly number[], quality: number) => {
    for (let i = 0; i < list.length; i += 2) {
      const card = list[i]!;
      const score = quality * list[i + 1]!;
      if (score > (scores.get(card) ?? 0)) scores.set(card, score);
    }
  };
  const add = (t: number, quality: number) => addFrom(postings[t]!, quality);
  const asTyped = (typed: string) => {
    for (let t = 0; t < terms.length; t++) {
      const quality = matchQuality(typed, terms[t]!);
      if (quality > 0) add(t, quality);
    }
  };

  asTyped(word);
  if (scores.size > 0) return scores;
  // A number typed with zeros that the data does not have.
  const bare = withoutZeros(word);
  if (bare !== word) {
    asTyped(bare);
    if (scores.size > 0) return scores;
  }
  // One or two letters that begin no word: inside a word, then.
  if (word.length < MIN_INSIDE) {
    for (let t = 0; t < terms.length; t++) if (terms[t]!.includes(word)) add(t, INSIDE);
    return scores;
  }

  // Nothing as typed: two words written as one, or their beginning;
  forgiven.any = true;
  for (let j = 0; j < joins.length; j++) {
    if (joins[j] === word) addFrom(joinPostings[j]!, EXACT);
    else if (joins[j]!.startsWith(word)) addFrom(joinPostings[j]!, PREFIX);
  }
  // and typos, in a word or in two written as one.
  const maxTypos = typosAllowed(word.length);
  if (maxTypos === 0) return scores;
  const withTypos = (term: string, list: readonly number[]) => {
    const typos = typoDistance(word, term, maxTypos);
    if (typos <= maxTypos) addFrom(list, typos <= 1 ? TYPO : TWO_TYPOS);
  };
  for (let t = 0; t < terms.length; t++) withTypos(terms[t]!, postings[t]!);
  for (let j = 0; j < joins.length; j++) withTypos(joins[j]!, joinPostings[j]!);
  return scores;
}

/** How well a query word matches a vocabulary word as typed: 0 (not at all) to 1 (the same word). */
export function matchQuality(word: string, term: string): number {
  if (term === word) return EXACT;
  if (term.startsWith(word)) return PREFIX;
  if (word.length >= MIN_INSIDE && term.includes(word)) return INSIDE;
  return 0;
}

/**
 * The number of typos between a query word and a vocabulary word, or the part
 * of a longer vocabulary word typed so far ("screwdirv" is one typo away from
 * the start of "screwdriver"). A swap of two neighbouring letters counts as
 * one typo. Returns `max + 1` when there are more than `max`.
 */
export function typoDistance(word: string, term: string, max: number): number {
  return typoDistances(word, term, max)[0];
}

/**
 * Two counts of typos between a query word and a vocabulary word: to the best
 * beginning of the vocabulary word (the whole word included), and to the whole
 * word. Each is `max + 1` when there are more than `max`.
 */
export function typoDistances(word: string, term: string, max: number): [best: number, whole: number] {
  const la = word.length;
  // Letters of the term beyond this cannot belong to what was typed.
  const lb = Math.min(term.length, la + max);
  if (lb < la - max) return [max + 1, max + 1];

  let beforePrevious: number[] = [];
  let previous: number[] = Array.from({ length: lb + 1 }, (_, j) => j);
  for (let i = 1; i <= la; i++) {
    const current: number[] = [i];
    let rowBest = i;
    for (let j = 1; j <= lb; j++) {
      const same = word.charCodeAt(i - 1) === term.charCodeAt(j - 1);
      let value = Math.min(previous[j]! + 1, current[j - 1]! + 1, previous[j - 1]! + (same ? 0 : 1));
      if (
        i > 1 &&
        j > 1 &&
        word.charCodeAt(i - 1) === term.charCodeAt(j - 2) &&
        word.charCodeAt(i - 2) === term.charCodeAt(j - 1)
      ) {
        value = Math.min(value, beforePrevious[j - 2]! + 1);
      }
      current.push(value);
      if (value < rowBest) rowBest = value;
    }
    if (rowBest > max) return [max + 1, max + 1];
    beforePrevious = previous;
    previous = current;
  }
  // The best of: the whole term, or a beginning of it about as long as the word.
  let best = max + 1;
  for (let j = Math.max(0, la - max); j <= lb; j++) if (previous[j]! < best) best = previous[j]!;
  const whole = lb === term.length ? Math.min(previous[lb]!, max + 1) : max + 1;
  return [best, whole];
}
