/** A tiny game for the kit's own unit tests. It has one field of every kind. */
import { defineGame, field, type AnyCard, type AnyGame, type CardOf } from './define.ts';

const fields = {
  id: field.id(),
  name: field.text({ search: 4 }),
  kind: field.oneOf(['tool', 'toy', 'treat']),
  size: field.number({ optional: true, min: 0, max: 9 }),
  tags: field.manyOf(['red', 'round', 'loud', 'soft']),
  text: field.text({ search: 2, icons: true }),
  note: field.text({ optional: true }),
  rare: field.flag(),
  picture: field.picture(),
};

export type FixtureCard = CardOf<typeof fields>;

const config = defineGame({
  site: {
    name: 'Fixture Search',
    game: 'Fixture',
    publisher: 'Nobody',
    description: 'A game for tests.',
    origin: 'https://example.org',
    basePath: '/fixture/',
    sourceUrl: 'https://example.org/source',
    licence: { name: 'MIT', url: 'https://example.org/licence' },
    otherSites: [],
    themeColor: { light: '#ffffff', dark: '#000000' },
  },
  languages: ['en'],
  fields,
  filters: [
    { id: 'kind', kind: 'chips', field: 'kind', select: 'many' },
    { id: 'tag', kind: 'chips', field: 'tags', select: 'many', match: 'all' },
    { id: 'only', kind: 'chips', field: 'kind', select: 'one' },
    { id: 'size', kind: 'range', field: 'size' },
    { id: 'rare', kind: 'toggle', field: 'rare' },
  ],
  sorts: [
    { id: 'name', by: [{ field: 'name' }] },
    { id: 'size', by: [{ field: 'size', dir: 'desc' }, { field: 'name' }] },
    { id: 'kind', by: [{ field: 'kind' }, { field: 'name' }] },
  ],
  icons: { coin: { alt: 'coin' }, star: { alt: 'star' } },
  grid: { minCardWidth: 260, cardHeight: 300 },
  texts: {
    en: {
      'filter.kind': 'Kind',
      'filter.tag': 'Tags',
      'filter.only': 'Only',
      'filter.size': 'Size',
      'filter.rare': 'Rare only',
      'sort.name': 'Name',
      'sort.size': 'Size',
      'sort.kind': 'Kind',
      'value.kind.tool': 'Tool',
      'value.kind.toy': 'Toy',
      'value.kind.treat': 'Treat',
      'value.tags.red': 'Red',
      'value.tags.round': 'Round',
      'value.tags.loud': 'Loud',
      'value.tags.soft': 'Soft',
    },
  },
  offline: true,
  analytics: null,
  e2e: {
    search: { query: 'hammer', id: 'f1' },
    typo: { query: 'hamer', id: 'f1' },
    nonsense: 'qqqq',
    filter: { id: 'kind', value: 'toy' },
    iconCard: 'f1',
  },
});

export const fixtureGame: AnyGame = config;

/**
 * The same game with its kinds as sections: tools (3 cards), toys (3, the default) and treats (1,
 * with two sort orders of its own). The two filters on the kind stay declared; inside a section
 * they cannot narrow anything.
 */
export const sectionedGame: AnyGame = {
  ...fixtureGame,
  sections: { id: 'shelf', field: 'kind', default: 'toy', sorts: { treat: ['size', 'name'] } },
};

const cards: FixtureCard[] = [
  { id: 'f1', name: 'Hammer', kind: 'tool', size: 5, tags: ['loud'], text: 'Pay 1 [coin] to hit a nail.' },
  { id: 'f2', name: 'Rubber Ball', kind: 'toy', size: 2, tags: ['red', 'round', 'soft'], text: 'Bounces. Gain 1 [star].', rare: true },
  { id: 'f3', name: 'Crème Brûlée', kind: 'treat', size: 1, tags: ['round', 'soft'], text: 'A sweet treat worth 2 [star].' },
  { id: 'f4', name: 'Drum', kind: 'toy', size: 6, tags: ['round', 'loud', 'red'], text: 'Every drummer gains 1 [coin].', note: 'Loud.' },
  { id: 'f5', name: 'Whistle', kind: 'toy', tags: ['loud'], text: 'No size at all.' },
  { id: 'f6', name: 'Screwdriver', kind: 'tool', size: 3, tags: [], text: 'Turns screws; the hammerhead is no help.', picture: 'screwdriver.svg' },
  { id: 'f7', name: 'Ball Bearing', kind: 'tool', size: 0, tags: ['round'], text: 'Rolls under the bench.' },
];

/**
 * The same game in three languages. The two beside English are made up (their codes are of the
 * range kept for private use): a visit may begin in `qaa` where the browser asks for it, and `qab`
 * is written from right to left.
 */
export const spokenGame: AnyGame = {
  ...config,
  languages: ['en', 'qaa', 'qab'],
  languageSettings: { qaa: { fromBrowser: true }, qab: { dir: 'rtl' } },
  texts: {
    en: { ...config.texts.en, 'language.qaa': 'Longish', 'language.qab': 'Rightish' },
    qaa: { 'language.qaa': 'Longishaeno', 'filter.kind': 'Kindaeno' },
    qab: { 'language.qab': 'تثق' },
  },
};

export const fixtureCards: readonly AnyCard[] = cards;
