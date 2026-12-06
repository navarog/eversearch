import assert from 'node:assert/strict';
import { test } from 'node:test';
import { siteIcon, type AnyGame } from './define.ts';
import { fixtureCards, fixtureGame } from './fixture.ts';
import { makeTranslator, pickLanguage, translateCards, valueLabel } from './i18n.ts';
import {
  PICTURES_AHEAD_LIMIT,
  cardBody,
  cardMeta,
  creditsBody,
  creditsMeta,
  escapeHtml,
  fillBlock,
  headHtml,
  homeBody,
  homeMeta,
  notFoundMeta,
  noticeHtml,
  picturesSavedAhead,
  savedOnFirstVisit,
  robotsForHost,
  robotsNote,
  robotsTxt,
  sitemapXml,
  themeScript,
} from './pages.ts';

test('escapeHtml', () => {
  assert.equal(escapeHtml(`<a href="x">Tom & Jerry's</a>`), '&lt;a href=&quot;x&quot;&gt;Tom &amp; Jerry&#39;s&lt;/a&gt;');
});

test('the head of the front page', () => {
  const head = headHtml(fixtureGame, homeMeta(fixtureGame));
  assert.match(head, /<title>Fixture Search<\/title>/);
  assert.match(head, /<meta name="description" content="A game for tests\.">/);
  assert.match(head, /<link rel="canonical" href="https:\/\/example\.org\/fixture\/">/);
  assert.match(head, /<meta property="og:url" content="https:\/\/example\.org\/fixture\/">/);
  assert.match(head, /<link rel="icon" href="\/fixture\/favicon\.svg"/);
  assert.match(head, /twitter:card" content="summary"/, 'no preview picture: the small card');
  assert.doesNotMatch(head, /og:image/);
});

test('the site icon: favicon.svg when the config says nothing, the file it names, or none', () => {
  const head = (icon?: string | false) => headHtml({ ...fixtureGame, site: { ...fixtureGame.site, icon } }, homeMeta(fixtureGame));
  const tags = (html: string) => html.split('\n').filter((line) => line.includes('rel="icon"')).map((line) => line.trim());
  // Nothing said: the tag every site has had.
  assert.deepEqual(tags(headHtml(fixtureGame, homeMeta(fixtureGame))), ['<link rel="icon" href="/fixture/favicon.svg" type="image/svg+xml">']);
  assert.equal(siteIcon(fixtureGame), 'favicon.svg');
  // A file of the site's own, named with the type of its kind.
  assert.deepEqual(tags(head('mark.png')), ['<link rel="icon" href="/fixture/mark.png" type="image/png">']);
  assert.deepEqual(tags(head('site/icon.ico')), ['<link rel="icon" href="/fixture/site/icon.ico" type="image/x-icon">']);
  assert.equal(siteIcon({ site: { icon: 'mark.png' } }), 'mark.png');
  // None: the page says so, with an address that holds nothing, and names no file.
  assert.deepEqual(tags(head(false)), ['<link rel="icon" href="data:,">']);
  assert.doesNotMatch(head(false), /favicon/);
  assert.equal(siteIcon({ site: { icon: false } }), null);
});

test('a card page has its own title, description and address', () => {
  const card = fixtureCards[2]!;
  const meta = cardMeta(fixtureGame, card, 'creme-brulee');
  assert.equal(meta.title, 'Crème Brûlée · Fixture Search');
  assert.equal(meta.path, 'card/creme-brulee/');
  assert.equal(meta.description, 'Kind: Treat. Size: 1. A sweet treat worth 2 star.');
  const head = headHtml(fixtureGame, meta);
  assert.match(head, /<link rel="canonical" href="https:\/\/example\.org\/fixture\/card\/creme-brulee\/">/);
  assert.match(head, /og:title" content="Crème Brûlée · Fixture Search"/);
  const body = cardBody(fixtureGame, card);
  assert.match(body, /<h1>Crème Brûlée<\/h1>/);
  assert.match(body, /<li>Tags: Round, Soft<\/li>/);
  assert.match(body, /<p>A sweet treat worth 2 star\.<\/p>/, 'icons are spelt out');
});

test('text from the data is escaped on its way into a page', () => {
  const card = { ...fixtureCards[0]!, name: '<script>alert(1)</script>', text: '"quoted" & <b>bold</b>' };
  const page = headHtml(fixtureGame, cardMeta(fixtureGame, card, 'x')) + cardBody(fixtureGame, card);
  assert.doesNotMatch(page, /<script>alert/);
  assert.doesNotMatch(page, /<b>bold/);
  assert.match(page, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
});

test('the 404 page stays out of search engines', () => {
  const head = headHtml(fixtureGame, notFoundMeta(fixtureGame));
  assert.match(head, /<meta name="robots" content="noindex">/);
  assert.doesNotMatch(head, /canonical/);
});

test('the theme script is one self-contained statement', () => {
  const script = themeScript(fixtureGame);
  assert.doesNotMatch(script, /<\/script/);
  assert.match(script, /kit:theme/);
  // It must run without throwing where nothing is stored and the system is dark.
  const dataset: Record<string, string> = {};
  const meta = { content: '' };
  const run = new Function('document', 'localStorage', 'matchMedia', script);
  run({ documentElement: { dataset }, querySelector: () => meta }, { getItem: () => null }, () => ({ matches: true }));
  assert.equal(dataset.theme, 'dark');
  assert.equal(meta.content, '#000000');
  run({ documentElement: { dataset }, querySelector: () => meta }, { getItem: () => 'light' }, () => ({ matches: true }));
  assert.equal(dataset.theme, 'light');
});

test('sitemap and robots', () => {
  const sitemap = sitemapXml(fixtureGame, ['', 'card/a-b/']);
  assert.match(sitemap, /<loc>https:\/\/example\.org\/fixture\/<\/loc>/);
  assert.match(sitemap, /<loc>https:\/\/example\.org\/fixture\/card\/a-b\/<\/loc>/);
  assert.match(robotsTxt(fixtureGame), /Sitemap: https:\/\/example\.org\/fixture\/sitemap\.xml/);
});

test('robots.txt: the crawlers a site asks to stay out come first, then the kit\'s lines', () => {
  const kitLines = 'User-agent: *\nAllow: /\n\nSitemap: https://example.org/fixture/sitemap.xml\n';
  assert.equal(robotsTxt(fixtureGame), kitLines, 'the kit names no crawler of its own');
  assert.equal(robotsTxt({ ...fixtureGame, robots: { disallow: [] } }), kitLines);
  const asked = { ...fixtureGame, robots: { disallow: ['ExampleBot', 'Another-Bot'] } };
  // One group for all of them: a crawler keeps to the group that names it, and that one says "nothing".
  assert.equal(robotsTxt(asked), `User-agent: ExampleBot\nUser-agent: Another-Bot\nDisallow: /\n\n${kitLines}`);
});

test('robots.txt: the site\'s note stands above the group of its crawlers, every line of it a comment', () => {
  const kitLines = 'User-agent: *\nAllow: /\n\nSitemap: https://example.org/fixture/sitemap.xml\n';
  const note = '  Crawlers that gather text to train models.\n\nExampleBot: Example Corp\r\nUser-agent: *\n  Disallow: /  \n';
  const asked = { ...fixtureGame, robots: { disallow: ['ExampleBot', 'Another-Bot'], note } };
  const comments = '# Crawlers that gather text to train models.\n#\n# ExampleBot: Example Corp\n# User-agent: *\n# Disallow: /\n';
  assert.equal(robotsTxt(asked), `${comments}User-agent: ExampleBot\nUser-agent: Another-Bot\nDisallow: /\n\n${kitLines}`);
  // No line of the note is read as a rule: each begins with "#", and no line of the file is empty inside the group.
  assert.equal(robotsForHost(asked), `${comments}User-agent: ExampleBot\nUser-agent: Another-Bot\nDisallow: /fixture/\n\nSitemap: https://example.org/fixture/sitemap.xml\n`);
  assert.match(robotsNote(asked)!, /\n {2}# Crawlers that gather text to train models\.\n {2}#\n {2}# ExampleBot: Example Corp\n/);
  // A line of the note ends wherever some reader of the file may end one: at a lone carriage return, and
  // at the rarer ends of a line. What follows is a comment line of its own, never a rule.
  for (const end of ['\r', '\u2028', '\u2029', '\u0085', '\u000b', '\u000c', '\u001c']) {
    const written = robotsTxt({ ...fixtureGame, robots: { disallow: ['ExampleBot'], note: `Why.${end}User-agent: *${end}Disallow: /` } });
    assert.equal(written, `# Why.\n# User-agent: *\n# Disallow: /\nUser-agent: ExampleBot\nDisallow: /\n\n${kitLines}`, `a line ended by ${JSON.stringify(end)}`);
  }
  // Without a note the file is what it was.
  assert.equal(robotsTxt({ ...fixtureGame, robots: { disallow: ['ExampleBot'] } }), `User-agent: ExampleBot\nDisallow: /\n\n${kitLines}`);
});

test('a site in a folder of a host is told that no crawler reads its robots.txt, with the lines for the host\'s file', () => {
  const asked = { ...fixtureGame, robots: { disallow: ['ExampleBot'] } };
  // In the host's file the site speaks for its own folder only.
  assert.equal(robotsForHost(asked), 'User-agent: ExampleBot\nDisallow: /fixture/\n\nSitemap: https://example.org/fixture/sitemap.xml\n');
  assert.equal(robotsForHost(fixtureGame), 'Sitemap: https://example.org/fixture/sitemap.xml\n');
  const note = robotsNote(asked)!;
  assert.match(note, /no crawler reads it at https:\/\/example\.org\/fixture\/robots\.txt/);
  assert.match(note, /Crawlers ask for https:\/\/example\.org\/robots\.txt/);
  assert.match(note, /\n\n {2}User-agent: ExampleBot\n {2}Disallow: \/fixture\/\n\n {2}Sitemap: https:\/\/example\.org\/fixture\/sitemap\.xml\n$/);

  // A site that has the host to itself: its robots.txt is the one crawlers read, and there is nothing to say.
  const alone = { ...asked, site: { ...fixtureGame.site, basePath: '/' } };
  assert.equal(robotsForHost(alone), null);
  assert.equal(robotsNote(alone), null);
  assert.match(robotsTxt(alone), /^User-agent: ExampleBot\nDisallow: \/\n\nUser-agent: \*\nAllow: \/\n\nSitemap: https:\/\/example\.org\/sitemap\.xml\n$/);
});

test('the credits page written at build time shows each credit line', () => {
  const body = creditsBody(fixtureGame, [
    { title: 'Harbour at dawn', author: 'A. Painter', licence: 'CC-BY-4.0', credit: '"Harbour at dawn" by A. Painter <CC BY 4.0>' },
    { title: 'An old entry', author: 'Someone', licence: 'CC0-1.0' },
  ]);
  assert.match(body, /<li>Harbour at dawn, A\. Painter, CC-BY-4\.0<br>&quot;Harbour at dawn&quot; by A\. Painter &lt;CC BY 4\.0&gt;<\/li>/);
  assert.match(body, /<li>An old entry, Someone, CC0-1\.0<\/li>/);
});

test('files with the same author, licence and credit line are one entry of the credits page, with the line once', () => {
  const plate = (title: string) => ({ title, author: 'A. Painter', licence: 'Public-Domain', credit: 'A. Painter, Birds of the Coast (1842). Public domain.' });
  const body = creditsBody(fixtureGame, [
    plate('Plate 1'),
    { title: 'Harbour at dawn', author: 'A. Painter', licence: 'CC-BY-4.0', credit: 'A. Painter, Birds of the Coast (1842). Public domain.' },
    plate('Plate 2'),
    { title: 'Coin', author: 'I. Drew', licence: 'Public-Domain', credit: 'A. Painter, Birds of the Coast (1842). Public domain.' },
    plate('Plate <3>'),
    { title: 'Letter', author: 'A. Painter', permission: { by: 'A. Painter', record: 'https://example.org/letter' }, credit: 'A. Painter, Birds of the Coast (1842). Public domain.' },
  ]);
  // The three plates stand where the first of them stood; another licence or another author is another entry.
  assert.match(body, /<li>Plate 1; Plate 2; Plate &lt;3&gt;, A\. Painter, Public-Domain<br>A\. Painter, Birds of the Coast \(1842\)\. Public domain\.<\/li><li>Harbour at dawn, A\. Painter, CC-BY-4\.0<br>/);
  assert.match(body, /<li>Coin, I\. Drew, Public-Domain<br>/);
  // The line: once for the plates, once each for the two others, once for the file shown with permission.
  assert.equal(body.split('A. Painter, Birds of the Coast (1842). Public domain.').length - 1, 4);
});

test('the credits page written at build time keeps what is shown with permission apart from what is open', () => {
  const lines = [
    { title: 'Harbour at dawn', author: 'A. Painter', licence: 'CC-BY-4.0' },
    { title: 'Box front', author: 'B. Drawer', permission: { by: 'Nobody <Games>', record: 'docs/permission.md', terms: 'On this site only.' }, credit: 'Box front © Nobody Games' },
    { title: 'Board', author: 'B. Drawer', permission: { by: 'Nobody <Games>', record: 'https://example.org/fan?a=1&b=2' } },
  ];
  const body = creditsBody(fixtureGame, lines);
  assert.ok(
    body.includes(
      '<h1>Credits</h1><section data-permission><h2>Shown with permission, not open</h2>' +
        '<p>The owners of these files allowed this site to show them. That is no licence: nobody else may copy or reuse them.</p>' +
        '<ul><li>Box front, B. Drawer. Shown with the permission of Nobody &lt;Games&gt; (docs/permission.md, a file in the repository of this site). On this site only.<br>Box front © Nobody Games</li>' +
        '<li>Board, B. Drawer. Shown with the permission of Nobody &lt;Games&gt; (<a href="https://example.org/fan?a=1&amp;b=2">https://example.org/fan?a=1&amp;b=2</a>)</li></ul></section>' +
        '<h2>Under an open licence</h2><ul><li>Harbour at dawn, A. Painter, CC-BY-4.0</li></ul></main>',
    ),
    body,
  );
  // The page says in its notice, as every page of such a site does, that not everything is open.
  assert.ok(body.endsWith(`</main>${noticeHtml(fixtureGame, 2)}`), body.slice(-300));
  // With open files only there is one list and no heading for it, as there always was.
  assert.ok(creditsBody(fixtureGame, lines.slice(0, 1)).includes('<h1>Credits</h1><ul><li>Harbour at dawn, A. Painter, CC-BY-4.0</li></ul></main>'));
});

test('the notice of a site that shows files with permission says so on every page, and leads to the credits', () => {
  const said =
    '<p data-permission-notice>Some files on this site are shown with the permission of their owners and are not open: ' +
    'they may not be copied or reused. The credits name them. <a href="/fixture/credits/">Credits</a></p>';
  const plain = noticeHtml(fixtureGame);
  assert.ok(!plain.includes('data-permission-notice'), 'a site whose files are all open says nothing of the kind');
  assert.equal(noticeHtml(fixtureGame, 0), plain);
  assert.equal(noticeHtml(fixtureGame, 1), plain.replace('</footer>', `${said}</footer>`));
  for (const body of [homeBody(fixtureGame, 3), cardBody(fixtureGame, fixtureCards[0]!, 3)]) {
    assert.ok(body.endsWith(`</main>${noticeHtml(fixtureGame, 3)}`), body.slice(-300));
  }
  // The sentence stands after the site's own paragraphs and before its links.
  const own = { ...fixtureGame, site: { ...fixtureGame.site, links: [{ name: 'Rules', url: 'https://example.org/rules' }] } };
  assert.match(noticeHtml(own, 1), /<\/p><p data-permission-notice>.*<\/p><ul><li>/);
});

test("every page written at build time ends with the site's notice, whole, and the site's own links", () => {
  // As the kit words it: one paragraph with the publisher and the game in it, and no list of links.
  const plain = noticeHtml(fixtureGame);
  assert.equal(
    plain,
    '<footer class="kit-static kit-static--notice" data-notice><p>This is an unofficial fan site. It is not affiliated with or endorsed by Nobody. ' +
      'Fixture, its names, texts and art belong to Nobody.</p></footer>',
  );
  for (const body of [homeBody(fixtureGame), cardBody(fixtureGame, fixtureCards[0]!), creditsBody(fixtureGame, [])]) {
    assert.ok(body.endsWith(`</main>${plain}`), body.slice(-200));
  }
  // As a site words it: paragraphs, a link, its own links after them. Everything from the config is escaped.
  const own = {
    ...fixtureGame,
    site: { ...fixtureGame.site, publisher: 'Nobody & Sons', links: [{ name: 'Report a <wrong> card', url: 'https://example.org/report?a=1&b=2' }] },
    texts: { en: { ...fixtureGame.texts.en, 'footer.notice': 'Not endorsed by {publisher}.\n\nSee the [rules of "{game}"](https://example.org/rules.pdf).' } },
  };
  assert.equal(
    noticeHtml(own),
    '<footer class="kit-static kit-static--notice" data-notice><p>Not endorsed by Nobody &amp; Sons.</p>' +
      '<p>See the <a href="https://example.org/rules.pdf">rules of &quot;Fixture&quot;</a>.</p>' +
      '<ul><li><a href="https://example.org/report?a=1&amp;b=2">Report a &lt;wrong&gt; card</a></li></ul></footer>',
  );
});

test('fillBlock replaces what is between two markers', () => {
  assert.equal(fillBlock('a<!--s-->old<!--e-->b', '<!--s-->', '<!--e-->', 'new'), 'a<!--s-->new<!--e-->b');
  assert.throws(() => fillBlock('nothing', '<!--s-->', '<!--e-->', 'x'), /markers/);
});

test('texts: the first table that has the key wins, places are filled, plurals chosen', () => {
  const t = makeTranslator('en', [{ hello: 'Hi {name}' }, { hello: 'Hello', 'n.one': '{count} card', 'n.other': '{count} cards' }]);
  assert.equal(t('hello', { name: 'Ada' }), 'Hi Ada');
  assert.equal(t('missing.key'), 'missing.key', 'a missing text shows its key');
  assert.equal(t.has('hello'), true);
  assert.equal(t.has('nope'), false);
  assert.equal(t.plural('n', 1), '1 card');
  assert.equal(t.plural('n', 60), '60 cards');
  assert.equal(valueLabel(t, 'kind', 'toy'), 'toy', 'no label: the value itself');
});

test('pickLanguage takes the first of the visitor\'s languages the game has', () => {
  assert.equal(pickLanguage(['en', 'de'], ['fr', 'de-AT', 'en']), 'de');
  assert.equal(pickLanguage(['en', 'de'], ['fr']), 'en');
  assert.equal(pickLanguage(['en', 'pt-BR'], ['pt-br']), 'pt-BR');
});

test('translateCards lays translations over the cards and leaves the rest alone', () => {
  const cards = translateCards(fixtureCards, { f1: { name: 'Kladivo' } });
  assert.equal(cards[0]!.name, 'Kladivo');
  assert.equal(cards[0]!.text, fixtureCards[0]!.text);
  assert.equal(cards[1], fixtureCards[1]);
});

test('the pages written at build time speak the game\'s first language', () => {
  // In English the kit's own texts are used.
  assert.match(homeBody(fixtureGame), /<noscript><p>The card search needs JavaScript\./);
  assert.equal(creditsMeta(fixtureGame).title, 'Credits · Fixture Search');
  assert.match(creditsMeta(fixtureGame).description, /^Pictures, icons, fonts and software used by Fixture Search,/);
  assert.equal(notFoundMeta(fixtureGame).title, 'Nothing at this address · Fixture Search');

  // A game whose first language is another one gets its own words, and English only where it has none.
  const slovak = {
    ...fixtureGame,
    languages: ['sk', 'en'] as const,
    texts: {
      ...fixtureGame.texts,
      sk: {
        'page.noScript': 'Hľadanie potrebuje JavaScript & nič viac.',
        'credits.title': 'Zdroje',
        'credits.description': 'Obrázky a písma, ktoré používa {site}.',
      },
    },
  };
  assert.match(homeBody(slovak), /<noscript><p>Hľadanie potrebuje JavaScript &amp; nič viac\.<\/p>/);
  assert.equal(creditsMeta(slovak).title, 'Zdroje · Fixture Search');
  assert.equal(creditsMeta(slovak).description, 'Obrázky a písma, ktoré používa Fixture Search.');
  assert.match(creditsBody(slovak, []), /<h1>Zdroje<\/h1>/);
  assert.equal(notFoundMeta(slovak).title, 'Nothing at this address · Fixture Search', 'no Slovak text for it: English');
});

test('pictures are saved for offline use ahead of time only while they are few', () => {
  const small = [
    { file: 'art/a.svg', bytes: 3_000 },
    { file: 'art/b.webp', bytes: 40_000 },
  ];
  assert.deepEqual(picturesSavedAhead(small), ['art/a.svg', 'art/b.webp']);
  assert.deepEqual(picturesSavedAhead([]), []);
  const many = Array.from({ length: 300 }, (_, index) => ({ file: `art/${index}.webp`, bytes: 40_000 }));
  assert.deepEqual(picturesSavedAhead(many), [], '12 MB: saved as they are shown instead');
  assert.deepEqual(picturesSavedAhead([{ file: 'art/a.webp', bytes: PICTURES_AHEAD_LIMIT }]), ['art/a.webp']);
  assert.deepEqual(picturesSavedAhead([{ file: 'art/a.webp', bytes: PICTURES_AHEAD_LIMIT + 1 }]), []);
});

test('what is saved on the first visit is listed once, however many of the lists name it', () => {
  // The site icon is one of the game's icons here, and a preloaded font is named twice.
  assert.deepEqual(
    savedOnFirstVisit(['', 'app/index.js'], ['icons/star.svg', 'icons/coin.svg'], ['fonts/a.woff2', 'fonts/a.woff2'], ['icons/star.svg'], ['art/a.svg']),
    ['', 'app/index.js', 'icons/star.svg', 'icons/coin.svg', 'fonts/a.woff2', 'art/a.svg'],
  );
  assert.deepEqual(savedOnFirstVisit(['', 'app/index.js'], [], [], [], []), ['', 'app/index.js']);
});

test('the credits page written at build time keeps the pictures a model made apart from what is open and from what is shown with permission', () => {
  const ruling = { by: 'A. Owner', record: 'docs/rulings/2026-12-04-pictures.md', terms: 'Made for this site; not offered for reuse.' };
  const picture = (title: string) => ({ title, author: 'Brush 2.1', madeByModel: { model: 'Brush 2.1' }, permission: ruling, credit: 'Made by an AI model. Not the game\'s art.' });
  const lines = [
    { title: 'Harbour at dawn', author: 'A. Painter', licence: 'CC-BY-4.0' },
    picture('Baker'),
    { title: 'Box front', author: 'B. Drawer', permission: { by: 'Nobody Games', record: 'https://example.org/fan' }, credit: 'Box front © Nobody Games' },
    picture('Miller <2>'),
    { title: 'The bevel of the bar', author: 'Quill 5', madeByModel: { model: 'Quill 5', code: true }, permission: ruling, credit: 'An ornament written as code.' },
  ];
  const body = creditsBody(fixtureGame, lines);
  const where = '(docs/rulings/2026-12-04-pictures.md, a file in the repository of this site). Made for this site; not offered for reuse.';
  assert.ok(
    body.includes(
      '<h1>Credits</h1><section data-permission><h2>Shown with permission, not open</h2>' +
        '<p>The owners of these files allowed this site to show them. That is no licence: nobody else may copy or reuse them.</p>' +
        '<ul><li>Box front, B. Drawer. Shown with the permission of Nobody Games (<a href="https://example.org/fan">https://example.org/fan</a>)<br>Box front © Nobody Games</li></ul></section>' +
        '<section data-model><h2>Made by an AI model</h2>' +
        '<p>An AI model made these pictures; no person drew them. The owner of this site decided to show them. They are not offered for reuse.</p>' +
        // The two pictures of one model stand together, with the line once; what the other model wrote as code stands by itself.
        `<ul><li>Baker; Miller &lt;2&gt;, generated by the AI model Brush 2.1. Shown by the decision of A. Owner ${where}<br>Made by an AI model. Not the game&#39;s art.</li>` +
        `<li>The bevel of the bar, written as code by the AI model Quill 5. Shown by the decision of A. Owner ${where}<br>An ornament written as code.</li></ul></section>` +
        '<h2>Under an open licence</h2><ul><li>Harbour at dawn, A. Painter, CC-BY-4.0</li></ul></main>',
    ),
    body,
  );
  // A field that holds no record makes no picture a model's: such an entry stands where its permission puts it.
  const unsaid = creditsBody(fixtureGame, [{ title: 'Box back', author: 'B. Drawer', madeByModel: null as unknown as undefined, permission: ruling, credit: 'Box back' }]);
  assert.ok(unsaid.includes('<section data-permission>') && !unsaid.includes('data-model'), unsaid);
  assert.ok(unsaid.endsWith(`</main>${noticeHtml(fixtureGame, 1, 0)}`), unsaid.slice(-300));
  // The page's notice has a sentence for each: one file shown with permission, three pictures made by a model.
  assert.ok(body.endsWith(`</main>${noticeHtml(fixtureGame, 1, 3)}`), body.slice(-400));
  // With such pictures alone there is no word of permission, and the open list still has its heading.
  const alone = creditsBody(fixtureGame, [lines[0]!, lines[1]!]);
  assert.ok(!alone.includes('data-permission'), alone);
  assert.match(alone, /<h1>Credits<\/h1><section data-model>.*<\/section><h2>Under an open licence<\/h2><ul><li>Harbour at dawn/);
  assert.ok(alone.endsWith(`</main>${noticeHtml(fixtureGame, 0, 1)}`));
  // A site with no such picture has no such section, as it never had.
  assert.ok(!creditsBody(fixtureGame, [lines[0]!, lines[2]!]).includes('data-model'));
});

test('the notice of a site that shows pictures made by a model says so on every page, in a sentence of its own, and leads to the credits', () => {
  const said = '<p data-model-notice>Some pictures on this site were made by an AI model. The credits name them. <a href="/fixture/credits/">Credits</a></p>';
  const plain = noticeHtml(fixtureGame);
  assert.ok(!plain.includes('data-model-notice'), 'a site that shows no such picture says nothing of the kind');
  assert.equal(noticeHtml(fixtureGame, 0, 0), plain);
  assert.equal(noticeHtml(fixtureGame, 0, 2), plain.replace('</footer>', `${said}</footer>`));
  // Beside the sentence about files shown with permission, after it; neither stands for the other.
  assert.match(noticeHtml(fixtureGame, 1, 2), /<p data-permission-notice>[^<]*<a [^>]*>Credits<\/a><\/p><p data-model-notice>[^<]*<a [^>]*>Credits<\/a><\/p><\/footer>$/);
  assert.ok(!noticeHtml(fixtureGame, 1, 0).includes('data-model-notice'));
  for (const body of [homeBody(fixtureGame, 0, 4), cardBody(fixtureGame, fixtureCards[0]!, 0, 4)]) {
    assert.ok(body.endsWith(`</main>${noticeHtml(fixtureGame, 0, 4)}`), body.slice(-300));
  }
  // The site words the sentence; it stands before the site's links.
  const own = { ...fixtureGame, site: { ...fixtureGame.site, links: [{ name: 'Rules', url: 'https://example.org/rules' }] }, texts: { en: { ...fixtureGame.texts.en, 'footer.model': 'Pictures here are AI-made. None is the game\'s art.' } } };
  assert.match(noticeHtml(own, 0, 1), /<\/p><p data-model-notice>Pictures here are AI-made\. None is the game&#39;s art\. <a href="\/fixture\/credits\/">Credits<\/a><\/p><ul><li>/);
});

test('the credits page written at build time lists the files on a ground under a heading of the site, in no other list and with no word of a licence or a permission', () => {
  // The heading and the sentence under it are texts of the site: the kit has none for them.
  const worded: AnyGame = {
    ...fixtureGame,
    texts: { en: { ...fixtureGame.texts.en!, 'credits.ground.title': 'Pictures of the game <shown without a licence>', 'credits.ground.intro': 'Nobody gave a licence for these & nobody allowed it.' } },
  };
  const ground = { words: 'Shown by the owner of this site; taken down the same day if <Nobody> asks.', owner: 'Nobody & Sons' };
  const panel = (title: string) => ({ title, author: 'C. Inker', ground, credit: 'Art: C. Inker / Nobody.' });
  const lines = [
    { title: 'Harbour at dawn', author: 'A. Painter', licence: 'CC-BY-4.0' },
    panel('Quay'),
    { title: 'Box front', author: 'B. Drawer', permission: { by: 'Nobody Games', record: 'https://example.org/fan' }, credit: 'Box front © Nobody Games' },
    panel('Quay, small'),
    { title: 'Mole', author: 'D. Etcher', ground: { words: 'Shown until someone asks.' }, credit: 'Art: D. Etcher.' },
  ];
  const body = creditsBody(worded, lines);
  const section =
    '<section data-ground><h2>Pictures of the game &lt;shown without a licence&gt;</h2><p>Nobody gave a licence for these &amp; nobody allowed it.</p><ul>' +
    // Files that share author, owner, line and ground are one entry, and the ground is read once.
    '<li>Quay; Quay, small, C. Inker, © Nobody &amp; Sons<br>Art: C. Inker / Nobody.<br>Shown by the owner of this site; taken down the same day if &lt;Nobody&gt; asks.</li>' +
    '<li>Mole, D. Etcher<br>Art: D. Etcher.<br>Shown until someone asks.</li>' +
    '</ul></section>';
  assert.ok(body.includes(section), body);
  // After what is shown with permission, before the list that names a licence, and in neither.
  assert.match(body, /<h1>Credits<\/h1><section data-permission>.*<\/section><section data-ground>.*<\/section><h2>Under an open licence<\/h2><ul><li>Harbour at dawn, A. Painter, CC-BY-4\.0<\/li><\/ul><\/main>/);
  const permitted = /<section data-permission>.*?<\/section>/.exec(body)![0];
  assert.ok(!/Quay|Mole/.test(permitted), permitted);
  // The kit says nothing of its own about such a file: no word of a permission, of a licence, of a model.
  const said = section.replace(/Pictures of the game.*?<ul>/, '');
  assert.ok(!/permission|permitted|allowed|licen[cs]e|open|model/i.test(said), said);
  // Nobody permitted these files: the notice counts them as it counts what is open.
  assert.ok(body.endsWith(`</main>${noticeHtml(worded, 1, 0)}`), body.slice(-300));
  const alone = creditsBody(worded, [lines[0]!, lines[1]!]);
  assert.ok(!alone.includes('data-permission') && alone.endsWith(`</main>${noticeHtml(worded, 0, 0)}`), alone);
  assert.match(alone, /<h1>Credits<\/h1><section data-ground>.*<\/section><h2>Under an open licence<\/h2>/);
  // A site with no such file has no such section, as it never had: the page is what it was.
  const without = creditsBody(worded, [lines[0]!, lines[2]!]);
  assert.ok(!without.includes('data-ground'), without);
  assert.equal(without, creditsBody(fixtureGame, [lines[0]!, lines[2]!]));
  // A field that holds no record puts no file under the heading.
  assert.ok(!creditsBody(worded, [{ title: 'Pier', author: 'C. Inker', licence: 'CC0-1.0', ground: null as unknown as undefined }]).includes('data-ground'));
});
