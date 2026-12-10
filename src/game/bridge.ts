/**
 * The bridge between the kit's app and the parts of the page that are this
 * site's own (Site.tsx): the game switch, "Reset", "works with", the notes.
 *
 * Those parts stand beside the kit's page, not in the places the kit has for
 * a site's own parts, where it would hand them the view (docs/KIT.md, "put
 * parts of the site's own into the page"). Outside those places the kit
 * keeps its store to itself. What both sides share is the address: the kit
 * writes the view into it and reads it back on `popstate`. So this side
 *   - reads the address, and hears of every change (the kit changes it with
 *     history.pushState and replaceState, which fire no event: they are
 *     wrapped here to tell);
 *   - changes the view by writing the address and sending the `popstate` the
 *     kit listens for.
 *
 * It also keeps the three games apart, and keeps the visitor's choice of a
 * game and its boxes in the browser (kept.ts has the rules and what an
 * address says of a choice). An address that names no choice is given one in
 * two cases, and left alone in every other:
 *   - on arrival: the list gets the kept choice, or the first visit's where
 *     nothing is kept, and a card a list that holds it. A reload, Back and Forward are no arrival:
 *     they show the address as it is;
 *   - when the kit goes to a list without a choice and the list or card last
 *     on screen had one: the list keeps that game and those boxes, so "Clear
 *     all" clears the other filters and not the choice, and the way back from
 *     the credits leads to the list one came from.
 * An address that names a choice shows it and keeps nothing. What is kept
 * changes by the visitor's own hand: the switch and "Reset" (Site.tsx), and
 * a box of the filter panel (`changed` below).
 *
 * A browser that has kept nothing is shown Everdell with the base game at the
 * site's own address (`FIRST_VISIT` in kept.ts), and that choice is written
 * into the address on arrival. The list of all three has an address of its
 * own, each entry marked with its game or box. That list stays whole while it
 * is searched, filtered and sorted, also when it is reached again with Back.
 * Back and Forward show
 * every place as it was.
 */
import cardData from '../../data/cards.json';
import type { AnyCard, AnyGame } from '../kit/core/define.ts';
import { cardSlugs } from '../kit/core/slugs.ts';
import { parsePlace, placeHref, type Place } from '../kit/core/url.ts';
import type { ViewState } from '../kit/core/view.ts';
import { game, type GameId } from './config.ts';
import { FIRST_VISIT, alone, arrival, boxesChosen, choiceOf, fromStorage, staying, toStorage, type Boxes, type Choice, type Kept, type Page } from './kept.ts';
import { BOXES, GAMES } from './transform.ts';

export const kitGame: AnyGame = game;

/** The game and the box of the card at each card address. */
const cardAt = new Map<string, { readonly game: GameId; readonly box: string }>();
/** The boxes of each game, in the order of the box filter. */
export const boxesOf: Boxes = (() => {
  const cards = (cardData as unknown as { cards: readonly AnyCard[] }).cards;
  const slugs = cardSlugs(cards);
  const had: Record<GameId, Set<string>> = { everdell: new Set(), duo: new Set(), emerland: new Set() };
  for (const card of cards) {
    const own = GAMES.find((id) => id === card.game);
    if (!own) continue;
    cardAt.set(slugs.get(card.id)!, { game: own, box: String(card.box) });
    had[own].add(String(card.box));
  }
  return { everdell: BOXES.filter((box) => had.everdell.has(box)), duo: BOXES.filter((box) => had.duo.has(box)), emerland: BOXES.filter((box) => had.emerland.has(box)) };
})();

/** Kept under the base path, like everything the kit keeps: other sites on the host have their own. */
const GAME_KEY = `kit:${game.site.basePath}:game`;
const BOXES_KEY = `kit:${game.site.basePath}:boxes`;

/** The choice the browser has kept; null when it has none, or no storage to keep one in. */
export function kept(): Kept | null {
  try {
    return fromStorage(localStorage.getItem(GAME_KEY), localStorage.getItem(BOXES_KEY), boxesOf);
  } catch {
    return null; // no storage: nothing is kept
  }
}

/** Keeps the choice for the next visit. Site.tsx calls it for the switch and for "Reset". */
export function keep(choice: Kept): void {
  const { game: id, boxes } = toStorage(choice);
  try {
    localStorage.setItem(GAME_KEY, id);
    if (boxes === null) localStorage.removeItem(BOXES_KEY);
    else localStorage.setItem(BOXES_KEY, boxes);
  } catch {
    // The choice lasts for this visit only.
  }
}

/** The choice an address names: a game with its boxes, all three (no game), or null where it names none. */
export const chosenIn = (view: ViewState): Choice | null => choiceOf(view, boxesOf);

export interface Snapshot {
  readonly key: string;
  readonly place: Place;
  /**
   * The view of the list or card last on screen. On a page without a list (the credits) it is the view
   * that was left for it, and the view of that page itself when the visit begins there. The parts above
   * the list are drawn for this view on every page (Site.tsx), so they stay as they are while a page
   * without a list is on screen and are the same when the list comes back.
   */
  readonly list: ViewState;
}

const read = (): Omit<Snapshot, 'list'> => ({
  key: location.pathname + location.search,
  place: parsePlace(kitGame, location.pathname, location.search),
});

/** What a place is of, in the words of kept.ts. */
const pageOf = ({ route }: Place): Page => (route.name === 'grid' ? 'list' : route.name === 'card' ? 'card' : 'other');

/** Whether the visitor came to this address anew: the page was not reloaded, nor returned to by Back or Forward. */
const fresh = !['reload', 'back_forward'].includes((performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type ?? '');

/** On arrival: the address with the choice it is given, or with the one it names written out (kept.ts). */
function onArrival(place: Place): string | null {
  const { route } = place;
  const card = route.name === 'card' ? cardAt.get(route.slug) : undefined;
  const view = arrival({
    page: pageOf(place),
    view: place.view,
    fresh,
    kept: kept(),
    first: FIRST_VISIT,
    boxes: boxesOf,
    ...(card ? { card } : {}),
  });
  return view ? placeHref(kitGame, route, view) : null;
}

// Before the kit reads the address for the first time.
const first = onArrival(read().place);
if (first) history.replaceState(history.state, '', first);

let snapshot: Snapshot = { ...read(), list: read().place.view };
const listeners = new Set<() => void>();
let queued = false;
let traversal = false;

const hasList = (place: Place) => place.route.name === 'grid' || place.route.name === 'card';
/**
 * The choice of the list or card last on screen; null when its address named
 * none. A page without a list (the credits) leaves it as it is; a visit that
 * begins on such a page begins with what is kept.
 */
let ground: Choice | null = hasList(snapshot.place) ? chosenIn(snapshot.place.view) : (kept() ?? FIRST_VISIT);

/**
 * What the style sheet needs to know, set on the page's root: the game on
 * show (each game has its own filters), and how many filters of the kit's
 * panel are on. The kit counts the game and "works with" among them; both are
 * chosen above the panel, so its badge shows this number instead. With a
 * choice and nothing else asked there is nothing to clear: "Clear all" keeps
 * the game and its boxes.
 */
function mark(place: Place): void {
  const named = chosenIn(place.view);
  const root = document.documentElement;
  root.dataset.game = named?.game ?? '';
  const { chips, ranges, toggles } = place.view;
  const outside = ['game', 'with'];
  const inPanel = Object.keys(chips).filter((id) => !outside.includes(id)).length + Object.keys(ranges).length + Object.keys(toggles).length;
  root.dataset.panelFilters = String(inPanel);
  root.style.setProperty('--es-panel-filters', `"${inPanel}"`);
  root.toggleAttribute('data-choice-only', named !== null && alone(place.view));
}
mark(snapshot.place);

function changed(): void {
  queued = false;
  const back = traversal;
  traversal = false;
  const now = read();
  // Back and Forward show what was there. A new list without a choice keeps the game and the boxes of the
  // list before it; from a plain address shown as it is, which is the list of all three, it stays that list.
  const better = back || now.place.route.name !== 'grid' ? null : staying(now.place.view, ground, boxesOf);
  if (better) {
    navigate(placeHref(kitGame, now.place.route, better), 'replace');
    return; // the new address comes round again
  }
  if (now.key === snapshot.key) return;
  // On Back and Forward this runs before the kit has noted the place it leaves, with that page still on
  // screen. So nothing here may change that page's shape: a page without a list leaves the marks and the
  // view of the list as they are.
  const listed = hasList(now.place);
  if (listed && !back) {
    // A box pressed in the filter panel is the visitor's choice, and is kept. The kit draws those chips
    // and hands a site no word of a press: what is seen here is one list turning into the next, and
    // where the visitor stood. A link in an entry's details can lead from the one list to the other as
    // well (CardFace.tsx), and is no such choice.
    const boxes = boxesChosen(pageOf(snapshot.place), snapshot.list, now.place.view, boxesOf);
    if (boxes) keep(boxes);
  }
  snapshot = { ...now, list: listed ? now.place.view : snapshot.list };
  if (listed) {
    ground = chosenIn(now.place.view);
    mark(now.place);
  }
  listeners.forEach((listener) => listener());
}

/** After the kit is done with the change it is making: it sets its own state right after the history call. */
function later(): void {
  if (queued) return;
  queued = true;
  queueMicrotask(changed);
}

for (const method of ['pushState', 'replaceState'] as const) {
  const original = history[method];
  history[method] = function (this: History, ...args: Parameters<History['pushState']>) {
    original.apply(this, args);
    later();
  };
}
// Not of the capturing phase, which a site with Google Analytics needs here (CLAUDE.md, "Publishing").
window.addEventListener('popstate', (event) => {
  // The browser's own event is Back or Forward; the one `navigate` sends below is not.
  if (event.isTrusted) traversal = true;
  later();
});

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const getSnapshot = (): Snapshot => snapshot;

/**
 * Goes to an address of the site and lets the kit know. The two History methods are called as they are
 * at this moment: whatever was put around them after this file hears the address. Nothing is: the
 * count without cookies (`count` in config.ts) loads no script, puts nothing around them and reads no
 * address. What it is told of a change is the kit's store's to say: the kind of the screen that is
 * then drawn, and the id of an entry whose details are (docs/KIT.md, "count what is used"). The
 * control that was pressed tells its own name before it calls this (tell.ts). The tag of Google
 * Analytics would be put around them, and has to hear nothing (CLAUDE.md, "Publishing").
 */
export function navigate(href: string, mode: 'push' | 'replace' = 'push'): void {
  if (mode === 'push') history.pushState(null, '', href);
  else history.replaceState(history.state, '', href);
  window.dispatchEvent(new PopStateEvent('popstate', { state: history.state }));
}

/**
 * The view on screen. The kit writes typed search words into the address a
 * moment after the last key, so the search box is asked as well.
 */
export function currentView(): ViewState {
  const view = snapshot.place.view;
  const box = document.getElementById('kit-search');
  return box instanceof HTMLInputElement && box.value !== view.q ? { ...view, q: box.value } : view;
}
