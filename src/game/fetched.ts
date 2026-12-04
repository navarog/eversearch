/**
 * The days on which the data repository fetched the publisher's documents, and how the page says them:
 * the note on what is missing and the list of the documents on the credits page. The data repository
 * records a day for each document. The page says "as the publisher's documents stood …", and that may
 * name one day only when every document was fetched on it.
 *
 * Read by Node as it is (the import and the tests use it): erasable TypeScript only.
 */

export interface FetchedDays {
  /** The earliest day a document was fetched, as YYYY-MM-DD. */
  readonly first: string;
  /** The latest. The same day as `first` when all were fetched on one day. */
  readonly last: string;
}

const DAY = /^\d{4}-\d\d-\d\d$/;

/** The earliest and the latest day in the data repository's list of sources. Every source has to name its day. */
export function fetchedDays(sources: readonly { readonly id: string; readonly fetched?: unknown }[]): FetchedDays {
  if (sources.length === 0) throw new Error('the list of sources is empty: no day on which a document was fetched');
  const days: string[] = [];
  for (const source of sources) {
    if (typeof source.fetched !== 'string' || !DAY.test(source.fetched)) {
      throw new Error(`the source "${source.id}" does not name the day it was fetched (YYYY-MM-DD)`);
    }
    days.push(source.fetched);
  }
  days.sort();
  return { first: days[0]!, last: days[days.length - 1]! };
}

/** A day of the record as the page says it: "3 December 2026" for 2026-12-03. */
export function fetchedDay(day: string): string {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
}

/** "on 3 December 2026", or "between 3 December 2026 and 10 January 2027" when the days differ. */
export function fetchedWhen(days: FetchedDays): string {
  return days.first === days.last ? `on ${fetchedDay(days.last)}` : `between ${fetchedDay(days.first)} and ${fetchedDay(days.last)}`;
}
