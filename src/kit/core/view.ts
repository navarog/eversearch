/**
 * What the player asked for (search words, filters, sort order) and the cards
 * that answer it, with the count beside every chip.
 */
import type { AnyCard, AnyFilter, AnyGame, ChipsFilter, Fields, FilterGroup, SortDef } from './define.ts';
import { buildIndex, search, type SearchIndex } from './search.ts';

export interface ViewState {
  readonly q: string;
  /** Id of a sort order; `null` means best match while searching, else the game's first order. */
  readonly sort: string | null;
  /** Chosen values per chips filter. */
  readonly chips: Readonly<Record<string, readonly string[]>>;
  /** Lowest and highest value per narrowed range filter. */
  readonly ranges: Readonly<Record<string, readonly [number, number]>>;
  /** The toggles that are on. */
  readonly toggles: Readonly<Record<string, true>>;
  /** The section, for a game that has sections. Left out: the game's default section. */
  readonly section?: string;
  /**
   * The language as the address names it (`lang`), where the address needs to: see core/language.ts.
   * It is the store's to set: a view that is made from another (`{ ...view, q }`) carries it along,
   * and a view made from nothing gets it from the store when it is gone to.
   */
  readonly lang?: string;
}

export const EMPTY_VIEW: ViewState = { q: '', sort: null, chips: {}, ranges: {}, toggles: {} };

/**
 * How many filters are narrowing the view (the search box is not a filter, and neither is the
 * section). With `game`, only the filters of the panel are counted: one the site draws itself
 * (`hidden: true`) is left out, as on the "Filters" button.
 */
export function activeFilterCount(view: ViewState, game?: AnyGame): number {
  const counted = (id: string) => !game?.filters.some((filter) => filter.id === id && filter.hidden);
  return (
    Object.entries(view.chips).filter(([id, values]) => values.length > 0 && counted(id)).length +
    Object.keys(view.ranges).filter(counted).length +
    Object.keys(view.toggles).filter(counted).length
  );
}

/**
 * Whether a group of filters is open: as the visitor left it (`kept`, by group id), else as the game
 * says (`open`), else open where the filters stand beside the list (`wide`) and closed on a phone.
 */
export function groupOpen(group: FilterGroup, kept: Readonly<Record<string, boolean>>, wide: boolean): boolean {
  return kept[group.id] ?? group.open ?? wide;
}

/** How many values of these filters are chosen: every chip, a range that narrows, a switch that is on. */
export function chosenCount(view: ViewState, filters: readonly AnyFilter[]): number {
  let count = 0;
  for (const filter of filters) {
    if (filter.kind === 'chips') count += view.chips[filter.id]?.length ?? 0;
    else if (filter.kind === 'range') count += view.ranges[filter.id] ? 1 : 0;
    else count += view.toggles[filter.id] ? 1 : 0;
  }
  return count;
}

/** One entry of the filter panel: a filter on its own, or a group that folds with the filters in it. */
export type PanelEntry = { readonly filter: AnyFilter } | { readonly group: FilterGroup; readonly filters: readonly AnyFilter[] };

/**
 * The filter panel as it is drawn, from the filters of the list the visitor is in. A filter the
 * site draws itself and a range whose ends do not differ are left out. A group stands where the
 * first of its filters would, with every filter of it that is left; a group with none is not drawn.
 */
export function filterPanel(
  game: AnyGame,
  filters: readonly AnyFilter[],
  bounds: Readonly<Record<string, readonly [number, number]>>,
): PanelEntry[] {
  const drawn = filters.filter((filter) => !filter.hidden && (filter.kind !== 'range' || (bounds[filter.id] !== undefined && bounds[filter.id]![0] < bounds[filter.id]![1])));
  const groupOf = (id: string) => game.filterGroups?.find((group) => group.filters.includes(id));
  const entries: PanelEntry[] = [];
  const placed = new Set<string>();
  for (const filter of drawn) {
    const group = groupOf(filter.id);
    if (!group) entries.push({ filter });
    else if (!placed.has(group.id)) {
      placed.add(group.id);
      entries.push({ group, filters: drawn.filter((other) => group.filters.includes(other.id)) });
    }
  }
  return entries;
}

export function isEmptyView(view: ViewState): boolean {
  return view.q.trim() === '' && activeFilterCount(view) === 0;
}

// ------------------------------------------------------------- sections

/** The sections of a game, in the order their field declares them; none for a game without sections. */
export function sectionValues(game: AnyGame): readonly string[] {
  const def = game.sections ? game.fields[game.sections.field] : undefined;
  return def && def.kind === 'oneOf' ? def.values : [];
}

/** The section a plain address shows; `''` for a game without sections. */
export function defaultSection(game: AnyGame): string {
  const values = sectionValues(game);
  const named = game.sections?.default;
  return named !== undefined && values.includes(named) ? named : (values[0] ?? '');
}

/** The section a view is in; `''` for a game without sections. */
export function sectionOf(game: AnyGame, view: Pick<ViewState, 'section'>): string {
  return view.section !== undefined && sectionValues(game).includes(view.section) ? view.section : defaultSection(game);
}

/** The sort orders a section offers, its default first. */
export function sectionSorts(game: AnyGame, section: string): readonly SortDef[] {
  const named = game.sections?.sorts?.[section];
  if (!named) return game.sorts;
  const sorts = named.flatMap((id) => game.sorts.filter((sort) => sort.id === id));
  return sorts.length > 0 ? sorts : game.sorts;
}

/** What one section holds, worked out from its cards. A game without sections is one section, `''`. */
export interface SectionFacts {
  /** How many cards it has. */
  readonly total: number;
  /** The filters it has, in the order of the config; those the site draws itself (`hidden`) included. */
  readonly filters: readonly AnyFilter[];
  /** The sort orders it offers, its default first. */
  readonly sorts: readonly SortDef[];
  /** Lowest and highest value among its cards, per range filter. */
  readonly bounds: Readonly<Record<string, readonly [number, number]>>;
  /** Per chips filter: the values to choose from, in the order their field declares them. */
  readonly values: Readonly<Record<string, readonly string[]>>;
}
export type Sections = Readonly<Record<string, SectionFacts>>;

function declaredValues(game: AnyGame, filter: ChipsFilter): readonly string[] {
  const def = game.fields[filter.field];
  return def && (def.kind === 'oneOf' || def.kind === 'manyOf') ? def.values : [];
}

/**
 * The facts of every section. Without sections there is one, `''`, with every filter and every
 * declared value, as the game says. With sections, a section offers the values its own cards have,
 * and the filters named for it in the config; where none are named, the filters that can narrow
 * its list.
 */
export function sectionFacts(game: AnyGame, cards: readonly AnyCard[]): Sections {
  const config = game.sections;
  if (!config) {
    const values: Record<string, readonly string[]> = {};
    for (const filter of game.filters) if (filter.kind === 'chips') values[filter.id] = declaredValues(game, filter);
    return { '': { total: cards.length, filters: game.filters, sorts: game.sorts, bounds: rangeBounds(game, cards), values } };
  }
  const facts: Record<string, SectionFacts> = {};
  for (const section of sectionValues(game)) {
    const own = cards.filter((card) => card[config.field] === section);
    const bounds = rangeBounds(game, own);
    const values: Record<string, readonly string[]> = {};
    const narrows = new Set<string>();
    for (const filter of game.filters) {
      if (filter.kind === 'chips') {
        const had = new Map<string, number>();
        for (const card of own) {
          const value = card[filter.field];
          for (const one of Array.isArray(value) ? (value as unknown[]) : [value]) {
            if (typeof one === 'string') had.set(one, (had.get(one) ?? 0) + 1);
          }
        }
        const present = declaredValues(game, filter).filter((value) => had.has(value));
        values[filter.id] = present;
        // It can narrow the list when some value is on a card or more, and not on all of them.
        if (present.some((value) => had.get(value)! < own.length)) narrows.add(filter.id);
      } else if (filter.kind === 'range') {
        const limits = bounds[filter.id];
        if (limits && limits[0] < limits[1]) narrows.add(filter.id);
      } else {
        const on = own.filter((card) => passes(card, filter, { ...EMPTY_VIEW, toggles: { [filter.id]: true } })).length;
        if (on > 0 && on < own.length) narrows.add(filter.id);
      }
    }
    const named = config.filters?.[section];
    // A filter the site draws itself is in every section: the lists of the config name what the panel shows.
    const filters = game.filters.filter((filter) => filter.hidden || (named ? named.includes(filter.id) : narrows.has(filter.id)));
    facts[section] = { total: own.length, filters, sorts: sectionSorts(game, section), bounds, values };
  }
  return facts;
}

/**
 * A view as a section can show it: the search words stay, and so does every filter the section
 * has, with the values its cards have and a range cut to what they hold. What the section does
 * not have is dropped, and so is a range that narrows nothing there.
 */
export function fitView(facts: SectionFacts, view: ViewState, section?: string): ViewState {
  const chips: Record<string, readonly string[]> = {};
  const ranges: Record<string, readonly [number, number]> = {};
  const toggles: Record<string, true> = {};
  for (const filter of facts.filters) {
    if (filter.kind === 'chips') {
      const chosen = (view.chips[filter.id] ?? []).filter((value) => facts.values[filter.id]?.includes(value));
      if (chosen.length > 0) chips[filter.id] = chosen;
    } else if (filter.kind === 'range') {
      const range = view.ranges[filter.id];
      const limits = facts.bounds[filter.id];
      if (!range || !limits) continue;
      const low = Math.max(range[0], limits[0]);
      const high = Math.min(range[1], limits[1]);
      if (low <= high && !(low <= limits[0] && high >= limits[1])) ranges[filter.id] = [low, high];
    } else if (view.toggles[filter.id]) {
      toggles[filter.id] = true;
    }
  }
  const sort = view.sort !== null && facts.sorts.some((one) => one.id === view.sort) ? view.sort : null;
  const fitted: ViewState = { q: view.q, sort, chips, ranges, toggles, ...(view.lang === undefined ? {} : { lang: view.lang }) };
  return section === undefined ? fitted : { ...fitted, section };
}

/** The same question put to another section: what `fitView` keeps of it, in that section. */
export function switchSection(sections: Sections, view: ViewState, section: string): ViewState {
  const facts = sections[section];
  return facts ? fitView(facts, view, section) : view;
}

// ------------------------------------------------------------- prepared

/** Everything worked out once per card list. */
export interface Prepared {
  readonly game: AnyGame;
  readonly cards: readonly AnyCard[];
  readonly index: SearchIndex;
  /** Lowest and highest value in the data, per range filter, over every card. */
  readonly bounds: Readonly<Record<string, readonly [number, number]>>;
  /** What each section holds; one section `''` for a game without sections. */
  readonly sections: Sections;
}

/** Lowest and highest value in the data, per range filter. A filter no card has a value for gets none. */
export function rangeBounds(game: AnyGame, cards: readonly AnyCard[]): Readonly<Record<string, readonly [number, number]>> {
  const bounds: Record<string, readonly [number, number]> = {};
  for (const filter of game.filters) {
    if (filter.kind !== 'range') continue;
    let low = Infinity;
    let high = -Infinity;
    for (const card of cards) {
      const value = card[filter.field];
      if (typeof value !== 'number') continue;
      if (value < low) low = value;
      if (value > high) high = value;
    }
    if (low <= high) bounds[filter.id] = [low, high];
  }
  return bounds;
}

export function prepare(game: AnyGame, cards: readonly AnyCard[]): Prepared {
  return {
    game,
    cards,
    index: buildIndex(cards, game.fields, game.icons),
    bounds: rangeBounds(game, cards),
    sections: sectionFacts(game, cards),
  };
}

// -------------------------------------------------------------- filters

function hasValue(card: AnyCard, field: string, value: string): boolean {
  const own = card[field];
  return Array.isArray(own) ? own.includes(value) : own === value;
}

function passesChips(card: AnyCard, filter: ChipsFilter, chosen: readonly string[]): boolean {
  if (chosen.length === 0) return true;
  if (filter.select === 'many' && filter.match === 'all') {
    return chosen.every((value) => hasValue(card, filter.field, value));
  }
  return chosen.some((value) => hasValue(card, filter.field, value));
}

/** Does the card pass this one filter? */
export function passes(card: AnyCard, filter: AnyFilter, view: ViewState): boolean {
  switch (filter.kind) {
    case 'chips':
      return passesChips(card, filter, view.chips[filter.id] ?? []);
    case 'range': {
      const range = view.ranges[filter.id];
      if (!range) return true;
      const value = card[filter.field];
      return typeof value === 'number' && value >= range[0] && value <= range[1];
    }
    case 'toggle': {
      if (!view.toggles[filter.id]) return true;
      const value = card[filter.field];
      return value !== undefined && value !== false && value !== '';
    }
  }
}

// ----------------------------------------------------------------- sort

function compareBy(sort: SortDef, fields: Fields, collator: Intl.Collator) {
  const keys = sort.by.map((key) => {
    const def = fields[key.field];
    const order = def && def.kind === 'oneOf' ? def.values : null;
    return { field: key.field, sign: key.dir === 'desc' ? -1 : 1, order };
  });
  return (a: AnyCard, b: AnyCard): number => {
    for (const { field, sign, order } of keys) {
      const x = a[field];
      const y = b[field];
      // A card without the value goes last, whichever the direction.
      const xMissing = x === undefined || x === null;
      const yMissing = y === undefined || y === null;
      if (xMissing || yMissing) {
        if (xMissing && yMissing) continue;
        return xMissing ? 1 : -1;
      }
      let result: number;
      if (typeof x === 'number' && typeof y === 'number') result = x - y;
      else if (order) result = order.indexOf(String(x)) - order.indexOf(String(y));
      else result = collator.compare(String(x), String(y));
      if (result !== 0) return sign * result;
    }
    return 0;
  };
}

/** The sort order in force: the chosen one, else best match while searching, else the first of the section. */
export function effectiveSort(game: AnyGame, view: ViewState): SortDef | 'relevance' {
  const sorts = sectionSorts(game, sectionOf(game, view));
  const chosen = view.sort ? sorts.find((sort) => sort.id === view.sort) : undefined;
  if (chosen) return chosen;
  return view.q.trim() !== '' ? 'relevance' : sorts[0]!;
}

// ------------------------------------------------------------------ run

export interface ViewResult {
  /** The matching cards, in the order to show them. */
  readonly cards: readonly AnyCard[];
  /** For each chips filter and each value: how many cards choosing it would show. */
  readonly counts: Readonly<Record<string, Readonly<Record<string, number>>>>;
  /**
   * For each section: how many cards it would show for the same search words, with the filters it
   * shares with this view. Empty for a game without sections.
   */
  readonly sections: Readonly<Record<string, number>>;
}

export function runView(prepared: Prepared, view: ViewState, language = 'en'): ViewResult {
  const { game, cards, index } = prepared;
  const section = sectionOf(game, view);
  const filters = prepared.sections[section]?.filters ?? game.filters;
  const searching = view.q.trim() !== '';
  // The other sections, each with the view as it would be there.
  const sectionField = game.sections?.field;
  const elsewhere = new Map<string, { readonly filters: readonly AnyFilter[]; readonly view: ViewState }>();
  const sections: Record<string, number> = {};
  if (sectionField !== undefined) {
    for (const [other, facts] of Object.entries(prepared.sections)) {
      sections[other] = 0;
      if (other !== section) elsewhere.set(other, { filters: facts.filters, view: fitView(facts, view) });
    }
  }

  // Cards that pass the search, in data order or best first.
  let pool: number[];
  if (searching) pool = search(index, view.q).map((hit) => hit.index);
  else pool = cards.map((_, i) => i);

  const counts: Record<string, Record<string, number>> = {};
  for (const filter of filters) {
    if (filter.kind !== 'chips') continue;
    const values = prepared.sections[section]?.values[filter.id] ?? declaredValues(game, filter);
    counts[filter.id] = Object.fromEntries(values.map((value) => [value, 0]));
  }

  const count = (filter: ChipsFilter, card: AnyCard) => {
    const bucket = counts[filter.id]!;
    const own = card[filter.field];
    if (Array.isArray(own)) {
      for (const value of own) if (value in bucket) bucket[value]!++;
    } else if (typeof own === 'string' && own in bucket) {
      bucket[own]!++;
    }
  };

  const matching: number[] = [];
  for (const i of pool) {
    const card = cards[i]!;
    if (sectionField !== undefined && card[sectionField] !== section) {
      // A card of another section: it counts there, when that section would show it.
      const there = elsewhere.get(String(card[sectionField]));
      if (there && there.filters.every((filter) => passes(card, filter, there.view))) sections[String(card[sectionField])]!++;
      continue;
    }
    let failed: AnyFilter | null = null;
    let failures = 0;
    for (const filter of filters) {
      if (!passes(card, filter, view)) {
        failures++;
        failed = filter;
        if (failures > 1) break;
      }
    }
    if (failures === 0) {
      matching.push(i);
      if (sectionField !== undefined) sections[section]!++;
      // The card is in view: it counts for every chip it carries.
      for (const filter of filters) if (filter.kind === 'chips') count(filter, card);
    } else if (failures === 1 && failed !== null && failed.kind === 'chips') {
      // Only this filter hides the card. Picking one of its values would show
      // it, unless the filter wants all chosen values at once.
      const wantsAll = failed.select === 'many' && failed.match === 'all';
      if (!wantsAll) count(failed, card);
    }
  }

  const order = effectiveSort(game, view);
  if (order !== 'relevance') {
    const compare = compareBy(order, game.fields, new Intl.Collator(language, { sensitivity: 'base', numeric: true }));
    matching.sort((a, b) => compare(cards[a]!, cards[b]!) || a - b);
  }
  return { cards: matching.map((i) => cards[i]!), counts, sections };
}

// ------------------------------------------------------- state changes

/** Flip one chip. A `select: 'one'` filter keeps at most one value. */
export function toggleChip(view: ViewState, filter: ChipsFilter, value: string, order: readonly string[]): ViewState {
  const chosen = view.chips[filter.id] ?? [];
  let next: string[];
  if (chosen.includes(value)) next = chosen.filter((v) => v !== value);
  else if (filter.select === 'one') next = [value];
  else next = order.filter((v) => v === value || chosen.includes(v));
  const chips = { ...view.chips };
  if (next.length > 0) chips[filter.id] = next;
  else delete chips[filter.id];
  return { ...view, chips };
}

/** Narrow a range. The full range (or wider) switches the filter off. */
export function setRange(
  view: ViewState,
  id: string,
  range: readonly [number, number],
  bounds: readonly [number, number],
): ViewState {
  const low = Math.max(bounds[0], Math.min(range[0], range[1]));
  const high = Math.min(bounds[1], Math.max(range[0], range[1]));
  const ranges = { ...view.ranges };
  if (low <= bounds[0] && high >= bounds[1]) delete ranges[id];
  else ranges[id] = [low, high];
  return { ...view, ranges };
}

export function setToggle(view: ViewState, id: string, on: boolean): ViewState {
  const toggles = { ...view.toggles };
  if (on) toggles[id] = true;
  else delete toggles[id];
  return { ...view, toggles };
}

/** Removes every filter and the search words; the sort order, the section and the language of the address stay. */
export function clearAll(view: ViewState): ViewState {
  const cleared = { ...EMPTY_VIEW, sort: view.sort, ...(view.lang === undefined ? {} : { lang: view.lang }) };
  return view.section === undefined ? cleared : { ...cleared, section: view.section };
}
