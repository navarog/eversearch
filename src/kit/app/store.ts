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
 * puts there after the first draw, the question about Google Analytics), and
 * the visitor was looking at cards, not at a number of pixels. A place above
 * the list is a distance from the top of the page. Either is kept for a
 * moment after the return, while the page still changes (see `hold`).
 *
 * In a game with Google Analytics (`analytics` in the config) the store also keeps
 * the view from Google Analytics. Google's tag learns of an address in more ways
 * than by being told one: it wraps `history.pushState` and `replaceState`, it
 * listens for `popstate` and `hashchange`, and it looks at the address bar when
 * the browser shows a page again from its back/forward cache. So the store
 * changes the address through the browser's own methods, taken here before the
 * tag is on the page; Back and Forward stop at the store's listener; and a page
 * shown again has the address without the view for as long as the tag looks.
 * The tag is told one address, `counted()`, when it starts (app/consent.ts).
 * A game without Google Analytics gets none of this: its history is called as ever.
 *
 * And the store knows the language the page is shown in (core/language.ts has the rule). It is read
 * from the address the visitor arrives at, changes when the visitor picks another, and is the same on
 * every history entry of the page load from then on: Back and Forward keep it. Every address the store
 * writes says `lang` where it has to, and the visitor's pick is kept in the browser when it may be:
 * in a game with Google Analytics, once the question about that is answered. Until then the pick rides
 * in the address, and the history entry says that it is one (`kitPicked`), so a reload still knows.
 */
import type { AnyGame } from '../core/define.ts';
import { browserLanguage, ownLanguage, readLanguage, writtenLanguage, type LanguageCame } from '../core/language.ts';
import { siteKey } from '../core/storage.ts';
import { addressWithoutView, currentQuery, parseLanguage, parsePlace, parseSection, placeHref, viewQuery, withoutView, type Known, type Place, type Route } from '../core/url.ts';
import { defaultSection, isEmptyView, sectionValues, type ViewState } from '../core/view.ts';
import { consentNow } from './consent.ts';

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
   * The page's address as Google Analytics is told it: without the view. What else the address held
   * when the visitor arrived (a mark of where they came from) is passed on as it came.
   */
  counted(): string;
  /**
   * To be called once the page shows the current place. After Back, Forward or
   * a reload it puts the page where the visitor left it, and says so by returning true.
   * A place in the list is then kept while the list still moves (fonts on their way,
   * something added above the list), until the page has settled or the visitor scrolls.
   */
  settle(): boolean;
  /** The language the page is shown in. */
  language(): string;
  /** How it was come by: named by the address, picked by the visitor, asked for by the browser, or the site's first. */
  languageCame(): LanguageCame;
  /** The language of the site that the browser asks for first; undefined when it asks for none the site has. */
  browserLanguage(): string | undefined;
  /** Whether the visitor has picked a language: in this page load, or on an earlier visit and it was kept. */
  languageChosen(): boolean;
  /**
   * The visitor picks a language. The page is in it from now on, on every history entry; the address
   * of the current entry is rewritten (Back does not undo a pick); and the pick is kept in the
   * browser, or, while it may not be, rides in the address.
   */
  setLanguage(language: string): void;
  /**
   * To be called when the question about Google Analytics has been answered, either way: a pick that
   * rode in the address is kept now and the address goes plain. Where nothing was picked in this page
   * load, what the visitor picked on an earlier visit is read again.
   */
  answered(): void;
  /**
   * A view with the `lang` its address needs for the language shown, and without one where it needs
   * none: for a link to a view that was not made from the current one.
   */
  speak(view: ViewState): ViewState;
}

interface KitHistoryState {
  /** This entry was pushed by opening a card from the grid. */
  kitOpened?: boolean;
  /** A name for the entry, to keep its scroll position by. */
  kitEntry?: string;
  /** The language in this entry's address is one the visitor picked, which could not be kept in the browser then. */
  kitPicked?: string;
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
  /** Called whenever the address may have changed: at the start, after each write of the store's, after Back and Forward. */
  addressed?: () => void,
  /**
   * May the language the visitor picked be kept in the browser, and one kept there be read? Left out:
   * always in a game without Google Analytics, and in one with it once the question is answered.
   */
  mayKeep: () => boolean = () => consentNow(game, win) !== 'ask',
): PlaceStore {
  const read = (): Place => parsePlace(game, win.location.pathname, win.location.search, known, cardSection);
  // What the address holds on arrival that is not the kit's. Read before the store changes anything.
  const arrivedWith = withoutView(game, win.location.search);
  // A game with Google Analytics: the browser's own methods, as they are before the tag is on the page.
  // (A game without Google Analytics calls the history as before: a site may have wrapped its methods.)
  const guarded = Boolean(game.analytics);
  const own = guarded ? { pushState: win.history.pushState, replaceState: win.history.replaceState } : null;
  const pushState = (state: KitHistoryState, href: string) => {
    if (own) own.pushState.call(win.history, state, '', href);
    else win.history.pushState(state, '', href);
    addressed?.();
  };
  const replaceState = (state: unknown, href?: string) => {
    if (own) own.replaceState.call(win.history, state, '', href);
    else win.history.replaceState(state, '', href);
    addressed?.();
  };
  // An address from before kit 0.5.0 calls the search text `q`. It is read as ever, and the address
  // bar says `find` from the start: before anything else looks there (Google's tag takes a `q` in
  // the address bar for words typed into a search box, see core/url.ts).
  const rename = () => {
    const now = currentQuery(win.location.search);
    if (now === null) return;
    try {
      replaceState(win.history.state, win.location.pathname + now + (win.location.hash ?? ''));
    } catch {
      // Refused (Safari allows a hundred changes in thirty seconds): the address says `q` a while
      // longer, and is read all the same.
    }
  };
  rename();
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
  // before, on Back, Forward or a reload, is what its address says. Every list's address names its
  // section, so that only decides for an entry from before the site remembered: it showed the
  // default section, and its place in the list is a place in that list.)
  if (remembers && place.route.name === 'grid' && !(win.history.state as KitHistoryState | null)?.kitEntry) {
    if (parseSection(game, win.location.search) === undefined) {
      place = { route: place.route, view: { ...place.view, section: sectionFor(place.view) } };
      replaceState(win.history.state, placeHref(game, place.route, place.view) + (win.location.hash ?? ''));
    }
  }
  // ---- the language (the rule is in core/language.ts)
  const many = game.languages.length > 1;
  const languageKey = siteKey(game, 'language');
  /** What the visitor picked on an earlier visit, where that may be read. */
  const keptLanguage = (): string | null => {
    if (!many || !mayKeep()) return null;
    try {
      return win.localStorage.getItem(languageKey);
    } catch {
      return null; // no storage: nothing was kept
    }
  };
  const wanted = (): readonly string[] => {
    const asked: unknown = (win as { navigator?: { languages?: unknown } }).navigator?.languages;
    return Array.isArray(asked) ? (asked as unknown[]).filter((one): one is string => typeof one === 'string') : [];
  };
  /** The visitor's own language: what an address that names none, and asks nothing, is read as. */
  let home = ownLanguage(game, keptLanguage(), wanted());
  let { language: shown, came } = readLanguage(game, place.view, home);
  // A pick from before a reload that could not be kept (the question still stands, or the browser
  // gives no storage): the entry says that it is one, and its address carries it on. (The same `lang`
  // in a link that was followed is no pick, and no entry says so.)
  let carried = many && came === 'address' && (win.history.state as KitHistoryState | null)?.kitPicked === shown && keptLanguage() !== shown;
  if (carried) came = 'choice';
  const speak = (view: ViewState): ViewState => {
    const lang = writtenLanguage(game, shown, view.q, home.language, carried);
    if (view.lang === lang) return view;
    const { lang: _was, ...rest } = view;
    return lang === undefined ? rest : { ...rest, lang };
  };
  /** A history state that says whether the entry's language is a pick that rides in its address. */
  const marked = (state: unknown): KitHistoryState => {
    const { kitPicked: _was, ...rest } = (state ?? {}) as KitHistoryState;
    return carried ? { ...rest, kitPicked: shown } : rest;
  };
  /** Does the current entry say of the language what is so: its address, and whether it is a pick? */
  const spoken = (view: ViewState) =>
    view.lang === parseLanguage(game, win.location.search) && ((win.history.state as KitHistoryState | null)?.kitPicked ?? null) === (carried ? shown : null);
  /** Writes the current entry anew, for the language. A page the kit does not know keeps its own path. */
  const respeak = () => {
    const href = place.route.name === 'notFound' ? win.location.pathname + viewQuery(game, place.view) : placeHref(game, place.route, place.view);
    try {
      replaceState(marked(win.history.state), href + (win.location.hash ?? ''));
    } catch {
      // Refused (Safari allows a hundred changes in thirty seconds): the next step writes it.
    }
  };
  /** Keeps a pick in the browser, where it may be kept and the browser will. */
  const keep = (language: string): boolean => {
    if (!mayKeep()) return false;
    try {
      win.localStorage.setItem(languageKey, language);
    } catch {
      return false; // no storage: the address carries the pick
    }
    home = { language, came: 'choice' };
    return true;
  };
  if (many) {
    // The address the visitor arrived at says `lang` where it has to, and nowhere else.
    place = { route: place.route, view: speak(place.view) };
    if (!spoken(place.view)) respeak();
  }
  addressed?.();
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
    if (entry() === '') replaceState({ ...(win.history.state as KitHistoryState | null), kitEntry: newEntry() });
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
  /** How far down the page can stand at the most; without an end where the window does not say. */
  const pageEnd = (): number => {
    const height: unknown = win.document.documentElement?.scrollHeight;
    return typeof height === 'number' && typeof win.innerHeight === 'number' ? height - win.innerHeight : Infinity;
  };
  /** Whether the visitor points with a finger, as the browser says at this moment. */
  const pointer = (win as unknown as { matchMedia?: (query: string) => { readonly matches: boolean } }).matchMedia?.('(pointer: coarse)');
  const fingers = () => pointer?.matches === true;
  interface Look {
    readonly y: number;
    readonly top: number;
    readonly fingers: boolean;
  }
  /**
   * Where the page and the list stood when they were last looked at with the page whole (after a
   * scroll, and when the page changed its height), and what the pointer answered then. See `leave`.
   */
  let whole: Look | undefined;
  /**
   * The last look before the browser changed its answer about the pointer, kept while the page stands
   * where it stood then and the answer is not taken back: however often the page is looked at after
   * that change, the place is the one the visitor chose before it. See `leave`.
   */
  let before: Look | undefined;
  const look = () => {
    const top = listTop();
    const now = top === null ? undefined : { y: win.scrollY, top, fingers: fingers() };
    if (whole && now && whole.fingers !== now.fingers) before = before ? undefined : whole;
    if (!now || (before && Math.abs(before.y - now.y) > 1)) before = undefined;
    whole = now;
  };
  win.addEventListener('scroll', look, { passive: true });
  const Observer = (win as unknown as { ResizeObserver?: typeof ResizeObserver }).ResizeObserver;
  if (Observer && win.document.body) new Observer(look).observe(win.document.body);
  /** The watch that keeps the page at its place after a return (see `hold`); undefined when none is on. */
  let held: object | undefined;
  /**
   * Notes where the page stands, for the entry that is being left. Read at
   * that moment and not from scroll events: those come a frame late, and a
   * Back right after a scroll would return to an older place. An entry left
   * before the page got to its place (Back twice in a row) keeps the place it had.
   */
  const leave = (page = false) => {
    held = undefined;
    if (pending !== undefined) return;
    const y = win.scrollY;
    let top = listTop();
    // The page itself is being left (`page`): what stands above the list may no longer be as the
    // visitor saw it. The phone of the browser tests stops answering "pointer: coarse" at that
    // moment, the kit's chips are lower without it, and the list begins further up; a browser that
    // does not keep what is on screen in place leaves the page where it was, and the distance into
    // the list would be noted too long by that much. So where the pointer's answer is another than
    // at the last look, and the page has not been scrolled since, the list is taken to begin where
    // it began at that look. The browser may still tell of the page's new height before it tells
    // that the page is left, once or more often: such a look has the new answer already, and the
    // look before it counts (`before`). A browser whose answer never changes notes the list as it
    // is at this moment, as ever.
    // The price: a visitor whose pointer really changes (a mouse plugged into a tablet), in a
    // browser that leaves the page where it is, who then leaves without a scroll, returns to the
    // cards that were on screen before the change.
    const seen = before ?? whole;
    if (page && seen && top !== null && seen.fingers !== fingers() && Math.abs(seen.y - y) <= 1) top = seen.top;
    positions.delete(current); // the entry in use is the last to be dropped from the list
    positions.set(current, top !== null && y > top ? { y, into: y - top } : { y });
  };
  /**
   * After the page is back at its place, the page may still change: a web font
   * arrives and what stands above the list wraps anew, the site puts something
   * of its own into the page, the grid finds its columns and the list gets
   * shorter. `want` is where the page belongs. A place in the list (`inList`)
   * goes with the list: a browser that keeps what is on screen in place has
   * moved the page along by then; where it has not, the page is moved here. A
   * place above the list is a distance from the top of the page and stays one:
   * a browser that moved the page along with what went in above it is put back.
   * And a page that became shorter than the place for a moment stands at its
   * end, where the browser cut it off, and is put back when it is long enough.
   *
   * The list is looked at frame by frame until the page has loaded, its fonts
   * are in and nothing has moved for a while after that (a part of the site
   * that waits for the fonts grows when they are in). The watch ends at once
   * when the page stands anywhere else: the visitor has scrolled, and the
   * place is theirs.
   */
  const hold = (top: number, want: number, inList: boolean) => {
    const mine = {};
    held = mine;
    let at = win.scrollY;
    let quiet = 0;
    let frames = 0;
    let looked = false;
    const loaded = () => win.document.readyState === 'complete' && win.document.fonts?.status !== 'loading';
    const watch = () => {
      if (held !== mine) return;
      const now = listTop();
      const y = win.scrollY;
      if (now === null) held = undefined;
      else {
        const moved = now - top;
        // Where the page belongs now: a place in the list has gone with the list.
        const belongs = inList ? want + moved : want;
        // Short of its place at the end of the page: the browser cut it off there. At the first look
        // the page may be long enough again already: it was put at its place while the list was
        // still drawn for one column, taller than it will be; the grid found its columns, the page
        // was shorter than a place at its foot, and what the site sets under the list came after.
        // What the site sets above the list may have come in the same frame, and a browser that
        // keeps what is on screen in place has moved the page along from where it was cut off: so
        // the page is measured against where the place is now, not where it was.
        const cut = y < belongs - 1 && (!looked || y >= pageEnd() - 1);
        looked = true;
        // Not where it was left, not moved along with the list, not cut off: the visitor's doing.
        if (Math.abs(y - at) > 1 && Math.abs(y - (at + moved)) > 1 && !cut) held = undefined;
        else {
          want = belongs;
          top = now;
          if (Math.abs(y - want) > 1) win.scrollTo(0, want);
          const still = Math.abs(moved) <= 0.01 && Math.abs(win.scrollY - at) <= 1;
          at = win.scrollY;
          // The quiet that ends the watch is counted from when the page has loaded and its fonts are in.
          // A part that waits for the fonts shows the rest of itself a frame or two after they came; frames
          // that were quiet while the fonts were still on their way say nothing about that.
          quiet = still && loaded() ? quiet + 1 : 0;
        }
      }
      if (++frames >= HOLD_FRAMES || quiet >= QUIET_FRAMES) held = undefined;
      if (held === mine) win.requestAnimationFrame(watch);
    };
    win.requestAnimationFrame(watch);
  };
  const push = (state: KitHistoryState, href: string) => {
    leave();
    pushState({ ...state, kitEntry: newEntry(), ...(carried ? { kitPicked: shown } : {}) }, href);
    current = entry();
    pending = undefined;
  };

  const flush = () => {
    if (timer === undefined) return;
    win.clearTimeout(timer);
    timer = undefined;
    replaceState(win.history.state, placeHref(game, place.route, place.view));
  };

  const stepped = (event: Event) => {
    // Back and Forward stop here in a game with Google Analytics: the tag, which listens after the
    // store, would report the address bar as a page view.
    if (guarded) event.stopImmediatePropagation();
    if (timer !== undefined) {
      win.clearTimeout(timer);
      timer = undefined;
    }
    // Nothing has moved the page since the visitor left off: this is where the entry behind us stood.
    leave();
    // An entry from before the site was on this kit may still say `q`.
    rename();
    addressed?.();
    const next = read();
    // The language is the page's, not the entry's: Back and Forward keep it, whatever the entry's
    // address said when it was written.
    const view = speak(next.view);
    // The same question keeps the same object, so nothing is worked out again
    // (closing a card must not search, sort and redraw the list).
    const same = viewQuery(game, view) === viewQuery(game, place.view);
    place = { route: next.route, view: same ? place.view : view };
    // An entry written before the visitor picked another language says it from now on: a reload
    // here must not go back to the language it was written in.
    if (many && !spoken(place.view)) respeak();
    current = named();
    pending = positions.get(current);
    cause = 'history';
    emit();
  };
  win.addEventListener('popstate', stepped, guarded);
  if (guarded) {
    // A link to a place in the page (the one that skips to the cards) is reported the same way.
    win.addEventListener('hashchange', (event) => event.stopImmediatePropagation(), true);
    // A page shown again from the back/forward cache: the tag looks at the address bar. For as long as
    // it looks, the address is without the view, and has it again right after. Where the browser will
    // not change the address (Safari allows a hundred changes in thirty seconds), the tag is not shown
    // the return at all.
    win.addEventListener(
      'pageshow',
      (event) => {
        if (!event.persisted) return;
        const { pathname, search } = win.location;
        const hash = win.location.hash ?? '';
        const rest = withoutView(game, search);
        const plain = rest ? `?${rest}` : '';
        if (plain === search) return;
        try {
          replaceState(win.history.state, pathname + plain + hash);
        } catch {
          // refused: seen below
        }
        if (win.location.search !== plain) {
          event.stopImmediatePropagation();
          return;
        }
        win.setTimeout(() => {
          try {
            replaceState(win.history.state, pathname + search + hash);
          } catch {
            // The address stays without the view until the visitor's next step writes it.
          }
        }, 0);
      },
      true,
    );
  }
  const away = () => {
    // Leaving or reloading the page mid-word still keeps the word,
    flush();
    // and coming back, or the reload, finds the place.
    leave(true);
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
      const view = speak(remembers && route.name === 'grid' && to.section === undefined ? { ...to, section: sectionFor(to) } : to);
      const href = placeHref(game, route, view);
      if (mode === 'replace') replaceState(win.history.state, href);
      else if (href !== win.location.pathname + win.location.search) push({}, href);
      place = { route, view };
      cause = 'here';
      held = undefined;
      emit();
    },
    type(typed) {
      // A search text decides what an address without `lang` is read as: the view is told anew.
      const view = speak(typed);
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
    counted: () => addressWithoutView(win.location, arrivedWith),
    settle() {
      if (pending === undefined) return false;
      const kept = pending;
      let frames = 0;
      const attempt = () => {
        if (pending !== kept) return; // the visitor has moved on
        // A place in the list: as far into the list as it was, wherever the list begins now.
        const top = listTop();
        const target = top === null || kept.into === undefined ? kept.y : top + kept.into;
        win.scrollTo(0, target);
        // The list may still be laid out: try again while the page is too short.
        if (Math.abs(win.scrollY - target) > 1 && ++frames < SETTLE_FRAMES) {
          win.requestAnimationFrame(attempt);
          return;
        }
        pending = undefined;
        if (top !== null) hold(top, target, kept.into !== undefined);
      };
      attempt();
      return true;
    },
    language: () => shown,
    languageCame: () => came,
    browserLanguage: () => (many ? browserLanguage(game, wanted()) : undefined),
    languageChosen: () => came === 'choice' || home.came === 'choice',
    setLanguage(language) {
      if (!many || !game.languages.includes(language)) return;
      flush();
      shown = language;
      came = 'choice';
      carried = !keep(language);
      place = { route: place.route, view: speak(place.view) };
      respeak();
      emit();
    },
    answered() {
      if (!many) return;
      if (carried) {
        if (!keep(shown)) return;
        carried = false;
      } else {
        // Nothing was picked in this page load. What the visitor picked on an earlier visit could
        // not be read while the question stood (it is asked again after some days); it can be now,
        // and a page that is in a language nobody chose turns to the one that was.
        home = ownLanguage(game, keptLanguage(), wanted());
        if (came !== 'address' && came !== 'choice' && place.view.q.trim() === '') ({ language: shown, came } = home);
      }
      const view = speak(place.view);
      if (view !== place.view) place = { route: place.route, view };
      if (!spoken(place.view)) respeak();
      emit();
    },
    speak,
  };
  return store;
}
