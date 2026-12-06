// Which files belong to the kit, and the manifest that guards them in a site.
//
// A site made from the kit carries a copy of these files and `kit.json`, the
// list of their hashes with the kit's version. A site never edits them: a fix
// is made once, in the kit, and reaches each site through `npm run kit:update`.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';

/** Folders that are the kit's entirely: a site adds nothing here. */
export const KIT_FOLDERS = ['src/kit'];
/** Folders the kit shares with the site: the kit owns the files it ships, the site may add its own. */
export const SHARED_FOLDERS = ['scripts', 'test', 'e2e'];
/** Single files of the kit. */
export const KIT_FILES = [
  'index.html',
  'vite.config.ts',
  'tsconfig.json',
  'playwright.config.ts',
  '.oxlintrc.json',
  'docs/KIT.md',
];
/**
 * Files that were the kit's in an older version and are the site's own from now on, each with the kit's
 * starting copy of it. `kit:update` does not delete such a file: a site that never touched it gets the
 * starting copy of the newer kit, once; any other site keeps what it has.
 */
export const HANDED_OVER = {
  '.github/workflows/site.yml': 'template/.github/workflows/site.yml',
};
/** Files that exist in the kit's own repository only. */
export const KIT_ONLY = [
  'scripts/new-site.mjs',
  'scripts/new-site.test.mjs',
  'scripts/demo-settings.mjs',
  'test/demo.test.mjs',
  'test/changelog.test.mjs',
  'test/count-sender.test.mjs',
  'test/count-sender.reference.mjs',
  'e2e/demo.spec.ts',
];
/** npm scripts that exist in the kit's own repository only. */
export const KIT_ONLY_SCRIPTS = ['new-site', 'test:new-site', 'bench:search', 'bench:grid'];

export const MANIFEST = 'kit.json';

function walk(root, folder) {
  const found = [];
  const dir = path.join(root, folder);
  if (!existsSync(dir)) return found;
  for (const name of readdirSync(dir).sort()) {
    const relative = `${folder}/${name}`;
    if (statSync(path.join(root, relative)).isDirectory()) found.push(...walk(root, relative));
    else found.push(relative);
  }
  return found;
}

/** The kit's files, as they are in the kit's own repository at `kitRoot`. */
export function kitFiles(kitRoot) {
  const files = [...KIT_FOLDERS, ...SHARED_FOLDERS].flatMap((folder) => walk(kitRoot, folder));
  for (const file of KIT_FILES) if (existsSync(path.join(kitRoot, file))) files.push(file);
  return files.filter((file) => !KIT_ONLY.includes(file)).sort();
}

/**
 * The hash of a file as the manifest records it. Line endings do not count:
 * git on Windows may check text files out with CRLF, and that is not an edit.
 * (Every kit file is text. A file with a NUL byte is hashed as it is.)
 */
export function hashFile(file) {
  const bytes = readFileSync(file);
  const content = bytes.includes(0) ? bytes : bytes.toString('utf8').replace(/\r\n/g, '\n');
  return createHash('sha256').update(content).digest('hex');
}

/** The manifest for the kit at `kitRoot`: version and the hash of every kit file. */
export function buildManifest(kitRoot) {
  const { version } = JSON.parse(readFileSync(path.join(kitRoot, 'package.json'), 'utf8'));
  const files = {};
  for (const file of kitFiles(kitRoot)) files[file] = hashFile(path.join(kitRoot, file));
  return { kit: 'cardsearch-kit', version, files };
}

export function readManifest(siteRoot) {
  const file = path.join(siteRoot, MANIFEST);
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null;
}

/** What a site changed in the kit's files: a list of plain sentences, empty when nothing. */
export function checkSite(siteRoot, manifest = readManifest(siteRoot)) {
  if (!manifest) return [`${MANIFEST} is missing: this folder was not made by "npm run new-site"`];
  const problems = [];
  for (const [file, hash] of Object.entries(manifest.files)) {
    const full = path.join(siteRoot, file);
    if (!existsSync(full)) problems.push(`${file}: deleted (it belongs to the kit)`);
    else if (hashFile(full) !== hash) problems.push(`${file}: edited (it belongs to the kit)`);
  }
  for (const folder of KIT_FOLDERS) {
    for (const file of walk(siteRoot, folder)) {
      if (!(file in manifest.files)) problems.push(`${file}: added inside ${folder}/, which belongs to the kit`);
    }
  }
  return problems;
}

/**
 * The package.json of a site, from the kit's: the same scripts and
 * dependencies, without what only the kit's own repository needs.
 */
export function sitePackage(kitPackage, { name, version = '0.1.0' }) {
  const scripts = {};
  for (const [key, command] of Object.entries(kitPackage.scripts)) {
    if (KIT_ONLY_SCRIPTS.includes(key)) continue;
    scripts[key] = KIT_ONLY_SCRIPTS.reduce((text, only) => text.replace(` && npm run ${only}`, ''), command);
  }
  // Where the kit's own code is kept says nothing about where the site's is.
  const { repository: _repository, homepage: _homepage, bugs: _bugs, ...rest } = kitPackage;
  return { ...rest, name, version, scripts };
}

/**
 * The address of the kit's repository, when its package.json names one (`repository`), as a plain
 * https address. A kit without one is not public, and nothing should link to it.
 */
export function kitAddress(kitPackage) {
  const named = typeof kitPackage.repository === 'string' ? kitPackage.repository : kitPackage.repository?.url;
  if (!named) return null;
  const address = named
    .replace(/^git\+/, '')
    .replace(/^github:/, 'https://github.com/')
    .replace(/^git@github\.com:/, 'https://github.com/')
    .replace(/\.git$/, '')
    .replace(/\/$/, '');
  if (!/^https:\/\/[^\s/]+\/\S+$/.test(address)) throw new Error(`package.json: "repository" is "${named}", which is not an https address`);
  return address;
}
