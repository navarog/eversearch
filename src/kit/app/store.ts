/**
 * Where the visitor is: the route and the view. The address bar is the record
 * of it. Clicking a chip adds a history entry (Back undoes it); typing rewrites
 * the current entry a moment after the last key, so Back does not replay a
 * word letter by letter and Safari's limit on history calls is never reached.
 *
 * The store also keeps where on the page each history entry was, and puts the
 * page back there after Back, Forward and a reload. The browser is told not to
 * (`history.scrollRestoration = 'manual'`): it would look for the place before
 * the page shows the old list again, and stop at the end of whatever is in the
 * page at that moment.
 *
 * A place in the list is kept as a distance into the list, not from the top
 * of the page: what stands above the list may be taller or shorter when the
 * visitor returns (a web font that has not arrived yet, something the site
 * puts there after the first draw, the question about visit counting), and
 * the visitor was looking at cards, not at a number of pixels.
 */
import type { AnyGame } from '../core/define.ts';
import { siteKey } from '../core/storage.ts';
import { parsePlace, parseSection, placeHref, viewQuery, type Known, type Place, type Route } from '../core/url.ts';
import { defaultSection, isEmptyView, sectionValues, type ViewState } from '../core/view.ts';

const TYPING_PAUSE = 300;

export interface PlaceStore {
  get(): Place;
  subscribe(listener: () => void): () => void;
  /** Go somewhere. `push` (default) adds a history entry, `replace` rewrites the current one. */
  go(route: Route, view: ViewState, mode?: 'push' | 'replace'): void;
  /** Change the view while the visitor types: the screen follows now, the address shortly after. */
  type(view: ViewState): void;
  /** Open a card over the grid, remembering that Back will close it. */
  openCard(slug: string): void;
  /** Close the card: Back when the app opened it, else straight to the grid. */
  closeCard(): void;
  /** How the visitor got to this place: by something done on the page, or by Back, Forward or a reload. */
  cameBy(): 'here' | 'history';
  /**
   * To be called once the page shows the current place. After Back, Forward or
   * a reload it puts the page where the visitor left it, and says so by returning true.
   * A place in the list is then kept while the list still moves (fonts on their way,
   * something added above the list), until the page has settled or the visitor scrolls.
   */
  settle(): boolean;
}

interface KitHistoryState {
  /** This entry was pushed by opening a card from the grid. */
  kitOpened?: boolean;
  /** A name for the entry, to keep its scroll position by. */
  kitEntry?: string;
}

/** Where the page stood in one history entry. */
interface Kept {
  /** How far down the page was scrolled. */
  readonly y: number;
  /** How far into the list that was, when the list began above the top of the screen. */
  readonly into?: number;
}

/** The list of cards, or the block shown in its place when nothing matches (ui/Grid.tsx, ui/Chrome.tsx). */
const LIST_ID = 'cards';
/** How many frames to wait for the page to grow tall enough before giving up on a position. */
const SETTLE_FRAMES = 8;
/** How many frames the list is watched for after the page was put back, at the most (ten seconds at 60 a second). */
const HOLD_FRAMES = 600;
/** How many frames in a row nothing may have moved before the watch ends. */
const QUIET_FRAMES = 12;
/** How many history entries keep their position over a reload. */
const SCROLL_KEPT = 50;

/** The places as session storage holds them: `[entry, y]`, or `[entry, y, into]` for a place in the list. */
function readPositions(win: Window, key: string): Map<string, Kept> {
  const kept = new Map<string, Kept>();
  try {
    const saved: unknown = JSON.parse(win.sessionStorage.getItem(key) ?? '[]');
    if (!Array.isArray(saved)) return kept;
    for (const row of saved as unknown[]) {
      if (!Array.isArray(row) || typeof row[0] !== 'string' || typeof row[1] !== 'number') continue;
      kept.set(row[0], typeof row[2] === 'number' ? { y: row[1], into: row[2] } : { y: row[1] });
    }
  } catch {
    // no storage, or not ours: start without
  }
  return kept;
}

/**
 * Keeps the section the visitor chose, for a game that remembers it (`sections.remember`): the
 * next arrival at an address that names no section starts there.
 */
export function rememberSection(game: AnyGame, section: string, win: Window = window): void {
  if (!game.sections?.remember) return;
  try {
    win.localStorage.setItem(siteKey(game, 'section'), section);
  } catch {
    // No storage: the choice lasts as long as the address carries it.
  }
}

/**
 * `known` is what the data holds (see `Known` in core/url.ts); `cardSection` says which section the
 * card with a given address part is in, for a game with sections.
 */
export function createStore(
  game: AnyGame,
  win: Window = window,
  known?: Known,
  cardSection?: (slug: string) => string | undefined,
): PlaceStore {
  const read = (): Place => parsePlace(game, win.location.pathname, win.location.search, known, cardSection);
  let place = read();
  // A game that remembers the section: the site's own address (the list, no section named, nothing
  // asked) is its door, and leads to the section the visitor chose last, else to the default one.
  // An address that asks something and names no section is about the default section, as it was
  // before the site had sections: a link sent then still shows the list its sender saw.
  const remembers = game.sections?.remember === true;
  const sectionFor = (view: ViewState): string => {
    if (!isEmptyView(view) || view.sort !== null) return defaultSection(game);
    let chosen: string | null = null;
    try {
      chosen = win.localStorage.getItem(siteKey(game, 'section'));
    } catch {
      // No storage: the default section.
    }
    return chosen !== null && sectionValues(game).includes(chosen) ? chosen : defaultSection(game);
  };
  // A new arrival at an address that names no section: the address names it from then on, so that
  // what the visitor copies from it leads to the list they saw. (An entry the store has seen
  // before, on Back, Forward or a reload, is what its address says.)
  if (remembers && place.route.name === 'grid' && !(win.history.state as KitHistoryState | null)?.kitEntry) {
    if (parseSection(game, win.location.search) === undefined) {
      place = { route: place.route, view: { ...place.view, section: sectionFor(place.view) } };
      win.history.replaceState(win.history.state, '', placeHref(game, place.route, place.view) + (win.location.hash ?? ''));
    }
  }
  let timer: number | undefined;
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((listener) => listener());

  // ---- the place on the page, one per history entry
  try {
    win.history.scrollRestoration = 'manual';
  } catch {
    // A browser without it restores by itself, as well as it can.
  }
  // Where the positions wait while the page is reloaded: session storage is this tab's alone, but another
  // site on the same host, visited in the same tab, shares it. Each keeps its own list.
  const scrollKey = siteKey(game, 'scroll');
  const positions = readPositions(win, scrollKey);
  const entry = () => (win.history.state as KitHistoryState | null)?.kitEntry ?? '';
  let entries = 0;
  // Unique across reloads too: the entries of an earlier load are still in the history.
  const newEntry = () => `${Date.now().toString(36)}-${++entries}`;
  /** An entry the store did not make gets a name as well: the one the visitor arrived in, a link to a place in the page. */
  const named = () => {
    if (entry() === '') win.history.replaceState({ ...(win.history.state as KitHistoryState | null), kitEntry: newEntry() }, '');
    return entry();
  };
  let current = named();
  /** Where to return to: from a Back, a Forward or a reload until the page has settled. */
  let pending = positions.get(current);
  let cause: 'here' | 'history' = pending === undefined ? 'here' : 'history';
  /** Where the list begins, measured from the top of the page; null on a page without it. */
  const listTop = (): number | null => {
    const list = win.document.getElementById(LIST_ID);
    return list ? list.getBoundingClientRect().top + win.scrollY : null;
  };
  /** The watch that keeps the page with the list after a return (see `hold`); undefined when none is on. */
  let held: object | undefined;
  /**
   * Notes where the page stands, for the entry that is being left. Read at
   * that moment and not from scroll events: those come a frame late, and a
   * Back right after a scroll would return to an older place. An entry left
   * before the page got to its place (Back twice in a row) keeps the place it had.
   */
  const leave = () => {
    held = undefined;
    if (pending !== undefined) return;
    const y = win.scrollY;
    const top = listTop();
    positions.delete(current); // the entry in use is the last to be dropped from the list
    positions.set(current, top !== null && y > top ? { y, into: y - top } : { y });
  };
  /**
   * After the page is back at a place in the list, the list may still move: a
   * web font arrives and what stands above the list wraps anew, or the site
   * puts something of its own there. A browser that keeps what is on screen
   * in place has moved the page with the list by then; where it has not, the
   * page is moved here. The list is looked at frame by frame until the page
   * has loaded, its fonts are in and nothing has moved for a while after that
   * (a part of the site that waits for the fonts grows when they are in). The watch
   * ends at once when the page stands anywhere else: the visitor has
   * scrolled, and the place is theirs.
   */
  const hold = (top: number) => {
    const mine = {};
    held = mine;
    let at = win.scrollY;
    let quiet = 0;
    let frames = 0;
    const loaded = () => win.document.readyState === 'complete' && win.document.fonts?.status !== 'loading';
    const watch = () => {
      if (held !== mine) return;
      const now = listTop();
      const y = win.scrollY;
      if (now === null) held = undefined;
      else if (Math.abs(now - top) > 0.01) {
        const next = at + now - top;
        if (Math.abs(y - next) > 1 && Math.abs(y - at) > 1) held = undefined;
        else {
          if (Math.abs(y - next) > 1) win.scrollTo(0, next);
          at = win.scrollY;
          top = now;
          quiet = 0;
        }
      } else if (Math.abs(y - at) > 1) held = undefined;
      // The quiet that ends the watch is counted from when the page has loaded and its fonts are in.
      // A part that waits for the fonts shows the rest of itself a frame or two after they came; frames
      // that were quiet while the fonts were still on their way say nothing about that.
      else quiet = loaded() ? quiet + 1 : 0;
      if (++frames >= HOLD_FRAMES || quiet >= QUIET_FRAMES) held = undefined;
      if (held === mine) win.requestAnimationFrame(watch);
    };
    win.requestAnimationFrame(watch);
  };
  const push = (state: KitHistoryState, href: string) => {
    leave();
    win.history.pushState({ ...state, kitEntry: newEntry() }, '', href);
    current = entry();
    pending = undefined;
  };

  const flush = () => {
    if (timer === undefined) return;
    win.clearTimeout(timer);
    timer = undefined;
    win.history.replaceState(win.history.state, '', placeHref(game, place.route, place.view));
  };

  win.addEventListener('popstate', () => {
    if (timer !== undefined) {
      win.clearTimeout(timer);
      timer = undefined;
    }
    // Nothing has moved the page since the visitor left off: this is where the entry behind us stood.
    leave();
    const next = read();
    // The same question keeps the same object, so nothing is worked out again
    // (closing a card must not search, sort and redraw the list).
    const same = viewQuery(game, next.view) === viewQuery(game, place.view);
    place = { route: next.route, view: same ? place.view : next.view };
    current = named();
    pending = positions.get(current);
    cause = 'history';
    emit();
  });
  const away = () => {
    // Leaving or reloading the page mid-word still keeps the word,
    flush();
    // and coming back, or the reload, finds the place.
    leave();
    try {
      const rows = [...positions].slice(-SCROLL_KEPT).map(([name, kept]) => (kept.into === undefined ? [name, kept.y] : [name, kept.y, kept.into]));
      win.sessionStorage.setItem(scrollKey, JSON.stringify(rows));
    } catch {
      // No storage: a reload starts at the top.
    }
  };
  win.addEventListener('pagehide', away);
  // A phone may drop a tab that is out of sight without another word, and load it again on return.
  win.document.addEventListener('visibilitychange', () => {
    if (win.document.visibilityState === 'hidden') away();
  });

  const store: PlaceStore = {
    get: () => place,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    go(route, to, mode = 'push') {
      flush();
      // A link inside the app to the door (the site's name, the way back from the credits) leads
      // where the door leads from outside: one address, one list, however it is opened.
      const view = remembers && route.name === 'grid' && to.section === undefined ? { ...to, section: sectionFor(to) } : to;
      const href = placeHref(game, route, view);
      if (mode === 'replace') win.history.replaceState(win.history.state, '', href);
      else if (href !== win.location.pathname + win.location.search) push({}, href);
      place = { route, view };
      cause = 'here';
      held = undefined;
      emit();
    },
    type(view) {
      place = { route: place.route, view };
      if (timer !== undefined) win.clearTimeout(timer);
      timer = win.setTimeout(flush, TYPING_PAUSE);
      cause = 'here';
      held = undefined;
      emit();
    },
    openCard(slug) {
      flush();
      const route: Route = { name: 'card', slug };
      push({ kitOpened: true }, placeHref(game, route, place.view));
      place = { route, view: place.view };
      cause = 'here';
      emit();
    },
    closeCard() {
      const state = win.history.state as KitHistoryState | null;
      if (state?.kitOpened) win.history.back();
      else store.go({ name: 'grid' }, place.view, 'replace');
    },
    cameBy: () => cause,
    settle() {
      if (pending === undefined) return false;
      const kept = pending;
      let frames = 0;
      const attempt = () => {
        if (pending !== kept) return; // the visitor has moved on
        // A place in the list: as far into the list as it was, wherever the list begins now.
        const top = kept.into === undefined ? null : listTop();
        const target = top === null ? kept.y : top + kept.into!;
        win.scrollTo(0, target);
        // The list may still be laid out: try again while the page is too short.
        if (Math.abs(win.scrollY - target) > 1 && ++frames < SETTLE_FRAMES) {
          win.requestAnimationFrame(attempt);
          return;
        }
        pending = undefined;
        if (top !== null) hold(top);
      };
      attempt();
      return true;
    },
  };
  return store;
}
