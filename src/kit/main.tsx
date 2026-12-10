/**
 * The entry point. It joins the kit to the game by a fixed contract:
 *
 *   src/game/config.ts      exports `game`        (defineGame)
 *   src/game/CardFace.tsx   exports `CardFace`    (how a card is drawn)
 *   src/game/theme.css      colours, fonts, background
 *   src/game/data.ts        exports `translations` (card texts in other languages, loaded on demand)
 *   src/game/parts.tsx      exports `parts`       (the site's own parts; the file may be left out)
 *   data/cards.json         the cards
 *   data/sources.json       where every asset comes from
 */
import { StrictMode, useEffect, useLayoutEffect, useMemo, useState, useSyncExternalStore, type ComponentType } from 'react';
import { createRoot } from 'react-dom/client';
import cardData from '../../data/cards.json';
import sourceData from '../../data/sources.json';
import { CardFace } from '../game/CardFace.tsx';
import { game as config } from '../game/config.ts';
import { translations } from '../game/data.ts';
import { App } from './app/App.tsx';
import { KitContext, type AssetSource, type CardFaceProps, type Kit, type Parts } from './app/context.tsx';
import { PAGE_KINDS, countDrawn, countEvent, countUses, countVisit } from './app/count.ts';
import { referrerGuard } from './app/leaving.ts';
import { createStore } from './app/store.ts';
import type { AnyCard, AnyGame } from './core/define.ts';
import { makeTranslator, translateCards, translatedTexts, type CardTranslations } from './core/i18n.ts';
import { languageDir, languageLocale } from './core/language.ts';
import { cardSlugs } from './core/slugs.ts';
import { sectionFacts } from './core/view.ts';
import { count as countTexts } from './i18n/count.ts';
import { en } from './i18n/en.ts';
import { note as noteTexts } from './i18n/note.ts';
import { visit as visitTexts } from './i18n/visit.ts';
import './styles/kit.css';
import '../game/theme.css';

// The data test (npm run test:data) vouches for these shapes.
const game: AnyGame = config;
const baseCards = (cardData as { cards: readonly AnyCard[] }).cards;
const sources = (sourceData as { assets: readonly AssetSource[] }).assets;
const face = CardFace as ComponentType<CardFaceProps<AnyCard>>;
const loaders: Readonly<Record<string, (() => Promise<{ default: unknown }>) | undefined>> = translations;
// The site's own parts. The file is looked for, not imported by name: a site without it builds as it is.
const parts = Object.values(import.meta.glob<{ parts?: Parts }>('../game/parts.tsx', { eager: true }))[0]?.parts ?? {};

// Addresses come from the names in the game's first language, whatever is shown.
const slugOf = cardSlugs(baseCards);
// What comes from the address is cut to what the cards hold, section by section (numbers and
// values do not change with the language). A card's own address opens in the card's section.
const known = sectionFacts(game, baseCards);
const sectionBySlug = new Map<string, string>();
if (game.sections) {
  for (const card of baseCards) sectionBySlug.set(slugOf.get(card.id)!, String(card[game.sections.field]));
}
const store = createStore(
  game,
  window,
  (section) => known[section],
  (slug) => sectionBySlug.get(slug),
  // Whatever the visitor goes on to from a view is told where the site is, not what was asked of it.
  referrerGuard(game),
);

const firstLanguage = game.languages[0];
// The kit's own texts come last. A site whose visits are counted without cookies has the texts of
// that count with them (`KIT_COUNT`: the build cuts them out of every other site).
// A site in more than one language has the texts of the note under a card and of a first visit's
// line as well (`KIT_MANY`: the build cuts them out of a site in one language).
const kitTexts = [en, ...(KIT_COUNT ? [countTexts] : []), ...(KIT_MANY ? [noteTexts, visitTexts] : [])];
const translatorOf = (language: string) =>
  makeTranslator(language, [game.texts[language] ?? {}, game.texts[firstLanguage] ?? {}, ...kitTexts], {
    locale: languageLocale(game, language),
    dir: languageDir(game, language),
  });
const first = translatorOf(firstLanguage);
const originalOf = new Map(baseCards.map((card) => [card.id, card]));

/**
 * The page says which language it is in and which way that is written: a browser picks the font
 * for Chinese, Japanese and Korean by `lang`, and lays the page out by `dir`. The page as the build
 * wrote it is in the first language; a page in that language is left as it was written.
 */
function speakPage(language: string): void {
  const page = document.documentElement;
  const dir = languageDir(game, language);
  if (page.lang !== language) page.lang = language;
  if (dir === 'rtl' || page.hasAttribute('dir')) page.dir = dir;
}
// Before the first draw: what is drawn first is laid out the right way round.
speakPage(store.language());

function Root() {
  // The language is the store's: it reads the address, and the address follows a pick.
  const language = useSyncExternalStore(store.subscribe, store.language);
  const languageCame = useSyncExternalStore(store.subscribe, store.languageCame);
  const [loaded, setLoaded] = useState<{ language: string; translations: CardTranslations } | null>(null);

  useLayoutEffect(() => speakPage(language), [language]);
  useEffect(() => {
    const load = loaders[language];
    if (!load) return;
    let current = true;
    void load().then((module) => {
      if (current) setLoaded({ language, translations: module.default as CardTranslations });
    });
    return () => {
      current = false;
    };
  }, [language]);

  // The card texts of the language shown, once they are in: until then, and where the language has none, the first language's.
  const texts = loaded && loaded.language === language ? loaded.translations : null;
  // Whether the cards are as they will stay for this language: its texts are in, or it has none to bring.
  const settled = texts !== null || !loaders[language];
  const cards = useMemo(() => (texts ? translateCards(baseCards, texts) : baseCards), [texts]);
  const kit = useMemo<Kit>(
    () => ({
      game,
      t: language === firstLanguage ? first : translatorOf(language),
      first,
      language,
      languageCame,
      browserLanguage: store.browserLanguage(),
      // A language picked by the visitor, in the choice of languages or on the line of a first
      // visit: a site whose uses are counted tells the count which, by the site's own code for it.
      setLanguage: KIT_COUNT ? (code: string) => (countEvent('language-picked', code), store.setLanguage(code)) : store.setLanguage,
      cards,
      cardTexts: settled,
      originalOf,
      translated: (id) => translatedTexts(texts, id),
      slugOf,
      cardOf: new Map(cards.map((card) => [card.id, card])),
      sources,
      CardFace: face,
      parts,
      store,
    }),
    [language, languageCame, cards, texts, settled],
  );

  return (
    <KitContext.Provider value={kit}>
      <App />
    </KitContext.Provider>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
);

// The count without cookies, in a site that names an address for it: the visit, once for this
// page load, by the kind of page the address opened. Nothing of the address itself is read for it.
// A site that hands the count a list of what is used has its screens counted as well, by the kind
// of each as the store has it, a card's details by the card's id, and the language shown: what the
// address opened, and what follows it. The names are looked up in that list (app/count.ts).
if (KIT_COUNT) {
  countUses(game, baseCards);
  const idAt = new Map([...slugOf].map(([id, slug]) => [slug, id]));
  const drawn = () => {
    const { route } = store.get();
    countDrawn(PAGE_KINDS[route.name], route.name === 'card' ? idAt.get(route.slug) : undefined, store.language());
  };
  store.subscribe(drawn);
  drawn();
  countVisit(game, PAGE_KINDS[store.get().route.name]);
}

// Offline after the first visit (scripts/build-pages.mjs writes sw.js).
if (import.meta.env.PROD && game.offline && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    // A browser that refuses a page its storage refuses it a worker too: with all site data blocked
    // the registration is rejected, and in a frame without `allow-same-origin` the read of
    // `navigator.serviceWorker` throws. The site then needs the network, as it does on a first visit.
    try {
      navigator.serviceWorker.register(`${game.site.basePath}sw.js`, { scope: game.site.basePath }).catch(() => {
        // no worker: nothing is saved for offline use
      });
    } catch {
      // no worker either
    }
  });
}
