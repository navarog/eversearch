// Loads the game's config and data for Node scripts and tests.
// Node 22.18+ runs the TypeScript files as they are (types are stripped).
import { readFileSync, existsSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

/**
 * The game: `game` of src/game/config.ts, with the settings that only the build and the workflow read
 * when the site keeps them in src/game/build.ts (`deploy`, `robots`), where the page does not get them.
 */
export async function loadGame() {
  const { game } = await import(path.join(root, 'src/game/config.ts'));
  const { withBuild } = await import(path.join(root, 'src/kit/core/define.ts'));
  return withBuild(game, await loadBuild());
}

/** `build` of src/game/build.ts; undefined for a site without that file. */
export async function loadBuild() {
  const file = path.join(root, 'src/game/build.ts');
  if (!existsSync(file)) return undefined;
  return (await import(file)).build;
}

/** The name under which the site keeps the visitor's answer about Google Analytics (src/kit/core/storage.ts). */
export async function consentKey(game) {
  const { siteKey } = await import(path.join(root, 'src/kit/core/storage.ts'));
  return siteKey(game, 'consent');
}

/**
 * Whether an address is one a visit could be counted at: Google's hosts, GoatCounter's, and the
 * hosts of the site's own count addresses (`count` in the config). A tool of the kit that opens
 * the built site in a browser cuts these off (`context.route(countsVisits(game), …)`): nothing it
 * does is a visit.
 */
export function countsVisits(game) {
  const own = [game.count?.visits, game.count?.views].flatMap((address) => {
    try {
      return typeof address === 'string' && address !== '' ? [new URL(address).hostname] : [];
    } catch {
      return [];
    }
  });
  const known = /(^|\.)(google-analytics\.com|googletagmanager\.com|analytics\.google\.com|goatcounter\.com)$|^gc\.zgo\.at$/;
  return (url) => known.test(url.hostname) || own.includes(url.hostname);
}

export function readJson(relative) {
  return JSON.parse(readFileSync(path.join(root, relative), 'utf8'));
}

export function hasFile(relative) {
  return existsSync(path.join(root, relative));
}

/** The kit's files in this site, as kit.json lists them; none in the kit's own repository, which has no kit.json. */
export function kitFiles() {
  return hasFile('kit.json') ? Object.keys(readJson('kit.json').files ?? {}) : [];
}

/** The text of a file of the repository; null when there is no such file. */
export function textOf(relative) {
  const file = path.join(root, relative);
  return existsSync(file) && statSync(file).isFile() ? readFileSync(file, 'utf8') : null;
}

/** The cards as they are on disk (not yet checked). */
export function loadCards() {
  return readJson('data/cards.json').cards;
}

export async function loadCore() {
  const at = (name) => path.join(root, 'src/kit/core', name);
  const [define, validate, schema, slugs, text, view, url, search, pages, i18n, sources, drawings, uses] = await Promise.all([
    import(at('define.ts')),
    import(at('validate.ts')),
    import(at('schema.ts')),
    import(at('slugs.ts')),
    import(at('text.ts')),
    import(at('view.ts')),
    import(at('url.ts')),
    import(at('search.ts')),
    import(at('pages.ts')),
    import(at('i18n.ts')),
    import(at('sources.ts')),
    import(at('drawings.ts')),
    import(at('uses.ts')),
  ]);
  return { ...define, ...validate, ...schema, ...slugs, ...text, ...view, ...url, ...search, ...pages, ...i18n, ...sources, ...drawings, ...uses };
}
