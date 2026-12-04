/**
 * The data contract. `checkGame` looks at the config, `checkCards` at the
 * data. Both return a list of problems in plain words; an empty list is a pass.
 * The data test, the build and `npm run data:check` all call these.
 */
import { RESERVED_PARAMS, SEARCH_TERM_PARAMS, gridCardHeight, type AnyGame, type FieldDef } from './define.ts';
import { cardSlugs } from './slugs.ts';
import { iconTokens } from './text.ts';

const VALUE = /^[A-Za-z0-9_-]+$/;
const PARAM = /^[a-z][a-z0-9]*$/;
const SEARCH_TERM = 'visit counting reads a parameter of this name as a search term: take another name';
/** A branch name as the workflow gets it: parts of letters, digits, ".", "_" and "-", with "/" between them. */
const BRANCH = /^[A-Za-z0-9][A-Za-z0-9._-]*(\/[A-Za-z0-9][A-Za-z0-9._-]*)*$/;

export function checkGame(game: AnyGame): string[] {
  const problems: string[] = [];
  const { site, fields } = game;

  if (!site.basePath.startsWith('/') || !site.basePath.endsWith('/')) {
    problems.push(`site.basePath "${site.basePath}" must start and end with "/"`);
  }
  if (!/^https:\/\/[^/]+$/.test(site.origin)) {
    problems.push(`site.origin "${site.origin}" must look like "https://host", without a path or a trailing slash`);
  }

  for (const [key, def] of Object.entries(fields)) {
    if (!VALUE.test(key)) problems.push(`field "${key}": a field name may only use letters, digits, "_" and "-"`);
    if (def.kind === 'oneOf' || def.kind === 'manyOf') {
      if (def.values.length === 0) problems.push(`field "${key}" has no values`);
      for (const value of def.values) {
        if (!VALUE.test(value)) {
          problems.push(`field "${key}": value "${value}" may only use letters, digits, "_" and "-" (put the label in texts)`);
        }
      }
      if (new Set(def.values).size !== def.values.length) problems.push(`field "${key}" lists a value twice`);
    }
  }
  if (fields.id?.kind !== 'id') problems.push('field "id" must be field.id()');
  if (fields.name?.kind !== 'text' || fields.name.optional) problems.push('field "name" must be a required text field');

  const wanted: Record<string, FieldDef['kind'][]> = {
    chips: ['oneOf', 'manyOf'],
    range: ['number'],
    toggle: ['flag', 'picture'],
  };
  const filterIds = new Set<string>();
  for (const filter of game.filters) {
    if (!PARAM.test(filter.id)) problems.push(`filter "${filter.id}": an id is lower-case letters and digits`);
    if (RESERVED_PARAMS.includes(filter.id)) problems.push(`filter "${filter.id}": this id is taken by the kit`);
    if (SEARCH_TERM_PARAMS.includes(filter.id)) problems.push(`filter "${filter.id}": ${SEARCH_TERM}`);
    if (filterIds.has(filter.id)) problems.push(`filter "${filter.id}" is declared twice`);
    filterIds.add(filter.id);
    const def = fields[filter.field];
    if (!def) problems.push(`filter "${filter.id}": no field "${filter.field}"`);
    else if (!wanted[filter.kind]!.includes(def.kind)) {
      problems.push(`filter "${filter.id}": a ${filter.kind} filter cannot use the ${def.kind} field "${filter.field}"`);
    }
  }

  for (const filter of game.filters) {
    if (filter.hidden !== undefined && typeof filter.hidden !== 'boolean') {
      problems.push(`filter "${filter.id}": hidden is ${describe(filter.hidden)}: true, false, or leave it out`);
    }
  }

  const sortIds = new Set<string>();
  for (const sort of game.sorts) {
    if (!PARAM.test(sort.id)) problems.push(`sort "${sort.id}": an id is lower-case letters and digits`);
    if (sortIds.has(sort.id)) problems.push(`sort "${sort.id}" is declared twice`);
    sortIds.add(sort.id);
    if (sort.by.length === 0) problems.push(`sort "${sort.id}" has no keys`);
    for (const key of sort.by) {
      if (!fields[key.field]) problems.push(`sort "${sort.id}": no field "${key.field}"`);
    }
  }

  for (const token of Object.keys(game.icons)) {
    if (!VALUE.test(token)) problems.push(`icon "${token}": a token may only use letters, digits, "_" and "-"`);
    if (!game.icons[token]!.alt.trim()) problems.push(`icon "${token}" has no text alternative`);
    const file: unknown = game.icons[token]!.file;
    if (file !== undefined && (typeof file !== 'string' || !/^[A-Za-z0-9._-]+\.(svg|png|webp|avif|jpe?g|gif)$/.test(file))) {
      problems.push(`icon "${token}": file is ${describe(file)}: the name of a picture in public/icons/, such as "${token}.webp", or leave it out for ${token}.svg`);
    }
  }

  for (const language of game.languages) {
    if (!game.texts[language]) problems.push(`language "${language}" has no table in texts`);
  }
  // The default language must name everything the game adds to the screen.
  const table = game.texts[game.languages[0]] ?? {};
  const need = (key: string) => {
    if (!table[key]) problems.push(`texts.${game.languages[0]} has no "${key}"`);
  };
  for (const filter of game.filters) {
    need(`filter.${filter.id}`);
    const def = fields[filter.field];
    if (filter.kind === 'chips' && def && (def.kind === 'oneOf' || def.kind === 'manyOf')) {
      for (const value of def.values) need(`value.${filter.field}.${value}`);
    }
  }
  for (const sort of game.sorts) need(`sort.${sort.id}`);

  if (game.filterGroups !== undefined) {
    if (!Array.isArray(game.filterGroups)) problems.push(`filterGroups is ${describe(game.filterGroups)}: a list of { id, filters }`);
    else {
      const grouped = new Map<string, string>();
      const groupIds = new Set<string>();
      for (const group of game.filterGroups as readonly { id?: unknown; filters?: unknown; open?: unknown }[]) {
        if (typeof group?.id !== 'string' || !PARAM.test(group.id)) {
          problems.push(`filterGroups: the id ${describe(group?.id)} must be lower-case letters and digits`);
          continue;
        }
        if (groupIds.has(group.id)) problems.push(`filterGroups: two groups are called "${group.id}"`);
        groupIds.add(group.id);
        need(`group.${group.id}`);
        if (group.open !== undefined && typeof group.open !== 'boolean') problems.push(`filterGroups "${group.id}": open is ${describe(group.open)}: true, false, or leave it out`);
        if (!Array.isArray(group.filters) || group.filters.length === 0) {
          problems.push(`filterGroups "${group.id}": filters must be a list of filter ids, with one at the least`);
          continue;
        }
        for (const id of group.filters as readonly unknown[]) {
          if (typeof id !== 'string' || !filterIds.has(id)) problems.push(`filterGroups "${group.id}": no filter ${describe(id)}`);
          else if (grouped.has(id)) problems.push(`filterGroups "${group.id}": the filter "${id}" is in "${grouped.get(id)}" already`);
          else grouped.set(id, group.id);
        }
      }
    }
  }

  const sections = game.sections;
  if (sections) {
    if (typeof sections.id !== 'string' || !PARAM.test(sections.id)) problems.push(`sections.id is ${describe(sections.id)}: lower-case letters and digits`);
    else if (RESERVED_PARAMS.includes(sections.id)) problems.push(`sections.id "${sections.id}": this name is taken by the kit`);
    else if (SEARCH_TERM_PARAMS.includes(sections.id)) problems.push(`sections.id "${sections.id}": ${SEARCH_TERM}`);
    else if (filterIds.has(sections.id)) {
      problems.push(`sections.id "${sections.id}" is also the id of a filter: the choice of a section is no filter, take the filter out`);
    }
    const def = fields[sections.field];
    if (!def) problems.push(`sections.field: no field "${sections.field}"`);
    else if (def.kind !== 'oneOf') problems.push(`sections.field: the ${def.kind} field "${sections.field}" cannot say which section a card is in; a oneOf field can`);
    else {
      if (def.optional) problems.push(`sections.field: "${sections.field}" is optional, and every card is in a section`);
      const values: readonly string[] = def.values;
      if (sections.default !== undefined && !values.includes(sections.default)) {
        problems.push(`sections.default is ${describe(sections.default)}, not one of ${values.join(', ')}`);
      }
      for (const value of values) need(`value.${sections.field}.${value}`);
      for (const [what, known] of [['filters', filterIds], ['sorts', sortIds]] as const) {
        const lists = sections[what];
        if (lists === undefined) continue;
        if (typeof lists !== 'object' || lists === null || Array.isArray(lists)) {
          problems.push(`sections.${what} must list ${what} by section: { <section>: [<id>, …] }`);
          continue;
        }
        for (const [section, ids] of Object.entries(lists)) {
          if (!values.includes(section)) problems.push(`sections.${what}: no section "${section}"`);
          if (!Array.isArray(ids)) {
            problems.push(`sections.${what}.${section} must be a list of ids`);
            continue;
          }
          for (const id of ids) if (!known.has(id)) problems.push(`sections.${what}.${section}: no ${what.slice(0, -1)} "${id}"`);
          if (what === 'sorts' && ids.length === 0) problems.push(`sections.sorts.${section} is empty: a section needs a sort order, or leave it out for all of them`);
        }
      }
    }
    if (sections.remember !== undefined && typeof sections.remember !== 'boolean') {
      problems.push(`sections.remember is ${describe(sections.remember)}: true, false, or leave it out`);
    }
  }

  if (game.analytics && !/^G-[A-Z0-9]+$/.test(game.analytics.id)) {
    problems.push(`analytics.id "${game.analytics.id}" does not look like a GA4 measurement id`);
  }
  const days = game.analytics?.askAgainAfterDays;
  if (days !== undefined && !(typeof days === 'number' && Number.isFinite(days) && days > 0)) {
    problems.push(`analytics.askAgainAfterDays is ${describe(days)}: a number of days above 0, or leave it out`);
  }
  if (game.analytics?.oldAnswer !== undefined && typeof game.analytics.oldAnswer !== 'function') {
    problems.push('analytics.oldAnswer must be a function that reads the old answer from the storage it is given');
  }
  if (site.links !== undefined) {
    if (!Array.isArray(site.links)) problems.push(`site.links is ${describe(site.links)}: a list of { name, url }`);
    else {
      for (const link of site.links as readonly { name?: unknown; url?: unknown }[]) {
        if (typeof link?.name !== 'string' || link.name.trim() === '' || typeof link.url !== 'string' || !/^https:\/\/\S+$/.test(link.url)) {
          problems.push(`site.links: ${describe(link)} must be { name: 'words', url: 'https://…' }`);
        }
      }
    }
  }
  if (site.idShown !== undefined && typeof site.idShown !== 'boolean') {
    problems.push(`site.idShown is ${describe(site.idShown)}: true, false, or leave it out`);
  }
  if (game.deploy) {
    const { branch, onPush } = game.deploy;
    if (typeof branch !== 'string' || !BRANCH.test(branch)) {
      problems.push(`deploy.branch is ${describe(branch)}: the name of the branch the site is published from, such as "main"`);
    }
    if (typeof onPush !== 'boolean') problems.push(`deploy.onPush is ${describe(onPush)}: true or false`);
  }
  if (game.robots) {
    const names = game.robots.disallow;
    if (!Array.isArray(names)) problems.push('robots.disallow must be a list of crawler names');
    else {
      for (const name of names) {
        if (typeof name !== 'string' || !VALUE.test(name)) {
          problems.push(`robots.disallow: ${describe(name)} is not a crawler's name (letters, digits, "_" and "-"; "*" is everyone, and the kit's own lines speak to them)`);
        }
      }
      const lower = names.filter((name) => typeof name === 'string').map((name) => name.toLowerCase());
      if (new Set(lower).size !== lower.length) problems.push('robots.disallow names a crawler twice (crawlers do not tell capitals from small letters)');
    }
  }
  if (game.grid.minCardWidth > 296) {
    problems.push('grid.minCardWidth must be 296 or less, so one card fits a 320 px wide screen');
  }
  for (const width of [game.grid.minCardWidth, 296, 360, 600]) {
    const height = gridCardHeight(game.grid, width);
    if (!Number.isFinite(height) || height < 80) problems.push(`grid.cardHeight gives ${height} for a card ${width} px wide`);
  }
  return problems;
}

function describe(value: unknown): string {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'a list';
  return typeof value === 'string' ? `"${value}"` : String(value);
}

/** Problems of one field value, without the card in front. */
function checkValue(key: string, def: FieldDef, value: unknown, game: AnyGame): string[] {
  const problems: string[] = [];
  switch (def.kind) {
    case 'id':
      if (typeof value !== 'string' || value.trim() === '') problems.push(`"${key}" must be a non-empty text`);
      else if (value !== value.trim()) problems.push(`"${key}" has spaces around it`);
      break;
    case 'text':
      if (typeof value !== 'string' || value.trim() === '') {
        problems.push(`"${key}" must be a non-empty text, not ${describe(value)}`);
      } else if (def.icons) {
        for (const token of iconTokens(value)) {
          if (!game.icons[token]) problems.push(`"${key}" uses the unknown icon [${token}]`);
        }
      }
      break;
    case 'number':
      if (typeof value !== 'number' || !Number.isFinite(value)) {
        problems.push(`"${key}" must be a number, not ${describe(value)}`);
      } else {
        if (def.min !== undefined && value < def.min) problems.push(`"${key}" is ${value}, below ${def.min}`);
        if (def.max !== undefined && value > def.max) problems.push(`"${key}" is ${value}, above ${def.max}`);
      }
      break;
    case 'oneOf':
      if (typeof value !== 'string' || !def.values.includes(value)) {
        problems.push(`"${key}" is ${describe(value)}, not one of ${def.values.join(', ')}`);
      }
      break;
    case 'manyOf':
      if (!Array.isArray(value)) {
        problems.push(`"${key}" must be a list, not ${describe(value)}`);
      } else {
        for (const item of value) {
          if (typeof item !== 'string' || !def.values.includes(item)) {
            problems.push(`"${key}" has ${describe(item)}, not one of ${def.values.join(', ')}`);
          }
        }
        if (new Set(value).size !== value.length) problems.push(`"${key}" lists a value twice`);
      }
      break;
    case 'flag':
      if (value !== true) problems.push(`"${key}" must be true or left out, not ${describe(value)}`);
      break;
    case 'picture':
      if (typeof value !== 'string' || !/^[A-Za-z0-9._-]+$/.test(value)) {
        problems.push(`"${key}" must be a file name in public/art/, not ${describe(value)}`);
      }
      break;
  }
  return problems;
}

/** Checks the cards against the game's fields: every problem, each with its card. */
export function checkCards(game: AnyGame, cards: unknown): string[] {
  if (!Array.isArray(cards)) return ['the card data must be a list of cards'];
  const problems: string[] = [];
  const seen = new Map<string, number>();
  const fields = Object.entries(game.fields);

  cards.forEach((card: unknown, position) => {
    if (typeof card !== 'object' || card === null || Array.isArray(card)) {
      problems.push(`card #${position + 1} is not an object`);
      return;
    }
    const record = card as Record<string, unknown>;
    const id = typeof record.id === 'string' ? record.id : '';
    const who = `card ${id ? `"${id}"` : `#${position + 1}`}${typeof record.name === 'string' ? ` (${record.name})` : ''}`;

    for (const [key, def] of fields) {
      const value = record[key];
      if (value === undefined) {
        if (!('optional' in def && def.optional)) problems.push(`${who}: required field "${key}" is missing`);
        continue;
      }
      for (const problem of checkValue(key, def, value, game)) problems.push(`${who}: ${problem}`);
    }
    for (const key of Object.keys(record)) {
      if (!game.fields[key]) problems.push(`${who}: unknown field "${key}"`);
    }
    if (id) {
      if (seen.has(id)) problems.push(`${who}: the id is also used by card #${seen.get(id)! + 1}`);
      else seen.set(id, position);
    }
  });

  if (problems.length === 0) {
    const bySlug = new Map<string, string>();
    for (const [id, slug] of cardSlugs(cards)) {
      const other = bySlug.get(slug);
      if (other) problems.push(`cards "${other}" and "${id}" would share the address "${slug}"`);
      bySlug.set(slug, id);
    }
  }
  return problems;
}

/**
 * Compares the cards with the accepted id → name list. Ids are for ever: a
 * difference is either a mistake or a decision, and the snapshot records which.
 */
export function checkSnapshot(cards: readonly { id: string; name: string }[], snapshot: Readonly<Record<string, string>>): string[] {
  const problems: string[] = [];
  const now = new Map(cards.map((card) => [card.id, card.name]));
  for (const [id, name] of Object.entries(snapshot)) {
    if (!now.has(id)) problems.push(`id "${id}" (${name}) is gone`);
    else if (now.get(id) !== name) problems.push(`id "${id}" was "${name}" and is now "${now.get(id)}"`);
  }
  for (const [id, name] of now) {
    if (!(id in snapshot)) problems.push(`id "${id}" (${name}) is new`);
  }
  return problems;
}

/** Checks a file of card translations: known ids, text fields only, known icons. */
export function checkTranslations(game: AnyGame, cards: readonly { id: string }[], translations: unknown): string[] {
  if (typeof translations !== 'object' || translations === null || Array.isArray(translations)) {
    return ['translations must be an object of card id → fields'];
  }
  const problems: string[] = [];
  const ids = new Set(cards.map((card) => card.id));
  for (const [id, own] of Object.entries(translations as Record<string, unknown>)) {
    if (!ids.has(id)) {
      problems.push(`translation for unknown card "${id}"`);
      continue;
    }
    if (typeof own !== 'object' || own === null) {
      problems.push(`translation of "${id}" is not an object`);
      continue;
    }
    for (const [key, value] of Object.entries(own as Record<string, unknown>)) {
      const def = game.fields[key];
      if (!def || def.kind !== 'text') problems.push(`translation of "${id}": "${key}" is not a text field`);
      else for (const problem of checkValue(key, def, value, game)) problems.push(`translation of "${id}": ${problem}`);
    }
  }
  return problems;
}
