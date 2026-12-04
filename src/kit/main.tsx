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
import { StrictMode, useEffect, useMemo, useState, type ComponentType } from 'react';
import { createRoot } from 'react-dom/client';
import cardData from '../../data/cards.json';
import sourceData from '../../data/sources.json';
import { CardFace } from '../game/CardFace.tsx';
import { game as config } from '../game/config.ts';
import { translations } from '../game/data.ts';
import { App } from './app/App.tsx';
import { KitContext, type AssetSource, type CardFaceProps, type Kit, type Parts } from './app/context.tsx';
import { referrerGuard } from './app/leaving.ts';
import { createStore } from './app/store.ts';
import type { AnyCard, AnyGame } from './core/define.ts';
import { makeTranslator, pickLanguage, translateCards, type CardTranslations } from './core/i18n.ts';
import { cardSlugs } from './core/slugs.ts';
import { siteKey } from './core/storage.ts';
import { sectionFacts } from './core/view.ts';
import { en } from './i18n/en.ts';
import './styles/kit.css';
import '../game/theme.css';

// The data test (npm run test:data) vouches for these shapes.
const game: AnyGame = config;
// The language is picked from this site's list: another site on the same host keeps its own pick.
const LANGUAGE_KEY = siteKey(game, 'language');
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

function firstLanguage(): string {
  let stored: string | null = null;
  try {
    stored = localStorage.getItem(LANGUAGE_KEY);
  } catch {
    // No storage: go by the browser.
  }
  return pickLanguage(game.languages, stored ? [stored] : navigator.languages);
}

function Root() {
  const [language, setLanguageState] = useState(firstLanguage);
  const [translated, setTranslated] = useState<{ language: string; cards: readonly AnyCard[] } | null>(null);

  useEffect(() => {
    document.documentElement.lang = language;
    const load = loaders[language];
    if (!load) return;
    let current = true;
    void load().then((module) => {
      if (current) setTranslated({ language, cards: translateCards(baseCards, module.default as CardTranslations) });
    });
    return () => {
      current = false;
    };
  }, [language]);

  const cards = translated && translated.language === language ? translated.cards : baseCards;
  const kit = useMemo<Kit>(() => {
    const t = makeTranslator(language, [
      game.texts[language] ?? {},
      game.texts[game.languages[0]] ?? {},
      en,
    ]);
    return {
      game,
      t,
      language,
      setLanguage(next) {
        try {
          localStorage.setItem(LANGUAGE_KEY, next);
        } catch {
          // The choice lasts for this visit only.
        }
        setLanguageState(next);
      },
      cards,
      slugOf,
      cardOf: new Map(cards.map((card) => [card.id, card])),
      sources,
      CardFace: face,
      parts,
      store,
    };
  }, [language, cards]);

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

// Offline after the first visit (scripts/build-pages.mjs writes sw.js).
if (import.meta.env.PROD && game.offline && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register(`${game.site.basePath}sw.js`, { scope: game.site.basePath });
  });
}
