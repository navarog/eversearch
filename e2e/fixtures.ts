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
import { GRID_GAP, gridColumns, gridTightWidths, groundShown, withBuild, type AnyCard, type AnyGame, type BuildConfig } from '../src/kit/core/define.ts';
import { cardSlugs } from '../src/kit/core/slugs.ts';
import { groundAssets, madeByModel, modelAssets, onGround as standsOnGround, permittedAssets, withoutPictures, type AssetSource } from '../src/kit/core/sources.ts';
import { siteKey } from '../src/kit/core/storage.ts';
import { parseView, viewQuery } from '../src/kit/core/url.ts';
import { EMPTY_VIEW, defaultSection, sectionFacts, type ViewState } from '../src/kit/core/view.ts';

/**
 * What only the build and the workflow read (`deploy`, `robots`, and the switch for the files on a
 * ground), when the site keeps it in `src/game/build.ts`, where the page does not get it; undefined
 * for a site without that file.
 */
const buildFile = new URL('../src/game/build.ts', import.meta.url);
export const buildOnly: BuildConfig | undefined = existsSync(buildFile) ? ((await import(buildFile.href)) as { build: BuildConfig }).build : undefined;
/** The game as the build sees it: the config, with those settings. */
export const game: AnyGame = withBuild<AnyGame>(config, buildOnly);
/** The config as the page gets it. */
export const pageConfig: AnyGame = config;

/**
 * `data/sources.json` as it is in the repository, and the files of it that stand on a ground: nobody
 * licensed them and nobody permitted the site to show them. The switch of `src/game/build.ts` says
 * whether the site shows them (`onGround`) or has taken them off (`offGround`). One of the two lists is
 * empty, and both are in a site without such a file.
 */
export const sourcesOnRecord = (JSON.parse(readFileSync(new URL('../data/sources.json', import.meta.url), 'utf8')) as { assets: AssetSource[] }).assets;
const grounded = groundAssets(sourcesOnRecord);
export const onGround = groundShown(buildOnly) ? grounded : [];
export const offGround = groundShown(buildOnly) ? [] : grounded;

/** `data/cards.json` as it is in the repository. */
export const cardsOnRecord = (JSON.parse(readFileSync(new URL('../data/cards.json', import.meta.url), 'utf8')) as { cards: AnyCard[] }).cards;
const pictureFields = Object.entries(game.fields).flatMap(([name, def]) => (def.kind === 'picture' ? [name] : []));
/** The cards as the page gets them: while the files on a ground are switched off, without the pictures that are such files. */
export const cards = offGround.length > 0 ? withoutPictures(cardsOnRecord, pictureFields, offGround) : cardsOnRecord;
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
/** The address of a section's list, as a query. */
export const sectionQuery = (section: string) => viewQuery(game, { ...EMPTY_VIEW, section });

/**
 * The list the inherited tests work on, as a query. It is the plain address (`''`) unless the site names
 * another (`e2e.whole` in the config): a site whose plain address shows a browser that has kept nothing
 * a part of its cards names the address that shows them all (`'?game=a,b,c'`). Every test that needs
 * the list opens that address, with `openList`, and `listed`, `filters` and `sorts` are about it.
 */
export const whole = game.e2e.whole ?? '';
/** That address with more asked of the list: `listQuery('?find=lantern')`. With nothing more, the list itself. */
export const listQuery = (more = ''): string => (whole === '' ? more : more === '' ? whole : `${whole}&${more.replace(/^\?/, '')}`);
/** What that address turns on, as a view; nothing for a site that names none. */
const wholeView = parseView(game, whole);
/**
 * A view as it is asked of that list: what the list's own address turns on stays on beside it. For a
 * test that writes an address with `viewQuery`; a site that names no address gets the view back as it is.
 */
export const listView = (view: ViewState): ViewState =>
  whole === '' ? view : { ...view, chips: { ...wholeView.chips, ...view.chips }, ranges: { ...wholeView.ranges, ...view.ranges }, toggles: { ...wholeView.toggles, ...view.toggles } };
/**
 * How many of the filters in the panel that address turns on: the "Filters" button counts them with
 * the ones a test turns on, and "Clear all" is offered while they are on. Read from the address and the
 * config, not from the kit's own count.
 */
export const listFilters = [...new Set(new URLSearchParams(whole).keys())].filter((id) => game.filters.some((filter) => filter.id === id && !filter.hidden)).length;
/** The address of every list of the site, as a query: one for a game without sections. */
export const lists = Object.keys(sections)
  .filter((section) => sections[section]!.total > 0)
  .map((section) => whole || sectionQuery(section));

/** Cards that carry a picture (a field of the kind `picture`), if the game has any. */
export const pictureField = Object.entries(game.fields).find(([, def]) => def.kind === 'picture')?.[0];
export const cardsWithPicture = pictureField ? cards.filter((card) => typeof card[pictureField] === 'string') : [];

/**
 * The entries of `data/sources.json` as the page gets them (without the files on a ground while those
 * are switched off); those of them that are shown with the permission of their owners and are not
 * open; and the pictures a model made, which a site shows on its owner's ruling only.
 */
export const sources = offGround.length > 0 ? sourcesOnRecord.filter((entry) => !standsOnGround(entry)) : sourcesOnRecord;
export const byModel = modelAssets(sources);
export const permitted = permittedAssets(sources).filter((entry) => !madeByModel(entry));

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
 * Whether what the page offers can be had: each element of the selector that is shown is brought on
 * screen and asked for at its middle, and the ones where something else lies there are named. For a
 * test of a first visit, when the question about counting stands in the page: nothing may lie over a
 * control. The middle is that of the element's first line: a link that runs over two lines has the
 * middle of its box beside its words.
 */
export async function missedAtTheMiddle(page: Page, selector: string): Promise<{ tried: number; missed: string[] }> {
  return page.locator(selector).evaluateAll((elements) => {
    const name = (element: Element) => `<${element.tagName.toLowerCase()}${element.className && typeof element.className === 'string' ? ` class="${element.className}"` : ''}>`;
    const missed: string[] = [];
    let tried = 0;
    for (const element of elements) {
      const style = getComputedStyle(element);
      if (style.display === 'none' || style.visibility === 'hidden' || element.getClientRects().length === 0) continue;
      element.scrollIntoView({ block: 'center', behavior: 'instant' });
      const box = element.getClientRects()[0]!;
      const [x, y] = [box.left + box.width / 2, box.top + box.height / 2];
      const hit = document.elementFromPoint(x, y);
      tried += 1;
      if (hit === null || !(hit === element || element.contains(hit))) {
        missed.push(`${name(element)} "${(element.textContent ?? '').trim().slice(0, 40)}" at ${Math.round(x)},${Math.round(y)}: ${hit ? name(hit) : 'nothing'} is there`);
      }
    }
    return { tried, missed };
  });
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

/**
 * Opens the address given and waits for the first cards: with no query the plain address, whatever the
 * site shows a browser there. A test that needs the list the tests work on opens it with `openList`.
 */
export async function openGrid(page: Page, query = ''): Promise<void> {
  await page.goto(basePath + query);
  await expect(page.locator('.kit-grid__item').first()).toBeVisible();
}

/**
 * Opens the list the tests work on and waits for the first cards: the plain address, or the address the
 * site names for it (`e2e.whole`). `more` asks more of that list: `openList(page, '?find=lantern')`.
 */
export async function openList(page: Page, more = ''): Promise<void> {
  await openGrid(page, listQuery(more));
}

/**
 * Picks a language the way a visitor does: the button in the header, then the language's row in the
 * list of all of them. For a site with more than one language.
 */
export async function pickLanguage(page: Page, language: string): Promise<void> {
  await page.locator('[data-language-button]').click();
  const row = page.locator(`dialog[data-languages] [data-languages-group="all"] a[data-language="${language}"]`);
  await row.scrollIntoViewIfNeeded();
  await row.click();
  await expect(page.locator('dialog[data-languages]')).toHaveCount(0);
  await expect(page.locator('html')).toHaveAttribute('lang', language);
}

/**
 * The cards that hold more than their place in the grid gives them (`grid.cardHeight`), each named with
 * the pixels it lacks. The grid gives every card the same height. Text is cut with an ellipsis; anything
 * else that does not fit would be cut off without a sign.
 *
 * The whole list is walked, of every section, on this screen and on a screen for each card width at
 * which a card has the least room: the narrowest card, and every width from which `cardHeight` gives
 * less. Each in as many columns as this screen has, or in fewer when cards that wide do not come in that
 * many. With `language` (a site with more than one) the pages are opened in that language and looked at
 * once its card texts are in; without, as the page comes.
 */
export async function cardsTooTall(page: Page, language?: string): Promise<string[]> {
  const size = page.viewportSize()!;
  const walked = Object.keys(sections).filter((section) => sections[section]!.total > 0);
  const open = async (section: string) => {
    await openGrid(page, viewQuery(game, listView({ ...EMPTY_VIEW, section, ...(language === undefined ? {} : { lang: language }) })));
    // The card texts of a language come after the first draw.
    if (language !== undefined) await expect(page.locator(`.kit-page[data-card-texts="${language}"]`)).toHaveCount(1);
  };
  if (language === undefined) await openList(page);
  else await open(firstSection);
  const shown = (await page.locator('html').getAttribute('lang')) ?? game.languages[0]!;
  const listWidth = () => page.evaluate(() => document.getElementById('cards')!.clientWidth);
  const here = gridColumns(game.grid, await listWidth());
  const around = size.width - (await listWidth());

  const tooTall = new Map<string, string>();
  /** Walks down every list on a screen of this width and notes every card that holds more than its frame. */
  const look = async (width: number) => {
    for (const section of walked) {
      if (walked.length > 1) await open(section);
      await walkList(page, async () => {
        const over = await page.evaluate(() =>
          [...document.querySelectorAll<HTMLElement>('.kit-grid__item')].flatMap((item) => {
            // What the card holds against the room inside its frame.
            const card = item.querySelector<HTMLElement>('.kit-card');
            const extra = card ? card.scrollHeight - card.clientHeight : 0;
            return extra > 0 ? [[item.dataset.cardId ?? '', extra, Math.round(item.clientWidth)] as [string, number, number]] : [];
          }),
        );
        for (const [id, extra, cardWidth] of over) {
          tooTall.set(`${id}@${width}`, `${language === undefined ? '' : `${language}: `}${cardById(id).name}: ${extra} px too tall in a card ${cardWidth} px wide`);
        }
      });
    }
  };

  await look(size.width);
  for (const cardWidth of gridTightWidths(game.grid, shown)) {
    for (let columns = here.columns; columns >= 1; columns--) {
      const list = columns * cardWidth + (columns - 1) * GRID_GAP;
      if (gridColumns(game.grid, list).columns !== columns) continue; // one more column would fit
      let width = Math.max(320, list + around);
      await page.setViewportSize({ width, height: size.height });
      // The space beside the list may differ on that screen.
      const short = list - (await listWidth());
      if (short > 0) {
        width += short;
        await page.setViewportSize({ width, height: size.height });
      }
      if ((await listWidth()) < list) continue; // the page never gets that wide
      await look(width);
      break;
    }
  }
  await page.setViewportSize(size);
  return [...tooTall.values()];
}
