/**
 * The bridge between the kit's app and the parts of the page that are this
 * site's own (Site.tsx): the game switch, "works with", the notes.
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
 * It also keeps the three games apart. An address that names no game is
 * given one in two cases, and left alone in every other:
 *   - on arrival (the first address of a visit, a reload), once a game is
 *     remembered: the list gets the remembered game, a card gets its own. A
 *     card then stands in its game, whatever game was looked at last;
 *   - when the kit goes to a list without a game and the list or card last
 *     on screen had one: the list keeps that game, so "Clear all" clears the
 *     filters and not the game, and the way back from the credits leads to
 *     the game one came from.
 * A first visit has nothing remembered and shows all three, each entry
 * marked with its game or box. That list stays whole while it is searched,
 * filtered and sorted, also when it is reached again with Back; a game is
 * chosen with the switch. Back and Forward show every place as it was.
 */
import cardData from '../../data/cards.json';
import type { AnyCard, AnyGame } from '../kit/core/define.ts';
import { cardSlugs } from '../kit/core/slugs.ts';
import { parsePlace, placeHref, type Place } from '../kit/core/url.ts';
import type { ViewState } from '../kit/core/view.ts';
import { game, type GameId } from './config.ts';
import { GAMES } from './transform.ts';

export const kitGame: AnyGame = game;

/** The game of the card at each card address. */
const gameAt = new Map<string, GameId>();
{
  const cards = (cardData as unknown as { cards: readonly AnyCard[] }).cards;
  const slugs = cardSlugs(cards);
  for (const card of cards) {
    const own = GAMES.find((id) => id === card.game);
    if (own) gameAt.set(slugs.get(card.id)!, own);
  }
}

/** Kept under the base path, like everything the kit keeps: other sites on the host have their own. */
const GAME_KEY = `kit:${game.site.basePath}:game`;

export function rememberedGame(): GameId | null {
  try {
    const kept = localStorage.getItem(GAME_KEY);
    return GAMES.find((id) => id === kept) ?? null;
  } catch {
    return null; // no storage: nothing is remembered
  }
}

function remember(id: string): void {
  try {
    if (localStorage.getItem(GAME_KEY) !== id) localStorage.setItem(GAME_KEY, id);
  } catch {
    // The choice lasts for this visit only.
  }
}

/** The game an address shows, if it names one. */
export function gameOf(view: ViewState): GameId | null {
  const chosen = view.chips.game?.[0];
  return GAMES.find((id) => id === chosen) ?? null;
}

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

/** The same place in a game: the address to put in place of one that names none. */
function inGame(place: Place, id: GameId | null | undefined): string | null {
  if (!id || gameOf(place.view)) return null;
  return placeHref(kitGame, place.route, { ...place.view, chips: { ...place.view.chips, game: [id] } });
}

/** On arrival, once a game is remembered: the list in that game, a card in its own. */
function onArrival(place: Place): string | null {
  const kept = rememberedGame();
  if (!kept) return null;
  if (place.route.name === 'grid') return inGame(place, kept);
  if (place.route.name === 'card') return inGame(place, gameAt.get(place.route.slug));
  return null;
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
 * The game of the list or card last on screen; null when that showed all
 * three. A page without a list (the credits) leaves it as it is; a visit
 * that begins on such a page begins with the remembered game.
 */
let ground: GameId | null = hasList(snapshot.place) ? gameOf(snapshot.place.view) : rememberedGame();

/**
 * What the style sheet needs to know, set on the page's root: the game on
 * show (each game has its own filters), and how many filters of the kit's
 * panel are on. The kit counts the game and "works with" among them; both are
 * chosen above the panel, so its badge shows this number instead, and with a
 * game and nothing else chosen there is nothing to clear.
 */
function mark(place: Place): void {
  const shown = gameOf(place.view);
  const root = document.documentElement;
  root.dataset.game = shown ?? '';
  const { q, chips, ranges, toggles } = place.view;
  const outside = ['game', 'with'];
  const inPanel = Object.keys(chips).filter((id) => !outside.includes(id)).length + Object.keys(ranges).length + Object.keys(toggles).length;
  root.dataset.panelFilters = String(inPanel);
  root.style.setProperty('--es-panel-filters', `"${inPanel}"`);
  root.toggleAttribute('data-game-only', shown !== null && q.trim() === '' && inPanel === 0 && !chips.with);
}
mark(snapshot.place);

function changed(): void {
  queued = false;
  const back = traversal;
  traversal = false;
  const now = read();
  const shown = gameOf(now.place.view);
  if (shown) remember(shown);
  // Back and Forward show what was there. A new list without a game keeps the game of the list before it;
  // from the list of all three it stays the list of all three.
  const better = back || now.place.route.name !== 'grid' ? null : inGame(now.place, ground);
  if (better) {
    navigate(better, 'replace');
    return; // the new address comes round again
  }
  if (now.key === snapshot.key) return;
  // On Back and Forward this runs before the kit has noted the place it leaves, with that page still on
  // screen. So nothing here may change that page's shape: a page without a list leaves the marks and the
  // view of the list as they are.
  const listed = hasList(now.place);
  snapshot = { ...now, list: listed ? now.place.view : snapshot.list };
  if (listed) {
    ground = gameOf(now.place.view);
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
// Not of the capturing phase, which a site that counts visits needs here (CLAUDE.md, "Publishing").
window.addEventListener('popstate', (event) => {
  // The browser's own event is Back or Forward; the one `navigate` sends below is not.
  if (event.isTrusted) traversal = true;
  later();
});
const shownFirst = gameOf(snapshot.place.view);
if (shownFirst) remember(shownFirst);

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const getSnapshot = (): Snapshot => snapshot;

/**
 * Goes to an address of the site and lets the kit know. The two History methods are called as they are
 * at this moment: whatever was put around them after this file hears the address. Nothing is while the
 * site counts no visits; a counter's tag would be, and has to hear nothing (CLAUDE.md, "Publishing").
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
