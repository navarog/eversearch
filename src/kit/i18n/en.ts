/**
 * Every text the kit shows, in English. A game may replace any of them, and
 * adds its own labels, in `texts` of its config. A new language is a table
 * with the same keys; a missing key falls back to this one.
 */
export const en = {
  'site.skip': 'Skip to the cards',

  'search.label': 'Search the cards',
  'search.placeholder.one': 'Search {count} card',
  'search.placeholder.other': 'Search {count} cards',
  'search.clear': 'Clear the search',

  'sections.label': 'Lists',

  'filters.button': 'Filters',
  'filters.region': 'Filters',
  'filters.on.one': '{count} filter on',
  'filters.on.other': '{count} filters on',
  'filters.clear': 'Clear all',
  'filters.pickOne': 'pick one',
  'group.chosen.one': '{count} chosen',
  'group.chosen.other': '{count} chosen',
  'range.lowest': '{label}, lowest',
  'range.highest': '{label}, highest',
  'range.any': 'any',
  'range.span': '{low} to {high}',

  'results.count.one': '{count} card',
  'results.count.other': '{count} cards',
  'results.of': 'of {total}',
  'results.list': 'Cards',
  'sort.label': 'Sort by',
  'sort.relevance': 'Best match',

  'empty.title': 'No card matches',
  'empty.hint': 'Check the spelling, or take a filter away.',
  'empty.clear': 'Clear search and filters',

  'dialog.close': 'Close',
  'dialog.previous': 'Previous card',
  'dialog.next': 'Next card',
  'dialog.position': '{index} of {count}',
  'dialog.copy': 'Copy link',
  'dialog.copied': 'Link copied',
  'card.picture': 'Picture: {credit}',
  'card.picture.permission': 'Shown with permission, not open.',
  'card.number': 'Card {id}',

  'notFound.title': 'Nothing at this address',
  'notFound.card': 'There is no card at this address. It may have been renamed.',
  'notFound.back': 'Show all cards',

  'credits.title': 'Credits',
  'credits.back': 'Back to the cards',
  'credits.intro': 'Everything on this site that was not written for it, and where it comes from.',
  'credits.kind.art': 'Pictures',
  'credits.kind.icon': 'Icons',
  'credits.kind.font': 'Fonts',
  'credits.kind.site': 'Site pictures',
  'credits.kind.sound': 'Sounds',
  'credits.kind.software': 'Software',
  'credits.by': 'by {author}',
  'credits.source': 'Source',
  'credits.original': 'made for this site',
  'credits.licenceText': 'text',
  'credits.open': 'Under an open licence',
  'credits.permission.title': 'Shown with permission, not open',
  'credits.permission.intro': 'The owners of these files allowed this site to show them. That is no licence: nobody else may copy or reuse them.',
  'credits.permission.by': 'Shown with the permission of {by}',
  'credits.permission.record': 'Where the permission is written down',
  'credits.permission.file': '{file}, a file in the repository of this site',
  'credits.description': 'Pictures, icons, fonts and software used by {site}, with their authors and licences.',

  'page.noScript': 'The card search needs JavaScript. Each card also has a page of its own, listed in the sitemap.',

  'footer.notice':
    'This is an unofficial fan site. It is not affiliated with or endorsed by {publisher}. {game}, its names, texts and art belong to {publisher}.',
  'footer.permission':
    'Some files on this site are shown with the permission of their owners and are not open: they may not be copied or reused. The credits name them.',
  'footer.otherSites': 'More card searches',
  'footer.source': 'Source code',
  'footer.licence': 'Code licence: {name}',
  'footer.credits': 'Credits',
  'footer.privacy': 'Privacy choices',
  'footer.language': 'Language',

  'theme.label': 'Theme',
  'theme.system': 'Auto',
  'theme.light': 'Light',
  'theme.dark': 'Dark',

  'consent.title': 'Visit counting',
  'consent.text':
    'May this site count visits with Google Analytics? Nothing is sent to Google unless you agree, and you can change your mind in the footer.',
  'consent.yes': 'Agree',
  'consent.no': 'No thanks',

  'language.en': 'English',
} as const;

export type KitTextKey = keyof typeof en;
