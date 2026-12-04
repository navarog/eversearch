/**
 * What the data repository says its sources were used for (`usedFor` in its sources.json), as the note
 * of data/everdell-data.json sums it up for the documents that no entry names: used for counts of cards,
 * for rules of the game and for checks, or not used for the data and listed for reference. The import
 * writes the two numbers into the note. Every rulebook that was used was used for a count of cards, so
 * that is the word it looks for: a source whose words name no count and do not say "Not used for the
 * data" stops it, because the note would say of that document what nobody has read. What else the words
 * name (a rule, a check of names) is for a person to read: test/publish.test.mjs keeps the words of each
 * document, and with the data repository at hand it fails when one of them differs.
 *
 * Read by Node as it is (the import and the tests use it): erasable TypeScript only.
 */

export interface SourceUse {
  readonly id: string;
  readonly usedFor?: unknown;
}

export interface OthersUse {
  /** The documents that no entry names and that were used: each for a count of cards, some for a rule or a check as well. */
  readonly counts: string[];
  /** The documents that were not used for the data: the data repository lists them for reference. */
  readonly notUsed: string[];
}

/** "Not used for the data: its cards are in the Archive … Listed for reference." */
const NOT_USED = /^Not used for the data\b/;
/** A list of components, card counts, the copies of a card. */
const COUNTS = /component list|card counts|copies/i;

/** The sources that no entry names (`cited` holds the ones the entries do name), by what they were used for. */
export function othersUse(sources: readonly SourceUse[], cited: ReadonlySet<string>): OthersUse {
  const counts: string[] = [];
  const notUsed: string[] = [];
  for (const source of sources) {
    if (cited.has(source.id)) continue;
    const words = typeof source.usedFor === 'string' ? source.usedFor : '';
    if (NOT_USED.test(words)) notUsed.push(source.id);
    else if (COUNTS.test(words)) counts.push(source.id);
    else {
      throw new Error(`the source "${source.id}" is named by no entry, and what it was used for is neither a count of cards nor "Not used for the data": ${JSON.stringify(source.usedFor)}`);
    }
  }
  return { counts, notUsed };
}
