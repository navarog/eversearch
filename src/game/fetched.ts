/**
 * The days on which the data repository fetched the publisher's documents, and how the page says them:
 * the note on what is missing and the list of the documents on the credits page. The data repository
 * records a day for each document. The page says "as the publisher's documents stood …", and that may
 * name one day only when every document was fetched on it. The words around a day are texts of the
 * table, and the caller hands over its translator. In English the day is written with the day first,
 * "3 December 2026"; in another language as that language writes a day.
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

/** What says a day and a sentence about it in a language: the translator of the page (speak.ts, or the kit's). */
export interface Says {
  (key: string, values?: Readonly<Record<string, string | number>>): string;
  date(value: string): string;
  /** The code of the language the translator speaks. */
  readonly language: string;
}

/**
 * The site's English writes a day of the record with the day first, as Britain does. The kit's
 * translator writes an English day with the month first ("December 3, 2026"), so the form is named here.
 */
const ENGLISH_DAY = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

/** A day of the record as the page says it in its language: "3 December 2026" for 2026-12-03 in English, and in another language as its translator writes a day. */
export function fetchedDay(day: string, t: Says): string {
  return t.language === 'en' ? ENGLISH_DAY.format(new Date(`${day}T00:00:00Z`)) : t.date(day);
}

/** "on 3 December 2026", or "between 3 December 2026 and 10 January 2027" when the days differ: the texts `es.fetched.on` and `es.fetched.between`. */
export function fetchedWhen(days: FetchedDays, t: Says): string {
  return days.first === days.last ? t('es.fetched.on', { day: fetchedDay(days.last, t) }) : t('es.fetched.between', { first: fetchedDay(days.first, t), last: fetchedDay(days.last, t) });
}
