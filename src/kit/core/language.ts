/**
 * Which language a page is shown in, and what its address says of it.
 *
 * Reading an address:
 *   1. it has `lang`: that language, for that view;
 *   2. no `lang`, and a search text: the first language. A link with a search text that names no
 *      language was made where the words were looked for in the first language; read in another
 *      it would lead to an empty list;
 *   3. neither: the visitor's own language, which is the one they picked (when it was kept), else
 *      the first of their browser's that the site begins a visit in by itself (`fromBrowser`), else
 *      the first language.
 *
 * Writing one: `lang` is in the address whenever the language shown is another than the address
 * would be read as without it. So a filtered list in the visitor's own language has no `lang`, and
 * whoever opens its address sees it in theirs. One case more: a language the visitor picked that
 * could not be kept in the browser (the question about Google Analytics is not answered yet) is
 * written too, and the address carries it until it can be kept.
 *
 * A `lang` in an address never changes what the visitor picked.
 */
import type { AnyGame } from './define.ts';

/** How the language shown was come by: named by the address, picked by the visitor, asked for by the browser, or the site's first. */
export type LanguageCame = 'address' | 'choice' | 'browser' | 'first';

type Languages = Pick<AnyGame, 'languages' | 'languageSettings'>;

/** Languages that are written from right to left, by the first part of their code. */
const RIGHT_TO_LEFT = ['ar', 'arc', 'ckb', 'dv', 'fa', 'he', 'ks', 'nqo', 'ps', 'sd', 'syr', 'ug', 'ur', 'yi'];
/** Scripts that are, where a code names its script (`ku-Arab`). */
const RIGHT_TO_LEFT_SCRIPTS = ['adlm', 'arab', 'hebr', 'nkoo', 'rohg', 'syrc', 'thaa'];

/** A language code as the kit takes one: letters, then parts of letters and digits, as `pt-BR`, `zh-Hant` or `qaa`. */
export const LANGUAGE_CODE = /^[A-Za-z]{2,8}(-[A-Za-z0-9]{1,8})*$/;

/** The direction a language is written in: what the game says of it, else what its code says. */
export function languageDir(game: Pick<AnyGame, 'languageSettings'>, language: string): 'ltr' | 'rtl' {
  const said = game.languageSettings?.[language]?.dir;
  if (said === 'ltr' || said === 'rtl') return said;
  const [base, ...rest] = language.toLowerCase().split('-');
  const script = rest.find((part) => part.length === 4);
  if (script !== undefined) return RIGHT_TO_LEFT_SCRIPTS.includes(script) ? 'rtl' : 'ltr';
  return RIGHT_TO_LEFT.includes(base!) ? 'rtl' : 'ltr';
}

/** The tag a language's dates, numbers and the order of names go by. */
export function languageLocale(game: Pick<AnyGame, 'languageSettings'>, language: string): string {
  return game.languageSettings?.[language]?.locale ?? language;
}

/** Chinese is two written languages: the script a code names, else the one its region writes. */
function chineseScript(parts: readonly string[]): 'hans' | 'hant' {
  if (parts.includes('hant')) return 'hant';
  if (parts.includes('hans')) return 'hans';
  return parts.some((part) => part === 'tw' || part === 'hk' || part === 'mo') ? 'hant' : 'hans';
}

/** Norwegian is asked for as `no` and as `nb`: one language here. (`nn` is another.) */
const baseOf = (code: string) => {
  const base = code.toLowerCase().split('-')[0]!;
  return base === 'no' ? 'nb' : base;
};

/**
 * The one of `available` that `wanted` asks for: the same tag, else (for Chinese) one in the same
 * script, else one of the same language. Undefined when the site has none.
 */
export function matchLanguage(available: readonly string[], wanted: string): string | undefined {
  const want = wanted.toLowerCase();
  const exact = available.find((have) => have.toLowerCase() === want);
  if (exact) return exact;
  const base = baseOf(want);
  const close = available.filter((have) => baseOf(have) === base);
  if (base === 'zh') {
    const script = chineseScript(want.split('-'));
    const written = close.find((have) => chineseScript(have.toLowerCase().split('-')) === script);
    if (written) return written;
  }
  return close[0];
}

/** The language of the site that the browser asks for first, when it asks for one the site has. */
export function browserLanguage(game: Languages, wanted: readonly string[]): string | undefined {
  for (const want of wanted) {
    const match = matchLanguage(game.languages, want);
    if (match !== undefined) return match;
  }
  return undefined;
}

/**
 * The visitor's own language: the one they picked (`kept`; null when none was kept or none may be
 * read), else the first of the browser's that the site has and begins a visit in, else the first
 * language. A language of the browser's that the site does not begin in is passed over: the next
 * one the browser asks for may be one the site does.
 */
export function ownLanguage(game: Languages, kept: string | null, wanted: readonly string[]): { readonly language: string; readonly came: LanguageCame } {
  const first = game.languages[0];
  if (kept !== null && game.languages.includes(kept)) return { language: kept, came: 'choice' };
  for (const want of wanted) {
    const match = matchLanguage(game.languages, want);
    if (match === undefined) continue;
    if (match === first) break;
    if (game.languageSettings?.[match]?.fromBrowser === true) return { language: match, came: 'browser' };
  }
  return { language: first, came: 'first' };
}

/** What an address is read as: see the rule at the top. `own` is the visitor's own language (`ownLanguage`). */
export function readLanguage(
  game: Languages,
  address: { readonly lang?: string; readonly q: string },
  own: { readonly language: string; readonly came: LanguageCame },
): { readonly language: string; readonly came: LanguageCame } {
  if (address.lang !== undefined && game.languages.includes(address.lang)) return { language: address.lang, came: 'address' };
  if (address.q.trim() !== '') return { language: game.languages[0], came: 'first' };
  return own;
}

/**
 * The `lang` an address needs for the language shown, or undefined where it needs none. `carried`:
 * the language is a pick of the visitor's that could not be kept, and rides in the address.
 */
export function writtenLanguage(game: Languages, shown: string, q: string, own: string, carried = false): string | undefined {
  if (game.languages.length < 2) return undefined;
  const read = q.trim() !== '' ? game.languages[0] : own;
  return carried || shown !== read ? shown : undefined;
}
