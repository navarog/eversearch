/**
 * The line of a first visit, in a site with more than one language, where the browser asks for
 * another language of the site than its first.
 *
 * A language the site begins a visit in by itself (`fromBrowser`): the page is in it, and the line
 * says so in that language, with two buttons: the first language, and "Keep <language>". Any other
 * language of the site that the browser asks for: the page stays in the first language, and the line
 * offers that language, in that language, with one button.
 *
 * It is one line under the search, no banner, and it goes when the visitor has picked a language,
 * with one of its buttons or in the choice of languages. A pick is kept as every pick is: in the
 * browser, or in the address while the question about Google Analytics is not answered. A browser
 * that asks for the first language, and an address that names a language, see no line.
 *
 * A site in one language is sent nothing of this (`KIT_MANY`).
 */
import { useSyncExternalStore } from 'react';
import { useKit } from '../app/context.tsx';
import { languageDir } from '../core/language.ts';
import { en } from '../i18n/en.ts';

export function FirstVisit() {
  const { game, t, language, languageCame, browserLanguage, setLanguage, store } = useKit();
  const chosen = useSyncExternalStore(store.subscribe, store.languageChosen);
  const first = game.languages[0];
  if (chosen) return null;
  /** What a language calls itself. */
  const nameOf = (code: string) => game.texts[code]?.[`language.${code}`] ?? (en as Readonly<Record<string, string>>)[`language.${code}`] ?? code;

  if (languageCame === 'browser' && language !== first) {
    return (
      <div className="kit-visit" data-first-visit="shown">
        <p>{t('visit.shown', { language: nameOf(language) })}</p>
        <div className="kit-visit__buttons">
          <button type="button" className="kit-button" lang={first} dir={languageDir(game, first)} data-first-visit-language={first} onClick={() => setLanguage(first)}>
            {nameOf(first)}
          </button>
          <button type="button" className="kit-button" data-first-visit-language={language} onClick={() => setLanguage(language)}>
            {t('visit.keep', { language: nameOf(language) })}
          </button>
        </div>
      </div>
    );
  }
  if (languageCame === 'first' && browserLanguage !== undefined && browserLanguage !== first) {
    // In the language it offers, where the site has the sentence in it: else in the first language, and it says so.
    const own = game.texts[browserLanguage]?.['visit.offer'];
    const spoken = own === undefined ? first : browserLanguage;
    const name = nameOf(browserLanguage);
    return (
      <div className="kit-visit" data-first-visit="offered">
        <p lang={spoken} dir={languageDir(game, spoken)}>
          {own === undefined ? t('visit.offer', { language: name }) : own.replace(/\{language\}/g, name)}
        </p>
        <div className="kit-visit__buttons">
          <button type="button" className="kit-button" lang={browserLanguage} dir={languageDir(game, browserLanguage)} data-first-visit-language={browserLanguage} onClick={() => setLanguage(browserLanguage)}>
            {name}
          </button>
        </div>
      </div>
    );
  }
  return null;
}
