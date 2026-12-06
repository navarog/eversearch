/**
 * What the page says of the count without cookies (`count` in the config), in English. A site
 * that names a count address gets these texts with the kit's others (`en.ts`), and may word each
 * anew in `texts`; a site that names none is not sent them.
 *
 * The two sentences are the ones the owner's other card searches show, letter for letter, and they
 * hold for what the count sends: read them against `src/kit/app/count.ts` before changing a word.
 * Neither promises "only" or "nothing else".
 */
export const count = {
  // The footer's line, and the first line of the question about Google Analytics.
  'count.said': 'Every visit is counted without cookies by GoatCounter, with the site you came from and your country. That count stores nothing in your browser.',
  // The same where the site names a second address, for page views.
  'count.said.views': 'Every visit is counted without cookies by GoatCounter: a page view, the site you came from, your country. That count stores nothing in your browser.',
  // The question about Google Analytics in a site whose visits are counted anyway: its heading, and
  // what follows the count's line.
  'count.consent.title': 'May Google Analytics count your visit too?',
  'count.consent': 'Nothing is sent to Google unless you agree, and you can change your mind in the footer.',
} as const;

export type CountTextKey = keyof typeof count;
