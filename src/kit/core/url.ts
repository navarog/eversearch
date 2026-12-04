/**
 * The address is the state: which page is open and what the player asked for.
 *
 *   <base>                       the grid
 *   <base>card/<slug>/           the grid with one card's details open
 *   <base>credits/               the credits page
 *
 * and, on any of them, `?<section>=…&q=…&<filter>=…&sort=…`:
 *   section  set=gale             (a game with sections; the default section is not named)
 *   chips    type=vessel,crew
 *   range    renown=2..4
 *   toggle   starter=1
 */
import type { AnyGame } from './define.ts';
import { EMPTY_VIEW, defaultSection, fitView, sectionOf, sectionSorts, sectionValues, type SectionFacts, type ViewState } from './view.ts';

export type Route =
  | { readonly name: 'grid' }
  | { readonly name: 'card'; readonly slug: string }
  | { readonly name: 'credits' }
  | { readonly name: 'notFound' };

export interface Place {
  readonly route: Route;
  readonly view: ViewState;
}

export function parseRoute(basePath: string, pathname: string): Route {
  if (!pathname.startsWith(basePath)) {
    // GitHub Pages also answers without the trailing slash of the base.
    if (`${pathname}/` === basePath) return { name: 'grid' };
    return { name: 'notFound' };
  }
  const rest = pathname
    .slice(basePath.length)
    .replace(/index\.html$/, '')
    .replace(/\/+$/, '');
  if (rest === '') return { name: 'grid' };
  if (rest === 'credits') return { name: 'credits' };
  const card = /^card\/([^/]+)$/.exec(rest);
  if (card) {
    try {
      return { name: 'card', slug: decodeURIComponent(card[1]!) };
    } catch {
      return { name: 'notFound' };
    }
  }
  return { name: 'notFound' };
}

/** Lowest and highest value in the data, per range filter (see `rangeBounds` in view.ts). */
export type RangeBounds = Readonly<Record<string, readonly [number, number]>>;

/**
 * What the data holds, for reading an address: the facts of a section by its name (`sectionFacts`
 * in view.ts; `''` for a game without sections), or, as before sections, the bounds of the ranges alone.
 */
export type Known = RangeBounds | ((section: string) => SectionFacts | undefined);

/** The section a query string names; undefined when it names none the game has. */
export function parseSection(game: AnyGame, query: string): string | undefined {
  if (!game.sections) return undefined;
  const asked = new URLSearchParams(query).get(game.sections.id);
  return asked !== null && sectionValues(game).includes(asked) ? asked : undefined;
}

/**
 * Reads the view out of a query string. Anything it does not understand is
 * dropped. With `known`, a range is cut to what the data holds, and a range
 * that narrows nothing (or asks for values no card has) is dropped as well: a
 * hand-edited or outdated link must not leave the filter on with nothing to show for it.
 * In a game with sections, what the section of the address does not have is dropped too.
 * `section` is the section to read the address in when it names none (a card's own).
 */
export function parseView(game: AnyGame, query: string, known?: Known, section?: string): ViewState {
  const params = new URLSearchParams(query);
  const chips: Record<string, string[]> = {};
  const ranges: Record<string, [number, number]> = {};
  const toggles: Record<string, true> = {};
  const named = parseSection(game, query) ?? (section !== undefined && sectionValues(game).includes(section) ? section : undefined);
  const inSection = sectionOf(game, { section: named });
  const facts = typeof known === 'function' ? known(inSection) : undefined;
  const bounds = typeof known === 'function' ? facts?.bounds : known;

  for (const filter of game.filters) {
    const raw = params.get(filter.id);
    if (raw === null) continue;
    if (filter.kind === 'chips') {
      const def = game.fields[filter.field];
      const allowed = def && (def.kind === 'oneOf' || def.kind === 'manyOf') ? def.values : [];
      const asked = raw.split(',');
      let chosen = allowed.filter((value) => asked.includes(value));
      if (filter.select === 'one') chosen = chosen.slice(0, 1);
      if (chosen.length > 0) chips[filter.id] = chosen;
    } else if (filter.kind === 'range') {
      const match = /^(-?\d+(?:\.\d+)?)\.\.(-?\d+(?:\.\d+)?)$/.exec(raw);
      if (match) {
        let low = Number(match[1]);
        let high = Number(match[2]);
        if (bounds) {
          const [lowest, highest] = bounds[filter.id] ?? [Infinity, -Infinity];
          low = Math.max(low, lowest);
          high = Math.min(high, highest);
          if (low <= lowest && high >= highest) continue;
        }
        if (low <= high) ranges[filter.id] = [low, high];
      }
    } else if (raw === '1') {
      toggles[filter.id] = true;
    }
  }

  const sort = params.get('sort');
  const view: ViewState = {
    q: params.get('q') ?? '',
    sort: sort !== null && sectionSorts(game, inSection).some((s) => s.id === sort) ? sort : null,
    chips,
    ranges,
    toggles,
  };
  if (!game.sections) return view;
  // What the section does not have is no part of a view of it.
  return facts ? fitView(facts, view, inSection) : { ...view, section: inSection };
}

/**
 * The place an address names. A card's own address names no section; `cardSection` says which
 * one the card with that address part is in, so that it opens among its own.
 */
export function parsePlace(
  game: AnyGame,
  pathname: string,
  query: string,
  known?: Known,
  cardSection?: (slug: string) => string | undefined,
): Place {
  const route = parseRoute(game.site.basePath, pathname);
  const own = route.name === 'card' && cardSection ? cardSection(route.slug) : undefined;
  return { route, view: parseView(game, query, known, own) };
}

/**
 * The query string of a view, in one fixed order, so equal views have equal addresses.
 *
 * The default section needs no saying, with one exception: in a game that remembers the section an
 * address that names none is the site's door, which leads to the section chosen last. There the
 * default section's own address names it, like any other, or no link would lead to it for a visitor
 * who chose another. A view that names no section is written without one: the door.
 */
export function viewQuery(game: AnyGame, view: ViewState): string {
  return queryOf(game, view, game.sections?.remember === true && view.section !== undefined);
}

function queryOf(game: AnyGame, view: ViewState, nameDefault: boolean): string {
  const parts: string[] = [];
  const add = (key: string, value: string) =>
    // Commas and dots stay readable; everything else is escaped.
    parts.push(`${key}=${encodeURIComponent(value).replace(/%2C/g, ',').replace(/%20/g, '+')}`);

  // The section first: it says which list the rest is about.
  const section = sectionOf(game, view);
  if (game.sections && (nameDefault || section !== defaultSection(game))) add(game.sections.id, section);
  if (view.q.trim() !== '') add('q', view.q);
  for (const filter of game.filters) {
    if (filter.kind === 'chips') {
      const chosen = view.chips[filter.id];
      if (chosen && chosen.length > 0) add(filter.id, chosen.join(','));
    } else if (filter.kind === 'range') {
      const range = view.ranges[filter.id];
      if (range) add(filter.id, `${range[0]}..${range[1]}`);
    } else if (view.toggles[filter.id]) {
      add(filter.id, '1');
    }
  }
  // The first sort order is the default; it only needs saying while searching.
  if (view.sort && !(view.sort === sectionSorts(game, section)[0]!.id && view.q.trim() === '')) add('sort', view.sort);
  return parts.length > 0 ? `?${parts.join('&')}` : '';
}

export function routePath(basePath: string, route: Route): string {
  switch (route.name) {
    case 'card':
      return `${basePath}card/${encodeURIComponent(route.slug)}/`;
    case 'credits':
      return `${basePath}credits/`;
    default:
      return basePath;
  }
}

/** Path and query for a place, ready for a link or `history.pushState`. */
export function placeHref(game: AnyGame, route: Route, view: ViewState = EMPTY_VIEW): string {
  // A card says which section it is in: its own address never has to name the default one.
  return routePath(game.site.basePath, route) + (route.name === 'card' ? queryOf(game, view, false) : viewQuery(game, view));
}
