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
 * second, visits are counted, and nothing is sent for a view or an event.
 *
 * The request is the one the owner's other card searches send, field for field: their sender is
 * kept beside the kit's tests as it is, and a test holds this file to it (test/count-sender.test.mjs
 * in the kit's own repository). What differs is where the values come from: the published host,
 * the site's name and its sister sites are read from the config, where the kit keeps them.
 */
import { countAddresses, type AnyGame } from '../core/define.ts';
import type { Route } from '../core/url.ts';

type Counted = Pick<AnyGame, 'site' | 'count'>;

/**
 * What the count reads of a browser, and all of it: the host name and the origin of the page, the
 * window around it, whether the browser is automated, the page a visitor came from, and whether
 * the page is seen. It sends with `fetch`.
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
}

/**
 * What the counter takes from one browser in a second (measured on GoatCounter 2.7.0). One more is
 * refused, and the browser then writes an error to its console; so one more is not sent.
 */
const LIMIT = 4;

/** What a page has sent: the visit is counted once for each page load. */
interface Sent {
  visited: boolean;
  readonly at: number[];
}
const pages = new WeakMap<object, Sent>();
function sentBy(win: object): Sent {
  let sent = pages.get(win);
  if (!sent) pages.set(win, (sent = { visited: false, at: [] }));
  return sent;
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

function send(game: Counted, countAddress: string, fields: Readonly<Record<string, string>>, win: CountWindow): void {
  if (!sends(game, countAddress, win)) return;
  const sent = sentBy(win);
  const now = Date.now();
  while (sent.at.length > 0 && now - sent.at[0]! >= 1000) sent.at.shift();
  if (sent.at.length >= LIMIT) return;
  sent.at.push(now);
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
 * What the page says about the count, in the footer and in the question about Google Analytics:
 * the key of one sentence of the kit's texts for what is counted, and null where nothing is.
 */
export function countSaid(game: Counted, win: CountWindow = window): 'count.said' | 'count.said.views' | null {
  const { visits, views } = counting(game, win);
  if (!visits) return null;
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

/** Something that happened on the page, by a fixed name: counted every time, where page views are. */
export function countEvent(game: Counted, name: string, win: CountWindow = window): void {
  named(game, name, win);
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
  };
  win.document.addEventListener('visibilitychange', seen);
  seen();
}

/**
 * The kind of page an address opens, as a view is named by: one of four fixed words, picked by
 * the route the address was read as. Which card, which search and which filter are no part of it.
 */
export const PAGE_KINDS: Readonly<Record<Route['name'], string>> = { grid: 'list', card: 'card', credits: 'credits', notFound: 'notfound' };
