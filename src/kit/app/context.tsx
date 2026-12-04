import { createContext, useContext, type ComponentType } from 'react';
import type { AnyCard, AnyGame } from '../core/define.ts';
import type { Translator } from '../core/i18n.ts';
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
  /** In a card's details, under the card. */
  readonly card?: ComponentType<CardPartProps<Card>>;
  /** In the footer of every page, above its row of links. */
  readonly footer?: ComponentType;
}

export interface Kit {
  readonly game: AnyGame;
  readonly t: Translator;
  readonly language: string;
  readonly setLanguage: (language: string) => void;
  readonly cards: readonly AnyCard[];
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
