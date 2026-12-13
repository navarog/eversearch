// What holds for a site that is public: the line that begins its notice on every page, how its
// visits are counted and that its documents say so, from where it is published, that nothing in it
// links a repository that is not there or names a folder of somebody's machine, the record of the
// publisher's documents, and that the README says how the site is taken down.
import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import { loadCards, loadGame, readJson, root } from '../scripts/lib/game.mjs';
import { AI_MADE, DESIGNED_BY, NOT_OFFICIAL, USES } from '../src/game/config.ts';
import { fetchedDay, fetchedDays, fetchedWhen } from '../src/game/fetched.ts';
import { DOCUMENTS } from '../src/game/generated.ts';
import { translatorOf } from '../src/game/speak.ts';
import { othersUse } from '../src/game/used.ts';
import { countAddresses } from '../src/kit/core/define.ts';
import { deployOf, publishes } from '../src/kit/core/deploy.ts';
import { cardBody, creditsBody, escapeHtml, homeBody, noticeHtml } from '../src/kit/core/pages.ts';
import { count as countTexts } from '../src/kit/i18n/count.ts';
import { en } from '../src/kit/i18n/en.ts';
import { noticeCounts } from '../src/kit/core/sources.ts';
import { noticeParagraphs } from '../src/kit/core/text.ts';
import { everyFile, namedIn } from './googles-counter.mjs';

const game = await loadGame();
const cards = loadCards();
const sources = readJson('data/sources.json').assets;
const provenance = readJson('data/everdell-data.json');
const read = (file) => readFileSync(path.join(root, file), 'utf8');
const count = (text, words) => text.split(words).length - 1;

/** Every file below a folder of the repository, as paths from its root. */
function walk(folder) {
  const found = [];
  for (const entry of readdirSync(path.join(root, folder), { withFileTypes: true })) {
    const at = `${folder}/${entry.name}`;
    if (entry.isDirectory()) found.push(...walk(at));
    else found.push(at);
  }
  return found;
}

// ------------------------------------------------------------------ the notice

test('the notice begins with the line that the site is not official, as the owner\'s Wingsearch says it', () => {
  // Wingsearch's footer: "This is not an official Stonemaier Games app and has no official connection to
  // Wingspan". Here with this game and its publisher, whose name is the one its rulebooks print ("©
  // 2018-2022 Tabletop Tycoon, Inc.", The Gilded Book, PDF page 85).
  assert.equal(NOT_OFFICIAL, 'This is not an official Tabletop Tycoon site and has no official connection to Everdell.');
  const paragraphs = noticeParagraphs(game.texts.en['footer.notice']);
  assert.equal(paragraphs.length, 4, 'the line, whose game it is, where the texts come from, what the pictures on the cards are');
  assert.deepEqual(paragraphs[0], [{ text: NOT_OFFICIAL }], 'the first paragraph is the line, and nothing else');

  // The longer notice follows it, and does not say the line a second time in other words.
  const whose = paragraphs[1].map((piece) => piece.text).join('');
  for (const words of ['fan site', 'not endorsed by', 'Tabletop Tycoon, Inc.', 'Tycoon Games', 'Starling Games', 'James A. Wilson', 'Clarissa A. Wilson', 'belong to the publisher']) {
    assert.ok(whose.includes(words), `the notice says "${words}"`);
  }
  assert.doesNotMatch(whose, /unofficial|not affiliated|no official connection/i, 'said by the first line already');
  // The designers, as the publisher's books credit them. The Gilded Book (PDF pages 82 to 85) has "Design:
  // James A. Wilson" for Everdell and its expansions but one: "Mistwood: Nightweave's Lair", "Design &
  // Development: Rob Bell, Chrissy Peske". The box is named as the book names it; "Mistwood" alone would
  // take in the packs the book credits to James A. Wilson.
  assert.equal(
    DESIGNED_BY,
    "Everdell was designed by James A. Wilson (Mistwood: Nightweave's Lair by Rob Bell and Chrissy Peske), Everdell Duo and Everdell Emerland by James and Clarissa A. Wilson.",
  );
  assert.equal(whose.split(DESIGNED_BY).length, 2, 'the notice says who designed the games, once');
  assert.doesNotMatch(whose.replace(DESIGNED_BY, ''), /design/i, 'and in no second wording');
  // The file NOTICE and the README say the same: the sentence, and the pages it was read on.
  assert.ok(read('NOTICE').replace(/\s+/g, ' ').includes(DESIGNED_BY), 'NOTICE names the designers in the words of the notice');
  const readme = read('README.md').replace(/\s+/g, ' ');
  for (const words of ['PDF pages 82 to 85', '"Mistwood: Nightweave\'s Lair"', '"Design & Development: Rob Bell, Chrissy Peske"', '"Game Design: James and Clarissa A. Wilson"', '"Design: James & Clarissa A. Wilson"']) {
    assert.ok(readme.includes(words), `README.md, where the designers' names were read: ${words}`);
  }

  // And the documents the names and texts come from, each as a link to the publisher's own address.
  const links = paragraphs[2].filter((piece) => piece.href);
  assert.deepEqual(links.map((piece) => piece.href), ['archive', 'duo-index', 'emerland-index', 'promo-page'].map((id) => DOCUMENTS[id].url));
  assert.deepEqual([...new Set(cards.map((card) => card.doc))].sort(), ['archive', 'duo-index', 'emerland-index', 'promo-page'], 'the documents the entries cite');
  for (const piece of links) assert.equal(piece.text, game.texts.en[`value.doc.${Object.keys(DOCUMENTS).find((id) => DOCUMENTS[id].url === piece.href)}`]);
});

test('every page written at build time ends with the whole notice, the line first, and says it once', () => {
  // What a crawler, a link preview's reader and a visitor without scripts get. The kit writes the notice
  // at the end of each of these pages, so no label, title or description of the site says it there again.
  // The site shows pictures that a model made: the kit's notice says so in a paragraph of its own, after
  // the site's four, with the way to the credits.
  const { permitted, model } = noticeCounts(sources);
  assert.ok(permitted === 0 && model > 0);
  const notice = noticeHtml(game, permitted, model);
  const first = `<footer class="kit-static kit-static--notice" data-notice><p>${escapeHtml(NOT_OFFICIAL)}</p><p>`;
  assert.ok(notice.startsWith(first), 'the notice of a built page begins with the line');
  assert.ok(notice.endsWith(`<p data-model-notice>${escapeHtml(AI_MADE)} <a href="${game.site.basePath}credits/">${escapeHtml(game.texts.en['footer.credits'] ?? 'Credits')}</a></p></footer>`), 'and ends with what a model made');
  assert.equal(count(notice, '<p'), 5, 'the four paragraphs of the notice, and the one about what a model made');
  const credits = creditsBody(game, sources);
  const pages = [['the front page and 404.html', homeBody(game, permitted, model)], ['the credits', credits], ...cards.map((card) => [`the page of ${card.id}`, cardBody(game, card, permitted, model)])];
  assert.equal(pages.length, cards.length + 2);
  for (const [name, body] of pages) {
    assert.ok(body.endsWith(`</main>${notice}`), `${name} ends with the notice`);
    assert.equal(count(body, NOT_OFFICIAL), 1, `${name} has the line once`);
    assert.equal(count(body, 'belong to the publisher'), 1, `${name} says once whose the game is`);
    assert.doesNotMatch(body, /not affiliated with or endorsed by/i, `${name}: a second wording of the notice, beside the kit's`);
  }
  // The places where a second wording of it could stand: the label of an entry's first field, the
  // description of the credits page, the title of the first credit, the text for a visitor without scripts.
  assert.equal(game.texts.en['field.game'], 'Game');
  // The credits page lists pictures that have no licence, so the kit's own description of it ("with their
  // authors and licences") would be untrue there and the site words one: what the page lists of every
  // file, which holds with the cards' art shown and with it switched off.
  assert.equal(game.texts.en['credits.description'], 'The pictures, symbols, fonts and software used by {site}: who made each, and where it comes from.');
  assert.doesNotMatch(game.texts.en['credits.description'], /licen[cs]e|official|affiliated|endorsed|publisher|Tabletop/i);
  assert.equal(sources[0].title, 'The trees behind the top of the page, on the light page');
  assert.doesNotMatch(game.texts.en['page.noScript'], /official|affiliated|endorsed|publisher/i);
  // The description of the site is what a search engine shows for the front page: it says what this is.
  assert.match(game.site.description, /An unofficial fan site\.$/);
});

// ------------------------------------------------------------- visit counting

/** Where the site's visits are counted: its own GoatCounter site. An address to send to, no key and no secret. */
const COUNTED_AT = 'https://navarog-eversearch.goatcounter.com/count';
/** Where its page views are counted: a second GoatCounter site, for the page views of all the owner's card searches. */
const VIEWED_AT = 'https://navarog.goatcounter.com/count';

test('visits, page views and what is used are counted without cookies, no file names Google\'s counter, and README.md and CLAUDE.md say what is sent', () => {
  // The kit has one way to count (docs/KIT.md, "count visits without cookies"), and it is on: for a
  // page load a page of the published site sends GoatCounter the visit and a page view, and after
  // them a name for what is used and what is drawn, each name one of the site's list (`USES` in the
  // config), and the footer says so. README.md says it to a reader, and the `count` line is no
  // setting to change alone. This holds the line and the two documents to each other, both ways:
  // - with the line, README.md and CLAUDE.md ("Publishing") name the setting with its two addresses
  //   and its list, and quote the footer's line, and neither says that the site counts nothing;
  // - with the line taken out, or emptied (`count: { visits: '' }`), neither file names GoatCounter:
  //   what they say of the count goes out with the line, and this fails until it has.
  // Another address, one of the two alone, or the line without its list fails here whatever the two
  // files say: the addresses are this test's as well (`COUNTED_AT`, `VIEWED_AT`), and a change of the
  // line is made here too. To count the visits and the page views and no name of use, `uses: USES`
  // goes out of the line and of the setting held here, the footer's line held here is the kit's
  // `count.said.views`, and the README's sentences below and CLAUDE.md ("Publishing") say nothing of
  // names. To count visits alone, `views` goes out as well, the line is the kit's `count.said`, the
  // config names one host of the counter's, and e2e/everdell.spec.ts says one request for a page load.
  const counted = countAddresses(game).visits !== '';
  assert.deepEqual(
    game.count ?? { visits: '' },
    counted ? { visits: COUNTED_AT, views: VIEWED_AT, uses: USES } : { visits: '' },
    'count in src/game/config.ts is neither the two addresses with the list of what is used (USES), nor left out: this test names both addresses (COUNTED_AT, VIEWED_AT), and README.md and CLAUDE.md ("Publishing") say what a page sends to each',
  );
  // The line of the footer is the kit's sentence for a site with both addresses and a list, which the
  // kit holds to what is sent. The site words none in its place, and both files quote the kit's word
  // for word. Its words for what is used are kinds of thing, and the site's own names are of two of
  // them: a control that is opened is a button, and every other one is a link.
  for (const key of ['count.said', 'count.said.views', 'count.said.uses', 'count.said.views.uses']) assert.equal(game.texts.en[key], undefined, `the site words the line of the footer itself (${key}): README.md and CLAUDE.md quote the kit's`);
  const said = countTexts['count.said.views.uses'];
  assert.equal(
    said,
    'Every visit is counted without cookies by GoatCounter: a page view, the site you came from, your country, your search, filters, sorting, buttons, links, cards and language, never what you type. It stores nothing in your browser.',
  );
  for (const name of USES.own) assert.match(name, /-opened$|^link-|^credits-|^card-(related|with-list)$/, `${name}: a name of the site's own that is neither a button that opens something nor a link, and the footer's line names buttons and links`);
  const readme = read('README.md').replace(/\s+/g, ' ');
  const notes = read('CLAUDE.md').replace(/\s+/g, ' ');
  for (const [file, words] of [['README.md', readme], ['CLAUDE.md', notes]]) {
    if (counted) {
      assert.ok(words.includes(`count: { visits: '${COUNTED_AT}', views: '${VIEWED_AT}', uses: USES }`), `${file}, "Publishing", names the setting with its two addresses and its list`);
      assert.ok(words.includes(`"${said}"`), `${file}, "Publishing", quotes the line of the footer word for word`);
      assert.doesNotMatch(words, /counts no visits|visits are not counted|visit counting is off/i, `${file} says that the site counts nothing`);
      // A sentence that holds for a site that sends the visit and the page view alone ("two requests
      // for a page load", nothing told of a change of the address) is untrue of one that sends names
      // of use: such a sentence in either file fails here.
      assert.doesNotMatch(words, /sends (the counter )?two requests for a page load|Nothing of what a visitor looked for is in either request|a change of the address tells it nothing|send no third/i, `${file} says that a page load sends two requests and nothing after them`);
    } else {
      // No count line: nothing is sent, and no page has the footer's line. A file that still names
      // the counter tells a reader of a count that is not there.
      assert.doesNotMatch(words, /goatcounter/i, `${file} speaks of the count at GoatCounter, and src/game/config.ts has no count address: what the file says of the count goes out with the line`);
    }
  }
  for (const sentence of counted
    ? [
        // "What it shows of the games, and what it does not"
        'The site is free and has no advertising. Its visits, its page views and what is used on it are counted at GoatCounter, without cookies: for a page load a page of the published site sends the counter the visit with the site a visitor came from and a page view with the kind of page, and the counter works out the country.',
        'After the visit the page sends a name for each control that is used and each screen that is drawn, a filter\'s value, a sort order and an opened entry among them, each name once for a page load.',
        'No word a visitor typed is in a request: a search is told as one that found entries or found none. Nobody is asked, because the count keeps nothing in the browser',
        // "Publishing"
        'A page of the published site sends the visit and a page view for a page load, once the page is seen, each with no body, no cookie and no `Referer` header: the visit to the first address, `POST …/count?p=/`, and a page view to the second, `POST …/count?p=eversearch-view-list&e=true`.',
        'The page view\'s `p` names this site and the kind of page that was loaded, in one of four fixed words (`list`, `card`, `credits`, `notfound`), and nothing else of the page: not which entry.',
        'This site\'s own host is passed on: a page whose address holds a game or a search names its host alone to the next page, so an entry opened in a new tab from a list, and a reload of that tab, is counted with `r=https://navarog.github.io`.',
        'After the visit the first address is sent a name for what a visitor uses and for what is drawn: `POST …/count?p=<name>&e=true`, with `b=153` from an automated browser and nothing else.',
        'A name is a fixed word of a list that is made from the config and `data/cards.json` as the page starts, and `npm run count:names` prints the list',
        '"Works with" is told as `filter-with` and never by what was picked.',
        'Each name is sent once for a page load and none before the visit. No more than four requests leave in a second, the visit and the page view among them',
        'a number there is visitors who used a thing, not presses.',
        'Of the page\'s address the sender reads the host name, to tell the published site from a copy of it, and nothing else.',
        'No word that was typed is in a request, no address, no title, nothing that the browser keeps, and no mark of a visitor or of a visit.',
        'an entry or the credits opened from a list, Back and Forward load no page.',
        '**To switch the names of what is used off** and keep the visits and the page views, take `uses: USES` out of the `count` line',
        '**To switch the page views off** and keep the visits, take `views` out of the `count` line',
      ]
    : []) {
    assert.ok(readme.includes(sentence), `README.md: ${sentence}`);
  }
  // Google Analytics is not used, and both files say so in the same two sentences. They hold for the
  // kit this site has (`kit.json`), whose guide says that it counts in one way, and whose check
  // refuses a config that names the setting (test/data.test.mjs, and the type check of the build).
  const notUsed = 'Google Analytics is not used. cardsearch-kit, which this site is built on, has no way to count with it since 0.11.0: a config that names `analytics` is refused by the build and by `npm run test:data`.';
  assert.ok(readme.includes(notUsed), `README.md, "Publishing": ${notUsed}`);
  assert.ok(notes.includes(notUsed), `CLAUDE.md, "Publishing": ${notUsed}`);
  const kitIs = readJson('kit.json').version;
  const [major, minor] = kitIs.split('.').map(Number);
  assert.ok(major > 0 || minor >= 11, `kit.json: the kit is ${kitIs}, and README.md and CLAUDE.md say what holds since 0.11.0`);
  assert.ok(read('docs/KIT.md').replace(/\s+/g, ' ').includes('Since kit 0.11.0 this is the one way the kit counts.'), 'docs/KIT.md, "count visits without cookies", says that the kit counts in one way');
  // No file of the repository names Google's counter: none of its hosts, no word of its tag, no id
  // of its form. The search is the kit's (test/googles-counter.mjs), which holds the kit's own files
  // with it (test/kit.test.mjs). Here it reads every file that git keeps, the kit's among them; the
  // two lines of the kit that name the counter on purpose are the search's to pass over.
  assert.deepEqual(namedIn(root, everyFile(root)), [], 'lines of the repository that name Google\'s counter');
  // The control: the search finds such a line where there is one.
  const planted = mkdtempSync(path.join(os.tmpdir(), 'eversearch-named-'));
  try {
    writeFileSync(path.join(planted, 'page.html'), `<p>a line that names nothing</p>\n<script src="https://www.${['google', 'analytics'].join('-')}.com/"></script>\n`);
    assert.deepEqual(namedIn(planted, everyFile(planted)).map((line) => line.split(':').slice(0, 2).join(':')), ['page.html:2'], 'the search finds a line that names a host of that counter');
  } finally {
    rmSync(planted, { recursive: true, force: true });
  }
  // And nothing of the site's own loads a counter past the kit. Two hosts of GoatCounter's are named,
  // each once, in the line of the config: the addresses a request is sent to (none, in a site without
  // that line). A script of the counter's would come from a host of its own.
  const own = [...walk('src/game'), ...walk('public'), 'index.html'].filter((file) => /\.(tsx?|mjs|css|html|svg|json|txt)$/.test(file));
  for (const file of own) {
    const hosts = read(file).match(/[\w.-]*goatcounter\.com[\w./-]*|gc\.zgo\.at[\w./-]*/gi) ?? [];
    assert.deepEqual(hosts, counted && file === 'src/game/config.ts' ? [COUNTED_AT, VIEWED_AT].map((address) => new URL(address).host + new URL(address).pathname) : [], `${file} names a host of the counter's`);
  }
});

test('no style and no spec of the site\'s own names a part of a question: the kit\'s page has none', () => {
  // cardsearch-kit asks no visitor anything (docs/KIT.md, rule 6): its page has no question, no dialog
  // for one and no button in the footer that opens one. The classes and the attributes such parts
  // are known by are on no element of a page. A rule of the site's style sheets that names one styles
  // nothing and is sent to every visitor all the same, and a spec that looks for one finds nothing
  // whatever the page shows. Read here: every file of src/game/ and of e2e/ that is not the kit's.
  const kit = new Set(Object.keys(readJson('kit.json').files));
  const own = [...walk('src/game'), ...walk('e2e')].filter((file) => !kit.has(file) && /\.(css|tsx?|mjs)$/.test(file));
  assert.ok(own.includes('src/game/theme.css') && own.includes('e2e/everdell.spec.ts'), 'the site\'s own style sheet and specs are read');
  /** The lines of a file that name such a part: the question's classes, the button's, the attributes of the three. */
  const named = (file, text) => text.split('\n').flatMap((line, index) => (/kit-consent|kit-linklike|data-consent/.test(line) ? [`${file}:${index + 1}: ${line.trim()}`] : []));
  assert.deepEqual(own.flatMap((file) => named(file, read(file))), [], 'lines of the site\'s own styles and specs that name a part of a question');

  // The rule fails for a rule about the button, about a part of the question and about one of its attributes.
  const sheet = read('src/game/theme.css');
  const lines = sheet.split('\n').length;
  for (const rule of ['.kit-footer .kit-linklike {', '.kit-consent__buttons {', "[data-consent-answer='no'] {"]) {
    assert.deepEqual(named('src/game/theme.css', `${sheet}\n${rule}\n  color: inherit;\n}\n`), [`src/game/theme.css:${lines + 1}: ${rule}`]);
  }
});

test('every browser that the site\'s own tests start is cut off from every host but this machine\'s, by the kit\'s guard', () => {
  // The kit's fixtures do it for the page a test is given. A browser context that a spec opens itself
  // is not theirs: the spec hands it to `prepareContext` of the kit's fixtures (docs/KIT.md, rule 10)
  // on the line after `newContext(…)`, before anything else is done with it. The guard stops a
  // request to a counter's host and to any other host than this machine's before it leaves the
  // browser. The count without cookies is sent from the published host alone: a context that plays
  // that host stops the request itself and keeps what it was sent, and the next test holds that every
  // such context refuses whatever is not for this machine.
  const kit = new Set(Object.keys(readJson('kit.json').files));
  const specs = walk('e2e').filter((file) => !kit.has(file) && file.endsWith('.spec.ts'));
  assert.ok(specs.includes('e2e/everdell.spec.ts'));
  /** The contexts a spec opens and leaves without the guard, and whether the guard it names is the kit's. */
  const unguarded = (file, code) => {
    const found = [];
    const lines = code.split('\n');
    let made = 0;
    for (const [index, line] of lines.entries()) {
      if (!line.includes('.newContext(')) continue;
      made += 1;
      if (!/^\s*await prepareContext\(context\);$/.test(lines[index + 1] ?? '')) found.push(`${file}:${index + 1}: a browser context without the kit's guard on the next line`);
    }
    if (made > 0 && !/import \{[^}]*\bprepareContext\b[^}]*\} from '\.\/fixtures\.ts';/.test(code)) found.push(`${file}: prepareContext is the one of the kit's fixtures`);
    if (/\b(const|let|var|function) prepareContext\b/.test(code)) found.push(`${file}: a guard of the spec's own under the kit's name`);
    return { found, made };
  };
  let made = 0;
  for (const file of specs) {
    const held = unguarded(file, read(file));
    made += held.made;
    assert.deepEqual(held.found, []);
  }
  assert.ok(made >= 3, `only ${made} contexts found: the pattern does not fit the tests`);

  // One browser is no spec's own. The kit's guard is made of routes, and a route on a context switches
  // the browser's own cache off: a test of what the site's worker does with that cache would hold
  // nothing behind it. The kit's fixtures start a browser for such a test (`openWithBrowserCache`;
  // docs/KIT.md, rule 10), cut off without a route: no host but this machine's is found in it, and a
  // request to any other fails the test. One test of the site asks for it, in e2e/browser.spec.ts, by
  // the kit's own helper, and sets no route in what it is handed.
  /** What is wrong with how a spec asks for the browser that keeps its own cache, and how often it asks. */
  const cached = (file, code) => {
    const found = [];
    const asked = code.split('\n').filter((line) => /\bopenWithBrowserCache\(/.test(line)).length;
    if (asked > 0 && file !== 'e2e/browser.spec.ts') found.push(`${file}: the browser that keeps its own cache is asked for in e2e/browser.spec.ts alone`);
    if (asked > 1) found.push(`${file}: the browser that keeps its own cache is asked for ${asked} times`);
    if (asked > 0 && !/import \{[^}]*\bopenWithBrowserCache\b[^}]*\} from '\.\/fixtures\.ts';/.test(code)) found.push(`${file}: openWithBrowserCache is the one of the kit's fixtures`);
    if (/\b(const|let|var|function) openWithBrowserCache\b/.test(code)) found.push(`${file}: a helper of the spec's own under the kit's name`);
    if (/\bvisit\.context\.route\(/.test(code)) found.push(`${file}: a route in the browser that keeps its own cache switches that cache off`);
    return { found, asked };
  };
  let visits = 0;
  for (const file of specs) {
    const held = cached(file, read(file));
    visits += held.asked;
    assert.deepEqual(held.found, []);
  }
  assert.equal(visits, 1, 'one test of the site asks for the browser that keeps its own cache');
  // The rule fails for a second such browser, for one in another spec, for a helper that is not the kit's and for a route.
  const story = read('e2e/browser.spec.ts');
  const call = '  const visit = await openWithBrowserCache(browser, contextOptions);\n';
  assert.ok(story.includes(call) && story.includes(', openWithBrowserCache, '));
  assert.match(cached('e2e/theme.spec.ts', story).found.join('\n'), /in e2e\/browser\.spec\.ts alone/);
  assert.match(cached('e2e/browser.spec.ts', story.replace(call, `${call}${call}`)).found.join('\n'), /is asked for 2 times/);
  assert.match(cached('e2e/browser.spec.ts', story.replace(', openWithBrowserCache, ', ', ')).found.join('\n'), /is the one of the kit's fixtures/);
  assert.match(cached('e2e/browser.spec.ts', `${story}\nasync function openWithBrowserCache() {}\n`).found.join('\n'), /a helper of the spec's own/);
  assert.match(cached('e2e/browser.spec.ts', story.replace(call, `${call}  await visit.context.route(/elsewhere/, (route) => route.abort());\n`)).found.join('\n'), /switches that cache off/);

  // The kit's guard is the wide one: every address that is not this machine's, and a counter's hosts.
  const fixtures = read('e2e/fixtures.ts');
  const guard = fixtures.slice(fixtures.indexOf('export async function prepareContext('), fixtures.indexOf('\n}\n', fixtures.indexOf('export async function prepareContext(')));
  assert.match(guard, /\(url\) => \/\^https\?:\$\/\.test\(url\.protocol\) && url\.origin !== local,/, 'e2e/fixtures.ts: prepareContext stops every address that is not this machine\'s');
  assert.match(guard, /await context\.route\(isCounter, /, 'e2e/fixtures.ts: prepareContext stops a counter\'s hosts');
  assert.equal(guard.split("route.abort('blockedbyclient')").length - 1, 2, 'e2e/fixtures.ts: prepareContext refuses both before they leave the browser');

  // The rule fails for a context that is left without the guard, and for a guard that is not the kit's.
  const spec = read('e2e/theme.spec.ts');
  const broken = (change) => {
    const changed = change(spec);
    assert.notEqual(changed, spec);
    return unguarded('e2e/theme.spec.ts', changed).found.join('\n');
  };
  assert.match(broken((code) => code.replace(/\n {2}await prepareContext\(context\);\n/, '\n')), /e2e\/theme\.spec\.ts:\d+: a browser context without the kit's guard/);
  assert.match(broken((code) => code.replace(/\n {2}await prepareContext\(context\);\n/, '\n  await context.route(/elsewhere/, (route) => route.abort());\n')), /without the kit's guard/);
  assert.match(broken((code) => code.replace(', prepareContext, ', ', ')), /is the one of the kit's fixtures/);
  assert.match(broken((code) => `${code}\nasync function prepareContext(context: BrowserContext) {}\n`), /a guard of the spec's own/);
});

test('no browser that the site\'s own tests start asks another host for anything: such a request is refused before it is sent', () => {
  // The page links the publisher's documents, the repository and the sources of the credits, and a test
  // that follows the wrong link would ask one of them for a file. The kit's fixtures fail such a test,
  // and by then the request is sent. e2e/home.ts refuses it before that: in the context a test is given,
  // and in every context a spec opens itself, on the line after the kit's guard. The one browser that
  // the kit's fixtures start for a spec (the test above) has no route, and needs none for this: no
  // host but this machine's is found in it, and a request to another ends before a connection is made.
  const home = read('e2e/home.ts');
  assert.match(
    home,
    /\n {2}const \{ origin \} = new URL\(home\);\n {2}await context\.route\(\n {4}\(url\) => \/\^https\?:\$\/\.test\(url\.protocol\) && url\.origin !== origin,\n {4}\(route\) => route\.abort\('blockedbyclient'\),\n {2}\);\n/,
    'e2e/home.ts: keepAtHome refuses every address but the build\'s own',
  );
  assert.match(
    home,
    /\nexport const test = kit\.extend\(\{\n {2}context: async \(\{ context, baseURL \}, hand\) => \{\n {4}await keepAtHome\(context, baseURL\);\n {4}await hand\(context\);\n {2}\},\n\}\);\n/,
    'e2e/home.ts: the context a test is given is kept at home before the kit or a test sets a route in it',
  );
  assert.match(home, /\nimport \{ game, test as kit \} from '\.\/fixtures\.ts';\n/, 'e2e/home.ts: its test is the kit\'s, which watches the page');
  // A text that no table has is no filter for a locator: the helper throws.
  assert.match(home, /\n {2}if \(words === undefined\) throw new Error\(/, 'e2e/home.ts: text() throws for a key that neither table has');

  const kit = new Set(Object.keys(readJson('kit.json').files));
  const specs = walk('e2e').filter((file) => !kit.has(file) && file.endsWith('.spec.ts'));
  assert.deepEqual(specs.toSorted(), ['e2e/ai.spec.ts', 'e2e/browser.spec.ts', 'e2e/cards.spec.ts', 'e2e/everdell.spec.ts', 'e2e/first-visit.spec.ts', 'e2e/kind-order.spec.ts', 'e2e/players.spec.ts', 'e2e/second-language.spec.ts', 'e2e/theme.spec.ts', 'e2e/uses.spec.ts']);
  /** What is wrong with a spec of the site's own. */
  const problems = (file, code) => {
    const found = [];
    if (!/\nimport \{ keepAtHome, test, text \} from '\.\/home\.ts';\n/.test(code)) found.push(`${file}: test, text and keepAtHome are the ones of e2e/home.ts`);
    if (/import \{[^}]*\btest\b[^}]*\} from '\.\/fixtures\.ts'/.test(code)) found.push(`${file}: the kit's test gives a context that is not kept at home`);
    if (/import \{[^}]*\} from '@playwright\/test'/.test(code)) found.push(`${file}: Playwright's own test has neither the kit's watch nor a context kept at home (its types alone are taken)`);
    if (/\b(const|let|var|function) text\b/.test(code) || /texts\.en!?\[[^\]\n]*\]!/.test(code)) found.push(`${file}: a text looked up past the helper, which throws for a key that is not there`);
    const lines = code.split('\n');
    for (const [index, line] of lines.entries()) {
      if (!line.includes('.newContext(')) continue;
      if (!/^\s*await keepAtHome\(context, (baseURL|testInfo\.project\.use\.baseURL)\);$/.test(lines[index + 2] ?? '')) found.push(`${file}:${index + 1}: a browser context that is not kept at home`);
    }
    return found;
  };
  let made = 0;
  for (const file of specs) {
    const code = read(file);
    made += code.split('.newContext(').length - 1;
    assert.deepEqual(problems(file, code), []);
  }
  assert.ok(made >= 3, `only ${made} contexts found: the pattern does not fit the tests`);

  // The rule fails for a spec that takes the kit's test, looks a text up itself or opens a context and leaves it open.
  const spec = read('e2e/theme.spec.ts');
  const broken = (change) => {
    const changed = change(spec);
    assert.notEqual(changed, spec);
    return problems('e2e/theme.spec.ts', changed).join('\n');
  };
  assert.match(broken((code) => code.replace("import { keepAtHome, test, text } from './home.ts';", "import { keepAtHome, text } from './home.ts';\nimport { test } from './fixtures.ts';")), /are the ones of e2e\/home\.ts[\s\S]*not kept at home/);
  assert.match(broken((code) => code.replace("import { keepAtHome, test, text } from './home.ts';", "import { keepAtHome, test } from './home.ts';\nconst text = (key: string) => game.texts.en![key]!;")), /looked up past the helper/);
  assert.match(broken((code) => code.replace(/\n {2}await keepAtHome\(context, baseURL\);\n/, '\n')), /e2e\/theme\.spec\.ts:\d+: a browser context that is not kept at home/);
  assert.match(broken((code) => `${code}\nimport { test as plain } from '@playwright/test';\n`), /Playwright's own test/);
});

// --------------------------------------------------- what a browser keeps

test('README.md says what is kept in the browser as data/browser.json lists it, point by point', () => {
  // The site keeps a few things in a visitor's browser, sets no cookie and asks a visitor nothing.
  // One list has each thing by its name (data/browser.json). e2e/browser.spec.ts walks the built
  // site against it, and this holds the README's part to it: what a reader is told and what a
  // browser is seen to hold are one list. A line of the list is a point of the README: the name,
  // where it is kept, what it holds, when it is kept and how it goes.
  const list = readJson('data/browser.json');
  const readme = read('README.md');
  const from = readme.indexOf('**What is kept in the browser.**');
  const to = readme.indexOf('**How a correction is suggested.**');
  assert.ok(from >= 0 && to > from, 'README.md, "A second language": the part "What is kept in the browser"');
  const part = readme.slice(from, to);
  const point = (entry) => `- \`${entry.name}\` (${entry.in}): ${entry.holds}. Kept ${entry.when}. ${entry.gone}`;
  /** What is wrong between the README's part and a list. */
  const wrong = (kept, more) => {
    const found = [];
    const words = part.replace(/\s+/g, ' ');
    const points = part.split(/\n(?=- )/).slice(1).map((lines) => lines.split('\n\n')[0].replace(/\s+/g, ' '));
    for (const entry of [...kept, ...more]) if (!points.includes(point(entry))) found.push(`README.md does not say: ${point(entry)}`);
    for (const said of points) if (![...kept, ...more].some((entry) => point(entry) === said)) found.push(`README.md has a point that data/browser.json does not: ${said}`);
    // What the site keeps as it is stands before the sentence about a second language, the rest after it.
    const second = words.indexOf('With a second language, one name more:');
    if (second < 0) found.push('README.md: the sentence that begins what a second language adds');
    for (const entry of kept) if (words.indexOf(point(entry)) > second) found.push(`README.md says under a second language what the site keeps as it is: ${entry.name}`);
    for (const entry of more) if (words.indexOf(point(entry)) < second) found.push(`README.md says of the site as it is what a second language adds: ${entry.name}`);
    return found;
  };
  assert.deepEqual(wrong(list.kept, list.withASecondLanguage), []);
  // No cookie and no database: the list has none, and the part says so first.
  assert.deepEqual([list.cookies, list.databases], [[], []], 'data/browser.json lists a cookie or a database, and README.md says that there is none');
  assert.ok(part.replace(/\s+/g, ' ').startsWith('**What is kept in the browser.** No cookie and no database, at any moment of a visit.'), 'README.md: the part begins with what is not kept');
  // The names are the site's own: under its base path, but for the worker's file and for the theme,
  // whose name the kit gives no folder (src/kit/core/pages.ts): a site of the host that is built on
  // the same kit follows one choice, and the list says so of that name and of no site by name. The
  // words for the theme's choices are the ones on the page.
  const words = (key) => game.texts.en[key] ?? en[key];
  for (const entry of [...list.kept, ...list.withASecondLanguage]) {
    if (entry.name === 'kit:theme' || entry.in === 'service workers') continue;
    assert.ok(entry.name.startsWith(`kit:${game.site.basePath}:`), `data/browser.json: ${entry.name} is not under the site's base path`);
  }
  const theme = list.kept.find((entry) => entry.name === 'kit:theme');
  assert.match(theme.holds, /built on the same kit would follow the choice$/, 'data/browser.json: the theme\'s name is shared by the kit\'s design, with a site built on the same kit');
  assert.doesNotMatch(theme.holds, /card search/, 'data/browser.json: what is kept for the theme names no other site as one that reads it');
  assert.equal(theme.when, `at a press on "${words('theme.light')}" or "${words('theme.dark')}"`);
  assert.equal(theme.gone, `A press on "${words('theme.system')}" removes it.`);
  assert.deepEqual(list.withASecondLanguage.map((entry) => entry.name), [`kit:${game.site.basePath}:language`]);
  // Both documents name the list and the spec that walks it.
  const notes = read('CLAUDE.md').replace(/\s+/g, ' ');
  for (const [file, text] of [['README.md', part.replace(/\s+/g, ' ')], ['CLAUDE.md', notes]]) {
    for (const name of ['`data/browser.json`', '`e2e/browser.spec.ts`']) assert.ok(text.includes(name), `${file} names ${name}`);
  }

  // The rule fails for a line the README lacks, for a point the list lacks, for other words and for a point in the wrong place.
  const [first, ...rest] = list.kept;
  assert.match(wrong([...list.kept, { name: 'kit:/eversearch/:deck', in: 'local storage', holds: 'a deck', when: 'at a press', gone: 'It stays.' }], list.withASecondLanguage).join('\n'), /README\.md does not say: - `kit:\/eversearch\/:deck`/);
  assert.match(wrong(rest, list.withASecondLanguage).join('\n'), /README\.md has a point that data\/browser\.json does not: - `kit:theme`/);
  assert.match(wrong([{ ...first, gone: 'It stays for ever.' }, ...rest], list.withASecondLanguage).join('\n'), /does not say: - `kit:theme`[\s\S]*has a point that data\/browser\.json does not/);
  assert.match(wrong([...list.kept, ...list.withASecondLanguage], []).join('\n'), /says under a second language what the site keeps as it is: kit:\/eversearch\/:language/);
});

// ----------------------------------------------------------------- publishing

/** The site's workflow: its own file, which `npm run kit:update` leaves alone. */
const WORKFLOW = '.github/workflows/site.yml';

/**
 * Whether a push to `main` publishes the site. It does. This is the one word to change here, together with
 * `deploy.onPush` in src/game/config.ts, on the day the site has to stay down while its repository is
 * still public (README.md, "How to take this site down", step 2): the test below then holds that a push
 * publishes nothing, and the run of that commit is green.
 */
const ON_PUSH = true;

test('the site is published from main: on a push to it or a run by hand there, and by nothing else', () => {
  assert.deepEqual(game.deploy, { branch: 'main', onPush: ON_PUSH }, 'deploy in src/game/config.ts');
  const deploy = deployOf(game);
  const runs = [
    ['push', 'refs/heads/main', ON_PUSH],
    ['workflow_dispatch', 'refs/heads/main', true],
    ['push', 'refs/heads/another-branch', false],
    ['push', 'refs/heads/main-2', false],
    ['push', 'refs/tags/main', false],
    ['workflow_dispatch', 'refs/heads/another-branch', false],
    ['pull_request', 'refs/pull/1/merge', false],
    ['pull_request', 'refs/heads/main', false],
    ['pull_request_target', 'refs/heads/main', false],
    ['schedule', 'refs/heads/main', false],
    ['', '', false],
  ];
  for (const [event, ref, publish] of runs) assert.equal(publishes(deploy, event, ref).publish, publish, `${event || 'no event'} on ${ref || 'no ref'}`);

  // The script the workflow asks gives the same answers, with the run named as GitHub names it.
  const ask = (event, ref) => execFileSync(process.execPath, ['scripts/publish.mjs'], { cwd: root, encoding: 'utf8', env: { ...process.env, GITHUB_EVENT_NAME: event, GITHUB_REF: ref, GITHUB_OUTPUT: '' } });
  assert.match(ask('push', 'refs/heads/main'), ON_PUSH ? /^This run publishes the site: a push to main/ : /^This run does not publish the site: a push to main is built and tested/);
  assert.match(ask('workflow_dispatch', 'refs/heads/main'), /^This run publishes the site: run by hand on main/);
  assert.match(ask('push', 'refs/heads/another-branch'), /^This run does not publish the site: this is another-branch/);
  assert.match(ask('pull_request', 'refs/pull/1/merge'), /^This run does not publish the site: a pull request/);

  // The workflow is the site's own file. It may publish on the script's word alone: the step that hands
  // the site over and the job that puts it out both wait for it. The kit's test/workflow.test.mjs holds
  // that for every workflow of the repository; this one holds the shape of the site's: what starts a
  // run, its three kinds of job, the checks before the build is handed on, and who may write to Pages.
  // The test after this one holds the jobs of the browser tests and what the last job waits for.
  const workflow = read(WORKFLOW);
  assert.match(workflow, /\non:\n {2}push:\n {4}branches:\n {6}- "\*\*"\n {2}pull_request:\n {2}workflow_dispatch:\n/, 'every push and every pull request is built and tested');
  assert.match(workflow, /\n {6}- name: [^\n]+\n {8}id: publish\n {8}run: node scripts\/publish\.mjs\n/, 'a step asks scripts/publish.mjs');
  assert.match(workflow, /\n {4}outputs:\n {6}publish: \$\{\{ steps\.publish\.outputs\.publish \}\}\n/, 'the build job hands the answer on');
  const uses = [...workflow.matchAll(/\n( +)(?:- )?uses: actions\/(upload-pages-artifact|deploy-pages)@/g)].map((match) => match[2]);
  assert.deepEqual(uses, ['upload-pages-artifact', 'deploy-pages'], 'one step hands the site over, one puts it out');
  assert.match(workflow, /\n {6}- name: Upload the site\n {8}if: steps\.publish\.outputs\.publish == 'true'\n {8}uses: actions\/upload-pages-artifact@/, 'the site is handed over only on a yes');
  assert.match(workflow, /\n {2}deploy:\n {4}if: needs\.build\.outputs\.publish == 'true'\n {4}needs: \[build, browser-tests\]\n/, 'the job that puts the site out runs only on a yes');
  const jobs = workflow.slice(workflow.indexOf('\njobs:\n')).split('\n').filter((line) => /^ {2}\S+:$/.test(line)).map((line) => line.trim());
  assert.deepEqual(jobs, ['build:', 'browser-tests:', 'deploy:'], 'three kinds of job: one checks and builds, one runs the browser tests in parts, one publishes');
  // The checks come before the build, and the build before it is handed to anyone: a run that fails a
  // check hands nothing on, runs no browser test and publishes nothing.
  const build = workflow.slice(workflow.indexOf('\n  build:\n'), workflow.indexOf('\n  browser-tests:\n'));
  const order = ['Lint', 'Data tests', 'Unit tests', 'Build', 'Take the checksum of the build', 'Hand the build to the browser tests', 'Upload the site'].map((name) => build.indexOf(`\n      - name: ${name}`));
  assert.ok(order.every((at, index) => at > 0 && (index === 0 || at > order[index - 1])), 'lint, the tests and the build, then the build handed on and uploaded');
  // Only the job that publishes may write to Pages.
  assert.match(workflow, /\npermissions:\n {2}contents: read\n/);
  assert.equal(count(workflow, 'pages: write'), 1);
});

// ------------------------------------------------- the jobs of the browser tests

/**
 * The jobs of the workflow, read as text: no YAML reader comes with the site. The file keeps to two
 * spaces a level (a job's name at two, its keys at four, the dash of a step at six, a step's keys at
 * eight, what stands under one of them at ten), and a comment has a line to itself.
 */
function jobsOf(workflow) {
  const said = workflow.split('\n').filter((line) => !/^\s*#/.test(line));
  const jobs = [];
  for (const line of said.slice(said.indexOf('jobs:') + 1)) {
    const name = /^ {2}([\w-]+):$/.exec(line)?.[1];
    if (name) jobs.push({ name, lines: [] });
    else jobs.at(-1)?.lines.push(line);
  }
  return jobs.map(({ name, lines }) => {
    const text = lines.join('\n');
    const own = (key) => new RegExp(`^ {4}${key}: (.+)$`, 'm').exec(text)?.[1];
    const steps = `\n${text}`.split('\n      - ').slice(1).map((step) => {
      const key = (word) => new RegExp(`^(?: {8})?${word}: (.+)$`, 'm').exec(step)?.[1];
      // What stands under a key of the step: the inputs of `with`, the variables of `env`, the lines of `run: |`.
      const under = (word) => {
        const below = step.split('\n');
        const at = below.findIndex((line) => new RegExp(`^(?: {8})?${word}:`).test(line));
        const end = below.findIndex((line, index) => index > at && line.trim() !== '' && !/^ {10}/.test(line));
        return at < 0 ? [] : below.slice(at + 1, end < 0 ? below.length : end).map((line) => line.slice(10));
      };
      const value = (word, input) => new RegExp(`^${input}: (.+)$`, 'm').exec(under(word).join('\n'))?.[1];
      return {
        name: key('name'),
        id: key('id'),
        if: key('if'),
        uses: key('uses') ?? '',
        limit: Number(key('timeout-minutes') ?? NaN),
        // What the step runs: the command on the line of `run`, or the lines under `run: |`.
        run: key('run') === '|' ? under('run').join('\n') : (key('run') ?? ''),
        with: (input) => value('with', input),
        env: (variable) => value('env', variable),
      };
    });
    // The keys of the matrix, each with its list as it is written on the key's line: a key whose value
    // stands on the lines under it (`include`, `exclude`) is a key all the same, with no list here.
    const matrix = Object.fromEntries((/\n {6}matrix:\n((?: {8}.+\n)+)/.exec(`${text}\n`)?.[1] ?? '').split('\n').flatMap((line) => {
      const found = /^ {8}([\w-]+):(?: (.+))?$/.exec(line);
      return found ? [[found[1], found[2] ?? '']] : [];
    }));
    const needs = (own('needs') ?? '').replace(/^\[|\]$/g, '').split(',').map((job) => job.trim()).filter(Boolean);
    return { name, text, own, steps, matrix, needs, limit: Number(own('timeout-minutes') ?? NaN) };
  });
}

/** How a job of the browser tests runs its part: the number after the slash is GitHub's count of the jobs of the matrix. */
const ITS_PART = 'npm run test:e2e -- --shard=${{ matrix.shard }}/${{ strategy.job-total }}';
/** A step that runs browser tests, by the script or by Playwright's own command; one that builds the site. */
const RUNS_BROWSER_TESTS = /\btest:e2e\b|\bplaywright\s+test\b/;
const BUILDS = /\bnpm run build\b|\bvite build\b|\bbuild-pages\b/;
/** The functions that let a job run after one it needs has failed, or keep it from running after all have passed. */
const STATUS_FUNCTION = /\b(always|cancelled|failure|success)\s*\(/;
/** The folder of the build, as a step names it: `dist`, or `./dist`. */
const isBuildFolder = (folder) => folder === 'dist' || folder === './dist';
/** The one line that makes a checksum of a whole build, the same in the job that builds and in every job that tests. */
const CHECKSUM_OF = /^sum="\$\((find dist -type f -print0 \| LC_ALL=C sort -z \| xargs -0 sha256sum \| sha256sum \| cut -d ' ' -f 1)\)"$/m;

/**
 * What is wrong with the workflow as far as the jobs of the browser tests go; nothing when they are the
 * whole list, on the files that are published, and the site waits for every one of them. A number that
 * does not agree fails quietly on GitHub: with a part that no job runs, tests are never run and every
 * job is green.
 */
function partsProblems(workflow) {
  const jobs = jobsOf(workflow);
  const found = [];
  const named = (list) => list.map((job) => `"${job.name}"`).join(' and ') || 'none';
  const testing = jobs.filter((job) => job.steps.some((step) => RUNS_BROWSER_TESTS.test(step.run)));
  if (testing.length !== 1) return [`one job of the workflow runs the browser tests, and here it is ${named(testing)}`];
  const [tests] = testing;

  // Its command, once, and nothing that lets it pass without running or after failing.
  const running = tests.steps.filter((step) => RUNS_BROWSER_TESTS.test(step.run));
  if (running.length !== 1 || running[0].run !== ITS_PART) found.push(`"${tests.name}" runs the browser tests in one step, as "${ITS_PART}"`);
  if (running.some((step) => step.if !== undefined) || tests.own('if') !== undefined) found.push(`"${tests.name}" and its step of the browser tests have no "if": a job that leaves its tests out is green and has run nothing`);
  if (/^ *(?:- )?continue-on-error:/m.test(jobs.map((job) => job.text).join('\n'))) found.push('no job and no step has "continue-on-error": a failed test would count as passed, and the site would go out');

  // Its parts: 1, 2, 3 and so on, and nothing else in the matrix.
  const shards = (tests.matrix.shard ?? '').replace(/^\[|\]$/g, '').split(',').map((shard) => shard.trim()).filter(Boolean);
  if (Object.keys(tests.matrix).join() !== 'shard') found.push(`the matrix of "${tests.name}" has the key "shard" and no other: GitHub counts a job for every pairing of its values, and the command divides the list by that count`);
  else if (shards.length < 2 || shards.some((shard, index) => shard !== String(index + 1))) found.push(`the shards of "${tests.name}" are 1, 2, 3 and so on with none left out, and here they are [${shards.join(', ')}]`);
  if (!/^ {6}fail-fast: false$/m.test(tests.text)) found.push(`"${tests.name}" has "fail-fast: false": without it the first part that fails cancels the others, and the run names only its failing tests`);

  // The build: made once, its checksum taken, handed on and uploaded for Pages from one folder, with no
  // step between them that could change it.
  const building = jobs.filter((job) => job.steps.some((step) => BUILDS.test(step.run)));
  if (building.length !== 1 || building[0] === tests) {
    found.push(`one job builds the site and it is not "${tests.name}", which tests that build and makes none of its own; here it is ${named(building)}`);
  } else {
    const [build] = building;
    const rest = build.steps.slice(build.steps.findLastIndex((step) => BUILDS.test(step.run)) + 1);
    const [sum, handed, pages] = rest;
    const output = Object.fromEntries([...build.text.matchAll(/^ {6}([\w-]+): \$\{\{ steps\.([\w-]+)\.outputs\.sha256 \}\}$/gm)].map((line) => [line[2], line[1]]))[sum?.id];
    if (
      rest.length !== 3 || !CHECKSUM_OF.test(sum.run) || !sum.run.includes('echo "sha256=$sum" >> "$GITHUB_OUTPUT"') || sum.if !== undefined || output === undefined ||
      !handed.uses.startsWith('actions/upload-artifact@') || handed.if !== undefined || !isBuildFolder(handed.with('path')) ||
      !pages.uses.startsWith('actions/upload-pages-artifact@') || !isBuildFolder(pages.with('path'))
    ) {
      found.push(`after its build, "${build.name}" takes the checksum of dist and hands it on as an output, hands dist to the browser tests and uploads dist for Pages, in three steps and no other: a step among them could change the folder between its checksum and an upload`);
    } else {
      if (!tests.needs.includes(build.name)) found.push(`"${tests.name}" needs "${build.name}", whose build it tests`);
      const fetch = tests.steps.findIndex((step) => step.uses.startsWith('actions/download-artifact@'));
      const [fetched, compared, run] = fetch < 0 ? [] : tests.steps.slice(fetch);
      if (fetched?.with('name') !== handed.with('name') || !isBuildFolder(fetched?.with('path'))) {
        found.push(`"${tests.name}" fetches the artifact "${handed.with('name')}" into dist, the folder the tests serve`);
      } else if (
        !CHECKSUM_OF.test(compared?.run ?? '') || compared.if !== undefined ||
        compared.env('BUILT') !== `\${{ needs.${build.name}.outputs.${output} }}` ||
        !/^if \[ -z "\$BUILT" \] \|\| \[ "\$sum" != "\$BUILT" \]; then\n(?: {2}.+\n)* {2}exit 1\nfi$/m.test(compared.run)
      ) {
        found.push(`right after it has fetched the build, "${tests.name}" takes its checksum by the command of "${build.name}" and stops when it is not that job's (BUILT: \${{ needs.${build.name}.outputs.${output} }})`);
      } else if (run !== running[0]) {
        found.push(`"${tests.name}" runs the browser tests right after it has compared the checksums: a step between them could change the files that were compared`);
      }
    }
  }

  // The site goes out after every other job, and only when each has passed.
  const deploys = jobs.filter((job) => job.steps.some((step) => step.uses.startsWith('actions/deploy-pages@')));
  if (deploys.length !== 1) found.push(`one job puts the site out with actions/deploy-pages, and here it is ${named(deploys)}`);
  for (const deploy of deploys) {
    for (const other of jobs) if (other !== deploy && !deploy.needs.includes(other.name)) found.push(`"${deploy.name}" needs "${other.name}": the site goes out after every other job of the run has passed`);
    const condition = deploy.own('if') ?? '';
    if (STATUS_FUNCTION.test(deploy.text) || /^[>|]/.test(condition)) found.push(`the "if" of "${deploy.name}" is one line and names no status function (always, cancelled, failure, success): with one, GitHub runs the job after a job it needs has failed`);
  }
  return found;
}

test('the browser tests run in jobs side by side, on the build that is published, and the site waits for every one', () => {
  // GitHub ends a job of the browser tests at its limit and a pull request waits for the slowest job, so
  // the tests run as parts of one list, each part in a job of its own: `--shard=<its number>/<the number
  // of jobs>`. What makes those jobs the whole test of what is published:
  // - one job runs the browser tests, as that command, for the shards 1, 2, 3 and so on;
  // - the site is built once. The job that builds takes a checksum of the build and hands the folder on;
  //   every job of the tests fetches it, stops when its checksum is another, and builds nothing itself.
  //   The folder that is handed on is the one that is uploaded for Pages, by the next step;
  // - the job that puts the site out needs every other job, and its `if` names no status function.
  //   The rest is GitHub's rule, which nothing here holds and no run was made to fail to see: a job
  //   whose `if` names none is skipped when a job it needs has failed, been cancelled or been
  //   skipped, and a job with a matrix has passed when every job of the matrix has. The first run on
  //   main with a red part shows it: "deploy" is skipped there.
  // This reads the letters of the workflow; a run on GitHub is what shows the jobs.
  const workflow = read(WORKFLOW);
  assert.deepEqual(partsProblems(workflow), []);

  // The rule fails for what it is there for. Each change is made to the workflow as it is.
  const changed = (from, to) => {
    const text = workflow.replace(from, to);
    assert.notEqual(text, workflow, `nothing to change: ${from}`);
    return partsProblems(text);
  };
  const one = (from, to, problem) => {
    const found = changed(from, to);
    assert.equal(found.length, 1, `${from} to ${to}:\n${found.join('\n')}`);
    assert.match(found[0], problem);
  };
  const step = (name) => new RegExp(`\\n {6}- name: ${name}\\n(?: {8,}.*\\n)+`).exec(workflow)?.[0] ?? assert.fail(`the step "${name}"`);
  const shards = jobsOf(workflow).find((job) => job.name === 'browser-tests').matrix.shard.replace(/^\[|\]$/g, '').split(', ');
  const list = (numbers) => [/^( {8}shard: )\[.*\]$/m, `$1[${numbers.join(', ')}]`];

  // A number left out (on GitHub the last job then asks for a part past the count, and fails), the first
  // number left out, a number twice in the place of another (the quiet one: a part in no job, every job
  // green), one job for everything, a number past the end.
  one(...list(shards.filter((_, index) => index !== 1)), /with none left out/);
  one(...list(shards.slice(1)), /with none left out/);
  one(...list([...shards.slice(0, -1), shards.length - 1]), /with none left out/);
  one(...list([1]), /with none left out/);
  one(...list([...shards, shards.length + 2]), /with none left out/);
  // One shard more or fewer is a whole list again: the command divides by GitHub's count of the jobs.
  assert.deepEqual(changed(...list([...shards, shards.length + 1])), []);
  assert.deepEqual(changed(...list(shards.slice(0, -1))), []);
  // A second key multiplies the jobs, and with them the number the command divides by. So does a job
  // added or taken away under "include" or "exclude", whose values stand on the lines under the key.
  one(/^( {8})(shard: \[.*\])$/m, '$1$2\n$1browser: [chromium, firefox]', /and no other/);
  one(/^( {8})(shard: \[.*\])$/m, `$1$2\n$1include:\n$1  - shard: ${shards.length + 1}`, /and no other/);
  one(/^( {8})(shard: \[.*\])$/m, '$1$2\n$1exclude:\n$1  - shard: 2', /and no other/);
  // The number written out, no part at all, Playwright's own command, a command that cannot fail.
  one('/${{ strategy.job-total }}', `/${shards.length}`, /in one step, as/);
  one(' -- --shard=${{ matrix.shard }}/${{ strategy.job-total }}', '', /in one step, as/);
  one(ITS_PART, `${ITS_PART} || true`, /in one step, as/);
  // The whole list in the job that builds as well; the tests in no job.
  one(/\n( {6})(- name: Take the checksum of the build\n)/, '\n$1- name: Browser tests\n$1  run: npm run test:e2e\n\n$1$2', /here it is "build" and "browser-tests"/);
  one(step('Browser tests against the production build'), '\n', /here it is none/);
  // Tests that are left out, and a failure that counts as passed.
  one(/^( {6}- name: Browser tests against the production build\n)/m, "$1        if: matrix.shard != 2\n", /have no "if"/);
  one(/^( {2}browser-tests:\n)/m, "$1    if: github.event_name != 'pull_request'\n", /have no "if"/);
  one(/^( {2}browser-tests:\n)/m, '$1    continue-on-error: true\n', /has "continue-on-error"/);
  one(/^( {6}- name: Browser tests against the production build\n)/m, '$1        continue-on-error: true\n', /has "continue-on-error"/);
  one(/^( {6}fail-fast: )false$/m, '$1true', /fail-fast: false/);
  one(/^ {6}fail-fast: false\n/m, '', /fail-fast: false/);

  // The build: another one in the job of the tests; a step that changes it after its checksum; another
  // folder for Pages than the one handed on; a build that is handed on only sometimes.
  one(/\n( {6})(- name: Fetch the build\n)/, '\n$1- name: Build\n$1  run: npm run build\n\n$1$2', /here it is "build" and "browser-tests"/);
  one(/\n( {6})(- name: Hand the build to the browser tests\n)/, '\n$1- name: Tidy\n$1  run: rm -r dist/art\n\n$1$2', /in three steps and no other/);
  one(/\n( {6})(- name: Upload the site\n)/, '\n$1- name: Tidy\n$1  run: rm -r dist/art\n\n$1$2', /in three steps and no other/);
  one(/( {6}- name: Upload the site\n(?: {8}.+\n)+? {10}path: )\.\/dist\n/, '$1./public\n', /in three steps and no other/);
  one(/( {6}- name: Hand the build to the browser tests\n(?: {8}.+\n)+? {10}path: )dist\n/, '$1dist/app\n', /in three steps and no other/);
  one(/( {6}- name: Hand the build to the browser tests\n)/, "$1        if: github.event_name == 'pull_request'\n", /in three steps and no other/);
  one(step('Take the checksum of the build'), '\n', /in three steps and no other/);
  one(/^ {6}files: \$\{\{ steps\.files\.outputs\.sha256 \}\}\n/m, '', /in three steps and no other/);
  // The tests: not after the build, on files from somewhere else, on files nobody compared.
  one(/^( {2}browser-tests:\n) {4}needs: build\n/m, '$1', /needs "build", whose build it tests/);
  one(/( {6}- name: Fetch the build\n(?: {8}.+\n)+? {10}name: )site\n/, '$1pages\n', /fetches the artifact "site" into dist/);
  one(/( {6}- name: Fetch the build\n(?: {8}.+\n)+? {10}path: )dist\n/, '$1site\n', /fetches the artifact "site" into dist/);
  one(step('Fetch the build'), '\n', /fetches the artifact "site" into dist/);
  one(step('Compare the fetched files with the build'), '\n', /takes its checksum by the command of "build"/);
  one(/^( {10}BUILT: )\$\{\{ needs\.build\.outputs\.files \}\}$/m, '$1${{ needs.build.outputs.publish }}', /takes its checksum by the command of "build"/);
  one(/^( {10}sum="\$\(find dist -type f)( -print0 .*\n {10}echo "Fetched:)/m, '$1 -name "*.html"$2', /takes its checksum by the command of "build"/);
  one(/^( {10}if \[ -z "\$BUILT" \] \|\| \[ "\$sum" != "\$BUILT" \]; then\n(?: {12}.+\n)*?) {12}exit 1\n/m, '$1', /stops when it is not that job's/);
  one(/\n( {6})(- name: Browser tests against the production build\n)/, '\n$1- name: Tidy\n$1  run: rm -r dist/art\n\n$1$2', /right after it has compared the checksums/);

  // The site: out before the tests, or after a failed one.
  one('needs: [build, browser-tests]', 'needs: [build]', /"deploy" needs "browser-tests"/);
  one('needs: [build, browser-tests]', 'needs: build', /"deploy" needs "browser-tests"/);
  const condition = /^( {2}deploy:\n {4}if: )(.*)$/m;
  one(condition, '$1always() && $2', /names no status function/);
  one(condition, '$1!cancelled() && $2', /names no status function/);
  one(condition, "$1${{ !failure() && needs.build.outputs.publish == 'true' }}", /names no status function/);
  one(condition, '$1>-\n      $2', /is one line/);
  // A job beside them, as a later change may add one: the site waits for it as well.
  one(/\n( {2}# Without a status function)/, '\n  more-checks:\n    runs-on: ubuntu-latest\n    timeout-minutes: 5\n    steps:\n      - name: Check\n        run: npm run lint\n\n$1', /"deploy" needs "more-checks"/);

  // On a person's machine nothing is cut: the script is Playwright's command for the whole list, `npm
  // test` ends with it, and a part is an argument that the workflow alone gives.
  const { scripts } = readJson('package.json');
  assert.equal(scripts['test:e2e'], 'playwright test', 'the script of the browser tests runs the whole list');
  assert.match(scripts.test, /&& npm run build && npm run test:e2e$/, '"npm test" builds and then runs the whole list');
  assert.doesNotMatch(read('playwright.config.ts'), /\bshard\b/, 'the configuration names no part: a part is the argument of a job');

  // What the two documents say of the jobs is what the workflow has. The build that is handed on is a
  // file of its run for a day, with the cards' art in it while the art is shown: README.md says so
  // where it lists what stays after the art is switched off.
  const handed = jobsOf(workflow).find((job) => job.name === 'build').steps.find((other) => other.uses.startsWith('actions/upload-artifact@'));
  assert.deepEqual([handed.with('name'), handed.with('retention-days')], ['site', '1'], 'the build is handed on as "site" and kept one day: README.md, "How to take the cards\' art off", says both');
  const readme = read('README.md').replace(/\s+/g, ' ');
  for (const sentence of [
    'then the browser tests against the build in several jobs side by side, each with a part of the list',
    'each fetches the one build, compares a checksum of what it fetched with the build\'s, and tests those files, which are the files that are published',
    'Each run hands its build to the jobs of the browser tests as a file of that run (`site`), and the workflow has GitHub keep that file one day (`retention-days: 1`)',
  ]) {
    assert.ok(readme.includes(sentence), `README.md: ${sentence}`);
  }
  const notes = read('CLAUDE.md').replace(/\s+/g, ' ');
  for (const sentence of [
    `(\`${ITS_PART.replace('${{ matrix.shard }}', '<its number>').replace('${{ strategy.job-total }}', '<the number of jobs>')}\`)`,
    'the whole list first and by itself, into a folder of the run\'s own that starts empty, as a runner of GitHub does',
    'What would be quiet is a number written twice in the place of another, or the count written out beside a shorter list',
    'A number left out is loud: the last job asks for a part past the count, and Playwright ends it with an error',
    'A job of the browser tests builds nothing: it fetches that file, stops when its checksum is not the build\'s, and tests it',
    '`deploy` needs all the others, and its `if` names no status function',
    'every test at the pace of its file (`SLOWEST_SECONDS_A_TEST_OF`: timed on a desktop, and made slower by as much as the slowest run measured on GitHub\'s runner was slower than that desktop; no file was timed on the runner)',
  ]) {
    assert.ok(notes.includes(sentence), `CLAUDE.md, "Publishing": ${sentence}`);
  }
});

/** The listings that were asked for, by their shard (the whole list: `undefined`), and when each was started and ended. */
const listings = new Map();
const listedAt = new Map();

/**
 * A folder of this run's own for what Playwright compiles while it lists the tests: empty when the first
 * listing starts, removed when the tests of this file are through.
 *
 * Playwright lists a test at the place its source map gives, and keeps the compiled specs with their maps
 * in one folder of the machine. A listing that compiles a spec first removes every file that folder has
 * for the spec, those another listing has just written among them (`clearOldCacheEntries` in
 * node_modules/playwright/lib/common/index.js); the listing whose map is gone then names each test of the
 * spec at a line of the compiled code, and the same test stands at two places in two lists. A machine
 * that has run the browser tests has the folder filled and compiles nothing; a runner of GitHub starts
 * with none, and so does every spec that was just edited. So every run starts here as a runner does,
 * with nothing compiled, and the listings keep to one rule (`listedParts`): the whole list first and by
 * itself, which compiles, and the parts after it, which read. `PWTEST_CACHE_DIR` is the name Playwright
 * reads for the folder, in the file named above; the test of the parts fails when it is not used.
 */
let compiled;
function compiledFolder() {
  compiled ??= mkdtempSync(path.join(os.tmpdir(), 'eversearch-lists-'));
  return compiled;
}
// Removed once every listing has ended, also after a test has failed on the first of them: a listing
// that is still running would write the folder anew, and it would stay on the machine.
after(async () => {
  await Promise.allSettled(listings.values());
  if (compiled) rmSync(compiled, { recursive: true, force: true });
});

/** The browser tests as Playwright lists them, whole or for one shard: a line for each, with its project, its file and its title. */
function listOf(shard) {
  if (!listings.has(shard)) {
    // No browser and no server starts for a list; "--reporter=list" keeps the answer the same on GitHub's
    // runner, where the configuration names a second reporter.
    const asked = ['node_modules/@playwright/test/cli.js', 'test', '--list', '--reporter=list', ...(shard === undefined ? [] : [`--shard=${shard}`])];
    const env = { ...process.env, PWTEST_CACHE_DIR: compiledFolder() };
    listings.set(shard, new Promise((resolve, reject) => {
      const started = performance.now();
      execFile(process.execPath, asked, { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, env }, (error, stdout) => {
        listedAt.set(shard, { started, ended: performance.now() });
        if (error) return reject(error);
        const tests = stdout.split('\n').filter((line) => /^ {2}\[[\w-]+\] › /.test(line)).map((line) => line.trim());
        const total = Number(/^Total: (\d+) tests? in \d+ files?$/m.exec(stdout)?.[1] ?? NaN);
        if (!(total > 0) || tests.length !== total) return reject(new Error(`the browser tests${shard === undefined ? '' : ` of the shard ${shard}`} are not counted: ${tests.length} lines, and "${stdout.trim().split('\n').at(-1)}"`));
        resolve(tests);
      });
    }));
  }
  return listings.get(shard);
}

/**
 * The list of every shard the workflow has, in the order of the shards. The whole list is listed before
 * any of them is started: it compiles the specs, alone, and the parts find them compiled.
 */
async function listedParts(workflow) {
  const cut = jobsOf(workflow).find((job) => job.matrix.shard !== undefined);
  assert.ok(cut, 'a job of the workflow has a matrix of shards');
  const shards = cut.matrix.shard.replace(/^\[|\]$/g, '').split(',').map((shard) => shard.trim());
  await listOf();
  return Promise.all(shards.map((shard) => listOf(`${shard}/${shards.length}`)));
}

/** The listings that were started before the whole list had ended: each of them may have compiled a spec beside it. */
function startedTooSoon(times) {
  const whole = times.get(undefined);
  return [...times].filter(([shard, { started }]) => shard !== undefined && !(whole && started >= whole.ended)).map(([shard]) => shard);
}

/** What is wrong with the parts of a list: a test in no part, a test in two, a test that is not of the list, a part without a test. */
function listProblems(whole, parts) {
  const found = [];
  const where = new Map();
  parts.forEach((part, index) => {
    if (part.length === 0) found.push(`part ${index + 1} of ${parts.length} has no test`);
    for (const line of part) where.set(line, [...(where.get(line) ?? []), index + 1]);
  });
  const all = new Set(whole);
  if (all.size !== whole.length) found.push('the list names a test twice: a line does not tell two tests apart');
  for (const line of whole) if (!where.has(line)) found.push(`in no part: ${line}`);
  for (const [line, at] of where) {
    if (at.length > 1) found.push(`in the parts ${at.join(' and ')}: ${line}`);
    if (!all.has(line)) found.push(`in part ${at[0]} and not in the list: ${line}`);
  }
  return found;
}

test('every browser test is in exactly one job: the parts that Playwright cuts are the whole list, and no test is in two', async () => {
  // Each job of the browser tests asks Playwright for one part of the list, by a number. Here Playwright
  // lists each part as the job of that number asks for it, and the whole list: every test of the list
  // is in one part and in no second one. Listing starts no browser.
  const workflow = read(WORKFLOW);
  const whole = await listOf();
  const parts = await listedParts(workflow);
  // The lists are compared line by line, a test's place among the rest of the line. They are the same
  // lists on every machine only while one listing at a time compiles (`compiledFolder`): so the whole
  // list was through before a part was started, and what it compiled is in the folder of this run.
  assert.deepEqual(startedTooSoon(listedAt), [], 'a part was listed while the whole list was still being listed: on a machine that has nothing compiled, the two remove each other\'s files and a test is listed at two places');
  assert.ok(readdirSync(compiledFolder()).length > 0, 'Playwright compiled nothing into the folder this run gave it (PWTEST_CACHE_DIR): the listings then share the machine\'s folder, which is filled here and empty on a runner');
  const problems = listProblems(whole, parts);
  assert.deepEqual(problems.slice(0, 10), [], `${problems.length} tests are not in exactly one job of the browser tests`);
  assert.equal(parts.reduce((sum, part) => sum + part.length, 0), whole.length);

  // The rule fails for a part that no job runs, a part that two run, and a part of another list.
  assert.equal(listProblems(whole, parts.slice(1)).length, parts[0].length);
  assert.match(listProblems(whole, parts.slice(1))[0], /^in no part: /);
  const twice = listProblems(whole, [...parts, parts[0]]);
  assert.equal(twice.length, parts[0].length);
  assert.match(twice[0], new RegExp(`^in the parts 1 and ${parts.length + 1}: `));
  assert.deepEqual(listProblems(whole, [...parts.slice(0, -1), [...parts.at(-1), '[desktop] › other.spec.ts:1:1 › a test of another list']]), [`in part ${parts.length} and not in the list: [desktop] › other.spec.ts:1:1 › a test of another list`]);
  assert.deepEqual(listProblems(whole, [...parts, []]), [`part ${parts.length + 1} of ${parts.length + 1} has no test`]);
  // And for a part that was started beside the whole list, or with no whole list before it.
  const ended = listedAt.get(undefined).ended;
  assert.deepEqual(startedTooSoon(new Map([[undefined, { started: 0, ended }], ['1/2', { started: ended - 1, ended: ended + 1 }], ['2/2', { started: ended, ended: ended + 1 }]])), ['1/2']);
  assert.deepEqual(startedTooSoon(new Map([['1/2', { started: 0, ended: 1 }]])), ['1/2']);

  // Which fault of the shards is quiet and which is loud, as CLAUDE.md tells them apart. With a number
  // left out, GitHub counts a job fewer and the last job asks for a part past that count: Playwright
  // ends it with an error, and the run fails. (A number written twice is the quiet one: every job is
  // green and a part is in none. The rule on the shards above is for that.)
  await assert.rejects(listOf(`${parts.length + 1}/${parts.length}`), /shard total/, 'Playwright lists a part past the number of parts: a number left out of the shards would then be a part that no job runs, in a run that is green');
});

/**
 * The seconds that GitHub's runner took for one browser test in the slowest run measured, two browsers
 * side by side, the whole list in one job: on 6 Dec 2026 a run was at test 517 after 15 minutes
 * (900 / 517 = 1.74). Two other runs of that day took 1.1 and 1.6 seconds a test. A run that is slower
 * than this is the reason to change the number, the paces below and the limit with them.
 */
const SLOWEST_SECONDS_A_TEST = 1.75;

/**
 * The same pace for one test of each spec file: a part of the list is not the list, and the tests are
 * far from alike. Timed on 6 Dec 2026 with two browsers side by side on four processors, each test by
 * its own time (the list reporter and the JSON reporter give it), a test of e2e/theme.spec.ts took 15.5
 * seconds on the wide screen and one of e2e/site.spec.ts 0.9. Each number here is the file's seconds a
 * test on the slower of its two screens, halved for the two browsers, times 1.24: the tests that
 * the run above had took 1.42 seconds a test in that timing, and 1.75 in that run. A spec file
 * that is not named is reckoned at the pace of the whole list. e2e/players.spec.ts was timed the same
 * way on 7 Dec 2026, with two browsers side by side on a machine busy with other work: 1.7 seconds a
 * test on the phone. So was e2e/second-language.spec.ts, on the same day and the same machine: 1.1
 * seconds a test on the wide screen, where the tests it skips in a site in one language are counted
 * as tests (the tests of the site as it ships run there; with a second language the others run, and it
 * is timed anew). And e2e/ai.spec.ts on 10 Dec 2026, the same way on a machine busy with other work,
 * with 42 pictures on 51 entries: 11.3 seconds a test on the phone, where the one test it skips on a
 * screen is counted as a test. Its tests walk the lists and open every entry with a picture, so it is
 * timed anew when the list is much longer. And e2e/uses.spec.ts and e2e/count.spec.ts on the same
 * day, the same way on a machine busy with other work, with the list of what the count is told of
 * use in the config: 3.6 and 1.8 seconds a test on the phone, where the tests that the kit's spec
 * skips in this site are counted as tests. The walk of the kit's spec steps through the entries of
 * a list and waits after each use, so it is timed anew when the kit's walk grows. And
 * e2e/browser.spec.ts on 12 Dec 2026, the same way on a machine busy with other work: 3.4 seconds
 * a test on the wide screen. Each of its tests makes its walk in two browsers, one after the other.
 */
const SLOWEST_SECONDS_A_TEST_OF = {
  'ai.spec.ts': 7.1,
  'browser.spec.ts': 2.1,
  'cards.spec.ts': 9,
  'count.spec.ts': 1.2,
  'everdell.spec.ts': 1.4,
  'first-visit.spec.ts': 1.2,
  'kind-order.spec.ts': 1.7,
  'players.spec.ts': 1.1,
  'second-language.spec.ts': 0.7,
  'site.spec.ts': 0.6,
  'theme.spec.ts': 9.6,
  'uses.spec.ts': 2.3,
};

/** The minutes a part of the list takes at the slowest pace measured: every test at the pace of its file. */
function slowestMinutes(part) {
  const seconds = part.reduce((sum, line) => {
    const file = / › ([\w.-]+\.spec\.ts):\d+:\d+ › /.exec(line)?.[1];
    assert.ok(file, `a line of the list names no spec file: ${line}`);
    return sum + (SLOWEST_SECONDS_A_TEST_OF[file] ?? SLOWEST_SECONDS_A_TEST);
  }, 0);
  return seconds / 60;
}

test('every job has time: its part of the browser tests twice over at the slowest pace measured, and more than its steps together', async () => {
  // GitHub ends a step at its limit, whatever the tests in it say. A run in which no test fails is then a
  // failed check: a pull request that cannot be merged, and on main a run that publishes nothing. So the
  // limit of a job of the browser tests goes by the tests of its part, and this test fails well before
  // a run meets it: as soon as a runner as slow as the slowest measured would fill more than half of it.
  const workflow = read(WORKFLOW);
  const jobs = jobsOf(workflow);
  const tests = jobs.find((job) => job.steps.some((step) => step.run === ITS_PART));
  assert.ok(tests, 'the job of the browser tests');
  const limit = tests.steps.find((step) => step.run === ITS_PART).limit;
  assert.ok(limit > 0, 'the step of the browser tests has timeout-minutes');

  // Playwright lists the tests of each part without starting a browser or a server.
  const parts = await listedParts(workflow);
  const minutes = parts.map(slowestMinutes);
  const slowest = Math.max(...minutes);
  const at = minutes.indexOf(slowest) + 1;
  assert.ok(
    limit >= 2 * slowest,
    `part ${at} of ${parts.length} of the browser tests (${parts[at - 1].length} tests) takes ${slowest.toFixed(1)} minutes at the slowest pace measured, and its step has ${limit}: ` +
      `add a number to the shards of the matrix, or give the step ${Math.ceil(2 * slowest)} minutes or more and the job with it (${WORKFLOW}, with the numbers in the comment above the jobs)`,
  );
  // The paces are of spec files that are there: a file that was renamed would be reckoned at the pace
  // of the whole list, and a pace would stand here for nothing.
  for (const file of Object.keys(SLOWEST_SECONDS_A_TEST_OF)) assert.ok(existsSync(path.join(root, 'e2e', file)), `SLOWEST_SECONDS_A_TEST_OF names e2e/${file}, which is not there`);

  // Every job has a limit, above its steps' limits together: no step that is inside its own limit is
  // ended by the job's. What is left over is for the steps that have none.
  const said = [];
  for (const job of jobs) {
    assert.ok(job.limit > 0, `the job "${job.name}" has timeout-minutes`);
    const limits = job.steps.map((step) => step.limit).filter(Boolean).sort((a, b) => b - a);
    const together = limits.reduce((sum, one) => sum + one, 0);
    assert.ok(job.limit > together, `the job "${job.name}" has ${job.limit} minutes and its steps' limits are ${together} together`);
    if (limits.length > 0) said.push(`"${job.name}" ${limits.length > 1 ? `${limits.slice(0, -1).join(', ')} and ${limits.at(-1)}` : limits[0]}`);
  }

  // The comment above the jobs gives the reasons with the numbers: a limit that is changed and not the
  // comment would leave reasons for limits that the file does not have.
  const comment = workflow.slice(workflow.indexOf('\n# Every job has a time limit'), workflow.indexOf('\njobs:\n')).replace(/\n#(?: |$)/gm, ' ').replace(/\s+/g, ' ');
  assert.ok(comment.includes(`more than its steps' limits together (${said.join(', ')})`), `the comment names the limits of the steps of each job: ${said.join(', ')}`);
  assert.ok(comment.includes(`The step of the tests has ${limit} minutes in each job`), `the comment says how long a part may take: ${limit} minutes`);
  assert.ok(comment.includes(`the list is cut into ${['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'][parts.length] ?? parts.length} parts`), `the comment says how many parts the list is cut into: ${parts.length}`);
});

test('the addresses of the site are the ones it is published at', () => {
  const { site } = game;
  assert.equal(`${site.origin}${site.basePath}`, 'https://navarog.github.io/eversearch/');
  assert.equal(site.sourceUrl, 'https://github.com/navarog/eversearch');
  assert.equal(site.licence.url, `${site.sourceUrl}/blob/${deployOf(game).branch}/LICENSE`, 'the licence file on the branch the site is published from');
  assert.ok(statSync(path.join(root, 'LICENSE')).isFile());
});

// ------------------------------------------------- repositories and machines

/** The files of the site that are not the kit's: what a reader of the repository reads as this site's word. */
function ownFiles() {
  const kit = new Set(Object.keys(readJson('kit.json').files));
  const files = ['README.md', 'CLAUDE.md', 'NOTICE', 'LICENSE', 'package.json', ...walk('.github'), ...walk('src/game'), ...walk('data'), ...walk('public'), ...walk('test'), ...walk('e2e')];
  return files.filter((file) => !kit.has(file) && /\.(md|json|tsv|ts|tsx|mjs|css|svg|txt|yml)$|^(NOTICE|LICENSE)$/.test(file));
}

/**
 * The repositories and sites on GitHub that this repository may name in an address, each with how it is
 * known to be there. A test cannot ask GitHub: a new address is added here by someone who has looked.
 */
const ON_GITHUB = {
  'navarog/eversearch': 'this site and its repository',
  'navarog/wingsearch': 'the owner\'s card search for Wingspan',
  'navarog/wyrmsearch': 'the owner\'s card search for Wyrmspan',
  'navarog/finsearch': 'the owner\'s card search for Finspan',
  'navarog/expeditions': 'the owner\'s card search for Expeditions',
  'react/react': 'React, in the credits: the repository its package names (the older address, facebook/react, leads there)',
  'googlefonts/atkinson-hyperlegible-next': 'the font, in its licence text and the credits: the repository answered at this address, public, on 4 December 2026',
  'undercasetype/fraunces': 'the font, in its licence text and the credits: the repository answered at this address, public, on 4 December 2026',
  'tadeaustria/everdellscore': 'a card list made by a player, in the credits and the record of the lists: the repository answered at this address, public, on 5 December 2026',
  'ymichael/everdell': 'a card list made by a player, in the credits and the record of the lists: the repository answered at this address, public, on 5 December 2026',
  'anwealso/everdell-ai': 'a card list made by a player, in the credits and the record of the lists: the repository answered at this address, public, on 5 December 2026',
  'philliparaujo/everdell': 'a card list made by a player, in the credits and the record of the lists: the repository answered at this address, public, on 5 December 2026',
  'game-icons/icons': 'the set of the two marks, in their record and the credits: its files were fetched from this address without a login on 4 December 2026 (data/icons/fetched.tsv has the line of each fetch)',
};
/** Repositories that are not public. They may be named, as what the site is built from; never as an address. */
const NOT_PUBLIC = ['cardsearch-kit', 'everdell-data'];

test('nothing links a repository that is not there, and the repositories that are not public are named without an address', () => {
  // "docs.github.com/en/pages" is GitHub's documentation, not a repository: the host stands alone.
  const address = /(?<![\w.-])(?:https?:\/\/)?(?:www\.)?(?:github\.com|raw\.githubusercontent\.com)\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)|https?:\/\/([a-z0-9-]+)\.github\.io\/([A-Za-z0-9_.-]+)/g;
  const named = new Map();
  for (const file of ownFiles()) {
    // This file's own lists are words, not addresses; the lock file is npm's.
    for (const found of read(file).matchAll(address)) {
      const repository = `${found[1] ?? found[3]}/${(found[2] ?? found[4]).replace(/\.git$/, '')}`.toLowerCase();
      if (!named.has(repository)) named.set(repository, file);
    }
    for (const line of read(file).split('\n')) {
      for (const name of NOT_PUBLIC) {
        if (file === 'test/publish.test.mjs') continue;
        assert.doesNotMatch(line, new RegExp(`(https?:)?//[^\\s"'<>)]*${name}|\\]\\([^)]*${name}`), `${file}: ${name} is not public and has no address: name it without a link`);
      }
    }
  }
  for (const [repository, file] of named) assert.ok(ON_GITHUB[repository], `${file} names github.com/${repository}: is it there? Add it to ON_GITHUB with how you know`);
  // The two the site itself points at: its repository, and the sister sites in the footer.
  assert.ok(named.has('navarog/eversearch'));
  for (const other of game.site.otherSites) assert.match(other.url, /^https:\/\/navarog\.github\.io\/(wingsearch|wyrmsearch|finsearch|expeditions)\/$/, other.name);
  assert.ok(Object.keys(ON_GITHUB).every((repository) => named.has(repository)), 'ON_GITHUB lists a repository that no file names');
});

test('a file speaks of the pictures the site has, and only what a model made is said to be made for it', () => {
  // The pictures of the site are AI-made (the symbols, the drawings, the ornaments and the link
  // preview), each with its record (data/sources.json, data/drawn.json). Those are what a file speaks of.
  // Words such as "the first …" or "the earlier …" before icons, drawings, symbols or pictures have
  // nothing here to point at.
  const others = /\b(first|earlier|former|previous) (icons|drawings|symbols|pictures)\b/i;
  for (const file of ownFiles()) {
    if (file === 'data/cards.json') continue; // the entries are the publisher's words
    assert.doesNotMatch(read(file), others, `${file} speaks of pictures that are not in the repository`);
  }
  // A file says what the site has: "once had", after "the site" or "this site", has nothing here to point at.
  const once = /\b(this|the) site once had\b/i;
  for (const file of ownFiles()) assert.doesNotMatch(read(file), once, `${file} speaks of something that is not in the repository`);
  // A credit line names who made a file. What a model made for the site says "AI-made for this site"; no
  // file says of anything, by the site's name, that it was drawn, made, created or generated for it, which
  // would name no maker. (test/pictures.test.mjs holds the credit lines of data/sources.json to the same
  // rule; this one reads every file.)
  const made = new RegExp(`\\b(drawn|made|created|generated) for ${game.site.name}\\b`);
  for (const file of ownFiles()) assert.doesNotMatch(read(file), made, `${file} says that something was made for the site, and not by whom`);
  assert.match(`A stick, drawn for ${game.site.name}`, made);
  assert.doesNotMatch('AI-made for this site, written as code', made);
});

test('no file names a folder of somebody\'s machine', () => {
  // A path that begins at the root of a disk, in the places where one is written: after a space, a quote,
  // a bracket or an equals sign. "/eversearch/" and "/card/…" are addresses of the site, not folders.
  const machine = /(^|[\s"'`(=:])\/(home|fast|Users|tmp|mnt|var|local|root|opt|srv)\/[\w.-]/m;
  for (const file of ownFiles()) {
    if (file === 'data/cards.json') continue; // the entries: held by test/everdell.test.mjs
    assert.doesNotMatch(read(file), machine, `${file} names a folder of a machine`);
  }
});

// ------------------------------------------------- the publisher's documents

test('the record names the publisher\'s fifteen documents, each with its address, day, size and SHA-256', () => {
  // The card data repository is not public. What a reader can check in its place: the publisher's
  // documents that it lists as its sources. Each is at the publisher's own address; the day is the day it
  // was downloaded, and the note on the site ("as the publisher's documents stood on …") is made of those
  // days.
  const documents = provenance.documents;
  assert.deepEqual(
    documents.map((document) => document.id),
    ['archive', 'gilded', 'core', 'pearlbrook', 'bellfaire', 'spirecrest', 'newleaf', 'mistwood', 'duo-index', 'duo-rules', 'emerland-index', 'emerland-rules', 'farshore-rules', 'silverfrost-rules', 'promo-page'],
  );
  for (const document of documents) {
    const { id } = document;
    assert.deepEqual(Object.keys(document).filter((key) => key !== 'linkedFrom'), ['id', 'title', 'url', 'fetched', 'bytes', 'sha256', 'pages'], id);
    assert.match(document.url, /^https:\/\/(cdn\.shopify\.com\/s\/files\/1\/0559\/8245\/6947\/files\/[\w.-]+\.pdf\?v=\d+|tycoongames\.com\/products\/[\w-]+)$/, `${id}: the publisher's own address`);
    if (document.linkedFrom !== undefined) assert.match(document.linkedFrom, /^https:\/\/tycoongames\.com\/(products|pages)\/[\w-]+$/, `${id}: the page of the publisher that links it`);
    assert.match(document.fetched, /^20\d\d-\d\d-\d\d$/, `${id}: the day it was downloaded`);
    assert.match(document.sha256, /^[0-9a-f]{64}$/, `${id}: its SHA-256`);
    assert.ok(Number.isInteger(document.bytes) && document.bytes > 1000, `${id}: its size`);
    // A PDF has its pages; the one web page has none.
    assert.equal(document.pages === null, !document.url.includes('.pdf'), `${id}: pages`);
    assert.ok(document.title.length > 10, id);
  }
  assert.equal(new Set(documents.map((document) => document.url)).size, documents.length, 'each document once');
  assert.equal(new Set(documents.map((document) => document.sha256)).size, documents.length, 'no two documents are the same file');
  // The list is the import's and not typed: its checksum as the import wrote it. Without the data
  // repository this is what tells a changed address, size or SHA-256 from the one that was copied.
  assert.equal(
    createHash('sha256').update(JSON.stringify(documents)).digest('hex'),
    provenance.documentsWritten,
    'the list of documents is not what "npm run data:pull" wrote. Pull the data again; do not edit it.',
  );
  // The day on the site's note comes from these days and from nowhere else.
  assert.deepEqual(provenance.documentsFetched, fetchedDays(documents));
  // The documents the site links are among them, at the same address.
  for (const [id, linked] of Object.entries(DOCUMENTS)) {
    const recorded = documents.find((document) => document.id === id);
    assert.ok(recorded, `${id}: linked by the site and not in the record`);
    assert.deepEqual({ title: linked.title, url: linked.url, pages: linked.pages }, { title: recorded.title, url: recorded.url, pages: recorded.pages }, id);
  }
  for (const card of cards) assert.ok(documents.some((document) => document.id === card.doc), `${card.id}: "${card.doc}" is not in the record`);
  // The record says to a reader without the data repository what there is to check.
  assert.match(provenance.note, /is not public/);
  assert.match(provenance.note, /"documents"/);
});

test('what is said of the fifteen documents holds for each: the entries cite four, the others are rulebooks', () => {
  // The list is the data repository's list of sources, whole. An entry names the document it comes from
  // (`doc`), and that is four of them. The data repository did not use every other one: a sentence that
  // says all of them "were read for the card data" says of some what its record does not. So no text
  // says it, and the numbers in the texts are counted from the entries and the list.
  const documents = provenance.documents;
  const cited = documents.filter((document) => cards.some((card) => card.doc === document.id));
  const others = documents.filter((document) => !cited.includes(document));
  assert.deepEqual(cited.map((document) => document.id), ['archive', 'duo-index', 'emerland-index', 'promo-page']);
  // "The other {others} are rulebooks": each of them, by the title the record gives it.
  for (const document of others) assert.match(document.title, /\brulebook\b/i, `${document.id}: the page calls it a rulebook`);
  for (const document of cited) assert.doesNotMatch(document.title, /\brulebook\b/i, document.id);

  const texts = game.texts.en;
  const about = texts['es.documents.about'];
  assert.ok(about.startsWith('{count} documents of the publisher, each with its address, the day it was downloaded, its size and its SHA-256 checksum. '), about);
  assert.ok(about.includes(' The entries cite {cited} of them: {names}. The other {others} are rulebooks. '), about);
  assert.ok(about.includes(' For the card data they were used for counts of cards, for rules of the game and for checks, or not at all: those are listed for reference. '), about);
  // The sentence names the four itself, by their titles in the record, which are the titles of their rows.
  // It points at no other part of the page for them: at the foot of every page the notice links those
  // four, and above it "What goes together" links rulebooks that no entry cites, so "the ones linked at
  // the foot of the page" would be more documents than the four.
  const page = read('src/game/Site.tsx');
  const underTheList = [...page.matchAll(/<Doc id="([^"]+)"/g)].map((found) => found[1]);
  assert.deepEqual(underTheList, ['gilded', 'duo-rules', 'emerland-rules'], 'the documents that "What goes together" links');
  for (const id of underTheList) assert.ok(others.some((document) => document.id === id), `${id}: linked under the list, and cited by no entry`);
  assert.doesNotMatch(about, /\b(foot|footer|notice|below|above|under)\b/i, 'the sentence points at another part of the page for the documents the entries cite');
  // The notice says where the names and the texts are taken from: it links the documents the entries cite, and no other.
  const linked = noticeParagraphs(texts['footer.notice'])[2].filter((piece) => piece.href).map((piece) => piece.href);
  assert.deepEqual(linked, cited.map((document) => document.url));
  // The page counts the cited ones from the entries and takes their titles from the record.
  assert.ok(page.includes('const cited = documents.filter((doc) => cards.some((card) => card.doc === doc.id));'), 'Site.tsx finds the documents the entries cite');
  assert.ok(
    page.includes("say('es.documents.about', { count: documents.length, cited: cited.length, names: cited.map((doc) => apart(t, doc.title)).join(t('es.list.names')), others: documents.length - cited.length })"),
    'and hands their number and their titles to the sentence',
  );
  assert.match(about, /\{names\}/);
  assert.equal(texts['es.list.names'], '; ', 'what stands between two titles');
  for (const document of cited) assert.doesNotMatch(document.title, /;/, `${document.id}: the titles stand in the sentence with "; " between them`);

  // Nothing that a visitor or a reader of the repository is told says that all of them were read for the data.
  const said = { 'the credits page': texts['credits.intro'], 'the list of documents': about, 'the link to the list': texts['es.missing.documents'], 'the record\'s note': provenance.note, 'README.md': read('README.md'), 'CLAUDE.md': read('CLAUDE.md'), NOTICE: read('NOTICE') };
  const allRead = /(documents|fifteen)[^.]*\b(were|was) read (for|from)\b|read for the card data|the data was read from|entries were read from/i;
  for (const [where, words] of Object.entries(said)) {
    const found = allRead.exec(words.replace(/\s+/g, ' '));
    assert.equal(found?.[0], undefined, `${where}: says that every document was read for the card data`);
  }

  // The record's note gives the same numbers, counted by the import, and names the documents that the
  // data repository says it did not use.
  assert.ok(provenance.note.includes(`the entries name ${cited.length} of the ${documents.length} documents. Of the other ${others.length}, `), provenance.note);
  const unused = /and (\d+) not for the data \(([^)]*)\), listed for reference\./.exec(provenance.note);
  assert.ok(unused, 'the note names the documents that were not used for the data');
  const unusedIds = unused[2].split(', ').map((quoted) => quoted.replace(/^"|"$/g, ''));
  assert.equal(unusedIds.length, Number(unused[1]));
  for (const id of unusedIds) assert.ok(others.some((document) => document.id === id), `${id}: a document that no entry cites`);
  assert.ok(provenance.note.includes(`${others.length - unusedIds.length} for counts of cards, for rules of the game and for checks, and ${unusedIds.length} not for the data`), provenance.note);
  // The README names those documents by their titles' words, and gives the same numbers in words.
  const readme = read('README.md').replace(/\s+/g, ' ');
  assert.deepEqual(unusedIds, ['bellfaire', 'spirecrest'], 'README.md names the two: when the list changes, so do its words');
  assert.ok(readme.includes('lists fifteen documents of the publisher (`documents`)'), 'README.md, "The data": the list');
  assert.ok(readme.includes('The entries cite four of them (`doc`)'), 'README.md: the documents the entries cite');
  assert.ok(readme.includes('The other eleven are rulebooks'), 'README.md: the others');
  assert.ok(readme.includes('and two it did not use for the data and lists for reference (the Bellfaire and the Spirecrest rulebook)'), 'README.md: the two that were not used');
  assert.ok(readme.includes('says that it used nine for counts of cards, for rules of the game and for checks, and two it did not use for the data'), 'README.md: the nine that were used');
  assert.equal(documents.length, 15);
  assert.equal(others.length, 11);
  assert.equal(others.length - unusedIds.length, 9);
  // CLAUDE.md gives the same four numbers in words.
  const notes = read('CLAUDE.md').replace(/\s+/g, ' ');
  assert.ok(notes.includes('The entries cite four (`doc`). The other eleven are rulebooks'), 'CLAUDE.md: the four and the eleven');
  assert.ok(notes.includes('says that it used nine for counts of cards, for rules of the game and for checks, and two not for the data'), 'CLAUDE.md: the nine and the two');
  // NOTICE says of the two files what holds for each: an entry names its document, and the list has
  // those documents and, with them, rulebooks (every other document of the list, as held above).
  const notice = read('NOTICE').replace(/\s+/g, ' ');
  assert.ok(notice.includes('(data/cards.json names the document of each entry)'), 'NOTICE: where an entry names its document');
  assert.ok(notice.includes('data/everdell-data.json lists the documents that the entries name, and with them the rulebooks in the record of the data\'s sources.'), 'NOTICE: what the list holds');
});

test('the page\'s words about the documents take the day and the count from the record', () => {
  // The site says "as the publisher's documents stood on" a day in two places: the note on what is missing
  // and the list of the documents on the credits page. Both get the day from "documentsFetched" and the
  // count from the list (src/game/Site.tsx), so no day and no number is written into the words.
  const texts = game.texts.en;
  assert.equal(texts['es.documents.stood'], 'Card data as the publisher\'s documents stood {when}.');
  assert.match(texts['es.missing.data'], /as the publisher's documents stood \{when\}\./);
  for (const key of ['es.documents.title', 'es.documents.stood', 'es.documents.about', 'es.documents.webpage', 'es.missing.data', 'es.missing.documents']) {
    assert.doesNotMatch(texts[key].replaceAll('SHA-256', ''), /\d|fifteen/i, `${key}: a day or a number written into the words`);
  }
  assert.match(texts['es.documents.about'], /\{count\}/);
  assert.match(texts['es.missing.documents'], /\{count\}/);
  // A day of the record as the page says it in English, and the two wordings of the sentence: the page's
  // own translator writes the day (the site's English is Britain's) and has the words around it.
  const t = translatorOf('en');
  assert.equal(fetchedDay('2026-12-03', t), '3 December 2026');
  assert.equal(fetchedWhen({ first: '2026-12-03', last: '2026-12-03' }, t), 'on 3 December 2026');
  assert.equal(fetchedWhen({ first: '2026-12-03', last: '2027-01-10' }, t), 'between 3 December 2026 and 10 January 2027');
  for (const key of ['es.fetched.on', 'es.fetched.between']) assert.doesNotMatch(texts[key], /\d/, `${key}: a day written into the words`);
  // Nobody asked the publisher's addresses when the site was built, and both places say so.
  assert.match(texts['es.missing.data'], /The links to those documents were not checked when the site was built\./);
  assert.match(texts['es.documents.about'], /The links to them were not checked when the site was built\./);
  // The page takes the list from the record, by name (e2e/everdell.spec.ts compares the rows of the built
  // page with the record, value by value).
  assert.match(read('src/game/Site.tsx'), /\nimport \{ documents, documentsFetched, entries \} from '\.\.\/\.\.\/data\/everdell-data\.json';\n/);
});

const dataFolder = process.env.EVERDELL_DATA;
test('with the data repository at hand: the documents of the record are its list of sources at the recorded commit', { skip: dataFolder ? false : 'set EVERDELL_DATA to the folder of the data repository' }, () => {
  const listed = JSON.parse(execFileSync('git', ['-C', dataFolder, 'show', `${provenance.commit}:sources.json`], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })).sources;
  assert.equal(provenance.documents.length, listed.length);
  for (const [index, source] of listed.entries()) {
    const recorded = provenance.documents[index];
    assert.deepEqual(
      { ...recorded },
      { id: source.id, title: source.title, url: source.url, ...(source.linkedFrom ? { linkedFrom: source.linkedFrom } : {}), fetched: source.fetched, bytes: source.bytes, sha256: source.sha256, pages: source.pages ?? null },
      source.id,
    );
  }
});

test('the import counts what the other documents were used for, and stops at words it cannot count', () => {
  // The note says of the documents that no entry names: so many "for counts of cards, for rules of the
  // game and for checks", so many "not for the data". Both numbers are read from the data repository's
  // own words about each source: a document was used when they name a count of cards.
  const cited = new Set(['archive']);
  const record = [
    { id: 'archive', usedFor: 'Rules text of every card' },
    { id: 'gilded', usedFor: 'Card counts of the Complete Collection (p. 5)' },
    { id: 'core', usedFor: 'Base game component list (p. 5) and index names (pp. 18-21)' },
    { id: 'mistwood', usedFor: 'Farm copies and the Corrin Evertail colour pairing rule (p. 4)' },
    { id: 'bellfaire', usedFor: 'Not used for the data: its cards are in the Archive. Listed for reference.' },
  ];
  assert.deepEqual(othersUse(record, cited), { counts: ['gilded', 'core', 'mistwood'], notUsed: ['bellfaire'] });
  // A document that gave the entries a text and that no entry names, or one without a word about its
  // use: the note's sentence would be untrue of it, so nothing is written.
  assert.throws(() => othersUse([...record, { id: 'faq', usedFor: 'Rules text of three cards' }], cited), /the source "faq" is named by no entry/);
  assert.throws(() => othersUse([...record, { id: 'new' }], cited), /the source "new" is named by no entry/);
  assert.doesNotThrow(() => othersUse([...record, { id: 'faq', usedFor: 'Rules text of three cards' }], new Set(['archive', 'faq'])));
  assert.match(read('src/game/import.mjs'), /others = othersUse\(json\('sources\.json'\)\.sources, cited\);/);
});

/** What the data repository says each document that no entry cites was used for (`usedFor` in its sources.json). */
const USED_FOR = {
  gilded: 'Card counts of the Complete Collection (p. 5)',
  core: 'Base game component list (p. 5) and index names (pp. 18-21), to check which cards are base game',
  pearlbrook: 'Component list (p. 3) and index names (p. 8)',
  bellfaire: 'Not used for the data: its cards are in the Archive and its counts in the Gilded Book p. 5. Listed for reference.',
  spirecrest: 'Not used for the data: its cards are in the Archive and its counts in the Gilded Book p. 5. Listed for reference.',
  newleaf: 'Component list (p. 3) and index names (pp. 12-15)',
  mistwood: 'Farm copies and the Corrin Evertail colour pairing rule (p. 4)',
  'duo-rules': 'Component list: 80 Critter & Construction cards (p. 2)',
  'emerland-rules': 'Component list (p. 2); no Common/Unique, Harps (p. 3)',
  'farshore-rules': 'Component list only (p. 3): 125 main deck cards; no card list exists',
  'silverfrost-rules': 'Component list only (p. 3): 123 main deck and 27 big critter cards; no card list exists',
};

test('with the data repository at hand: what the site says the documents were used for is what its record says of each', { skip: dataFolder ? false : 'set EVERDELL_DATA to the folder of the data repository' }, () => {
  // The site says of the documents that no entry cites: "used for counts of cards, for rules of the game
  // and for checks, or not at all: those are listed for reference". The data repository says of every
  // source what it was used for (`usedFor`); the note of the record has the numbers and the names as the
  // import counted them.
  const listed = JSON.parse(execFileSync('git', ['-C', dataFolder, 'show', `${provenance.commit}:sources.json`], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })).sources;
  for (const source of listed) assert.equal(typeof source.usedFor, 'string', `${source.id}: the data repository says what it was used for`);
  const { counts, notUsed } = othersUse(listed, new Set(cards.map((card) => card.doc)));
  assert.ok(
    provenance.note.includes(`${counts.length} for counts of cards, for rules of the game and for checks, and ${notUsed.length} not for the data (${notUsed.map((id) => `"${id}"`).join(', ')}), listed for reference.`),
    'the note has the numbers and the names of the record',
  );
  // The import looks for a count of cards and no further. What else a document was used for is in the
  // words below, the data repository's about each document that no entry cites, and the sentence is
  // written from them. A line that differs fails here until someone has read it and seen that the
  // sentence still holds for that document.
  const said = Object.fromEntries(listed.filter((source) => counts.includes(source.id) || notUsed.includes(source.id)).map((source) => [source.id, source.usedFor]));
  assert.deepEqual(said, USED_FOR);
  // Each use the sentence names is one the record names: a count for every document that was used, a
  // rule of the game and a check for some of them.
  for (const id of counts) assert.match(USED_FOR[id], /component list|card counts|copies/i, `${id}: a count of cards`);
  assert.deepEqual(counts.filter((id) => /\brule\b|no Common\/Unique/.test(USED_FOR[id])), ['mistwood', 'emerland-rules'], 'a rule of the game');
  assert.deepEqual(counts.filter((id) => /\bto check\b|index names/.test(USED_FOR[id])), ['core', 'pearlbrook', 'newleaf'], 'a check');
});

// ------------------------------------------------------------ taking it down

test('the README says how the site is taken down, the pages first', () => {
  const readme = read('README.md');
  const from = readme.indexOf('\n## How to take this site down\n');
  assert.ok(from > 0, 'the section "How to take this site down"');
  const section = readme.slice(from, readme.indexOf('\n## ', from + 5));
  // The order that takes the pages off the web first: unpublish, keep the workflow from publishing again,
  // then the repository; and what none of that undoes.
  const steps = ['Unpublish site', 'onPush: false', 'Change visibility', 'Delete this repository'].map((words) => section.indexOf(words));
  assert.ok(steps.every((at, index) => at > 0 && (index === 0 || at > steps[index - 1])), 'unpublish, stop the workflow, then the repository private or deleted');
  // The step that switches publishing off names the second line to change, the one in this file: without
  // it the run of that commit fails here, on a day when a red run is one thing too many.
  assert.ok(section.includes('`const ON_PUSH = true;`') && section.includes('test/publish.test.mjs'), 'the step names the line of this test that changes with deploy.onPush');
  // The line is there to be changed, in the words the step uses; on that day it reads "false".
  assert.match(read('test/publish.test.mjs'), /\nconst ON_PUSH = (true|false);\n/);
  for (const words of ['forks', 'Wayback Machine', 'search engine', 'not checked']) assert.ok(section.includes(words), `what the steps do not undo: "${words}"`);
  // Both notes are read by the public: neither speaks of a site that is still to be published.
  for (const file of ['README.md', 'CLAUDE.md']) {
    assert.doesNotMatch(read(file), /not published|until the owner says|## Before publishing|has not been asked yet|does not exist yet/i, `${file}: the notes of a site that is public`);
  }
});

// ------------------------------------------------------- NOTICE and the credits

test('NOTICE names whose work is in the repository, as the credits page does', () => {
  // The credits page is written from data/sources.json, and the kit's tests hold that list to the files in
  // public/. NOTICE is written by hand: it names every author of the list, the folder of the symbols
  // with what they are and the scripts that write them, the two marks of that folder that are icons of
  // an open set, and the licences.
  const notice = read('NOTICE').replace(/\s+/g, ' ');
  const marks = [];
  for (const asset of sources) {
    assert.ok(notice.includes(asset.author), `NOTICE does not name ${asset.author} (${asset.file ?? asset.title})`);
    if (asset.kind === 'icon') {
      assert.ok(notice.includes(`${asset.file.split('/').slice(0, 2).join('/')}/`), `NOTICE does not name the folder of ${asset.file}`);
      if (asset.madeByModel === undefined) {
        // A mark is someone's icon under an open licence, as it was fetched: NOTICE names the file, its
        // artist, the set, the licence and where the fetched file is, and calls it no model's.
        marks.push(asset.file.split('/').at(-1));
        assert.deepEqual({ licence: asset.licence, permission: asset.permission, ground: asset.ground }, { licence: 'CC-BY-3.0', permission: undefined, ground: undefined }, asset.file);
        assert.ok(asset.original.startsWith('data/icons/game-icons/') && existsSync(path.join(root, asset.original)), `${asset.file}: the file as it was fetched`);
        assert.match(notice, new RegExp(`${marks.at(-1).replace('.', '\\.')}\\b[^:]*\\bicons of the game-icons\\.net set \\(https://game-icons\\.net\\): [^.]*\\bby ${asset.author}\\b`), `NOTICE: ${asset.file} with its artist and its set`);
      } else {
        // A symbol is a drawing that a model wrote as code, after the look of the game's own: NOTICE says
        // both of its folder, and that no file of the publisher's is in one.
        assert.ok(asset.madeByModel.code === true && asset.licence === undefined, `${asset.file}: a symbol that is neither a drawing written by a model nor an icon of the open set`);
      }
    }
  }
  assert.deepEqual(marks, ['globe.svg', 'info.svg'], 'the icons that are no model\'s');
  assert.match(notice, /Two files of that folder are no drawing of this site and no model's work: globe\.svg and info\.svg/);
  for (const words of ['data/icons/game-icons/', 'data/icons/fetched.tsv', 'https://creativecommons.org/licenses/by/3.0/', 'the shape is unchanged', 'They stay under their own licence']) assert.ok(notice.includes(words), `NOTICE, of the two marks: "${words}"`);
  assert.match(notice, /The symbols of the site \(public\/icons\/[^)]*\) are drawings that an AI model wrote as code \([^)]+\), after the look of the games' own symbols, which are the publisher's design/);
  assert.match(notice, /No pixel and no path of a publisher's file is in them, and nothing was traced\./);
  for (const script of ['src/game/signs.mjs', 'src/game/make-signs.mjs']) assert.ok(notice.includes(script) && existsSync(path.join(root, script)), `NOTICE and ${script}`);
  const named = { 'OFL-1.1': 'SIL Open Font License 1.1', 'Public-Domain': 'public domain', MIT: 'MIT License', 'CC-BY-3.0': 'Creative Commons Attribution 3.0 licence (CC BY 3.0' };
  for (const licence of new Set(sources.flatMap((asset) => (asset.licence === undefined ? [] : [asset.licence])))) {
    assert.ok(named[licence] && notice.includes(named[licence]), `NOTICE does not name the licence ${licence}`);
  }
  // What a model made is shown on the owner's ruling, which is its permission. Nothing else in the list
  // has one: every other file is open, and NOTICE says whose the games are.
  assert.ok(sources.every((asset) => (asset.permission === undefined) === (asset.madeByModel === undefined)));
  assert.ok(notice.includes(NOT_OFFICIAL.replace('This is not', 'It is not').replace(/\.$/, '')), 'the line that the site is not official, in the words of the notice');
  assert.match(notice, /belong to Tabletop Tycoon, Inc\./);
});
