import { createContext, useContext, type ComponentType } from 'react';
import type { AnyCard, AnyGame } from '../core/define.ts';
import type { TranslatedText, Translator } from '../core/i18n.ts';
import type { LanguageCame } from '../core/language.ts';
import type { AssetSource } from '../core/sources.ts';
import type { ViewState } from '../core/view.ts';
import type { PlaceStore } from './store.ts';

/** How the game draws a card. `grid` is the fixed-height card in the list, `full` the one in the details. */
export interface CardFaceProps<Card> {
  readonly card: Card;
  readonly variant: 'grid' | 'full';
}

/** One entry of `data/sources.json`: an open file with its licence, or one shown with permission (core/sources.ts). */
export type { AssetSource };

/** What a part of the site's own beside the list is given. */
export interface ListPartProps<Card = AnyCard> {
  /** What is asked: the search words, the filters, the sort order, the section. */
  readonly view: ViewState;
  /** The section the visitor is in; `''` for a game without sections. */
  readonly section: string;
  /** The cards the list shows now, in its order. */
  readonly cards: readonly Card[];
  /** Asks something else, as a click on a filter does: the list, the address and Back follow. */
  readonly change: (view: ViewState) => void;
}

/** What a part of the site's own in a card's details is given. */
export interface CardPartProps<Card = AnyCard> {
  readonly card: Card;
}

/**
 * What the site's part for the note in a card's details is given: which of the card's texts are shown
 * in the language of the page, what the site's own file says each is from, and the means to show them
 * in the first language and to point at them. The kit brings no words and no mark for it: both are
 * the site's.
 */
export interface NotePartProps<Card = AnyCard> {
  /** The card as it is shown. */
  readonly card: Card;
  /** The card in the site's first language. */
  readonly original: Card;
  /** The language the page is in. Never the first: the part is not drawn there. */
  readonly language: string;
  /**
   * The texts of this card that the language's file holds (`data/cards.<language>.json`), in the
   * file's order, each with what the file says it is from (`"$from": { "<field>": "…" }` in the
   * card's entry) where it says. Empty for a card the file does not have.
   */
  readonly texts: readonly TranslatedText[];
  /** The texts that are shown in the first language for now. */
  readonly inOriginal: readonly string[];
  /**
   * Shows these texts of the card in the first language, in place, each marked with that language
   * and its direction; the other texts stay. `showOriginal([])` shows the language again.
   */
  readonly showOriginal: (fields: readonly string[]) => void;
  /** The texts that are tinted for now. */
  readonly marked: readonly string[];
  /** Tints these texts on the card, so the eye finds what the note speaks of. `mark([])` takes the tint off. */
  readonly mark: (fields: readonly string[]) => void;
}

/**
 * The places for parts of the site's own (`src/game/parts.tsx` exports `parts`). Each is a React
 * component; the kit draws it in its place and keeps it there. A part needs no code to find its
 * place, to stay in it, or to keep the visitor's place in the list when it changes height.
 */
export interface Parts<Card = AnyCard> {
  /** Under the header (and the choice of sections), above the search box. */
  readonly aboveSearch?: ComponentType<ListPartProps<Card>>;
  /** Between the search box with its filters and the list. */
  readonly aboveList?: ComponentType<ListPartProps<Card>>;
  /** Under the list. */
  readonly belowList?: ComponentType<ListPartProps<Card>>;
  /** Inside "No card matches", under the button that clears the question. */
  readonly empty?: ComponentType<ListPartProps<Card>>;
  /**
   * In a card's details, right under the card and before `card`, while the page is in another
   * language than the first: the place for a note on where the card's texts are from.
   */
  readonly note?: ComponentType<NotePartProps<Card>>;
  /** In a card's details, under the card. */
  readonly card?: ComponentType<CardPartProps<Card>>;
  /** In the footer of every page, above its row of links. */
  readonly footer?: ComponentType;
}

export interface Kit {
  readonly game: AnyGame;
  /** The texts of the language shown, with its numbers and dates (`t.number`, `t.date`) and its direction (`t.dir`). */
  readonly t: Translator;
  /** The texts of the site's first language, whatever is shown: what the tab's title and the built pages are in. */
  readonly first: Translator;
  /** The language the page is shown in. */
  readonly language: string;
  /**
   * How it was come by: named by the address the visitor arrived at, picked by the visitor, asked
   * for by the browser (a language the site begins a visit in), or the site's first.
   */
  readonly languageCame: LanguageCame;
  /** The language of the site that the browser asks for first; undefined when it asks for none the site has. */
  readonly browserLanguage: string | undefined;
  /** The visitor picks a language: see `setLanguage` of the store. */
  readonly setLanguage: (language: string) => void;
  /** The cards in the language shown: a text the language does not have is the first language's. */
  readonly cards: readonly AnyCard[];
  /**
   * Whether the cards are as they will stay for the language shown: its card texts are in, or it has
   * none to bring. They come after the first draw; until then the cards are the first language's.
   */
  readonly cardTexts: boolean;
  /** The cards in the site's first language, by id. */
  readonly originalOf: ReadonlyMap<string, AnyCard>;
  /** The texts of one card that the language shown has: see `texts` of `NotePartProps`. */
  readonly translated: (id: string) => readonly TranslatedText[];
  /** Address part of every card, by id, and the way back. */
  readonly slugOf: ReadonlyMap<string, string>;
  readonly cardOf: ReadonlyMap<string, AnyCard>;
  readonly sources: readonly AssetSource[];
  readonly CardFace: ComponentType<CardFaceProps<AnyCard>>;
  /** The site's own parts; empty for a site that has none. */
  readonly parts: Parts;
  readonly store: PlaceStore;
}

export const KitContext = createContext<Kit | null>(null);

export function useKit(): Kit {
  const kit = useContext(KitContext);
  if (!kit) throw new Error('useKit: no kit in context');
  return kit;
}

/** Set around a card in the grid: its title links to the card's own address. */
export interface CardLink {
  readonly href: string;
  readonly onClick: (event: React.MouseEvent<HTMLAnchorElement>) => void;
}
export const CardLinkContext = createContext<CardLink | null>(null);

/** Set around a card in the details dialog: the id its title must carry. */
export const CardTitleIdContext = createContext<string | undefined>(undefined);

/**
 * Set around every card the kit draws: the card as it is shown, so that each of its texts can say
 * which language it is in and which way it runs, and the texts the note points at (ui/CardParts.tsx).
 */
export interface CardTexts {
  readonly card: AnyCard;
  /** The fields whose texts are tinted. */
  readonly marked: readonly string[];
}
export const CardTextsContext = createContext<CardTexts | null>(null);
