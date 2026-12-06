/**
 * The game and the boxes a visitor chose, kept in the browser for the next visit, and what an address
 * says of them. The rules alone, with no browser in them: bridge.ts reads the address and the storage
 * and hands both over; kept.test.ts holds every rule.
 *
 * A choice is a game with some of its boxes, a game with every box, or all three games. An address names
 * one in three ways:
 *
 *   ?game=everdell&box=base        Everdell, the base game
 *   ?game=everdell                 Everdell, every box
 *   ?game=everdell,duo,emerland    all three games
 *
 * An address that names a game says the whole choice: a game without a box is the game with every box,
 * and nothing kept is added to it, so an address shows the same list to whoever opens it. A box names its
 * game, and more than one game is all three; both are written out when a visitor arrives by such an
 * address. An address that names neither a game nor a box (the site's own address, a search, another
 * filter) says nothing of the choice: a visitor who arrives by it gets what is kept, with whatever the
 * address asks.
 *
 * What is kept changes when the visitor changes the game or the boxes on the page, and at no other time:
 * an address that names another game or other boxes shows them and keeps nothing.
 */
import { EMPTY_VIEW, type ViewState } from '../kit/core/view.ts';
import { GAMES } from './transform.ts';

type GameId = (typeof GAMES)[number];

/** A game with the boxes chosen in it. No game: all three. No boxes: every box of the game. */
export interface Choice {
  readonly game: GameId | null;
  readonly boxes: readonly string[];
}
/** What a browser keeps: always one game. All three games are a list with an address, and are not kept. */
export type Kept = Choice & { readonly game: GameId };

/** The boxes of each game, in the order of the box filter. A game of one box has none to choose from. */
export type Boxes = Readonly<Record<GameId, readonly string[]>>;

/** What "Reset" leads to, and what is kept after it (asked by the site's owner, 5 Dec 2026). */
export const START: Kept = { game: 'everdell', boxes: ['base'] };

/**
 * What a visitor is shown at an address that names no game when the browser has kept nothing: Everdell
 * with the base game (asked by the site's owner, 5 Dec 2026). `null` here would show what the address
 * says, which for the site's own address is every entry of the three games. The kit's browser tests
 * work on the list of every entry, and the config names its address for them (`e2e.whole` in
 * config.ts). `arrival` below takes this as `first` and is tested with a choice and with none.
 */
export const FIRST_VISIT: Kept | null = START;

const sameList = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((value, at) => value === b[at]);

/** The choice an address names; null when it names neither a game nor a box. */
export function choiceOf(view: ViewState, boxes: Boxes): Choice | null {
  const games = GAMES.filter((id) => view.chips.game?.includes(id));
  const asked = view.chips.box ?? [];
  if (games.length > 1) return { game: null, boxes: [] };
  // A box alone names its game: the first box says which.
  const game = games[0] ?? asked.flatMap((box) => GAMES.filter((id) => boxes[id].includes(box)))[0];
  if (!game) return null;
  return { game, boxes: boxes[game].length > 1 ? boxes[game].filter((box) => asked.includes(box)) : [] };
}

/** The view with this choice in place of its own: what else it asks stays. */
export function withChoice(view: ViewState, choice: Choice): ViewState {
  const chips: Record<string, readonly string[]> = { ...view.chips, game: choice.game ? [choice.game] : [...GAMES] };
  if (choice.boxes.length > 0) chips.box = [...choice.boxes];
  else delete chips.box;
  return { ...view, chips };
}

export const START_VIEW: ViewState = withChoice(EMPTY_VIEW, START);

/** What an address is of: the list, an entry's details over the list, or a page without a list. */
export type Page = 'list' | 'card' | 'other';

export interface Arrival {
  /** Where the visitor arrives: at the list, at an entry opened by its own address, or at a page without a list. */
  readonly page: Page;
  readonly view: ViewState;
  /** Whether the visitor came to the address anew: no reload, and no return to an entry of the history. */
  readonly fresh: boolean;
  readonly kept: Kept | null;
  /** What is shown when nothing is kept: `FIRST_VISIT`. */
  readonly first: Kept | null;
  /** The game and the box of the entry at a card's address. */
  readonly card?: { readonly game: GameId; readonly box: string };
  readonly boxes: Boxes;
}

/**
 * The view to write into the address a visitor arrives at; null to leave the address as it is.
 *
 * An address that names a choice keeps it, written out in full. One that names none is given what is
 * kept, or else what a first visit shows; an entry opened by its own address is given that choice where
 * its list holds the entry, and else the entry's game with every box, so the way back from the entry
 * leads to a list that has it. A reload and a return by Back or Forward are no arrival of that kind: the
 * address is then what the visitor saw before, and is shown again as it is.
 */
export function arrival({ page, view, fresh, kept, first, card, boxes }: Arrival): ViewState | null {
  if (page === 'other') return null;
  const named = choiceOf(view, boxes);
  if (named) {
    const said = withChoice(view, named);
    return sameList(said.chips.game ?? [], view.chips.game ?? []) && sameList(said.chips.box ?? [], view.chips.box ?? []) ? null : said;
  }
  const choice = kept ?? first;
  if (!fresh || !choice) return null;
  if (page === 'list') return withChoice(view, choice);
  if (!card) return null;
  const holds = choice.game === card.game && (choice.boxes.length === 0 || choice.boxes.includes(card.box));
  return withChoice(view, holds ? choice : { game: card.game, boxes: [] });
}

/**
 * Inside the site, a list whose address names no choice ("Clear all", the site's name in the header, the
 * way back from the credits) keeps the choice of the list before it. Null where the address says its
 * own, and where the list before named none: a plain address that is shown as it is (after a reload,
 * Back or Forward) is the list of all three, and from there the plain address stays.
 */
export function staying(view: ViewState, ground: Choice | null, boxes: Boxes): ViewState | null {
  return ground && !choiceOf(view, boxes) ? withChoice(view, ground) : null;
}

/** The filters of a view that are no part of the choice, as one text: equal texts, equal filters. */
function others(view: ViewState): string {
  const chips = Object.entries(view.chips).filter(([id, values]) => id !== 'game' && id !== 'box' && values.length > 0);
  const sorted = <T>(entries: [string, T][]) => entries.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return JSON.stringify([sorted(chips), sorted(Object.entries(view.ranges)), sorted(Object.entries(view.toggles))]);
}

/**
 * What the visitor chose when a list changed into another, if it was boxes: the visitor stood on the
 * list itself, the game is the same before and after, the boxes are others, and every other filter is
 * as it was. That is a press on a box in the filter panel, the one place on a list where the boxes
 * change and nothing else does. (Search words do not count: typed a moment before the press, they reach
 * the address with it.)
 *
 * From an entry's details the same two lists are a link. A kind, a colour and "Show all … entries" there
 * name the game and no box, and over a list that shows what works with that kind already, the boxes are
 * all that changes. The details lie over the list, and no box can be pressed there: `from` says where
 * the visitor stood, and nothing is chosen from anywhere but the list. bridge.ts does not ask on Back and
 * Forward.
 */
export function boxesChosen(from: Page, before: ViewState, after: ViewState, boxes: Boxes): Kept | null {
  if (from !== 'list') return null;
  const was = choiceOf(before, boxes);
  const is = choiceOf(after, boxes);
  if (!was || !is || is.game === null || was.game !== is.game) return null;
  if (sameList(was.boxes, is.boxes) || others(before) !== others(after)) return null;
  return { game: is.game, boxes: is.boxes };
}

/** What is kept, from the two values of the storage: the game, and its boxes as a list with commas. */
export function fromStorage(game: string | null, boxList: string | null, boxes: Boxes): Kept | null {
  const kept = GAMES.find((id) => id === game);
  if (!kept) return null;
  const asked = (boxList ?? '').split(',');
  return { game: kept, boxes: boxes[kept].length > 1 ? boxes[kept].filter((box) => asked.includes(box)) : [] };
}

/** The two values to keep; no value for the boxes when every box is chosen. */
export function toStorage(kept: Kept): { readonly game: GameId; readonly boxes: string | null } {
  return { game: kept.game, boxes: kept.boxes.length > 0 ? kept.boxes.join(',') : null };
}

/** Whether a view asks nothing beyond its choice: no search words and no other filter. The order is no question. */
export function alone(view: ViewState): boolean {
  return view.q.trim() === '' && others(view) === others(EMPTY_VIEW);
}

/** Whether a view is the one "Reset" leads to: the start's game and boxes, nothing else, in the first order. */
export function isStart(view: ViewState, boxes: Boxes, firstSort: string): boolean {
  const named = choiceOf(view, boxes);
  return named !== null && named.game === START.game && sameList(named.boxes, START.boxes) && alone(view) && (view.sort === null || view.sort === firstSort);
}
