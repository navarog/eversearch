/**
 * The paper trail of every file a site ships: the entries of `data/sources.json`.
 *
 * A file is open (it names a licence of the list below, and anyone may reuse it under that licence)
 * or it is shown with permission (its owner allowed this site to show it, and nobody else may reuse
 * it). The two are kept apart everywhere: a file with a permission names no licence, stands under
 * its own heading on the credits page, and every page says that the site has such files.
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

/** One entry of `data/sources.json`. */
export interface AssetSource {
  /** Path from the repository root. Software has none. */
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
  /** The line to show wherever the asset is credited. */
  readonly credit: string;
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
 * Checks the entries of `data/sources.json`: every problem, each with its file. An entry is complete,
 * and it names an open licence or a permission, never both and never neither. `hasFile` says whether a
 * path of the repository exists (a permission may be written down in one).
 */
export function checkSources(entries: unknown, hasFile: (file: string) => boolean): string[] {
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
    if (entry.kind !== 'software' && !filled(entry.file)) say('"file" is missing');

    if (entry.permission === undefined) {
      // An open file: a licence of the list, and where its text is.
      for (const key of ['licence', 'licenceUrl']) {
        if (!filled(entry[key])) {
          say(`"${key}" is missing${key === 'licence' ? ' (a file that is not open and is shown with its owner\'s permission has "permission" in its place)' : ''}`);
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
      if (entry[key] !== undefined) say(`has a permission and "${key}": a file is open or it is shown with permission, not both`);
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
