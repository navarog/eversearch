/**
 * What a site without a count address is built from in place of the count's three modules
 * (`count` in the config; `vite.config.ts` hands these to the build).
 *
 * The code of the count stands behind a constant of the build (`KIT_COUNT`), so none of it is in
 * the script of a site that names no address. That alone does not make the script the same as
 * before the kit had the setting: the modules are still read, each brings its own imports, and a
 * bundler lays the modules of a script out in the order it meets them. One site was built with
 * the same code in another order, and so with other bytes in every file. A stand-in imports
 * nothing: the build of a site without an address meets the same modules in the same order as
 * before, and its `dist/` is the same files, byte for byte.
 *
 * Each stand-in has every name its module exports, and does what the module does where nothing
 * is counted: it sends nothing and says nothing. A part of the site's own that calls `countEvent`
 * is built in both sites, and counts in the one with an address and a list of what is used. A test
 * holds the names and what they answer (uncounted.test.ts); a new export of one of the modules gets
 * its line here.
 *
 * Keyed by the module's file, as a path from the site's root.
 */
export const UNCOUNTED: Readonly<Record<string, string>> = {
  'src/kit/app/count.ts': `
export const PAGE_KINDS = { grid: 'list', card: 'card', credits: 'credits', notFound: 'notfound' };
export const countName = (game) => {
  const folder = game.site.basePath.split('/')[1];
  if (folder) return folder;
  try {
    return new URL(game.site.origin).hostname;
  } catch {
    return '';
  }
};
export const counting = () => ({ visits: false, views: false });
export const countingUses = () => false;
export const countSaid = () => null;
export const countView = () => {};
export const countUses = () => {};
export const countEvent = () => {};
export const countTyped = () => {};
export const countList = () => {};
export const countDrawn = () => {};
export const countVisit = () => {};
`,
  // The sentences about a count are not sent to a site that has none.
  'src/kit/i18n/count.ts': `
export const count = {};
`,
  // Neither is drawn in such a site: the footer has no line, and the question keeps its own words.
  'src/kit/ui/Count.tsx': `
export const told = () => ({});
export const CountLine = () => null;
export const QuestionWords = () => null;
`,
};
