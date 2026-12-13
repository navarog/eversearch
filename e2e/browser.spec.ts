/**
 * What a browser holds of the site after a visit, and every host a page of it asks: the built site
 * against the list of data/browser.json.
 *
 * The site keeps a few things for a visitor (the theme, the game and its boxes, the place in the
 * list, the files that let it work without a network), sets no cookie and asks no visitor anything.
 * The list has each thing by its name, and README.md says it in words. This spec walks the site the
 * ways a visitor uses it and reads the browser after every step: each cookie, each name of the local
 * and the session storage, each database, each cache, each worker, and the address of every request
 * that was tried. A name or a host that the list does not have fails here, and so does a line of
 * the list that no walk shows: what the site keeps next goes into the list first, and into the
 * README with it (test/publish.test.mjs holds the two together).
 *
 * Every walk is made by two browsers. One has kept nothing. The other comes with things kept for
 * this host that the site does not write: an answer about Google Analytics under the two names by
 * which cardsearch-kit kept one up to 0.10.0, for a folder of the host that is no site's and for
 * this site's own, and cookies under the names of that counter's (`leftBy` below says what they
 * are and what they are not). The site has no use for any of it: such a browser is shown the same
 * pages, asks the same hosts and keeps the same names, and what it came with is still there as it
 * was. The site reads none of it and removes none of it.
 *
 * Three settings. The build at this machine's address, where nothing is counted. The build under
 * its published name with a stand-in for the counter, the one place where a count is sent: there
 * the two count addresses are asked, and no other host. And the build with its service worker on,
 * loaded, loaded again and used without a network. No request leaves the browser for another host:
 * each context has the kit's guard and is kept at home (e2e/home.ts).
 *
 * One test more is about the files that the cache holds, not about its name: after a new version of
 * the site, a drawing that a page shows is the new version's. It needs the browser's own cache, which
 * the kit's guard switches off, so its browser is the one the kit's fixtures open for that
 * (`openWithBrowserCache`; docs/KIT.md, rule 10): no host but this machine's is found in it, and a
 * request to another fails the test.
 */
import { readFileSync } from 'node:fs';
import type { Browser, BrowserContext, BrowserContextOptions, Locator, Page } from '@playwright/test';
import { basePath, cardPath, countAt, expect, game, openWithBrowserCache, prepareContext, publishedHome, showBuildAt, standInForCounter, sumOf, type Counted } from './fixtures.ts';
import { keepAtHome, test, text } from './home.ts';

interface Kept {
  readonly name: string;
  readonly in: 'local storage' | 'session storage' | 'cache storage' | 'service workers';
  /** The walks of this spec that leave the name behind. */
  readonly walks?: readonly string[];
}
interface Asked {
  /** The site's own host, a setting of the config that names an address, or an address. */
  readonly host: string;
  /** Asked from the published host alone. */
  readonly published?: boolean;
  /** Asked in these walks alone. */
  readonly walks?: readonly string[];
}
const record = JSON.parse(readFileSync(new URL('../data/browser.json', import.meta.url), 'utf8')) as {
  cookies: string[];
  databases: string[];
  kept: Kept[];
  withASecondLanguage: Kept[];
  asked: Asked[];
};

type Setting = 'local' | 'published' | 'installed';

/** The owner's other card searches: folders of the published host. */
const SISTERS = game.site.otherSites.map((site) => site.url);
const OWN = "the site's own";

/** A folder of the host that is no site's: the name is made up. */
const NO_SITES_FOLDER = '/a-folder-of-no-site/';

/**
 * What the second browser of a walk comes with, kept for the host. The site writes none of it.
 * In the local storage: the two names by which cardsearch-kit kept a visitor's answer about Google
 * Analytics up to 0.10.0 (`kit:<folder>:consent` and `kit:<folder>:consent-date`), for a folder of
 * the host that is no site's and for this site's own. A site built on that kit with the setting on
 * left them in a browser; this site is built on the kit and has no such setting. And two cookies
 * under the names of that counter's, set for the host. Every value is made up.
 * They are no other site's record: what another site of the host keeps for itself has names of
 * its own, which nothing here knows. They stand for it, as names the site did not write and that
 * are not in the list: the walk holds that the site leaves each as it was.
 */
function leftBy(origin: string) {
  const cookie = { domain: new URL(origin).hostname, path: '/', expires: 1_900_000_000, httpOnly: false, secure: false, sameSite: 'Lax' as const };
  const answer = (folder: string) => [
    { name: `kit:${folder}:consent`, value: 'granted' },
    { name: `kit:${folder}:consent-date`, value: '2026-11-30T12:00:00.000Z' },
  ];
  return {
    cookies: [
      { name: '_ga', value: 'GA1.1.1111111111.1700000000', ...cookie },
      { name: '_ga_MADEUP0001', value: 'GS1.1.1700000000.1.1.1700000000.0.0.0', ...cookie },
    ],
    origins: [{ origin, localStorage: [...answer(NO_SITES_FOLDER), ...answer(basePath)] }],
  };
}

/** What a browser holds at one moment, by name. */
interface Held {
  cookies: Record<string, string>;
  /** The cookies the page's script can read, each as `name=value`. */
  documentCookie: string[];
  local: Record<string, string>;
  session: string[];
  databases: string[];
  caches: string[];
  workers: string[];
}

interface Visit {
  readonly page: Page;
  readonly context: BrowserContext;
  readonly setting: Setting;
  /** The address of the list: this machine's, or the published one. */
  readonly home: string;
  /** The host the build is shown under, with its scheme. */
  readonly origin: string;
  /** What the browser came with. */
  readonly left: Held | null;
  /** Every name the browser held at some step of the walk, by its store. */
  readonly seen: { local: Set<string>; session: Set<string>; caches: Set<string>; workers: Set<string> };
  /** What it held at the last look. */
  last: Held | null;
  /** The address of every request that was tried, the stopped ones among them. */
  readonly tried: string[];
  /** What the stand-in for the counter was sent. */
  readonly counted: Counted[];
  /** Errors of the page's own script. */
  readonly errors: string[];
}

async function visitor(browser: Browser, contextOptions: BrowserContextOptions, baseURL: string | undefined, setting: Setting, withLeftOvers: boolean): Promise<Visit> {
  const origin = setting === 'published' ? game.site.origin : new URL(baseURL!).origin;
  const context = await browser.newContext({ ...contextOptions, baseURL, serviceWorkers: setting === 'installed' ? 'allow' : 'block', ...(withLeftOvers ? { storageState: leftBy(origin) } : {}) });
  await prepareContext(context);
  await keepAtHome(context, baseURL);
  let counted: Counted[] = [];
  if (setting === 'published') {
    await showBuildAt(context);
    counted = await standInForCounter(context);
    // A sister site is a folder of the published host and no file of this build: it is not asked for.
    await context.route(
      (url) => SISTERS.some((sister) => url.href.startsWith(sister)),
      (route) => route.abort('blockedbyclient'),
    );
  }
  const tried: string[] = [];
  context.on('request', (request) => {
    if (/^https?:/.test(request.url())) tried.push(request.url());
  });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  // The page's timers are run on at the end of a walk, so that what waits its turn has left. Not for
  // the installed site: its worker has a clock of its own.
  if (setting !== 'installed') await page.clock.install();
  const left = withLeftOvers ? leftBy(origin) : null;
  return {
    page,
    context,
    setting,
    home: setting === 'published' ? publishedHome : basePath,
    origin,
    left: left && {
      cookies: Object.fromEntries(left.cookies.map((cookie) => [cookie.name, cookie.value])),
      documentCookie: left.cookies.map((cookie) => `${cookie.name}=${cookie.value}`).sort(),
      local: Object.fromEntries(left.origins[0]!.localStorage.map((entry) => [entry.name, entry.value])),
      session: [],
      databases: [],
      caches: [],
      workers: [],
    },
    seen: { local: new Set(), session: new Set(), caches: new Set(), workers: new Set() },
    last: null,
    tried,
    counted,
    errors,
  };
}

/** Reads what the browser holds now, and adds its names to what the walk has seen. */
async function look(visit: Visit): Promise<Held> {
  const cookies = Object.fromEntries((await visit.context.cookies()).map((cookie) => [cookie.name, cookie.value]));
  const inPage = await visit.page.evaluate(async (base) => {
    const registrations = await navigator.serviceWorker.getRegistrations();
    return {
      documentCookie: document.cookie === '' ? [] : document.cookie.split('; ').sort(),
      local: Object.fromEntries(
        Object.keys(localStorage)
          .sort()
          .map((key) => [key, localStorage.getItem(key) ?? '']),
      ),
      session: Object.keys(sessionStorage).sort(),
      databases: (await indexedDB.databases()).map((database) => database.name ?? '').sort(),
      caches: (await caches.keys()).sort(),
      workers: registrations.map((registration) => new URL((registration.active ?? registration.waiting ?? registration.installing)?.scriptURL ?? registration.scope).pathname.slice(base.length)).sort(),
    };
  }, basePath);
  const held: Held = { cookies, ...inPage };
  for (const name of Object.keys(held.local)) visit.seen.local.add(name);
  for (const name of held.session) visit.seen.session.add(name);
  // A cache is named by the build: the letters after the base path are the build's.
  for (const name of held.caches) visit.seen.caches.add(name.replace(new RegExp(`^(kit:${basePath}:)[0-9a-f]+$`), '$1<version>'));
  for (const name of held.workers) visit.seen.workers.add(name);
  visit.last = held;
  return held;
}

/** Whose a request is, in the words of the list: the site's own, a setting of the config, or the address's own host. */
function whose(address: string, visit: Visit): string {
  const url = new URL(address);
  if (SISTERS.some((sister) => address.startsWith(sister))) return 'site.otherSites';
  if (url.origin === visit.origin && url.pathname.startsWith(basePath)) return OWN;
  if (countAt.visits !== '' && url.origin + url.pathname === countAt.visits) return 'count.visits';
  if (countAt.views !== '' && url.origin + url.pathname === countAt.views) return 'count.views';
  return url.origin + url.pathname;
}

/** Holds the walk to the list: what was kept, by name, and which hosts were asked. */
async function asListed(visit: Visit, walk: string): Promise<void> {
  const { page, setting, left } = visit;
  // What waits its turn leaves: the names of the count go four in a second, an empty list is told after one.
  if (setting !== 'installed') await page.clock.runFor(10_000);
  const held = await look(visit);
  const mine = (names: Iterable<string>) => [...names].filter((name) => !(left && name in left.local)).sort();
  const listed = (store: Kept['in']) =>
    record.kept
      .filter((entry) => entry.in === store && entry.walks?.includes(walk))
      .map((entry) => entry.name)
      .sort();
  const where = `${walk}, ${setting}, ${left ? 'a browser that came with things the site does not write' : 'a browser that has kept nothing'}`;

  expect(visit.errors, `${where}: errors of the page's script`).toEqual([]);
  // No cookie, and no database: the list has neither.
  expect(record.cookies, 'data/browser.json lists no cookie').toEqual([]);
  expect(record.databases, 'data/browser.json lists no database').toEqual([]);
  expect(held.cookies, `${where}: the cookies of the browser`).toEqual(left?.cookies ?? {});
  expect(held.documentCookie, `${where}: the cookies the page can read`).toEqual(left?.documentCookie ?? []);
  expect(held.databases, `${where}: databases`).toEqual([]);
  // Each store holds the names the list has for this walk, and no other.
  expect(mine(visit.seen.local), `${where}: names in the local storage`).toEqual(listed('local storage'));
  expect([...visit.seen.session].sort(), `${where}: names in the session storage`).toEqual(listed('session storage'));
  expect([...visit.seen.caches].sort(), `${where}: caches`).toEqual(listed('cache storage'));
  expect([...visit.seen.workers].sort(), `${where}: service workers`).toEqual(listed('service workers'));
  // What the browser came with is there as it was: nothing of the site reads it, and nothing removes it.
  if (left) for (const [name, value] of Object.entries(left.local)) expect(held.local[name], `${where}: ${name}, which the browser came with`).toBe(value);

  // Every request that was tried went where the list says, and to each such place.
  const asked = [...new Set(visit.tried.map((address) => whose(address, visit)))].sort();
  const expected = record.asked
    .filter((entry) => (!entry.published || setting === 'published') && (!entry.walks || entry.walks.includes(walk)))
    .map((entry) => entry.host)
    .filter((host) => !(host === 'count.visits' && countAt.visits === '') && !(host === 'count.views' && countAt.views === ''))
    .sort();
  expect(asked, `${where}: whom the browser asked`).toEqual(expected);
  // The count is sent without a cookie, also from a browser that holds some for the host.
  for (const request of visit.counted) expect(request.headers.cookie, `${where}: a cookie sent with ${request.url}`).toBeUndefined();
  if (setting === 'published' && countAt.visits !== '') expect(visit.counted.length, `${where}: the control, the stand-in was sent the visit`).toBeGreaterThan(0);
}

/** The one element a walk presses. */
async function only(locator: Locator, what: string): Promise<Locator> {
  await expect(locator, what).toHaveCount(1);
  return locator;
}

async function arrive({ page }: Visit, address: string): Promise<void> {
  await page.goto(address);
  await expect(page.locator('.kit-grid__item').first()).toBeVisible();
}

/** On a phone the filters start folded away. */
async function openPanel(page: Page): Promise<void> {
  const panel = page.locator('#kit-filters');
  if (!(await panel.isVisible())) await (await only(page.locator('[aria-controls="kit-filters"]'), 'the Filters button')).click();
  await expect(panel).toBeVisible();
}

const tile = (page: Page, id: string) => page.locator(`.es-switch__game[data-game="${id}"]`);
const chip = (page: Page, filter: string, value: string) => page.locator(`#kit-filters [data-filter="${filter}"] [data-value="${value}"]`);
const dialog = (page: Page) => page.locator('dialog.kit-dialog');
/** The address of an entry the config's fixtures name, under the home of this visit. */
const entryAddress = (visit: Visit) => (visit.setting === 'published' ? game.site.origin : '') + cardPath(game.e2e.search.id);

/** The ways a visitor uses the site. Each ends where it ends: `asListed` reads the browser after it. */
const WALKS: Record<string, (visit: Visit) => Promise<void>> = {
  // A first visit, and nothing pressed.
  'first-visit': async (visit) => {
    await arrive(visit, visit.home);
  },

  // A first visit from a page of another host: the browser is told that page, and the host is asked nothing.
  'arrived-from': async (visit) => {
    await visit.page.goto(visit.home, { referer: 'https://forum.example/thread/12?words=that+were+typed' });
    await expect(visit.page.locator('.kit-grid__item').first()).toBeVisible();
    expect(await visit.page.evaluate(() => document.referrer), 'the control: the page was told where the visitor came from').toContain('forum.example');
  },

  // A box switched off, another switched on, the game switched, "Reset".
  'game-and-box': async (visit) => {
    const { page } = visit;
    await arrive(visit, visit.home);
    await look(visit);
    await openPanel(page);
    const base = await only(chip(page, 'box', 'base'), 'the chip of the base game');
    await base.click();
    await expect(base).toHaveAttribute('aria-pressed', 'false');
    await look(visit);
    const second = await only(chip(page, 'box', 'pearlbrook'), 'the chip of Pearlbrook');
    await second.click();
    await expect(second).toHaveAttribute('aria-pressed', 'true');
    await look(visit);
    await (await only(tile(page, 'duo'), 'the game Duo')).click();
    await expect(page).toHaveURL(/[?&]game=duo/);
    await look(visit);
    await (await only(page.locator('[data-reset]'), '"Reset"')).click();
    await expect(page).toHaveURL(/[?&]game=everdell&box=base/);
  },

  // A search typed and emptied, a chip, "works with", the order. The site has no range, no switch and
  // no group of filters to fold, and one kind of list.
  'search-filters-order': async (visit) => {
    const { page } = visit;
    await arrive(visit, visit.home);
    const search = await only(page.locator('#kit-search'), 'the search box');
    await search.click();
    await page.keyboard.type('farm', { delay: 40 });
    await expect(page).toHaveURL(/[?&]find=farm/);
    await look(visit);
    await search.fill('');
    await look(visit);
    await openPanel(page);
    const critter = await only(chip(page, 'kind', 'critter'), 'the chip of the kind "critter"');
    await critter.click();
    await expect(critter).toHaveAttribute('aria-pressed', 'true');
    await look(visit);
    await (await only(page.locator('.es-with select'), 'the picker of "works with"')).selectOption('base-farm');
    await expect(page).toHaveURL(/[?&]with=base-farm/);
    await look(visit);
    await (await only(page.locator('.kit-results__sort select'), 'the menu of the order')).selectOption({ index: 1 });
    await expect(page).toHaveURL(/[?&]sort=/);
  },

  // The theme chosen, and left to the system again: that takes its name out of the browser.
  theme: async (visit) => {
    const { page } = visit;
    await arrive(visit, visit.home);
    for (const choice of ['dark', 'light']) {
      await (await only(page.locator(`[data-theme-choice="${choice}"]`), `the choice "${choice}" of the theme`)).click();
      await expect(page.locator('html')).toHaveAttribute('data-theme', choice);
      expect((await look(visit)).local['kit:theme'], `the theme "${choice}" is kept`).toBe(choice);
    }
    await (await only(page.locator('[data-theme-choice="system"]'), `the choice "${text('theme.system')}" of the theme`)).click();
    await expect.poll(async () => (await look(visit)).local['kit:theme'], { message: `a press on "${text('theme.system')}" removes what was kept` }).toBeUndefined();
  },

  // An entry opened from a place down the list, and the list come back to.
  'card-and-back': async (visit) => {
    const { page } = visit;
    await arrive(visit, visit.home);
    await page.mouse.move(200, 500);
    await page.mouse.wheel(0, 1400);
    await expect.poll(() => page.evaluate(() => scrollY), { message: 'the list is scrolled' }).toBeGreaterThan(400);
    // An entry whose top is on the screen now: the list has only the rows near the screen in the page.
    const id = await page.evaluate(() => {
      const items = [...document.querySelectorAll<HTMLElement>('.kit-grid__item')];
      return items.find((item) => item.getBoundingClientRect().top > 150 && item.getBoundingClientRect().top < innerHeight - 150)?.dataset.cardId ?? null;
    });
    expect(id, 'an entry whose top is on the screen').not.toBeNull();
    await (await only(page.locator(`.kit-grid__item[data-card-id="${id}"] .kit-card__title a`), `the link of the entry ${id}`)).click();
    await expect(dialog(page)).toBeVisible();
    await look(visit);
    await page.keyboard.press('Escape');
    await expect(dialog(page)).toBeHidden();
  },

  // A search, another game, a chip, then Back and Forward twice each and a reload.
  'back-forward': async (visit) => {
    const { page } = visit;
    await arrive(visit, visit.home);
    await (await only(page.locator('#kit-search'), 'the search box')).click();
    await page.keyboard.type('inn', { delay: 40 });
    await expect(page).toHaveURL(/[?&]find=inn/);
    await (await only(tile(page, 'emerland'), 'the game Emerland')).click();
    await expect(page).toHaveURL(/[?&]game=emerland/);
    await look(visit);
    await openPanel(page);
    // A chip that this game's list shows: the style sheet hides the filters a game has no use for.
    const shown = page.locator('#kit-filters .kit-filter:not([data-filter="game"]) .kit-chip:visible');
    expect(await shown.count(), 'chips that Emerland shows').toBeGreaterThan(0);
    const before = page.url();
    await shown.first().click();
    await expect(page).not.toHaveURL(before);
    for (const go of [() => page.goBack(), () => page.goBack(), () => page.goForward(), () => page.goForward(), () => page.reload()]) {
      await go();
      await expect(page.locator('#kit-search')).toBeVisible();
      await look(visit);
    }
  },

  // A link to another of the owner's card searches pressed, and the way back. The request is stopped
  // before it leaves, and the tab then shows the browser's own page for that: the list is left all the
  // same, which is when its place is kept.
  'sister-link': async (visit) => {
    const { page } = visit;
    await arrive(visit, visit.home);
    await look(visit);
    const link = await only(page.locator(`.kit-footer nav a[href="${SISTERS[0]}"]`), 'the link to the first of the other card searches');
    const sent = page.waitForEvent('request', (request) => request.url() === SISTERS[0]);
    await link.click({ noWaitAfter: true });
    const request = await sent;
    // It is the visitor's own step to that site, and tells it the host they came from and no more.
    expect(request.isNavigationRequest(), 'the link is followed as a link').toBe(true);
    expect(request.method()).toBe('GET');
    expect(request.headers().referer, 'what the other site is told of where the visitor came from').toBe(`${visit.origin}/`);
    await expect(page).not.toHaveURL(/^https?:/);
    await page.goBack();
    await expect(page.locator('.kit-grid__item').first()).toBeVisible();
  },

  // The kinds of page beside the list, and the site's own controls that open something.
  'other-pages': async (visit) => {
    const { page, home } = visit;
    await arrive(visit, home);
    await (await only(page.locator('details[data-missing] summary'), 'the note on what is missing')).click();
    await expect(page.locator('details[data-missing]')).toHaveAttribute('open', '');
    await (await only(page.locator('[data-info] .es-info__button'), 'the round button')).click();
    await expect(page.locator('[data-info-about]')).toBeVisible();
    await look(visit);
    await page.goto(`${home}credits/`);
    await expect(page.locator('[data-credits]')).toBeVisible();
    await page.mouse.move(200, 500);
    await page.mouse.wheel(0, 3000);
    await look(visit);
    await page.goto(entryAddress(visit));
    await expect(dialog(page)).toBeVisible();
    await look(visit);
    await page.goto(`${home}no-such-page/`);
    await expect(page.locator('[data-not-found]')).toContainText(text('notFound.title'));
    await look(visit);
    await page.goto(`${home}${game.e2e.whole ?? ''}`);
    await expect(page.locator('.kit-grid__item').first()).toBeVisible();
    await page.mouse.move(200, 500);
    for (let turn = 0; turn < 4; turn++) await page.mouse.wheel(0, 2500);
  },
};

for (const setting of ['local', 'published'] as const) {
  test.describe(setting === 'local' ? 'the build on this machine' : 'the build under its published name, with a stand-in for the counter', () => {
    for (const [walk, run] of Object.entries(WALKS)) {
      test(`${walk}: the browser holds the names that data/browser.json has for it and asks the hosts it lists, with nothing kept before and with things kept for the host that the site does not write`, async ({ browser, contextOptions, baseURL }) => {
        test.setTimeout(180_000);
        for (const withLeftOvers of [false, true]) {
          const visit = await visitor(browser, contextOptions, baseURL, setting, withLeftOvers);
          await run(visit);
          await asListed(visit, walk);
          await visit.context.close();
        }
      });
    }
  });
}

test('installed: with its service worker the site keeps its files and the names data/browser.json has, loaded, loaded again and used without a network, and asks its own host alone', async ({ browser, contextOptions, baseURL }) => {
  test.setTimeout(180_000);
  test.skip(game.offline !== true, 'the site has no service worker');
  for (const withLeftOvers of [false, true]) {
    const visit = await visitor(browser, contextOptions, baseURL, 'installed', withLeftOvers);
    const { page, context } = visit;
    await arrive(visit, visit.home);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
    await look(visit);
    await page.reload();
    await expect(page.locator('.kit-grid__item').first()).toBeVisible();
    await look(visit);
    await context.setOffline(true);
    await page.reload();
    await expect(page.locator('.kit-grid__item').first()).toBeVisible();
    await look(visit);
    await page.goto(entryAddress(visit));
    await expect(dialog(page)).toBeVisible();
    await page.goto(visit.home);
    await expect(page.locator('.kit-grid__item').first()).toBeVisible();
    await (await only(page.locator('[data-theme-choice="dark"]'), 'the choice "dark" of the theme')).click();
    await (await only(tile(page, 'duo'), 'the game Duo')).click();
    await expect(page).toHaveURL(/[?&]game=duo/);
    await context.setOffline(false);
    await asListed(visit, 'installed');
    await context.close();
  }
});

test("a new version: a drawing that the page shows, and that the worker saves when it is first shown, is the new version's after it, asked of the host past the copy the browser kept", async ({ browser, contextOptions }) => {
  test.skip(game.offline !== true, 'the site has no service worker');
  // The sprig beside the page's headings in the light theme (src/game/theme.css, `--es-sprig`): the
  // style sheet asks for it, and the worker's list of what it saves at the first visit does not have it.
  const drawing = 'drawn/sprig-light.svg';
  const visit = await openWithBrowserCache(browser, contextOptions);
  try {
    expect(visit.files.saved, 'the list of what sw.js saves at the first visit').not.toContain(drawing);
    expect(visit.files.others, 'the files of the build that are saved when they are first shown').toContain(drawing);
    const built = readFileSync(new URL(`../dist/${drawing}`, import.meta.url));
    // The new version's drawing: the same picture with a comment after it, so that its bytes differ.
    const next = Buffer.concat([built, Buffer.from('\n<!-- the next version -->\n')]);
    const which = new Map([
      [built.length, 'of the version before'],
      [next.length, 'of the new version'],
    ]);
    /** The page's own requests for the drawing in this load, by the browser's record of them: whose bytes each was given. */
    const shown = (page: Page) =>
      page
        .evaluate((address) => performance.getEntriesByType('resource').flatMap((entry) => (entry.name === address ? [(entry as PerformanceResourceTiming).decodedBodySize] : [])), visit.home + drawing)
        .then((sizes) => sizes.map((size) => which.get(size) ?? `${size} bytes`));
    const asked = (from: number) => visit.answered.slice(from).filter((answer) => answer.file === drawing);

    // A first visit: the page shows the drawing, and the browser keeps its own copy of it.
    const page = await visit.context.newPage();
    await page.goto(visit.home);
    await expect(page.locator('.kit-grid__item').first()).toBeVisible();
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
    await expect.poll(() => shown(page), { message: "the page's own requests for the drawing at the first visit" }).toEqual(['of the version before']);
    expect(asked(0), 'the host was asked for the drawing once').toEqual([{ file: drawing, conditional: false, status: 200, bytes: built.length }]);

    // The new version, a moment later: its worker takes over, and the page is loaded again.
    const before = visit.answered.length;
    visit.publish({ [drawing]: next });
    await visit.newWorker(page);
    await page.reload();
    await expect(page.locator('.kit-grid__item').first()).toBeVisible();
    await expect.poll(() => shown(page), { message: "the page's own requests for the drawing after the new version" }).toEqual(['of the new version']);
    await expect.poll(() => visit.kept(page, drawing), { message: "what the new version's cache holds of the drawing" }).toBe(sumOf(next));
    expect(asked(before), 'the host was asked for the drawing once after the new version, by a request that names the copy the browser kept').toEqual([{ file: drawing, conditional: true, status: 200, bytes: next.length }]);
    // The page is given the same when it asks again, and the host is not.
    expect(await visit.given(page, drawing)).toBe(sumOf(next));
    expect(asked(before)).toHaveLength(1);
  } finally {
    await visit.close();
  }
});

test('data/browser.json lists nothing that no walk shows, and what a second language would keep is not kept by the site in one', () => {
  const walks = [...Object.keys(WALKS), 'installed'];
  for (const entry of [...record.kept, ...record.asked]) {
    for (const walk of entry.walks ?? []) expect(walks, `data/browser.json names the walk "${walk}", which this spec does not have`).toContain(walk);
  }
  for (const entry of record.kept) expect(entry.walks?.length ?? 0, `${entry.name}: data/browser.json names no walk that leaves it, so nothing here shows that it is kept`).toBeGreaterThan(0);
  // The names are the site's own: under its base path, but for the theme, whose name the kit gives no
  // folder (a site of the host that is built on the same kit follows one choice).
  for (const entry of [...record.kept, ...record.withASecondLanguage]) {
    if (entry.in === 'service workers' || entry.name === 'kit:theme') continue;
    expect(entry.name.startsWith(`kit:${basePath}:`), `${entry.name} is kept under the site's base path`).toBe(true);
  }
  expect(record.withASecondLanguage.map((entry) => entry.name)).toEqual([`kit:${basePath}:language`]);
  expect(game.languages.length, 'the site has a second language, and a pick is kept then: its line of data/browser.json goes into `kept`, with a walk here that picks one').toBe(1);
});
