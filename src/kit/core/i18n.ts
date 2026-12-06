/**
 * Interface texts. Every text the kit shows is in one table per language
 * (`src/kit/i18n/`), and a game lays its own table over it.
 */
import { matchLanguage } from './language.ts';

export type Texts = Readonly<Record<string, string>>;

export interface Translator {
  readonly language: string;
  /** The tag the language's numbers, dates and plural forms go by: the language itself, unless the game names another. */
  readonly locale: string;
  /** The direction the language is written in. */
  readonly dir: 'ltr' | 'rtl';
  /** The text for a key, with `{name}` places filled in. A missing key shows itself. */
  (key: string, values?: Readonly<Record<string, string | number>>): string;
  has(key: string): boolean;
  /** Picks `<key>.one`, `<key>.other`… by the language's plural rule for `count`. */
  plural(key: string, count: number, values?: Readonly<Record<string, string | number>>): string;
  /** A number as the language writes it: `1,234` in English, `1 234` in French. */
  number(value: number, options?: Intl.NumberFormatOptions): string;
  /**
   * A day as the language writes it. Left to itself: the day, the month by name and the year. The day
   * is read and written in UTC, with the caller's own options as well, so that `2026-12-04` is the 4th
   * wherever the visitor is; a caller who shows a moment in the visitor's own time names the time zone.
   */
  date(value: Date | number | string, options?: Intl.DateTimeFormatOptions): string;
}

/** What a translator may be told of its language (`languageLocale` and `languageDir` in language.ts know both). */
export interface TranslatorSettings {
  readonly locale?: string;
  readonly dir?: 'ltr' | 'rtl';
}

/** The first of the tags that the device can write numbers and dates by: a made-up or unknown one falls to the next. */
function usable(tags: readonly string[]): string {
  for (const tag of tags) {
    try {
      if (Intl.NumberFormat.supportedLocalesOf([tag]).length > 0) return tag;
    } catch {
      // not a tag at all: the next one
    }
  }
  return 'en';
}

const WHOLE_DAY: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric' };

/** `tables` in order of preference: the first table that has the key wins. */
export function makeTranslator(language: string, tables: readonly Texts[], settings: TranslatorSettings = {}): Translator {
  const locale = settings.locale ?? language;
  const find = (key: string): string | undefined => {
    for (const table of tables) {
      const text = table[key];
      if (text !== undefined) return text;
    }
    return undefined;
  };
  const fill = (text: string, values?: Readonly<Record<string, string | number>>) =>
    values ? text.replace(/\{(\w+)\}/g, (whole, name: string) => String(values[name] ?? whole)) : text;

  let rules: Intl.PluralRules;
  try {
    rules = new Intl.PluralRules(language);
  } catch {
    rules = new Intl.PluralRules('en');
  }
  // Numbers and dates: by the language's tag where the device knows it, else by the language, else in English.
  const written = usable([locale, language]);

  const t = ((key, values) => fill(find(key) ?? key, values)) as Translator;
  Object.defineProperty(t, 'language', { value: language });
  Object.defineProperty(t, 'locale', { value: locale });
  Object.defineProperty(t, 'dir', { value: settings.dir ?? 'ltr' });
  t.has = (key) => find(key) !== undefined;
  t.plural = (key, count, values) => {
    const text = find(`${key}.${rules.select(count)}`) ?? find(`${key}.other`) ?? key;
    return fill(text, { count, ...values });
  };
  t.number = (value, options) => new Intl.NumberFormat(written, options).format(value);
  t.date = (value, options = WHOLE_DAY) => {
    const day = value instanceof Date ? value : new Date(value);
    // A day written as `2026-12-04` is midnight in UTC: written in the visitor's own time it would be
    // the day before, west of Greenwich. So UTC it is, unless the caller names a time zone.
    return Number.isNaN(day.getTime()) ? String(value) : new Intl.DateTimeFormat(written, { ...options, timeZone: options.timeZone ?? 'UTC' }).format(day);
  };
  return t;
}

/** The label of a field value: the game's text, else the value itself. */
export function valueLabel(t: Translator, field: string, value: string): string {
  const key = `value.${field}.${value}`;
  return t.has(key) ? t(key) : value;
}

/**
 * The first of the visitor's languages that the game has, else the game's default: the whole tag,
 * else (for Chinese) the same script, else the same language (`matchLanguage` in language.ts).
 * Which language a visit begins in is another question: `ownLanguage` there.
 */
export function pickLanguage(available: readonly string[], wanted: readonly string[]): string {
  for (const want of wanted) {
    const match = matchLanguage(available, want);
    if (match !== undefined) return match;
  }
  return available[0]!;
}

/**
 * The key under which a card's entry may say where each of its texts is from:
 * `"$from": { "text": "machine" }`. The words are the site's own; the kit hands them to the site's
 * part for the note (`note` in `Parts`) and reads nothing into them. It is no text of the card.
 */
export const FROM_KEY = '$from';

/**
 * Card translations: `{ "<card id>": { "<text field>": "…" } }`, and beside the texts of a card,
 * where the site wants to say it, what each is from (`FROM_KEY`).
 * Lays a language over the cards; anything not translated stays as it is.
 */
export type CardTranslations = Readonly<Record<string, Readonly<Record<string, string | Readonly<Record<string, string>>>>>>;

export function translateCards<Card extends { readonly id: string }>(
  cards: readonly Card[],
  translations: CardTranslations,
): Card[] {
  return cards.map((card) => {
    const own = translations[card.id];
    if (!own) return card;
    const { [FROM_KEY]: _from, ...texts } = own;
    return { ...card, ...texts };
  });
}

/** One text of a card that is shown in the language: its field, and what the language's file says it is from, when it says. */
export interface TranslatedText {
  readonly field: string;
  readonly from?: string;
}

/** The texts of one card that a file of translations holds, in the file's order. */
export function translatedTexts(translations: CardTranslations | null | undefined, id: string): TranslatedText[] {
  const own = translations?.[id];
  if (!own) return [];
  const said = own[FROM_KEY];
  const from: Readonly<Record<string, string>> = typeof said === 'object' && said !== null ? said : {};
  return Object.keys(own)
    .filter((field) => field !== FROM_KEY)
    .map((field) => (typeof from[field] === 'string' ? { field, from: from[field] } : { field }));
}
