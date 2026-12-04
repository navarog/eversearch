/**
 * What every browser test shares. The game, its cards and the things to look
 * for all come from src/game/config.ts and data/, so a site made from the kit
 * runs the same tests against its own game.
 *
 * Every test also watches the page: a console error, a failed request, a
 * request to any other host or an HTTP error fails the test. Requests to
 * Google Analytics are always cut off, so no test ever sends a real hit.
 */
import { existsSync, readFileSync } from 'node:fs';
import { test as base, expect, type BrowserContext, type Page } from '@playwright/test';
import { game as config } from '../src/game/config.ts';
import type { AnyCard, AnyGame } from '../src/kit/core/define.ts';
import { cardSlugs } from '../src/kit/core/slugs.ts';
import { permittedAssets, type AssetSource } from '../src/kit/core/sources.ts';
import { siteKey } from '../src/kit/core/storage.ts';
import { viewQuery } from '../src/kit/core/url.ts';
import { EMPTY_VIEW, defaultSection, sectionFacts } from '../src/kit/core/view.ts';

export const game: AnyGame = config;
export const cards = (JSON.parse(readFileSync(new URL('../data/cards.json', import.meta.url), 'utf8')) as { cards: AnyCard[] })
  .cards;
export const slugs = cardSlugs(cards);
export const basePath = game.site.basePath;
export const cardById = (id: string) => cards.find((card) => card.id === id)!;
export const cardPath = (id: string) => `${basePath}card/${slugs.get(id)}/`;

/**
 * A game with sections (`sections` in the config) shows one of them at a time. `sections` has what each
 * holds: how many cards, its filters, sort orders and values. A game without has one list, named ''.
 */
export const sections = sectionFacts(game, cards);
export const sectionField = game.sections?.field;
/** The section of the plain address, and the cards, filters and sort orders a visitor finds there. */
export const firstSection = defaultSection(game);
export const listed = sectionField ? cards.filter((card) => card[sectionField] === firstSection) : cards;
export const filters = sections[firstSection]!.filters.filter((filter) => !filter.hidden);
export const sorts = sections[firstSection]!.sorts;
/** The address of every list of the site, as a query: one for a game without sections. */
export const sectionQuery = (section: string) => viewQuery(game, { ...EMPTY_VIEW, section });
export const lists = Object.keys(sections)
  .filter((section) => sections[section]!.total > 0)
  .map(sectionQuery);

/** Cards that carry a picture (a field of the kind `picture`), if the game has any. */
export const pictureField = Object.entries(game.fields).find(([, def]) => def.kind === 'picture')?.[0];
export const cardsWithPicture = pictureField ? cards.filter((card) => typeof card[pictureField] === 'string') : [];

/** The entries of `data/sources.json`, and those of them that are shown with permission and are not open. */
export const sources = (JSON.parse(readFileSync(new URL('../data/sources.json', import.meta.url), 'utf8')) as { assets: AssetSource[] }).assets;
export const permitted = permittedAssets(sources);

/** The card texts of another language (`data/cards.<language>.json`), if the game has them. */
export function cardTranslations(language: string): Record<string, { name?: string }> {
  const file = new URL(`../data/cards.${language}.json`, import.meta.url);
  return existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as Record<string, { name?: string }>) : {};
}

export const ANALYTICS = /google-analytics\.com|googletagmanager\.com|analytics\.google\.com/;

/**
 * For a spec that opens a browser context of its own (`browser.newContext()`): what the context of every
 * other test gets from these fixtures. Google's hosts are cut off, and a site that counts visits finds the
 * question answered "no" ahead of time, so the page does not ask it and nothing stands above the search box
 * that the other tests do not have there. With `'ask'` the question is left to the test. Returns the
 * requests to Google that were cut off, as they come.
 */
export async function prepareContext(context: BrowserContext, consent: 'denied' | 'ask' = 'denied'): Promise<string[]> {
  const analytics: string[] = [];
  await context.route(ANALYTICS, (route) => {
    analytics.push(route.request().url());
    return route.abort();
  });
  if (game.analytics && consent === 'denied') {
    await context.addInitScript((key) => localStorage.setItem(key, 'denied'), siteKey(game, 'consent'));
  }
  return analytics;
}

export interface Watch {
  /** Everything that went wrong on the page. */
  readonly problems: string[];
  /** Requests the page tried to send to Google Analytics (all cut off). */
  readonly analytics: string[];
  /** Problems a test expects, such as the 404 of an unknown address. */
  allow(pattern: RegExp): void;
}

export const test = base.extend<{ watch: Watch; consent: 'denied' | 'ask' }>({
  // Sites that count visits ask first; most tests answer "no" ahead of time.
  consent: ['denied', { option: true }],
  watch: [
    async ({ context, page, baseURL, consent }, use) => {
      const problems: string[] = [];
      const allowed: RegExp[] = [];
      const origin = new URL(baseURL!).origin;
      const analytics = await prepareContext(context, consent);
      page.on('console', (message) => {
        if (message.type() !== 'error') return;
        // The analytics request cut off above shows up as a resource that failed to load.
        if (ANALYTICS.test(message.location().url)) return;
        problems.push(`console error: ${message.text()}`);
      });
      page.on('pageerror', (error) => problems.push(`page error: ${error.message}`));
      page.on('requestfailed', (request) => {
        if (ANALYTICS.test(request.url())) return;
        // A picture still loading when the test moves on to another page was not refused, only left behind.
        if (request.failure()?.errorText === 'net::ERR_ABORTED') return;
        problems.push(`failed request: ${request.url()}`);
      });
      page.on('response', (response) => {
        if (response.status() >= 400) problems.push(`HTTP ${response.status()}: ${response.url()}`);
      });
      page.on('request', (request) => {
        const url = request.url();
        if (/^https?:/.test(url) && new URL(url).origin !== origin && !ANALYTICS.test(url)) {
          problems.push(`request to another host: ${url}`);
        }
      });

      await use({ problems, analytics, allow: (pattern) => allowed.push(pattern) });

      expect(
        problems.filter((problem) => !allowed.some((pattern) => pattern.test(problem))),
        'console errors, failed requests, HTTP errors or requests to other hosts',
      ).toEqual([]);
      if (!game.analytics) expect(analytics, 'requests to Google Analytics').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

/** How many cards the results bar says there are. */
export async function resultCount(page: Page): Promise<number> {
  return Number(await page.locator('[data-result-count]').getAttribute('data-result-count'));
}

export const firstCardId = (page: Page) => page.locator('.kit-grid__item').first().getAttribute('data-card-id');

/** On a phone the filters start folded away: this opens the panel, and leaves its groups as they are. */
export async function openFilterPanel(page: Page): Promise<void> {
  const panel = page.locator('#kit-filters');
  if (!(await panel.isVisible())) await page.locator('[aria-controls="kit-filters"]').click();
  await expect(panel).toBeVisible();
}

/** Opens the filters: the panel, and every group of filters in it that is closed. */
export async function openFilters(page: Page): Promise<void> {
  await openFilterPanel(page);
  const closed = page.locator('#kit-filters [data-group] > .kit-group__head > button[aria-expanded="false"]');
  for (let left = await closed.count(); left > 0; left--) await closed.first().click();
  await expect(closed).toHaveCount(0);
}

/**
 * Walks down the whole list, a screen at a time, and calls `visit` at every stop: at the top, and after
 * each scroll once the rows for the new position are drawn. Only the rows near the screen are in the page,
 * so this is how a test gets to see every card. Returns the number of stops.
 *
 * The walk ends when the last card of the list has been in the page. What stands under the list (the
 * footer, a part of the site's own) may be as tall as it likes: the walk does not go on into it.
 */
export async function walkList(page: Page, visit: () => Promise<void>): Promise<number> {
  const frame = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  await page.evaluate(() => window.scrollTo(0, 0));
  await frame();
  // A row a stop at the least; a list that needs more stops than it has cards is not being walked.
  const most = (await resultCount(page)) + 10;
  for (let stops = 1; ; stops++) {
    await visit();
    const { last, next, end, at } = await page.evaluate(() => {
      const items = [...document.querySelectorAll<HTMLElement>('.kit-grid__item')];
      // On to the first row that is not in the page yet.
      const bottom = Math.max(...items.map((item) => item.getBoundingClientRect().bottom));
      return {
        last: items.some((item) => item.getAttribute('aria-posinset') === item.getAttribute('aria-setsize')),
        next: Math.floor(window.scrollY + bottom - 80),
        end: document.documentElement.scrollHeight - window.innerHeight,
        at: Math.round(window.scrollY),
      };
    });
    if (last || at >= end - 1) return stops;
    if (next <= at || stops >= most) {
      throw new Error(`the walk down the list got stuck ${at} px down the page after ${stops} stops: no further card came into the page`);
    }
    await page.evaluate((y) => window.scrollTo(0, y), Math.min(next, end));
    // The rows for the new position are drawn a frame after the scroll.
    await frame();
  }
}

/** Opens the grid and waits for the first cards. */
export async function openGrid(page: Page, query = ''): Promise<void> {
  await page.goto(basePath + query);
  await expect(page.locator('.kit-grid__item').first()).toBeVisible();
}
