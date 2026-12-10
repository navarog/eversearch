#!/usr/bin/env node
// The site in more than one language, tried in a copy.
//
//   npm run test:languages              # the copy, built, and the browser tests of a second language in it
//   npm run test:languages -- --keep    # the same, and the copy is left where it is: its folder is named
//   npm run test:languages -- --build   # the copy, built, and no test: to look at it (`npm run preview` there)
//
// The site ships in one language, and no visitor can reach another (test/languages.test.mjs and
// e2e/second-language.spec.ts hold that). What a second language brings is built all the same: the
// choice of languages in the header, the line of a first visit, the note under a card whose texts are
// not all the printed edition's with its button for a correction, and the site's own parts in the
// language shown. None of it can be tried on the site as it ships, so it is tried here: this script
// copies the repository into a folder of its own, gives the copy two made-up languages, builds it,
// and runs the browser tests there that a site in one language skips: the kit's (e2e/languages.spec.ts,
// and what the count is told, e2e/count.spec.ts) and the site's own (e2e/second-language.spec.ts).
//
// The languages are made up, and none is a language: each is the site's English put through a rule,
// under a code of the range kept for private use (`qaa` to `qtz`), which names no language.
//
//   qaa  every word longer, written from left to right; the names of the three games stay as they
//        are. A visit begins in it by itself where the browser asks for it.
//   qab  the words in Arabic letters, written from right to left. It is offered on a first visit.
//
// No real language's words are here: a translation that nobody has read is no fixture. The card texts
// of the copy say what each is from, in three words: `printed` (the config's word for the printed
// edition), `machine` and `players`. Of six entries in a row the first has its name from the printed
// card and its text from a machine, the fourth its name from players and its text from a machine,
// the second and the fifth are printed throughout, and the third and the sixth are not in the
// language. The copy counts its visits and its page views at made-up addresses: no test asks a
// counter, and a browser of the suite stops every request to another host before it leaves.
//
// Nothing of this is in what the site ships: the rules and the words are in this file, which no
// file of `src/` reads, and they are written into the copy alone.
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/**
 * The made-up languages, by their code: what the copy's config says of each. Each names a tag that
 * browsers know for its numbers and its days, so that a number or a day of the site's own that is
 * not written the language's way shows: `1’234` and `3. Dezember 2026` in the one, other digits
 * and a month from the right in the other. The words around them stay made up.
 */
export const MADE_UP = { qaa: "{ fromBrowser: true, locale: 'de-CH' }", qab: "{ dir: 'rtl', locale: 'ar-EG' }" };
/** The words of the copy's card texts for what a text is from, beside the config's word for the printed edition. */
export const SOURCES = { machine: 'machine translation', players: "players' wording" };
/** The addresses the copy counts its visits and its page views at: made up, as `example` is no one's. */
export const COUNTED_AT = 'https://eversearch.counter.example/count';
export const VIEWED_AT = 'https://views.counter.example/count';

/** What a text keeps as it is: {places}, [icons], [links](and their addresses), line breaks. */
const KEPT = /(\{\w+\}|\[[^\]]*\]\([^)]*\)|\[[^\]]*\]|\n)/;
const LETTERS = 'abcdefghijklmnopqrstuvwxyz';
const ARABIC = 'ابتثجحخدذرزسشصضطظعغفقكلمنه';
const letters = (word, to) => [...word.toLowerCase()].map((letter) => to[LETTERS.indexOf(letter)] ?? letter).join('');
const words = (text, word) =>
  text
    .split(KEPT)
    .map((part, at) => (at % 2 === 1 ? part : part.replace(/[A-Za-z]+/g, word)))
    .join('');
/** The rule of each language: what it makes of an English text. */
export const RULES = {
  qaa: (text) => words(text, (word) => (word.length < 3 ? word : `${word}a${word.slice(-2)}eno`)),
  qab: (text) => words(text, (word) => letters(word, ARABIC)),
};

/** The file the copy's config reads its tables from: the rules above, as TypeScript of the copy's own. */
const MADE_UP_TS = `/** Made-up languages, written into this copy by test/languages-copy.mjs. No real language is here, and the site ships none of this. */
import { count } from '../kit/i18n/count.ts';
import { en as kit } from '../kit/i18n/en.ts';
import { note } from '../kit/i18n/note.ts';
import { visit } from '../kit/i18n/visit.ts';

type Table = Readonly<Record<string, string>>;

const KEPT = ${KEPT.toString()};
const LETTERS = '${LETTERS}';
const ARABIC = '${ARABIC}';
const letters = (word: string, to: string) => [...word.toLowerCase()].map((letter) => to[LETTERS.indexOf(letter)] ?? letter).join('');
const words = (text: string, word: (one: string) => string) =>
  text
    .split(KEPT)
    .map((part, at) => (at % 2 === 1 ? part : part.replace(/[A-Za-z]+/g, word)))
    .join('');

export const RULES: Readonly<Record<string, (text: string) => string>> = {
  qaa: (text) => words(text, (word) => (word.length < 3 ? word : word + 'a' + word.slice(-2) + 'eno')),
  qab: (text) => words(text, (word) => letters(word, ARABIC)),
};

/** What each language calls itself, and what English calls it. */
const NAMES: Readonly<Record<string, readonly [own: string, english: string]>> = {
  qaa: [RULES.qaa!('Longish'), 'Longish (made up)'],
  qab: [RULES.qab!('Rightish'), 'Rightish (made up)'],
};

/** The site's texts with the made-up languages beside them: each table is the English one, the kit's texts among it, put through the language's rule. */
export function withMadeUp(texts: { readonly en: Table }): Record<string, Table> {
  const english: Record<string, string> = { ...texts.en, 'language.en': 'English', ${Object.entries(SOURCES)
    .map(([word, says]) => `'note.from.${word}': ${JSON.stringify(says)}`)
    .join(', ')} };
  const tables: Record<string, Table> = {};
  for (const [code, rule] of Object.entries(RULES)) {
    const table: Record<string, string> = {};
    for (const [key, text] of Object.entries({ ...kit, ...count, ...note, ...visit, ...english })) table[key] = rule(text);
    for (const other of ['en', ...Object.keys(RULES)]) table['language.' + other] = other === 'en' ? 'English' : NAMES[other]![0];
    // The names of the three games are names, and a language written in Latin letters keeps them: the
    // strip of the games in the header's row has room for names about as long as these.
    if (code === 'qaa') for (const key of Object.keys(english)) if (key.startsWith('value.game.')) table[key] = english[key]!;
    english['language.' + code] = NAMES[code]![1];
    tables[code] = table;
  }
  return { en: english, ...tables };
}
`;

function replace(folder, file, from, to) {
  const at = path.join(folder, file);
  const text = readFileSync(at, 'utf8');
  if (text.split(from).length !== 2) throw new Error(`test/languages-copy.mjs: ${file} does not have this once, as the copy needs it:\n${from}`);
  writeFileSync(at, text.replace(from, () => to));
}

/** The card texts of one language: `{ "<id>": { "name": …, "text": …, "$from": { … } } }` for two entries in three. */
export function cardTexts(cards, rule) {
  const file = {};
  cards.forEach((card, at) => {
    if (at % 3 === 2) return;
    const own = { name: rule(card.name) };
    const from = { name: at % 6 === 3 ? 'players' : 'printed' };
    for (const field of ['text', 'foil', 'note']) {
      if (card[field] === undefined) continue;
      own[field] = rule(card[field]);
      from[field] = at % 3 === 0 ? 'machine' : 'printed';
    }
    file[card.id] = { ...own, $from: from };
  });
  return file;
}

/** Writes the copy into `folder`: the repository's files, then the made-up languages. */
export function copyWithLanguages(folder) {
  const left = new Set(['node_modules', 'dist', '.git', 'test-results', 'playwright-report', 'visual-report']);
  cpSync(root, folder, { recursive: true, filter: (from) => !left.has(path.relative(root, from).split(path.sep)[0]) });
  symlinkSync(path.join(root, 'node_modules'), path.join(folder, 'node_modules'), 'dir');
  writeFileSync(path.join(folder, 'src/game/madeup.ts'), MADE_UP_TS);
  replace(folder, 'src/game/config.ts', "import { placeHeight } from './place.ts';\n", "import { withMadeUp } from './madeup.ts';\nimport { placeHeight } from './place.ts';\n");
  replace(
    folder,
    'src/game/config.ts',
    "  languages: ['en'],\n",
    `  languages: ['en', ${Object.keys(MADE_UP).map((code) => `'${code}'`).join(', ')}],\n  languageSettings: { ${Object.entries(MADE_UP).map(([code, settings]) => `${code}: ${settings}`).join(', ')} },\n`,
  );
  replace(folder, 'src/game/config.ts', '  texts: {\n    en: {\n', '  texts: withMadeUp({\n    en: {\n');
  replace(folder, 'src/game/config.ts', "      'es.foot.takedown': TAKE_DOWN,\n    },\n  },\n", "      'es.foot.takedown': TAKE_DOWN,\n    },\n  }),\n");
  // The copy keeps the site's list of what the count is told of use: the tests of the count walk the
  // choice of languages and the note under a card there, whose names no control of a site in one
  // language can send.
  const counted = /  count: \{ visits: '(https:\/\/[^']+\/count)', views: '(https:\/\/[^']+\/count)', uses: USES \},\n/.exec(readFileSync(path.join(folder, 'src/game/config.ts'), 'utf8'));
  if (!counted) throw new Error('test/languages-copy.mjs: src/game/config.ts names no count addresses in the form the copy changes');
  replace(folder, 'src/game/config.ts', counted[0], `  count: { visits: '${COUNTED_AT}', views: '${VIEWED_AT}', uses: USES },\n`);
  const cards = JSON.parse(readFileSync(path.join(folder, 'data/cards.json'), 'utf8')).cards;
  for (const [code, rule] of Object.entries(RULES)) writeFileSync(path.join(folder, `data/cards.${code}.json`), `${JSON.stringify(cardTexts(cards, rule), null, 2)}\n`);
  replace(
    folder,
    'src/game/data.ts',
    'export const translations = {};',
    `export const translations = {\n${Object.keys(RULES)
      .map((code) => `  ${code}: () => import('../../data/cards.${code}.json'),\n`)
      .join('')}};`,
  );
}

/**
 * The tests a copy with these languages may skip, each for what the site does not have: Google
 * Analytics and its question, lists that are never looked through together, sixty languages, a
 * language that is only partly there, a site that names no repository for corrections, what is
 * tried once on the phone or once with a mouse, and the site's own tests of the build as it ships.
 */
export const MAY_SKIP =
  /Google Analytics|\bthe answer\b|the question|a tag that|sections|sixty languages|partly|names no repository for corrections|\[desktop\].*(by touch|320 px screen)|\[phone\].*by keyboard and mouse|as it ships/;

function run(folder, command, args, env = {}) {
  const done = spawnSync(command, args, { cwd: folder, encoding: 'utf8', env: { ...process.env, ...env }, maxBuffer: 256 * 1024 * 1024 });
  return { code: done.status, said: `${done.stdout}${done.stderr}` };
}

function main() {
  const asked = process.argv.slice(2);
  const keep = asked.includes('--keep') || asked.includes('--build');
  const more = asked.filter((word) => word !== '--keep' && word !== '--build');
  const folder = mkdtempSync(path.join(tmpdir(), 'eversearch-languages-'));
  let failed = true;
  try {
    copyWithLanguages(folder);
    const built = run(folder, 'npm', ['run', 'build']);
    if (built.code !== 0) throw new Error(`the copy does not build:\n${built.said.slice(-6000)}`);
    if (!existsSync(path.join(folder, 'dist/index.html'))) throw new Error('the copy was built and has no dist/index.html');
    if (asked.includes('--build')) {
      failed = false;
      return;
    }
    const specs = more.length > 0 ? more : ['e2e/languages.spec.ts', 'e2e/second-language.spec.ts', 'e2e/count.spec.ts'];
    const tested = run(folder, 'npx', ['playwright', 'test', ...specs, '--reporter=list']);
    process.stdout.write(tested.said);
    if (tested.code !== 0) throw new Error('a browser test of the copy failed');
    if (!/\b\d+ passed\b/.test(tested.said) || /\b\d+ (failed|flaky)\b/.test(tested.said)) throw new Error('the browser tests of the copy did not all pass');
    // A test that was skipped though the copy has what it needs would hold nothing.
    const skipped = tested.said.split('\n').filter((line) => /^\s+-\s/.test(line) && !MAY_SKIP.test(line));
    if (skipped.length > 0) throw new Error(`skipped in the copy, though it has two languages:\n${skipped.join('\n')}`);
    failed = false;
  } finally {
    if (keep || failed) console.log(`the copy is in ${folder}${failed ? ' (left there, as something failed)' : ''}`);
    else rmSync(folder, { recursive: true, force: true });
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
}
