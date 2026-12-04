/**
 * The contract between the kit and a game.
 *
 * A game declares its card fields once (`fields`). From that one declaration
 * come the TypeScript type of a card (`CardOf`), the JSON Schema of the data
 * file, the data checks, the search index and the options of every filter.
 * Filters and sort orders name fields by key, so a typo fails `tsc`.
 *
 * This file is plain data and types: Node can import it without a build.
 */

// ---------------------------------------------------------------- fields

export interface IdField {
  readonly kind: 'id';
}
export interface TextField {
  readonly kind: 'text';
  readonly optional?: boolean;
  /** Search weight. A field without it is not searched. */
  readonly search?: number;
  /** The text may contain `[token]` icons. */
  readonly icons?: boolean;
}
export interface NumberField {
  readonly kind: 'number';
  readonly optional?: boolean;
  readonly min?: number;
  readonly max?: number;
  /**
   * Search weight: with it the number is found by its digits, and a number typed alone puts the
   * cards with that number first. A number field without it is not searched.
   */
  readonly search?: number;
}
export interface OneOfField {
  readonly kind: 'oneOf';
  readonly values: readonly string[];
  readonly optional?: boolean;
}
export interface ManyOfField {
  readonly kind: 'manyOf';
  readonly values: readonly string[];
  readonly optional?: boolean;
}
/** A yes/no mark. Left out of the data when "no". */
export interface FlagField {
  readonly kind: 'flag';
  readonly optional: true;
}
/** File name of a picture in `public/art/`. Its credit comes from `data/sources.json`. */
export interface PictureField {
  readonly kind: 'picture';
  readonly optional: true;
}

export type FieldDef =
  | IdField
  | TextField
  | NumberField
  | OneOfField
  | ManyOfField
  | FlagField
  | PictureField;

/** Every game has an `id` (unique, never reused) and a `name`. */
export type Fields = {
  readonly id: IdField;
  readonly name: TextField;
  readonly [key: string]: FieldDef;
};

interface Optional {
  readonly optional?: boolean;
}
type TextOptions = Omit<TextField, 'kind'>;
type NumberOptions = Omit<NumberField, 'kind'>;

/** Builders that keep literal types, so `CardOf` can see values and optionality. */
export const field = {
  id: (): IdField => ({ kind: 'id' }),
  text: <const O extends TextOptions = {}>(options?: O) =>
    ({ kind: 'text', ...options }) as { readonly kind: 'text' } & O,
  number: <const O extends NumberOptions = {}>(options?: O) =>
    ({ kind: 'number', ...options }) as { readonly kind: 'number' } & O,
  oneOf: <const V extends readonly string[], const O extends Optional = {}>(values: V, options?: O) =>
    ({ kind: 'oneOf', values, ...options }) as { readonly kind: 'oneOf'; readonly values: V } & O,
  manyOf: <const V extends readonly string[], const O extends Optional = {}>(values: V, options?: O) =>
    ({ kind: 'manyOf', values, ...options }) as { readonly kind: 'manyOf'; readonly values: V } & O,
  flag: (): FlagField => ({ kind: 'flag', optional: true }),
  picture: (): PictureField => ({ kind: 'picture', optional: true }),
};

type ValueOf<F> = F extends { readonly kind: 'id' | 'text' | 'picture' }
  ? string
  : F extends { readonly kind: 'number' }
    ? number
    : F extends { readonly kind: 'oneOf'; readonly values: readonly (infer V)[] }
      ? V
      : F extends { readonly kind: 'manyOf'; readonly values: readonly (infer V)[] }
        ? readonly V[]
        : F extends { readonly kind: 'flag' }
          ? boolean
          : never;

type OptionalKeys<Fs> = {
  [K in keyof Fs]: Fs[K] extends { readonly optional: true } ? K : never;
}[keyof Fs];

type Simplify<T> = { [K in keyof T]: T[K] } & {};

/** The type of one card, read off the field declarations. */
export type CardOf<Fs> = Simplify<
  { readonly [K in Exclude<keyof Fs, OptionalKeys<Fs>>]: ValueOf<Fs[K]> } & {
    readonly [K in OptionalKeys<Fs>]?: ValueOf<Fs[K]>;
  }
>;

/** A card as the kit sees it: the two fields it relies on, the rest by field kind. */
export interface AnyCard {
  readonly id: string;
  readonly name: string;
  readonly [field: string]: unknown;
}

/** Keys of the fields that are of one of the given kinds. */
export type FieldKeys<Fs, Kind extends FieldDef['kind']> = {
  [K in keyof Fs]: Fs[K] extends { readonly kind: Kind } ? K : never;
}[keyof Fs] &
  string;

// --------------------------------------------------------------- filters

/**
 * Chips with counts.
 * - `select: 'many'` lets the player pick several values; `match` says whether
 *   a card needs any of them (default) or all of them (for `manyOf` fields).
 * - `select: 'one'` behaves like radio buttons: one value or none.
 */
export interface ChipsFilter<K extends string = string> {
  /** Also the name of the URL parameter. */
  readonly id: string;
  readonly kind: 'chips';
  readonly field: K;
  readonly select: 'many' | 'one';
  readonly match?: 'any' | 'all';
  /** Show the icon `[<value>]` on each chip when the icon map has one. */
  readonly icons?: boolean;
  /**
   * The kit reads the filter from the address, applies it and clears it with "Clear all", and draws
   * nothing for it: the site draws its own control in one of its parts (`src/game/parts.tsx`) and
   * changes the view through the store. It is not counted on the "Filters" button, which speaks
   * for the panel.
   */
  readonly hidden?: boolean;
}
/** A lowest and a highest value. Cards without the field drop out once the range is narrowed. */
export interface RangeFilter<K extends string = string> {
  readonly id: string;
  readonly kind: 'range';
  readonly field: K;
  /** As for a chips filter: applied, and drawn by the site. */
  readonly hidden?: boolean;
}
/** A switch: when on, only cards that have the flag (or the picture). */
export interface ToggleFilter<K extends string = string> {
  readonly id: string;
  readonly kind: 'toggle';
  readonly field: K;
  /** As for a chips filter: applied, and drawn by the site. */
  readonly hidden?: boolean;
}

export type AnyFilter = ChipsFilter | RangeFilter | ToggleFilter;
export type FilterOf<Fs> =
  | ChipsFilter<FieldKeys<Fs, 'oneOf' | 'manyOf'>>
  | RangeFilter<FieldKeys<Fs, 'number'>>
  | ToggleFilter<FieldKeys<Fs, 'flag' | 'picture'>>;

// ----------------------------------------------------------------- sorts

export interface SortKey<K extends string = string> {
  readonly field: K;
  readonly dir?: 'asc' | 'desc';
}
/** A sort order. The first one in the list is the default. Ties keep the data order. */
export interface SortDef<K extends string = string> {
  /** Also the value of the `sort` URL parameter. */
  readonly id: string;
  readonly by: readonly SortKey<K>[];
}
export type SortOf<Fs> = SortDef<FieldKeys<Fs, 'id' | 'text' | 'number' | 'oneOf'>>;

// -------------------------------------------------------------- sections

/**
 * A choice of lists that is not a filter: the games of one family, a base game and what is not played
 * with it. Every card is in one section, the visitor is always in one, and the choice is in the
 * address (`?<id>=<section>`; the default section needs no parameter). A section has its own count,
 * shows the filters that can narrow its list and the values its cards have, and may have its own
 * sort orders. "Clear all" keeps the section, and the "Filters" button does not count it.
 */
export interface SectionsConfig<K extends string = string> {
  /** Name of the URL parameter, as a filter's id is: lower-case letters and digits. */
  readonly id: string;
  /** The `oneOf` field that says which section a card is in. Every card has it. */
  readonly field: K;
  /** The section a plain address shows. Left out: the first value of the field. */
  readonly default?: string;
  /**
   * Keep the section the visitor chose last, for this site, and start there when they arrive at an
   * address that names none. A card's own address still opens in the card's section. Left out: no.
   */
  readonly remember?: boolean;
  /**
   * Which filters a section shows, by filter id. A section left out shows every filter that can
   * narrow its list: chips with a value that some of its cards have and some do not, a range whose
   * ends differ, a switch that some of its cards have and some do not. Either way a chips filter
   * offers the values that cards of the section have, and no others. A filter the site draws itself
   * (`hidden`) is in every section and is not named here.
   */
  readonly filters?: Readonly<Record<string, readonly string[]>>;
  /** Which sort orders a section offers, by id, its default first. A section left out offers all of them. */
  readonly sorts?: Readonly<Record<string, readonly string[]>>;
}

// ------------------------------------------------------------------ site

export interface SiteLink {
  readonly name: string;
  readonly url: string;
}

export interface SiteConfig {
  /** Name of the site, for the title bar and the header. */
  readonly name: string;
  /** Name of the game, for sentences. */
  readonly game: string;
  /** Who publishes the game. Shown in the "unofficial fan site" notice. */
  readonly publisher: string;
  /** One sentence for search engines and link previews. */
  readonly description: string;
  /** Where the site lives, without a path: `https://<user>.github.io`. */
  readonly origin: string;
  /** THE base path, the only place it is set: `/<repo>/` (or `/` on a custom domain). */
  readonly basePath: string;
  /** Link to the source code. */
  readonly sourceUrl: string;
  /** The licence of the site's code. */
  readonly licence: SiteLink;
  /** The owner's other sites, for the footer. */
  readonly otherSites: readonly SiteLink[];
  /**
   * Links of the site's own, for the footer and for the end of every page written at build time:
   * where to report a wrong card, the publisher's page of the game, its rule books.
   */
  readonly links?: readonly SiteLink[];
  /** Picture for link previews: a file in `public/`, PNG or JPEG, 1200×630. */
  readonly previewImage?: string;
  /** Browser chrome colour per theme. */
  readonly themeColor: { readonly light: string; readonly dark: string };
  /** Font files in `public/` to preload (the ones the first screen needs). */
  readonly preloadFonts?: readonly string[];
  /**
   * Whether a card's details show its id ("Card ny-001"). Set it to `false` when the id is a key of the
   * data file and not a number printed on the card. Left out: shown.
   */
  readonly idShown?: boolean;
}

/** An answer about visit counting that a site kept before it moved onto the kit. */
export interface OldAnswer {
  readonly answer: 'granted' | 'denied';
  /** When it was given, in milliseconds since 1970 (`Date.parse(…)`). Left out: the day it is carried over. */
  readonly at?: number;
}

/** Off unless a game sets it. Nothing loads before the visitor agrees. */
export interface AnalyticsConfig {
  readonly provider: 'ga4';
  /** Measurement id, `G-XXXXXXXXXX`. */
  readonly id: string;
  /**
   * Ask again this many days after the answer; the kit keeps the day beside the answer. Until the visitor
   * answers anew nothing is counted. Left out: the answer holds until the visitor changes it.
   */
  readonly askAgainAfterDays?: number;
  /**
   * For a site that asked before it moved onto the kit: reads the answer it kept then from the browser's
   * storage, or returns `null`. It is called when the kit has no answer of its own, and what it returns is
   * kept under the kit's names from then on. It may remove what it has read.
   */
  readonly oldAnswer?: (storage: Pick<Storage, 'getItem' | 'removeItem'>) => OldAnswer | null;
}

/** How the workflow in `.github/workflows/` publishes the site. Left out: from `main`, by hand only. */
export interface DeployConfig {
  /** The branch the site is published from. */
  readonly branch: string;
  /**
   * Publish on every push to that branch. While it is `false` a push builds and tests and publishes
   * nothing; the site goes out when its owner runs the workflow by hand.
   */
  readonly onPush: boolean;
}

/** What `robots.txt` says besides "everyone is welcome, and here is the sitemap". */
export interface RobotsConfig {
  /**
   * Crawlers the site asks to stay out of all of it, each by the name it looks for in `robots.txt`
   * (letters, digits, "-" and "_", such as `ExampleBot`). The kit names none. It is a request, not a lock.
   */
  readonly disallow: readonly string[];
}

/** What the inherited browser tests look for. Taken from the game's real data. */
export interface E2eConfig {
  /** A search and the id of the card it must put first. */
  readonly search: { readonly query: string; readonly id: string };
  /** The same card found through a misspelt query. */
  readonly typo: { readonly query: string; readonly id: string };
  /** A search that must find nothing. */
  readonly nonsense: string;
  /** A chips filter and a value that leaves fewer cards (but some). */
  readonly filter: { readonly id: string; readonly value: string };
  /** A card whose text shows at least one icon. */
  readonly iconCard: string;
}

export interface GridConfig {
  /** The narrowest a card may get, in CSS pixels. Decides the column count. */
  readonly minCardWidth: number;
  /**
   * Height of a card in the grid, in CSS pixels: one number, or a function of
   * the card's width (a wide card on a phone needs fewer lines than a narrow
   * one on a desktop). Every card of a view has the same height, so the grid
   * can skip the rows that are off screen without measuring anything.
   */
  readonly cardHeight: number | ((cardWidth: number) => number);
}

/** The height of a grid card that is `cardWidth` wide. */
export function gridCardHeight(grid: GridConfig, cardWidth: number): number {
  return typeof grid.cardHeight === 'function' ? grid.cardHeight(cardWidth) : grid.cardHeight;
}

/** The space between the cards of the grid, in CSS pixels. */
export const GRID_GAP = 16;

/** How many cards go side by side in a list `listWidth` wide, and how wide each of them is. */
export function gridColumns(grid: GridConfig, listWidth: number): { columns: number; cardWidth: number } {
  const columns = Math.max(1, Math.floor((listWidth + GRID_GAP) / (grid.minCardWidth + GRID_GAP)));
  return { columns, cardWidth: (listWidth - GRID_GAP * (columns - 1)) / columns };
}

/**
 * The card widths at which a card has the least room for its content: the
 * narrowest card, and every width from which `cardHeight` gives less than it
 * gives a card one pixel narrower. These are the widths to try a height at
 * (the browser test "every card fits its place in the grid" does).
 */
export function gridTightWidths(grid: GridConfig): number[] {
  const widths = [grid.minCardWidth];
  // A single column is the widest a card gets: one pixel more and two fit.
  const widest = 2 * grid.minCardWidth + GRID_GAP;
  for (let width = grid.minCardWidth + 1; width < widest; width++) {
    if (gridCardHeight(grid, width) < gridCardHeight(grid, width - 1)) widths.push(width);
  }
  return widths;
}

/** An icon of the game's texts, by its token. */
export interface IconDef {
  /** What a screen reader, the search and the pages written at build time say in its place. */
  readonly alt: string;
  /**
   * Its file in `public/icons/`. Left out: `<token>.svg`. For a mark of the game that is no SVG, or
   * that keeps the name it came with: `file: 'power.webp'`.
   */
  readonly file?: string;
}

/**
 * Filters that fold away together under a name of their own (the text `group.<id>`). The group
 * stands where its first filter would, with a button that opens and closes it and says how many
 * of its values are chosen. Filters in no group are drawn as they always were.
 */
export interface FilterGroup {
  /** Lower-case letters and digits. Its name is the text `group.<id>`. */
  readonly id: string;
  /** The ids of its filters. A filter is in one group at the most. */
  readonly filters: readonly string[];
  /**
   * Whether it starts open. Left out: open where there is room for the filters beside the list,
   * closed on a phone. What the visitor opens or closes is kept for the next visit.
   */
  readonly open?: boolean;
}

interface GameBase<Fs, Filter, Sort, Sections> {
  readonly site: SiteConfig;
  /** Interface languages, default first. Each needs a table in `texts`. */
  readonly languages: readonly [string, ...string[]];
  readonly fields: Fs;
  readonly filters: readonly Filter[];
  /** Groups of filters that fold: see `FilterGroup`. Left out: every filter stands open in the panel. */
  readonly filterGroups?: readonly FilterGroup[];
  readonly sorts: readonly [Sort, ...Sort[]];
  /** A choice of lists above the search: see `SectionsConfig`. Left out: one list of every card. */
  readonly sections?: Sections;
  /** `[token]` in card text becomes the token's picture with its text alternative: see `IconDef`. */
  readonly icons: Readonly<Record<string, IconDef>>;
  readonly grid: GridConfig;
  /**
   * The game's texts per language, laid over the kit's own table.
   * Labels: `field.<field>`, `value.<field>.<value>`, `filter.<id>`, `group.<id>`, `sort.<id>`.
   */
  readonly texts: Readonly<Record<string, Readonly<Record<string, string>>>>;
  /** Keep the site usable without a network after the first visit. */
  readonly offline: boolean;
  readonly analytics: AnalyticsConfig | null;
  readonly deploy?: DeployConfig;
  readonly robots?: RobotsConfig;
  readonly e2e: E2eConfig;
}

export type GameConfig<Fs extends Fields> = GameBase<Fs, FilterOf<Fs>, SortOf<Fs>, SectionsConfig<FieldKeys<Fs, 'oneOf'>>>;
/** A game as the kit sees it. */
export type AnyGame = GameBase<Fields, AnyFilter, SortDef, SectionsConfig>;

/** Checks a game's config against its own field declarations. */
export function defineGame<const Fs extends Fields>(config: GameConfig<Fs>): GameConfig<Fs> {
  return config;
}

/** URL parameters the kit uses itself; a filter may not take one of these as its id. */
export const RESERVED_PARAMS: readonly string[] = ['find', 'sort', 'lang'];

/**
 * Names no filter and no section may take. Visit counting (Google's tag, with "Site search" on in
 * the property) reads a parameter of one of these names from the address by itself and reports its
 * value as words the visitor typed into a search box: a filter called so would be counted as a search.
 * (`q` was the kit's own name for the search text up to 0.4.0, which is why it is `find` now.)
 */
export const SEARCH_TERM_PARAMS: readonly string[] = ['q', 's', 'search', 'query', 'keyword'];
