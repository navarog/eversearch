// The line for the publisher in the footer of every page: its words, where "say so" leads, that it is
// no part of the notice, and that README.md and CLAUDE.md say where it stands and where it does not.
// e2e/everdell.spec.ts looks at the line in a browser.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { loadCards, loadGame, readJson, root } from '../scripts/lib/game.mjs';
import { NOT_OFFICIAL, SAY_SO, TAKE_DOWN } from '../src/game/config.ts';
import { cardBody, creditsBody, homeBody } from '../src/kit/core/pages.ts';
import { noticeParagraphs } from '../src/kit/core/text.ts';

const game = await loadGame();
const cards = loadCards();
const sources = readJson('data/sources.json').assets;
const read = (file) => readFileSync(path.join(root, file), 'utf8');

/** The line, word for word. */
const WORDS = 'Tabletop Tycoon: if you want anything here changed or removed, or the site taken down, say so and it is done the same day.';
/** The end of the line, which no other sentence of the site has. */
const DONE = 'it is done the same day';

test('the footer tells the publisher that anything is changed or removed the same day, and "say so" leads to a new issue', () => {
  // The README promises the publisher that what it wants changed or removed is changed or removed, and
  // that the site is taken down the same day. A promise in a repository is read by nobody at the
  // publisher's: the footer of every page says it, in these words.
  assert.equal(game.texts.en['es.foot.takedown'], TAKE_DOWN, 'the text of the line is TAKE_DOWN of src/game/config.ts');
  const paragraphs = noticeParagraphs(TAKE_DOWN);
  assert.equal(paragraphs.length, 1, 'one line');
  assert.equal(paragraphs[0].map((piece) => piece.text).join(''), WORDS);
  // "say so" is its one link, to the page for a new issue in the site's repository: a way to reach the
  // owner that publishes nothing of the owner's. An e-mail address goes into the line only on the owner's word.
  assert.deepEqual(paragraphs[0].filter((piece) => piece.href), [{ text: 'say so', href: `${game.site.sourceUrl}/issues/new` }]);
  assert.equal(SAY_SO, `${game.site.sourceUrl}/issues/new`);
  assert.doesNotMatch(TAKE_DOWN, /@|mailto:/i, 'an e-mail address in the line');
});

test('the line is no paragraph of the notice and no second wording of it', () => {
  // The notice says whose the game is, once, in three paragraphs, and in a fourth what the pictures on
  // the cards are (test/publish.test.mjs holds its words). The line stands under it and says nothing of
  // that. The fourth paragraph says of the cards' art that the publisher can have it removed the same
  // day: that is about the art, and it is not the line, which is about anything on the site.
  const notice = game.texts.en['footer.notice'];
  assert.equal(noticeParagraphs(notice).length, 4, 'the notice has its four paragraphs');
  assert.ok(notice.startsWith(NOT_OFFICIAL), 'and begins with the line that the site is not official');
  assert.ok(!notice.includes(DONE) && !notice.includes('say so') && !notice.includes(SAY_SO), 'the line for the publisher is not in the notice');
  assert.doesNotMatch(WORDS, /official|endorsed|affiliated|belong|fan site/i, 'the notice says that, once');
});

test('the line is a part in the kit\'s place in the footer, the pages written at build time do not have it, and the notes say so', () => {
  // The kit's script draws a part of the site's own. The pages written at build time have no place for
  // one: they end with the notice. README.md and CLAUDE.md say that those pages do not have the line,
  // and a reader of them must not be told otherwise.
  const parts = read('src/game/parts.tsx');
  assert.match(parts, /\nexport const parts: Parts = \{[^}]*\bfooter: Foot\b[^}]*\};\n/, 'src/game/parts.tsx gives the kit the footer\'s part');
  assert.match(parts, /<FootLine name="take-down" text=\{t\('es\.foot\.takedown'\)\} tells="link-say-so" \/>/, 'and the footer\'s part draws the line');
  const credits = creditsBody(game, sources.map(({ title, author, licence, credit }) => ({ title, author, licence, credit })));
  const written = [['the front page and 404.html', homeBody(game)], ['the credits', credits], ...cards.map((card) => [`the page of ${card.id}`, cardBody(game, card)])];
  assert.equal(written.length, cards.length + 2);
  for (const [name, body] of written) {
    assert.ok(!body.includes(DONE) && !body.includes(SAY_SO), `${name}, as written at build time, has the line: README.md and CLAUDE.md say that it has not`);
  }
  const readme = read('README.md').replace(/\s+/g, ' ');
  for (const sentence of [
    `stands the line "${WORDS}"`,
    `The words "say so" lead to the page for a new issue in this repository (<${SAY_SO}>)`,
    'The pages written at build time, which a visitor without scripts reads, end with the notice and do not have it.',
    // Where a request arrives, for the day one comes.
    'The line for the publisher in the footer of every page leads to this repository\'s issues',
  ]) {
    assert.ok(readme.includes(sentence), `README.md, where the promise stands: ${sentence}`);
  }
  const notes = read('CLAUDE.md').replace(/\s+/g, ' ');
  for (const sentence of [
    `(\`TAKE_DOWN\` in \`src/game/config.ts\`): "${WORDS}"`,
    'under the row "More card searches" and above the row of links',
    'the pages written at build time have no place for one, and there the line is missing',
    // The file a reader is sent to for the rule is this one.
    '`test/takedown.test.mjs` holds the words, the address and what `README.md` and this file say of the line',
  ]) {
    assert.ok(notes.includes(sentence), `CLAUDE.md, the rule for the line: ${sentence}`);
  }
});

test('the files that speak of the line say how the notice and the footer stand, not how they stood', () => {
  // A file says what is (CLAUDE.md, "This site"). A sentence that measures the notice or the footer
  // against an earlier state of the site points at nothing a reader of the repository can look up, and
  // so tells that reader nothing to check. These are wordings of it that a line under a notice invites,
  // because the notice must not change; the rule is wider than them.
  const stood = /\b(notice|footer)\b[^.\n]{0,60}?\b(as (it|they) (was|were)\b(?! (left|saved|written|fetched|shown|opened|sent|printed))|as before\b|unchanged\b)/i;
  for (const file of ['src/game/parts.tsx', 'src/game/config.ts', 'src/game/theme.css', 'src/game/Site.tsx', 'e2e/everdell.spec.ts', 'test/takedown.test.mjs', 'README.md', 'CLAUDE.md']) {
    const found = stood.exec(read(file));
    assert.equal(found, null, `${file} speaks of an earlier state of the site: "${found?.[0]}"`);
  }
});
