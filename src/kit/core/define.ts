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
import type { NoteConfig } from './note.ts';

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
  /** Picture for link previews: a file in `public/`, PNG or JPEG, 1200×630. Left out: the site has none. */
  readonly previewImage?: string;
  /**
   * The site's icon, for the browser's tab and a bookmark: a picture in `public/`, such as `mark.png`.
   * Left out: `favicon.svg`. `false`: the site has none, and every page says so, so that no browser
   * asks the host for one.
   */
  readonly icon?: string | false;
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

/** The kinds of picture a site icon may be, each with the type a page names it by. */
export const SITE_ICON_TYPES: Readonly<Record<string, string>> = {
  svg: 'image/svg+xml',
  png: 'image/png',
  ico: 'image/x-icon',
  webp: 'image/webp',
  avif: 'image/avif',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
};

/** Whether a name can be a site icon: a picture in `public/`, or in a folder of it. */
export function isIconFile(file: unknown): file is string {
  if (typeof file !== 'string' || !/^[A-Za-z0-9._-]+(\/[A-Za-z0-9._-]+)*$/.test(file) || file.split('/').includes('..')) return false;
  const dot = file.lastIndexOf('.');
  return dot > 0 && file.slice(dot + 1).toLowerCase() in SITE_ICON_TYPES;
}

/**
 * The site's icon as a path below `public/`, and below the base path in the built site: the file
 * `site.icon` names, `favicon.svg` when the config says nothing, null for a site that has none.
 */
export function siteIcon(game: { readonly site: { readonly icon?: string | false } }): string | null {
  const { icon } = game.site;
  return icon === false ? null : (icon ?? 'favicon.svg');
}

/** An answer about Google Analytics that a site kept before it moved onto the kit. */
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

/**
 * The count without cookies: every visit to the published site is counted at a GoatCounter count
 * address, by one small request of the site's own for a page load (`src/kit/app/count.ts`). No
 * script of the counter's is loaded, nothing is kept in the browser, and nobody is asked: it runs
 * the same whatever a visitor answered about Google Analytics. Left out of the config, nothing is
 * counted this way and the page says nothing of it.
 */
export interface CountConfig {
  /**
   * The count address for visits: `https://<code>.goatcounter.com/count`, a GoatCounter site with
   * "Sessions" on. One request for a page load goes there. Empty: nothing is counted.
   */
  readonly visits: string;
  /**
   * A second count address, of a GoatCounter site with "Sessions" off, where every page load is
   * counted as a page view under the site's name. Left out or empty: no page view is counted, and
   * the page does not speak of page views.
   */
  readonly views?: string;
  /**
   * What the count is told of what a visitor uses: see `CountUses`. Left out: no name of use is
   * sent, and the page says of the count what it says without one.
   */
  readonly uses?: CountUses;
}

/**
 * Which of a family the count is told: `'every'` one the config or the data has, or the ones the
 * list names, each as its name says it (small letters, digits and hyphens).
 */
export type CountMembers = 'every' | readonly string[];

/**
 * The list of what the count without cookies is told of use (`src/kit/core/uses.ts` has what each
 * line comes to, and `src/kit/app/count.ts` sends it). The kit has fixed names for its own controls
 * and screens (`filters-opened`, `view-list`): a site that hands a list, an empty one too, has those
 * counted. Each line here adds which one of the site's own things it was, read from the config and
 * the data and from nowhere else: a name is sent only if this list comes to it.
 *
 * Every name goes to `count.visits`, the site's own address, once for a page load at the most. There
 * one browser behind one internet address is counted once in eight hours for each name: a count is
 * visitors who used a thing, not presses.
 */
export interface CountUses {
  /**
   * The filters, by the config's id of each (`filter-<id>`), and for a filter with chips which of
   * its values (`filter-<id>-<value>`). The choice of sections is named here by its id as well.
   * `'every'`: every filter with every value. A range and a switch have a name and no values.
   */
  readonly filters?: 'every' | Readonly<Record<string, CountMembers>>;
  /** The sort orders (`sort-<id>`). */
  readonly sorts?: CountMembers;
  /** The cards whose details are drawn, by the data's own id of each (`view-card-<id>`). */
  readonly cards?: CountMembers;
  /** The languages, by the site's own code of each (`language-shown-<code>`, `language-picked-<code>`). */
  readonly languages?: CountMembers;
  /** The sister sites of `site.otherSites`, by the folder of each on its host (`link-more-search-<site>`). */
  readonly sites?: CountMembers;
  /** Fixed names for the site's own parts, each sent by the part that calls `countEvent` with it. */
  readonly own?: readonly string[];
}

/**
 * The count addresses a game names, each `''` where it names none. Page views are counted only
 * where visits are: a second address alone counts nothing.
 */
export function countAddresses(game: { readonly count?: Partial<CountConfig> | null }): { readonly visits: string; readonly views: string } {
  const visits = typeof game.count?.visits === 'string' ? game.count.visits : '';
  const views = typeof game.count?.views === 'string' ? game.count.views : '';
  return { visits, views: visits === '' ? '' : views };
}

/**
 * Whether a game hands the count a list of what is used (`count.uses`), where its visits are
 * counted: a list without a count address counts nothing.
 */
export function listsUses(game: { readonly count?: Partial<CountConfig> | null }): boolean {
  const uses: unknown = game.count?.uses;
  return countAddresses(game).visits !== '' && typeof uses === 'object' && uses !== null && !Array.isArray(uses);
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
  /**
   * A note for whoever reads the file: why these crawlers are asked to stay out, who runs them. It is
   * written above their group as comment lines, each line of it after a "#". No crawler reads it.
   */
  readonly note?: string;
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
  /**
   * The address of the list these tests work on, as a query (`'?game=a,b,c'`), for a site whose plain
   * address does not show that list to a browser that has kept nothing: one that begins a first visit
   * with a part of its cards. The address turns filters on and nothing else, shows every card, and is
   * written as the site writes it; the site leaves an address that names its list alone, and puts the
   * list back after "Clear all". Left out, the tests open the plain address. Not for a site with
   * `sections` or more than one language. `test:data` holds all of this.
   */
  readonly whole?: string;
}

export interface GridConfig {
  /** The narrowest a card may get, in CSS pixels. Decides the column count. */
  readonly minCardWidth: number;
  /**
   * Height of a card in the grid, in CSS pixels: one number, or a function of
   * the card's width (a wide card on a phone needs fewer lines than a narrow
   * one on a desktop) and of the language the page is shown in (a language
   * whose words are longer needs more lines). Every card of a view has the
   * same height, so the grid can skip the rows that are off screen without
   * measuring anything.
   */
  readonly cardHeight: number | ((cardWidth: number, language: string) => number);
}

/** The height of a grid card that is `cardWidth` wide, on a page shown in `language`. */
export function gridCardHeight(grid: GridConfig, cardWidth: number, language: string): number {
  return typeof grid.cardHeight === 'function' ? grid.cardHeight(cardWidth, language) : grid.cardHeight;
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
 * gives a card one pixel narrower, on a page shown in `language`. These are
 * the widths to try a height at (the browser tests that every card fits its
 * place in the grid do, language by language).
 */
export function gridTightWidths(grid: GridConfig, language: string): number[] {
  const widths = [grid.minCardWidth];
  // A single column is the widest a card gets: one pixel more and two fit.
  const widest = 2 * grid.minCardWidth + GRID_GAP;
  for (let width = grid.minCardWidth + 1; width < widest; width++) {
    if (gridCardHeight(grid, width, language) < gridCardHeight(grid, width - 1, language)) widths.push(width);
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
  /**
   * Words in place of a picture: a letter, a number, a short word or a character of the page's font
   * (`'4+'`, `'Open'`, `'→'`), shown as a small chip in the colour of the text around it. Such an
   * icon has no file and no entry in `data/sources.json`: there is nothing that someone drew.
   */
  readonly word?: string;
  /**
   * Draw the picture in the colour of the text around it, in both themes. For a picture of one
   * colour on a clear ground: its shape is used and its own colour is not.
   */
  readonly ink?: boolean;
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

/**
 * What the kit has to know of a language beyond its code (`languageSettings` in the config). All of
 * it may be left out: a language is then written from left to right unless its code says otherwise
 * (`ar`, `he`, `fa`, `ur` and the like), its dates and numbers are written the way of its code, a
 * first visit does not begin in it by itself, and the picker says nothing about it.
 */
export interface LanguageDef {
  /** The direction it is written in. Left out: what its code says (`rtl` for Arabic, Hebrew, Persian, Urdu …). */
  readonly dir?: 'ltr' | 'rtl';
  /**
   * The tag its dates, numbers and the order of names go by, where the code alone is not it:
   * `en-GB` for a site in English that writes "4 December 2026". Left out: the code.
   */
  readonly locale?: string;
  /**
   * A first visit from a browser that asks for this language begins in it. Left out: a first visit
   * is in the first language, whatever the browser asks for, and the visitor picks. For a language
   * whose texts someone who reads it stands behind.
   */
  readonly fromBrowser?: boolean;
  /** Only part of the site is in this language yet: the picker says so beside its name (the text `language.partial`). */
  readonly partial?: boolean;
}

/** The marks the kit draws beside words of its own: each is the token of an icon in `icons`. */
export interface MarksConfig {
  /**
   * On the button that opens the choice of languages, before the language's name. Left out: the
   * name alone. The picture is the site's, like every icon: its file in `public/icons/`, its entry
   * in `data/sources.json`.
   */
  readonly language?: string;
  /**
   * On the button of the kit's note under a card whose texts are not all the printed edition's
   * (`TextsNote` of `src/kit/ui/Note.tsx`, as the site's part `note`). Left out: the letter "i".
   */
  readonly note?: string;
}

interface GameBase<Fs, Filter, Sort, Sections> {
  readonly site: SiteConfig;
  /** Interface languages, default first. Each needs a table in `texts`. */
  readonly languages: readonly [string, ...string[]];
  /** What is said of single languages: see `LanguageDef`. Left out: nothing is. */
  readonly languageSettings?: Readonly<Record<string, LanguageDef>>;
  /** Marks beside the kit's own words: see `MarksConfig`. Left out: words alone. */
  readonly marks?: MarksConfig;
  /**
   * What the kit's note on a card's texts goes by: which words of the language files mean the printed
   * edition, and where a correction is suggested (`NoteConfig` in `note.ts`). Left out: the note names
   * every text a language's file has, and has no button for a correction.
   */
  readonly note?: NoteConfig;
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
  /** The count without cookies: see `CountConfig`. Left out: nothing is counted this way. */
  readonly count?: CountConfig;
  /**
   * `deploy` and `robots` are read by the build and the workflow, never by the page. Set here they
   * are part of the script every visitor is sent; set in `src/game/build.ts` they are not (see
   * `BuildConfig`). A setting stands in one of the two files.
   */
  readonly deploy?: DeployConfig;
  readonly robots?: RobotsConfig;
  readonly e2e: E2eConfig;
}

/**
 * The switch for the files a site shows on a ground of its own: the entries of `data/sources.json`
 * that name a `ground` in the place of a licence and of a permission (see `core/sources.ts`).
 */
export interface GroundConfig {
  /**
   * `true` shows them. `false` takes every one of them off the site in one step: the build ships
   * none of the files, the page's script knows of none (no entry, and no card names one as its
   * picture), and the credits page lists none.
   */
  readonly show: boolean;
}

/**
 * What only the build and the workflow read: `src/game/build.ts` exports it as `build`. The page
 * does not import that file, so nothing in it (the names of crawlers, a note about them, whatever
 * the file imports for them) is sent to a visitor. The file may be left out.
 */
export interface BuildConfig {
  readonly deploy?: DeployConfig;
  readonly robots?: RobotsConfig;
  /** For a site with a file on a ground: see `GroundConfig`. This one stands in the build file only. */
  readonly ground?: GroundConfig;
}

/** The settings `src/game/build.ts` may hold. */
export const BUILD_SETTINGS: readonly (keyof BuildConfig)[] = ['deploy', 'robots', 'ground'];

/**
 * Whether the files on a ground are shown: `ground.show` of the build file, read from `build` itself
 * or from the game as the scripts see it (`withBuild`). Shown where nothing is said: a site names the
 * switch before it has such a file (`groundDues` in `core/sources.ts`), so nothing is shown by a slip.
 */
export function groundShown(settings: { readonly ground?: { readonly show?: unknown } } | undefined): boolean {
  return settings?.ground?.show !== false;
}

/** Checks the settings of `src/game/build.ts` as they are typed. */
export function defineBuild(build: BuildConfig): BuildConfig {
  return build;
}

/**
 * The game as the scripts and the tests see it: the config of `src/game/config.ts` with the settings
 * of `src/game/build.ts` (`build`; undefined for a site without that file). Throws when the file
 * holds something else than those settings, or a setting stands in both files: one of the two would
 * be read and the other not, and nobody could tell which from the files. `deploy` and `robots` may
 * stand in the config, where a site from before the file has them; `ground` may not.
 */
export function withBuild<G extends object>(game: G, build: unknown): G {
  // The switch for the files on a ground decides what the page is built from, and has one place.
  if ((game as { ground?: unknown }).ground !== undefined) {
    throw new Error('"ground" is set in src/game/config.ts: it is a setting of src/game/build.ts, the one place the build reads it from');
  }
  if (build === undefined) return game;
  if (typeof build !== 'object' || build === null || Array.isArray(build)) {
    throw new Error('src/game/build.ts must export `build`: defineBuild({ … }) with the settings that only the build reads');
  }
  const settings: readonly string[] = BUILD_SETTINGS;
  const problems: string[] = [];
  for (const name of Object.keys(build)) {
    if (!settings.includes(name)) {
      problems.push(`src/game/build.ts sets "${name}": that file holds ${settings.slice(0, -1).join(', ')} and ${settings.at(-1)} and nothing else; what the page reads stays in src/game/config.ts`);
    } else if ((game as Record<string, unknown>)[name] !== undefined) {
      problems.push(`"${name}" is set in src/game/config.ts and in src/game/build.ts: keep it in build.ts, which no visitor is sent`);
    }
  }
  if (problems.length > 0) throw new Error(problems.join('\n'));
  return { ...game, ...(build as BuildConfig) };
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
 * Names no filter and no section may take. Google Analytics (its tag, with "Site search" on in
 * the property) reads a parameter of one of these names from the address by itself and reports its
 * value as words the visitor typed into a search box: a filter called so would be counted as a search.
 * (`q` was the kit's own name for the search text up to 0.4.0, which is why it is `find` now.)
 */
export const SEARCH_TERM_PARAMS: readonly string[] = ['q', 's', 'search', 'query', 'keyword'];
