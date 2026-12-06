/**
 * What a page the visitor goes on to is told about the one they left.
 *
 * A browser tells the next page where the visitor came from. To another host it names the site alone;
 * to a page of the same host it names the whole address, and the sites of one account are folders of
 * one host (`<account>.github.io/<repo>/`). So a sister site, and a card of this site opened in a
 * new tab, would read what the visitor searched for and filtered by, and a site with Google Analytics
 * reports the address it was reached from.
 *
 * While the address holds a view, the page names the site alone to whatever comes next: the kit keeps
 * one `<meta name="referrer" content="origin">` of its own in the head. That speaks for the whole
 * page, so it holds however the visitor goes on (a click, a middle click, a finger held on a link, the
 * menu that offers a new tab) and for what a script opens (`window.open`, `location.assign`). No event
 * has to reach the kit first, and no browser has to read a word from the link it opens.
 *
 * On an address without a view the page says again what a browser takes when nothing is said: the
 * whole address to a page of the same host. The kit's element stays in the page and says so, because
 * taking it out takes nothing back. A page whose address never held a view is not touched, and a link
 * that says for itself what it tells (`referrerpolicy`) keeps its word.
 *
 * The price: a script cannot read what the host says about this (a `Referrer-Policy` header), so from
 * the first view of a page load on, the kit's word stands in its place.
 */
import type { AnyGame } from '../core/define.ts';
import { holdsView } from '../core/url.ts';

/** What a browser takes when a page says nothing. */
export const UNSAID = 'strict-origin-when-cross-origin';
/** Marks the element as the kit's. */
const OURS = 'data-kit-referrer';

/** What the store calls whenever the address has changed (app/store.ts). */
export function referrerGuard(game: AnyGame, win: Window = window): () => void {
  let said: Element | undefined;
  return () => {
    const word = holdsView(game, win.location.search) ? 'origin' : UNSAID;
    if (said) {
      if (said.getAttribute('content') !== word) said.setAttribute('content', word);
      return;
    }
    if (word === UNSAID) return;
    said = win.document.createElement('meta');
    said.setAttribute('name', 'referrer');
    said.setAttribute('content', word);
    said.setAttribute(OURS, '');
    // Read by the browser as it goes in, and from then on whenever its content changes.
    win.document.head.append(said);
  };
}
