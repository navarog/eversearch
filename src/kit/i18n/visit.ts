/**
 * The line of a first visit in a site with more than one language (ui/FirstVisit.tsx), in English.
 * A site in more than one language gets these texts with the kit's others (`en.ts`) and may word
 * each anew in `texts`; a site in one language is not sent them.
 *
 * `{language}` is the language's own name. `visit.shown` and `visit.keep` are shown in the language
 * the visit began in by itself; `visit.offer` is shown in the language it offers.
 */
export const visit = {
  'visit.shown': 'Shown in {language}, the language of your browser.',
  'visit.keep': 'Keep {language}',
  'visit.offer': 'This site is also in {language}.',
} as const;

export type VisitTextKey = keyof typeof visit;
