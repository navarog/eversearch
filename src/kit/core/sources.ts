/**
 * The paper trail of every file a site ships: the entries of `data/sources.json`.
 *
 * A file is open (it names a licence of the list below, and anyone may reuse it under that licence)
 * or it is shown with permission (its owner allowed this site to show it, and nobody else may reuse
 * it). The two are kept apart everywhere: a file with a permission names no licence, stands under
 * its own heading on the credits page, and every page says that the site has such files.
 *
 * Every picture is someone's work that the site took from somewhere, and none is made by a model.
 * That is the rule, and it has one door: a site whose owner has ruled that it shows pictures made by
 * a model says so in the head of the file (`modelPictures`: the file the ruling is written down in,
 * who ruled, the day). Each such picture then says in a field of its own how it was made
 * (`madeByModel`), names the ruling as its permission and no licence, stands under its own heading
 * on the credits page, and every page says that the site shows such pictures. A site without the
 * ruling on record is held to the rule, entry by entry.
 *
 * A third form of entry is for a file that has neither: nobody gave a licence for it and nobody
 * permitted the site to show it, and the site's owner decided to show it all the same. Such an entry
 * names a ground (`ground`: the site's own sentence on why the file is shown, and whose the file is)
 * in the place of both. It is for a card's picture only, it stands under a heading of its own on the
 * credits page with words that are all the site's, and one setting of the build takes every such
 * file off the site (`ground.show` in `src/game/build.ts`). An entry names one of the three, never
 * two and never none.
 */

/** Who allowed a site to show a file that is not open, and where that is written down. */
export interface Permission {
  /** Who allowed it: the publisher, the artist. */
  readonly by: string;
  /**
   * Where the permission is written down: an `https://` address (the owner's own page of terms), or
   * the path of a file in the site's repository (a copy of the letter, with its date).
   */
  readonly record: string;
  /** What was allowed, in a sentence: "On this site only, with the credit line." */
  readonly terms?: string;
}

/**
 * On what ground a site shows a file that nobody licensed to it and nobody permitted it to show:
 * `ground` of its entry, in the place of a licence and of a permission. The words are the site's own;
 * the kit has none for it. The record may hold more (the day of the decision, what was done to the
 * file): the page's script gets `words` and `owner` and nothing else of it.
 */
export interface Ground {
  /**
   * The ground, as a plain sentence of the site's: who decided to show the file, and what happens
   * when its owner asks. "Shown by this site's owner; taken down the same day if the publisher asks."
   */
  readonly words: string;
  /** Whose the file is, where that is someone else than its author: the publisher of the game. */
  readonly owner?: string;
}

/**
 * The ruling of a site's owner that the site shows pictures made by a model: `modelPictures` in the
 * head of `data/sources.json`. Without it, or while what it names is not there, no entry may say
 * that a model made it.
 */
export interface Ruling {
  /** The file of the repository the ruling is written down in: the owner's words, the day, what it covers. */
  readonly ruling: string;
  /** Who ruled: the owner of the site, by the name the file has. */
  readonly by: string;
  /** The day of the ruling, as `YYYY-MM-DD`; the file names it in the same form. */
  readonly day: string;
}

/**
 * How a model made a picture: `madeByModel` of its entry. A picture is generated (`prompt` and
 * `seed`), or a model wrote it as code (`code: true`: an SVG file, an ornament of a style sheet).
 * The record may hold more (a negative prompt, the steps, the size). The page's script gets `model`
 * and `code` and nothing else of it.
 */
export interface MadeByModel {
  /** The model, by its name and version. */
  readonly model: string;
  /** The weights, where the model has weights the site can name, and the licence they came under. */
  readonly weights?: { readonly name: string; readonly licence: string; readonly licenceUrl?: string };
  /** The day the picture was made, as `YYYY-MM-DD`. */
  readonly day?: string;
  readonly prompt?: string;
  readonly seed?: number | string;
  /** The model wrote the picture as code; it has no prompt and no seed. */
  readonly code?: boolean;
}

/**
 * A drawing that is no file: an ornament a model wrote into a style sheet of the site. Its entry has
 * this in the place of `file`, so that the credits page can list it.
 */
export interface Ornament {
  /** The style sheet, as a path from the repository root: `src/game/theme.css`. */
  readonly styleSheet: string;
  /** The elements it is drawn on, each as the rule of the style sheet names it: `.bar`, `.card__name::after`. */
  readonly selectors: readonly string[];
}

/** One entry of `data/sources.json`. */
export interface AssetSource {
  /** Path from the repository root. Software has none, and neither has an ornament of a style sheet. */
  readonly file?: string;
  readonly kind: 'art' | 'icon' | 'font' | 'site' | 'sound' | 'software';
  readonly title: string;
  readonly author: string;
  /** Where it comes from: an `https://` address, or "original" when made for this site. */
  readonly source: string;
  /** SPDX id, such as `CC0-1.0`, `CC-BY-4.0`, `OFL-1.1`, `MIT`. A file shown with permission has none. */
  readonly licence?: string;
  readonly licenceUrl?: string;
  /** The licence text shipped beside the file, when the licence asks for it. */
  readonly licenceFile?: string;
  /** In place of a licence: the file is not open, the site may show it. */
  readonly permission?: Permission;
  /**
   * In place of a licence and of a permission: nobody gave either, and the site shows the file on a
   * ground of its own. For a card's picture (`kind: "art"`, a file of `public/art/`) only.
   */
  readonly ground?: Ground;
  /**
   * A model made the picture. Only in a site whose owner's ruling is on record (`Ruling`); the entry's
   * permission is that ruling, and it names no licence.
   */
  readonly madeByModel?: MadeByModel;
  /** In place of `file`: the entry stands for an ornament of a style sheet, which a model wrote. */
  readonly ornament?: Ornament;
  /** The line to show wherever the asset is credited. */
  readonly credit: string;
  /**
   * A file of the repository, outside `public/`, that the file was made from: the picture as it was
   * fetched, kept unchanged. The one way a picture may be in the repository and not in `public/`.
   */
  readonly original?: string;
  /**
   * Files of the repository, outside `public/`, that are this picture again: at another size or in
   * another format, kept there because a step of the site's own ships them or a test reads them.
   */
  readonly copies?: readonly string[];
}

/**
 * Licences an open asset may have: public domain, attribution only, and permissive software and
 * font licences. Share-alike (CC-BY-SA), non-commercial and no-derivatives licences are left out on
 * purpose: they put conditions on the site built with the asset.
 */
export const OPEN_LICENCES: readonly string[] = [
  'CC0-1.0',
  'CC-BY-4.0',
  'CC-BY-3.0',
  'CC-BY-2.0',
  'Public-Domain',
  'OFL-1.1',
  'Apache-2.0',
  'MIT',
  'BSD-2-Clause',
  'BSD-3-Clause',
  'ISC',
];
/** Licences whose text must travel with the file. */
const NEEDS_TEXT: readonly string[] = ['OFL-1.1', 'Apache-2.0'];
const KINDS: readonly string[] = ['art', 'icon', 'font', 'site', 'sound', 'software'];
const HTTPS = /^https:\/\/\S+$/;

/** Whether the entry is of a file that is shown with permission and is not open. */
export function withPermission(entry: { readonly permission?: unknown }): boolean {
  return entry.permission !== undefined;
}

/** The entries of the files a site shows with permission. */
export function permittedAssets<Entry extends { readonly permission?: unknown }>(entries: readonly Entry[]): Entry[] {
  return entries.filter(withPermission);
}

/** One line about a file shown with permission, for the tools: the file, who allowed it, where it is written down. */
export function permissionLine(entry: AssetSource): string {
  return `${entry.file ?? entry.title}: allowed by ${entry.permission?.by ?? '?'}, written down in ${entry.permission?.record ?? '?'}`;
}

function filled(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== '';
}

/**
 * Whether the entry is of a file that stands on a ground: a record under `ground`. A field of that
 * name that holds no record is a problem for `checkSources`, and is no ground.
 */
export function onGround(entry: { readonly ground?: unknown }): boolean {
  return typeof entry.ground === 'object' && entry.ground !== null && !Array.isArray(entry.ground);
}

/** The entries of the files a site shows on a ground of its own. */
export function groundAssets<Entry extends { readonly ground?: unknown }>(entries: readonly Entry[]): Entry[] {
  return entries.filter(onGround);
}

/** One line about a file on a ground, for the tools: the file, whose work it is and whose it is. Neither a licence nor a permission is named: there is none. */
export function groundLine(entry: Partial<AssetSource>): string {
  const owner = entry.ground?.owner;
  return `${entry.file ?? entry.title ?? '?'}: by ${entry.author ?? '?'}${filled(owner) ? `, the property of ${owner.trim()}` : ''}`;
}

/**
 * The texts that a site with a file on a ground gives itself, in `texts` of its config: the heading
 * of such files on the credits page and the sentence under it. They are no texts of the kit: its
 * table has none of them, and no English of the kit's stands in for one that is missing.
 */
export const GROUND_TEXTS = { title: 'credits.ground.title', intro: 'credits.ground.intro' } as const;

/**
 * The description of the credits page, for a search engine and a link preview. The kit's sentence
 * for it says "with their authors and licences", which is not so where a file on a ground is listed:
 * a site with such a file words this text itself as well, and the kit's does not stand in.
 */
export const GROUND_DESCRIPTION = 'credits.description';

/**
 * What a site with a file on a ground owes besides the entry: the switch that takes such files off
 * the site, named in `src/game/build.ts` (`ground: { show: true }`), and the two texts above in its
 * first language, with no other language emptying one, and the description of the credits page in
 * its own words (the built pages are in the first language). And it keeps such a file a card's picture:
 * the config names none of them as the site's icon or as its link-preview picture, which go out with
 * every page and with every link to the site, where the switch does not reach. `site` is the game as
 * the scripts read it: the config with the settings of the build file. A site without such a file
 * owes nothing.
 */
export function groundDues(
  entries: readonly { readonly file?: unknown; readonly ground?: unknown }[],
  site: {
    readonly ground?: unknown;
    readonly languages: readonly string[];
    readonly texts: Readonly<Record<string, Readonly<Record<string, string>>>>;
    readonly site?: { readonly icon?: unknown; readonly previewImage?: unknown };
  },
): string[] {
  if (!entries.some((entry) => entry.ground !== undefined)) return [];
  const problems: string[] = [];
  // A name of the config as the file of `public/` it stands for ("./art/a.svg" is public/art/a.svg).
  const inPublic = (name: string) => ['public', ...name.split('/').filter((part) => part !== '' && part !== '.')].join('/');
  const files = new Set(entries.flatMap((entry) => (entry.ground !== undefined && typeof entry.file === 'string' ? [entry.file] : [])));
  const everywhere = { 'site.icon': ['the icon of every page', site.site?.icon], 'site.previewImage': ['the picture of every link to the site', site.site?.previewImage] } as const;
  for (const [setting, [what, name]] of Object.entries(everywhere)) {
    if (typeof name !== 'string' || !files.has(inPublic(name))) continue;
    problems.push(
      `${setting} is "${name}", a file that stands on a ground: it would be ${what}, with no credit line and no ground beside it, ` +
        'and the switch that takes such files off the site reaches a card\'s picture and nothing else. Name another picture, or none',
    );
  }
  if (site.ground === undefined) {
    problems.push(
      'src/game/build.ts names no switch for the files that stand on a ground: a site that shows such a file says there how it is taken off ' +
        '("ground: { show: true }" shows them; "show: false" takes every one of them off the site in one step)',
    );
  }
  const [first, ...others] = site.languages;
  const what = { [GROUND_TEXTS.title]: 'the heading of the files on a ground on the credits page', [GROUND_TEXTS.intro]: 'the sentence under that heading' };
  for (const key of Object.values(GROUND_TEXTS)) {
    if (first !== undefined && !filled(site.texts[first]?.[key])) problems.push(`texts.${first}: "${key}" is missing: ${what[key]}, in the site's own words (the kit has none for it)`);
    for (const language of others) {
      const text = site.texts[language]?.[key];
      if (text !== undefined && !filled(text)) problems.push(`texts.${language}: "${key}" is empty: ${what[key]}; leave it out and the first language's is shown`);
    }
  }
  if (first !== undefined && !filled(site.texts[first]?.[GROUND_DESCRIPTION])) {
    problems.push(
      `texts.${first}: "${GROUND_DESCRIPTION}" is missing: what a search engine and a link preview say of the credits page, in the site's own words ` +
        '(the kit\'s sentence says "with their authors and licences", and a file on a ground has no licence)',
    );
  }
  return problems;
}

/** Whether a text is the path of a file in the repository: no address, not from the root of the disk, not out of the folder. */
const inRepository = (file: string): boolean => !/^[a-z][a-z0-9+.-]*:/i.test(file) && !file.startsWith('/') && !file.split('/').includes('..');

/** Whether a text is a day of the calendar, written `YYYY-MM-DD`. */
function isDay(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const at = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(at.getTime()) && at.toISOString().slice(0, 10) === value;
}

/**
 * Whether the entry says how a model made its picture: a record under `madeByModel`. Everything that
 * treats a picture as a model's asks here (the lists of the credits page, the notice, the line under a
 * card's picture, the authorship rule). A field of that name that holds no record (`null`, `true`) is
 * a problem for `checkSources`, and gets the entry none of that treatment.
 */
export function madeByModel(entry: { readonly madeByModel?: unknown }): boolean {
  return typeof entry.madeByModel === 'object' && entry.madeByModel !== null && !Array.isArray(entry.madeByModel);
}

/** The entries of the pictures a model made. */
export function modelAssets<Entry extends { readonly madeByModel?: unknown }>(entries: readonly Entry[]): Entry[] {
  return entries.filter(madeByModel);
}

/**
 * Whether the entry has a field of the door for pictures made by a model: `madeByModel`, whatever it
 * holds, or `ornament`. Wider than `madeByModel(entry)`: a field that holds no record is at the door
 * too, and is a problem there.
 */
export function atTheDoor(entry: { readonly madeByModel?: unknown; readonly ornament?: unknown }): boolean {
  return entry.madeByModel !== undefined || entry.ornament !== undefined;
}

/**
 * The entries the build and `kit:check` read each time: those shown with a permission, those at
 * the door for pictures made by a model, and those with a field `ground`, whatever it holds. An
 * entry at one of the doors that names an open licence is in no list of what is not open, and is a
 * problem all the same. In the order of the record.
 */
export function entriesToCheck<Entry extends { readonly permission?: unknown; readonly madeByModel?: unknown; readonly ornament?: unknown; readonly ground?: unknown }>(
  entries: readonly Entry[],
): Entry[] {
  return entries.filter((entry) => withPermission(entry) || atTheDoor(entry) || entry.ground !== undefined);
}

/**
 * What the notice of every page has to say, as two counts: the files shown with the permission of
 * their owners, and the pictures a model made. Such a picture has a permission too (the owner's
 * ruling), and is counted as what it is.
 */
export function noticeCounts(entries: readonly { readonly permission?: unknown; readonly madeByModel?: unknown }[]): { permitted: number; model: number } {
  return { permitted: entries.filter((entry) => withPermission(entry) && !madeByModel(entry)).length, model: modelAssets(entries).length };
}

/** One line about a picture made by a model, for the tools: the file or the ornament, and the model. */
export function modelLine(entry: Partial<AssetSource>): string {
  const made = entry.madeByModel;
  const what = entry.file ?? `${entry.title ?? '?'} (an ornament of ${entry.ornament?.styleSheet ?? '?'})`;
  return `${what}: ${made?.code === true ? 'written as code' : 'generated'} by ${typeof made?.model === 'string' ? made.model : '?'}`;
}

/** One line about the ruling a site shows such pictures on, for the tools. */
export function rulingLine(ruling: Ruling): string {
  return `the ruling of ${ruling.by} of ${ruling.day}, written down in ${ruling.ruling}`;
}

/**
 * Reads the head of `data/sources.json` for the owner's ruling (`modelPictures`). `textOf` gives the
 * text of a file of the repository, or null when there is none. The ruling is on record when the head
 * names a file that is there and not empty, who ruled and the day, and the file names both as the
 * head does: then `ruling` is what the head says. In every other case it is null, and the site is
 * held as one that never named a ruling; `problems` say what is wrong with a ruling that was named.
 */
export function readRuling(
  head: unknown,
  textOf: (file: string) => string | null,
  kitFiles: readonly string[] = [],
): { readonly ruling: Ruling | null; readonly problems: string[] } {
  if (head === undefined) return { ruling: null, problems: [] };
  const problems: string[] = [];
  const say = (problem: string) => problems.push(`data/sources.json, "modelPictures": ${problem}`);
  const found = head as Record<string, unknown> | null;
  if (typeof found !== 'object' || found === null || Array.isArray(found)) {
    say('must be { "ruling": the file the owner\'s ruling is written down in, "by": who ruled, "day": the day as YYYY-MM-DD }');
    return { ruling: null, problems };
  }
  const { ruling, by, day } = found;
  for (const key of Object.keys(found)) {
    if (!['ruling', 'by', 'day'].includes(key)) say(`"${key}": the head has "ruling", "by" and "day"`);
  }
  if (!filled(by)) say('"by" is missing: who ruled that this site shows pictures made by a model (its owner)');
  if (!isDay(day)) say('"day" is missing or no day: the day of the ruling, as YYYY-MM-DD');
  if (!filled(ruling)) say('"ruling" is missing: the file of this repository the ruling is written down in');
  else if (!inRepository(ruling)) say(`"ruling": "${ruling}" must be the path of a file in this repository`);
  else {
    const text = textOf(ruling);
    if (text === null) say(`"ruling": there is no file ${ruling} in this repository`);
    else if (text.trim() === '') say(`"ruling": ${ruling} is empty: it holds the owner's words, the day and what the ruling covers`);
    // The record itself always names who ruled and the day, and so does any copy of it: data is no ruling.
    else if (isData(text)) say(`"ruling": ${ruling} holds data, not a ruling: the ruling is a text of its own, in the owner's words (this record cannot be its own ruling)`);
    // A file of the kit is the same in every site, and its examples name an owner and a day.
    else if (kitFiles.includes(plainPath(ruling))) say(`"ruling": ${ruling} is a file of the kit, the same in every site: the ruling is a file of this site's own`);
    else {
      if (filled(by) && !text.includes(by.trim())) say(`"by": ${ruling} does not name ${by.trim()}: the ruling says whose it is`);
      if (isDay(day) && !text.includes(day)) say(`"day": ${ruling} does not name ${day}: the ruling says its day, written as here`);
    }
  }
  if (problems.length > 0 || !filled(ruling) || !filled(by) || !isDay(day)) return { ruling: null, problems };
  return { ruling: { ruling, by: by.trim(), day }, problems };
}

/** Whether a text is data (a JSON object or list) and not words. */
function isData(text: string): boolean {
  try {
    return typeof JSON.parse(text) === 'object';
  } catch {
    return false;
  }
}

/** A path of the repository as the manifest writes it: no "." among its parts, one slash between them. */
const plainPath = (file: string): string =>
  file
    .trim()
    .split('/')
    .filter((part) => part !== '' && part !== '.')
    .join('/');

/** The kinds of entry a model may have made: what a visitor sees as a picture. */
const PICTURE_KINDS: readonly string[] = ['art', 'icon', 'site'];

/**
 * What is wrong with an entry that says a model made it, each as a sentence about the entry. `ruling`
 * is the owner's ruling when it is on record, else null: then the entry itself is the problem.
 */
function modelProblems(entry: Readonly<Record<string, unknown>>, ruling: Ruling | null): string[] {
  const problems: string[] = [];
  const say = (problem: string) => void problems.push(problem);
  if (ruling === null) {
    say('says that a model made it ("madeByModel"), and no ruling of the site\'s owner is on record ("modelPictures" in the head of data/sources.json): a site shows such a picture on its owner\'s ruling only');
  }
  const made = entry.madeByModel as Record<string, unknown> | null;
  if (typeof made !== 'object' || made === null || Array.isArray(made)) {
    say('madeByModel must be { model, day } with the prompt and the seed of a generated picture, or "code": true for one a model wrote as code');
    return problems;
  }
  if (!filled(made.model)) say('madeByModel.model is missing: the model that made the picture, by its name and version');
  if (!isDay(made.day)) say('madeByModel.day is missing or no day: the day the picture was made, as YYYY-MM-DD');
  const generated = made.prompt !== undefined || made.seed !== undefined;
  if (made.code !== undefined && made.code !== true) say('madeByModel.code is true for a picture a model wrote as code, and left out for a generated one');
  if (made.code === true && generated) say('madeByModel has "code" and a prompt or a seed: a picture is generated, or a model wrote it as code');
  if (made.code !== true) {
    if (!filled(made.prompt)) say('madeByModel.prompt is missing: the prompt of a generated picture (a picture a model wrote as code has "code": true in its place)');
    if (!(typeof made.seed === 'number' && Number.isFinite(made.seed)) && !filled(made.seed)) say('madeByModel.seed is missing: the seed of a generated picture');
  }
  if (made.weights !== undefined) {
    const weights = made.weights as Record<string, unknown> | null;
    if (typeof weights !== 'object' || weights === null || Array.isArray(weights)) say('madeByModel.weights must be { name, licence }: the weights and the licence they came under');
    else {
      if (!filled(weights.name)) say('madeByModel.weights.name is missing: the weights the picture was made with');
      if (!filled(weights.licence)) say('madeByModel.weights.licence is missing: the licence the weights came under');
      if (weights.licenceUrl !== undefined && !(filled(weights.licenceUrl) && HTTPS.test(weights.licenceUrl))) say('madeByModel.weights.licenceUrl must be an https address: where the text of that licence was read');
    }
  }
  if (filled(entry.kind) && KINDS.includes(entry.kind) && !PICTURE_KINDS.includes(entry.kind)) say(`madeByModel is for a picture (${PICTURE_KINDS.join(', ')}), and the kind is "${entry.kind}"`);
  // A picture made for the site was taken from nowhere, and a model is what the record names in the author's place.
  if (filled(entry.source) && entry.source !== 'original') say('a picture made by a model has the source "original": it was made for this site and taken from nowhere');
  if (filled(entry.author) && filled(made.model) && !entry.author.includes(made.model.trim())) say(`the author of a picture made by a model names the model (${made.model.trim()}), and is "${entry.author}"`);
  // It is not open: no licence offers it to anyone. What lets the site show it is the owner's ruling.
  if (entry.licence !== undefined) say(`names the licence "${String(entry.licence)}": a picture made by a model is not offered under an open licence`);
  if (entry.permission === undefined) say('has no "permission": a picture made by a model names the owner\'s ruling as its permission (by: who ruled, record: the file of the ruling, terms: what the ruling allows)');
  else if (ruling !== null && typeof entry.permission === 'object' && entry.permission !== null) {
    const { by, record } = entry.permission as Record<string, unknown>;
    if (filled(record) && record !== ruling.ruling) say(`permission.record is "${record}", and the ruling is written down in ${ruling.ruling}: the permission of a picture made by a model is the owner's ruling`);
    if (filled(by) && by.trim() !== ruling.by) say(`permission.by is "${by}", and the ruling is ${ruling.by}'s: the permission of a picture made by a model is the owner's ruling`);
  }
  return problems;
}

/** What is wrong with the `ornament` of an entry: a drawing in a style sheet that has no file. */
function ornamentProblems(entry: Readonly<Record<string, unknown>>, hasFile: (file: string) => boolean): string[] {
  const problems: string[] = [];
  const say = (problem: string) => void problems.push(problem);
  const ornament = entry.ornament as Record<string, unknown> | null;
  const shape = 'ornament must be { styleSheet: a style sheet in src/, selectors: the elements it is drawn on, as the rules name them }';
  if (typeof ornament !== 'object' || ornament === null || Array.isArray(ornament)) return [shape];
  const { styleSheet, selectors } = ornament;
  if (!filled(styleSheet) || !inRepository(styleSheet) || !/^src\/.+\.css$/.test(styleSheet)) say(shape);
  else if (!hasFile(styleSheet)) say(`ornament.styleSheet: there is no file ${styleSheet} in this repository`);
  if (!Array.isArray(selectors) || selectors.length === 0 || !selectors.every(filled)) say('ornament.selectors must be a list of selectors: the elements the ornament is drawn on, as the rules of the style sheet name them');
  for (const key of Object.keys(ornament)) {
    if (!['styleSheet', 'selectors'].includes(key)) say(`ornament.${key}: an ornament has "styleSheet" and "selectors"`);
  }
  for (const key of ['file', 'original', 'copies']) {
    if (entry[key] !== undefined) say(`has an ornament and "${key}": an ornament is a drawing in a style sheet and has no file`);
  }
  // The style sheets draw nothing but what is on record as a model's, on the owner's ruling.
  const made = entry.madeByModel as { code?: unknown } | null | undefined;
  if (typeof made !== 'object' || made === null || made.code !== true) say('an ornament of a style sheet is on record as written by a model: "madeByModel" with "code": true');
  return problems;
}

/**
 * What is wrong with an entry that names a ground: a file that nobody licensed and nobody permitted,
 * shown by the decision of the site's owner. The ground stands in the place of a licence and of a
 * permission, so the entry has neither; it is someone else's work, taken from somewhere, so it has an
 * author and an address; and it is a card's picture in `public/art/`, where the site is whole without
 * the file and one switch of the build can take it off.
 */
function groundProblems(entry: Readonly<Record<string, unknown>>): string[] {
  const problems: string[] = [];
  const say = (problem: string) => void problems.push(problem);
  for (const key of ['licence', 'licenceUrl', 'licenceFile', 'permission']) {
    if (entry[key] !== undefined) say(`has a ground and "${key}": an entry names an open licence, or a permission, or the ground the file is shown on without either: one of the three`);
  }
  for (const key of ['madeByModel', 'ornament']) {
    if (entry[key] !== undefined) say(`has a ground and "${key}": a ground is for a file the site took from somewhere; what a model made is shown on the owner's ruling`);
  }
  const ground = entry.ground as Record<string, unknown> | null;
  if (typeof ground !== 'object' || ground === null || Array.isArray(ground)) {
    say('ground must be { words: on what ground the site shows the file, in a plain sentence of its own, owner: whose the file is where that is not its author }');
  } else {
    if (!filled(ground.words)) say("ground.words is missing: on what ground the site shows the file, in a plain sentence of the site's own");
    if (ground.owner !== undefined && !filled(ground.owner)) say('ground.owner is empty: whose the file is, where that is someone else than its author; or leave it out');
  }
  if (filled(entry.kind) && KINDS.includes(entry.kind) && entry.kind !== 'art') say(`a ground is for a card's picture (kind "art"), and the kind is "${entry.kind}": only there is the site whole without the file`);
  else if (filled(entry.file) && !entry.file.startsWith('public/art/')) say('a file on a ground is a file of public/art/: the switch that takes such files off the site reaches no other folder');
  if (entry.source === 'original') say('the source is "original": a file on a ground is someone else\'s work, and its entry has the address it was taken from');
  if (entry.copies !== undefined) say('has a ground and "copies": the switch that takes such files off the site reaches the files of public/art/ and no copy kept elsewhere; give each size an entry of its own there');
  return problems;
}

/**
 * What an entry without a licence is told: the two forms of a file that is not open, each with what
 * has to be the case for it. A permission is for a file someone allowed the site to show. It is no way
 * past the check for a picture nobody allowed: that one has a ground.
 */
const NOT_OPEN =
  'a file that is not open and is shown with its owner\'s permission has "permission" in its place; ' +
  'a card\'s picture that has neither a licence nor a permission has "ground" there, and never a permission that nobody gave: ' +
  'docs/KIT.md, "show a picture that has neither a licence nor a permission"';

/**
 * Checks the entries of `data/sources.json`: every problem, each with its file. An entry is complete,
 * and it names an open licence, or a permission, or the ground the file is shown on without either:
 * exactly one of the three. `hasFile` says whether a path of the repository exists (a permission may
 * be written down in one). `ruling` is the owner's ruling on pictures made by a model when it is on
 * record (`readRuling`); without one, an entry that says a model made it is a problem.
 */
export function checkSources(entries: unknown, hasFile: (file: string) => boolean, ruling: Ruling | null = null): string[] {
  if (!Array.isArray(entries)) return ['data/sources.json must hold a list: { "assets": [ … ] }'];
  const problems: string[] = [];
  for (const entry of entries as readonly Record<string, unknown>[]) {
    if (typeof entry !== 'object' || entry === null) {
      problems.push('an entry is not an object');
      continue;
    }
    const who = filled(entry.file) ? entry.file : filled(entry.title) ? entry.title : '(no title)';
    const say = (problem: string) => problems.push(`${who}: ${problem}`);
    for (const key of ['kind', 'title', 'author', 'source', 'credit']) {
      if (!filled(entry[key])) say(`"${key}" is missing`);
    }
    if (filled(entry.kind) && !KINDS.includes(entry.kind)) say(`unknown kind "${entry.kind}"`);
    if (filled(entry.source) && entry.source !== 'original' && !HTTPS.test(entry.source)) say('source must be an https address or "original"');
    if (entry.ornament !== undefined) ornamentProblems(entry, hasFile).forEach(say);
    else if (entry.kind !== 'software' && !filled(entry.file)) say('"file" is missing');
    if (entry.original !== undefined) {
      if (!filled(entry.original) || /^[a-z][a-z0-9+.-]*:/i.test(entry.original) || entry.original.startsWith('/') || entry.original.split('/').includes('..')) {
        say('"original" must be the path of a file in this repository: the file as it was fetched');
      } else if (!hasFile(entry.original)) say(`"original": there is no file ${entry.original} in this repository`);
    }
    if (entry.copies !== undefined) {
      const copies: readonly unknown[] = Array.isArray(entry.copies) ? entry.copies : [];
      if (copies.length === 0) say('"copies" must be a list of files in this repository: the same picture at another size or in another format');
      for (const copy of copies) {
        if (!filled(copy) || /^[a-z][a-z0-9+.-]*:/i.test(copy) || copy.startsWith('/') || copy.split('/').includes('..')) {
          say('"copies" must be a list of files in this repository: the same picture at another size or in another format');
        } else if (copy.startsWith('public/')) say(`"copies": ${copy} is a file of public/, which has an entry of its own`);
        else if (!hasFile(copy)) say(`"copies": there is no file ${copy} in this repository`);
      }
    }

    if (entry.ground !== undefined) {
      // Neither a licence nor a permission: what it has in the place of both is said there.
      groundProblems(entry).forEach(say);
      continue;
    }

    if (entry.madeByModel !== undefined) {
      modelProblems(entry, ruling).forEach(say);
      // What it has in place of a licence was said there, in the words for such a picture.
      if (entry.permission === undefined) continue;
    }

    if (entry.permission === undefined) {
      // An open file: a licence of the list, and where its text is.
      for (const key of ['licence', 'licenceUrl']) {
        if (!filled(entry[key])) {
          // The moment a form is picked: both ways on are named, each with what has to be the case for it.
          say(`"${key}" is missing${key === 'licence' ? ` (${NOT_OPEN})` : ''}`);
        }
      }
      if (filled(entry.licence) && !OPEN_LICENCES.includes(entry.licence)) say(`licence "${entry.licence}" is not on the list of open licences`);
      if (filled(entry.licenceUrl) && !HTTPS.test(entry.licenceUrl)) say('licenceUrl must be an https address');
      if (filled(entry.file) && filled(entry.licence) && NEEDS_TEXT.includes(entry.licence) && !entry.licenceFile) {
        say(`${entry.licence} asks for the licence text beside the file ("licenceFile")`);
      }
      continue;
    }

    // A file shown with permission: who allowed it, where that is written down, and nothing that calls it open.
    for (const key of ['licence', 'licenceUrl', 'licenceFile']) {
      // (A picture made by a model that names a licence was told so above.)
      if (entry[key] !== undefined && !(key === 'licence' && entry.madeByModel !== undefined)) say(`has a permission and "${key}": a file is open or it is shown with permission, not both`);
    }
    if (entry.kind === 'software') say('software is used under a licence; a permission is for a file the site shows');
    const permission = entry.permission as Record<string, unknown> | null;
    if (typeof permission !== 'object' || permission === null || Array.isArray(permission)) {
      say('permission must be { by: who allowed it, record: where that is written down }');
      continue;
    }
    if (!filled(permission.by)) say('permission.by is missing: who allowed the site to show the file');
    if (!filled(permission.record)) say('permission.record is missing: where the permission is written down (an https address, or a file of this repository)');
    else if (!HTTPS.test(permission.record)) {
      const record = permission.record;
      if (/^[a-z][a-z0-9+.-]*:/i.test(record) || record.startsWith('/') || record.split('/').includes('..')) {
        say(`permission.record "${record}" must be an https address or the path of a file in this repository`);
      } else if (!hasFile(record)) say(`permission.record: there is no file ${record} in this repository`);
    }
    if (permission.terms !== undefined && !filled(permission.terms)) say('permission.terms is empty: say what was allowed, or leave it out');
    for (const key of Object.keys(permission)) {
      if (!['by', 'record', 'terms'].includes(key)) say(`permission.${key}: a permission has "by", "record" and "terms"`);
    }
  }
  return problems;
}

/**
 * What `npm run preview:image` writes down beside the screenshot it takes (`data/preview.json`):
 * the picture, its SHA-256, and the files of `public/` the page had loaded when it was taken.
 */
export interface PreviewRecord {
  readonly file: string;
  readonly sha256: string;
  readonly shows: readonly string[];
}

/** Whether the record is whole, and of this picture: the file the config names, as the script wrote it. */
export function isScreenshotOnRecord(record: unknown, file: string | null, sha256: string | null): record is PreviewRecord {
  const found = record as Partial<PreviewRecord> | null;
  return typeof found === 'object' && found !== null && file !== null && found.file === file && typeof found.sha256 === 'string' && found.sha256 === sha256 && Array.isArray(found.shows);
}

/**
 * Checks the link-preview picture against the record of its screenshot. A picture of the page shows
 * what the page shows: when one of those files is shown with permission, the picture is not open
 * either, and its own entry says so. `file` is the picture the config names (`public/<previewImage>`,
 * null for a site without one), `sha256` what that file is now. A site whose preview was made some
 * other way has no record, and nothing is known here about what it shows.
 *
 * A file that stands on a ground is not shown by the picture at all: the switch that takes such
 * files off the site does not reach a picture of the page, which is sent with every link to the site.
 */
export function previewProblems(record: unknown, file: string | null, sha256: string | null, entries: readonly Partial<AssetSource>[]): string[] {
  if (record === undefined || record === null) return [];
  const found = record as Partial<PreviewRecord>;
  if (typeof found !== 'object' || typeof found.file !== 'string' || typeof found.sha256 !== 'string' || !Array.isArray(found.shows) || found.shows.some((shown) => typeof shown !== 'string')) {
    return ['data/preview.json must hold { "file", "sha256", "shows": [ … ] }, as "npm run preview:image" writes it'];
  }
  if (file === null) return [`data/preview.json is the record of ${found.file}, and the config names no link-preview picture: delete the record, or name the picture (site.previewImage)`];
  if (found.file !== file) return [`data/preview.json is the record of ${found.file}, and the link-preview picture is ${file}: take it again (npm run build && npm run preview:image)`];
  if (found.sha256 !== sha256) return [`${file} is not the picture that data/preview.json is the record of: take it again (npm run build && npm run preview:image), or delete the record when the picture is made some other way`];
  const problems: string[] = [];
  const own = entries.find((entry) => entry.file === file);
  for (const shown of found.shows) {
    const entry = entries.find((candidate) => candidate.file === shown);
    if (!entry) problems.push(`${file} shows ${shown}, which has no entry in data/sources.json any more: take the picture again`);
    else if (onGround(entry)) {
      problems.push(
        `${file} shows ${shown}, which stands on a ground: the switch that takes such files off the site does not reach a picture of the page. ` +
          'Take the picture from a build with those files off ("ground: { show: false }" in src/game/build.ts), or of a page that shows none',
      );
    } else if (withPermission(entry) && own && !withPermission(own)) {
      problems.push(`${file} shows ${shown}, which is shown with permission and is not open: the picture is not open either, and its own entry needs a "permission" in place of a licence`);
    }
  }
  return problems;
}

/** A file that is a picture, by its name. */
export const PICTURE_FILE = /\.(svg|png|jpe?g|webp|gif|avif|ico|bmp|tiff?)$/i;

/**
 * Who made the pictures in `public/`. A site is written by whoever works on it, person or agent, and a
 * picture written for it has no author a visitor could be told of. So a picture is someone's work that
 * the site took from somewhere: its entry names an author who is not the site, the address the file
 * came from, and no credit line that says it was made for the site. `ours` are the names the site goes
 * by: its own, its owner's, the kit's. `screenshot` is the one picture that is the site's own: the
 * link-preview picture when it is the screenshot on record (it shows the page and draws nothing).
 * What `checkSources` says of an entry is not said again here.
 *
 * The one door: with the owner's ruling on record (`ruling`), a picture whose entry says that a model
 * made it was made for the site and taken from nowhere, and `checkSources` asks it to say so. Its
 * author is still not the site: the record names the model. Without the ruling every entry is held
 * to the rule, whatever it says of itself.
 */
export function authorshipProblems(
  files: readonly string[],
  entries: readonly Partial<AssetSource>[],
  ours: readonly string[],
  screenshot: string | null = null,
  ruling: Ruling | null = null,
): string[] {
  const problems: string[] = [];
  const names = ours.filter(filled).map((name) => name.trim());
  const named = names.map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  const madeHere = new RegExp(`\\b(drawn|made|written|created|generated|designed|painted)\\b[^.]*\\b(for|by) (this site|this project|this repository${named ? `|${named}` : ''})(?![\\w-])`, 'i');
  for (const file of files) {
    if (!PICTURE_FILE.test(file) || file === screenshot) continue;
    for (const entry of entries.filter((candidate) => candidate.file === file)) {
      const author = filled(entry.author) ? entry.author : '';
      if (names.some((name) => author.toLowerCase().includes(name.toLowerCase()))) {
        problems.push(`${file}: the author is this site (${author}): a picture in public/ is the work of someone the site can name`);
      }
      if (ruling !== null && madeByModel(entry)) continue;
      if (entry.source === 'original') problems.push(`${file}: the source is "original": a picture has the address it was taken from`);
      if (filled(entry.credit) && madeHere.test(entry.credit)) problems.push(`${file}: the credit line says the picture was made for this site ("${entry.credit}")`);
    }
  }
  // An ornament of a style sheet is no file. What its entry names in an author's place is not the site either.
  for (const entry of entries) {
    if (entry.ornament === undefined) continue;
    const author = filled(entry.author) ? entry.author : '';
    if (names.some((name) => author.toLowerCase().includes(name.toLowerCase()))) {
      problems.push(`${filled(entry.title) ? entry.title : 'an ornament'}: the author is this site (${author}): an ornament names the model that wrote it in the author's place`);
    }
  }
  return problems;
}

/**
 * The picture files of the repository that are neither in `public/` nor named by an entry: as the file
 * its picture was made from (`original`: the file as it was fetched, kept unchanged beside its record),
 * as the same picture again (`copies`: another size, another format), or as the place where its
 * permission is written down (`permission.record`: a letter kept as a scan).
 */
export function strayPictures(files: readonly string[], entries: readonly { readonly original?: unknown; readonly copies?: unknown; readonly permission?: unknown }[]): string[] {
  const kept = new Set(
    entries
      .flatMap((entry) => [entry.original, ...(Array.isArray(entry.copies) ? (entry.copies as unknown[]) : []), (entry.permission as { record?: unknown } | null | undefined)?.record])
      .filter(filled),
  );
  return files.filter((file) => PICTURE_FILE.test(file) && !file.startsWith('public/') && !kept.has(file));
}

/**
 * The entries as the page's script gets them: without the files an entry keeps outside `public/`
 * (`original`, `copies`), without the place of an ornament in a style sheet, and with no more of how
 * a model made a picture than the model's name and whether it wrote code (no prompt, no seed, no
 * weights: they are in the repository), and no more of a ground than its words and whose the file
 * is. The checks read those; nothing a visitor is shown does.
 *
 * With `ground` false (the switch of `src/game/build.ts` is off) the entries of the files on a ground
 * are left out whole: the page then knows of no such file.
 */
export function shownSources<Entry extends object>(entries: readonly Entry[], ground = true): Entry[] {
  const shown = (key: string, value: unknown): unknown => {
    if (typeof value !== 'object' || value === null) return value;
    if (key === 'ground' && !Array.isArray(value)) {
      const { words, owner } = value as { words?: unknown; owner?: unknown };
      return owner === undefined ? { words } : { words, owner };
    }
    if (key !== 'madeByModel') return value;
    const { model, code } = value as { model?: unknown; code?: unknown };
    return code === true ? { model, code } : { model };
  };
  return (ground ? entries : entries.filter((entry) => !onGround(entry))).map(
    (entry) =>
      Object.fromEntries(
        Object.entries(entry)
          .filter(([key]) => key !== 'original' && key !== 'copies' && key !== 'ornament')
          .map(([key, value]) => [key, shown(key, value)]),
      ) as Entry,
  );
}

/**
 * The cards as the page's script gets them while the files on a ground are switched off: a picture
 * of a card (`fields`: the fields of the kind `picture`) that is such a file is left out of the card,
 * which is then a card without a picture for everything that reads it: the picture slot, a card face
 * of the site's own, a filter on the field. Every other card is handed on as it is.
 */
export function withoutPictures<Card extends Readonly<Record<string, unknown>>>(cards: readonly Card[], fields: readonly string[], entries: readonly { readonly file?: unknown; readonly ground?: unknown }[]): Card[] {
  const off = new Set(entries.filter(onGround).map((entry) => entry.file));
  return cards.map((card) => {
    const gone = fields.filter((field) => typeof card[field] === 'string' && off.has(`public/art/${String(card[field])}`));
    return gone.length === 0 ? card : (Object.fromEntries(Object.entries(card).filter(([key]) => !gone.includes(key))) as Card);
  });
}

/**
 * The ornaments on record for a style sheet: for each entry that names the file, its title and the
 * selectors it names. None while the owner's ruling is not on record: the style sheet then draws
 * nothing, whatever an entry says.
 */
export function ornamentsOf(entries: readonly Partial<AssetSource>[], styleSheet: string, ruling: Ruling | null): { title: string; selectors: string[] }[] {
  if (ruling === null) return [];
  return entries.flatMap((entry) => {
    const ornament = entry.ornament as Partial<Ornament> | null | undefined;
    if (!madeByModel(entry) || typeof ornament !== 'object' || ornament === null || ornament.styleSheet !== styleSheet || !Array.isArray(ornament.selectors)) return [];
    return [{ title: entry.title ?? '(no title)', selectors: ornament.selectors.filter(filled) }];
  });
}

/**
 * The entries of a list as the credits page shows them: those with the same author, licence and credit
 * line together, in the place of the first of them, so that the line is read once and not once per
 * file. A file shown with permission stands alone: its permission is its own. The pictures a model
 * made stand together where the model, the way it made them, the credit line and the permission (the
 * owner's ruling, the same for all) are the same.
 */
export function creditGroups<
  Entry extends {
    readonly author: string;
    readonly licence?: string;
    readonly licenceUrl?: string;
    readonly licenceFile?: string;
    readonly credit?: string;
    readonly permission?: unknown;
    readonly madeByModel?: { readonly model?: unknown; readonly code?: unknown };
  },
>(entries: readonly Entry[]): Entry[][] {
  const groups = new Map<string, Entry[]>();
  for (const entry of entries) {
    const made = entry.madeByModel;
    let key = JSON.stringify([entry.author, entry.licence, entry.licenceUrl, entry.licenceFile, entry.credit]);
    if (madeByModel(entry)) key = JSON.stringify(['a model', made?.model, made?.code === true, entry.credit, entry.permission]);
    else if (withPermission(entry)) key = `alone ${groups.size}`;
    groups.set(key, [...(groups.get(key) ?? []), entry]);
  }
  return [...groups.values()];
}

/**
 * The files on a ground as the credits page shows them: those with the same author, owner, credit
 * line and ground together, in the place of the first of them, so that the ground is read once and
 * not once per file.
 */
export function groundGroups<Entry extends { readonly author: string; readonly credit?: string; readonly ground?: Ground }>(entries: readonly Entry[]): Entry[][] {
  const groups = new Map<string, Entry[]>();
  for (const entry of entries) {
    const key = JSON.stringify([entry.author, entry.ground?.owner, entry.credit, entry.ground?.words]);
    groups.set(key, [...(groups.get(key) ?? []), entry]);
  }
  return [...groups.values()];
}
