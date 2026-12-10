/**
 * The names of use: what the count without cookies may be told of what a visitor uses
 * (`count.uses` in the config; `src/kit/app/count.ts` sends them).
 *
 * A fixed name says that a thing was used or drawn: `filters-opened`, `view-card`. A family adds
 * which one of the site's own things it was: `filter-type-tool`, `view-card-ny-001`. Names come
 * from two lists and from nowhere else:
 *
 *   the kit's own   the fixed names of its controls and screens, and three families whose members
 *                   are the kit's too (what a typed search came to, the theme, the kind of a link
 *                   that leads away). They are this file's, below, and a site cannot add to them.
 *   the site's      `count.uses` of the config: which filters, sort orders, cards, languages and
 *                   sister sites are told, each read from the config and the data, and the fixed
 *                   names of the site's own parts.
 *
 * A member's name is its family's, a hyphen, and the member in small letters, digits and hyphens
 * (`Big_Tree` is `big-tree`, `base:harvester` is `base-harvester`). A member is looked up here as
 * it is handed over, and a string this list does not have has no name: nothing is put into a name
 * unread. So no name can hold a word a visitor typed, anything the browser keeps, an address or a
 * title: the list is made from the config and the cards before the page is used.
 *
 * `usesProblems` and `cardUsesProblems` are the check of the site's list (the build, the data
 * tests and `npm run data:check` run them): a list that fails stops the build with a sentence.
 */
import type { AnyCard, AnyGame, CountMembers } from './define.ts';

/** A name, and a member as a list writes it: small letters, digits and hyphens. */
export const NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** A member as a name says it: `promoCA` is `promo-ca`, `wild (food)` is `wild-food`. */
export const said = (member: string): string =>
  member
    .replace(/([a-z])([A-Z])/g, '$1-$2')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/**
 * The kit's own fixed names, each sent by the control or the screen it names. This is the one
 * list of them: `docs/KIT.md` ("count what is used") says what each means, and a test holds the
 * two together.
 */
export const KIT_NAMES = [
  // The search.
  'search-typed',
  'search-cleared',
  // The filters and the order of the list.
  'filters-opened',
  'filter-group-opened',
  'filter-reset',
  'sort-changed',
  // A card.
  'card-opened',
  'card-step',
  'card-link-copied',
  // What is drawn, without a press.
  'view-list',
  'view-card',
  'view-credits',
  'view-notfound',
  'list-empty',
  'error-app',
  // The choice of languages, and the note under a card.
  'language-opened',
  'note-opened',
  'note-original',
  'note-correction',
  // The question about Google Analytics, opened again from the footer. Never the answer.
  'privacy-opened',
] as const;

/** What a typed search came to once the typing rested: cards were found, or none. Never a word of it. */
export const SEARCH_KINDS = ['text', 'nothing'] as const;
/** The choices of the theme (`src/kit/app/theme.ts`). */
export const THEME_CHOICES = ['system', 'light', 'dark'] as const;
/**
 * The kinds of link that lead away from the site: its source and its licence in the footer, a link
 * of the site's own there (`site.links`), a link of the notice, and on the credits page where a file
 * was taken from, a file's licence and the record of a permission. Never the address.
 */
export const LINK_KINDS = ['source', 'licence', 'site', 'notice', 'credit', 'credit-licence', 'record'] as const;

/** The lines of `count.uses`. */
const LINES = ['filters', 'sorts', 'cards', 'languages', 'sites', 'own'] as const;

/**
 * A family: what the door is handed for it (`key`), what its members' names begin with, and its
 * members as the config or the data has them, each with the way a name says it. `listed` is which
 * of them the list names.
 */
interface Family {
  readonly key: string;
  readonly prefix: string;
  /** Null where the check was not given the data the members come from. */
  readonly has: readonly (readonly [raw: string, as: string])[] | null;
  readonly listed: CountMembers;
  /** For a sentence of the check: where the list names it, and what a member is. */
  readonly where: string;
  readonly what: string;
}

/** The names of use a site can send, made from its config and its cards. */
export interface Uses {
  /** The fixed names: the kit's, a listed filter's own, and those of the site's own parts. */
  readonly fixed: ReadonlySet<string>;
  /** By family: a member as it is handed over, and the name it is sent under. */
  readonly members: ReadonlyMap<string, ReadonlyMap<string, string>>;
}

type Listed = Pick<AnyGame, 'site' | 'filters' | 'sorts' | 'sections' | 'languages' | 'fields' | 'count'>;

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const isMembers = (value: unknown): value is CountMembers => value === 'every' || (Array.isArray(value) && value.every((member) => typeof member === 'string'));
const shown = (value: unknown): string => (value === null ? 'null' : Array.isArray(value) ? 'a list' : typeof value === 'string' ? `"${value}"` : typeof value === 'object' ? 'a record' : String(value));

/** A sister site as a name says it: its folder on its host, or the host where it has none. */
function siteAs(address: string): string {
  try {
    const url = new URL(address);
    return said(url.pathname.split('/').find((part) => part !== '') ?? url.hostname);
  } catch {
    return '';
  }
}

/** The values a filter's chips can have, or those of the choice of sections: none for a range or a switch. */
function valuesOf(game: Listed, id: string): { readonly field: string; readonly values: readonly string[] } | null {
  const filter = game.filters.find((one) => one.id === id);
  const field = filter ? filter.field : game.sections?.id === id ? game.sections.field : undefined;
  if (field === undefined) return null;
  const def = game.fields[field];
  const chips = filter === undefined || filter.kind === 'chips';
  return { field, values: chips && (def?.kind === 'oneOf' || def?.kind === 'manyOf') ? def.values : [] };
}

/** The ids `count.uses.filters` can name: the config's filters, and its choice of sections. */
const filterIds = (game: Listed): string[] => [...game.filters.map((filter) => filter.id), ...(game.sections ? [game.sections.id] : [])];

/**
 * The list as the config has it, read with care: a line that is not of its form is told and left
 * out, so that what is made from the rest is sound.
 */
function readList(game: Listed): { readonly filters: Readonly<Record<string, CountMembers>>; readonly lines: Readonly<Record<string, CountMembers>>; readonly own: readonly string[]; readonly problems: string[] } {
  const uses: unknown = (game.count as { uses?: unknown } | undefined)?.uses;
  const problems: string[] = [];
  const none = { filters: {}, lines: {}, own: [], problems };
  if (uses === undefined) return none;
  if (!isRecord(uses)) {
    problems.push(`count.uses is ${shown(uses)}: the list of what the count is told of use, like { filters: 'every', sorts: 'every', cards: 'every' }, or leave it out and no name of use is sent`);
    return none;
  }
  for (const line of Object.keys(uses)) {
    if (!(LINES as readonly string[]).includes(line)) problems.push(`count.uses: "${line}" is no line of the list (there are: ${LINES.join(', ')})`);
  }
  const form = "'every', or a list of names";
  let filters: Record<string, CountMembers> = {};
  if (uses.filters === 'every') filters = Object.fromEntries(filterIds(game).map((id) => [id, 'every']));
  else if (isRecord(uses.filters)) {
    for (const [id, members] of Object.entries(uses.filters)) {
      if (isMembers(members)) filters[id] = members;
      else problems.push(`count.uses.filters.${id} is ${shown(members)}: ${form} ([] for the filter's name alone)`);
    }
  } else if (uses.filters !== undefined) problems.push(`count.uses.filters is ${shown(uses.filters)}: 'every', or a record of filter ids, each with 'every' or a list of names`);
  const lines: Record<string, CountMembers> = {};
  for (const line of ['sorts', 'cards', 'languages', 'sites'] as const) {
    const members = uses[line];
    if (isMembers(members)) lines[line] = members;
    else if (members !== undefined) problems.push(`count.uses.${line} is ${shown(members)}: ${form}`);
  }
  let own: readonly string[] = [];
  if (Array.isArray(uses.own) && uses.own.every((name) => typeof name === 'string')) own = uses.own as string[];
  else if (uses.own !== undefined) problems.push(`count.uses.own is ${shown(uses.own)}: a list of names, one for each thing a part of the site's own counts`);
  return { filters, lines, own, problems };
}

/** Every family: the kit's three, and the site's as its list names them. */
function familiesOf(game: Listed, cards: readonly AnyCard[] | undefined, list = readList(game)): Family[] {
  const plain = (values: readonly string[]) => values.map((value) => [value, said(value)] as const);
  const kit = (key: string, members: readonly string[]): Family => ({ key, prefix: key, has: plain(members), listed: 'every', where: '', what: '' });
  const families: Family[] = [kit('search-typed', SEARCH_KINDS), kit('theme', THEME_CHOICES), kit('link-out', LINK_KINDS)];
  for (const [id, listed] of Object.entries(list.filters)) {
    const found = valuesOf(game, id);
    families.push({ key: `filter-${id}`, prefix: `filter-${id}`, has: plain(found?.values ?? []), listed, where: `count.uses.filters.${id}`, what: found ? `value of the field "${found.field}"` : 'value' });
  }
  const line = (key: string, prefix: string, name: string, has: Family['has'], what: string) =>
    families.push({ key, prefix, has, listed: list.lines[name] ?? [], where: `count.uses.${name}`, what });
  line('sort-changed', 'sort', 'sorts', plain(game.sorts.map((sort) => sort.id)), 'sort order of the config');
  line('view-card', 'view-card', 'cards', cards ? plain(cards.map((card) => card.id)) : null, 'card of data/cards.json');
  line('language-shown', 'language-shown', 'languages', plain(game.languages), 'language of the config');
  line('language-picked', 'language-picked', 'languages', plain(game.languages), 'language of the config');
  line('link-more-search', 'link-more-search', 'sites', game.site.otherSites.map((other) => [other.url, siteAs(other.url)] as const), 'sister site of site.otherSites, by its folder');
  return families;
}

/** The members of a family that its list names, each as it is handed over, with its name. */
function membersOf(family: Family): [raw: string, name: string][] {
  const named = family.listed === 'every' ? null : new Set(family.listed);
  return (family.has ?? []).flatMap(([raw, as]) => (as !== '' && (named === null || named.has(as)) ? [[raw, `${family.prefix}-${as}`] as [string, string]] : []));
}

/**
 * The names of use of a site, from its config and its cards: what the page looks a name up in.
 * A game that hands no list has the kit's own names and no other; whether any is sent is the
 * sender's to say (`listsUses` in `define.ts`).
 */
export function usesOf(game: Listed, cards: readonly AnyCard[]): Uses {
  const list = readList(game);
  const fixed = new Set<string>([...KIT_NAMES, ...Object.keys(list.filters).filter((id) => filterIds(game).includes(id)).map((id) => `filter-${id}`), ...list.own.filter((name) => NAME.test(name))]);
  const members = new Map<string, Map<string, string>>();
  for (const family of familiesOf(game, cards, list)) {
    const names = membersOf(family);
    if (names.length > 0) members.set(family.key, new Map(names));
  }
  return { fixed, members };
}

/** Every name a site can send, the fixed names first, then each family's in the order of its data. */
export function everyName(uses: Uses): string[] {
  return [...uses.fixed, ...[...uses.members.values()].flatMap((names) => [...names.values()])];
}

/** What is wrong with one family's line of the list. Where its members are not known here (`has` is null), the form alone. */
function familyProblems(family: Family): string[] {
  const problems: string[] = [];
  const { where, what, has, listed } = family;
  if (listed !== 'every') {
    const seen = new Set<string>();
    for (const member of listed) {
      if (!NAME.test(member)) {
        const meant = said(member);
        problems.push(`${where}: "${member}" is no name: a name is written in small letters, digits and hyphens${meant !== '' && meant !== member ? ` ("${meant}")` : ''}`);
      } else if (seen.has(member)) problems.push(`${where}: "${member}" stands in it twice`);
      else if (has !== null && !has.some(([, as]) => as === member)) {
        const there = has.map(([, as]) => as).filter((as) => as !== '');
        problems.push(
          `${where}: "${member}" is no ${what}${there.length === 0 ? ' (it has none: write [] for the name alone)' : there.length <= 24 ? ` (there are: ${there.join(', ')})` : ''}: a name is sent only for what the site's own data has`,
        );
      }
      seen.add(member);
    }
  }
  // Two members that a name says the same way would be counted as one.
  const told = new Map<string, string>();
  for (const [raw, name] of membersOf(family)) {
    const other = told.get(name);
    if (other !== undefined && other !== raw) problems.push(`${where}: "${other}" and "${raw}" would both be counted as "${name}": a name says a member in small letters, digits and hyphens, and these two come to the same`);
    told.set(name, raw);
  }
  if (listed === 'every') {
    for (const [raw, as] of has ?? []) {
      if (as === '') problems.push(`${where}: "${raw}" has no letter and no digit a name could say it by: name the ones to count in place of 'every'`);
    }
  }
  return problems;
}

/** Every name with what it stands for, and a sentence for each name that would stand for two things. */
function twice(families: readonly Family[], own: readonly string[]): string[] {
  const names = new Map<string, string>();
  const problems: string[] = [];
  const take = (name: string, what: string) => {
    const other = names.get(name);
    if (other !== undefined) problems.push(`count.uses: "${name}" would be a name of two things, ${other} and ${what}: a name is counted as one`);
    else names.set(name, what);
  };
  for (const name of KIT_NAMES) take(name, 'a fixed name of the kit');
  for (const family of families) {
    if (family.key.startsWith('filter-') && family.where !== '') take(family.key, `the filter "${family.key.slice('filter-'.length)}"`);
    for (const [raw, name] of membersOf(family)) take(name, family.where === '' ? 'a name of the kit' : `"${raw}" of ${family.where}`);
  }
  for (const name of own) take(name, 'a name of count.uses.own');
  return problems;
}

/**
 * What is wrong with `count.uses`, as far as the config says: its form, a name that is not in
 * small letters, digits and hyphens, a name twice, a member the config does not have. The cards'
 * ids are the data's: `cardUsesProblems` checks those.
 */
export function usesProblems(game: Listed): string[] {
  const list = readList(game);
  const problems = [...list.problems];
  for (const id of Object.keys(list.filters)) {
    if (!filterIds(game).includes(id)) problems.push(`count.uses.filters: "${id}" is no filter of the config (there are: ${filterIds(game).join(', ')})`);
  }
  const families = familiesOf(game, undefined, list).filter((family) => family.where !== '' && (!family.key.startsWith('filter-') || filterIds(game).includes(family.key.slice('filter-'.length))));
  // The two families of the languages share one line of the list: it is checked once.
  for (const family of families.filter((one) => one.key !== 'language-picked')) problems.push(...familyProblems(family));
  const seen = new Set<string>();
  for (const name of list.own) {
    if (!NAME.test(name)) problems.push(`count.uses.own: "${name}" is no name: a name is written in small letters, digits and hyphens`);
    else if (seen.has(name)) problems.push(`count.uses.own: "${name}" stands in it twice`);
    seen.add(name);
  }
  if (problems.length === 0) problems.push(...twice(familiesOf(game, undefined, list), [...seen]));
  return problems;
}

/**
 * What is wrong with `count.uses.cards` once the cards are known: an id the data does not have,
 * two ids that a name says the same way, a name that a card and something else would share.
 * Nothing where the config's own part of the list has a problem: that is told first.
 */
export function cardUsesProblems(game: Listed, cards: readonly AnyCard[]): string[] {
  if (usesProblems(game).length > 0) return [];
  const list = readList(game);
  const families = familiesOf(game, cards, list);
  const problems = familyProblems(families.find((family) => family.key === 'view-card')!);
  if (problems.length === 0) problems.push(...twice(families, list.own));
  return problems;
}
