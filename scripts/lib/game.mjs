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

/**
 * Whether an address is on another host than this machine's. A tool of the kit that opens the built
 * site in a browser stops every such request before it leaves the browser
 * (`context.route(anotherHost, (route) => route.abort())`), as the browser tests do. A site asks no
 * other host for anything (rule 6), and whatever a page holds beside the kit's own count (a part of
 * the site's own), nothing a tool does is a visit at a counter.
 */
export const anotherHost = (url) => /^(https?|wss?):$/.test(url.protocol) && !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname);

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
