/**
 * Card texts in other languages, loaded only when a visitor picks one.
 * A file is `{ "<card id>": { "name": "…", "text": "…" } }`; anything left
 * out stays in the first language. To add German: list 'de' in `languages`
 * of config.ts, add a `de` table to `texts`, write data/cards.de.json, and
 *
 *   export const translations = {
 *     de: () => import('../../data/cards.de.json'),
 *   };
 */
export const translations = {};
