/**
 * Interface texts. Every text the kit shows is in one table per language
 * (`src/kit/i18n/`), and a game lays its own table over it.
 */
export type Texts = Readonly<Record<string, string>>;

export interface Translator {
  readonly language: string;
  /** The text for a key, with `{name}` places filled in. A missing key shows itself. */
  (key: string, values?: Readonly<Record<string, string | number>>): string;
  has(key: string): boolean;
  /** Picks `<key>.one`, `<key>.other`… by the language's plural rule for `count`. */
  plural(key: string, count: number, values?: Readonly<Record<string, string | number>>): string;
}

/** `tables` in order of preference: the first table that has the key wins. */
export function makeTranslator(language: string, tables: readonly Texts[]): Translator {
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

  const t = ((key, values) => fill(find(key) ?? key, values)) as Translator;
  Object.defineProperty(t, 'language', { value: language });
  t.has = (key) => find(key) !== undefined;
  t.plural = (key, count, values) => {
    const text = find(`${key}.${rules.select(count)}`) ?? find(`${key}.other`) ?? key;
    return fill(text, { count, ...values });
  };
  return t;
}

/** The label of a field value: the game's text, else the value itself. */
export function valueLabel(t: Translator, field: string, value: string): string {
  const key = `value.${field}.${value}`;
  return t.has(key) ? t(key) : value;
}

/** The language to start in: the first of the visitor's that the game has, else the game's default. */
export function pickLanguage(available: readonly string[], wanted: readonly string[]): string {
  for (const want of wanted) {
    const exact = available.find((have) => have.toLowerCase() === want.toLowerCase());
    if (exact) return exact;
    const base = want.split('-')[0]!.toLowerCase();
    const close = available.find((have) => have.split('-')[0]!.toLowerCase() === base);
    if (close) return close;
  }
  return available[0]!;
}

/**
 * Card translations: `{ "<card id>": { "<text field>": "…" } }`.
 * Lays a language over the cards; anything not translated stays as it is.
 */
export type CardTranslations = Readonly<Record<string, Readonly<Record<string, string>>>>;

export function translateCards<Card extends { readonly id: string }>(
  cards: readonly Card[],
  translations: CardTranslations,
): Card[] {
  return cards.map((card) => {
    const own = translations[card.id];
    return own ? { ...card, ...own } : card;
  });
}
