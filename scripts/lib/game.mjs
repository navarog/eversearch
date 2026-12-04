// Loads the game's config and data for Node scripts and tests.
// Node 22.18+ runs the TypeScript files as they are (types are stripped).
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

export async function loadGame() {
  const { game } = await import(path.join(root, 'src/game/config.ts'));
  return game;
}

/** The name under which the site keeps the visitor's answer about visit counting (src/kit/core/storage.ts). */
export async function consentKey(game) {
  const { siteKey } = await import(path.join(root, 'src/kit/core/storage.ts'));
  return siteKey(game, 'consent');
}

export function readJson(relative) {
  return JSON.parse(readFileSync(path.join(root, relative), 'utf8'));
}

export function hasFile(relative) {
  return existsSync(path.join(root, relative));
}

/** The cards as they are on disk (not yet checked). */
export function loadCards() {
  return readJson('data/cards.json').cards;
}

export async function loadCore() {
  const at = (name) => path.join(root, 'src/kit/core', name);
  const [validate, schema, slugs, text, view, url, search, pages, i18n, sources] = await Promise.all([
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
  ]);
  return { ...validate, ...schema, ...slugs, ...text, ...view, ...url, ...search, ...pages, ...i18n, ...sources };
}
