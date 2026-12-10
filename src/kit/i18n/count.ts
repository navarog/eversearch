/**
 * What the page says of the count without cookies (`count` in the config), in English. A site
 * that names a count address gets these texts with the kit's others (`en.ts`), and may word each
 * anew in `texts`; a site that names none is not sent them.
 *
 * The first two sentences are the ones the owner's other card searches show, letter for letter, and
 * they hold for what the count sends: read them against `src/kit/app/count.ts` before changing a
 * word. No sentence here promises "only" or "nothing else".
 *
 * The two that follow are for a site that hands the count a list of what is used (`count.uses`),
 * and for no other: they name what such a site sends besides the visit, by the kinds of thing a
 * name of use can stand for. A name of use is one of `src/kit/core/uses.ts`; a test sends every
 * one of them and reads these sentences against what was sent, so a new kind of name gets its word
 * here. "Never what you type" is held by tests too: nothing typed is in any request.
 */
export const count = {
  // The footer's line, and the first line of the question about Google Analytics.
  'count.said': 'Every visit is counted without cookies by GoatCounter, with the site you came from and your country. That count stores nothing in your browser.',
  // The same where the site names a second address, for page views.
  'count.said.views': 'Every visit is counted without cookies by GoatCounter: a page view, the site you came from, your country. That count stores nothing in your browser.',
  // The same two where the site counts what is used as well: each kind of name has its word. A page
  // that showed no card or failed is told with the pages; where a page view is counted anyway, the
  // sentence names it once.
  'count.said.uses':
    'Every visit is counted without cookies by GoatCounter: the site you came from, your country, your search, filters, sorting, buttons, links, pages, cards and language, never what you type. It stores nothing in your browser.',
  'count.said.views.uses':
    'Every visit is counted without cookies by GoatCounter: a page view, the site you came from, your country, your search, filters, sorting, buttons, links, cards and language, never what you type. It stores nothing in your browser.',
  // The question about Google Analytics in a site whose visits are counted anyway: its heading, and
  // what follows the count's line.
  'count.consent.title': 'May Google Analytics count your visit too?',
  'count.consent': 'Nothing is sent to Google unless you agree, and you can change your mind in the footer.',
} as const;

export type CountTextKey = keyof typeof count;
