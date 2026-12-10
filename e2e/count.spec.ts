/**
 * The count without cookies (`count` in the config), in a browser.
 *
 * A site that names a count address counts every visit to its published host at GoatCounter. A
 * local build, a copy under another host name and a page inside a frame count nothing. So these
 * tests show the build as the published site: the fixtures answer the published address from the
 * build and the count addresses by a stand-in (`test.use({ published: true })`), and neither host
 * is ever asked. The stand-in keeps every request it is sent, whole.
 *
 * What is held, for a site with a count address: what one page load sends, to which address, and
 * that it is built from fixed words; that nothing of the page's address, its title or the page a
 * visitor came from but that page's host is in it; that it carries no cookie and no referrer
 * header and that no cookie of the answer is kept; that the site keeps no name in the browser's
 * storage that it does not keep without the count; that using the page sends nothing more; that a
 * counter which fails changes nothing for the visitor; that a hidden page waits and a frame, a
 * copy on another host and a local build send nothing; and that the page says what is counted
 * exactly where a count is sent. For a site without one: that nothing is sent anywhere and the
 * page says nothing of a count. Each claim has a control beside it that makes the stand-in speak,
 * so that a silent one cannot pass.
 *
 * A site may hand the count a list of what is used (`count.uses`). Then the site's own address is
 * told, by name, which controls a visitor used and which screens were drawn, and the tests of the
 * visit hold what they held: the visit and the page view are compared as before, and every other
 * request has to be a name of the site's list, sent bare. The last group walks the page, control
 * by control, in either kind of site: with a list each control tells its name, once for a page
 * load, and nothing a visitor typed is in any request; with no list the same walk sends nothing.
 * The page says the sentence of what it sends.
 *
 * What the tests expect comes from the config (the count addresses, the site's address and its
 * folder, the names of the view's parameters) and from the table of the kit's texts, never from
 * the kit's own functions for them. A site has one of the two groups, by whether its config names
 * an address: take the address out, build, and the other group runs.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { createServer, type AddressInfo, type Socket } from 'node:net';
import type { Locator, Page } from '@playwright/test';
import { count as countTexts } from '../src/kit/i18n/count.ts';
import { en } from '../src/kit/i18n/en.ts';
import {
  KIT_USES,
  STAND_IN_COOKIE,
  basePath,
  cardById,
  cardPath,
  cardTranslations,
  countAt,
  countsUses,
  cutOff,
  everyUse,
  expect,
  game,
  isUse,
  keptInBrowser,
  listQuery,
  listed,
  missedAtTheMiddle,
  openFilters,
  pickLanguage,
  prepareContext,
  publishedHome,
  showBuildAt,
  sources,
  standInForCounter,
  test,
  used,
  usesFor,
  type Counted,
  type Watch,
} from './fixtures.ts';

const { e2e } = game;
const VISITS = countAt.visits;
const VIEWS = countAt.views;
/** The site's host as it is published, and its folder there (`''` for a site with a host of its own). */
const LIVE = game.site.origin;
const FOLDER = basePath.split('/')[1] ?? '';
/** The name the site's page views are counted under at the second address, which several sites may share. */
const NAME = FOLDER || new URL(LIVE).hostname;
/** The list the tests work on, at the published address. */
const HOME = publishedHome + listQuery();
/** A word no card holds, to stand wherever a visitor's own words can stand. */
const WORD = 'zzsecretzz';
const first = game.languages[0]!;

/** A text of the count as the page shows it in a language: the site's own wording, else the kit's. */
const textIn = (language: string, key: keyof typeof countTexts): string => game.texts[language]?.[key] ?? game.texts[first]?.[key] ?? countTexts[key];
/**
 * What the page says is counted, in the first language: with the page view where there is a second
 * address, and with what is used where the site hands the count a list of it.
 */
const SAID_KEY = countsUses ? (VIEWS ? 'count.said.views.uses' : 'count.said.uses') : VIEWS ? 'count.said.views' : 'count.said';
const SAID = textIn(first, SAID_KEY);

type Sent = [method: string, address: string, fields: Record<string, string>];
/** What one page load sends, from the suite's own browser, which says that it is automated (`b=153`). */
const VISIT: Sent = ['POST', VISITS, { p: '/', b: '153' }];
const visitFrom = (host: string): Sent => ['POST', VISITS, { p: '/', r: host, b: '153' }];
const view = (kind: string): Sent => ['POST', VIEWS, { p: `${NAME}-view-${kind}`, e: 'true', b: '153' }];
/** The count of a page load: the visit, and the view of that kind of page where page views are counted. */
const load = (kind = 'list', visit: Sent = VISIT): Sent[] => (VIEWS ? [visit, view(kind)] : [visit]);
const sentAs = ([, address, fields]: Sent): string => `${address}?${new URLSearchParams(fields)}`;

const short = (counted: readonly Counted[]): Sent[] => counted.map(({ method, address, fields }) => [method, address, { ...fields }]);
/**
 * The visits and the page views among what the counter was sent: everything that is no name of
 * use. In a site that hands the count no list nothing is left out, so a name of use sent there
 * stands in the comparison and fails it.
 */
const visits = (counted: readonly Counted[]): Counted[] => (countsUses ? counted.filter((request) => !isUse(request)) : [...counted]);
const plain = (counted: readonly Counted[]): Sent[] => short(visits(counted));
/** A name of use as it is sent, from the suite's own browser. */
const sentAsUse = (name: string): string => `${VISITS}?p=${name}&e=true&b=153`;
/**
 * Every name of use among what the counter was sent is one of the site's list, sent bare to the
 * site's own address: the name, that it is an event, the mark of an automated browser, and no
 * other field; no body, no cookie and no referrer header.
 */
function expectNames(counted: readonly Counted[]): void {
  for (const request of counted.filter(isUse)) {
    expect(everyUse, `${request.url} is a name of the site's list`).toContain(request.fields.p);
    expect(request.url).toBe(sentAsUse(request.fields.p!));
    expect([request.method, request.body, request.headers.referer, request.headers.cookie]).toEqual(['POST', null, undefined, undefined]);
  }
}
/**
 * What a page load tells of what is drawn, with no press: the screen and the language, and for a
 * card's own address the card. Empty in a site that hands the count no list.
 */
const drawn = (kind = 'list', card?: string, language = first): string[] => [...(kind === 'card' ? usesFor('view-card', card) : usesFor(`view-${kind}`)), ...usesFor('language-shown', language)];
/**
 * Everything a request tells, as one text: its query as sent and as read, its headers and its body.
 * The count address itself is left out: it is the site's own, a line of its config, and may hold
 * the site's name.
 */
const wholeOf = ({ url, headers, body }: Counted): string => {
  const query = url.slice(url.indexOf('?') + 1);
  return [query, decodeURIComponent(query), JSON.stringify(headers), body ?? ''].join('\n');
};
const escaped = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** A problem that names a count address, and no other: what a test of a failing counter lets pass. */
const ABOUT_THE_COUNT = new RegExp([VISITS, VIEWS].filter(Boolean).map(escaped).join('|') || '(?!)');

const frames = (page: Page) => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));

/** Opens an address of the list and waits for the first cards. */
async function open(page: Page, address = HOME, options?: { referer?: string }): Promise<void> {
  await page.goto(address, options);
  await expect(page.locator('.kit-grid__item').first()).toBeVisible();
}

/**
 * The counter has heard exactly `expected` of visits and page views, also once everything the page
 * would send later has been sent: the timers the page has set for the next ten seconds of its own
 * time are run at once. Whatever else it heard is a name of the site's list (`expectNames`); in a
 * site without a list there is nothing else.
 */
async function expectCounted(page: Page, watch: Watch, expected: Sent[]): Promise<void> {
  await expect.poll(() => plain(watch.counted), { message: 'what the counter was sent' }).toEqual(expected);
  await page.clock.runFor(10_000);
  await frames(page);
  expect(plain(watch.counted), 'what the counter was sent, ten seconds on').toEqual(expected);
  expectNames(watch.counted);
}

/** A card with a text that is not the printed edition's, in a language that is not the first: where the kit's note shows. */
const noted = (() => {
  const printed: readonly string[] = game.note?.printed ?? [];
  return game.languages
    .slice(1)
    .flatMap((code) => Object.entries(cardTranslations(code) as unknown as Readonly<Record<string, Readonly<Record<string, unknown>>>>).map(([id, own]) => ({ code, id, own })))
    .find(({ own }) => Object.keys(own).some((field) => field !== '$from' && !printed.includes(((own.$from ?? {}) as Readonly<Record<string, string>>)[field] ?? '')));
})();

/** The built script and style sheets, as one text each. */
const builtFiles = (ending: string): string => {
  const folder = new URL('../dist/app/', import.meta.url);
  return readdirSync(folder)
    .filter((name) => name.endsWith(ending))
    .map((name) => readFileSync(new URL(name, folder), 'utf8'))
    .join('\n');
};
/** What only the sender and the count's texts bring into the built script. */
const OF_THE_SENDER = [countTexts['count.said'].slice(0, 38), countTexts['count.consent.title'], 'webdriver'];

test.use({ published: true });

test.beforeEach(async ({ page }) => {
  // The page's timers are Playwright's, so a test can run them ahead and see what would be sent later.
  await page.clock.install();
});

if (VISITS !== '') {
  test.describe('a site whose visits are counted without cookies', () => {
    test('a page load of the published site sends the count once, with exactly its fields, asks no other host, and the footer says what is counted', async ({ page, context, watch }) => {
      const asked = new Set<string>();
      page.on('request', (request) => asked.add(new URL(request.url()).origin));
      await open(page);
      await expectCounted(page, watch, load());
      // The request for the visit, letter for letter: a POST without a body.
      expect(watch.counted[0]).toMatchObject({ method: 'POST', url: `${VISITS}?p=%2F&b=153`, body: null });
      if (VIEWS) expect(watch.counted[1]).toMatchObject({ method: 'POST', url: sentAs(view('list')), body: null });
      // What was drawn is told after them, where the site hands the count a list of what is used:
      // the screen and the language, each by a name. A site with no list is told nothing more.
      expect(watch.counted.slice(load().length).map((request) => request.url)).toEqual(drawn().map(sentAsUse));
      expect(drawn().length > 0).toBe(countsUses);
      // Only the site and its count addresses were asked for anything, and nothing had to be stopped.
      expect([...asked].sort()).toEqual([...new Set([LIVE, ...load().map(([, address]) => new URL(address).origin)])].sort());
      expect(cutOff(context)).toEqual({ analytics: [], counter: [], elsewhere: [] });

      // The footer says it, once, in a line of its own after the notice.
      const lines = page.locator('.kit-footer [data-count-said]');
      await expect(lines).toHaveCount(1);
      await expect(lines).toHaveText(SAID);
      expect(SAID.trim().length).toBeGreaterThan(20);
      const before = await lines.evaluate((line) => line.previousElementSibling?.tagName ?? '');
      expect(before, 'it follows a paragraph of the notice').toBe('P');
      // Its type is the footer's own.
      const asTheNotice = await lines.evaluate((line) => {
        const own = getComputedStyle(line);
        const other = getComputedStyle(line.previousElementSibling!);
        return own.fontSize === other.fontSize && own.color === other.color && own.fontWeight === other.fontWeight;
      });
      expect(asTheNotice).toBe(true);
    });

    test('a card, the credits and an address that leads nowhere count the visit the same way, and nothing of the address is in it', async ({ page, watch }) => {
      const card = cardById(e2e.search.id);
      const slug = cardPath(card.id).split('/').at(-2)!;
      watch.allow(/404/);
      const pages: [kind: string, address: string, shown: string][] = [
        ['card', `${LIVE}${cardPath(card.id)}`, '.kit-dialog'],
        ['credits', `${publishedHome}credits/`, '[data-credits]'],
        ['notfound', `${publishedHome}${WORD}/${WORD}/`, '[data-not-found]'],
      ];
      const expected: Sent[] = [];
      const names: string[] = [];
      for (const [kind, address, shown] of pages) {
        await page.goto(address);
        await expect(page.locator(shown).first()).toBeVisible();
        expected.push(...load(kind));
        await expectCounted(page, watch, expected);
        await expect(page.locator('.kit-footer [data-count-said]')).toHaveText(SAID);
        // Which screen it was, and for the card which card by the id the data has, where the list names them.
        names.push(...drawn(kind, card.id));
        expect(used(watch.counted)).toEqual(names);
      }
      // Control: the card's own address and the tab's title name the card.
      expect(pages[0]![1]).toContain(slug);
      expect(slug.length).toBeGreaterThan(2);
      // A card is told by the id the data has for it, where the list names the cards, and by
      // nothing else of it: not its address and not its name, where those are other words.
      const told = usesFor('view-card', card.id).join(' ');
      for (const request of watch.counted) {
        if (!told.includes(slug)) expect(wholeOf(request)).not.toContain(slug);
        if (!told.includes(String(card.name))) expect(wholeOf(request)).not.toContain(String(card.name));
        expect(wholeOf(request)).not.toContain(WORD);
      }
    });

    test('a browser of this suite stops the count before it leaves, when nothing stands in for the counter', async ({ page, context, watch }) => {
      // The page holds the site's count address. Without the stand-in a request to it is one to
      // another host, and the fixtures stop it.
      await standInForCounter(context, 'none');
      watch.allow(ABOUT_THE_COUNT);
      const failed: [string, string][] = [];
      page.on('requestfailed', (request) => failed.push([request.url(), request.failure()?.errorText ?? '']));
      await open(page);
      // The visit, its page view, and the names of what was drawn where the site lists what is used.
      const expected = [...load().map(sentAs), ...drawn().map(sentAsUse)];
      await expect.poll(() => cutOff(context).counter.slice(0, load().length), { message: 'requests stopped by the suite' }).toEqual(expected.slice(0, load().length));
      await page.clock.runFor(10_000);
      await expect.poll(() => cutOff(context).counter, { message: 'requests stopped by the suite, ten seconds on' }).toEqual(expected);
      await page.clock.runFor(10_000);
      expect(cutOff(context).counter).toEqual(expected);
      // Stopped by the suite itself, not by a network that could not be reached.
      await expect.poll(() => failed).toEqual(expected.map((address) => [address, expect.stringContaining('net::ERR_BLOCKED_BY_CLIENT')]));
      expect(watch.counted).toEqual([]);
      // The browser says so once for each request, by its address, and the page works.
      const errors = watch.problems.filter((problem) => problem.startsWith('console error')).sort();
      expect(errors).toHaveLength(expected.length);
      [...expected].sort().forEach((address, at) => {
        expect(errors[at]).toContain('Failed to load resource: net::ERR_BLOCKED_BY_CLIENT');
        expect(errors[at]!.endsWith(` (${address})`), errors[at]).toBe(true);
      });
      await page.fill('#kit-search', e2e.search.query);
      await expect(page.locator(`.kit-grid__item[data-card-id="${e2e.search.id}"]`)).toBeVisible();
      expect(watch.problems.filter((problem) => !ABOUT_THE_COUNT.test(problem))).toEqual([]);
    });

    test('the count carries no cookie and no referrer header, and no cookie of the answer is kept', async ({ page, context, watch }) => {
      // A cookie for each count address's host is in the browser before the visit.
      const hosts = [...new Set(load().map(([, address]) => new URL(address).hostname))];
      await context.addCookies(hosts.map((domain) => ({ name: 'planted', value: 'before-the-visit', domain, path: '/', secure: true, sameSite: 'None' as const })));
      const planted = hosts.map((host) => `planted (${host})`).sort();
      await open(page);
      await expectCounted(page, watch, load());
      for (const { headers } of watch.counted) {
        expect(headers.cookie).toBeUndefined();
        expect(headers.referer).toBeUndefined();
        // What does travel with it of the page: at the most the site's host, and no path.
        expect([undefined, 'null', LIVE]).toContain(headers.origin);
      }
      // The stand-in's answer set a cookie, and the browser kept none: only the planted ones are there.
      const kept = await keptInBrowser(page);
      expect(kept.cookies).toEqual(planted);
      expect(kept.documentCookie).toBe('');

      // Control: the same request as a page would send it by default. The stand-in does see a
      // cookie and a referrer, and its own cookie is kept.
      const sent = watch.counted.length;
      await page.evaluate((address) => fetch(`${address}?p=control`, { method: 'POST', mode: 'no-cors', credentials: 'include' }), VISITS);
      await expect.poll(() => watch.counted.length).toBe(sent + 1);
      expect(watch.counted[sent]!.headers.cookie).toBe('planted=before-the-visit');
      expect(watch.counted[sent]!.headers.referer).toBe(`${LIVE}/`);
      const host = new URL(VISITS).hostname;
      await expect.poll(async () => (await keptInBrowser(page)).cookies).toEqual([...planted, `${STAND_IN_COOKIE} (${host})`].sort());
    });

    test('the count keeps nothing in the browser: every name in a storage is one the site keeps without it', async ({ page, context, watch, baseURL }) => {
      // A visit with some use of the page, on the published site and on this machine, where nothing
      // is counted: what the browser holds for the page afterwards has the same names.
      const visit = async (address: string) => {
        await open(page, address);
        await page.fill('#kit-search', e2e.search.query);
        await expect(page.locator(`.kit-grid__item[data-card-id="${e2e.search.id}"]`)).toBeVisible();
        // A theme that is picked is kept, in every site.
        await page.locator('[data-theme-choice]').last().click();
        await page.clock.runFor(10_000);
        await frames(page);
        return keptInBrowser(page);
      };
      const counted = await visit(HOME);
      await expectCounted(page, watch, load());
      const local = await visit(`${baseURL}${basePath}${listQuery()}`);
      await expectCounted(page, watch, load());
      expect(counted).toEqual(local);
      expect(counted.cookies).toEqual([]);
      expect(counted.documentCookie).toBe('');
      expect([counted.indexedDB, counted.caches, counted.workers]).toEqual([[], [], 0]);
      // The names are the kit's own, and none speaks of a count.
      const names = [...counted.localStorage, ...counted.sessionStorage];
      expect(names.length).toBeGreaterThan(0);
      for (const name of names) {
        expect(name).toMatch(/^kit:/);
        expect(name).not.toMatch(/count|goat|visit/i);
      }
      expect((await context.cookies()).length).toBe(0);
    });

    test("nothing of the page's address, its title or the page a visitor came from is in the count, but that page's host", async ({ page, watch }) => {
      // The word in every place a visitor's own words or choices can stand: the search text, each
      // parameter of the view, a parameter that is not the site's, and the fragment.
      const ids = [...new Set([...game.filters.map((filter) => filter.id), ...(game.sections ? [game.sections.id] : [])])];
      const query = new URLSearchParams([['find', WORD], ...ids.map((id): [string, string] => [id, WORD]), ['sort', WORD], ['lang', WORD], ['utm_source', WORD], ['q', WORD]]);
      const from = `https://forum.example/thread/${WORD}?find=${WORD}#${WORD}`;
      // The address as the page was opened with it, noted before any script of the page runs. And
      // the word in what the browser keeps for the page: under each name the kit reads there, in a
      // name of nobody's, and in a cookie.
      const keptNames = [...['language', 'section', 'groups'].map((name) => `kit:${basePath}:${name}`), 'kit:theme', `kit:${basePath}:${WORD}`];
      await page.addInitScript(
        ({ names, word }) => {
          (window as unknown as { opened: string }).opened = window.location.href;
          for (const storage of [localStorage, sessionStorage]) for (const name of names) storage.setItem(name, word);
          document.cookie = `${word}=${word}; path=/`;
        },
        { names: keptNames, word: WORD },
      );
      await page.goto(`${publishedHome}?${query}#${WORD}`, { referer: from });
      await expect(page.locator('#kit-search')).toHaveValue(WORD);
      await expectCounted(page, watch, load('list', visitFrom('https://forum.example')));
      // Control: the word was there to be read, in each place. (The kit writes the address anew as
      // it starts and keeps of it what it knows.)
      const there = await page.evaluate(() => ({
        opened: (window as unknown as { opened: string }).opened,
        search: window.location.search,
        referrer: document.referrer,
        title: document.title,
      }));
      expect(there.opened.split(WORD).length - 1, there.opened).toBeGreaterThanOrEqual(5);
      expect(there.opened).toContain(`utm_source=${WORD}`);
      expect(there.opened.endsWith(`#${WORD}`)).toBe(true);
      expect(there.search).toContain(`find=${WORD}`);
      expect(there.referrer).toBe(from.split('#')[0]);
      expect(there.title.length).toBeGreaterThan(0);
      const kept = await page.evaluate((names) => ({ local: names.map((name) => localStorage.getItem(name)), cookie: document.cookie }), keptNames);
      expect(kept.local.filter((value) => value === WORD).length, 'the word is still kept under a name the kit does not write').toBeGreaterThanOrEqual(1);
      expect(kept.cookie).toContain(WORD);
      // The page is used as well: where the site lists what is used, the names of that are sent
      // from a page whose address, storage and cookie hold the word, and none of them has it.
      await page.locator('[data-theme-choice]').first().click();
      await page.locator('#kit-search').pressSequentially('x');
      await page.clock.runFor(10_000);
      await frames(page);
      expectNames(watch.counted);
      expect(used(watch.counted).length > 0).toBe(countsUses);
      for (const request of watch.counted) {
        expect(wholeOf(request)).not.toContain(WORD);
        expect(wholeOf(request)).not.toContain(there.title);
        expect(wholeOf(request)).not.toContain(encodeURIComponent(there.title));
      }
    });

    // The page a visitor came from, as the browser gives it to the page, and what the count is
    // told of it. A sister site is one of `site.otherSites` on the site's own host. Each of these
    // is told to the page whole, by the test. The kit's own page tells less while its address
    // holds a view: the test after these follows the kit's links.
    const sister = game.site.otherSites.map((other) => new URL(other.url)).find((url) => url.origin === LIVE && FOLDER !== '' && (url.pathname.split('/')[1] ?? '') !== '' && url.pathname.split('/')[1] !== FOLDER);
    const cameFrom: [name: string, referrer: string, told: string | null][] = [
      ['a page of another site that passes on its whole address', `https://forum.example/thread/${WORD}?find=${WORD}`, 'https://forum.example'],
      ['another site that passes on its host alone', 'https://www.search.example/', 'https://www.search.example'],
      ['a page of this site that passes on its whole address, view and all', `${publishedHome}?find=${WORD}`, null],
      // A site with a host of its own is itself on every page of that host.
      ['a page of the same host that is no sister site', `${LIVE}/${WORD}/?find=${WORD}`, FOLDER === '' ? null : LIVE],
      ...(sister ? [['a sister site with a search in its address', `${sister.origin}/${sister.pathname.split('/')[1]}/?find=${WORD}&q=${WORD}`, `${sister.origin}/${sister.pathname.split('/')[1]}/`] as [string, string, string]] : []),
    ];
    for (const [name, referrer, told] of cameFrom) {
      test(`from ${name} the count is told ${told ? 'the site and nothing more' : 'nothing'}, and after a reload no more than a host`, async ({ page, watch }) => {
        const visit = told ? visitFrom(told) : VISIT;
        await open(page, HOME, { referer: referrer });
        // Control: the page was given the whole address.
        expect(await page.evaluate(() => document.referrer)).toBe(referrer);
        await expectCounted(page, watch, load('list', visit));
        // A reload gives the page what the visitor came from once more: whole, or cut to its host
        // where the page asked for that while its address held a view (what the kit tells the next
        // page). The count is told a host either way. Of a page of the site's own host the cut
        // leaves the host's first page, which is no page of this site.
        await page.reload();
        await expect(page.locator('.kit-grid__item').first()).toBeVisible();
        const again = await page.evaluate(() => document.referrer);
        expect([referrer, `${new URL(referrer).origin}/`]).toContain(again);
        const reloaded = again === referrer || new URL(referrer).origin !== LIVE ? visit : FOLDER === '' ? VISIT : visitFrom(LIVE);
        await expectCounted(page, watch, [...load('list', visit), ...load('list', reloaded)]);
        for (const request of watch.counted) expect(wholeOf(request)).not.toContain(WORD);
      });
    }

    test("a page of this site opened in a new tab: from an address with a view the count is told the site's host and no more, from the credits nothing", async ({ page, context, watch }) => {
      // The links are the kit's own and nothing is done to them: the new tab is told what the kit's
      // page says to the next page. While its address holds a view that is the site's host alone
      // ("know what a link tells the next page" in docs/KIT.md), and the count is told what the
      // page is: the first page of the host, which is a page of this site only where the site has
      // the host to itself. So a site that is a folder of its host passes its own host on here.
      const inNewTab = async (link: Locator, shown: string): Promise<{ told: string; close: () => Promise<void> }> => {
        const opened = context.waitForEvent('page');
        await link.click({ button: 'middle' });
        const tab = await opened;
        await expect(tab.locator(shown).first()).toBeVisible();
        return { told: await tab.evaluate(() => document.referrer), close: () => tab.close() };
      };
      const search = `?find=${encodeURIComponent(e2e.search.query).replace(/%20/g, '+')}`;
      await open(page, publishedHome + listQuery(search));
      await expect(page).toHaveURL(/[?&]find=/);
      const expected = load();
      await expectCounted(page, watch, expected);

      const card = await inNewTab(page.locator('.kit-grid__item .kit-card__title a').first(), '.kit-dialog');
      expect(card.told, 'what a card in a new tab is told, from a list with a search').toBe(`${LIVE}/`);
      expected.push(...load('card', FOLDER === '' ? VISIT : visitFrom(LIVE)));
      await expect.poll(() => plain(watch.counted), { message: 'what the counter was sent' }).toEqual(expected);
      await card.close();

      // The credits have no view in their address: the next page is told the whole address, which
      // is a page of this site, and that is not passed on.
      const credits = `${publishedHome}credits/`;
      await page.goto(credits);
      await expect(page.locator('[data-credits]')).toBeVisible();
      expected.push(...load('credits'));
      await expectCounted(page, watch, expected);
      const list = await inNewTab(page.locator('[data-credits] a').first(), '.kit-grid__item');
      expect(list.told, 'what the list in a new tab is told, from the credits').toBe(credits);
      expected.push(...load());
      await expect.poll(() => plain(watch.counted), { message: 'what the counter was sent' }).toEqual(expected);
      await list.close();
      await expectCounted(page, watch, expected);
    });

    test("a visitor who follows a link from another site's page is counted with that site's host", async ({ page, context, watch }) => {
      // A page of another host, answered here, whose link passes on its whole address, as a site can choose to.
      const from = `https://forum.example/thread/${WORD}?find=${WORD}`;
      watch.allow(/^request to another host: https:\/\/forum\.example\//);
      await context.route('https://forum.example/**', (route) =>
        route.fulfill({
          contentType: 'text/html',
          body: `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${WORD}</title><link rel="icon" href="data:,"></head><body><a id="link" referrerpolicy="unsafe-url" href="${HOME}">the card search</a></body></html>`,
        }),
      );
      await page.goto(from);
      await expect(page.locator('#link')).toHaveCount(1);
      await page.locator('#link').click();
      await expect(page.locator('.kit-grid__item').first()).toBeVisible();
      expect(await page.evaluate(() => document.referrer)).toBe(from);
      await expectCounted(page, watch, load('list', visitFrom('https://forum.example')));
      for (const request of watch.counted) expect(wholeOf(request)).not.toContain(WORD);
    });

    test.describe('what a visitor does', () => {
      test.use({ consent: 'ask' });

      // In a site that hands the count a list of what is used, what a visitor does is told by a name
      // of that list and by nothing else; the walk at the end of this file holds which name. In a site
      // with no list nothing is told at all.
      const done = 'a search, a filter, a card, Back and Forward, a language, the question and both answers';
      test(countsUses ? `what a visitor does on the page sends no visit and no page view again, and nothing but names of the list: ${done}` : `nothing a visitor does on the page is counted: ${done}`, async ({ page, watch }) => {
        await open(page);
        await expectCounted(page, watch, load());

        // A search typed letter by letter.
        await page.locator('#kit-search').pressSequentially(e2e.search.query);
        await expect(page).toHaveURL(new RegExp(`find=${escaped(encodeURIComponent(e2e.search.query))}`));
        await expect(page.locator(`.kit-grid__item[data-card-id="${e2e.search.id}"]`)).toBeVisible();
        // A card opened from the list, and closed.
        await page.locator(`.kit-grid__item[data-card-id="${e2e.search.id}"] a`).first().click();
        await expect(page.locator('.kit-dialog')).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(page.locator('.kit-dialog')).toHaveCount(0);
        await page.fill('#kit-search', '');
        // A filter of the panel.
        await openFilters(page);
        const chip = page.locator(`[data-filter="${e2e.filter.id}"] [data-value="${e2e.filter.value}"]`);
        await expect(chip).toHaveCount(1);
        await chip.click();
        await expect(page).toHaveURL(new RegExp(`${escaped(e2e.filter.id)}=`));
        const filtered = page.url();
        // Back and Forward through the changes of the address.
        await page.goBack();
        await expect(page).not.toHaveURL(filtered);
        await page.goForward();
        await expect(page).toHaveURL(filtered);
        // The page shown again from the back/forward cache (played: Playwright's Chromium keeps no
        // page there), and hidden and seen again.
        await page.evaluate(() => {
          window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
          document.dispatchEvent(new Event('visibilitychange'));
        });
        // Another language, where the site has one.
        if (game.languages.length > 1) {
          await pickLanguage(page, game.languages[1]!);
          await pickLanguage(page, first);
        }
        // Another theme.
        await page.locator('[data-theme-choice]').last().click();
        if (game.analytics) {
          // "Agree", then the question again from the footer, then "No thanks".
          await page.locator('[data-consent="page"] [data-consent-answer="yes"]').click();
          await expect.poll(() => watch.analytics.length, { message: 'the tag was asked for' }).toBeGreaterThan(0);
          await page.locator('.kit-footer [data-consent-again]').click();
          await page.locator('dialog[data-consent] [data-consent-answer="no"]').click();
          await expect(page.locator('[data-consent]')).toHaveCount(0);
        }

        // The counter has what the page load sent, letter for letter, and of visits and page views no more.
        await expectCounted(page, watch, load());
        expect(visits(watch.counted).map((request) => request.url)).toEqual(load().map(sentAs));
        for (const request of watch.counted) expect([request.body, request.headers.referer, request.headers.cookie]).toEqual([null, undefined, undefined]);
        // Of what was done it has names where the site lists what is used, each once, and none where it does not.
        const names = used(watch.counted);
        expect(new Set(names).size, names.join(' ')).toBe(names.length);
        expect(names.length > 0).toBe(countsUses);
        // No answer to the question is ever told: not that it was given, and not which.
        for (const name of names) expect(name).not.toMatch(/consent|agree|answer|yes|no-thanks|denied|granted/);
      });
    });

    // In a site that hands the count a list of what is used, the language a page is shown in and a
    // language that is picked are told by the language's code, where the list names the languages,
    // and the note by its three fixed names: no text of a card, no address of a correction.
    const spoken = 'not the one a visit begins in or is offered, not a press on the line of a first visit, not the note under a card, the text of the first language or a correction';
    test(countsUses ? `of the language the count learns a name of the list and no more: ${spoken.replaceAll('not ', '')}` : `the count learns nothing of the language: ${spoken}`, async ({ page, watch }) => {
      test.skip(game.languages.length < 2, 'the game has one language');
      const others = game.languages.slice(1);
      // A browser that asks for another language of the site: one the site begins a visit in, where it has one.
      const other = others.find((code) => game.languageSettings?.[code]?.fromBrowser === true) ?? others[0]!;
      await page.addInitScript((asked) => {
        Object.defineProperty(Navigator.prototype, 'languages', { get: () => asked });
        // A correction opens a new tab: its address is kept here, in place of the tab.
        (window as unknown as { kitOpened: string[] }).kitOpened = [];
        window.open = (address?: string | URL) => {
          (window as unknown as { kitOpened: string[] }).kitOpened.push(String(address));
          return null;
        };
      }, [other]);
      await open(page);
      await expectCounted(page, watch, load());
      // The line of the first visit is there, and each of its buttons is pressed in a visit of its own.
      const line = page.locator('[data-first-visit]');
      await expect(line).toHaveCount(1);
      const buttons = await line.locator('button').count();
      const expected = [...load()];
      for (let at = 0; at < buttons; at++) {
        if (at > 0) {
          // A new visit: what the browser kept is put away, and the page load is counted as every page load is.
          await page.evaluate(() => localStorage.clear());
          await open(page);
          expected.push(...load());
          await expect(line).toHaveCount(1);
        }
        await line.locator('button').nth(at).click();
        await expect(line).toHaveCount(0);
      }
      // The note under a card whose texts are not all the printed edition's, where the site takes the kit's:
      // opened, the first language's text shown, and a correction pressed.
      if (game.note !== undefined && noted) {
        await page.goto(`${LIVE}${cardPath(noted.id)}?lang=${noted.code}`);
        await expect(page.locator(`.kit-page[data-card-texts="${noted.code}"]`)).toHaveCount(1);
        expected.push(...load('card'));
        const note = page.locator('dialog.kit-dialog [data-note]');
        await expect(note).toHaveCount(1);
        await note.locator('.kit-note__button').click();
        await expect(note.locator('.kit-note__panel')).toBeVisible();
        const toggle = note.locator('[data-note-original]');
        await toggle.click();
        await expect(toggle).toHaveAttribute('data-note-original', 'shown');
        if (game.note.corrections) {
          await note.locator('[data-note-correct]').first().click();
          // The control: the press did put an address together, with the language and the text in it.
          const opened = await page.evaluate(() => (window as unknown as { kitOpened: string[] }).kitOpened);
          expect(opened.length).toBe(1);
          expect(new URL(opened[0]!).searchParams.get('language')).toBe(noted.code);
        }
        await page.keyboard.press('Escape');
        await page.keyboard.press('Escape');
        await expect(page.locator('dialog.kit-dialog')).toHaveCount(0);
      }
      // The counter has what the page loads sent, letter for letter, and of visits and page views
      // no more: no field for a language, no text of a card.
      await expectCounted(page, watch, expected);
      expect(visits(watch.counted).map((request) => request.url)).toEqual(expected.map(sentAs));
      for (const request of watch.counted) {
        expect([request.body, request.headers.referer, request.headers.cookie]).toEqual([null, undefined, undefined]);
        expect(wholeOf(request)).not.toMatch(/lang=|issues|translation/);
      }
      // Where the site lists what is used: a language is told by its code and by nothing else, and
      // only one the list names. Where it does not: nothing of this was told.
      const names = used(watch.counted);
      const codes = game.languages.flatMap((code) => [...usesFor('language-shown', code), ...usesFor('language-picked', code)]);
      for (const name of names.filter((one) => /^language-(shown|picked)-/.test(one))) expect(codes).toContain(name);
      expect(names.length > 0).toBe(countsUses);
    });

    const fails: [how: 'refused' | 429 | 500 | 'hanging', errors: number][] = [
      ['refused', 1],
      [429, 1],
      [500, 1],
      ['hanging', 0],
    ];
    for (const [how, errors] of fails) {
      test(`a counter that fails changes nothing for the visitor (${how})`, async ({ page, context, watch }) => {
        await standInForCounter(context, how);
        watch.allow(ABOUT_THE_COUNT);
        await open(page);
        // Each request is tried once, and not again.
        await expectCounted(page, watch, load());
        // The page works.
        await page.fill('#kit-search', e2e.search.query);
        await expect(page.locator(`.kit-grid__item[data-card-id="${e2e.search.id}"]`)).toBeVisible();
        await expect(page.locator('.kit-footer [data-count-said]')).toHaveText(SAID);
        await expectCounted(page, watch, load());
        // Nothing is thrown at the page. A refusal or an error status is a line in the browser's own
        // console, one for a request, which no page can keep out; a counter that does not answer
        // leaves none. Every problem names a count address, and no other.
        const consoleErrors = watch.problems.filter((problem) => problem.startsWith('console error'));
        // One line for a request: for the visit, its page view, and each name of use where the site lists them.
        expect(watch.counted.length).toBeGreaterThanOrEqual(load().length);
        expect(new Set(watch.counted.map((request) => request.url)).size, 'each request is tried once').toBe(watch.counted.length);
        expect(consoleErrors).toHaveLength(errors * watch.counted.length);
        for (const problem of consoleErrors) expect(problem).toContain('Failed to load resource');
        expect(watch.problems.filter((problem) => problem.startsWith('page error'))).toEqual([]);
        expect(watch.problems.filter((problem) => !ABOUT_THE_COUNT.test(problem))).toEqual([]);
      });
    }

    test('a hidden page is not counted until it is seen, and then once', async ({ page, watch }) => {
      await page.addInitScript(() => {
        let state = 'hidden';
        Object.defineProperty(Document.prototype, 'visibilityState', { get: () => state, configurable: true });
        (window as unknown as { becomes: (next: string) => void }).becomes = (next) => {
          state = next;
          document.dispatchEvent(new Event('visibilitychange'));
        };
      });
      const becomes = (state: string) => page.evaluate((next) => (window as unknown as { becomes: (next: string) => void }).becomes(next), state);
      await open(page);
      // The page is used while nobody sees it (a script can): nothing is sent, no name of use either.
      await page.locator('[data-theme-choice]').first().click();
      await expectCounted(page, watch, []);
      expect(watch.counted).toEqual([]);
      await becomes('visible');
      await expectCounted(page, watch, load());
      // The visit goes first. What was drawn and used meanwhile is told after it, where the site
      // lists what is used: once, and not again when the page is hidden and seen once more.
      expect(short(watch.counted.slice(0, 1))).toEqual([load()[0]]);
      const names = used(watch.counted);
      expect([...names].sort()).toEqual([...drawn(), ...usesFor('theme', await page.locator('[data-theme-choice]').first().getAttribute('data-theme-choice') ?? '')].sort());
      await becomes('hidden');
      await becomes('visible');
      await expectCounted(page, watch, load());
      expect(used(watch.counted)).toEqual(names);
    });

    const outers: [name: string, outer: string][] = [
      ['a page of another host', 'https://frame.example/'],
      ["a page of the site's own host", `${LIVE}/framing-page-${WORD}/`],
    ];
    for (const [name, outer] of outers) {
      test(`inside a frame of ${name} nothing is counted, and the page says nothing of a count`, async ({ page, context, watch }) => {
        watch.allow(/^request to another host: https:\/\/frame\.example\//);
        await context.route(outer, (route) =>
          route.fulfill({
            contentType: 'text/html',
            body: `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>outer</title><link rel="icon" href="data:,"></head><body><iframe title="the site" src="${HOME}" style="width:1200px;height:700px"></iframe></body></html>`,
          }),
        );
        await page.goto(outer);
        const inside = page.frameLocator('iframe');
        await expect(inside.locator('.kit-grid__item').first()).toBeVisible();
        await expect(inside.locator('.kit-footer')).toHaveCount(1);
        await expect(inside.locator('[data-count-said]')).toHaveCount(0);
        // The page in the frame is used: no name of that is sent either.
        await inside.locator('[data-theme-choice]').first().click();
        await page.clock.runFor(10_000);
        expect(watch.counted).toEqual([]);
        expect(cutOff(context).counter).toEqual([]);
        // Control: the same address in a tab of its own is counted.
        await open(page);
        await expectCounted(page, watch, load());
      });
    }

    test("a visitor's own browser, which is not automated, sends the visit without that mark", async ({ page, watch }) => {
      await page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false, configurable: true }));
      await open(page);
      const { b: _automated, ...visit } = VISIT[2];
      await expect.poll(() => short(watch.counted)[0]).toEqual(['POST', VISITS, visit]);
      expect(watch.counted[0]!.url).toBe(`${VISITS}?p=%2F`);
      await page.clock.runFor(10_000);
      for (const request of watch.counted) expect(request.fields).not.toHaveProperty('b');
      expect(visits(watch.counted)).toHaveLength(load().length);
      // A name of use from such a browser is the name and that it is an event.
      expect(watch.counted.filter(isUse).map((request) => request.url)).toEqual(drawn().map((name) => `${VISITS}?p=${name}&e=true`));
    });

    const copies = ['https://copy.example', `https://www.${new URL(LIVE).hostname}`, `https://${new URL(LIVE).hostname}.example`];
    test('a copy of the site under another host name counts nothing and says nothing of a count, and neither does a local build', async ({ page, context, watch, baseURL }) => {
      watch.allow(/^request to another host: https:\/\/(copy\.example|www\.[^/]+|[^/]+\.example)\//);
      const places = [...copies.map((copy) => `${copy}${basePath}${listQuery()}`), `${baseURL}${basePath}${listQuery()}`];
      for (const copy of copies) await showBuildAt(context, copy);
      for (const place of places) {
        await open(page, place);
        await expect(page.locator('.kit-footer')).toHaveCount(1);
        await expect(page.locator('[data-count-said]'), place).toHaveCount(0);
        // The page is used there: no name of that is sent either.
        await page.locator('[data-theme-choice]').first().click();
        await page.locator('#kit-search').pressSequentially('x');
        await page.clock.runFor(10_000);
        await frames(page);
        expect(watch.counted, place).toEqual([]);
      }
      expect(cutOff(context).counter).toEqual([]);
      // Control: the stand-in is there, and hears a page of this machine that asks it.
      await page.evaluate((address) => fetch(`${address}?p=control`, { method: 'POST', mode: 'no-cors' }), VISITS);
      await expect.poll(() => short(watch.counted)).toEqual([['POST', VISITS, { p: 'control' }]]);
      // And the published site is counted in the same browser.
      await open(page);
      await expect.poll(() => plain(watch.counted).slice(1)).toEqual(load());
    });

    test('a request still on its way when its browser closes does not fail the test', async ({ browser }) => {
      // The fixtures answer for the published site by asking this machine's server. A test may end
      // while its page still asks for something (a picture, a font): the browser then closes under
      // the route that answers, and what the route throws from there on is no failure of the test.
      // Here the route's own request is kept on its way: this browser reaches this machine's server
      // through a proxy that takes a request and never answers. Then the browser is closed as the
      // test runner closes the one a test was given. With the route's guard taken away the test
      // fails, by what the route threw.
      const taken: Socket[] = [];
      let hears = (): void => {};
      const asked = new Promise<void>((heard) => (hears = heard));
      const silent = createServer((socket) => {
        taken.push(socket);
        socket.on('error', () => {});
        hears();
      });
      await new Promise<void>((listening) => silent.listen(0, '127.0.0.1', listening));
      try {
        const own = await browser.newContext({ proxy: { server: `http://127.0.0.1:${(silent.address() as AddressInfo).port}` } });
        await prepareContext(own);
        await showBuildAt(own);
        const other = await own.newPage();
        const opening = other.goto(HOME).then(
          () => 'opened',
          () => 'left behind',
        );
        // The route has asked for the page, and is waiting for it.
        await asked;
        await own.close({ reason: 'Test ended.' });
        // Control: the page was never answered.
        expect(await opening).toBe('left behind');
      } finally {
        for (const socket of taken) socket.destroy();
        await new Promise((closed) => silent.close(closed));
      }
    });

    test('the built script holds the sender and the count address, and the style sheet the rules for the question', () => {
      const script = builtFiles('.js');
      expect(script).toContain(VISITS);
      if (VIEWS) expect(script).toContain(VIEWS);
      for (const mark of OF_THE_SENDER) expect(script, mark).toContain(mark);
      expect(builtFiles('.css')).toContain('kit-consent__words');
      // It loads no script of the counter's: the count is one request of the page's own.
      expect(script).not.toMatch(/count\.js|gc\.zgo\.at/);
    });

    test.describe('a site with Google Analytics as well', () => {
      test.use({ consent: 'ask' });

      test('the question says first what is counted without it, under a heading that asks about Google Analytics by name', async ({ page, watch }) => {
        test.skip(!game.analytics, 'the game has no Google Analytics');
        await open(page);
        await expectCounted(page, watch, load());
        const question = page.locator('[data-consent="page"]');
        await expect(question).toBeVisible();
        const title = textIn(first, 'count.consent.title');
        await expect(question.getByRole('heading')).toHaveText(title);
        expect(title).toContain('Google Analytics');
        const read = (box: typeof question) => box.locator('p').allTextContents();
        expect(await read(question)).toEqual([SAID, textIn(first, 'count.consent')]);
        // The sentence of a site without such a count is not there: it asks whether the site may count visits.
        await expect(question).not.toContainText(game.texts[first]?.['consent.text'] ?? en['consent.text']);
        // Nothing was asked of Google.
        expect(watch.analytics).toEqual([]);

        // "No thanks" declines what the heading asks. The count goes on, and the footer says so.
        await question.locator('[data-consent-answer="no"]').click();
        await expect(page.locator('[data-consent]')).toHaveCount(0);
        await expect(page.locator('.kit-footer [data-count-said]')).toHaveText(SAID);
        // The question opened again from the footer says the same, in the same words.
        await page.locator('.kit-footer [data-consent-again]').click();
        const dialog = page.locator('dialog[data-consent]');
        await expect(dialog.getByRole('heading')).toHaveText(title);
        expect(await read(dialog)).toEqual([SAID, textIn(first, 'count.consent')]);
        await page.keyboard.press('Escape');
        await expect(dialog).toHaveCount(0);
        // An answer changes nothing of the count: the next page load is counted as the first was.
        await page.reload();
        await expect(page.locator('.kit-grid__item').first()).toBeVisible();
        await expect(page.locator('[data-consent]')).toHaveCount(0);
        await expectCounted(page, watch, [...load(), ...load()]);
        expect(watch.analytics).toEqual([]);
      });

      test('on a local build the question is as in a site without such a count', async ({ page, watch, baseURL }) => {
        test.skip(!game.analytics, 'the game has no Google Analytics');
        await open(page, `${baseURL}${basePath}${listQuery()}`);
        const question = page.locator('[data-consent="page"]');
        await expect(question).toBeVisible();
        expect(await question.locator('p').allTextContents()).toEqual([game.texts[first]?.['consent.text'] ?? en['consent.text']]);
        await expect(question.getByRole('heading')).toHaveCount(0);
        await expect(page.locator('[data-count-said]')).toHaveCount(0);
        await page.clock.runFor(10_000);
        expect(watch.counted).toEqual([]);
      });

      test('on a first visit the question with the count in it stands in the page, covers nothing, and every control near it is hit at its middle and works', async ({ page, isMobile }) => {
        test.skip(!game.analytics, 'the game has no Google Analytics');
        // The question unanswered, at the width of this screen, at one between a desk and a phone, and
        // on the narrowest screen: with the count's line it is taller than in a site without one.
        const own = page.viewportSize()!;
        for (const width of isMobile ? [own.width, 320] : [own.width, 1000]) {
          await page.setViewportSize({ width, height: own.height });
          await open(page);
          const question = page.locator('[data-consent="page"]');
          await expect(question).toBeVisible();
          await expect(question.locator('[data-count-said]')).toHaveText(SAID);
          const found = await page.evaluate(() => {
            const asked = document.querySelector('[data-consent]')!;
            const box = asked.getBoundingClientRect();
            const meets = (other: Element) => {
              const at = other.getBoundingClientRect();
              return at.left < box.right && at.right > box.left && at.top < box.bottom && at.bottom > box.top;
            };
            const inside = (other: Element) => {
              const at = other.getBoundingClientRect();
              return at.left >= box.left - 0.5 && at.right <= box.right + 0.5 && at.top >= box.top - 0.5 && at.bottom <= box.bottom + 0.5;
            };
            const answers = [...asked.querySelectorAll<HTMLElement>('[data-consent-answer]')];
            return {
              'it stands right under the header': document.querySelector('.kit-header')!.nextElementSibling === asked,
              'it is inside the screen': box.left >= 0 && box.right <= document.documentElement.clientWidth && box.top >= 0,
              'the page is no wider than the screen': document.documentElement.scrollWidth <= document.documentElement.clientWidth,
              'cards and search box it lies over': [document.querySelector('.kit-searchbar')!, ...document.querySelectorAll('.kit-grid__item')].filter(meets).length,
              'its heading, lines and answers are inside it': [...asked.querySelectorAll('h2, p'), ...answers].every(inside),
              'its texts are cut nowhere': [...asked.querySelectorAll<HTMLElement>('h2, p')].every((text) => text.scrollWidth <= text.clientWidth + 1 && text.scrollHeight <= text.clientHeight + 1),
              'the two answers are of one width': answers.length === 2 && Math.round(answers[0]!.getBoundingClientRect().width) === Math.round(answers[1]!.getBoundingClientRect().width),
              'an answer is a finger high': answers.every((answer) => answer.getBoundingClientRect().height >= 44),
            };
          });
          expect(found, `at ${width} px`).toEqual({
            'it stands right under the header': true,
            'it is inside the screen': true,
            'the page is no wider than the screen': true,
            'cards and search box it lies over': 0,
            'its heading, lines and answers are inside it': true,
            'its texts are cut nowhere': true,
            'the two answers are of one width': true,
            'an answer is a finger high': true,
          });
          // What stands around the question is hit at its middle: its answers, the header's controls, the search box.
          const near = '[data-consent-answer], [data-language-button], [data-theme-choice], #kit-search, [aria-controls="kit-filters"]';
          const hit = await missedAtTheMiddle(page, near);
          expect(hit.tried, `controls at ${width} px`).toBeGreaterThanOrEqual(4);
          expect(hit.missed, `at ${width} px`).toEqual([]);
          // And they work: a search with the question still there, then the answer.
          await page.evaluate(() => window.scrollTo(0, 0));
          await page.fill('#kit-search', e2e.search.query);
          await expect(page.locator(`.kit-grid__item[data-card-id="${e2e.search.id}"]`)).toBeVisible();
          await expect(question).toBeVisible();
          await question.locator('[data-consent-answer="no"]').click();
          await expect(page.locator('[data-consent]')).toHaveCount(0);
          await page.evaluate(() => localStorage.clear());
        }
        await page.setViewportSize(own);
      });

      test('from a phone held sideways to a desk, each answer of the question with the count in it stands on one line, inside the question', async ({ page }) => {
        test.skip(!game.analytics, 'the game has no Google Analytics');
        await open(page);
        const question = page.locator('[data-consent="page"]');
        await expect(question.locator('[data-count-said]')).toHaveCount(1);
        const height = page.viewportSize()!.height;
        const wrong: string[] = [];
        let looked = 0;
        for (let width = 480; width <= 1280; width += 16) {
          await page.setViewportSize({ width, height });
          const seen = await question.evaluate((box) => {
            const frame = box.getBoundingClientRect();
            return [...box.querySelectorAll<HTMLElement>('[data-consent-answer]')].map((answer) => {
              const words = document.createRange();
              words.selectNodeContents(answer);
              const at = answer.getBoundingClientRect();
              return {
                said: (answer.textContent ?? '').trim(),
                lines: new Set([...words.getClientRects()].map((line) => Math.round(line.top))).size,
                past: Math.max(0, frame.left - at.left, at.right - frame.right, frame.top - at.top, at.bottom - frame.bottom),
              };
            });
          });
          looked += seen.length;
          for (const answer of seen) {
            if (answer.lines !== 1) wrong.push(`${width} px: "${answer.said}" stands on ${answer.lines} lines`);
            if (answer.past > 0.5) wrong.push(`${width} px: "${answer.said}" reaches ${Math.round(answer.past)} px out of the question`);
          }
        }
        expect(looked, 'two answers at each of 51 widths').toBe(102);
        expect(wrong).toEqual([]);
      });
    });

    test('a visitor who is asked nothing, or has answered before, reads in the footer what is counted, on a narrow screen too', async ({ page, watch }) => {
      // The fixtures have answered "no" ahead of time for a site with Google Analytics; a site
      // without it asks nothing. Either way no question stands in the page.
      const own = page.viewportSize()!;
      await page.setViewportSize({ width: 320, height: own.height });
      await open(page);
      await expectCounted(page, watch, load());
      await expect(page.locator('[data-consent]')).toHaveCount(0);
      const line = page.locator('.kit-footer [data-count-said]');
      await line.scrollIntoViewIfNeeded();
      await expect(line).toBeVisible();
      await expect(line).toHaveText(SAID);
      const fits = await line.evaluate((said) => {
        const at = said.getBoundingClientRect();
        return at.left >= 0 && at.right <= document.documentElement.clientWidth && document.documentElement.scrollWidth <= document.documentElement.clientWidth;
      });
      expect(fits, 'the line is inside a 320 px screen, and the page is no wider').toBe(true);
      // The page as the build wrote it, for a visitor without scripts, says nothing of the count:
      // it is the script that counts.
      const written = readFileSync(new URL('../dist/index.html', import.meta.url), 'utf8');
      expect(written).not.toContain('GoatCounter');
      await page.setViewportSize(own);
    });

    test('in every language of the site the footer says what is counted', async ({ page, watch }) => {
      test.skip(game.languages.length < 2, 'the game has one language');
      // The site's own wording where a language has one, else the first language's, else the kit's.
      const languages = game.languages.slice(0, 8);
      for (const language of languages) {
        await page.goto(`${publishedHome}?lang=${language}`);
        await expect(page.locator('html')).toHaveAttribute('lang', language);
        await expect(page.locator('.kit-grid__item').first()).toBeVisible();
        const line = page.locator('.kit-footer [data-count-said]');
        await expect(line).toHaveText(textIn(language, SAID_KEY));
        expect(textIn(language, SAID_KEY).trim()).not.toBe('');
      }
      // The language is no part of a visit or a page view, and no request has a field for it. Where
      // the site lists what is used and names its languages, the language shown is told by its code.
      await expectCounted(page, watch, languages.flatMap(() => load()));
      for (const request of visits(watch.counted)) expect(request.url).not.toMatch(/lang/);
      for (const request of watch.counted) expect(request.url).not.toMatch(/lang=|[?&](?!p=|e=|b=)/);
      expect(used(watch.counted)).toEqual(languages.flatMap((language) => drawn('list', undefined, language)));
    });

    // ---- What is used
    //
    // One walk for both kinds of site: every control of the kit that the page has is used, and every
    // kind of screen is opened. A site that hands the count a list of what is used tells the name of
    // each, as the list reads it, once for a page load; a site with no list tells nothing. The names
    // the walk expects are the suite's own reading of the config (`usesFor` in the fixtures).
    test(
      countsUses
        ? "a walk through the page: each control and each screen tells the site's own address its name, once for a page load, and nothing that was typed"
        : 'a walk through the page, control by control and screen by screen, sends the visits and the page views and nothing of what was used',
      async ({ page, watch }) => {
        test.setTimeout(240_000);
        // A press that copies puts nothing on this machine's clipboard, and a correction opens no tab.
        await page.addInitScript(() => {
          Object.defineProperty(Navigator.prototype, 'clipboard', { get: () => ({ writeText: () => Promise.resolve() }), configurable: true });
          window.open = () => null;
        });
        // When each request to a count address left the page, by the page's own clock: the second
        // in which the counter takes four is counted on that clock.
        await page.addInitScript((addresses) => {
          const at: number[] = [];
          Object.defineProperty(window, 'kitCountedAt', { value: at });
          const own = window.fetch.bind(window);
          window.fetch = (input, init) => {
            if (addresses.some((address) => String(input).startsWith(address))) at.push(Date.now());
            return own(input, init);
          };
        }, [VISITS, VIEWS].filter((address) => address !== ''));
        watch.allow(/404/);
        watch.allow(new RegExp(WORD));

        const loads: Sent[] = [];
        /** Where this page load's requests begin in what the counter was sent, and the names it should have told so far. */
        let from = 0;
        const expected = new Set<string>();
        const everyTold = new Set<string>();
        /** The names of the kit's own that this site, or this screen, has no control for. */
        const without = new Set<string>();
        const names = () => used(watch.counted.slice(from));
        /** After a use: the page's next second and a half is run, and the counter has the names so far and no other. */
        const told = async (add: string[], what: string): Promise<void> => {
          for (const name of add) expected.add(name);
          await page.clock.runFor(1500);
          await frames(page);
          await expect.poll(() => [...names()].sort(), { message: `the names of use after ${what}` }).toEqual([...expected].sort());
        };
        /** The end of a page load: no name went twice, and no five requests left within a second. */
        const left = async (): Promise<void> => {
          await page.clock.runFor(10_000);
          await frames(page);
          const sent = names();
          expect(new Set(sent).size, `no name twice in one page load: ${sent.join(' ')}`).toBe(sent.length);
          for (const name of sent) everyTold.add(name);
          const at = await page.evaluate(() => (window as unknown as { kitCountedAt: number[] }).kitCountedAt);
          // The control: the page's record is of the requests the counter was sent, each of them.
          await expect.poll(() => watch.counted.length - from, { message: 'every request of this page load is in the record of when it left' }).toBe(at.length);
          for (let fifth = 4; fifth < at.length; fifth++) {
            expect(at[fifth]! - at[fifth - 4]!, `request ${fifth + 1} of this page load left within a second of the fourth before it (${at.join(' ')})`).toBeGreaterThanOrEqual(1000);
          }
        };
        const arrive = async (address: string, shown: string, kind: string, tells: string[]): Promise<void> => {
          if (loads.length > 0) await left();
          from = watch.counted.length;
          expected.clear();
          await page.goto(address);
          await expect(page.locator(shown).first()).toBeVisible();
          loads.push(...load(kind));
          await told(tells, `a page load (${kind})`);
        };
        /** A link that leads away is pressed and not followed: the press is what is counted. */
        const stay = () =>
          page.evaluate(() => {
            document.addEventListener(
              'click',
              (event) => {
                if (event.target instanceof Element && event.target.closest('a[href]')) event.preventDefault();
              },
              true,
            );
          });
        const linkTo = async (scope: string, href: string): Promise<Locator | null> => {
          const links = page.locator(`${scope} a[href]`);
          const at = await links.evaluateAll((found, wanted) => found.findIndex((link) => link.getAttribute('href') === wanted), href);
          return at < 0 ? null : links.nth(at);
        };

        // ---- The list
        await arrive(HOME, '.kit-grid__item', 'list', drawn());
        await expect(page.locator('.kit-footer [data-count-said]')).toHaveText(SAID);

        // The search: typed letter by letter, a word that finds nothing, and the button that empties the box.
        const search = page.locator('#kit-search');
        await search.pressSequentially(e2e.search.query);
        await expect(page.locator(`.kit-grid__item[data-card-id="${e2e.search.id}"]`)).toBeVisible();
        await told(usesFor('search-typed', 'text'), 'a search that finds cards');
        await search.fill(WORD);
        await expect(page.locator('[data-empty]')).toBeVisible();
        await told([...usesFor('search-typed', 'nothing'), ...usesFor('list-empty')], 'a search that finds none');
        await page.locator('[data-empty] > button').first().click();
        await expect(page.locator('.kit-grid__item').first()).toBeVisible();
        await told(usesFor('filter-reset'), 'the button that clears the question of an empty list');
        await search.fill(e2e.search.query);
        await page.locator('.kit-search__clear').click();
        await expect(search).toHaveValue('');
        await told(usesFor('search-cleared'), 'the button that empties the search box');

        // The choice of sections, where the site has one: each list, and back to the first.
        if (game.sections) {
          const choices = await page.locator('[data-sections] [data-section]').evaluateAll((found) => found.map((choice) => choice.getAttribute('data-section') ?? ''));
          for (const section of [...choices.slice(1), choices[0]!]) {
            await page.locator(`[data-sections] [data-section="${section}"]`).click();
            await expect(page.locator('.kit-grid__item').first()).toBeVisible();
            await told(usesFor(`filter-${game.sections.id}`, section), `the section "${section}"`);
          }
        }

        // The "Filters" button, each group of filters, and every filter of the panel: each chip the
        // list offers, a range from the keyboard, a switch.
        const filtersButton = page.locator('[aria-controls="kit-filters"]');
        if ((await filtersButton.getAttribute('aria-expanded')) === 'true') await filtersButton.click();
        await filtersButton.click();
        await expect(page.locator('#kit-filters')).toBeVisible();
        await told(usesFor('filters-opened'), 'the "Filters" button');
        const groups = page.locator('#kit-filters .kit-group__button');
        if ((await groups.count()) === 0) without.add('filter-group-opened');
        for (let at = 0; at < (await groups.count()); at++) {
          if ((await groups.nth(at).getAttribute('aria-expanded')) === 'true') await groups.nth(at).click();
          await groups.nth(at).click();
          await told(usesFor('filter-group-opened'), 'a group of filters opened');
        }
        /** The filters the panel draws here with something to choose, and how many of them the walk used. */
        const panel = { drawn: 0, used: 0 };
        for (const filter of game.filters.filter((one) => !one.hidden)) {
          const box = page.locator(`#kit-filters [data-filter="${filter.id}"]`);
          // Not a filter of this list, or one the site's own styles keep out of the panel (a site
          // that draws a control of its own for it): there is nothing here for a visitor to press.
          if ((await box.count()) === 0 || !(await box.isVisible())) continue;
          if (filter.kind !== 'chips' || (await box.locator('[data-value]:enabled:visible').count()) > 0) panel.drawn++;
          if (filter.kind === 'chips') {
            const chips = box.locator('[data-value]');
            // A chip that is switched off or not drawn is not offered.
            const values = await chips.evaluateAll((found) => found.map((chip) => ((chip as HTMLButtonElement).disabled || chip.getClientRects().length === 0 ? null : chip.getAttribute('data-value'))));
            for (const [at, value] of values.entries()) {
              if (value === null) continue;
              await chips.nth(at).click();
              await told(usesFor(`filter-${filter.id}`, value), `the value "${value}" of the filter "${filter.id}"`);
              await chips.nth(at).click();
            }
            if (values.some((value) => value !== null)) panel.used++;
          } else if (filter.kind === 'range') {
            const low = page.locator(`[data-range="${filter.id}-low"]`);
            await low.focus();
            await page.keyboard.press('ArrowRight');
            await told(usesFor(`filter-${filter.id}`), `the range "${filter.id}"`);
            await page.keyboard.press('ArrowLeft');
            panel.used++;
          } else {
            const toggle = page.locator(`[data-toggle="${filter.id}"]`);
            await toggle.check();
            await told(usesFor(`filter-${filter.id}`), `the switch "${filter.id}"`);
            await toggle.uncheck();
            panel.used++;
          }
        }
        await told([], 'every filter turned off again');
        // The control: every filter the panel draws with something to choose was used. The two
        // numbers are read two ways, so a walk that passes a drawn filter by does not pass.
        expect(panel.used, 'the filters of the panel that the walk used').toBe(panel.drawn);

        // Each order of the list: the others, then the first again.
        const orders = (await page.locator('.kit-results__sort option').evaluateAll((found) => found.map((option) => (option as HTMLOptionElement).value))).filter((order) => order !== '');
        if (orders.length < 2) without.add('sort-changed');
        else {
          for (const order of [...orders.slice(1), orders[0]!]) {
            await page.locator('.kit-results__sort select').selectOption(order);
            await told(usesFor('sort-changed', order), `the order "${order}"`);
          }
        }

        // A card opened from the list, then the next one and the next, as far as the list goes
        // (a hundred and twenty at the most), and the link of the last one copied.
        const dialog = page.locator('dialog.kit-dialog');
        const shownCard = async () => (await dialog.getAttribute('data-card-id')) ?? '';
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.locator('.kit-grid__item a').first().click();
        await expect(dialog).toBeVisible();
        const opened = [await shownCard()];
        await told([...usesFor('card-opened'), ...usesFor('view-card', opened[0])], 'a card opened from the list');
        const next = dialog.locator('.kit-dialog__steps button').last();
        if (listed.length < 2) without.add('card-step');
        while (opened.length < Math.min(listed.length, 120) && (await next.isEnabled())) {
          await next.click();
          await expect(dialog).not.toHaveAttribute('data-card-id', opened.at(-1)!);
          opened.push(await shownCard());
          await told([...usesFor('card-step'), ...usesFor('view-card', opened.at(-1))], `a step to the card "${opened.at(-1)}"`);
        }
        expect(new Set(opened).size, 'each step led to another card').toBe(opened.length);
        const copy = dialog.locator('.kit-dialog__foot button');
        await copy.click();
        await told(usesFor('card-link-copied'), "the button that copies a card's link");
        await page.keyboard.press('Escape');
        await expect(dialog).toHaveCount(0);

        // The theme: each choice, and each once more, which tells nothing new.
        const themes = await page.locator('[data-theme-choice]').evaluateAll((found) => found.map((choice) => choice.getAttribute('data-theme-choice') ?? ''));
        for (const theme of [...themes, ...themes]) {
          await page.locator(`[data-theme-choice="${theme}"]`).click();
          await told(usesFor('theme', theme), `the theme "${theme}"`);
        }

        // The choice of languages: opened, a word typed into its box, another language picked, and the first again.
        if (game.languages.length > 1) {
          const other = game.languages[1]!;
          await page.locator('[data-language-button]').click();
          await expect(page.locator('dialog[data-languages]')).toBeVisible();
          await told(usesFor('language-opened'), 'the choice of languages opened');
          await page.locator('dialog[data-languages] .kit-languages__search').fill(WORD);
          await page.locator('dialog[data-languages] .kit-languages__search').fill('');
          const row = page.locator(`dialog[data-languages] [data-languages-group="all"] a[data-language="${other}"]`);
          await row.scrollIntoViewIfNeeded();
          await row.click();
          await expect(page.locator('html')).toHaveAttribute('lang', other);
          await told([...usesFor('language-picked', other), ...usesFor('language-shown', other)], `the language "${other}" picked`);
          await pickLanguage(page, first);
          await told(usesFor('language-picked', first), 'the first language picked again');
        } else without.add('language-opened');

        // The question about Google Analytics opened again from the footer, and left as it was.
        if (game.analytics) {
          await page.locator('.kit-footer [data-consent-again]').click();
          await expect(page.locator('dialog[data-consent]')).toBeVisible();
          await told(usesFor('privacy-opened'), 'the question opened again from the footer');
          await page.keyboard.press('Escape');
          await expect(page.locator('dialog[data-consent]')).toHaveCount(0);
        } else without.add('privacy-opened');

        // The links of the footer that lead away: a sister site by its name, the others by their kind.
        await stay();
        const away: [href: string, tells: string[], what: string][] = [
          ...game.site.otherSites.map((other): [string, string[], string] => [other.url, usesFor('link-more-search', other.url), `the link to ${other.name}`]),
          [game.site.sourceUrl, usesFor('link-out', 'source'), 'the link to the source'],
          [game.site.licence.url, usesFor('link-out', 'licence'), 'the link to the licence'],
          ...(game.site.links ?? []).map((own): [string, string[], string] => [own.url, usesFor('link-out', 'site'), `the site's own link "${own.name}"`]),
        ];
        for (const [href, tells, what] of away) {
          const link = await linkTo('.kit-footer', href);
          expect(link, what).not.toBeNull();
          await link!.click();
          await told(tells, what);
        }
        const inNotice = page.locator('.kit-footer .kit-footer__notice a[href]');
        for (let at = 0; at < (await inNotice.count()); at++) {
          await inNotice.nth(at).click();
          await told(usesFor('link-out', 'notice'), 'a link of the notice');
        }
        await expect(page).toHaveURL(new RegExp(`^${escaped(publishedHome)}`));

        // An error that the page's script does not catch: that there was one, and nothing of it.
        await page.evaluate((word) => {
          // Thrown where no script of the page catches it: in the listener of an element of nobody's.
          const thrower = document.createElement('button');
          thrower.addEventListener('click', () => {
            throw new Error(word);
          });
          document.body.append(thrower);
          thrower.click();
          thrower.remove();
        }, WORD);
        await told(usesFor('error-app'), "an error the page's script did not catch");
        expect(watch.problems.some((problem) => problem.includes(WORD)), 'the control: the page did throw').toBe(true);

        // ---- A search that an address brought, and the button that empties the box with nothing
        // typed in this page load: the address tells nothing of the search, and the press tells
        // the button's own name and no typed search.
        await arrive(publishedHome + listQuery(`?find=${encodeURIComponent(e2e.search.query).replace(/%20/g, '+')}`), `.kit-grid__item[data-card-id="${e2e.search.id}"]`, 'list', drawn());
        await expect(page.locator('#kit-search')).toHaveValue(e2e.search.query);
        await page.locator('.kit-search__clear').click();
        await expect(page.locator('#kit-search')).toHaveValue('');
        await told(usesFor('search-cleared'), 'the button that empties a search an address brought, with nothing typed');

        // ---- The credits: the screen, and a link of each kind the page has.
        await arrive(`${publishedHome}credits/`, '[data-credits]', 'credits', drawn('credits'));
        await stay();
        const taken = sources.find((entry) => /^https?:/.test(entry.source));
        const licensed = sources.find((entry) => typeof entry.licenceUrl === 'string' && entry.licenceUrl !== '');
        for (const [href, kind] of [[taken?.source, 'credit'], [licensed?.licenceUrl, 'credit-licence']] as const) {
          const link = href === undefined ? null : await linkTo('[data-credits]', href);
          if (link === null) continue;
          await link.click();
          await told(usesFor('link-out', kind), `a link of the credits (${kind})`);
        }
        const record = page.locator('[data-credits] a[data-permission-record]');
        if ((await record.count()) > 0) {
          await record.first().click();
          await told(usesFor('link-out', 'record'), 'the record of a permission');
        }

        // ---- An address that leads nowhere, and the address of a card the site does not have.
        await arrive(`${publishedHome}${WORD}/${WORD}/`, '[data-not-found]', 'notfound', drawn('notfound'));
        await arrive(`${publishedHome}card/${WORD}/`, '[data-not-found]', 'card', drawn('notfound'));

        // ---- A card by its own address, and the note under a card where the site takes the kit's.
        const own = cardById(e2e.search.id);
        await arrive(`${LIVE}${cardPath(own.id)}`, '.kit-dialog', 'card', drawn('card', own.id));
        if (game.note !== undefined && noted) {
          await arrive(`${LIVE}${cardPath(noted.id)}?lang=${noted.code}`, `.kit-page[data-card-texts="${noted.code}"]`, 'card', drawn('card', noted.id, noted.code));
          const note = page.locator('dialog.kit-dialog [data-note]');
          await note.locator('.kit-note__button').click();
          await expect(note.locator('.kit-note__panel')).toBeVisible();
          await told(usesFor('note-opened'), 'the note under a card opened');
          await note.locator('[data-note-original]').click();
          await told(usesFor('note-original'), "the first language's text asked for");
          if (game.note.corrections) {
            await note.locator('[data-note-correct]').first().click();
            await told(usesFor('note-correction'), 'a correction');
          } else without.add('note-correction');
        } else for (const name of ['note-opened', 'note-original', 'note-correction']) without.add(name);
        await left();

        // Of visits and page views the counter has one for each page load and no more; every other
        // request is a name of the list; and the word that was typed, into the search box and the
        // box of the languages, and that stood in two addresses and an error, is in none.
        await expectCounted(page, watch, loads);
        for (const request of watch.counted) expect(wholeOf(request)).not.toContain(WORD);
        if (countsUses) {
          // Every fixed name of the kit was told by its control or its screen, but for the ones
          // this site has no control for.
          expect(KIT_USES.filter((name) => !everyTold.has(name)).sort()).toEqual([...without].sort());
          expect(everyTold.size).toBeGreaterThan(KIT_USES.length - without.size);
        } else expect(used(watch.counted)).toEqual([]);
      },
    );
  });
} else {
  test.describe('a site without a count address', () => {
    test.use({ consent: 'ask' });

    test('nothing is counted and the page says nothing of a count: at the published address and on a local build', async ({ page, context, watch, baseURL }) => {
      for (const place of [HOME, `${baseURL}${basePath}${listQuery()}`]) {
        const asked = new Set<string>();
        const note = (request: { url(): string }) => asked.add(new URL(request.url()).origin);
        page.on('request', note);
        await open(page, place);
        await page.fill('#kit-search', e2e.search.query);
        await expect(page.locator(`.kit-grid__item[data-card-id="${e2e.search.id}"]`)).toBeVisible();
        await page.locator('[data-theme-choice]').first().click();
        await page.clock.runFor(10_000);
        await frames(page);
        page.off('request', note);
        // The page asked its own host and no other.
        expect([...asked], place).toEqual([new URL(place).origin]);
        await expect(page.locator('.kit-footer')).toHaveCount(1);
        await expect(page.locator('[data-count-said]'), place).toHaveCount(0);
        await expect(page.locator('.kit-footer'), place).not.toContainText('GoatCounter');
        if (game.analytics) {
          // The question is the kit's one sentence, with no heading and no line of a count.
          const question = page.locator('[data-consent="page"]');
          expect(await question.locator('p').allTextContents()).toEqual([game.texts[first]?.['consent.text'] ?? en['consent.text']]);
          await expect(question.getByRole('heading')).toHaveCount(0);
        } else await expect(page.locator('[data-consent]')).toHaveCount(0);
      }
      expect(watch.counted).toEqual([]);
      expect(cutOff(context)).toEqual({ analytics: [], counter: [], elsewhere: [] });
    });

    test('the built script holds nothing of the sender, and the style sheet nothing of its rules', () => {
      const script = builtFiles('.js');
      expect(script.length).toBeGreaterThan(10_000);
      for (const mark of [...OF_THE_SENDER, 'count.said', 'count.consent']) expect(script, mark).not.toContain(mark);
      expect(builtFiles('.css')).not.toContain('kit-consent__words');
      expect(readFileSync(new URL('../dist/index.html', import.meta.url), 'utf8')).not.toMatch(/GoatCounter|goatcounter/);
    });

    test('a browser of this suite stops a request to a counter, and to any other host, before it leaves', async ({ page, context, watch }) => {
      // The page of such a site sends none. So the page is made to: what the fixtures do with a
      // request to a counter's host, to the host its script is served from, and to a host nobody knows.
      // None of the addresses is a count or the counter's script, and the first names no site a counter
      // could have (a name of two parts): were the fixtures broken on a machine with a network, what
      // left the browser would count nothing.
      const hosts = ['https://no.such-site.goatcounter.com/not-a-count', 'https://goatcounter.com/not-a-count', 'https://gc.zgo.at/not-a-count', 'https://elsewhere.example/page'];
      watch.allow(/no\.such-site\.goatcounter\.com|\/\/goatcounter\.com|gc\.zgo\.at|elsewhere\.example/);
      const failed: [string, string][] = [];
      page.on('requestfailed', (request) => failed.push([request.url(), request.failure()?.errorText ?? '']));
      await open(page);
      const outcomes = await page.evaluate(
        (addresses) => Promise.all(addresses.map((address) => fetch(address, { method: 'POST', mode: 'no-cors' }).then(() => 'answered', () => 'failed'))),
        hosts,
      );
      expect(outcomes).toEqual(hosts.map(() => 'failed'));
      expect(cutOff(context).counter).toEqual(hosts.slice(0, 3));
      expect(cutOff(context).elsewhere).toEqual(hosts.slice(3));
      await expect.poll(() => failed.map(([address]) => address).sort()).toEqual([...hosts].sort());
      for (const [, error] of failed) expect(error).toContain('net::ERR_BLOCKED_BY_CLIENT');
      // Each is a problem of the test, by its address: a test that did not expect it would fail on it.
      for (const address of hosts) expect(watch.problems.some((problem) => problem.includes(address))).toBe(true);
      expect(watch.counted).toEqual([]);
    });
  });
}
