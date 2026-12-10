/**
 * The data contract. `checkGame` looks at the config, `checkCards` at the
 * data. Both return a list of problems in plain words; an empty list is a pass.
 * The data test, the build and `npm run data:check` all call these.
 */
import { RESERVED_PARAMS, SEARCH_TERM_PARAMS, gridCardHeight, isIconFile, type AnyCard, type AnyGame, type FieldDef } from './define.ts';
import { FROM_KEY } from './i18n.ts';
import { LANGUAGE_CODE } from './language.ts';
import { FORM_DEFAULT, FORM_FILE, REPOSITORY } from './note.ts';
import { count as countTexts } from '../i18n/count.ts';
import { en } from '../i18n/en.ts';
import { cardSlugs } from './slugs.ts';
import { iconTokens } from './text.ts';
import { cardUsesProblems, usesProblems } from './uses.ts';
import { parseView, viewQuery } from './url.ts';
import { prepare, rangeBounds, runView } from './view.ts';

const VALUE = /^[A-Za-z0-9_-]+$/;
const PARAM = /^[a-z][a-z0-9]*$/;
/** The longest a word may be that stands in place of an icon's picture. */
const WORD_LENGTH = 16;
const SEARCH_TERM = 'Google Analytics reads a parameter of this name as a search term: take another name';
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
    const { word, ink }: { word?: unknown; ink?: unknown } = game.icons[token]!;
    if (word !== undefined) {
      if (typeof word !== 'string' || word.trim() === '' || word !== word.trim() || /[\r\n\t]/.test(word) || [...word].length > WORD_LENGTH) {
        problems.push(`icon "${token}": word is ${describe(word)}: a letter, a number or a short word (${WORD_LENGTH} characters at the most), shown in place of a picture`);
      }
      if (file !== undefined || ink !== undefined) problems.push(`icon "${token}": an icon is a word or a picture: with "word" it has no "file" and no "ink"`);
    }
    if (ink !== undefined && typeof ink !== 'boolean') problems.push(`icon "${token}": ink is ${describe(ink)}: true, false, or leave it out`);
  }

  const seen = new Set<string>();
  for (const language of game.languages) {
    if (!game.texts[language]) problems.push(`language "${language}" has no table in texts`);
    // The code stands in the address (`lang=`), in `<html lang>` and in the name of the language's file of card texts.
    if (typeof language !== 'string' || !LANGUAGE_CODE.test(language)) {
      problems.push(`language ${describe(language)}: a language is named by its code, such as "de", "pt-BR" or "zh-Hant"`);
    }
    if (seen.has(String(language).toLowerCase())) problems.push(`language "${language}" is in languages twice`);
    seen.add(String(language).toLowerCase());
  }
  if (game.languages.length > 1) {
    // The choice of languages names each one twice: as its speakers write it, and as the first language calls it.
    // (The kit's own table knows what English calls itself.)
    const kit: Readonly<Record<string, string>> = en;
    for (const language of game.languages) {
      const key = `language.${language}`;
      if (!(game.texts[language]?.[key] ?? kit[key])) {
        problems.push(`texts.${language} has no "${key}": the language's own name for itself, as the choice of languages shows it`);
      }
      if (language !== game.languages[0] && !(game.texts[game.languages[0]]?.[key] ?? kit[key])) {
        problems.push(`texts.${game.languages[0]} has no "${key}": what the first language calls it, shown beside its own name`);
      }
    }
  }
  if (game.languageSettings !== undefined) {
    const settings: unknown = game.languageSettings;
    if (typeof settings !== 'object' || settings === null || Array.isArray(settings)) {
      problems.push(`languageSettings is ${describe(settings)}: an object of language → { dir, locale, fromBrowser, partial }`);
    } else {
      for (const [language, said] of Object.entries(settings as Record<string, unknown>)) {
        if (!game.languages.includes(language)) {
          problems.push(`languageSettings: "${language}" is not in languages`);
          continue;
        }
        if (typeof said !== 'object' || said === null || Array.isArray(said)) {
          problems.push(`languageSettings.${language} is ${describe(said)}: { dir, locale, fromBrowser, partial }, each of which may be left out`);
          continue;
        }
        const { dir, locale, fromBrowser, partial, ...more } = said as Record<string, unknown>;
        for (const name of Object.keys(more)) problems.push(`languageSettings.${language}: "${name}" is no setting of a language (there are: dir, locale, fromBrowser, partial)`);
        if (dir !== undefined && dir !== 'ltr' && dir !== 'rtl') problems.push(`languageSettings.${language}: dir is ${describe(dir)}: "ltr" or "rtl", or leave it out`);
        if (locale !== undefined && (typeof locale !== 'string' || !LANGUAGE_CODE.test(locale))) {
          problems.push(`languageSettings.${language}: locale is ${describe(locale)}: a tag such as "en-GB", or leave it out`);
        }
        if (fromBrowser !== undefined && typeof fromBrowser !== 'boolean') problems.push(`languageSettings.${language}: fromBrowser is ${describe(fromBrowser)}: true, false, or leave it out`);
        if (fromBrowser === true && language === game.languages[0]) {
          problems.push(`languageSettings.${language}: fromBrowser says that a visit may begin in a language other than the first; the first needs no saying`);
        }
        if (partial !== undefined && typeof partial !== 'boolean') problems.push(`languageSettings.${language}: partial is ${describe(partial)}: true, false, or leave it out`);
      }
    }
  }
  if (game.marks !== undefined) {
    const marks: unknown = game.marks;
    if (typeof marks !== 'object' || marks === null || Array.isArray(marks)) problems.push(`marks is ${describe(marks)}: { language: '<icon token>', note: '<icon token>' }`);
    else {
      for (const [place, token] of Object.entries(marks as Record<string, unknown>)) {
        if (place !== 'language' && place !== 'note') problems.push(`marks: "${place}" is no place for a mark (there are: language, note)`);
        else if (typeof token !== 'string' || !game.icons[token]) problems.push(`marks.${place}: ${describe(token)} is no icon of this game: name a token of "icons"`);
      }
    }
  }
  if (game.note !== undefined) {
    const note: unknown = game.note;
    if (typeof note !== 'object' || note === null || Array.isArray(note)) {
      problems.push(`note is ${describe(note)}: { printed: ['<word>'], corrections: { repository: '<owner>/<name>' } }, or leave it out`);
    } else {
      const { printed, corrections, ...more } = note as Record<string, unknown>;
      for (const name of Object.keys(more)) problems.push(`note: "${name}" is no setting of the note (there are: printed, corrections)`);
      if (printed !== undefined && (!Array.isArray(printed) || printed.some((word) => typeof word !== 'string' || word.trim() === ''))) {
        problems.push(`note.printed is ${describe(printed)}: the words of the language files ("${FROM_KEY}") that mean the printed edition, such as ['printed'], or leave it out`);
      }
      if (corrections !== undefined) {
        if (typeof corrections !== 'object' || corrections === null || Array.isArray(corrections)) {
          problems.push(`note.corrections is ${describe(corrections)}: { repository: '<owner>/<name>' }, or leave it out (the note then has no button for a correction)`);
        } else {
          const { repository, template, ...others } = corrections as Record<string, unknown>;
          for (const name of Object.keys(others)) problems.push(`note.corrections: "${name}" is no setting of it (there are: repository, template)`);
          if (typeof repository !== 'string' || !REPOSITORY.test(repository)) {
            problems.push(`note.corrections.repository is ${describe(repository)}: the site's repository on GitHub as "<owner>/<name>", with nothing before or after it`);
          }
          if (template !== undefined && (typeof template !== 'string' || !FORM_FILE.test(template))) {
            problems.push(`note.corrections.template is ${describe(template)}: the file of the issue form in .github/ISSUE_TEMPLATE/, such as "${FORM_DEFAULT}", or leave it out`);
          }
        }
      }
    }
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
  // The count without cookies: its addresses, and what the page says of it.
  const count: unknown = (game as { count?: unknown }).count;
  if (count !== undefined) {
    if (typeof count !== 'object' || count === null || Array.isArray(count)) {
      problems.push(`count is ${describe(count)}: { visits: 'https://<code>.goatcounter.com/count' }, or leave it out and nothing is counted`);
    } else {
      const { visits, views, uses: _uses, ...more } = count as Record<string, unknown>;
      for (const name of Object.keys(more)) problems.push(`count: "${name}" is no setting of the count (there are: visits, views, uses)`);
      // The setting is named whole here, and not put together from `count.` and a name: a text of
      // the count has a key that begins that way, and the test of the texts reads such a line as
      // one that shows every one of them.
      const wrong = (setting: string, value: unknown, empty: string): boolean => {
        const problem = countAddressProblem(value, site.origin);
        if (value !== '' && problem) problems.push(`${setting} is ${describe(value)}: ${problem}; ${empty}`);
        return value !== '' && problem !== null;
      };
      const visitsWrong = wrong('count.visits', visits, 'an empty address counts nothing');
      const viewsWrong = views !== undefined && wrong('count.views', views, 'left out or empty, no page view is counted');
      if (!visitsWrong && !viewsWrong && visits !== '' && visits === views) {
        problems.push('count.views is the address of count.visits: page views go to a second GoatCounter site, one with "Sessions" off');
      }
      // A site that counts says so, in every language: a text of the count may be worded anew and may not be emptied.
      if (visits !== '' && !visitsWrong) {
        for (const language of game.languages) {
          for (const key of Object.keys(countTexts)) {
            if (game.texts[language]?.[key]?.trim() === '') problems.push(`texts.${language}: "${key}" is empty: a site whose visits are counted says so on the page; word it anew, or leave it out for the kit's sentence`);
          }
        }
      }
      // The list of what the count is told of use: its form, and every member the config has.
      // (The cards' ids are checked with the cards: `checkUses`.)
      problems.push(...usesProblems(game));
    }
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
  if (site.icon !== undefined && site.icon !== false && !isIconFile(site.icon)) {
    problems.push(`site.icon is ${describe(site.icon)}: a picture in public/, such as "mark.png"; false for a site without an icon; left out for favicon.svg`);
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
    const note: unknown = game.robots.note;
    if (note !== undefined) {
      if (typeof note !== 'string' || note.trim() === '') problems.push(`robots.note is ${describe(note)}: a text for whoever reads robots.txt, written above the group as comment lines; or leave it out`);
      else if (!Array.isArray(names) || names.length === 0) problems.push('robots.note stands above the group of the crawlers that robots.disallow names: with none named there is no group to write it above');
    }
  }
  // The switch for the files on a ground stands in src/game/build.ts only: the game as the scripts read it has it.
  const ground: unknown = (game as { ground?: unknown }).ground;
  if (ground !== undefined) {
    const { show, ...rest } = (typeof ground === 'object' && ground !== null && !Array.isArray(ground) ? ground : {}) as Record<string, unknown>;
    if (typeof show !== 'boolean' || Object.keys(rest).length > 0) {
      problems.push(`ground is ${JSON.stringify(ground)}: { show: true } shows the files that stand on a ground, { show: false } takes every one of them off the site`);
    }
  }
  if (game.grid.minCardWidth > 296) {
    problems.push('grid.minCardWidth must be 296 or less, so one card fits a 320 px wide screen');
  }
  for (const language of game.languages) {
    for (const width of [game.grid.minCardWidth, 296, 360, 600]) {
      const height = gridCardHeight(game.grid, width, language);
      if (!Number.isFinite(height) || height < 80) {
        problems.push(`grid.cardHeight gives ${height} for a card ${width} px wide${game.languages.length > 1 ? ` on a page in "${language}"` : ''}`);
      }
    }
  }
  return problems;
}

/**
 * What is wrong with a count address, in plain words; null for one that is right. A count address
 * is where GoatCounter takes a count: `https://<code>.goatcounter.com/count`, on another host than
 * the site, with nothing after `/count`, written the way a browser writes it (the tests compare
 * what is sent with it, letter for letter).
 */
export function countAddressProblem(address: unknown, siteOrigin: string): string | null {
  const form = "a count address is like 'https://<code>.goatcounter.com/count'";
  if (typeof address !== 'string') return form;
  let url: URL;
  try {
    url = new URL(address);
  } catch {
    return form;
  }
  if (url.protocol !== 'https:') return `${form}: it begins with https://`;
  if (url.username !== '' || url.password !== '') return `${form}: it holds no name and no password`;
  if (url.search !== '' || url.hash !== '' || address.includes('?') || address.includes('#')) return `${form}: nothing follows /count (the kit adds what is counted)`;
  if (!url.pathname.endsWith('/count')) return `${form}: it ends in /count (the address of the counter's pages is not it)`;
  if (url.href !== address) return `${form}: write it as a browser does, "${url.href}"`;
  if (url.origin === siteOrigin) return `${form}: on another host than the site itself`;
  return null;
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
  // The words the file says its texts are from, with how many texts each is said of.
  const words = new Map<string, number>();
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
      if (key === FROM_KEY) {
        // Where each text is from, in the site's own words: about texts of this entry, and nothing else.
        if (typeof value !== 'object' || value === null || Array.isArray(value)) {
          problems.push(`translation of "${id}": "${FROM_KEY}" is ${describe(value)}: an object of text field → what the text is from`);
          continue;
        }
        for (const [field, from] of Object.entries(value as Record<string, unknown>)) {
          if (field === FROM_KEY || !(field in (own as Record<string, unknown>))) problems.push(`translation of "${id}": "${FROM_KEY}" speaks of "${field}", which this entry does not translate`);
          if (typeof from !== 'string' || from.trim() === '') problems.push(`translation of "${id}": "${FROM_KEY}.${field}" is ${describe(from)}: a word of the site's own for where the text is from`);
          else words.set(from, (words.get(from) ?? 0) + 1);
        }
        continue;
      }
      const def = game.fields[key];
      if (!def || def.kind !== 'text') problems.push(`translation of "${id}": "${key}" is not a text field`);
      else for (const problem of checkValue(key, def, value, game)) problems.push(`translation of "${id}": ${problem}`);
    }
  }
  // A site that takes the kit's note (it says so by `note` in the config) words each of its sources:
  // a row of the note says what its text is from, and the kit has no word for a source of the site's.
  // And it names each field the note may speak of: a row begins with the field's label.
  if (game.note !== undefined && problems.length === 0) {
    const printed: readonly unknown[] = Array.isArray(game.note.printed) ? game.note.printed : [];
    const table = game.texts[game.languages[0]] ?? {};
    for (const [word, texts] of words) {
      if (printed.includes(word)) continue;
      if (!table[`note.from.${word}`]) {
        problems.push(
          `"${FROM_KEY}" says "${word}" of ${texts} ${texts === 1 ? 'text' : 'texts'}, and the note has no words for it: add "note.from.${word}" to texts.${game.languages[0]} (what the note says such a text is), or name the word in note.printed`,
        );
      }
    }
    const named = new Set<string>();
    for (const own of Object.values(translations as Record<string, Record<string, unknown>>)) {
      const from = (own[FROM_KEY] ?? {}) as Record<string, unknown>;
      for (const field of Object.keys(own)) if (field !== FROM_KEY && !printed.includes(from[field])) named.add(field);
    }
    for (const field of named) {
      if (!table[`field.${field}`]) problems.push(`the note names the text "${field}", and it has no label: add "field.${field}" to texts.${game.languages[0]}`);
    }
  }
  return problems;
}

/**
 * Checks the cards that `count.uses` names (the list of what the count without cookies is told of
 * use): an id the data does not have, two ids a name would say the same way. The rest of the list
 * is the config's, and `checkGame` has looked at it. Nothing to check for a game that hands no list.
 */
export function checkUses(game: AnyGame, cards: unknown): string[] {
  if (!Array.isArray(cards) || !cards.every((card) => typeof card === 'object' && card !== null && typeof (card as { id?: unknown }).id === 'string')) return [];
  return cardUsesProblems(game, cards as AnyCard[]);
}

/**
 * Checks `e2e.whole`, the address of the list the inherited browser tests work on, where a site names
 * one: it is a query that turns filters on and nothing else, is written as the site writes it, and
 * shows every card. The tests open it in place of the plain address, read the number on the "Filters"
 * button with its filters in it, and turn `e2e.filter` on and off beside them. Not for a game with
 * sections (each section has its own address already). Nothing to check for a game that names no
 * address.
 */
export function checkWhole(game: AnyGame, cards: readonly AnyCard[]): string[] {
  const whole: unknown = game.e2e.whole;
  if (whole === undefined) return [];
  if (typeof whole !== 'string' || !/^\?[^?#]+$/.test(whole)) {
    return [`e2e.whole is ${describe(whole)}: the address of the whole list as a query, such as "?set=a,b" (leave it out where the plain address shows the list)`];
  }
  const problems: string[] = [];
  if (game.sections) problems.push('e2e.whole is not for a game with sections: the tests open the first section, and every section has an address of its own');
  const names = [...new URLSearchParams(whole).keys()];
  for (const name of new Set(names)) {
    if (!game.filters.some((filter) => filter.id === name)) problems.push(`e2e.whole: "${name}" is no filter of the game: the address turns filters on and nothing else (no search, no sort order, no language)`);
    else if (names.filter((other) => other === name).length > 1) problems.push(`e2e.whole: "${name}" stands in it more than once`);
  }
  if (problems.length > 0) return problems;
  // Read as the page reads it, with what the cards hold: a range that leaves no card out is no filter
  // there, and the page writes no parameter for it.
  const view = parseView(game, whole, rangeBounds(game, cards));
  const written = viewQuery(game, view);
  if (written !== whole) {
    problems.push(`e2e.whole is "${whole}", and the site writes that view as "${written}": the tests compare addresses, so name it as the site writes it`);
    return problems;
  }
  const shown = runView(prepare(game, cards), view).cards.length;
  if (shown !== cards.length) problems.push(`e2e.whole shows ${shown} of ${cards.length} cards: it is the address of the list with every card`);
  if (names.includes(game.e2e.filter.id)) problems.push(`e2e.filter is "${game.e2e.filter.id}", which e2e.whole turns on: the tests turn e2e.filter on and off by itself, so take a filter the address leaves alone`);
  return problems;
}
