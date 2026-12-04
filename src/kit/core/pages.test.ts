import assert from 'node:assert/strict';
import { test } from 'node:test';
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
