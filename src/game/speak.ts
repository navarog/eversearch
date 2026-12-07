/**
 * The words of the site's own parts beside the kit's page (Site.tsx), in the language the kit shows.
 *
 * Those parts are not in the kit's tree, where the kit hands a part its texts (`useKit`), so they
 * have a translator of their own for each language of the site: the language's table, then the
 * first language's, then the kit's own texts, with the tag and the direction the config names for
 * it. That is how the kit builds its own (src/kit/main.tsx), so a text, a number and a date read the
 * same on both sides of the page.
 *
 * Which language is shown is the kit's to say, and it says so on the page: `<html lang>`, set
 * before its first draw and with every pick (docs/KIT.md, "add a language"). A site in more than
 * one language watches that attribute here and draws its parts again when it changes. The watch
 * begins when this file is read, which is before the kit has spoken: its first word comes before
 * the kit's first draw, so the parts enter the page in the language of the page. A site in one
 * language watches nothing and reads nothing: there is one translator, the first language's.
 *
 * The names of the cards in a language are in its file of card texts, which the kit loads when the
 * language is shown (data.ts). The same file is asked for here, by the same loader, so a browser
 * fetches it once; until it is in, a card is named as the first language names it.
 *
 * Read by Node as it is (the tests use `translatorOf` and `wordsOf`): erasable TypeScript only, no React.
 */
import { makeTranslator, type CardTranslations, type Translator } from '../kit/core/i18n.ts';
import { languageDir, languageLocale } from '../kit/core/language.ts';
import { en } from '../kit/i18n/en.ts';
import { game, linkName } from './config.ts';
import { translations } from './data.ts';

const FIRST: string = game.languages[0];
const made = new Map<string, Translator>();

/** The translator of one of the site's languages. A code the site does not have is the first language. */
export function translatorOf(language: string): Translator {
  const code = (game.languages as readonly string[]).includes(language) ? language : FIRST;
  let translator = made.get(code);
  if (!translator) {
    const texts: Readonly<Record<string, Readonly<Record<string, string>>>> = game.texts;
    translator = makeTranslator(code, [texts[code] ?? {}, texts[FIRST] ?? {}, en], { locale: languageLocale(game, code), dir: languageDir(game, code) });
    made.set(code, translator);
  }
  return translator;
}

/** What the site's own parts are drawn from: the language of the page, and its card texts once they are in. */
export interface Spoken {
  readonly language: string;
  /** The language's file of card texts; null in the first language, and until the file is loaded. */
  readonly cards: CardTranslations | null;
}

let now: Spoken = { language: FIRST, cards: null };
const listeners = new Set<() => void>();
const loaded = new Map<string, CardTranslations>();
const loaders: Readonly<Record<string, (() => Promise<{ default: unknown }>) | undefined>> = translations;

function speak(language: string): void {
  now = { language, cards: loaded.get(language) ?? null };
  listeners.forEach((listener) => listener());
  if (language === FIRST || loaded.has(language)) return;
  void loaders[language]?.().then(
    (file) => {
      loaded.set(language, file.default as CardTranslations);
      if (now.language === language) speak(language);
    },
    // The kit asks for the same file and deals with one that does not come; the names stay the first language's.
    () => undefined,
  );
}

if (game.languages.length > 1 && typeof document !== 'undefined') {
  const page = document.documentElement;
  const read = () => {
    const said = (game.languages as readonly string[]).includes(page.lang) ? page.lang : FIRST;
    if (said !== now.language) speak(said);
  };
  new MutationObserver(read).observe(page, { attributes: true, attributeFilter: ['lang'] });
  read();
}

/** The language the page is in and its card texts, for `useSyncExternalStore`: the same object until either changes. */
export const spoken = (): Spoken => now;
export function subscribeLanguage(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * The values of a text with each number written as the language writes it (`1,234`, `1 234`): a
 * count of the site's own, never a value printed on a card.
 */
export function written(t: Translator, values: Readonly<Record<string, string | number>>): Record<string, string> {
  return Object.fromEntries(Object.entries(values).map(([name, value]) => [name, typeof value === 'number' ? t.number(value) : value]));
}

/** A sentence that goes by a count (`<key>.one`, `<key>.other`), with the count and every other number written as the language writes them. */
export function byCount(t: Translator, key: string, count: number, values?: Readonly<Record<string, string | number>>): string {
  return t.plural(key, count, { ...(values ? written(t, values) : {}), count: t.number(count) });
}

/**
 * What an element says of itself when it shows a value of the record that is written in the first
 * language whatever the page is in: the title of a document, an address, a checksum, the name of a
 * repository. On a page in another language it names the first language and runs its way (`lang`,
 * `dir`), so a screen reader reads it in the right voice and a stop at its end stays at its end. On
 * a page in the first language it says nothing.
 */
export function ofRecord(t: Translator): { lang?: string; dir?: 'ltr' | 'rtl' } {
  return t.language === FIRST ? {} : { lang: FIRST, dir: languageDir(game, FIRST) };
}

/**
 * What an element says of itself when its words are the table's and it stands inside a value of the
 * record (a sign with its name, inside the words of a printed card): the language of the page again.
 * On a page in the first language it says nothing.
 */
export function ofPage(t: Translator): { lang?: string } {
  return t.language === FIRST ? {} : { lang: t.language };
}

/**
 * Such a value inside a sentence of the table: set apart from the words around it, so that it runs
 * its own way where the sentence runs the other (the two signs are U+2068 and U+2069, which a
 * browser draws as nothing). In the first language the value is as it is.
 */
export function apart(t: Translator, value: string): string {
  return t.language === FIRST ? value : `\u2068${value}\u2069`;
}

/** The words of one language for the site's own parts: its translator, and its texts with their numbers written its way. */
export interface Words {
  readonly t: Translator;
  /** A text of the table with its places filled, each number as the language writes it. */
  say(key: string, values?: Readonly<Record<string, string | number>>): string;
}

const words = new Map<string, Words>();
export function wordsOf(language: string): Words {
  const t = translatorOf(language);
  let own = words.get(t.language);
  if (!own) {
    own = { t, say: (key, values) => t(key, values ? written(t, values) : undefined) };
    words.set(t.language, own);
  }
  return own;
}

/**
 * What a link's token is called in a language. A card is called by its name there, which the caller
 * hands over (the name in the language's card texts); a kind or a colour by the language's text for it
 * (`value.with.<token>`, which the first language's table has for every token).
 */
export function linkWords(t: Translator, token: string, name?: string): string {
  if (name !== undefined) return name;
  return t.has(`value.with.${token}`) ? t(`value.with.${token}`) : linkName(token);
}
