/**
 * When a printed value that the publisher's documents leave out is shown from card lists made by
 * players (ruled by the site's owner, 5 Dec 2026): only where two lists that do not copy one another
 * say the same. This file is the rule alone, with no value of a card in it.
 * `src/game/import-players.mjs` applies it to a comparison of the lists and writes data/players.json;
 * test/players.test.mjs holds that record to it.
 *
 * A witness is what one of the lists the site counts states, for a field that list is counted for.
 * Whatever else states the value is none. A rulebook that someone typed out is the publisher's text at
 * second hand: a value whose second witness it would be has one witness, and stays off. Two lists of
 * one author are one witness. Witnesses that differ leave the value off, however many of them agree.
 */

export interface PlayersList {
  /** The list's name on this site: its repository, as its host names it. */
  readonly repository: string;
  /** Who made it. Two lists of one author are one witness. */
  readonly by: string;
  /** The fields its statements are not counted for. */
  readonly notFor?: readonly string[];
}

export interface Statement {
  /** What states the value: the `repository` of a list, or the name of anything else. */
  readonly list: string;
  readonly value: unknown;
}

export type Verdict =
  | { readonly agreed: true; readonly value: unknown; readonly lists: readonly string[] }
  | { readonly agreed: false; readonly why: 'no witness' | 'one witness' | 'the witnesses differ' };

/** A value as one text, the same whatever the order of its keys: two values are the same when their texts are. */
export function written(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(written).join(',')}]`;
  if (value !== null && typeof value === 'object') {
    const pairs = Object.entries(value as Record<string, unknown>).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${pairs.map(([key, part]) => `${JSON.stringify(key)}:${written(part)}`).join(',')}}`;
  }
  return JSON.stringify(value) ?? 'undefined';
}

/** The statements that are witnesses for a field: of a list the site counts, which is counted for that field. */
export function witnesses(field: string, stated: readonly Statement[], lists: readonly PlayersList[]): Statement[] {
  return stated.filter((statement) => {
    const list = lists.find((known) => known.repository === statement.list);
    return list !== undefined && !(list.notFor ?? []).includes(field);
  });
}

/** Whether a value may be shown: two witnesses of two authors, and no witness that says otherwise. */
export function verdict(field: string, stated: readonly Statement[], lists: readonly PlayersList[]): Verdict {
  const counted = witnesses(field, stated, lists);
  if (counted.length === 0) return { agreed: false, why: 'no witness' };
  const values = new Set(counted.map((statement) => written(statement.value)));
  if (values.size > 1) return { agreed: false, why: 'the witnesses differ' };
  const authors = new Set(counted.map((statement) => lists.find((known) => known.repository === statement.list)!.by));
  if (authors.size < 2) return { agreed: false, why: 'one witness' };
  // In the order the site names its lists, each once.
  const named = lists.map((list) => list.repository).filter((repository) => counted.some((statement) => statement.list === repository));
  return { agreed: true, value: counted[0]!.value, lists: named };
}

/**
 * Whether a value that the rule leaves off would be on if something that is no witness counted as one:
 * the statements of `other` (a typed-out rulebook) taken as a list of an author of its own. Such a value
 * has one source, and the import names each.
 */
export function needs(field: string, stated: readonly Statement[], lists: readonly PlayersList[], other: string): boolean {
  if (verdict(field, stated, lists).agreed) return false;
  return verdict(field, stated, [...lists, { repository: other, by: other }]).agreed;
}
