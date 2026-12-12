// Every text the kit shows is in one table (src/kit/i18n/en.ts), so a site in
// another language translates the table and nothing else. This checks the
// table against the code both ways, and looks for words written straight into
// a component. What the page says of a count without cookies is a table beside
// it (src/kit/i18n/count.ts), which only a site with such a count is sent. The
// note under a card and the line of a first visit have two more
// (src/kit/i18n/note.ts, visit.ts), which only a site in more than one language
// is sent. All are read here as parts of the one table.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { loadGame, root } from '../scripts/lib/game.mjs';

const TABLES = ['src/kit/i18n/en.ts', 'src/kit/i18n/count.ts', 'src/kit/i18n/note.ts', 'src/kit/i18n/visit.ts'];
const tables = await Promise.all(TABLES.map((file) => import(path.join(root, file))));
const en = { ...tables[0].en, ...tables[1].count, ...tables[2].note, ...tables[3].visit };

function sources(folder) {
  return readdirSync(path.join(root, folder)).flatMap((name) => {
    const relative = `${folder}/${name}`;
    if (statSync(path.join(root, relative)).isDirectory()) return sources(relative);
    return /\.(ts|tsx)$/.test(name) && !name.endsWith('.test.ts') && !TABLES.includes(relative) ? [relative] : [];
  });
}
const files = sources('src/kit').map((file) => ({ file, code: readFileSync(path.join(root, file), 'utf8') }));
const all = files.map(({ code }) => code).join('\n');

test('every text of the table is used by the kit', () => {
  // Keys written out ('credits.title'), and families built from a value (`theme.${choice}`).
  const literal = new Set([...all.matchAll(/'([a-z][A-Za-z]*(?:\.[A-Za-z]+)+)'/g)].map((match) => match[1]));
  const families = [...all.matchAll(/`([a-z][A-Za-z.]*\.)\$\{/g)].map((match) => match[1]);
  const unused = Object.keys(en).filter((key) => {
    const base = key.replace(/\.(zero|one|two|few|many|other)$/, '');
    return !literal.has(key) && !literal.has(base) && !families.some((family) => key.startsWith(family));
  });
  assert.deepEqual(unused, [], 'texts in src/kit/i18n/en.ts, count.ts, note.ts and visit.ts that nothing shows');
});

test('every text the kit asks for by name is in the table', () => {
  const missing = [];
  for (const { file, code } of files) {
    for (const match of code.matchAll(/\bt(\.plural)?\(\s*'([^']+)'/g)) {
      const key = match[2];
      const known = match[1] ? `${key}.other` in en : key in en;
      if (!known) missing.push(`${file}: '${key}'`);
    }
  }
  assert.deepEqual(missing, []);
});

test('no table of texts holds a text of a question: the kit asks no visitor anything', async () => {
  // Up to kit 0.10.0 a site could count with Google Analytics, and asked first: the heading of the
  // question, its words and its two answers, the heading and the words it had beside a count without
  // cookies, and the footer's button that opened it again. No table has one of them: not the kit's,
  // and not the site's own in any of its languages, where nothing would show it.
  const question = ['consent.title', 'consent.text', 'consent.yes', 'consent.no', 'count.consent.title', 'count.consent', 'footer.privacy'];
  assert.deepEqual(question.filter((key) => key in en), [], "texts of the kit's tables");
  const game = await loadGame();
  const worded = Object.entries(game.texts).flatMap(([language, table]) => question.filter((key) => key in table).map((key) => `texts.${language}: '${key}'`));
  assert.deepEqual(worded, [], "texts of the site's own that nothing shows since kit 0.11.0: take them out of src/game/config.ts");
});

/**
 * The words written straight into the code of a component, each with its line: `12: "Close the list"`.
 * Words belong in the table; signs and arrows are fine. Four places where words can hide: between
 * tags on one line, after the last tag of a line, on a line of their own between tags, and in an
 * attribute that is read out. In the first three they may stand beside an expression
 * (`{count} cards`, `{t('grid.count')} in all`, `</span> {t('dialog.close')} now`): what is in the
 * braces is code, the rest is read as words.
 *
 * Not seen: words before the first tag of a line (`Cards <b>{count}</b>`), and words beside an
 * expression that has braces of its own inside (`{t('a', { n })} more`).
 *
 * A word is two letters in a row, of any script and with the marks that sit on them, or one letter
 * that is not a Latin one: a word of Chinese may be a single sign, and a lone Latin letter stands
 * as a sign (the "x" of a key).
 */
function wordsWritten(code) {
  const word = String.raw`(?:(?:\p{L}\p{M}*){2,}|(?!\p{Script=Latin})\p{L})`;
  // What a line of words is made of: letters with their marks, digits, spaces, and the stops of a sentence.
  const inWords = String.raw`[\p{L}\p{M}\p{Nd} ,.!?'’،؟。、！？…-]`;
  // An expression without braces of its own inside: code, not words.
  const expression = /\{[^{}]*\}/g;
  const hasWord = new RegExp(word, 'u');
  const betweenTags = new RegExp(String.raw`(?:(?<![\w$])<[A-Za-z][^<>]*|[}"'])>((?:[^<>{}]|\{[^{}]*\})*)<`, 'gu');
  // What follows the last tag of a line: words, signs and whole expressions, and none of the code's own signs.
  const afterTags = /^<.*>((?:[^<>{}();=]|\{[^{}]*\})*)$/u;
  const attribute = new RegExp(String.raw`\b(?:aria-label|aria-description|title|placeholder|alt)="([^"]*${word}[^"]*)"`, 'gu');
  const ownLine = new RegExp(String.raw`^\p{L}${inWords}*$`, 'u');
  // A line of words and expressions, with nothing of the code's own signs on it.
  const besideExpression = new RegExp(String.raw`^(?:\{[^{}]*\}|${inWords})+$`, 'u');
  // A line of one word may be a name of the code, which is written in ASCII: two words are words,
  // and so is one word in letters that no name of the code has.
  const noName = /\s|[^\p{ASCII}\p{M}]/u;
  const found = [];
  code.split('\n').forEach((line, index) => {
    const text = line.trim();
    if (/^(\/\/|\*|\/\*)/.test(text)) return;
    const between = [...line.matchAll(betweenTags)].map((match) => match[1]).filter((said) => hasWord.test(said.replace(expression, '')));
    const hits = [...between, ...[...line.matchAll(attribute)].map((match) => match[1])].map((said) => said.trim());
    const after = afterTags.exec(text);
    if (after && hasWord.test(after[1].replace(expression, ''))) hits.push(after[1].trim());
    // The line without what is in braces: where that is another line, it has an expression.
    const bare = text.replace(expression, '');
    if (ownLine.test(text) && noName.test(text)) hits.push(text);
    else if (bare !== text && besideExpression.test(text) && hasWord.test(bare)) hits.push(text);
    for (const hit of hits) found.push(`${index + 1}: "${hit}"`);
  });
  return found;
}

test('no words are written straight into a component', () => {
  const found = files.filter(({ file }) => file.endsWith('.tsx')).flatMap(({ file, code }) => wordsWritten(code).map((hit) => `${file}:${hit}`));
  assert.deepEqual(found, [], 'move these into src/kit/i18n/en.ts and show them with t()');
});

test('words are found in any script, and signs are let through', () => {
  // The check above passes on a kit that has no such words: here it is given some, and lines that have none.
  // The samples in other scripts are words of no language: the first letters of each script in its own
  // order, as "abcde" is (with marks on them where marks are tried), and for Chinese the four signs that
  // count as A, B, C, D do. They show that a word is found in any script, and nobody has to read those
  // languages to check them.
  const words = [
    ['<p>Close the list</p>', 'Close the list'],
    ['<p>абвгд еёжзи</p>', 'абвгд еёжзи'],
    ['<b>αβγδε</b>', 'αβγδε'],
    ['<input placeholder="ابتثج حخدذر" />', 'ابتثج حخدذر'],
    ['<button aria-label="אבגד">', 'אבגד'],
    // Letters with marks between them.
    ['<h2>किंखी</h2>', 'किंखी'],
    // Written without spaces, and a word of one sign.
    ['<span>甲乙丙丁</span>', '甲乙丙丁'],
    ['<span>甲</span>', '甲'],
    ['<p>กขฃคฅ</p>', 'กขฃคฅ'],
    // On a line of their own between tags: two words, or one in letters no name of the code is written in.
    ['        No card matches', 'No card matches'],
    ['        Clöse', 'Clöse'],
    ['        アイウエオかきくけこ。', 'アイウエオかきくけこ。'],
    ['<img alt="가갸거겨" />', '가갸거겨'],
    // After the last tag of a line, where the words run on beside a sign, or beside an expression.
    ['<span aria-hidden="true">✕</span> 丙丁', '丙丁'],
    ['<span aria-hidden="true">✕</span> Close', 'Close'],
    ["<span aria-hidden=\"true\">✕</span> {t('dialog.close')} now", "{t('dialog.close')} now"],
    ["<span aria-hidden=\"true\">✕</span> {t('dialog.close')} 乙", "{t('dialog.close')} 乙"],
    // Beside an expression: between tags, and on a line of their own.
    ['<p>Found {count} cards</p>', 'Found {count} cards'],
    ['<p>{count} 乙丙</p>', '{count} 乙丙'],
    ["          {t('footer.model')} הוזחט", "{t('footer.model')} הוזחט"],
    ['          {count} cards in all', '{count} cards in all'],
  ];
  for (const [line, said] of words) assert.deepEqual(wordsWritten(line), [`1: "${said}"`], line);
  const none = [
    '<span aria-hidden="true">✕</span>',
    "{t.dir === 'rtl' ? '→ ' : '← '}",
    '<kbd>x</kbd>',
    "<p>{t('grid.empty')}</p>",
    '        children',
    '        </CardTitleIdContext.Provider>',
    'const dialog = useRef<HTMLDialogElement>(null);',
    '// абвгд еёжзи',
    '<span className="kit-dialog__position">{position} / {count}</span>',
    "<span aria-hidden=\"true\">✕</span> {t('dialog.close')}",
    '<button type="button" className="kit-button" onClick={() => store.closeCard()}>',
    // Expressions with signs between them, an expression alone, and lines of code with braces.
    "          {t('credits.permission.record')}: {record}",
    "{' · '}",
    '          {position} / {count}',
    '  const { game, sources, t } = useKit();',
    '      return { lang: first, dir: own };',
    "import { useKit } from '../app/context.tsx';",
    '            {terms ? <>. {terms}</> : null}',
    // After the last tag of a line: expressions with signs between them, and code that runs on.
    '<span className="kit-dialog__position">{position}</span> / {count}',
    '<li key={row.code}> {row.own}',
    '<input onChange={(event) => setTyped(event.target.value)} disabled={busy}',
    "<Foo bar={a > b ? 'more' : 'less'} title",
  ];
  for (const line of none) assert.deepEqual(wordsWritten(line), [], line);
});
