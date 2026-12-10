/**
 * The count without cookies (`count` in the config): every visit to the published site is counted
 * at GoatCounter, and the page says so. It writes nothing in the browser. Of the page's address it
 * reads the host name alone, to tell the published site from a local build, a preview or a copy on
 * another host; of the page a visitor came from it passes on the host alone. It reads no search, no
 * filter, no fragment and no title, and loads no script of the counter's.
 *
 * The two count addresses of the config:
 *   visits  the site's own GoatCounter site, with "Sessions" on. The same browser name behind the
 *           same internet address is counted once for a path in eight hours, so `/` is the visit.
 *   views   a GoatCounter site with "Sessions" off, which several sites may share. There every
 *           request is counted, so a view is a view and an event is an event; every name sent
 *           there begins with the site's own.
 * Without the first address nothing is counted and the page says nothing of a count. Without the
 * second, visits are counted, and nothing is sent for a view.
 *
 * A site may hand the count a list of what is used (`count.uses`). The count is then told, by
 * name, which of the site's controls a visitor used and which of its screens were drawn
 * (`filters-opened`, `view-card`), and for some which one of the site's own things it was
 * (`filter-type-tool`, `view-card-ny-001`). Such a name goes to the first address, the site's own,
 * bare, once for a page load at the most; there one browser behind one internet address is counted
 * once in eight hours for each name, so a count is visitors who used a thing, not presses. Every
 * name is one of the list (`src/kit/core/uses.ts`): the kit's fixed names, and what the site's
 * config and cards come to. Nothing a visitor typed, nothing the browser keeps and nothing of an
 * address or a title can be in one, because a name is looked up, never put together from what the
 * page is handed. Without a list no name of use is sent, and the page says what it said.
 *
 * The request is the one the owner's other card searches send, field for field: their sender is
 * kept beside the kit's tests as it is, and a test holds this file to it (test/count-sender.test.mjs
 * in the kit's own repository). What differs is where the values come from: the published host,
 * the site's name and its sister sites are read from the config, where the kit keeps them. And one
 * thing more: an event. Those sites send one to the second address under the site's name, every
 * time; `countEvent` here sends a name of use as said above, and that test says so.
 */
import { countAddresses, listsUses, type AnyCard, type AnyGame } from '../core/define.ts';
import type { Route } from '../core/url.ts';
import { usesOf, type Uses } from '../core/uses.ts';

type Counted = Pick<AnyGame, 'site' | 'count'>;

/**
 * What the count reads of a browser, and all of it: the host name and the origin of the page, the
 * window around it, whether the browser is automated, the page a visitor came from, and whether
 * the page is seen. It sends with `fetch`. For the names of use it hears that the page's script
 * failed (that it did, never what the error said), and has the browser call it a moment later: a
 * name waits its turn, and a list has to stand before it is told.
 */
export interface CountWindow {
  readonly location: { readonly hostname: string; readonly origin: string };
  readonly parent: unknown;
  readonly navigator: { readonly webdriver?: boolean };
  readonly document: {
    readonly referrer: string;
    readonly visibilityState: string;
    addEventListener(type: 'visibilitychange', listener: () => void): void;
    removeEventListener(type: 'visibilitychange', listener: () => void): void;
  };
  fetch(address: string, init: RequestInit): Promise<unknown>;
  addEventListener(type: 'error' | 'unhandledrejection', listener: () => void): void;
  setTimeout(run: () => void, after: number): unknown;
}

/**
 * What the counter takes from one browser in a second (measured on GoatCounter 2.7.0). One more is
 * refused, and the browser then writes an error to its console; so one more is not sent.
 */
const LIMIT = 4;
/**
 * The time in which no more than `LIMIT` requests leave once names of use are sent: a second and
 * a tenth, so that a clock that runs a little off keeps the counter's second.
 */
const SPAN = 1100;
/** How many names may wait for their turn in each of the two lists; one more is not kept. */
const WAITING = 16;
/** How long a list has to stand before the count is told of it: the typing has rested. */
const REST = 1000;

/** The two lists a name waits in: the fixed names are sent first, then the names that say which one it was. */
type Turn = 0 | 1;
const FIXED: Turn = 0;
const WHICH: Turn = 1;

/**
 * What a page has sent, and what of it waits: all of it in the page's own memory, and gone with
 * the page. The visit is counted once for each page load, and so is each name of use.
 */
interface Sent {
  visited: boolean;
  /** When each of the last requests left. */
  readonly at: number[];
  /** The page was seen and its visit has gone: from then on a name of use may. */
  seen: boolean;
  /** The names of use that were sent or wait their turn. */
  readonly counted: Set<string>;
  /** Names handed over before the page was seen, in their order. */
  readonly held: (readonly [name: string, turn: Turn])[];
  readonly waiting: readonly [string[], string[]];
  /** Whether the browser was asked to call back for what waits. */
  timer: boolean;
  /** Whether something was typed into the search since the list last stood. */
  typed: boolean;
  /** How many times the list has changed: a list that changed again has not stood. */
  rests: number;
}
const pages = new WeakMap<object, Sent>();
function sentBy(win: object): Sent {
  let sent = pages.get(win);
  if (!sent) pages.set(win, (sent = { visited: false, at: [], seen: false, counted: new Set(), held: [], waiting: [[], []], timer: false, typed: false, rests: 0 }));
  return sent;
}

/** How many requests the page sent in the last `span` milliseconds. What is older than both limits look at is forgotten. */
function lately(sent: Sent, now: number, span: number): number {
  while (sent.at.length > 0 && now - sent.at[0]! >= SPAN) sent.at.shift();
  return sent.at.filter((at) => now - at < span).length;
}

/** The site's folder on its host: `nimbus` for `/nimbus/`, and `''` for a site that has a host of its own. */
const folderOf = (game: Counted): string => game.site.basePath.split('/')[1] ?? '';

/**
 * The name under which this site's views and events are counted at the second address, which
 * several sites may share: its folder on the host, or the host's name where it has none.
 */
export function countName(game: Counted): string {
  return folderOf(game) || hostOf(game.site.origin);
}

function hostOf(address: string): string {
  try {
    return new URL(address).hostname;
  } catch {
    return '';
  }
}

/** The folders of the owner's other sites on this site's host (`site.otherSites`). */
function sisters(game: Counted): string[] {
  return game.site.otherSites.flatMap((other) => {
    try {
      const url = new URL(other.url);
      const folder = url.pathname.split('/')[1];
      return url.origin === game.site.origin && folder ? [folder] : [];
    } catch {
      return [];
    }
  });
}

/**
 * Where the visitor came from: a host, never a page. It is made of what the browser gives the page,
 * and that is not always the page before. A page of the kit names its host alone to the next page
 * while its address holds a view (`leaving.ts`), a reload gives the page the same once more, and a
 * browser may cut the address by itself. Of a page of this site the host's first page is then left:
 * where the site is a folder of its host that is no page of the site, and the host is passed on.
 */
function cameFrom(game: Counted, win: CountWindow): string {
  let from: URL;
  try {
    from = new URL(win.document.referrer);
  } catch {
    return ''; // none given
  }
  if (from.origin !== win.location.origin) return `${from.protocol}//${from.host}`;
  const own = folderOf(game);
  const first = from.pathname.split('/')[1] ?? '';
  if (own === '' || first === own) return ''; // this site itself, where the browser names the page
  return sisters(game).includes(first) ? `${from.origin}/${first}/` : from.origin; // a sister site, by its name
}

const sends = (game: Counted, countAddress: string, win: CountWindow): boolean =>
  countAddress !== '' && // an address is set
  win.location.hostname === hostOf(game.site.origin) && // only the published site counts
  win === win.parent; // not inside a frame

/** The visit and a page view: sent at once, or not at all where the counter would refuse one more. */
function send(game: Counted, countAddress: string, fields: Readonly<Record<string, string>>, win: CountWindow): void {
  if (!sends(game, countAddress, win)) return;
  const sent = sentBy(win);
  const now = Date.now();
  if (lately(sent, now, 1000) >= LIMIT) return;
  sent.at.push(now);
  request(countAddress, fields, win);
}

/** One request to a count address: the fields, and nothing else of the page. */
function request(countAddress: string, fields: Readonly<Record<string, string>>, win: CountWindow): void {
  try {
    const query = new URLSearchParams(fields);
    if (win.navigator.webdriver) query.set('b', '153'); // an automated browser says so; it is not counted
    win
      .fetch(`${countAddress}?${query}`, {
        method: 'POST',
        mode: 'no-cors',
        keepalive: true,
        cache: 'no-store',
        credentials: 'omit', // no cookie is sent, and none in the answer is kept
        referrerPolicy: 'no-referrer', // no Referer header: the page's address does not travel
      })
      .catch(() => {}); // a counter that is down or blocked changes nothing for the visitor
  } catch {
    // A browser that cannot send it: the visit is not counted, and the page works.
  }
}

/**
 * What this page counts: `visits`, and `views` where there is a second address. Both are false on
 * a local build, on a copy under another host name, inside a frame and without a count address.
 */
export function counting(game: Counted, win: CountWindow = window): { readonly visits: boolean; readonly views: boolean } {
  const { visits, views } = countAddresses(game);
  const counted = sends(game, visits, win);
  return { visits: counted, views: counted && sends(game, views, win) };
}

/**
 * Whether this page is told what is used: its visits are counted, and the site hands the count a
 * list (`count.uses`).
 */
export function countingUses(game: Counted, win: CountWindow = window): boolean {
  return listsUses(game) && counting(game, win).visits;
}

/**
 * What the page says about the count, in the footer and in the question about Google Analytics:
 * the key of one sentence of the kit's texts for what is counted, and null where nothing is. A
 * site that hands the count a list of what is used says so: it has a sentence of its own, with
 * and without the second address.
 */
export function countSaid(game: Counted, win: CountWindow = window): 'count.said' | 'count.said.views' | 'count.said.uses' | 'count.said.views.uses' | null {
  const { visits, views } = counting(game, win);
  if (!visits) return null;
  if (countingUses(game, win)) return views ? 'count.said.views.uses' : 'count.said.uses';
  return views ? 'count.said.views' : 'count.said';
}

// To the second address, and only where there is one. The name begins with the site's own.
function named(game: Counted, name: string, win: CountWindow): void {
  if (counting(game, win).views) send(game, countAddresses(game).views, { p: `${countName(game)}-${name}`, e: 'true' }, win);
}

/** A view of one kind of page: counted every time, where page views are counted. */
export function countView(game: Counted, kind: string, win: CountWindow = window): void {
  named(game, `view-${kind}`, win);
}

/**
 * The page that is told what is used: its game, its browser and the names of the list, named once
 * as the page starts (`countUses`). Null where no name of use is sent: a site without a list or
 * without a count address, a local build, a copy under another host name, a frame.
 */
let page: { readonly game: Counted; readonly win: CountWindow; readonly uses: Uses } | null = null;

/**
 * Names the page whose uses are counted, as it starts: the list is made from the site's config
 * and its cards, here and nowhere later. A page that counts no visit counts no use either. From
 * here on an error that the page's script does not catch is counted, by the name `error-app` and
 * with nothing of the error.
 */
export function countUses(game: AnyGame, cards: readonly AnyCard[], win: CountWindow = window): void {
  page = countingUses(game, win) ? { game, win, uses: usesOf(game, cards) } : null;
  if (!page) return;
  const failed = () => {
    if (page?.win === win) countEvent('error-app');
  };
  win.addEventListener('error', failed);
  win.addEventListener('unhandledrejection', failed);
}

/**
 * The door for what is used: a control of the kit calls it, and a part of the site's own calls it
 * the same way. `name` is a fixed name of the list (`filters-opened`, or one of `count.uses.own`),
 * or a family's (`filter-<id>`, `sort-changed`, `view-card`, `language-picked`, `link-more-search`,
 * `theme`, `link-out`). `member` is which one of the site's own things it was, as the config or
 * the data has it: a filter's value, a sort order's id, a card's id, a language's code, a sister
 * site's address as `site.otherSites` writes it.
 *
 * Both are looked up in the list, and what is not in it sends nothing: a name the site did not
 * list, a value the data does not have, anything else a caller hands over. A family's own name is
 * sent with its member's, so that it goes on counting every use while the members say how the
 * uses are shared out. Each name is sent once for a page load, to the site's own address
 * (`count.visits`), and not before the page was seen and its visit has gone.
 */
export function countEvent(name: string, member?: string): void {
  if (!page || typeof name !== 'string') return;
  const { uses } = page;
  if (uses.fixed.has(name)) once(name, FIXED);
  const which = typeof member === 'string' ? uses.members.get(name)?.get(member) : undefined;
  if (which !== undefined) once(which, WHICH);
  inTurn();
}

/**
 * The visitor changed the search box by the keys: counted by the name `search-typed` where the
 * box holds words now, and remembered until the list next stands, when the count is told what the
 * search came to (`countList`). A box that was emptied is no typed search, and neither is the
 * button that empties it, which does not come here. No word of what was typed is handed over:
 * `words` is a yes or a no, and anything else tells nothing.
 */
export function countTyped(words: boolean): void {
  if (!page || words !== true) return;
  sentBy(page.win).typed = true;
  countEvent('search-typed');
}

/**
 * The list as it is drawn: how many cards it shows, and whether a search is on. Once it has stood
 * for a moment the count is told what a typed search came to, by one of two fixed words (cards
 * were found, or none), and that a list is empty, however it came to be.
 */
export function countList(found: number, words: boolean): void {
  if (!page) return;
  const { win } = page;
  const sent = sentBy(win);
  const rest = ++sent.rests;
  win.setTimeout(() => {
    if (page?.win !== win || sent.rests !== rest) return; // the list changed again: it has not stood
    if (sent.typed && words) countEvent('search-typed', found > 0 ? 'text' : 'nothing');
    sent.typed = false;
    if (found === 0) countEvent('list-empty');
  }, REST);
}

/**
 * What is drawn, with no press needed: the screen by its kind (`kind` is a word of `PAGE_KINDS`),
 * a card's details by the card's id as well, and the language the page is shown in. A page that an
 * address opened is counted like one a press opened. An address of a card the site does not have
 * shows "not found", and is counted as that.
 */
export function countDrawn(kind: string, card: string | undefined, language: string): void {
  if (kind !== 'card') countEvent(`view-${kind}`);
  else if (card === undefined) countEvent('view-notfound');
  else countEvent('view-card', card);
  countEvent('language-shown', language);
}

/**
 * Takes a name of use into the list it waits its turn in, unless it was taken since the page
 * loaded; before the page is seen it is held. `inTurn` sends what was taken.
 */
function once(name: string, turn: Turn): void {
  const sent = sentBy(page!.win);
  if (sent.counted.has(name)) return;
  if (!sent.seen) {
    // Nothing is sent before the visit. What is drawn meanwhile is told once the page is seen.
    if (sent.held.length < WAITING && !sent.held.some(([held]) => held === name)) sent.held.push([name, turn]);
    return;
  }
  // A name that finds no room is not held against it: its next use is counted.
  if (sent.waiting[turn].length >= WAITING) return;
  sent.counted.add(name);
  sent.waiting[turn].push(name);
}

/**
 * Sends what waits, as far as the counter's limit has room, and has the browser call back for the
 * rest: no more than four requests leave in a second and a tenth, the visit and a page view among
 * them. The fixed names go first, then the names that say which one it was, each list in the order
 * it was filled. So a visitor who steps through thirty cards in a hurry is counted for every
 * control and every screen, and for as many of the cards as found room: the ones sent at once and
 * the sixteen that waited (twenty-one of thirty, measured on the demo with a key held down).
 */
function inTurn(): void {
  if (!page) return;
  const { game, win } = page;
  const sent = sentBy(win);
  const now = Date.now();
  while (lately(sent, now, SPAN) < LIMIT) {
    const name = sent.waiting[FIXED].shift() ?? sent.waiting[WHICH].shift();
    if (name === undefined) break;
    sent.at.push(now);
    request(countAddresses(game).visits, { p: name, e: 'true' }, win);
  }
  if (sent.timer || sent.waiting[FIXED].length + sent.waiting[WHICH].length === 0) return;
  sent.timer = true;
  win.setTimeout(
    () => {
      sent.timer = false;
      if (page?.win === win) inTurn();
    },
    Math.max(0, SPAN - (now - sent.at[0]!)),
  );
}

/**
 * The visit, and the first view with it: once for each page load, when the page is first seen.
 * `kind` is the kind of page that was opened, a fixed word.
 */
export function countVisit(game: Counted, kind: string, win: CountWindow = window): void {
  const sent = sentBy(win);
  if (sent.visited) return; // a second call in one page load does nothing
  sent.visited = true;
  const seen = () => {
    if (win.document.visibilityState !== 'visible') return; // not while the page is hidden
    win.document.removeEventListener('visibilitychange', seen);
    const r = cameFrom(game, win);
    send(game, countAddresses(game).visits, r ? { p: '/', r } : { p: '/' }, win);
    countView(game, kind, win);
    // The visit has gone: what was drawn before the page was seen is told now, and a name of use
    // is sent from here on.
    sent.seen = true;
    if (page?.win !== win) return;
    for (const [name, turn] of sent.held.splice(0)) once(name, turn);
    inTurn();
  };
  win.document.addEventListener('visibilitychange', seen);
  seen();
}

/**
 * The kind of page an address opens, as a view is named by: one of four fixed words, picked by
 * the route the address was read as. Which card, which search and which filter are no part of it.
 */
export const PAGE_KINDS: Readonly<Record<Route['name'], string>> = { grid: 'list', card: 'card', credits: 'credits', notFound: 'notfound' };
