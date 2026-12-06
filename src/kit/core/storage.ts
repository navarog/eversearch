/**
 * Names for what a site keeps in the visitor's browser.
 *
 * Storage belongs to the host, not to the site. On GitHub Pages every site of
 * an account is a folder of one host (`<account>.github.io/<repo>/`), so two
 * sites made from the kit read and write the same storage. What a visitor
 * says to one site is kept for that site: the name carries the base path, as
 * the name of the service worker's cache does (scripts/lib/sw-template.js).
 *
 * - `consent`: the answer about Google Analytics. A yes to one site is no yes
 *   to another.
 * - `consent-date`: the day that answer was given, for a site that asks again
 *   after a number of days.
 * - `language`: picked from this site's list, for this game's cards.
 * - `scroll`: the places on the page of this site's history entries.
 * - `section`: the section the visitor chose last, for a game that remembers it.
 * - `groups`: which groups of filters the visitor opened or closed.
 *
 * The theme is the one name that sites share, on purpose: see THEME_KEY in
 * pages.ts.
 */
import type { AnyGame } from './define.ts';

export type SiteKey = 'consent' | 'consent-date' | 'language' | 'scroll' | 'section' | 'groups';

export function siteKey(game: Pick<AnyGame, 'site'>, name: SiteKey): string {
  return `kit:${game.site.basePath}:${name}`;
}
