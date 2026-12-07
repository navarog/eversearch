/**
 * What a site in one language is built from in place of the modules that only a site in more than
 * one language shows anything of (`languages` in the config; `vite.config.ts` hands these to the
 * build): the note under a card whose texts are not all the printed edition's, the line of a first
 * visit, and the words of both.
 *
 * The note is drawn while the page is in another language than the first, and the line where a
 * browser asks for another language of the site. A site in one language has neither, so its script
 * holds none of their code and none of their words, also where its `parts.tsx` names the note
 * already, as a site does that is getting ready for its second language. A stand-in imports
 * nothing: the build meets no module through it (see uncounted.ts, which does the same for the
 * count without cookies).
 *
 * Each stand-in has every name its module exports. A test holds the names (onelanguage.test.ts); a
 * new export of one of the modules gets its line here.
 *
 * Keyed by the module's file, as a path from the site's root.
 */
export const ONE_LANGUAGE: Readonly<Record<string, string>> = {
  // Never drawn in such a site: the kit has the place `note` only on a page in another language.
  'src/kit/ui/Note.tsx': `
export const TextsNote = () => null;
`,
  'src/kit/ui/FirstVisit.tsx': `
export const FirstVisit = () => null;
`,
  // The words of the two are not sent to a site that shows neither.
  'src/kit/i18n/note.ts': `
export const note = {};
`,
  'src/kit/i18n/visit.ts': `
export const visit = {};
`,
};
