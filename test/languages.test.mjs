// The languages of the site. It ships in one, English, and has what a second one takes: the kit's note
// under a card with its button for a correction, the form that button opens, and its own parts in the
// language the kit shows. These tests hold the site to one language until a change adds one with all
// that README.md ("A second language") asks for, hold the form to what the button sends, and hold the
// site's own parts to the table of texts. e2e/second-language.spec.ts looks at the built site in a
// browser; the site in two made-up languages is built and tried in a copy (test/languages-copy.mjs).
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { loadCards, loadGame, root } from '../scripts/lib/game.mjs';
import { SAY_SO } from '../src/game/config.ts';
import { fetchedDay } from '../src/game/fetched.ts';
import { translations } from '../src/game/data.ts';
import { KIND_WORDS } from '../src/game/frame/forest.ts';
import { apart, byCount, linkWords, ofPage, ofRecord, translatorOf, wordsOf, written } from '../src/game/speak.ts';
import { correctionAddress } from '../src/kit/core/note.ts';
import { note as noteWords } from '../src/kit/i18n/note.ts';
import { COUNTED_AT, MADE_UP, RULES, SOURCES, VIEWED_AT, cardTexts } from './languages-copy.mjs';

const game = await loadGame();
const read = (file) => readFileSync(path.join(root, file), 'utf8');

function walk(folder) {
  const found = [];
  for (const name of readdirSync(path.join(root, folder)).sort()) {
    const file = `${folder}/${name}`;
    if (statSync(path.join(root, file)).isDirectory()) found.push(...walk(file));
    else found.push(file);
  }
  return found;
}

test('the site ships in one language: the list, the table of texts and the card texts have English alone, and no language has a setting', () => {
  // A language in the list is a language a visitor can pick. One is added by a change that brings its
  // table, its card texts with where each is from, and the owner's word on where they may be from
  // (README.md, "A second language"): until then the list is this, and this test says so.
  assert.deepEqual(game.languages, ['en']);
  assert.deepEqual(Object.keys(game.texts), ['en']);
  // English has no setting: the kit writes its numbers and its days by the tag "en". A setting for it
  // would change how a day reads on the pages the site ships (the last test here has the two forms).
  assert.equal(game.languageSettings, undefined, 'languageSettings in src/game/config.ts: a second language names its own there, English names none');
  assert.deepEqual(Object.keys(translations), [], 'src/game/data.ts loads card texts of another language');
  assert.deepEqual(readdirSync(path.join(root, 'data')).filter((name) => /^cards\.[^.]+\.json$/.test(name) && name !== 'cards.schema.json'), [], 'data/ has card texts of another language');
  // The line is written in the form the copy for the tests changes: a list written another way would stop that script.
  assert.ok(read('src/game/config.ts').includes("\n  languages: ['en'],\n"));
  // What a second language brings is named already and draws nothing in one language: the two marks,
  // the note's word for the printed edition, and the repository a correction goes to.
  assert.deepEqual(game.marks, { language: 'globe', note: 'info' });
  assert.deepEqual(game.note, { printed: ['printed'], corrections: { repository: 'navarog/eversearch' } });
  assert.match(read('src/game/parts.tsx'), /\n {2}note: TextsNote,\n/, 'parts.tsx names the kit\'s note');
});

test('no made-up language is in what the site is built from: the test languages are in test/ and e2e/ alone', () => {
  // The site in more than one language is tried with made-up languages, in a copy that
  // test/languages-copy.mjs writes. Their codes, their rules and their words are in that script, and
  // no file the build reads has any of them: a build of this repository cannot show one.
  assert.deepEqual(Object.keys(MADE_UP), Object.keys(RULES));
  for (const code of Object.keys(MADE_UP)) assert.match(code, /^q[a-t][a-z]$/, `${code}: a code of the range kept for private use, which names no language`);
  for (const address of [COUNTED_AT, VIEWED_AT]) assert.match(address, /^https:\/\/[a-z.-]+\.example\/count$/, 'the copy counts at made-up addresses');
  // (The kit's files are the kit's: a fixture of its unit tests names such a code, and no page is built
  // from it. e2e/second-language.spec.ts reads what is built.)
  const built = ['index.html', ...walk('src/game'), ...walk('data'), ...walk('public')].filter((file) => /\.(ts|tsx|mjs|json|css|html|svg|txt|tsv)$/.test(file) && !file.endsWith('.test.ts'));
  assert.ok(built.length > 60, `only ${built.length} files read`);
  const codes = new RegExp(`(?<![\\w-])(${Object.keys(MADE_UP).join('|')})(?![\\w-])`);
  for (const file of built) {
    const text = read(file);
    // The kit's own tools know the private-use range by name, as a rule: no file names one of these codes.
    assert.doesNotMatch(text, codes, `${file} names a made-up language`);
    assert.doesNotMatch(text, /madeup|languages-copy/, `${file} reads the made-up languages`);
    if (file.startsWith('src/game/') || file.startsWith('data/')) assert.doesNotMatch(text, /[؀-ۿ]/, `${file} has letters of the made-up language written from right to left`);
  }
  for (const word of Object.keys(SOURCES)) assert.equal(game.texts.en[`note.from.${word}`], undefined, `the table has the copy's word "${word}" for what a text is from`);

  // What the script makes of the entries: two in three are in the language, each text says what it is
  // from, and all three kinds of card the kit's note is tried on are there.
  const cards = loadCards();
  const file = cardTexts(cards, RULES.qaa);
  const kinds = { printedThroughout: 0, oneNamed: 0, twoNamed: 0 };
  for (const [id, own] of Object.entries(file)) {
    const from = own.$from;
    assert.deepEqual(Object.keys(from), Object.keys(own).filter((key) => key !== '$from'), `${id}: every text says what it is from`);
    const named = Object.values(from).filter((word) => word !== 'printed').length;
    if (named === 0) kinds.printedThroughout += 1;
    else if (named === 1 && Object.keys(from).length > 1) kinds.oneNamed += 1;
    else if (named >= 2) kinds.twoNamed += 1;
  }
  assert.equal(Object.keys(file).length, cards.length - Math.floor(cards.length / 3));
  for (const [kind, count] of Object.entries(kinds)) assert.ok(count > 20, `${kind}: ${count} entries`);
  assert.deepEqual([...new Set(Object.values(file).flatMap((own) => Object.values(own.$from)))].sort(), ['machine', 'players', 'printed']);
  // A rule keeps what is no word: a place for a value, an icon, a link with its address.
  assert.equal(RULES.qaa('Gain {count} [twig] from [the list](https://example.org/a b).'), 'Gainaineno {count} [twig] fromaomeno [the list](https://example.org/a b).');
  assert.doesNotMatch(RULES.qab('Gain {count} [twig] and a berry.').replace(/\{count\}|\[twig\]/g, ''), /[A-Za-z]/);
});

test('the form for a correction has the fields the button fills, under the names the address has for them', () => {
  // The button under a card opens a new issue of the site's repository through a form, and names four
  // of the form's fields in the address by their `id`. The form is this repository's file; a field
  // renamed there would be left empty by the button, without a word from anyone.
  const to = game.note.corrections;
  const address = new URL(correctionAddress(to, { language: 'xx', card: 'base:harvester', name: 'Harvester', field: 'Card text', current: 'A text.' }));
  assert.equal(`${address.origin}${address.pathname}`, 'https://github.com/navarog/eversearch/issues/new');
  assert.equal(`${address.origin}${address.pathname}`, SAY_SO, 'the repository of a correction is the one the footer\'s line leads to');
  assert.equal(game.site.sourceUrl, `https://github.com/${to.repository}`, 'and the one the site names as its own');
  const template = address.searchParams.get('template');
  assert.equal(template, 'translation.yml');
  const file = `.github/ISSUE_TEMPLATE/${template}`;
  assert.ok(existsSync(path.join(root, file)), `${file} is not there`);
  const form = read(file);
  assert.match(form, /^name: \S.*\ndescription: \S.*\ntitle: '.+'\nbody:\n/m);
  // Where the form names the button that opens it, it names it by the words the button has.
  const named = [...form.replace(/\n# /g, ' ').matchAll(/The button "([^"]+)"/g)].map(([, words]) => words);
  assert.deepEqual(named, [noteWords['note.correct']], 'the form names the button by other words than the page shows');
  // The fields of the form, in their order: each `- type:` of the body that has an id.
  const fields = form
    .split(/\n {2}- type: /)
    .slice(1)
    .map((part) => ({
      type: part.split('\n')[0],
      id: /\n {4}id: (\S+)\n/.exec(part)?.[1],
      label: /\n {6}label: (.+)\n/.exec(part)?.[1],
      description: /\n {6}description: (.+)\n/.exec(part)?.[1] ?? '',
      required: /\n {4}validations:\n {6}required: true(\n|$)/.test(part),
      filled: /\n {6}(value|placeholder): /.test(part),
      part,
    }));
  const asked = fields.filter((field) => field.id !== undefined);
  assert.deepEqual(asked.map(({ id, type }) => [id, type]), [['language', 'input'], ['card', 'input'], ['field', 'input'], ['current', 'textarea'], ['suggestion', 'textarea'], ['source', 'input'], ['printed', 'checkboxes']]);
  for (const field of asked) assert.ok(field.label && field.label.length > 3, `${field.id}: its label`);
  // What the address fills is a field of the form that takes words, and the address fills no other.
  const sent = [...address.searchParams.keys()].filter((name) => name !== 'template' && name !== 'title');
  assert.deepEqual(sent, ['language', 'card', 'field', 'current']);
  for (const id of sent) assert.ok(asked.some((field) => field.id === id && (field.type === 'input' || field.type === 'textarea')), `the address fills "${id}", and the form has no such field for words`);
  // The suggestion is the visitor's: empty, and the form is not sent without it. The text shown may be
  // left out by the button (a long one), so the form does not insist on it.
  const by = Object.fromEntries(asked.map((field) => [field.id, field]));
  assert.deepEqual({ required: by.suggestion.required, filled: by.suggestion.filled }, { required: true, filled: false });
  assert.equal(by.current.required, false);
  for (const id of ['language', 'card', 'field', 'source']) assert.equal(by[id].required, true, `${id} is asked for`);
  // Where the wording is from: the printed edition, and which one, or the visitor's own; and a box for
  // the one case in which the site may call a text the printed edition's.
  assert.match(by.source.description, /"the printed edition" and which one/);
  assert.match(by.source.description, /"my own wording"/);
  assert.match(by.printed.part, /\n {8}- label: This is the printed wording, word for word\.\n {10}required: false\n/);
  // The form says once what the site is, in the words of the footer's first line, and promises nothing of the publisher's.
  assert.match(form, /Eversearch is an unofficial fan site; the names and texts of the cards belong to the publisher\./);
  assert.doesNotMatch(form, /\blabels:|\bassignees:/, 'a label or a person the repository may not have');
});

test('the words of the site\'s own parts come from the table of the language shown, with its numbers and its days', () => {
  // The parts beside the kit's page have a translator of their own (src/game/speak.ts), made as the
  // kit makes its own: the language's table, then the first language's, then the kit's texts.
  const t = translatorOf('en');
  assert.deepEqual({ language: t.language, locale: t.locale, dir: t.dir }, { language: 'en', locale: 'en', dir: 'ltr' });
  assert.equal(t('es.switch.label'), game.texts.en['es.switch.label']);
  assert.equal(t('footer.credits'), 'Credits', 'a text the site does not word is the kit\'s');
  // A language the site does not have is the first language: no address and nothing kept can ask for another.
  for (const code of [...Object.keys(MADE_UP), 'de', 'ar', '', 'EN']) assert.equal(translatorOf(code), t, `"${code}"`);
  assert.equal(wordsOf('qab').t, t);
  // A number of a sentence is written as the language writes it, a word is left as it is.
  assert.deepEqual(written(t, { bytes: 1234567, cards: 51, name: 'Farm' }), { bytes: '1,234,567', cards: '51', name: 'Farm' });
  assert.equal(wordsOf('en').say('es.documents.bytes', { bytes: 1234567 }), '1,234,567 bytes');
  // A day is written by the language's tag. In English the site has two forms, and a visitor reads
  // both: the day a card of the printed frame was read is the translator's, the month first, under
  // each of those cards; a day of the record is written with the day first (src/game/fetched.ts).
  assert.equal(t.date('2026-12-03'), 'December 3, 2026');
  assert.equal(fetchedDay('2026-12-03', t), '3 December 2026');
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const framed = JSON.parse(read('data/printed.json')).cards;
  assert.ok(framed.length > 40);
  for (const card of framed) {
    const [year, month, day] = card.read.split('-').map(Number);
    assert.equal(t('frame.read', { day: t.date(card.read) }), game.texts.en['frame.read'].replace('{day}', `${MONTHS[month - 1]} ${day}, ${year}`), `${card.id}: the sentence under its frame`);
  }
  assert.match(read('src/game/CardFace.tsx'), /\{t\('frame\.read', \{ day: t\.date\(printed\.read\) \}\)\}/, 'CardFace.tsx: the sentence under a card of the printed frame');
  // A link's token: a card by the name the caller has for it in the language, a kind or a colour by the table's text.
  assert.equal(linkWords(t, 'kind-critter'), 'Critters');
  assert.equal(linkWords(t, 'kind-critter', 'A name'), 'A name');
  assert.equal(linkWords(t, 'no-such-token'), 'no-such-token');

  // The marks between the site's words are texts as well: a language has its own comma and its own colon.
  assert.deepEqual(
    Object.fromEntries(['es.list', 'es.list.names', 'es.list.dot', 'es.labelled', 'es.stop', 'es.gap', 'es.fetched.on', 'es.fetched.between'].map((key) => [key, game.texts.en[key]])),
    { 'es.list': ', ', 'es.list.names': '; ', 'es.list.dot': ' · ', 'es.labelled': '{label}: ', 'es.stop': '.', 'es.gap': ' ', 'es.fetched.on': 'on {day}', 'es.fetched.between': 'between {first} and {last}' },
  );
  // So none is typed into a part of the page: no list joined by a typed mark, no typed space between
  // two sentences, no label with a typed colon. (`srcSet` is a list for the browser, not for a reader.)
  const parts = ['src/game/Site.tsx', 'src/game/CardFace.tsx', 'src/game/PrintedCard.tsx', 'src/game/parts.tsx'];
  for (const file of parts) {
    const code = read(file);
    const joins = [...code.matchAll(/^.*\.join\((['"`])(.*?)\1\).*$/gm)].filter(([line, , between]) => between !== '' && !/srcSet:|offsetHeight/.test(line)).map(([line]) => line.trim());
    assert.deepEqual(joins, [], `${file}: a list joined by a typed mark; the table has "es.list" and its kin`);
    assert.doesNotMatch(code, /\{' '\}/, `${file}: a typed space between two texts; the table has "es.gap"`);
    assert.doesNotMatch(code, /\)\}: ?<|\}:\{' '\}|: <\/strong>/, `${file}: a typed colon after a label; the table has "es.labelled"`);
    assert.doesNotMatch(code, /toLocale(Date)?String|\bmakeTranslator\(/, `${file}: a number, a day or a translator of its own`);
  }
  assert.match(read('src/game/Site.tsx'), /import \{ apart, linkWords, ofRecord, spoken, subscribeLanguage, wordsOf, type Words \} from '\.\/speak\.ts';/);
  // A sentence that goes by a count has the count written the language's way too: no part asks the
  // kit's rule for the form of a word and fills the bare number in.
  for (const file of parts) assert.doesNotMatch(read(file), /\bt\.plural\(/, `${file}: a count filled in as it is; speak.ts has byCount`);
  assert.equal(byCount(t, 'card.linked', 3), 'works with 3');
  assert.equal(byCount(t, 'card.all', 1234, { name: 'Farm' }), game.texts.en['card.all.other'].replace('{count}', '1,234').replace('{name}', 'Farm'));
  // A value of the record is written in the first language whatever the page is in, and says so on a
  // page in another language. In the first language, which is every page the site ships, it says nothing.
  assert.deepEqual(ofRecord(t), {});
  assert.equal(apart(t, 'A title (2nd printing)'), 'A title (2nd printing)');
  assert.deepEqual(ofPage(t), {});
  // The heading of a forest board is a text of the table. In the first language it is the words the
  // import begins every forest location's name with, and the frame has no other word for them.
  assert.equal(game.texts.en['frame.forest'], KIND_WORDS);
  assert.doesNotMatch(read('src/game/PrintedCard.tsx'), /KIND_WORDS/, 'PrintedCard.tsx: the kind\'s words typed into the board; the table has "frame.forest"');

  // Every place of the site's own code that names a language's tag or asks the browser's rules for one, with why it may:
  const tags = {
    'src/game/fetched.ts': ["new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })", 'a day of the record in English, the day first; the translator writes an English day the month first, and another language\'s day by its own tag'],
    'src/game/transform.ts': ["new Intl.Collator('en', { sensitivity: 'base', numeric: true })", 'the import puts the links of the record in the order of their English names, once, when the data is written: the record is the same for every visitor'],
    'src/game/Site.tsx': ["new Intl.Collator(t.locale, { sensitivity: 'base', numeric: true })", 'the cards of "works with" in the order of their names in the language shown'],
  };
  const found = {};
  for (const file of walk('src/game').filter((name) => /\.(ts|tsx|mjs)$/.test(name) && !name.endsWith('.test.ts'))) {
    const lines = read(file).split('\n').filter((line) => /\b[a-z]{2}-[A-Z]{2}\b|toLocale|\bIntl\.|localeCompare/.test(line) && !/^\s*(\/\/|\*|\/\*)/.test(line));
    if (lines.length > 0) found[file] = lines.map((line) => line.trim());
  }
  assert.deepEqual(Object.keys(found).sort(), Object.keys(tags).sort(), 'a file of src/game/ that names a language\'s tag or asks the browser for a language\'s rules: say here why it may');
  for (const [file, [code]] of Object.entries(tags)) {
    assert.equal(found[file].length, 1, `${file}: ${found[file].join(' | ')}`);
    assert.ok(found[file][0].includes(code), `${file}: ${found[file][0]}`);
  }
});
