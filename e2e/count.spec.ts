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
  STAND_IN_COOKIE,
  basePath,
  cardById,
  cardPath,
  cardTranslations,
  countAt,
  cutOff,
  expect,
  game,
  keptInBrowser,
  listQuery,
  missedAtTheMiddle,
  openFilters,
  pickLanguage,
  prepareContext,
  publishedHome,
  showBuildAt,
  standInForCounter,
  test,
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
/** What the page says is counted, in the first language: with the page view where there is a second address. */
const SAID_KEY = VIEWS ? 'count.said.views' : 'count.said';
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
 * The counter has heard exactly `expected`, also once everything the page would send later has been
 * sent: the timers the page has set for the next ten seconds of its own time are run at once.
 */
async function expectCounted(page: Page, watch: Watch, expected: Sent[]): Promise<void> {
  await expect.poll(() => short(watch.counted), { message: 'what the counter was sent' }).toEqual(expected);
  await page.clock.runFor(10_000);
  await frames(page);
  expect(short(watch.counted), 'what the counter was sent, ten seconds on').toEqual(expected);
}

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
      const plain = await lines.evaluate((line) => {
        const own = getComputedStyle(line);
        const other = getComputedStyle(line.previousElementSibling!);
        return own.fontSize === other.fontSize && own.color === other.color && own.fontWeight === other.fontWeight;
      });
      expect(plain).toBe(true);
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
      for (const [kind, address, shown] of pages) {
        await page.goto(address);
        await expect(page.locator(shown).first()).toBeVisible();
        expected.push(...load(kind));
        await expectCounted(page, watch, expected);
        await expect(page.locator('.kit-footer [data-count-said]')).toHaveText(SAID);
      }
      // Control: the card's own address and the tab's title name the card.
      expect(pages[0]![1]).toContain(slug);
      expect(slug.length).toBeGreaterThan(2);
      for (const request of watch.counted) {
        expect(wholeOf(request)).not.toContain(slug);
        expect(wholeOf(request)).not.toContain(String(card.name));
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
      const expected = load().map(sentAs);
      await expect.poll(() => cutOff(context).counter, { message: 'requests stopped by the suite' }).toEqual(expected);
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
      // The address as the page was opened with it, noted before any script of the page runs.
      await page.addInitScript(() => {
        (window as unknown as { opened: string }).opened = window.location.href;
      });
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
      await expect.poll(() => short(watch.counted), { message: 'what the counter was sent' }).toEqual(expected);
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
      await expect.poll(() => short(watch.counted), { message: 'what the counter was sent' }).toEqual(expected);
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

      test('nothing a visitor does on the page is counted: a search, a filter, a card, Back and Forward, a language, the question and both answers', async ({ page, watch }) => {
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

        // The counter has what the page load sent, letter for letter, and no more.
        await expectCounted(page, watch, load());
        expect(watch.counted.map((request) => request.url)).toEqual(load().map(sentAs));
        for (const request of watch.counted) expect([request.body, request.headers.referer, request.headers.cookie]).toEqual([null, undefined, undefined]);
      });
    });

    test('the count learns nothing of the language: not the one a visit begins in or is offered, not a press on the line of a first visit, not the note under a card, the text of the first language or a correction', async ({ page, watch }) => {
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
      const printed: readonly string[] = game.note?.printed ?? [];
      const noted = others
        .flatMap((code) => Object.entries(cardTranslations(code) as unknown as Readonly<Record<string, Readonly<Record<string, unknown>>>>).map(([id, own]) => ({ code, id, own })))
        .find(({ own }) => Object.keys(own).some((field) => field !== '$from' && !printed.includes(((own.$from ?? {}) as Readonly<Record<string, string>>)[field] ?? '')));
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
      // The counter has what the page loads sent, letter for letter, and no more: no field for a language, no text of a card.
      await expectCounted(page, watch, expected);
      expect(watch.counted.map((request) => request.url)).toEqual(expected.map(sentAs));
      for (const request of watch.counted) {
        expect([request.body, request.headers.referer, request.headers.cookie]).toEqual([null, undefined, undefined]);
        expect(wholeOf(request)).not.toMatch(/lang=|issues|translation/);
      }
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
        expect(consoleErrors).toHaveLength(errors * load().length);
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
      await expectCounted(page, watch, []);
      await becomes('visible');
      await expectCounted(page, watch, load());
      await becomes('hidden');
      await becomes('visible');
      await expectCounted(page, watch, load());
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
      for (const request of watch.counted) expect(request.fields).not.toHaveProperty('b');
      expect(watch.counted).toHaveLength(load().length);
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
      await expect.poll(() => short(watch.counted).slice(1)).toEqual(load());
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
      // The language is no part of what is counted.
      await expectCounted(page, watch, languages.flatMap(() => load()));
      for (const request of watch.counted) expect(request.url).not.toMatch(/lang|[?&](?!p=|e=|b=)/);
    });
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
