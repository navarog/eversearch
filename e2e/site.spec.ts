/**
 * The browser tests every site inherits. They run in Chromium against the
 * production build, served under the base path, at a desktop size and at
 * 390×844 (see playwright.config.ts).
 */
import { existsSync, readdirSync, statSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { GRID_GAP, gridColumns, gridTightWidths } from '../src/kit/core/define.ts';
import { escapeHtml, picturesSavedAhead } from '../src/kit/core/pages.ts';
import { makeTranslator } from '../src/kit/core/i18n.ts';
import { OPEN_LICENCES } from '../src/kit/core/sources.ts';
import { siteKey } from '../src/kit/core/storage.ts';
import { noticeParagraphs } from '../src/kit/core/text.ts';
import { viewQuery } from '../src/kit/core/url.ts';
import { EMPTY_VIEW, filterPanel, prepare, runView } from '../src/kit/core/view.ts';
import { en } from '../src/kit/i18n/en.ts';
import {
  ANALYTICS,
  basePath,
  cardById,
  cardPath,
  cardTranslations,
  cards,
  cardsWithPicture,
  expect,
  filters,
  firstCardId,
  firstSection,
  game,
  listed,
  lists,
  openFilterPanel,
  openFilters,
  openGrid,
  permitted,
  pictureField,
  prepareContext,
  resultCount,
  sectionField,
  sectionQuery,
  sections,
  slugs,
  sorts,
  sources,
  test,
  walkList,
} from './fixtures.ts';

const { e2e } = game;
/**
 * The address of the first list as the app writes it: the plain address, and with the section's name in
 * a game that remembers the section (there the plain address is the site's door).
 */
const firstList = new RegExp(`${(basePath + sectionQuery(firstSection)).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`);
const known = cardById(e2e.search.id);

test.describe('the grid', () => {
  test('cards render, and the count says how many there are', async ({ page }) => {
    await openGrid(page);
    expect(await resultCount(page)).toBe(listed.length);
    await expect(page.locator('.kit-grid__item').first().locator('.kit-card__title a')).toBeVisible();
    await expect(page).toHaveTitle(game.site.name);
  });

  test('only the cards near the screen are in the page', async ({ page }) => {
    await openGrid(page);
    const rendered = await page.locator('.kit-grid__item').count();
    const screens = await page.evaluate(() => document.getElementById('cards')!.getBoundingClientRect().height / window.innerHeight);
    // A list several screens tall is never in the page whole (a short one may be).
    const tall = screens > 4;
    if (tall) expect(rendered, `cards in the page, of ${listed.length}, for a list ${screens.toFixed(1)} screens tall`).toBeLessThan(listed.length / 2);
    const first = page.locator('.kit-grid__item[aria-posinset="1"]');
    await expect(first).toHaveCount(1);

    // The last card appears once the page is scrolled to the end, and the first one is gone by then.
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const last = page.locator('.kit-grid__item[aria-posinset="' + listed.length + '"]');
    await expect(last).toBeVisible();
    if (tall) await expect(first).toHaveCount(0);
  });

  test('every card fits its place in the grid', async ({ page }) => {
    // The grid gives each card the same height (grid.cardHeight in the config).
    // Text is cut with an ellipsis; anything else that does not fit would be
    // cut off without a sign. Raise the height until this passes.
    await openGrid(page);
    const size = page.viewportSize()!;
    const listWidth = () => page.evaluate(() => document.getElementById('cards')!.clientWidth);
    const here = gridColumns(game.grid, await listWidth());
    const around = size.width - (await listWidth());

    const tooTall = new Map<string, string>();
    /**
     * Walks down the whole list on a screen of this width and notes every card that holds more than its
     * frame. A game with sections has a list for each of them, and every one is walked.
     */
    const look = async (width: number) => {
      for (const list of lists) {
        if (lists.length > 1) await openGrid(page, list);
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
            tooTall.set(`${id}@${width}`, `${cardById(id).name}: ${extra} px too tall in a card ${cardWidth} px wide`);
          }
        });
      }
    };

    // Looked at on this screen, and on a screen for each card width at which a
    // card has the least room: the narrowest card, and every width from which
    // cardHeight gives less. Each in as many columns as this screen has, or in
    // fewer when cards that wide do not come in that many.
    await look(size.width);
    for (const cardWidth of gridTightWidths(game.grid)) {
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
    expect([...tooTall.values()], 'cards whose content is taller than grid.cardHeight allows').toEqual([]);
  });

  test('the walk down the list sees every card and ends with the last one, however much stands under the list', async ({ page }) => {
    await openGrid(page);
    // Under the list, something taller than the screen: a long footer, or a part of the site's own.
    await page.evaluate(() => {
      document.querySelector<HTMLElement>('.kit-footer')!.style.minHeight = `${2 * window.innerHeight}px`;
    });
    const seen = new Set<string>();
    const stops = await walkList(page, async () => {
      for (const id of await page.locator('.kit-grid__item').evaluateAll((items) => items.map((item) => (item as HTMLElement).dataset.cardId!))) seen.add(id);
    });
    expect(seen.size, 'cards that were in the page at one stop or another').toBe(listed.length);
    // A stop for every row at the most, and one at the top: the walk does not go on under the list.
    const { columns } = gridColumns(game.grid, await page.evaluate(() => document.getElementById('cards')!.clientWidth));
    expect(stops).toBeLessThanOrEqual(Math.ceil(listed.length / columns) + 1);
  });

  test('nothing is wider than a 320 px screen', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'phone', 'checked once, at the phone size');
    await page.setViewportSize({ width: 320, height: 640 });
    await openGrid(page);
    await openFilters(page);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, 'horizontal overflow in px').toBeLessThanOrEqual(0);
    const box = await page.locator('.kit-grid__item').first().boundingBox();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(320);
  });
});

test.describe('the grid when the list moves', () => {
  test('cards that come onto the screen because something above the list got lower are drawn without a scroll', async ({ page }) => {
    // A block of the site's own before the list, taller than the screen, put in once the list is in the
    // page: the list begins below the screen.
    await page.addInitScript(() => {
      const block = document.createElement('div');
      block.dataset.testBlock = '';
      block.style.height = '1200px';
      new MutationObserver(() => {
        const list = document.getElementById('cards');
        if (list && !block.isConnected) list.before(block);
      }).observe(document, { childList: true, subtree: true });
    });
    await page.goto(basePath);
    await expect(page.locator('#cards')).toBeAttached();
    await expect(page.locator('[data-test-block]')).toHaveCount(1);
    // The grid has seen where the list stands now: so far below the screen that few of its rows, or none, are in the page.
    await page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => done())))));
    const total = await resultCount(page);
    const inPage = () => page.locator('.kit-grid__item').count();
    test.skip((await inPage()) >= total, 'the whole list is in the page as it is');
    // The block goes away (the visitor closed it). The page was never scrolled: it stands at its top.
    await page.evaluate(() => (document.querySelector<HTMLElement>('[data-test-block]')!.style.height = '0'));
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    // Every place on the screen that the list covers has its card: the cards in the page reach the
    // foot of the screen, or the end of the list.
    const covered = () =>
      page.evaluate(() => {
        const list = document.getElementById('cards')!.getBoundingClientRect();
        const reach = Math.max(...[...document.querySelectorAll('.kit-grid__item')].map((item) => item.getBoundingClientRect().bottom));
        return Math.round(Math.min(window.innerHeight, list.bottom) - reach);
      });
    await expect.poll(covered, { message: 'how far the cards in the page end above the foot of the screen, in px' }).toBeLessThanOrEqual(1);
  });
});

test.describe('search', () => {
  test('a search finds a known card', async ({ page }) => {
    await openGrid(page);
    await page.fill('#kit-search', e2e.search.query);
    await expect(page.locator('.kit-grid__item').first()).toHaveAttribute('data-card-id', e2e.search.id);
    expect(await resultCount(page)).toBeLessThan(listed.length);
    // The address follows, a moment after the last key.
    await expect(page).toHaveURL(new RegExp(`[?&]find=${encodeURIComponent(e2e.search.query).replace(/%20/g, '\\+')}`));
  });

  test('a misspelt search still finds it', async ({ page }) => {
    await openGrid(page);
    await page.fill('#kit-search', e2e.typo.query);
    await expect(page.locator('.kit-grid__item').first()).toHaveAttribute('data-card-id', e2e.typo.id);
  });

  test('a nonsense search shows the empty state, and "clear" brings the cards back', async ({ page }) => {
    await openGrid(page);
    await page.fill('#kit-search', e2e.nonsense);
    await expect(page.locator('[data-empty]')).toBeVisible();
    expect(await resultCount(page)).toBe(0);
    await page.locator('[data-empty] > button').click();
    await expect(page.locator('.kit-grid__item').first()).toBeVisible();
    expect(await resultCount(page)).toBe(listed.length);
    await expect(page.locator('#kit-search')).toHaveValue('');
  });
});

test.describe('filters', () => {
  test('a filter narrows, the address says so, and Back undoes it', async ({ page }) => {
    await openGrid(page);
    await openFilters(page);
    const chip = page.locator(`[data-filter="${e2e.filter.id}"] [data-value="${e2e.filter.value}"]`);
    const promised = Number(await chip.locator('.kit-chip__count').textContent());
    await chip.click();
    await expect(chip).toHaveAttribute('aria-pressed', 'true');
    await expect(page).toHaveURL(new RegExp(`[?&]${e2e.filter.id}=${e2e.filter.value}(&|$)`));
    await expect.poll(() => resultCount(page)).toBe(promised);
    expect(promised).toBeGreaterThan(0);
    expect(promised).toBeLessThan(listed.length);

    await page.goBack();
    await expect(page).toHaveURL(firstList);
    await expect.poll(() => resultCount(page)).toBe(listed.length);
    await expect(chip).toHaveAttribute('aria-pressed', 'false');
  });

  test('a filtered view can be shared: the address restores it', async ({ page }) => {
    const query = `?find=${encodeURIComponent(e2e.search.query)}&${e2e.filter.id}=${e2e.filter.value}`;
    await page.goto(basePath + query);
    await expect(page.locator('#kit-search')).toHaveValue(e2e.search.query);
    await openFilters(page);
    await expect(page.locator(`[data-filter="${e2e.filter.id}"] [data-value="${e2e.filter.value}"]`)).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(page.locator('.kit-badge')).toHaveText('1');
  });

  test('a link from before the search text was called "find" opens the same view, and the address says "find"', async ({ page }) => {
    // The address of the first list, as the site writes it, with the search under each name.
    const list = sectionQuery(firstSection);
    const asked = (name: string) => `${basePath}${list ? `${list}&` : '?'}${name}=${encodeURIComponent(e2e.search.query).replace(/%20/g, '+')}`;
    const shown = () => page.locator('.kit-grid__item').evaluateAll((items) => items.map((item) => (item as HTMLElement).dataset.cardId));
    const ends = (address: string) => new RegExp(`${address.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`);

    await page.goto(asked('find'));
    await expect(page.locator('.kit-grid__item').first()).toHaveAttribute('data-card-id', e2e.search.id);
    const now = await shown();
    await expect(page).toHaveURL(ends(asked('find')));

    // The old name: the same list, the same words in the box, and the address is rewritten in its
    // entry (Back leads where it led). What is not the kit's stays as it came.
    await page.goto(`${asked('q')}&from=a+friend`);
    await expect(page).toHaveURL(ends(`${asked('find')}&from=a+friend`));
    await expect(page.locator('#kit-search')).toHaveValue(e2e.search.query);
    expect(await shown()).toEqual(now);
    // Under both names, the present one is read and the old one goes.
    await page.goto(`${asked('find')}&q=${e2e.nonsense}`);
    await expect(page).toHaveURL(ends(asked('find')));
    await expect(page.locator('#kit-search')).toHaveValue(e2e.search.query);
    expect(await shown()).toEqual(now);
    await page.goBack();
    await expect(page).toHaveURL(ends(`${asked('find')}&from=a+friend`));
    // And nothing the visitor does brings the old name back.
    await page.fill('#kit-search', e2e.typo.query);
    await expect(page).toHaveURL(new RegExp(`[?&]find=${encodeURIComponent(e2e.typo.query).replace(/%20/g, '\\+')}`));
    expect(new URL(page.url()).searchParams.has('q')).toBe(false);
  });

  test('"clear all" removes every filter', async ({ page }) => {
    await page.goto(`${basePath}?${e2e.filter.id}=${e2e.filter.value}`);
    await expect.poll(() => resultCount(page)).toBeLessThan(listed.length);
    await page.locator('.kit-results__clear').click();
    await expect.poll(() => resultCount(page)).toBe(listed.length);
    await expect(page).toHaveURL(firstList);
  });

  test('a number range works from the keyboard and lands in the address', async ({ page }) => {
    const range = filters.find((filter) => filter.kind === 'range');
    test.skip(!range, 'the game has no range filter');
    await openGrid(page);
    await openFilters(page);
    const low = page.locator(`[data-range="${range!.id}-low"]`);
    test.skip((await low.count()) === 0, 'every card has the same value');
    const min = Number(await low.getAttribute('min'));
    const max = Number(await low.getAttribute('max'));
    await low.focus();
    await page.keyboard.press('ArrowRight');
    await expect(low).toHaveValue(String(min + 1));
    await expect(page).toHaveURL(new RegExp(`[?&]${range!.id}=${min + 1}\\.\\.${max}`));
    expect(await resultCount(page)).toBeLessThan(listed.length);
    await page.keyboard.press('ArrowLeft');
    await expect(page).toHaveURL(firstList);
  });

  test('a range typed into the address is cut to what the cards hold', async ({ page }) => {
    const range = filters.find((filter) => filter.kind === 'range');
    test.skip(!range, 'the game has no range filter');
    const values = listed.map((card) => card[range!.field]).filter((value): value is number => typeof value === 'number');
    const min = Math.min(...values);
    const max = Math.max(...values);
    test.skip(!(min < max), 'every card has the same value');

    // Too high at the top: the slider stops at the highest value and stays in its box.
    await openGrid(page, `?${range!.id}=${min + 1}..${max + 400}`);
    await openFilters(page);
    await expect(page.locator(`[data-range="${range!.id}-low"]`)).toHaveValue(String(min + 1));
    await expect(page.locator(`[data-range="${range!.id}-high"]`)).toHaveValue(String(max));
    expect(await resultCount(page)).toBeLessThan(listed.length);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, 'horizontal overflow in px').toBeLessThanOrEqual(0);

    // Wider than the data on both sides: no filter at all, and nothing to clear.
    await openGrid(page, `?${range!.id}=${min - 5}..${max + 400}`);
    expect(await resultCount(page)).toBe(listed.length);
    await expect(page.locator('.kit-results__clear')).toHaveCount(0);
  });

  test('a switch works and lands in the address', async ({ page }) => {
    const toggle = filters.find((filter) => filter.kind === 'toggle');
    test.skip(!toggle, 'the game has no switch');
    await openGrid(page);
    await openFilters(page);
    await page.locator(`[data-toggle="${toggle!.id}"]`).check();
    await expect(page).toHaveURL(new RegExp(`[?&]${toggle!.id}=1`));
    await expect.poll(() => resultCount(page)).toBeLessThan(listed.length);
  });

  test('a sort order lands in the address', async ({ page }) => {
    test.skip(sorts.length < 2, 'the game has one sort order');
    await openGrid(page);
    const second = sorts[1]!.id;
    await page.locator('.kit-results__sort select').selectOption(second);
    await expect(page).toHaveURL(new RegExp(`[?&]sort=${second}`));
    expect(await resultCount(page)).toBe(listed.length);
  });
});

test.describe('groups of filters that fold', () => {
  // The groups the first list shows, each with the filters it has there.
  const groups = filterPanel(game, sections[firstSection]!.filters, sections[firstSection]!.bounds).flatMap((entry) => ('group' in entry ? [entry] : []));
  const texts = game.texts[game.languages[0]!] ?? {};
  const button = (page: Page, id: string) => page.locator(`#kit-filters [data-group="${id}"] > .kit-group__head > button`);
  const body = (page: Page, id: string) => page.locator(`#kit-filters [data-group="${id}"] > .kit-group__body`);

  test.beforeEach(() => {
    test.skip(groups.length === 0, 'the game has no groups of filters');
  });

  test('a group opens and closes by click and by keyboard, says which it is, and starts closed on a phone', async ({ page }, testInfo) => {
    await openGrid(page);
    await openFilterPanel(page);
    for (const { group, filters: inside } of groups) {
      const toggle = button(page, group.id);
      const open = group.open ?? testInfo.project.name !== 'phone';
      await expect(toggle).toHaveAttribute('aria-expanded', String(open));
      // The button is a heading with the group's name, and names what it opens.
      await expect(toggle).toContainText(texts[`group.${group.id}`]!);
      expect(await toggle.evaluate((el) => el.parentElement!.tagName)).toBe('H2');
      const controls = (await toggle.getAttribute('aria-controls'))!;
      expect(await body(page, group.id).getAttribute('id')).toBe(controls);
      await expect(body(page, group.id)).toHaveAttribute('aria-label', texts[`group.${group.id}`]!);
      expect((await toggle.boundingBox())!.height, 'big enough for a finger').toBeGreaterThanOrEqual(44);

      const first = page.locator(`#kit-filters [data-group="${group.id}"] [data-filter="${inside[0]!.id}"]`);
      const shut = async () => {
        await expect(toggle).toHaveAttribute('aria-expanded', 'false');
        await expect(first).toBeHidden();
        // Closed, nothing of it takes the focus: Tab from the button leaves the group.
        await toggle.focus();
        await page.keyboard.press('Tab');
        expect(await page.evaluate((id) => Boolean(document.activeElement?.closest(`[data-group="${id}"] .kit-group__body`)), group.id)).toBe(false);
      };
      const opened = async () => {
        await expect(toggle).toHaveAttribute('aria-expanded', 'true');
        await expect(first).toBeVisible();
        expect(
          await body(page, group.id).locator('[data-filter]').evaluateAll((drawn) => drawn.map((filter) => (filter as HTMLElement).dataset.filter)),
          `the filters of "${group.id}"`,
        ).toEqual(inside.map((filter) => filter.id));
        // Open, the keyboard goes from the button into the group.
        await toggle.focus();
        await page.keyboard.press('Tab');
        expect(await page.evaluate((id) => Boolean(document.activeElement?.closest(`[data-group="${id}"] .kit-group__body`)), group.id)).toBe(true);
      };
      await (open ? opened() : shut());
      await toggle.click();
      await (open ? shut() : opened());
      await toggle.focus();
      await page.keyboard.press('Enter');
      await expect(toggle).toBeFocused();
      await (open ? opened() : shut());
      await toggle.focus();
      await page.keyboard.press('Space');
      await expect(toggle).toBeFocused();
      await (open ? shut() : opened());
    }
    // Nothing of an open panel is wider than the screen.
    await openFilters(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 'horizontal overflow in px').toBeLessThanOrEqual(0);
  });

  test('a group says how many of its values are chosen, open or closed, and keeps its state over a reload', async ({ page }) => {
    // One value of the group's first filter, through the address.
    const { group, filters: inside } = groups[0]!;
    const filter = inside[0]!;
    const value = filter.kind === 'chips' ? sections[firstSection]!.values[filter.id]![0]! : filter.kind === 'toggle' ? '1' : '';
    test.skip(filter.kind === 'range', 'the first filter of the first group is a range');
    await openGrid(page);
    await openFilterPanel(page);
    const toggle = button(page, group.id);
    await expect(toggle.locator('.kit-badge')).toHaveCount(0);
    const before = (await toggle.getAttribute('aria-expanded')) === 'true';

    // The visitor changes the group's state: it is kept, for this site alone.
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', String(!before));
    expect(JSON.parse((await page.evaluate((key) => localStorage.getItem(key), siteKey(game, 'groups')))!)).toEqual({ [group.id]: !before });

    await page.goto(`${basePath}?${filter.id}=${value}`);
    await expect(page.locator('.kit-grid__item').first()).toBeVisible();
    await openFilterPanel(page);
    await expect(toggle).toHaveAttribute('aria-expanded', String(!before));
    const badge = toggle.locator('.kit-badge');
    await expect(badge).toHaveText('1');
    expect((await badge.getAttribute('aria-label'))?.trim(), 'what a screen reader says for the number').toMatch(/1/);
    await expect(page.locator('.kit-searchbar .kit-badge')).toHaveText('1');
    // The number stays when the group is folded the other way.
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', String(before));
    await expect(badge).toHaveText('1');

    await page.reload();
    await expect(page.locator('.kit-grid__item').first()).toBeVisible();
    await openFilterPanel(page);
    await expect(toggle).toHaveAttribute('aria-expanded', String(before));
    await expect(badge).toHaveText('1');
    // "Clear all" takes the number away and leaves the group as it is.
    await page.locator('.kit-results__clear').click();
    await expect(badge).toHaveCount(0);
    await expect(toggle).toHaveAttribute('aria-expanded', String(before));
  });
});

test.describe('a filter the site draws itself', () => {
  // `hidden: true` keeps a filter out of the panel: the site draws its control in one of its parts.
  // The kit still reads it from the address, applies it and clears it, and does not count it on "Filters".
  const facts = sections[firstSection]!;
  const hidden = facts.filters.filter((filter) => filter.hidden);
  const all = prepare(game, cards);
  const count = (view: typeof EMPTY_VIEW) => runView(all, view).cards.length;
  /** The first list with the filter on, at a value that leaves some of its cards and not all of them. */
  const turnedOn = (filter: (typeof hidden)[number]): typeof EMPTY_VIEW | undefined => {
    const base = { ...EMPTY_VIEW, section: firstSection };
    const lowest = facts.bounds[filter.id]?.[0];
    const views: (typeof EMPTY_VIEW)[] =
      filter.kind === 'chips'
        ? (facts.values[filter.id] ?? []).map((value) => ({ ...base, chips: { [filter.id]: [value] } }))
        : filter.kind === 'toggle'
          ? [{ ...base, toggles: { [filter.id]: true } }]
          : lowest === undefined
            ? []
            : [{ ...base, ranges: { [filter.id]: [lowest, lowest] } }];
    return views.find((view) => count(view) > 0 && count(view) < listed.length);
  };

  test.beforeEach(() => {
    test.skip(hidden.length === 0, 'the game hides no filter');
  });

  test('it narrows the list from the address and "Clear all" clears it; it has no control in the panel and the "Filters" button does not count it', async ({ page }) => {
    const narrowing = hidden.flatMap((filter) => {
      const view = turnedOn(filter);
      return view ? [{ filter, view }] : [];
    });
    expect(narrowing.length, 'hidden filters that can narrow the first list').toBeGreaterThan(0);
    const total = page.locator('[data-result-count]');
    const badge = page.locator('.kit-searchbar .kit-badge');
    for (const { filter, view } of narrowing) {
      // Read from the address and applied: fewer cards than the list has.
      await page.goto(basePath + viewQuery(game, view));
      await expect(total).toHaveAttribute('data-result-count', String(count(view)));
      await openFilters(page);
      await expect(page.locator(`#kit-filters [data-filter="${filter.id}"]`), 'a control in the panel').toHaveCount(0);
      // The number on "Filters" says how many filters of the panel are on: none.
      await expect(badge).toHaveCount(0);
      // "Clear all" clears it with the rest: the whole list, at its own address.
      await page.locator('.kit-results__clear').click();
      await expect(total).toHaveAttribute('data-result-count', String(listed.length));
      await expect(page).toHaveURL(firstList);

      // With a filter of the panel on as well, the number is one.
      if (e2e.filter.id === filter.id) continue;
      await page.goto(basePath + viewQuery(game, { ...view, chips: { ...view.chips, [e2e.filter.id]: [e2e.filter.value] } }));
      await expect(badge).toHaveText('1');
      expect(new URL(page.url()).searchParams.has(filter.id), 'the hidden filter is still in the address').toBe(true);
    }
  });
});

test.describe('sections', () => {
  // A game whose cards are in sections (`sections` in the config) shows one section at a time. The
  // tests above ran in the first one; these look at the choice itself.
  const other = Object.keys(sections).find((section) => section !== firstSection && sections[section]!.total > 0) ?? '';
  const choice = (page: Page, section: string) => page.locator(`[data-sections] [data-section="${section}"]`);
  const ends = (address: string) => new RegExp(`${address.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`);
  /** The address of a section's list: the plain address for the first section. */
  const listOf = (section: string) => ends(basePath + sectionQuery(section));
  const shownIds = (page: Page) => page.locator('.kit-grid__item').evaluateAll((items) => items.map((item) => (item as HTMLElement).dataset.cardId!));
  const strangers = async (page: Page, section: string) => (await shownIds(page)).filter((id) => cardById(id)[sectionField!] !== section);

  test.beforeEach(() => {
    test.skip(!game.sections || other === '', 'the game has one list');
  });

  test('the plain address is the first section, and the choice names every section with its number of cards', async ({ page }) => {
    await openGrid(page);
    const nav = page.locator('nav[data-sections]');
    await expect(nav).toBeVisible();
    expect((await nav.getAttribute('aria-label'))?.trim(), 'the name a screen reader gives the choice').toBeTruthy();
    for (const [section, facts] of Object.entries(sections)) {
      await expect(choice(page, section).locator('.kit-sections__count')).toHaveText(String(facts.total));
      await expect(choice(page, section)).toHaveAttribute('href', basePath + sectionQuery(section));
    }
    await expect(nav.locator('[aria-current="true"]')).toHaveCount(1);
    await expect(choice(page, firstSection)).toHaveAttribute('aria-current', 'true');
    expect(await resultCount(page)).toBe(listed.length);
    expect(await strangers(page, firstSection), 'cards of another section in the list').toEqual([]);
    // It comes before the search box, for the eye and for the keyboard.
    const before = await page.evaluate(() => {
      const switcher = document.querySelector('[data-sections]')!;
      const search = document.getElementById('kit-search')!;
      return {
        inPage: switcher.getBoundingClientRect().bottom <= search.getBoundingClientRect().top,
        inOrder: Boolean(switcher.compareDocumentPosition(search) & Node.DOCUMENT_POSITION_FOLLOWING),
      };
    });
    expect(before).toEqual({ inPage: true, inOrder: true });
    // Nothing of it is wider than the screen, and every choice is big enough for a finger.
    const sizes = await page.locator('[data-sections] a').evaluateAll((links) => links.map((link) => link.getBoundingClientRect()).map((box) => ({ height: box.height, right: box.right })));
    for (const size of sizes) {
      expect(size.height).toBeGreaterThanOrEqual(44);
      expect(size.right).toBeLessThanOrEqual(page.viewportSize()!.width);
    }
  });

  test('a section is a place of its own: a click or Enter goes there, Back returns, a reload stays', async ({ page }) => {
    await openGrid(page);
    await choice(page, other).click();
    await expect(page).toHaveURL(listOf(other));
    await expect(choice(page, other)).toHaveAttribute('aria-current', 'true');
    await expect(page.locator('[data-sections] [aria-current="true"]')).toHaveCount(1);
    await expect.poll(() => resultCount(page)).toBe(sections[other]!.total);
    expect(await strangers(page, other), 'cards of another section in the list').toEqual([]);
    // The keyboard is where it was: on the choice, and Tab goes on from there.
    await expect(choice(page, other)).toBeFocused();

    await page.goBack();
    await expect(page).toHaveURL(listOf(firstSection));
    await expect(choice(page, firstSection)).toHaveAttribute('aria-current', 'true');
    await expect.poll(() => resultCount(page)).toBe(listed.length);
    await page.goForward();
    await expect.poll(() => resultCount(page)).toBe(sections[other]!.total);

    await page.reload();
    await expect(page.locator('.kit-grid__item').first()).toBeVisible();
    await expect(choice(page, other)).toHaveAttribute('aria-current', 'true');
    expect(await resultCount(page)).toBe(sections[other]!.total);

    await choice(page, firstSection).focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(listOf(firstSection));
    await expect.poll(() => resultCount(page)).toBe(listed.length);
    await expect(choice(page, firstSection)).toBeFocused();
  });

  test('beside each section stands what it would show for the words in the search box, and the words go along', async ({ page }) => {
    const promised = runView(prepare(game, cards), { ...EMPTY_VIEW, q: e2e.search.query }).sections;
    await openGrid(page);
    await page.fill('#kit-search', e2e.search.query);
    await expect.poll(() => resultCount(page)).toBe(promised[firstSection]);
    for (const section of Object.keys(sections)) {
      await expect(choice(page, section).locator('.kit-sections__count')).toHaveText(String(promised[section]));
    }
    await choice(page, other).click();
    await expect(page).toHaveURL(new RegExp(`[?&]find=${encodeURIComponent(e2e.search.query).replace(/%20/g, '\\+')}`));
    await expect(page.locator('#kit-search')).toHaveValue(e2e.search.query);
    await expect.poll(() => resultCount(page)).toBe(promised[other]);
    await expect(choice(page, other)).toHaveAttribute('aria-current', 'true');
  });

  test('each section has its own filters, values and sort orders', async ({ page }) => {
    for (const [section, facts] of Object.entries(sections)) {
      if (facts.total === 0) continue;
      await openGrid(page, sectionQuery(section));
      await openFilters(page);
      const drawn = facts.filters.filter((filter) => !filter.hidden && (filter.kind !== 'range' || (facts.bounds[filter.id] && facts.bounds[filter.id]![0] < facts.bounds[filter.id]![1])));
      expect(
        await page.locator('#kit-filters [data-filter]').evaluateAll((groups) => groups.map((group) => (group as HTMLElement).dataset.filter)),
        `the filters of "${section}"`,
      ).toEqual(drawn.map((filter) => filter.id));
      for (const filter of drawn) {
        if (filter.kind !== 'chips') continue;
        expect(
          await page.locator(`[data-filter="${filter.id}"] [data-value]`).evaluateAll((chips) => chips.map((chip) => (chip as HTMLElement).dataset.value)),
          `the values of "${filter.id}" in "${section}"`,
        ).toEqual(facts.values[filter.id]);
      }
      const orders = await page.locator('.kit-results__sort option').evaluateAll((options) => options.map((option) => (option as HTMLOptionElement).value));
      expect(orders, `the sort orders of "${section}"`).toEqual(facts.sorts.map((sort) => sort.id));
      // And by the config itself: the orders it names for the section, else the game's, the first of them chosen.
      const named = game.sections!.sorts?.[section] ?? game.sorts.map((sort) => sort.id);
      expect(orders, `the sort orders the config gives "${section}"`).toEqual(named);
      await expect(page.locator('.kit-results__sort select')).toHaveValue(named[0]!);

      // And by the cards themselves: no chip for a value that no card of the section has, and (where the
      // config leaves the choice of filters to the kit) no switch that all of its cards have, or none.
      const own = cards.filter((card) => card[sectionField!] === section);
      for (const filter of game.filters) {
        if (filter.hidden) continue;
        const group = page.locator(`#kit-filters [data-filter="${filter.id}"]`);
        if (filter.kind === 'chips') {
          const offered = await group.locator('[data-value]').evaluateAll((chips) => chips.map((chip) => (chip as HTMLElement).dataset.value!));
          const carried = (value: string) => own.some((card) => (Array.isArray(card[filter.field]) ? (card[filter.field] as string[]).includes(value) : card[filter.field] === value));
          expect(offered.filter((value) => !carried(value)), `values of "${filter.id}" that no card of "${section}" has`).toEqual([]);
        } else if (filter.kind === 'toggle' && !game.sections!.filters?.[section]) {
          const on = own.filter((card) => card[filter.field] === true).length;
          expect(await group.count(), `the switch "${filter.id}" in "${section}", where ${on} of ${own.length} cards have it`).toBe(on > 0 && on < own.length ? 1 : 0);
        }
      }
    }
  });

  test('the search box and the line of results count the cards of the section, not of the game', async ({ page }) => {
    const first = game.languages[0]!;
    const t = makeTranslator(first, [game.texts[first] ?? {}, en]);
    for (const section of [firstSection, other]) {
      // Counted here from the cards, not asked of the kit.
      const own = cards.filter((card) => card[sectionField!] === section).length;
      expect(own, `"${section}" has fewer cards than the game`).toBeLessThan(cards.length);
      await openGrid(page, sectionQuery(section));
      await expect(page.locator('#kit-search')).toHaveAttribute('placeholder', t.plural('search.placeholder', own));
      expect(await resultCount(page)).toBe(own);
      // A list that is narrowed says "of" how many: the cards of this section.
      await page.fill('#kit-search', e2e.nonsense);
      await expect(page.locator('[data-empty]')).toBeVisible();
      await expect(page.locator('.kit-results__count')).toContainText(t('results.of', { total: own }));
    }
  });

  test('"clear" keeps the section, and the section is no filter to count or to clear', async ({ page }) => {
    await openGrid(page, sectionQuery(other));
    await expect(page.locator('.kit-results__clear')).toHaveCount(0);
    await expect(page.locator('.kit-badge')).toHaveCount(0);
    for (const clear of ['[data-empty] > button', '.kit-results__clear']) {
      await page.fill('#kit-search', e2e.nonsense);
      await expect(page.locator('[data-empty]')).toBeVisible();
      await page.locator(clear).click();
      await expect(page.locator('.kit-grid__item').first()).toBeVisible();
      await expect(page).toHaveURL(listOf(other));
      expect(await resultCount(page)).toBe(sections[other]!.total);
      await expect(choice(page, other)).toHaveAttribute('aria-current', 'true');
    }
  });

  test("a card's own address opens it among the cards of its section, and closing it leads there", async ({ page }) => {
    const card = cards.find((one) => one[sectionField!] === other)!;
    await page.goto(cardPath(card.id));
    const dialog = page.locator('dialog.kit-dialog');
    await expect(dialog.locator('.kit-card__title')).toHaveText(card.name);
    await expect(choice(page, other)).toHaveAttribute('aria-current', 'true');
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(page).toHaveURL(listOf(other));
    expect(await resultCount(page)).toBe(sections[other]!.total);

    // Opened from that list, the card's address names the section: a reload and a shared link return to it.
    const id = (await firstCardId(page))!;
    await page.locator(`.kit-grid__item[data-card-id="${id}"] a`).click();
    await expect(page).toHaveURL(ends(cardPath(id) + sectionQuery(other)));
    await page.reload();
    await expect(dialog).toBeVisible();
    await expect(choice(page, other)).toHaveAttribute('aria-current', 'true');
    await page.keyboard.press('Escape');
    await expect(page).toHaveURL(listOf(other));
  });

  test('a game that remembers the section starts the next visit in it, and leaves an address that names one alone', async ({ page, context }) => {
    test.skip(!game.sections?.remember, 'the game does not remember the section');
    await openGrid(page);
    await choice(page, other).click();
    await expect(page).toHaveURL(listOf(other));
    expect(await page.evaluate((key) => localStorage.getItem(key), siteKey(game, 'section'))).toBe(other);

    // The next visit, at the plain address: the section of the last one, named in the address from the start.
    const next = await context.newPage();
    await next.goto(basePath);
    await expect(next).toHaveURL(listOf(other));
    await expect(choice(next, other)).toHaveAttribute('aria-current', 'true');
    await expect.poll(() => resultCount(next)).toBe(sections[other]!.total);
    // The address was rewritten, not added to: the tab's history is as long as that of one opened at the section's own address.
    const direct = await context.newPage();
    await direct.goto(basePath + sectionQuery(other));
    expect(await next.evaluate(() => history.length)).toBe(await direct.evaluate(() => history.length));
    await direct.close();

    // A card is in its own section, whatever was chosen last; closing it is a step on this site, and so is a reload.
    await next.goto(cardPath(listed[0]!.id));
    await expect(choice(next, firstSection)).toHaveAttribute('aria-current', 'true');
    await next.keyboard.press('Escape');
    await expect(next).toHaveURL(listOf(firstSection));
    await expect.poll(() => resultCount(next)).toBe(listed.length);
    await next.reload();
    await expect(next.locator('.kit-grid__item').first()).toBeVisible();
    await expect(next).toHaveURL(listOf(firstSection));
    await expect(choice(next, firstSection)).toHaveAttribute('aria-current', 'true');
  });

  test('with another section remembered, the first section\'s own address still leads to it, and so does a link with search words', async ({ page, context }) => {
    test.skip(!game.sections?.remember, 'the game does not remember the section');
    // Where an address that names no section leads to the section chosen last, every list needs an
    // address that names it: the first one too.
    await openGrid(page);
    await expect(page).toHaveURL(listOf(firstSection));
    await choice(page, other).click();
    await expect(page).toHaveURL(listOf(other));

    // The row's own link to the first section, as a new tab opens it (Ctrl-click, a middle click).
    const href = (await choice(page, firstSection).getAttribute('href'))!;
    expect(href).toBe(basePath + sectionQuery(firstSection));
    const tab = await context.newPage();
    await tab.goto(href);
    await expect(choice(tab, firstSection)).toHaveAttribute('aria-current', 'true');
    await expect(tab).toHaveURL(listOf(firstSection));
    await expect.poll(() => resultCount(tab)).toBe(listed.length);
    expect(await strangers(tab, firstSection), 'cards of another section in the list').toEqual([]);

    // A link someone sent from the first section, with their search words: the same list for whoever opens it.
    const { query, id } = e2e.search;
    const sent = basePath + viewQuery(game, { ...EMPTY_VIEW, section: firstSection, q: query });
    await tab.goto(sent);
    await expect(tab.locator('.kit-grid__item').first()).toHaveAttribute('data-card-id', id);
    await expect(choice(tab, firstSection)).toHaveAttribute('aria-current', 'true');
    await expect(tab).toHaveURL(ends(sent));
    expect(await strangers(tab, firstSection), 'cards of another section in the list').toEqual([]);
    // A link from before the site remembered names no section. What it asks was asked of the first
    // list: it still shows that list, and the address says so from then on.
    const old = await context.newPage();
    await old.goto(basePath + viewQuery(game, { ...EMPTY_VIEW, q: query }));
    await expect(old.locator('.kit-grid__item').first()).toHaveAttribute('data-card-id', id);
    await expect(choice(old, firstSection)).toHaveAttribute('aria-current', 'true');
    await expect(old).toHaveURL(ends(sent));
    await old.close();

    // The site's name links to the site's own address, which names no section. Inside the app it
    // leads where that address leads from outside: to the section chosen last.
    const home = tab.locator('.kit-header__name a');
    await expect(home).toHaveAttribute('href', basePath);
    await home.click();
    await expect(tab).toHaveURL(listOf(other));
    await expect(choice(tab, other)).toHaveAttribute('aria-current', 'true');
    const outside = await context.newPage();
    await outside.goto(basePath);
    await expect(outside).toHaveURL(listOf(other));
  });
});

test.describe('card details', () => {
  test('open by click, close with Esc, focus returns to the card', async ({ page }) => {
    await openGrid(page);
    const id = (await firstCardId(page))!;
    const link = page.locator(`.kit-grid__item[data-card-id="${id}"] a`);
    await link.click();
    const dialog = page.locator('dialog.kit-dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('.kit-card__title')).toHaveText(cardById(id).name);
    await expect(page).toHaveURL(new RegExp(`${cardPath(id)}$`));
    await expect(page).toHaveTitle(`${cardById(id).name} · ${game.site.name}`);

    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(page).toHaveURL(firstList);
    await expect(link).toBeFocused();
  });

  test('a press that begins on the card and is let go beside it leaves the details open; a click beside them closes them', async ({ page }) => {
    await openGrid(page);
    const id = (await firstCardId(page))!;
    await page.locator(`.kit-grid__item[data-card-id="${id}"] a`).click();
    const dialog = page.locator('dialog.kit-dialog');
    await expect(dialog).toBeVisible();
    // Marking the card's name with the mouse and ending beside the dialog: the browser calls that a click
    // on the dialog. It is none on the dimmed page.
    const title = (await dialog.locator('.kit-card__title').boundingBox())!;
    await page.mouse.move(title.x + 4, title.y + title.height / 2);
    await page.mouse.down();
    await page.mouse.move(3, 3, { steps: 5 });
    await page.mouse.up();
    await page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
    await expect(dialog).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`${cardPath(id)}$`));

    await page.mouse.click(3, 3);
    await expect(dialog).toHaveCount(0);
    await expect(page).toHaveURL(firstList);
  });

  test("the details name the card's id, unless the site keeps its ids to itself", async ({ page }) => {
    await page.goto(cardPath(known.id));
    const dialog = page.locator('dialog.kit-dialog');
    await expect(dialog).toBeVisible();
    const foot = dialog.locator('.kit-dialog__foot');
    if (game.site.idShown === false) {
      // An id that is a key of the data file and printed on no card: not shown, and the button keeps its side.
      await expect(dialog.locator('.kit-dialog__id')).toHaveCount(0);
      await expect(foot).not.toContainText(known.id);
      const [whole, button] = [await foot.boundingBox(), await foot.locator('.kit-button').first().boundingBox()];
      expect(button!.x, 'the button stays on the right').toBeGreaterThan(whole!.x + whole!.width / 2);
    } else {
      await expect(dialog.locator('.kit-dialog__id')).toContainText(known.id);
    }
  });

  test('Back closes the details and Forward opens them again', async ({ page }) => {
    await openGrid(page);
    const id = (await firstCardId(page))!;
    await page.locator(`.kit-grid__item[data-card-id="${id}"] a`).click();
    const dialog = page.locator('dialog.kit-dialog');
    await expect(dialog).toBeVisible();
    await page.goBack();
    await expect(dialog).toHaveCount(0);
    await expect(page).toHaveURL(firstList);
    await page.goForward();
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('.kit-card__title')).toHaveText(cardById(id).name);
  });

  test('open by address: a real page with its own title and link-preview tags', async ({ page }) => {
    const response = await page.goto(cardPath(known.id));
    expect(response!.status()).toBe(200);
    const html = await response!.text();
    const title = escapeHtml(`${known.name} · ${game.site.name}`);
    expect(html).toContain(`<title>${title}</title>`);
    expect(html).toContain(`<meta property="og:title" content="${title}">`);
    expect(html).toContain(`<link rel="canonical" href="${game.site.origin}${cardPath(known.id)}">`);
    expect(html).toContain(`<h1>${escapeHtml(known.name)}</h1>`);

    const dialog = page.locator('dialog.kit-dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('.kit-card__title')).toHaveText(known.name);
    // Closing a card that was visited directly leads to the grid.
    await dialog.locator('.kit-dialog__bar button').first().click();
    await expect(dialog).toHaveCount(0);
    await expect(page).toHaveURL(firstList);
    await expect(page.locator('.kit-grid__item').first()).toBeVisible();
  });

  test('the keyboard is enough: Tab to a card, Enter, Esc', async ({ page }) => {
    await openGrid(page);
    await page.locator('#kit-search').focus();
    const id = (await firstCardId(page))!;
    const link = page.locator(`.kit-grid__item[data-card-id="${id}"] a`);
    for (let presses = 0; presses < 40 && !(await link.evaluate((el) => el === document.activeElement)); presses++) {
      await page.keyboard.press('Tab');
    }
    await expect(link).toBeFocused();
    await page.keyboard.press('Enter');
    const dialog = page.locator('dialog.kit-dialog');
    await expect(dialog).toBeVisible();
    expect(await page.evaluate(() => document.querySelector('dialog')!.contains(document.activeElement))).toBe(true);
    await page.keyboard.press('Escape');
    await expect(link).toBeFocused();
  });

  test('icons in card text are pictures with a text alternative', async ({ page }) => {
    await page.goto(cardPath(e2e.iconCard));
    const icons = page.locator('dialog.kit-dialog .kit-card__text .kit-icon');
    await expect(icons.first()).toBeVisible();
    const state = () =>
      icons.evaluateAll((images) =>
        (images as HTMLImageElement[]).map((image) => ({ alt: image.alt, loaded: image.complete && image.naturalWidth > 0 })),
      );
    // The pictures arrive a moment after the card: wait for them rather than look once.
    await expect.poll(async () => (await state()).every((icon) => icon.loaded), { message: 'every icon loads' }).toBe(true);
    const found = await state();
    expect(found.length).toBeGreaterThan(0);
    // Where an icon's file is, is the site's business (a site may draw its marks from files of its own):
    // that each of them loaded is what counts, also for an icon whose file the config names.
    for (const icon of found) expect(icon.alt).not.toBe('');
    await expect(page.locator('.kit-icon-missing')).toHaveCount(0);
  });

  test('previous and next step through the view without adding history', async ({ page }) => {
    test.skip(listed.length < 2, 'one card only');
    await openGrid(page);
    const id = (await firstCardId(page))!;
    await page.locator(`.kit-grid__item[data-card-id="${id}"] a`).click();
    const dialog = page.locator('dialog.kit-dialog');
    await dialog.locator('.kit-dialog__steps button').last().click();
    await expect(dialog).not.toHaveAttribute('data-card-id', id);
    await page.goBack();
    await expect(dialog).toHaveCount(0);
    await expect(page).toHaveURL(firstList);
  });

  test('the arrow keys step through the cards, but not with Alt, Ctrl or Shift held', async ({ page }) => {
    test.skip(listed.length < 2, 'one card only');
    await openGrid(page);
    const id = (await firstCardId(page))!;
    await page.locator(`.kit-grid__item[data-card-id="${id}"] a`).click();
    const dialog = page.locator('dialog.kit-dialog');
    await expect(dialog).toHaveAttribute('data-card-id', id);
    // Alt+Left and Alt+Right are the browser's Back and Forward: the dialog leaves them alone.
    for (const keys of ['Alt+ArrowRight', 'Control+ArrowRight', 'Shift+ArrowRight']) {
      await dialog.press(keys);
      await expect(dialog).toHaveAttribute('data-card-id', id);
    }
    await dialog.press('ArrowRight');
    await expect(dialog).not.toHaveAttribute('data-card-id', id);
    await dialog.press('ArrowLeft');
    await expect(dialog).toHaveAttribute('data-card-id', id);
  });

  test('a picture that does not load leaves a whole card, not a broken image', async ({ page, watch }) => {
    test.skip(cardsWithPicture.length === 0, 'no card has a picture');
    const card = cardsWithPicture[0]!;
    // This test cuts the pictures off itself.
    watch.allow(/Failed to load resource|failed request: .*\/art\//);
    await page.route('**/art/**', (route) => route.abort());
    await page.goto(cardPath(card.id));
    const dialog = page.locator('dialog.kit-dialog');
    await expect(dialog.locator('.kit-card__title')).toHaveText(card.name);
    await expect(dialog.locator('.kit-card__picture')).toHaveCount(0);
    await expect(dialog.locator('.kit-card__text').first()).toBeVisible();
  });
});

test.describe('the place in the list', () => {
  /** Scrolls a few screens down the list. Skips the test when there is nothing to scroll. */
  async function scrollIntoList(page: Page): Promise<void> {
    await openGrid(page);
    const room = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
    test.skip(room < 800, 'the whole list fits on about one screen');
    const target = Math.min(2400, room - 300);
    await page.evaluate((y) => window.scrollTo(0, y), target);
    await expect.poll(() => page.evaluate(() => Math.round(window.scrollY))).toBe(target);
  }
  /** A card whose name is on screen, clear of the search bar, so a click does not scroll. */
  async function cardOnScreen(page: Page): Promise<string> {
    const find = () =>
      page.evaluate(() => {
        const bar = document.querySelector('.kit-searchbar')?.getBoundingClientRect().bottom ?? 0;
        for (const item of document.querySelectorAll<HTMLElement>('.kit-grid__item')) {
          const box = item.querySelector('.kit-card__title a')?.getBoundingClientRect();
          if (box && box.top > bar + 8 && box.bottom < window.innerHeight - 8) return item.dataset.cardId ?? null;
        }
        return null;
      });
    // The rows for the new position are drawn a frame after the scroll.
    await expect.poll(find, { message: 'a card with its name on screen' }).not.toBeNull();
    return (await find())!;
  }
  const scrollY = (page: Page) => page.evaluate(() => Math.round(window.scrollY));
  /** Two frames on: what the page does after it has drawn a new place is done. */
  const drawn = (page: Page) =>
    page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));

  const ways: Record<string, (page: Page) => Promise<unknown>> = {
    'the Close button': (page) => page.locator('dialog.kit-dialog .kit-dialog__bar button').first().click(),
    Esc: (page) => page.keyboard.press('Escape'),
    Back: (page) => page.goBack(),
    'a click beside the dialog': (page) => page.mouse.click(3, 3),
  };
  for (const [way, close] of Object.entries(ways)) {
    test(`closing a card with ${way} keeps the place and gives the focus back`, async ({ page }) => {
      await scrollIntoList(page);
      const id = await cardOnScreen(page);
      const link = page.locator(`.kit-grid__item[data-card-id="${id}"] .kit-card__title a`);
      await link.click();
      const dialog = page.locator('dialog.kit-dialog');
      await expect(dialog).toBeVisible();
      const before = await scrollY(page);
      expect(before).toBeGreaterThan(0);

      await close(page);
      await expect(dialog).toHaveCount(0);
      await expect(link).toBeFocused();
      // Anything that would move the page has had its chance by now.
      await page.waitForTimeout(200);
      expect(await scrollY(page), 'scroll position after closing').toBe(before);
    });
  }

  test('Back and Forward over an open card keep the place', async ({ page }) => {
    await scrollIntoList(page);
    const id = await cardOnScreen(page);
    await page.locator(`.kit-grid__item[data-card-id="${id}"] .kit-card__title a`).click();
    const dialog = page.locator('dialog.kit-dialog');
    await expect(dialog).toBeVisible();
    const before = await scrollY(page);
    await page.goBack();
    await expect(dialog).toHaveCount(0);
    await page.goForward();
    await expect(dialog).toBeVisible();
    await page.goBack();
    await expect(dialog).toHaveCount(0);
    await page.waitForTimeout(200);
    expect(await scrollY(page)).toBe(before);
  });

  test('a new answer starts at its top, and Back returns to the place in the old one', async ({ page }) => {
    test.skip(sorts.length < 2, 'the game has one sort order');
    await scrollIntoList(page);
    const before = await scrollY(page);
    await page.locator('.kit-results__sort select').selectOption(sorts[1]!.id);
    await expect(page).toHaveURL(new RegExp(`[?&]sort=${sorts[1]!.id}`));
    await expect.poll(() => scrollY(page), { message: 'the new order starts at the top' }).toBe(0);

    await page.goBack();
    await expect(page).not.toHaveURL(/[?&]sort=/);
    await expect.poll(() => scrollY(page), { message: 'Back returns to where the visitor was' }).toBe(before);
  });

  test('Back to a longer list returns to the place in it, however short the list left behind', async ({ page }) => {
    await openGrid(page);
    const room = () => page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
    test.skip((await room()) < 800, 'the whole list fits on about one screen');
    // A shorter answer first: one filter value, chosen at the top of the page.
    await openFilters(page);
    const filtered = new RegExp(`[?&]${e2e.filter.id}=${e2e.filter.value}(&|$)`);
    await page.locator(`[data-filter="${e2e.filter.id}"] [data-value="${e2e.filter.value}"]`).click();
    await expect(page).toHaveURL(filtered);
    await expect.poll(() => resultCount(page)).toBeLessThan(listed.length);
    const short = await page.evaluate(() => document.documentElement.scrollHeight);

    // Back to the whole list, and down it: further than the short answer is tall.
    await page.goBack();
    await expect.poll(() => resultCount(page)).toBe(listed.length);
    await drawn(page);
    const target = (await room()) - 200;
    test.skip(target <= short, 'the filter of the fixtures leaves a list about as tall as the whole one');
    await page.evaluate((y) => window.scrollTo(0, y), target);
    await expect.poll(() => scrollY(page)).toBe(target);

    // Forward to the short answer at once, Back again. The place is the one the page
    // stood at when it was left (a scroll event would come a frame too late to tell),
    // and the short list is still in the page when a browser would look for the place.
    await page.goForward();
    await expect(page).toHaveURL(filtered);
    await expect.poll(() => resultCount(page)).toBeLessThan(listed.length);
    await page.goBack();
    await expect.poll(() => resultCount(page)).toBe(listed.length);
    await expect.poll(() => scrollY(page), { message: 'Back returns to the place in the long list' }).toBe(target);
    // And it stays there: nothing moves the page afterwards.
    await page.waitForTimeout(200);
    expect(await scrollY(page)).toBe(target);
  });

  test('a reload returns to the place in the list, and Back from there to the one before', async ({ page }) => {
    test.skip(sorts.length < 2, 'the game has one sort order');
    await scrollIntoList(page);
    const first = await scrollY(page);
    await page.locator('.kit-results__sort select').selectOption(sorts[1]!.id);
    await expect(page).toHaveURL(new RegExp(`[?&]sort=${sorts[1]!.id}`));
    await expect.poll(() => scrollY(page), { message: 'the new order starts at the top' }).toBe(0);
    const second = Math.round(first / 2);
    await page.evaluate((y) => window.scrollTo(0, y), second);
    await expect.poll(() => scrollY(page)).toBe(second);

    await page.reload();
    await expect(page.locator('.kit-grid__item').first()).toBeVisible();
    await expect.poll(() => scrollY(page), { message: 'the reload returns to where the visitor was' }).toBe(second);
    await page.waitForTimeout(200);
    expect(await scrollY(page)).toBe(second);

    await page.goBack();
    await expect(page).not.toHaveURL(/[?&]sort=/);
    await expect.poll(() => scrollY(page), { message: 'Back after the reload finds the older place' }).toBe(first);
  });

  // What may still move the list after the page was put back, with the browser keeping what is on screen in
  // place (as Chromium and Firefox do) and without (as Safari).
  for (const browser of ['keeps what is on screen in place', 'leaves the page where it is'] as const) {
    /** Switches the browser's own keeping off for the whole page, where the test is about a browser without it. */
    const asBrowser = async (page: Page) => {
      if (browser === 'keeps what is on screen in place') return;
      // (A style sheet of the document's own: an init script runs before the page has any element.)
      await page.addInitScript(() => {
        const sheet = new CSSStyleSheet();
        sheet.replaceSync('html, body { overflow-anchor: none; }');
        document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
      });
    };
    /** The first card that begins on the screen, and how far down the screen it begins. */
    const cardAtTop = (page: Page) =>
      page.evaluate(() => {
        for (const item of document.querySelectorAll<HTMLElement>('.kit-grid__item')) {
          const top = item.getBoundingClientRect().top;
          if (top >= 0) return { id: item.dataset.cardId!, top };
        }
        return null;
      });
    /** How far down the screen this card begins now; a number off every screen while it is not in the page. */
    const topOf = (page: Page, id: string) =>
      page.evaluate((cardId) => document.querySelector(`.kit-grid__item[data-card-id="${cardId}"]`)?.getBoundingClientRect().top ?? -99999, id);

    test(`a reload returns to the same cards when the site puts something above the list after the first draw (a browser that ${browser})`, async ({ page }) => {
      await asBrowser(page);
      // A part of the site's own: a note that goes in front of the list once the list is in the page. (It
      // goes in once, and again only when it has left the page: a site may keep a part of its own in the
      // very place before the list, and two parts that each insist on it would never settle.)
      await page.addInitScript(() => {
        const note = document.createElement('p');
        note.dataset.testNote = '';
        note.textContent = 'A note of the site.';
        note.style.cssText = 'height: 71px; margin: 0;';
        new MutationObserver(() => {
          const list = document.getElementById('cards');
          if (list && !note.isConnected) list.before(note);
        }).observe(document, { childList: true, subtree: true });
      });
      await scrollIntoList(page);
      await expect(page.locator('[data-test-note]')).toHaveCount(1);
      await drawn(page);
      const before = (await cardAtTop(page))!;
      const y = await scrollY(page);

      await page.reload();
      await expect(page.locator('[data-test-note]')).toHaveCount(1);
      const off = async () => Math.round(Math.abs((await topOf(page, before.id)) - before.top));
      await expect.poll(off, { message: `how far ${cardById(before.id).name} stands from where it stood, in px` }).toBeLessThanOrEqual(1);
      // And it stays there, and the page with it.
      await page.waitForTimeout(300);
      expect(await off(), 'the same, a moment later').toBeLessThanOrEqual(1);
      expect(Math.abs((await scrollY(page)) - y), 'the page, against where it stood').toBeLessThanOrEqual(1);
      // From here the place is the visitor's: a scroll is not taken back.
      await page.evaluate(() => window.scrollBy(0, 300));
      await page.waitForTimeout(200);
      expect(Math.abs((await scrollY(page)) - (y + 300)), 'after scrolling on by 300 px').toBeLessThanOrEqual(1);
    });

    /** A note of the site's own, 71 px tall or as told, that goes into the page once the list is in it: under the header, or before the footer. */
    const noteOfTheSite = (page: Page, where: 'under the header' | 'before the footer', height = 71) =>
      page.addInitScript(
        ([place, tall]) => {
          const note = document.createElement('p');
          note.dataset.testNote = '';
          note.textContent = 'A note of the site.';
          note.style.cssText = `height: ${tall}px; margin: 0;`;
          new MutationObserver(() => {
            if (!document.getElementById('cards') || note.isConnected) return;
            if (place === 'under the header') document.querySelector('.kit-page > .kit-header')?.after(note);
            else document.querySelector('.kit-page > .kit-footer')?.before(note);
          }).observe(document, { childList: true, subtree: true });
        },
        [where, height] as const,
      );

    test(`a reload returns to a place above the list when the site puts something in above it after the first draw (a browser that ${browser})`, async ({ page }) => {
      await asBrowser(page);
      await noteOfTheSite(page, 'under the header');
      await openGrid(page);
      await expect(page.locator('[data-test-note]')).toHaveCount(1);
      await drawn(page);
      // A place where the list has not begun yet, below where the note went in.
      const listAt = () => page.evaluate(() => document.getElementById('cards')!.getBoundingClientRect().top);
      const target = Math.min(100, Math.floor(await listAt()) - 20);
      test.skip(target < 40, 'the list begins at the top of the page');
      const room = () => page.evaluate(() => Math.floor(document.documentElement.scrollHeight - window.innerHeight));
      test.skip((await room()) < target, 'the page is no longer than the screen: a game of a few cards');
      await page.evaluate((y) => window.scrollTo(0, y), target);
      await expect.poll(() => scrollY(page)).toBe(target);
      const before = await listAt();

      await page.reload();
      await expect(page.locator('[data-test-note]')).toHaveCount(1);
      await expect(page.locator('.kit-grid__item').first()).toBeVisible();
      await expect.poll(() => scrollY(page), { message: 'the page, against where it stood' }).toBe(target);
      await page.waitForTimeout(300);
      expect(await scrollY(page), 'the same, a moment later').toBe(target);
      expect(Math.abs((await listAt()) - before), 'the list, against where it stood on the screen').toBeLessThanOrEqual(1);
      // From here the place is the visitor's: a scroll is not taken back. (As far as the page goes: a
      // game of a few cards has less than 300 px under this place.)
      const on = Math.min(300, (await room()) - target);
      await page.evaluate((by) => window.scrollBy(0, by), on);
      await page.waitForTimeout(200);
      expect(await scrollY(page), `after scrolling on by ${on} px`).toBe(target + on);
    });

    // What the site puts in above the list may come in the same frame as what it puts in under it: the
    // page is then cut off at its end and moved along with the list at once. The note above is the
    // taller one, so that the page ends up below where it was put and still short of its place.
    for (const where of ['under the list', 'above the list and under it'] as const) {
      test(`a reload at the foot of the page returns to the foot when the site puts something in ${where} after the first draw (a browser that ${browser})`, async ({ page }) => {
        await asBrowser(page);
        const notes = where === 'under the list' ? 1 : 2;
        if (notes === 2) await noteOfTheSite(page, 'under the header', 96);
        await noteOfTheSite(page, 'before the footer');
        await openGrid(page);
        await expect(page.locator('[data-test-note]')).toHaveCount(notes);
        await drawn(page);
        const room = () => page.evaluate(() => Math.round(document.documentElement.scrollHeight - window.innerHeight));
        test.skip((await room()) < 800, 'the whole list fits on about one screen');
        await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
        const foot = await room();
        await expect.poll(() => scrollY(page)).toBe(foot);
        await drawn(page);

        await page.reload();
        await expect(page.locator('[data-test-note]')).toHaveCount(notes);
        await expect.poll(() => scrollY(page), { message: 'the page, against the foot it stood at' }).toBe(foot);
        await page.waitForTimeout(300);
        expect(await scrollY(page), 'the same, a moment later').toBe(foot);
        expect(await room(), 'the page is as long as it was').toBe(foot);
        // From here the place is the visitor's: a scroll is not taken back.
        await page.evaluate(() => window.scrollBy(0, -300));
        await page.waitForTimeout(200);
        expect(await scrollY(page), 'after scrolling up by 300 px').toBe(foot - 300);
      });
    }

    test(`a reload with the filters open returns to the same cards, also where what stands above the list is taller for a finger (a browser that ${browser})`, async ({ page }) => {
      await asBrowser(page);
      await scrollIntoList(page);
      // On a phone the filters open above the list, and the kit's chips are taller there for a finger
      // (a rule under "pointer: coarse"). The phone of the tests stops answering "coarse" as the page is left.
      await openFilterPanel(page);
      await drawn(page);
      const before = (await cardAtTop(page))!;

      await page.reload();
      await expect(page.locator('.kit-grid__item').first()).toBeVisible();
      const off = async () => Math.round(Math.abs((await topOf(page, before.id)) - before.top));
      await expect.poll(off, { message: `how far ${cardById(before.id).name} stands from where it stood, in px` }).toBeLessThanOrEqual(1);
      await page.waitForTimeout(300);
      expect(await off(), 'the same, a moment later').toBeLessThanOrEqual(1);
    });

    test(`a reload returns to the same cards when a font comes late and what stands above the list gets lower (a browser that ${browser})`, async ({ page }) => {
      await asBrowser(page);
      // Until the fonts are in, the header is 42 px taller: what a stand-in font does when it needs one line more.
      await page.addInitScript(() => {
        const sheet = new CSSStyleSheet();
        sheet.replaceSync('.kit-header { padding-bottom: 42px; }');
        document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
        const look = new MutationObserver(() => {
          if (!document.getElementById('cards')) return;
          look.disconnect();
          void document.fonts.ready.then(() => {
            document.adoptedStyleSheets = document.adoptedStyleSheets.filter((other) => other !== sheet);
            document.documentElement.dataset.testFonts = 'in';
          });
        });
        look.observe(document, { childList: true, subtree: true });
      });
      await openGrid(page);
      await expect(page.locator('html[data-test-fonts="in"]')).toHaveCount(1);
      await scrollIntoList(page);
      await drawn(page);
      const before = (await cardAtTop(page))!;
      const y = await scrollY(page);

      // The fonts are held back over the reload.
      let release = () => {};
      const held = new Promise<void>((resolve) => (release = resolve));
      let fonts = 0;
      await page.route(/\.(woff2?|ttf|otf)(\?.*)?$/, async (route) => {
        fonts++;
        await held;
        await route.continue();
      });
      await page.reload({ waitUntil: 'commit' });
      await expect(page.locator('.kit-grid__item').first()).toBeVisible();
      const off = async () => Math.round(Math.abs((await topOf(page, before.id)) - before.top));
      await expect.poll(off, { message: `how far ${cardById(before.id).name} stands from where it stood, in px, before the fonts are in` }).toBeLessThanOrEqual(1);
      // Long enough for a page that looked settled to be left alone, were the fonts not counted.
      await page.waitForTimeout(fonts > 0 ? 600 : 0);
      release();
      await expect(page.locator('html[data-test-fonts="in"]')).toHaveCount(1);
      await drawn(page);
      await page.waitForTimeout(200);
      expect(await off(), 'the same card, once the fonts are in').toBeLessThanOrEqual(1);
      expect(Math.abs((await scrollY(page)) - y), 'the page, against where it stood').toBeLessThanOrEqual(1);
    });

    test(`a reload returns to the same cards when a part of the site's own above the list gets taller once the fonts are in (a browser that ${browser})`, async ({ page }) => {
      await asBrowser(page);
      await scrollIntoList(page);
      const above = page.locator('[data-part="aboveSearch"], [data-part="aboveList"]');
      test.skip((await above.count()) === 0, 'the site has no part of its own above the list');
      const height = () => above.evaluateAll((parts) => Math.round(parts.reduce((sum, part) => sum + part.getBoundingClientRect().height, 0)));
      /**
       * Waits until the fonts are in and the parts have kept their height for half a second. (One look
       * at `document.fonts.ready` is not enough: cards that come into the page with a scroll may ask
       * for a font the first screen did not need, and a part that waits for the fonts waits for that one too.)
       */
      const settled = async () => {
        let last = -1;
        let same = 0;
        await expect
          .poll(
            async () => {
              const now = (await page.evaluate(() => document.fonts.status === 'loaded')) ? await height() : -1;
              same = now === last && now >= 0 ? same + 1 : 0;
              last = now;
              return same;
            },
            { intervals: [100], timeout: 15_000, message: 'looks, 100 ms apart, at which the fonts were in and the parts had kept their height' },
          )
          .toBeGreaterThanOrEqual(5);
        await drawn(page);
      };
      // The part as it is with everything in: the fonts, and what it shows once it has them.
      await settled();
      const full = await height();
      const before = (await cardAtTop(page))!;
      const y = await scrollY(page);

      // The fonts are held back over the reload: the part is drawn without them first, as on a slow line.
      let release = () => {};
      const held = new Promise<void>((resolve) => (release = resolve));
      let fonts = 0;
      await page.route(/\.(woff2?|ttf|otf)(\?.*)?$/, async (route) => {
        fonts++;
        await held;
        await route.continue();
      });
      await page.reload({ waitUntil: 'commit' });
      await expect(page.locator('.kit-grid__item').first()).toBeVisible();
      const off = async () => Math.round(Math.abs((await topOf(page, before.id)) - before.top));
      await expect.poll(off, { message: `how far ${cardById(before.id).name} stands from where it stood, in px, before the fonts are in` }).toBeLessThanOrEqual(1);
      await page.waitForTimeout(fonts > 0 ? 600 : 0);
      const early = await height();
      release();
      await settled();
      expect(await height(), `the parts above the list, in px, once the fonts are in (${early} px before)`).toBe(full);
      expect(await off(), `the same card, once the fonts are in and the part has all it shows (${early} px of parts before, ${full} px now; ${fonts} font files held back)`).toBeLessThanOrEqual(1);
      expect(Math.abs((await scrollY(page)) - y), 'the page, against where it stood').toBeLessThanOrEqual(1);
    });
  }

  test('text that moves inside a card does not move the page', async ({ page }) => {
    // A browser that keeps what is on screen in place holds on to one thing near the top of the screen. When
    // that is a line inside a card, the page follows the line: by a pixel when a font comes, by more here.
    await scrollIntoList(page);
    await drawn(page);
    // The top of the screen cuts through a row of cards, a third of the way down: the lines under the cut
    // are the first things wholly on screen.
    const cut = await page.evaluate(() => {
      const item = [...document.querySelectorAll<HTMLElement>('.kit-grid__item')].find((one) => one.getBoundingClientRect().top >= 0)!;
      const box = item.getBoundingClientRect();
      return Math.round(window.scrollY + box.top + box.height / 3);
    });
    await page.evaluate((to) => window.scrollTo(0, to), cut);
    await expect.poll(() => scrollY(page)).toBe(cut);
    await drawn(page);
    const y = await scrollY(page);
    const moved = await page.evaluate(() => {
      const faces = [...document.querySelectorAll('.kit-grid__item .kit-card')];
      for (const face of faces) {
        const room = document.createElement('div');
        room.style.height = '9px';
        face.prepend(room);
      }
      return faces.length;
    });
    expect(moved).toBeGreaterThan(0);
    await drawn(page);
    await page.waitForTimeout(200);
    expect(await scrollY(page), 'scroll position after the text of every card moved down by 9 px').toBe(y);
  });

  test('the link that skips to the cards makes a history entry of its own, and the places around it are kept', async ({ page }) => {
    test.skip(sorts.length < 2, 'the game has one sort order');
    await openGrid(page);
    const room = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
    test.skip(room < 800, 'the whole list fits on about one screen');
    await page.locator('.kit-skip').focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#cards$/);
    await drawn(page);
    const skipped = await scrollY(page);
    const target = Math.min(2400, room - 300);
    await page.evaluate((y) => window.scrollTo(0, y), target);
    await expect.poll(() => scrollY(page)).toBe(target);
    await page.locator('.kit-results__sort select').selectOption(sorts[1]!.id);
    await expect(page).toHaveURL(new RegExp(`[?&]sort=${sorts[1]!.id}`));
    await expect.poll(() => scrollY(page), { message: 'the new order starts at the top' }).toBe(0);

    await page.goBack();
    await expect(page).toHaveURL(/#cards$/);
    await expect.poll(() => scrollY(page), { message: 'Back to the entry the link made' }).toBe(target);
    await page.goBack();
    await expect(page).not.toHaveURL(/#cards$/);
    await expect.poll(() => scrollY(page), { message: 'Back to where the link was followed from' }).toBe(0);
    await page.goForward();
    await expect(page).toHaveURL(/#cards$/);
    await expect.poll(() => scrollY(page), { message: 'Forward again' }).toBe(target);

    // The link once more, from the sorted list: a second entry of the browser's making, with a place of its own.
    await page.goForward();
    await expect(page).toHaveURL(new RegExp(`[?&]sort=${sorts[1]!.id}$`));
    await expect.poll(() => scrollY(page), { message: 'Forward to the sorted list' }).toBe(0);
    await page.locator('.kit-skip').focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/[?&]sort=.*#cards$/);
    await drawn(page);
    await page.waitForTimeout(200);
    expect(await scrollY(page), 'a new entry starts where the browser puts it').toBe(skipped);
    const other = target - 400;
    await page.evaluate((y) => window.scrollTo(0, y), other);
    await expect.poll(() => scrollY(page)).toBe(other);
    await page.goBack();
    await expect(page).not.toHaveURL(/#cards$/);
    await expect.poll(() => scrollY(page), { message: 'Back to the sorted list' }).toBe(0);
    await page.goBack();
    await expect(page).toHaveURL(/#cards$/);
    await expect(page).not.toHaveURL(/[?&]sort=/);
    await expect.poll(() => scrollY(page), { message: 'the first entry of the link kept its own place' }).toBe(target);
  });

  test('a click on a card\'s edge and then Tab goes on from that card, and the page stays where it is', async ({ page }) => {
    await openGrid(page);
    await page.evaluate(() => window.scrollTo(0, 1500));
    await drawn(page);
    await drawn(page);
    // A place on a card that is whole on screen and is no control: its edge, where the link that
    // covers the card ends; failing that, any place in it that is none.
    const place = await page.evaluate((controls) => {
      const bar = document.querySelector('.kit-searchbar')?.getBoundingClientRect().bottom ?? 0;
      for (const item of document.querySelectorAll('.kit-grid__item')) {
        const box = item.getBoundingClientRect();
        if (box.top < bar + 8 || box.bottom > window.innerHeight - 8) continue;
        const middle = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
        const places = [
          { x: box.right - 0.5, y: middle.y },
          { x: middle.x, y: box.bottom - 0.5 },
          { x: box.left + 0.5, y: middle.y },
          { x: middle.x, y: box.top + 0.5 },
        ];
        for (let y = box.top + 6; y < box.bottom; y += 12) for (let x = box.left + 6; x < box.right; x += 12) places.push({ x, y });
        for (const at of places) {
          const hit = document.elementFromPoint(at.x, at.y);
          if (hit && item.contains(hit) && !hit.closest(controls)) return at;
        }
      }
      return null;
    }, CONTROLS);
    test.skip(!place, 'every place on a card is a control in this site');
    const went = await clickThenTab(page, place!.x, place!.y);
    await expect(page.locator('dialog.kit-dialog'), 'the click opened no card').toHaveCount(0);
    expectWentOn(went);
  });

  test('Back from the credits page returns to the place in the list', async ({ page }) => {
    await openGrid(page);
    const room = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
    test.skip(room < 800, 'the whole list fits on about one screen');
    // The credits link is in the footer, below the whole list.
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const link = page.locator('.kit-footer a[href$="credits/"]');
    await link.scrollIntoViewIfNeeded();
    const before = await scrollY(page);
    expect(before).toBeGreaterThan(0);
    await link.click();
    await expect(page.locator('[data-credits]')).toBeVisible();
    await expect.poll(() => scrollY(page), { message: 'a new page starts at its top' }).toBe(0);

    await page.goBack();
    await expect(page.locator('.kit-grid__item').first()).toBeVisible();
    await expect.poll(() => scrollY(page), { message: 'Back returns to where the visitor was' }).toBe(before);
  });
});

test.describe('addresses on a static host', () => {
  test('an unknown address gets 404.html, which starts the app and says so', async ({ page, watch }) => {
    watch.allow(/404/);
    const response = await page.goto(`${basePath}no-such-page/`);
    expect(response!.status()).toBe(404);
    expect(await response!.text()).toContain('<meta name="robots" content="noindex">');
    await expect(page.locator('[data-not-found]')).toBeVisible();
    await page.locator('[data-not-found] a').click();
    await expect(page.locator('.kit-grid__item').first()).toBeVisible();
    await expect(page).toHaveURL(firstList);
  });

  test('a card address that no longer exists shows a notice above the grid', async ({ page, watch }) => {
    watch.allow(/404/);
    const response = await page.goto(`${basePath}card/no-such-card-zz/?${e2e.filter.id}=${e2e.filter.value}`);
    expect(response!.status()).toBe(404);
    await expect(page.locator('[data-not-found]')).toBeVisible();
    await expect(page.locator('.kit-grid__item').first()).toBeVisible();
    // The filter in the address still holds.
    expect(await resultCount(page)).toBeLessThan(listed.length);
  });

  test('a card address without the trailing slash still arrives', async ({ page }) => {
    await page.goto(cardPath(known.id).replace(/\/$/, ''));
    await expect(page.locator('dialog.kit-dialog .kit-card__title')).toHaveText(known.name);
  });

  test('sitemap.xml lists every card, robots.txt points to it', async ({ request }) => {
    const sitemap = await (await request.get(`${basePath}sitemap.xml`)).text();
    expect(sitemap.match(/<loc>/g)).toHaveLength(cards.length + 2);
    for (const slug of slugs.values()) {
      expect(sitemap).toContain(`<loc>${game.site.origin}${basePath}card/${encodeURIComponent(slug)}/</loc>`);
    }
    const robots = await (await request.get(`${basePath}robots.txt`)).text();
    expect(robots).toContain(`Sitemap: ${game.site.origin}${basePath}sitemap.xml`);
  });

  test('robots.txt asks the crawlers the site names to stay out, ahead of the lines for everyone', async ({ request }) => {
    const robots = await (await request.get(`${basePath}robots.txt`)).text();
    // The lines for everyone come last: a crawler that is named nowhere is welcome, and finds the sitemap.
    const everyone = `User-agent: *\nAllow: /\n\nSitemap: ${game.site.origin}${basePath}sitemap.xml\n`;
    expect(robots.endsWith(everyone), `robots.txt ends with the lines for everyone:\n${robots}`).toBe(true);
    // Ahead of them, every crawler of the config is in a group that shuts it out of the whole site.
    const groups = robots.slice(0, -everyone.length).split(/\n\s*\n/).map((group) => group.split('\n').map((line) => line.trim()));
    for (const name of game.robots?.disallow ?? []) {
      const own = groups.filter((group) => group.some((line) => line.toLowerCase() === `user-agent: ${name.toLowerCase()}`));
      expect(own.length, `groups of robots.txt that name ${name}`).toBe(1);
      expect(own[0], `the group that names ${name}`).toContain('Disallow: /');
    }
  });
});

test.describe("the site's own parts and its notice", () => {
  const site = game.site;
  const first = game.languages[0]!;
  /** The notice as the pages written at build time have it: the first language, paragraph by paragraph. */
  const notice = noticeParagraphs(makeTranslator(first, [game.texts[first] ?? {}, en])('footer.notice', { publisher: site.publisher, game: site.game }));

  test("every page written at build time ends with the site's notice, whole, and the site's own links", async ({ page, browser, baseURL }) => {
    for (const address of [basePath, cardPath(known.id), `${basePath}credits/`, `${basePath}no-such-page/`]) {
      const written = await (await page.request.get(address)).text();
      const at = written.indexOf('data-notice');
      expect(at, `the notice in ${address}`).toBeGreaterThan(written.indexOf('</main>'));
      const end = written.slice(at, written.indexOf('</footer>', at));
      expect(end.match(/<p>/g) ?? [], `paragraphs of the notice in ${address}`).toHaveLength(notice.length);
      for (const piece of notice.flat()) {
        expect(end).toContain(piece.href ? `<a href="${escapeHtml(piece.href)}">${escapeHtml(piece.text)}</a>` : escapeHtml(piece.text));
      }
      for (const link of site.links ?? []) expect(end).toContain(`<a href="${escapeHtml(link.url)}">${escapeHtml(link.name)}</a>`);
    }
    // A visitor without scripts reads it under the card.
    const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
    await prepareContext(context);
    const plain = await context.newPage();
    await plain.goto(cardPath(known.id));
    await expect(plain.locator('[data-notice] p:not([data-permission-notice])')).toHaveCount(notice.length);
    await expect(plain.locator('[data-notice]')).toBeVisible();
    expect(await plain.locator('[data-notice]').evaluate((foot) => foot.getBoundingClientRect().top >= document.querySelector('main')!.getBoundingClientRect().bottom)).toBe(true);
    await context.close();
  });

  test("the footer shows the notice paragraph by paragraph with its links, and the site's own links in its row", async ({ page }) => {
    await openGrid(page);
    const paragraphs = page.locator('.kit-footer p.kit-footer__notice:not([data-permission-notice])');
    await expect(paragraphs).toHaveCount(notice.length);
    for (const [index, pieces] of notice.entries()) {
      await expect(paragraphs.nth(index)).toHaveText(pieces.map((piece) => piece.text).join(''));
      for (const piece of pieces) {
        if (piece.href) await expect(paragraphs.nth(index).locator(`a[href="${piece.href}"]`)).toHaveText(piece.text);
      }
    }
    // The links of the config are in the row, in their order. (A site may have put other links there by
    // code of its own, and may have marked them the same way.)
    const wanted = (site.links ?? []).map((link) => [link.name, link.url]);
    const inRow = await page.locator('.kit-footer__links [data-site-link] a').evaluateAll((links) => links.map((link) => [link.textContent, link.getAttribute('href')]));
    expect(inRow.filter(([name, url]) => wanted.some((link) => link[0] === name && link[1] === url))).toEqual(wanted);
  });

  test('each part of the site stands in its place, once, and stays there while the list changes', async ({ page }) => {
    await openGrid(page);
    const declared = ((await page.locator('.kit-page').getAttribute('data-parts')) ?? '').split(' ').filter(Boolean);
    test.skip(declared.length === 0, 'the site has no parts of its own');

    /** Where the parts are, and what is wrong with it. Each part gets a mark, to tell the same element from a new one. */
    const look = (which: string[], fresh: boolean) =>
      page.evaluate(
        ({ names, mark }) => {
          const wrong: string[] = [];
          const one = (selector: string) => document.querySelector(selector);
          const follows = (later: Element, earlier: Element | null) => !earlier || Boolean(earlier.compareDocumentPosition(later) & Node.DOCUMENT_POSITION_FOLLOWING);
          const rules: Record<string, { after: string[]; before: string[]; inside: string }> = {
            aboveSearch: { after: ['.kit-header', '[data-consent]', '[data-sections]'], before: ['.kit-searchbar'], inside: '.kit-page' },
            aboveList: { after: ['.kit-searchbar', '#kit-filters', '.kit-results'], before: ['#cards'], inside: '.kit-main' },
            belowList: { after: ['#cards'], before: ['.kit-footer'], inside: '.kit-main' },
            empty: { after: ['[data-empty] > button'], before: [], inside: '[data-empty]' },
            card: { after: ['dialog.kit-dialog .kit-card'], before: ['.kit-dialog__foot'], inside: 'dialog.kit-dialog .kit-dialog__body' },
            footer: { after: ['.kit-footer__notice'], before: ['.kit-footer__links'], inside: '.kit-footer' },
          };
          for (const name of names) {
            const found = [...document.querySelectorAll<HTMLElement>(`[data-part="${name}"]`)];
            if (found.length !== 1) {
              wrong.push(`${name}: ${found.length} in the page`);
              continue;
            }
            const part = found[0]!;
            const rule = rules[name]!;
            if (!part.closest(rule.inside)) wrong.push(`${name}: not inside ${rule.inside}`);
            for (const selector of rule.after) if (!follows(part, one(selector))) wrong.push(`${name}: before ${selector}`);
            for (const selector of rule.before) if (one(selector) && !follows(one(selector)!, part)) wrong.push(`${name}: after ${selector}`);
            // A place that could take the focus would take it on every click inside the part.
            if (part.hasAttribute('tabindex')) wrong.push(`${name}: has tabindex`);
            if (mark) part.dataset.testSeen = 'yes';
            else if (part.dataset.testSeen !== 'yes') wrong.push(`${name}: not the element that was there before`);
          }
          return wrong;
        },
        { names: which, mark: fresh },
      );

    const beside = declared.filter((name) => ['aboveSearch', 'aboveList', 'belowList', 'footer'].includes(name));
    expect(await look(beside, true)).toEqual([]);
    // The list changes: words typed, the filters folded and unfolded, another order. The parts stay.
    await page.fill('#kit-search', e2e.search.query);
    await expect.poll(() => resultCount(page)).toBeLessThan(listed.length);
    await page.locator('[aria-controls="kit-filters"]').click();
    await page.locator('[aria-controls="kit-filters"]').click();
    if (sorts.length > 1) await page.locator('.kit-results__sort select').selectOption(sorts[1]!.id);
    await page.fill('#kit-search', '');
    await expect.poll(() => resultCount(page)).toBe(listed.length);
    expect(await look(beside, false)).toEqual([]);
    await expect(page.locator('[data-part="empty"], [data-part="card"]')).toHaveCount(0);

    if (declared.includes('empty')) {
      await page.fill('#kit-search', e2e.nonsense);
      await expect(page.locator('[data-empty]')).toBeVisible();
      expect(await look(['empty'], true)).toEqual([]);
      // What stands beside the list is still there when the list is empty.
      expect(await look(beside, false)).toEqual([]);
      await page.fill('#kit-search', '');
      await expect(page.locator('.kit-grid__item').first()).toBeVisible();
    }
    if (declared.includes('card')) {
      const id = (await firstCardId(page))!;
      await page.locator(`.kit-grid__item[data-card-id="${id}"] a`).click();
      await expect(page.locator('dialog.kit-dialog')).toBeVisible();
      expect(await look(['card'], true)).toEqual([]);
      await page.keyboard.press('Escape');
      await expect(page.locator('dialog.kit-dialog')).toHaveCount(0);
      expect(await look(beside, false)).toEqual([]);
    }
    // On the credits page the parts beside the list are gone, and the footer keeps its own.
    await page.goto(`${basePath}credits/`);
    await expect(page.locator('[data-credits]')).toBeVisible();
    await expect(page.locator('[data-part]:not([data-part="footer"])')).toHaveCount(0);
    await expect(page.locator('[data-part="footer"]')).toHaveCount(declared.includes('footer') ? 1 : 0);
  });

  test('a part can ask the list something else: the address and Back follow', async ({ page }) => {
    // What a part does is the site's; this looks at the one the kit's demo has when its settings are
    // switched on, a suggestion under "No card matches".
    await page.goto(`${basePath}?find=${e2e.nonsense}`);
    await expect(page.locator('[data-empty]')).toBeVisible();
    const suggestion = page.locator('[data-part="empty"] [data-demo-suggestion]');
    test.skip((await suggestion.count()) === 0, 'for the demo of the kit with its settings on');
    await suggestion.click();
    await expect(page.locator('.kit-grid__item').first()).toBeVisible();
    await expect(page).toHaveURL(/[?&]find=lantern/);
    await expect(page.locator('#kit-search')).toHaveValue('lantern');
    await page.goBack();
    await expect(page.locator('[data-empty]')).toBeVisible();
  });
});

test.describe('credits', () => {
  test('the footer leads to the credits page, which lists the assets', async ({ page }) => {
    await openGrid(page);
    await page.locator('.kit-footer a', { hasText: /credits/i }).first().click();
    await expect(page).toHaveURL(new RegExp(`${basePath}credits/$`));
    await expect(page.locator('[data-credits]')).toBeVisible();
    expect(await page.locator('[data-credit]').count()).toBeGreaterThan(0);
    await page.goBack();
    await expect(page.locator('.kit-grid__item').first()).toBeVisible();
  });

  test('the credits page shows the credit line of every asset, with scripts and without', async ({ page }) => {
    const response = await page.goto(`${basePath}credits/`);
    const written = await response!.text();
    await expect(page.locator('[data-credits]')).toBeVisible();
    const shown = await page
      .locator('[data-credit]')
      .evaluateAll((items) =>
        items.map((item) => [(item as HTMLElement).dataset.credit, item.querySelector('[data-credit-line]')?.textContent?.trim() ?? null] as const),
      );
    expect(Object.fromEntries(shown)).toEqual(Object.fromEntries(sources.map((entry) => [entry.file ?? entry.title, entry.credit.trim()])));
    for (const entry of sources) expect(written, 'the page as it is written at build time').toContain(escapeHtml(entry.credit));
  });

  test('a click on a credit\'s words and then Tab goes on to the next link, and the page stays where it is', async ({ page }) => {
    await page.goto(`${basePath}credits/`);
    await expect(page.locator('[data-credits]')).toBeVisible();
    // Someone who uses a pointer and the keyboard together: a click near what they want, then Tab.
    // The page's contents must not take the focus on that click, or Tab begins at their top.
    const words = await creditWords(page);
    expectWentOn(await clickThenTab(page, words.x, words.y));
  });

  test('the credits page has its own address', async ({ page }) => {
    const response = await page.goto(`${basePath}credits/`);
    expect(response!.status()).toBe(200);
    expect(await response!.text()).toContain(`<title>Credits · ${escapeHtml(game.site.name)}</title>`);
    await expect(page.locator('[data-credits]')).toBeVisible();
    // Every picture on the page loads.
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expect
      .poll(() =>
        page
          .locator('[data-credits] img')
          .evaluateAll((images) => (images as HTMLImageElement[]).filter((image) => !(image.complete && image.naturalWidth > 0)).length),
      )
      .toBe(0);
  });

  test('a picture that does not load leaves an empty place on the credits page, not a broken image', async ({ page, watch }) => {
    const files = sources.flatMap((asset) => (asset.file && /\.(svg|png|jpe?g|webp|avif)$/.test(asset.file) ? [asset.file.replace(/^public\//, '')] : []));
    test.skip(files.length < 2, 'the credits page shows fewer than two pictures');
    const [lost, kept] = files as [string, string];
    // This test cuts one picture off itself.
    watch.allow(/Failed to load resource|failed request: /);
    await page.route((url) => url.pathname === basePath + lost, (route) => route.abort());
    await page.goto(`${basePath}credits/`);
    const picture = (file: string) => page.locator(`[data-credit="public/${file}"] img`);
    await picture(lost).scrollIntoViewIfNeeded();
    await expect(picture(lost)).toHaveCSS('visibility', 'hidden');
    await picture(kept).scrollIntoViewIfNeeded();
    await expect.poll(() => picture(kept).evaluate((image) => (image as HTMLImageElement).complete && (image as HTMLImageElement).naturalWidth > 0)).toBe(true);
    await expect(picture(kept)).toHaveCSS('visibility', 'visible');
  });
});

test.describe('files shown with permission, not open', () => {
  // A site whose files are all open (most sites, and the demo as it comes) says nothing of the kind
  // anywhere: each test looks for that too.
  const first = game.languages[0]!;
  const t = makeTranslator(first, [game.texts[first] ?? {}, en]);
  const open = sources.filter((entry) => !entry.permission);

  test('the credits page lists them first, under their own heading, with who allowed it and where that is written down, and in no list that names a licence', async ({ page }) => {
    const response = await page.goto(`${basePath}credits/`);
    const written = await response!.text();
    await expect(page.locator('[data-credits]')).toBeVisible();
    const apart = page.locator('[data-credits] [data-permission]');
    // Every open file is in a list of its kind, with its licence; that holds with and without files that are not open.
    const inLists = await page.locator('[data-open] [data-credit]').evaluateAll((items) => items.map((item) => (item as HTMLElement).dataset.credit));
    expect(inLists.toSorted()).toEqual(open.map((entry) => entry.file ?? entry.title).toSorted());
    if (permitted.length === 0) {
      await expect(apart).toHaveCount(0);
      expect(written).not.toContain('data-permission');
      return;
    }
    await expect(apart).toHaveCount(1);
    await expect(apart.locator('h3')).toHaveText(t('credits.permission.title'));
    await expect(apart).toContainText(t('credits.permission.intro'));
    // Before every list that names a licence.
    const tops = await page.locator('[data-credits] section').evaluateAll((parts) => parts.map((part) => [part.hasAttribute('data-permission'), part.getBoundingClientRect().top] as const));
    expect(tops[0]![0], 'the first section of the page').toBe(true);
    for (const entry of permitted) {
      const item = apart.locator(`[data-credit="${entry.file}"]`);
      await expect(item).toHaveCount(1);
      await expect(item.locator('[data-credit-line]')).toHaveText(entry.credit.trim());
      await expect(item.locator('[data-permission-by]')).toHaveText(t('credits.permission.by', { by: entry.permission!.by }));
      const record = entry.permission!.record;
      if (record.startsWith('https://')) await expect(item.locator('a[data-permission-record]')).toHaveAttribute('href', record);
      else {
        // A file of the repository is not served: the page says where it is, with the way to the repository.
        const where = item.locator('[data-permission-record]');
        await expect(where).toContainText(t('credits.permission.file', { file: record }));
        await expect(where.locator('a')).toHaveAttribute('href', game.site.sourceUrl);
      }
      if (entry.permission!.terms) await expect(item).toContainText(entry.permission!.terms);
      // Nothing about it names a licence: no word of the list, no link to a licence text.
      const words = (await item.innerText()).split(/[^A-Za-z0-9.-]+/);
      expect(OPEN_LICENCES.filter((licence) => words.includes(licence)), `licences named beside ${entry.file}`).toEqual([]);
      const links = await item.locator('a').evaluateAll((all) => all.map((link) => link.getAttribute('href')));
      expect(links.filter((href) => open.some((other) => other.licenceUrl === href))).toEqual([]);
    }
    // As the page is written at build time: the same order, the same two lists.
    const at = written.indexOf('<section data-permission>');
    const end = written.indexOf('</section>', at);
    expect(at).toBeGreaterThan(-1);
    const [notOpen, rest] = [written.slice(at, end), written.slice(end)];
    expect(notOpen).toContain(escapeHtml(t('credits.permission.title')));
    for (const entry of permitted) {
      const line = `<li>${escapeHtml(entry.title)}, ${escapeHtml(entry.author)}`;
      expect(notOpen).toContain(`${line}. ${escapeHtml(t('credits.permission.by', { by: entry.permission!.by }))}`);
      expect(notOpen).toContain(escapeHtml(entry.permission!.record));
      expect(rest, `${entry.file} in the list of open files`).not.toContain(line);
    }
    for (const entry of open) expect(rest).toContain(`<li>${escapeHtml(entry.title)}, ${escapeHtml(entry.author)}, ${escapeHtml(entry.licence!)}`);
  });

  test('every notice says that the site shows files that are not open: the pages written at build time, with the way to the credits, and the footer', async ({ page, browser, baseURL }) => {
    const sentence = `<p data-permission-notice>${escapeHtml(t('footer.permission'))} <a href="${basePath}credits/">${escapeHtml(t('footer.credits'))}</a></p>`;
    for (const address of [basePath, cardPath(known.id), `${basePath}credits/`, `${basePath}no-such-page/`]) {
      const written = await (await page.request.get(address)).text();
      const at = written.indexOf('data-notice');
      const notice = written.slice(at, written.indexOf('</footer>', at));
      if (permitted.length > 0) expect(notice, `the notice of ${address}`).toContain(sentence);
      else expect(written, address).not.toContain('data-permission-notice');
    }
    await openGrid(page);
    const said = page.locator('.kit-footer [data-permission-notice]');
    if (permitted.length === 0) {
      await expect(said).toHaveCount(0);
      return;
    }
    await expect(said).toHaveText(t('footer.permission'));
    await expect(said).toBeVisible();
    // Without scripts the sentence leads to the credits, where the files are named.
    const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
    await prepareContext(context);
    const plain = await context.newPage();
    await plain.goto(cardPath(known.id));
    await plain.locator('[data-notice] [data-permission-notice] a').click();
    await expect(plain).toHaveURL(new RegExp(`${basePath}credits/$`));
    await expect(plain.locator('section[data-permission] li')).toHaveCount(permitted.length);
    await context.close();
  });

  test("a card's details say under a picture that is not open that it is shown with permission, and under an open one nothing of the kind", async ({ page }) => {
    const notOpen = new Set(permitted.map((entry) => entry.file));
    const fileOf = (card: (typeof cards)[number]) => `public/art/${String(card[pictureField!])}`;
    const closed = cardsWithPicture.find((card) => notOpen.has(fileOf(card)));
    const free = cardsWithPicture.find((card) => !notOpen.has(fileOf(card)));
    for (const [card, says] of [[closed, true], [free, false]] as const) {
      if (!card) continue;
      await page.goto(cardPath(card.id));
      const dialog = page.locator('dialog[open]');
      await expect(dialog.locator('img').first()).toBeVisible();
      const words = t('card.picture.permission');
      if (says) await expect(dialog).toContainText(words);
      else await expect(dialog).not.toContainText(words);
    }
  });
});

test.describe('theme and looks', () => {
  test('the theme follows the system, can be switched, and is remembered', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await openGrid(page);
    const html = page.locator('html');
    await expect(html).toHaveAttribute('data-theme', 'dark');
    await page.locator('[data-theme-choice="light"]').click();
    await expect(html).toHaveAttribute('data-theme', 'light');
    await page.reload();
    await expect(html).toHaveAttribute('data-theme', 'light');
    await page.locator('[data-theme-choice="system"]').click();
    await expect(html).toHaveAttribute('data-theme', 'dark');
  });

  for (const theme of ['light', 'dark'] as const) {
    test(`text contrast is AA in the ${theme} theme`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: theme });
      await page.goto(`${basePath}?${e2e.filter.id}=${e2e.filter.value}`);
      await expect(page.locator('.kit-grid__item').first()).toBeVisible();
      await openFilters(page);
      await page.evaluate(() => document.fonts.ready);
      const failures = await page.evaluate(contrastFailures);
      expect(failures, 'text with a contrast below WCAG AA').toEqual([]);
    });
  }
});

test.describe('languages', () => {
  test('with more than one language: the footer switches, the choice is remembered, addresses stay', async ({ page }) => {
    test.skip(game.languages.length < 2, 'the game has one language');
    await openGrid(page);
    const html = page.locator('html');
    const started = (await html.getAttribute('lang'))!;
    expect(game.languages).toContain(started);
    const other = game.languages.find((language) => language !== started)!;
    const address = await page.locator('.kit-grid__item .kit-card__title a').first().getAttribute('href');

    await page.locator('.kit-footer select').selectOption(other);
    await expect(html).toHaveAttribute('lang', other);
    // Texts the game translated show in the new language (where its table has them).
    const texts = game.texts[other] ?? {};
    if (texts['filters.button']) await expect(page.locator('[aria-controls="kit-filters"]')).toContainText(texts['filters.button']);
    if (texts['footer.credits']) await expect(page.locator('.kit-footer a[href$="credits/"]')).toHaveText(texts['footer.credits']);
    // Addresses keep the names of the first language.
    await page.evaluate(() => window.scrollTo(0, 0));
    const byAddress = page.locator(`.kit-grid__item .kit-card__title a[href="${address}"]`);
    await expect(byAddress).toHaveCount(1);

    // A translated card shows its translated name, at the same address.
    const [id, translated] = Object.entries(cardTranslations(other)).find(([, entry]) => entry.name) ?? [];
    if (id && translated?.name) {
      await page.goto(cardPath(id));
      await expect(page.locator('dialog.kit-dialog .kit-card__title')).toHaveText(translated.name);
      await expect(page).toHaveURL(new RegExp(`${cardPath(id)}$`));
    } else {
      await page.reload();
    }
    await expect(html).toHaveAttribute('lang', other);
  });
});

test.describe('offline and privacy', () => {
  test('the site works offline after the first visit', async ({ browser, contextOptions, baseURL }) => {
    test.skip(!game.offline, 'the game switched offline support off');
    const context = await browser.newContext({ ...contextOptions, baseURL, serviceWorkers: 'allow' });
    await prepareContext(context);
    const page = await context.newPage();
    await page.goto(basePath);
    await expect(page.locator('.kit-grid__item').first()).toBeVisible();
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
    const seen = await page.locator('.kit-grid__item').evaluateAll((items) => items.map((item) => (item as HTMLElement).dataset.cardId));

    await context.setOffline(true);
    await page.reload();
    await expect(page.locator('.kit-grid__item').first()).toBeVisible();
    expect(await resultCount(page)).toBe(listed.length);
    // A card's own address also opens without a network.
    await page.goto(cardPath(known.id));
    const dialog = page.locator('dialog.kit-dialog');
    await expect(dialog.locator('.kit-card__title')).toHaveText(known.name);

    // A card whose picture was never on screen: the picture is there (saved
    // ahead) or left out (a site with many pictures), but never a broken image.
    const unseen = cardsWithPicture.find((card) => !seen.includes(card.id));
    if (unseen) {
      await page.goto(cardPath(unseen.id));
      await expect(dialog.locator('.kit-card__title')).toHaveText(unseen.name);
      const broken = () =>
        dialog.locator('img').evaluateAll((images) => (images as HTMLImageElement[]).filter((image) => !(image.complete && image.naturalWidth > 0)).length);
      await expect.poll(broken, { message: 'pictures in the details that did not load' }).toBe(0);
      await page.waitForTimeout(300);
      expect(await broken()).toBe(0);
    }

    // While the pictures are few they are all saved ahead: each answers without a network, seen or not.
    const art = new URL('../public/art/', import.meta.url);
    const pictures = existsSync(art)
      ? readdirSync(art).map((name) => ({ file: `art/${name}`, bytes: statSync(new URL(name, art)).size }))
      : [];
    const answers = await page.evaluate(
      (files) => Promise.all(files.map((file) => fetch(file).then((response) => (response.ok ? '' : file), () => file))),
      picturesSavedAhead(pictures).map((file) => basePath + file),
    );
    expect(answers.filter(Boolean), 'pictures that are not there offline').toEqual([]);
    await context.close();
  });

  test('a spec that opens a browser context of its own is not asked the question, with the helper of the fixtures', async ({ browser, contextOptions, baseURL }) => {
    test.skip(!game.analytics, 'the game does not count visits');
    // The control: a context as it comes is asked. (Google's hosts are cut off there too: no test sends a hit.)
    const bare = await browser.newContext({ ...contextOptions, baseURL });
    await bare.route(ANALYTICS, (route) => route.abort());
    const asked = await bare.newPage();
    await asked.goto(basePath);
    await expect(asked.locator('[data-consent="page"]')).toBeVisible();
    const lower = (await asked.locator('#kit-search').boundingBox())!.y;
    await bare.close();

    const context = await browser.newContext({ ...contextOptions, baseURL });
    const cutOff = await prepareContext(context);
    const page = await context.newPage();
    await page.goto(basePath);
    await expect(page.locator('.kit-grid__item').first()).toBeVisible();
    await expect(page.locator('[data-consent]')).toHaveCount(0);
    expect((await page.locator('#kit-search').boundingBox())!.y, 'the search box stands where it does without the question').toBeLessThan(lower);
    await page.waitForTimeout(300);
    expect(cutOff, 'requests to Google after the "no" given ahead').toEqual([]);
    // The answer is the visitor's to change, and what a yes then asks of Google is cut off and on the list.
    await page.locator('.kit-footer [data-consent-again]').click();
    await page.locator('dialog[data-consent] [data-consent-answer="yes"]').click();
    await expect.poll(() => cutOff.length).toBeGreaterThan(0);
    expect(cutOff[0]).toContain(game.analytics!.id);
    await context.close();

    // With "ask" the question is left to the spec.
    const open = await browser.newContext({ ...contextOptions, baseURL });
    await prepareContext(open, 'ask');
    const unanswered = await open.newPage();
    await unanswered.goto(basePath);
    await expect(unanswered.locator('[data-consent="page"]')).toBeVisible();
    await open.close();
  });

  test('what the site keeps in the browser is kept under its base path', async ({ page }) => {
    // Storage belongs to the host, and GitHub Pages serves every site of an account from one host: a name
    // without the base path is shared with every other site there. The theme is, on purpose, and nothing else.
    await openGrid(page);
    await page.locator('[data-theme-choice="dark"]').click();
    const language = (await page.locator('html').getAttribute('lang'))!;
    const other = game.languages.find((have) => have !== language);
    if (other) {
      await page.locator('.kit-footer select').selectOption(other);
      await expect(page.locator('html')).toHaveAttribute('lang', other);
    }
    await page.reload(); // the places in the list are written when the page is left
    await expect(page.locator('.kit-grid__item').first()).toBeVisible();
    const names = await page.evaluate(() => [...Object.keys(localStorage), ...Object.keys(sessionStorage)]);
    const own = `kit:${basePath}:`;
    expect(
      names.filter((name) => name !== 'kit:theme' && !name.startsWith(own)),
      'names that every site on the host would share',
    ).toEqual([]);
    expect(names).toContain('kit:theme');
    expect(names).toContain(siteKey(game, 'scroll'));
    if (other) expect(names).toContain(siteKey(game, 'language'));
  });

  test('what the visitor goes on to while the address holds a view is told only the site', async ({ page, context, baseURL }) => {
    // What the browser tells the next page is looked at on a file of this build: it is on the same host,
    // as a sister site is on the live one, and a page of the same host is told the whole address
    // unless the page it comes from says otherwise.
    const origin = new URL(baseURL!).origin;
    const target = `${origin}${basePath}robots.txt`;
    const follow = async (selector: string) => {
      const link = page.locator(selector).first();
      await link.evaluate((a, href) => ((a as HTMLAnchorElement).href = href), target);
      const asked = page.waitForRequest(target);
      await link.click();
      const told = (await asked).headers().referer;
      await page.waitForURL(target);
      return told;
    };
    // The links the kit draws that lead away: the source, the licence, the sister sites, the site's own
    // links, the links in the notice. And one the kit did not draw, as a part of the site might have.
    const source = '.kit-footer__links a[href^="http"]';
    const drawn = [source, '.kit-footer nav a[href^="http"]', '.kit-footer [data-site-link] a', '.kit-footer__notice a[href^="http"]', '[data-test-link]'];
    const withOwnLink = (policy?: string) =>
      page.evaluate((own) => {
        const link = document.createElement('a');
        link.href = 'https://example.org/';
        link.textContent = 'A link of the site';
        link.dataset.testLink = '';
        if (own) link.referrerPolicy = own;
        document.querySelector('.kit-footer')!.append(link);
      }, policy);
    const view = `?find=${encodeURIComponent(e2e.search.query).replace(/%20/g, '+')}`;
    const searched = /[?&]find=/;

    let followed = 0;
    for (const selector of drawn) {
      await openGrid(page, view);
      await withOwnLink();
      if ((await page.locator(selector).count()) === 0) continue;
      expect(await follow(selector), `the referrer of ${selector}, followed from a view`).toBe(`${origin}/`);
      followed++;
    }
    expect(followed).toBeGreaterThanOrEqual(2);
    // The same from a card's own address with a view.
    await page.goto(`${cardPath(e2e.search.id)}${view}`);
    await expect(page.locator('dialog.kit-dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    expect(await follow(source)).toBe(`${origin}/`);
    // A link that says for itself what it tells keeps its word.
    await openGrid(page, view);
    await withOwnLink('no-referrer');
    expect(await follow('[data-test-link]')).toBeUndefined();

    // A card opened in a new tab is a page of this site, loaded anew: it is told the site and no more
    // (and a site that counts visits has nothing of the view to report from there).
    const inNewTab = async (open: () => Promise<unknown>) => {
      const opened = context.waitForEvent('page');
      await open();
      const tab = await opened;
      await tab.waitForLoadState('domcontentloaded');
      expect(new URL(tab.url()).pathname).toBe(cardPath(e2e.search.id));
      const told = await tab.evaluate(() => document.referrer);
      await tab.close();
      return told;
    };
    await openGrid(page, view);
    expect(await inNewTab(() => page.locator('.kit-grid__item .kit-card__title a').first().click({ button: 'middle' }))).toBe(`${origin}/`);
    // Nothing has to be done to a link first: the page says it for whatever comes next, also for a
    // page that a script of the site opens, in a new tab or in this one.
    expect(await inNewTab(() => page.evaluate((href) => void window.open(href), cardPath(e2e.search.id)))).toBe(`${origin}/`);
    const assigned = page.waitForRequest(target);
    await page.evaluate((href) => location.assign(href), target);
    expect((await assigned).headers().referer).toBe(`${origin}/`);
    await page.waitForURL(target);

    // A view the visitor typed, not one they arrived with: from the moment the address holds it.
    await openGrid(page);
    await page.fill('#kit-search', e2e.search.query);
    await expect(page).toHaveURL(searched);
    expect(await follow(source)).toBe(`${origin}/`);
    // And a view the page was reloaded on: the kit writes nothing into such an entry as it starts.
    await openGrid(page, view);
    await page.reload();
    await expect(page.locator('.kit-grid__item').first()).toBeVisible();
    expect(await follow(source)).toBe(`${origin}/`);

    // On an address without a view the next page is told the page the visitor came from, as it always
    // was: also when the address held a view before. A link of the kit's that the site's own code has
    // given a `referrerpolicy` tells less, and fails here: docs/KIT.md says why such marks go.
    const unmarked =
      "what a link of the kit's tells the next page from an address without a view: the whole address. " +
      'Less, when code of the site has given that link a referrerpolicy of its own ' +
      '(docs/KIT.md, "know what a link tells the next page")';
    await openGrid(page, view);
    await page.locator(`.kit-footer__links a[href="${basePath}credits/"]`).click();
    await expect(page.locator('[data-credits]')).toBeVisible();
    const credits = page.url();
    expect(new URL(credits).search).toBe('');
    expect(await follow(source), unmarked).toBe(credits);
    // The same after the search box is emptied. (In a game that names its section in every list's
    // address, the list's address still holds that.)
    await openGrid(page, view);
    await page.fill('#kit-search', '');
    await expect(page).not.toHaveURL(searched);
    const list = page.url();
    expect(await follow(source), unmarked).toBe(new URL(list).search === '' ? list : `${origin}/`);
    // And Back to the view is a view again.
    await openGrid(page, view);
    await page.locator(`.kit-footer__links a[href="${basePath}credits/"]`).click();
    await expect(page.locator('[data-credits]')).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL(searched);
    expect(await follow(source)).toBe(`${origin}/`);
  });

  test("Back stops at the kit in a game that counts visits; in one that counts nothing the site's own listeners hear it as before", async ({ page }) => {
    // Three listeners as a site's own code might add them: before the kit starts, capturing and not, and after.
    type Heard = { first: number; plain: number; late: number };
    await page.addInitScript(() => {
      const heard = { first: 0, plain: 0, late: 0 };
      (window as unknown as { heard: Heard }).heard = heard;
      window.addEventListener('popstate', () => heard.first++, true);
      window.addEventListener('popstate', () => heard.plain++);
    });
    await openGrid(page);
    await page.evaluate(() => window.addEventListener('popstate', () => (window as unknown as { heard: Heard }).heard.late++, true));
    await openFilters(page);
    const chosen = new RegExp(`[?&]${e2e.filter.id}=${e2e.filter.value}(&|$)`);
    await page.locator(`[data-filter="${e2e.filter.id}"] [data-value="${e2e.filter.value}"]`).click();
    await expect(page).toHaveURL(chosen);
    await page.goBack();
    await expect(page).not.toHaveURL(chosen);
    await expect.poll(() => resultCount(page)).toBe(listed.length);
    const heard = await page.evaluate(() => (window as unknown as { heard: Heard }).heard);
    if (!game.analytics) expect(heard).toEqual({ first: 1, plain: 1, late: 1 });
    // Counting visits: what listens after the kit is not told, and what listened before it in the
    // capturing phase is (docs/KIT.md). A listener from before the kit that is not capturing is told
    // in some browsers and not in others, by the order in which they call the listeners of a window.
    else expect({ ...heard, plain: 0 }).toEqual({ first: 1, plain: 0, late: 0 });
  });

  test.describe('when the game counts visits', () => {
    test.use({ consent: 'ask' });

    test('an answer given to another site on the same host is no answer here', async ({ page, context, watch }) => {
      test.skip(!game.analytics, 'the game does not count visits');
      // What another site made from the kit left in the host's storage, and what kit 0.1.0 left there.
      await context.addInitScript(() => {
        localStorage.setItem('kit:/some-other-site/:consent', 'granted');
        localStorage.setItem('kit:consent', 'granted');
      });
      await openGrid(page);
      const banner = page.locator('[data-consent]');
      await expect(banner).toBeVisible();
      await page.waitForTimeout(500);
      expect(watch.analytics, 'requests before the visitor answered this site').toEqual([]);
      await banner.locator('[data-consent-answer="no"]').click();
      await expect(banner).toHaveCount(0);
      const kept = await page.evaluate(
        (name) => ({ here: localStorage.getItem(name), there: localStorage.getItem('kit:/some-other-site/:consent') }),
        siteKey(game, 'consent'),
      );
      expect(kept, 'the answer is kept for this site, and the other site keeps its own').toEqual({ here: 'denied', there: 'granted' });
    });

    test('nothing goes to Google before the visitor agrees', async ({ page, watch }) => {
      test.skip(!game.analytics, 'the game does not count visits');
      await openGrid(page);
      const banner = page.locator('[data-consent]');
      await expect(banner).toBeVisible();
      await page.fill('#kit-search', e2e.search.query);
      await page.waitForTimeout(500);
      expect(watch.analytics, 'requests before consent').toEqual([]);

      await banner.locator('[data-consent-answer="no"]').click();
      await expect(banner).toHaveCount(0);
      await page.reload();
      await expect(page.locator('.kit-grid__item').first()).toBeVisible();
      await expect(banner).toHaveCount(0);
      expect(watch.analytics, 'requests after "no"').toEqual([]);
    });

    test('after a yes the tag loads, and the answer is remembered', async ({ page, watch }) => {
      test.skip(!game.analytics, 'the game does not count visits');
      await openGrid(page);
      await page.locator('[data-consent-answer="yes"]').click();
      await expect.poll(() => watch.analytics.length).toBeGreaterThan(0);
      expect(watch.analytics[0]).toContain(game.analytics!.id);
      await expect(page.locator('[data-consent]')).toHaveCount(0);
    });

    // In place of Google's tag, which a test must not load: a script that reports every address it is
    // given or shown, in each of the ways Google's tag was seen to learn of one.
    // - It takes the address given with "config" for its hits, and reads the address bar when it was
    //   given none.
    // - When it starts it looks in the address bar, whatever it was given, for the names Google's "Site
    //   search" reads, and reports what it finds as a search.
    // - It wraps history.pushState and history.replaceState and listens for popstate and hashchange,
    //   and reports each as a page view of the address bar.
    // - It reports a page shown again from the back/forward cache as a page view of the address bar.
    // - It reports every click, with the address it was given.
    // - It reads where the visitor came from (document.referrer) and sends that along with every hit.
    // Its hits go to Google's address for hits and are answered here. It counts them in the page.
    const STAND_IN = `(() => {
      let told = null;
      window.standInHits = 0;
      const hit = (event, address, term) =>
        fetch("https://www.google-analytics.com/g/collect?n=" + ++window.standInHits + "&en=" + event + "&dl=" + encodeURIComponent(address) + (document.referrer ? "&dr=" + encodeURIComponent(document.referrer) : "") + (term === undefined ? "" : "&ep.search_term=" + encodeURIComponent(term)), { method: "POST", mode: "no-cors", keepalive: true }).catch(() => {});
      const run = (args) => {
        if (args[0] !== "config") return;
        told = (args[2] && args[2].page_location) || null;
        hit("page_view", told || location.href);
      };
      [...window.dataLayer].forEach(run);
      const push = window.dataLayer.push;
      window.dataLayer.push = function (...list) {
        list.forEach(run);
        return push.apply(this, list);
      };
      const inAddressBar = new URLSearchParams(location.search);
      const name = ["q", "s", "search", "query", "keyword"].find((name) => inAddressBar.has(name));
      if (name) hit("view_search_results", told || location.href, inAddressBar.get(name));
      for (const name of ["pushState", "replaceState"]) {
        const original = history[name];
        history[name] = function (...args) {
          const result = original.apply(this, args);
          hit("page_view", location.href);
          return result;
        };
      }
      for (const name of ["popstate", "hashchange"]) addEventListener(name, () => hit("page_view", location.href));
      addEventListener("pageshow", (event) => event.persisted && hit("page_view", location.href));
      addEventListener("click", () => hit("click", told || location.href), true);
    })();`;

    type Hit = [event: string, address: string, term?: string];
    /** Answers every request to an analytics host here, the one for the tag with the stand-in, and keeps them all. */
    async function standIn(page: Page) {
      const sent: { url: string; referer: string | undefined; load: number; n: number; hit: Hit | null; cameFrom: string | null }[] = [];
      const tag = {
        sent,
        /** How often the tag was asked for: once for every page load after a yes. */
        loads: 0,
        /** The hits of this page load, in the order the stand-in sent them. */
        hits: (): Hit[] =>
          sent
            .filter((request) => request.hit && request.load === tag.loads)
            .toSorted((a, b) => a.n - b.n)
            .map((request) => request.hit!),
      };
      await page.route(ANALYTICS, (route) => {
        const request = route.request();
        const url = new URL(request.url());
        const isTag = url.pathname === '/gtag/js';
        if (isTag) tag.loads++;
        const term = url.searchParams.get('ep.search_term');
        const reported: [string, string] = [url.searchParams.get('en') ?? '', url.searchParams.get('dl') ?? ''];
        const hit: Hit | null = !url.searchParams.has('en') ? null : term === null ? reported : [...reported, term];
        sent.push({ url: request.url(), referer: request.headers().referer, load: tag.loads, n: Number(url.searchParams.get('n')), hit, cameFrom: url.searchParams.get('dr') });
        if (isTag) return route.fulfill({ contentType: 'text/javascript', body: STAND_IN });
        return route.fulfill({ status: 204, body: '' });
      });
      return tag;
    }
    /**
     * Waits until every hit the stand-in sent on this page has arrived, and until those that are no
     * click are `expected`. The clicks in between must name the address the tag was told.
     */
    async function expectHits(page: Page, tag: Awaited<ReturnType<typeof standIn>>, told: string, expected: Hit[]) {
      await expect
        .poll(
          async () => {
            const counted = await page.evaluate(() => (window as unknown as { standInHits?: number }).standInHits ?? 0);
            const hits = tag.hits();
            return hits.length === counted ? hits.filter(([event]) => event !== 'click') : `${hits.length} of ${counted} hits have arrived`;
          },
          { message: 'what the stand-in for the tag reported, clicks aside' },
        )
        .toEqual(expected);
      for (const [, address] of tag.hits().filter(([event]) => event === 'click')) expect(address, 'the address a click was reported with').toBe(told);
    }
    /**
     * What the browser reports when it shows a page again from its back/forward cache. Played: the headless
     * shell these tests run in keeps no page there. (The full Chromium does when it is let, and a real return
     * there went the same way: docs/DESIGN.md. It is no test here, because the workflow of a site installs the
     * shell alone, and a browser of the test's own would stand beside the ones `KIT_WORKERS` counts.)
     */
    const comeBack = (page: Page) => page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));

    test('a tag that reports every address it is given or shown learns nothing of the view', async ({ page }) => {
      test.skip(!game.analytics, 'the game does not count visits');
      const tag = await standIn(page);
      const word = encodeURIComponent(e2e.search.query).replace(/%20/g, '+');
      const searched = new RegExp(`[?&]find=${word.replace(/\+/g, '\\+')}(&|$)`);
      await openGrid(page);
      // The address the tag is told for the list: scheme, host name and path, as the tag puts one together itself.
      const { protocol, hostname, origin } = new URL(page.url());
      const plain = `${protocol}//${hostname}${basePath}`;
      const view = () => new URL(page.url()).search;
      const loaded = (times: number) => expect.poll(() => tag.loads, { message: 'requests for the tag' }).toBe(times);
      /** Where the visitor came from, as the stand-in read it for each hit of this page load. */
      const cameFrom = () => tag.sent.filter((request) => request.load === tag.loads && request.hit).map((request) => request.cameFrom);
      const dialog = page.locator('dialog.kit-dialog');

      // Accepted on a view with a search: one page view, of the plain address, and no search.
      await page.fill('#kit-search', e2e.search.query);
      await expect(page).toHaveURL(searched);
      await page.locator('[data-consent="page"] [data-consent-answer="yes"]').click();
      await loaded(1);
      await expectHits(page, tag, plain, [['page_view', plain]]);
      expect(await page.evaluate(() => (window as unknown as { dataLayer: ArrayLike<unknown>[] }).dataLayer.map((args) => Array.from(args)).filter((args) => args[0] === 'config'))).toEqual([
        ['config', game.analytics!.id, { page_location: plain }],
      ]);

      // A card opened from the list has an address of its own, and Esc goes Back: the tag hears of neither.
      await expect(page.locator('.kit-grid__item').first()).toHaveAttribute('data-card-id', e2e.search.id);
      await page.locator('.kit-grid__item .kit-card__title a').first().click();
      await expect(dialog).toBeVisible();
      expect(new URL(page.url()).pathname).toBe(cardPath(e2e.search.id));
      await page.keyboard.press('Escape');
      await expect(dialog).toHaveCount(0);
      await expect(page).toHaveURL(searched);
      // Another sort order, in a game that has more than one: it is in the address from then on.
      const sorted = sorts.length > 1 ? new RegExp(`[?&]sort=${sorts[1]!.id}(&|$)`) : null;
      if (sorted) {
        await page.locator('.kit-results__sort select').selectOption(sorts[1]!.id);
        await expect(page).toHaveURL(sorted);
      }
      // The link that skips to the cards: an entry the browser makes, with a place in the page.
      await page.locator('.kit-skip').focus();
      await page.keyboard.press('Enter');
      await expect(page).toHaveURL(/#cards$/);
      await expectHits(page, tag, plain, [['page_view', plain]]);

      // The page is shown again from the back/forward cache: the tag reports the address bar, which is
      // without the view for that moment and holds it again right after.
      const held = page.url();
      await comeBack(page);
      const shownAgain: Hit[] = [['page_view', plain], ['page_view', `${origin}${basePath}#cards`]];
      await expectHits(page, tag, plain, shownAgain);
      await expect(page).toHaveURL(held);
      expect((await page.evaluate(() => history.state as { kitEntry?: string } | null))?.kitEntry, 'the entry keeps what the kit put into it').toBeTruthy();

      // The search cleared, a filter: an entry more in the history, Back and Forward step through it.
      await page.fill('#kit-search', '');
      await expect(page).not.toHaveURL(/[?&]find=/);
      await openFilters(page);
      const chosen = new RegExp(`[?&]${e2e.filter.id}=${e2e.filter.value}(&|$)`);
      await page.locator(`[data-filter="${e2e.filter.id}"] [data-value="${e2e.filter.value}"]`).click();
      await expect(page).toHaveURL(chosen);
      await page.goBack();
      await expect(page).not.toHaveURL(chosen);
      await page.goForward();
      await expect(page).toHaveURL(chosen);
      // Another list, in a game that has several.
      const other = Object.keys(sections).find((section) => section !== firstSection && sections[section]!.total > 0);
      if (other) {
        const there = new RegExp(`[?&]${game.sections!.id}=${other}(&|$)`);
        await page.locator(`[data-section="${other}"]`).click();
        await expect(page).toHaveURL(there);
        await page.goBack();
        await expect(page).not.toHaveURL(there);
      }
      await expectHits(page, tag, plain, shownAgain);

      // A reload of the address with the filter (and the sort order), the answer stored: again one page
      // view of the plain address.
      const filtered = page.url();
      if (sorted) expect(filtered).toMatch(sorted);
      await page.reload();
      await expect(page.locator('.kit-grid__item').first()).toBeVisible();
      await loaded(2);
      await expectHits(page, tag, plain, [['page_view', plain]]);
      await expect(page).toHaveURL(filtered);
      // A card of that list, and the next card in its place where the list has one: the kit writes the
      // card's address over the entry, and Esc goes Back.
      const first = (await firstCardId(page))!;
      const several = (await resultCount(page)) > 1;
      await page.locator(`.kit-grid__item[data-card-id="${first}"] .kit-card__title a`).click();
      await expect(dialog).toHaveAttribute('data-card-id', first);
      if (several) {
        await dialog.press('ArrowRight');
        await expect(dialog).not.toHaveAttribute('data-card-id', first);
        expect(new URL(page.url()).pathname).not.toBe(cardPath(first));
      }
      await page.keyboard.press('Escape');
      await expect(dialog).toHaveCount(0);
      await expect(page).toHaveURL(filtered);
      await expectHits(page, tag, plain, [['page_view', plain]]);

      // A link from before the search text was called "find": the address bar says "find" before the
      // tag starts, so the tag finds no search in it.
      const list = sectionQuery(firstSection);
      const asked = (query: string) => `${basePath}${list ? `${list}&` : '?'}${query}`;
      await page.goto(asked(`q=${word}`));
      await expect(page.locator('.kit-grid__item').first()).toHaveAttribute('data-card-id', e2e.search.id);
      await loaded(3);
      await expectHits(page, tag, plain, [['page_view', plain]]);
      await expect(page).toHaveURL(searched);
      // What an address holds that is not the kit's (a mark of where the visitor came from) is passed on as it came.
      await page.goto(`${basePath}?utm_source=a+letter&find=${word}`);
      await expect(page.locator('.kit-grid__item').first()).toHaveAttribute('data-card-id', e2e.search.id);
      await loaded(4);
      await expectHits(page, tag, `${plain}?utm_source=a+letter`, [['page_view', `${plain}?utm_source=a+letter`]]);

      // Everything a view can put into an address, at once: the section, the search, a filter, each
      // filter the site draws itself, a sort order, and the name the kit keeps for a language.
      const facts = sections[firstSection]!;
      const drawnBySite = facts.filters.filter((filter) => filter.hidden);
      const fullest =
        viewQuery(game, {
          ...EMPTY_VIEW,
          ...(game.sections ? { section: firstSection } : {}),
          q: e2e.search.query,
          sort: sorts.length > 1 ? sorts[1]!.id : null,
          chips: Object.fromEntries([
            [e2e.filter.id, [e2e.filter.value]],
            ...drawnBySite.filter((filter) => filter.kind === 'chips').map((filter) => [filter.id, (facts.values[filter.id] ?? []).slice(0, 1)]),
          ]),
          toggles: Object.fromEntries(drawnBySite.filter((filter) => filter.kind === 'toggle').map((filter) => [filter.id, true as const])),
          ranges: Object.fromEntries(
            drawnBySite.flatMap((filter) => {
              const lowest = facts.bounds[filter.id]?.[0];
              return filter.kind === 'range' && lowest !== undefined ? [[filter.id, [lowest, lowest] as const]] : [];
            }),
          ),
        }) + `&lang=${game.languages.at(-1)}`;
      const inFullest = [...new URLSearchParams(fullest).keys()];
      expect(inFullest).toEqual(expect.arrayContaining(['find', e2e.filter.id, 'lang', ...(sorts.length > 1 ? ['sort'] : []), ...drawnBySite.filter((filter) => filter.kind === 'toggle').map((filter) => filter.id)]));
      // The list asked with all of it, and shown again from the cache.
      await page.goto(`${basePath}${fullest}`);
      await expect(page.locator('#kit-search')).toHaveValue(e2e.search.query);
      await loaded(5);
      await expectHits(page, tag, plain, [['page_view', plain]]);
      const full = page.url();
      await comeBack(page);
      await expectHits(page, tag, plain, [['page_view', plain], ['page_view', `${origin}${basePath}`]]);
      await expect(page).toHaveURL(full);
      // A card's own address with all of it: the card's page, without the view. Closed, it is the list
      // in the same entry, and the tag hears nothing.
      await page.goto(`${cardPath(e2e.search.id)}${fullest}`);
      await expect(dialog).toBeVisible();
      await loaded(6);
      const card = `${protocol}//${hostname}${cardPath(e2e.search.id)}`;
      await expectHits(page, tag, card, [['page_view', card]]);
      await page.keyboard.press('Escape');
      await expect(dialog).toHaveCount(0);
      expect(new URL(page.url()).pathname).toBe(basePath);
      await expect(page).toHaveURL(searched);
      await expectHits(page, tag, card, [['page_view', card]]);
      // A page of this site loaded from that view by a link the kit did not draw (as a part of the site
      // might have, or a card opened in a new tab): the tag there reads where the visitor came from,
      // and is shown the site alone.
      await page.evaluate((href) => {
        const link = document.createElement('a');
        link.href = href;
        link.textContent = 'A link of the site';
        link.dataset.testLink = '';
        document.querySelector('.kit-footer')!.append(link);
      }, cardPath(e2e.search.id));
      await page.locator('[data-test-link]').click();
      await expect(dialog).toBeVisible();
      await loaded(7);
      await expectHits(page, tag, card, [['page_view', card]]);
      expect(cameFrom()).toEqual([`${origin}/`]);

      // Nothing the browser sent to an analytics host holds a parameter of the view or the words of the
      // search: not in the address a hit is about, not in the address the visitor came from. The names
      // are the config's: the section, every filter, and the kit's own four.
      const names = [...(game.sections ? [game.sections.id] : []), ...game.filters.map((filter) => filter.id), 'find', 'q', 'sort', 'lang'];
      expect(tag.sent.length).toBeGreaterThanOrEqual(7 + 9);
      for (const request of tag.sent) {
        const url = new URL(request.url);
        const queries = ['dl', 'dr'].flatMap((key) => {
          const address = url.searchParams.get(key);
          if (!address) return [];
          expect([...new URL(address).searchParams.keys()].filter((name) => names.includes(name)), `parameters of the view in ${key}=${address}`).toEqual([]);
          url.searchParams.delete(key);
          return [new URL(address).search];
        });
        expect(decodeURIComponent(`${url.search} ${queries.join(' ')}`).toLowerCase()).not.toContain(e2e.search.query.toLowerCase());
        // (To another host a browser names the site alone as it is. Kept as a record of what was sent.)
        expect(request.referer).toBe(`${origin}/`);
      }

      // The stand-in does report what it is shown. A change of the address through the method it wrapped:
      await page.evaluate(() => window.history.pushState(history.state, '', '?seen=yes'));
      await expectHits(page, tag, card, [['page_view', card], ['page_view', page.url()]]);
      expect(page.url()).toContain('?seen=yes');
      // And a search in the address bar under a name that is not the kit's, one of those Google reads:
      // the parameter stays where it is, the list is the whole one, and the tag reports a search.
      await page.goto(asked(`keyword=${word}`));
      await expect(page.locator('.kit-grid__item').first()).toBeVisible();
      await expect(page.locator('#kit-search')).toHaveValue('');
      await loaded(8);
      await expectHits(page, tag, `${plain}?keyword=${word}`, [
        ['page_view', `${plain}?keyword=${word}`],
        ['view_search_results', `${plain}?keyword=${word}`, e2e.search.query],
      ]);
      expect(view()).toBe(asked(`keyword=${word}`).slice(basePath.length));

      // Last, the stand-in alone, on a page of this host that the kit is not in: every way it has of
      // learning an address speaks there. (Above they were silent. A stand-in with a broken line would
      // be silent too, and pass for a guard that works.)
      const alone = `${origin}${basePath}the-stand-in-alone/`;
      await page.route(
        (url) => url.pathname === new URL(alone).pathname,
        (route) =>
          route.fulfill({
            contentType: 'text/html',
            body: `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>The stand-in alone</title><link rel="icon" href="data:,"></head><body>
              <a href="#here">A place in this page</a>
              <script>window.dataLayer = [["config", "G-ALONE"]];</script>
              <script src="https://www.googletagmanager.com/gtag/js?id=G-ALONE"></script></body></html>`,
          }),
      );
      // It is given no address, so it reads the address bar; it finds a search there; it reads where
      // the visitor came from.
      const from = `${origin}${basePath}?find=${word}`;
      const arrived = `${alone}?q=${word}`;
      await page.goto(arrived, { referer: from });
      await loaded(9);
      const spoken: Hit[] = [['page_view', arrived], ['view_search_results', arrived, e2e.search.query]];
      await expectHits(page, tag, arrived, spoken);
      expect(cameFrom()).toEqual([from, from]);
      // The two History methods it wrapped, Back, a link to a place in the page, a return from the cache.
      await page.evaluate(() => {
        history.pushState(null, '', '?step=1');
        history.replaceState(null, '', '?step=2');
      });
      spoken.push(['page_view', `${alone}?step=1`], ['page_view', `${alone}?step=2`]);
      await expectHits(page, tag, arrived, spoken);
      await page.goBack();
      spoken.push(['page_view', arrived]);
      await expectHits(page, tag, arrived, spoken);
      // (A link to a place in the page is reported twice: the browser tells of it as a step in the
      // history and as a change of the place.)
      await page.locator('a[href="#here"]').click();
      spoken.push(['page_view', `${arrived}#here`], ['page_view', `${arrived}#here`]);
      await expectHits(page, tag, arrived, spoken);
      expect(tag.hits().filter(([event]) => event === 'click'), 'the click it reported').toEqual([['click', arrived]]);
      await comeBack(page);
      spoken.push(['page_view', `${arrived}#here`]);
      await expectHits(page, tag, arrived, spoken);
    });

    test('on a first visit the question stands in the page before the list, and covers nothing', async ({ page }) => {
      test.skip(!game.analytics, 'the game does not count visits');
      await openGrid(page);
      const question = page.locator('[data-consent]');
      await expect(question).toBeVisible();
      const found = await page.evaluate(() => {
        const asked = document.querySelector('[data-consent]')!;
        const search = document.querySelector('.kit-searchbar')!;
        const list = document.getElementById('cards')!;
        const box = asked.getBoundingClientRect();
        const meets = (other: Element) => {
          const at = other.getBoundingClientRect();
          return at.left < box.right && at.right > box.left && at.top < box.bottom && at.bottom > box.top;
        };
        const follows = (other: Element) => Boolean(asked.compareDocumentPosition(other) & Node.DOCUMENT_POSITION_FOLLOWING);
        return {
          'the search box comes after it': follows(search),
          'the list comes after it': follows(list),
          'cards and search box it lies over': [search, ...document.querySelectorAll('.kit-grid__item')].filter(meets).length,
          'it is inside the screen': box.left >= 0 && box.right <= document.documentElement.clientWidth && box.top >= 0,
        };
      });
      expect(found).toEqual({
        'the search box comes after it': true,
        'the list comes after it': true,
        'cards and search box it lies over': 0,
        'it is inside the screen': true,
      });
      // It is part of the page: it goes up with the header when the visitor scrolls on.
      const room = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
      if (room >= 600) {
        await page.evaluate(() => window.scrollTo(0, 600));
        await expect.poll(() => question.evaluate((asked) => asked.getBoundingClientRect().bottom)).toBeLessThanOrEqual(0);
        await page.evaluate(() => window.scrollTo(0, 0));
      }
      // The two answers are of one width.
      const widths = await question.locator('[data-consent-answer]').evaluateAll((buttons) => buttons.map((button) => Math.round(button.getBoundingClientRect().width)));
      expect(widths).toHaveLength(2);
      expect(widths[0]).toBe(widths[1]);
    });

    test('an answer with a pointer leaves the focus on the part that follows the question: not in the search box, and not on nothing', async ({ page, hasTouch }) => {
      test.skip(!game.analytics, 'the game does not count visits');
      await openGrid(page);
      const no = page.locator('[data-consent="page"] [data-consent-answer="no"]');
      // A tap where the screen is touched, a click elsewhere.
      if (hasTouch) await no.tap();
      else await no.click();
      await expect(page.locator('[data-consent]')).toHaveCount(0);
      // In an input, a phone would bring up its keyboard. On nothing (the button is gone), a screen reader
      // that answered with a tap would lose its place in the page.
      const focus = () =>
        page.evaluate(() => {
          const at = document.activeElement;
          return {
            'on the search bar': at?.matches('.kit-searchbar') ?? false,
            'in something to type into': at instanceof HTMLInputElement || at instanceof HTMLTextAreaElement || at instanceof HTMLSelectElement,
            ring: at ? getComputedStyle(at).outlineStyle : '',
          };
        });
      await expect.poll(focus).toEqual({ 'on the search bar': true, 'in something to type into': false, ring: 'none' });
      // The keyboard goes on from there: the next stop is the search box.
      await page.keyboard.press('Tab');
      await expect(page.locator('#kit-search')).toBeFocused();
      // Put there once more, now that the keyboard was the last thing used: still no ring round the bar.
      await page.evaluate(() => document.querySelector<HTMLElement>('.kit-searchbar')!.focus());
      await expect.poll(focus).toEqual({ 'on the search bar': true, 'in something to type into': false, ring: 'none' });
    });

    for (const next of ['a press of Tab', 'a click on words'] as const) {
      test(`on a page without a search bar an answer with a pointer leaves the focus on the page's contents, and ${next} takes it on for good`, async ({ page, hasTouch }) => {
        test.skip(!game.analytics, 'the game does not count visits');
        await page.goto(`${basePath}credits/`);
        await expect(page.locator('[data-credits]')).toBeVisible();
        const no = page.locator('[data-consent="page"] [data-consent-answer="no"]');
        if (hasTouch) await no.tap();
        else await no.click();
        await expect(page.locator('[data-consent]')).toHaveCount(0);
        const focus = () =>
          page.evaluate(() => {
            const at = document.activeElement;
            const main = document.querySelector('.kit-main')!;
            return {
              'on the contents of the page': at === main,
              'inside them': at !== main && main.contains(at),
              ring: at ? getComputedStyle(at).outlineStyle : '',
              'the contents can take the focus': main.hasAttribute('tabindex'),
            };
          });
        await expect.poll(focus).toEqual({ 'on the contents of the page': true, 'inside them': false, ring: 'none', 'the contents can take the focus': true });

        // The contents are a place for the focus for that moment only. Whichever way the visitor goes on,
        // by the keyboard or by a click on words in those very contents, they are none afterwards.
        if (next === 'a press of Tab') {
          await page.keyboard.press('Tab');
          await expect.poll(async () => (await focus())['inside them'], { message: 'Tab goes to the first stop in the contents' }).toBe(true);
          expect((await focus())['the contents can take the focus']).toBe(false);
        }
        const words = await creditWords(page);
        const went = await clickThenTab(page, words.x, words.y);
        expect(went.focused, 'what has the focus after a click on words').not.toBe('main');
        expect((await focus())['the contents can take the focus']).toBe(false);
        expectWentOn(went);
      });
    }

    test('the keyboard gets to the question before the search box, and an answer from it goes on to the search box', async ({ page }) => {
      test.skip(!game.analytics, 'the game does not count visits');
      await openGrid(page);
      await expect(page.locator('[data-consent]')).toBeVisible();
      const stops: string[] = [];
      for (let presses = 0; presses < 12 && !['an answer', 'the search box'].includes(stops.at(-1) ?? ''); presses++) {
        await page.keyboard.press('Tab');
        stops.push(
          await page.evaluate(() => {
            const at = document.activeElement;
            if (at?.hasAttribute('data-consent-answer')) return 'an answer';
            return at?.id === 'kit-search' ? 'the search box' : (at?.tagName.toLowerCase() ?? 'nothing');
          }),
        );
      }
      expect(stops.at(-1), `Tab from the top of the page stops at: ${stops.join(', ')}`).toBe('an answer');
      await page.keyboard.press('Enter');
      await expect(page.locator('[data-consent]')).toHaveCount(0);
      await expect(page.locator('#kit-search')).toBeFocused();
    });

    test('opened again from the footer the question is a dialog: Esc leaves the answer, an answer closes it, the focus returns', async ({ page }) => {
      test.skip(!game.analytics, 'the game does not count visits');
      await openGrid(page);
      await page.locator('[data-consent-answer="no"]').click();
      await expect(page.locator('[data-consent]')).toHaveCount(0);
      const kept = () => page.evaluate((name) => localStorage.getItem(name), siteKey(game, 'consent'));
      expect(await kept()).toBe('denied');

      const again = page.locator('.kit-footer [data-consent-again]');
      await again.scrollIntoViewIfNeeded();
      await again.click();
      const dialog = page.locator('dialog[data-consent]');
      await expect(dialog).toBeVisible();
      const shown = await dialog.evaluate((element) => {
        const box = element.getBoundingClientRect();
        return {
          modal: element.matches(':modal'),
          'the focus is in it': element.contains(document.activeElement),
          'it is inside the screen': box.left >= 0 && box.right <= window.innerWidth && box.top >= 0 && box.bottom <= window.innerHeight,
        };
      });
      expect(shown).toEqual({ modal: true, 'the focus is in it': true, 'it is inside the screen': true });
      const widths = await dialog.locator('[data-consent-answer]').evaluateAll((buttons) => buttons.map((button) => Math.round(button.getBoundingClientRect().width)));
      expect(widths[0]).toBe(widths[1]);

      await page.keyboard.press('Escape');
      await expect(dialog).toHaveCount(0);
      await expect(again).toBeFocused();
      expect(await kept(), 'Esc is no answer').toBe('denied');

      await again.click();
      await dialog.locator('[data-consent-answer="yes"]').click();
      await expect(dialog).toHaveCount(0);
      await expect(again).toBeFocused();
      expect(await kept()).toBe('granted');
    });

    test('a click on the reopened question itself, on its edge or between its parts, is no answer and leaves it open; a click beside it closes it', async ({ page }) => {
      test.skip(!game.analytics, 'the game does not count visits');
      await openGrid(page);
      await page.locator('[data-consent-answer="no"]').click();
      await expect(page.locator('[data-consent]')).toHaveCount(0);
      const kept = () => page.evaluate((name) => localStorage.getItem(name), siteKey(game, 'consent'));
      const again = page.locator('.kit-footer [data-consent-again]');
      await again.scrollIntoViewIfNeeded();
      await again.click();
      const dialog = page.locator('dialog[data-consent]');
      await expect(dialog).toBeVisible();
      const drawn = () => page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));

      // Places inside the dialog's box where nothing of its contents lies (its padding, the gap between
      // the words and the answers): the first, the one nearest the middle, the last. A tap that just
      // misses an answer lands on one of these.
      const own = await dialog.evaluate((element) => {
        const box = element.getBoundingClientRect();
        const found: { x: number; y: number }[] = [];
        for (let y = box.top + 2; y < box.bottom - 1; y += 4) {
          for (let x = box.left + 2; x < box.right - 1; x += 4) {
            if (document.elementFromPoint(x, y) === element) found.push({ x, y });
          }
        }
        const from = { x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2 };
        const far = (place: { x: number; y: number }) => Math.hypot(place.x - from.x, place.y - from.y);
        const middle = [...found].sort((a, b) => far(a) - far(b))[0];
        return {
          padded: parseFloat(getComputedStyle(element).paddingTop) > 0,
          places: found.length > 0 ? [found[0]!, middle!, found.at(-1)!] : [],
        };
      });
      // A site may draw the dialog without padding; as the kit draws it, there are such places.
      if (own.padded) expect(own.places, "places in the dialog's box that are the dialog's own").toHaveLength(3);
      for (const place of own.places) {
        await page.mouse.click(place.x, place.y);
        await drawn();
        await expect(dialog, `after a click in the dialog at ${Math.round(place.x)}, ${Math.round(place.y)}`).toBeVisible();
      }
      // A press that begins on the words and is let go beside the dialog is no click beside it either.
      const words = (await dialog.locator('p').first().boundingBox())!;
      await page.mouse.move(words.x + 6, words.y + 6);
      await page.mouse.down();
      await page.mouse.move(3, 3, { steps: 5 });
      await page.mouse.up();
      await drawn();
      await expect(dialog, 'after a press on the words that ended beside the dialog').toBeVisible();
      expect(await kept()).toBe('denied');

      await page.mouse.click(3, 3);
      await expect(dialog).toHaveCount(0);
      await expect(again).toBeFocused();
      expect(await kept(), 'a click beside it is no answer').toBe('denied');
    });

    test('opened from the footer before it was answered, the question in the page stays, and the page behind the dialog does not move', async ({ page }) => {
      test.skip(!game.analytics, 'the game does not count visits');
      await openGrid(page);
      const inPage = page.locator('[data-consent="page"]');
      await expect(inPage).toBeVisible();
      // Where the list begins in the page, whatever the browser does to keep what is on screen in place.
      const listBegins = () => page.evaluate(() => Math.round(document.getElementById('cards')!.getBoundingClientRect().top + window.scrollY));
      const before = await listBegins();
      const again = page.locator('.kit-footer [data-consent-again]');
      await again.scrollIntoViewIfNeeded();
      await again.click();
      const dialog = page.locator('dialog[data-consent]');
      await expect(dialog).toBeVisible();
      await expect(inPage).toHaveCount(1);
      expect(await listBegins(), 'where the list begins while the dialog is open').toBe(before);

      await page.keyboard.press('Escape');
      await expect(dialog).toHaveCount(0);
      await expect(inPage).toHaveCount(1);
      expect(await listBegins(), 'where the list begins after Esc').toBe(before);

      // An answer in the dialog is the answer: the question is gone from the page as well.
      await again.click();
      await dialog.locator('[data-consent-answer="no"]').click();
      await expect(page.locator('[data-consent]')).toHaveCount(0);
      expect(await page.evaluate((name) => localStorage.getItem(name), siteKey(game, 'consent'))).toBe('denied');
    });

    test('a yes after a no in the same visit counts from then on', async ({ page, watch }) => {
      test.skip(!game.analytics, 'the game does not count visits');
      await openGrid(page);
      // Google's own switch for this page: while it is true, a loaded tag sends nothing.
      const stopped = () => page.evaluate((id) => (window as unknown as Record<string, unknown>)[`ga-disable-${id}`], game.analytics!.id);
      await page.locator('[data-consent-answer="no"]').click();
      expect(await stopped()).toBe(true);
      await page.locator('.kit-footer [data-consent-again]').click();
      await page.locator('dialog[data-consent] [data-consent-answer="yes"]').click();
      await expect.poll(() => watch.analytics.length, { message: 'the tag is asked for' }).toBeGreaterThan(0);
      expect(await stopped(), 'the switch that the "no" set').toBe(false);
    });

    test("a no deletes the cookies that the counting left: the site's own, and the shared one when no other site of the host has one", async ({ page }) => {
      test.skip(!game.analytics, 'the game does not count visits');
      const own = `_ga_${game.analytics!.id.replace(/^G-/, '')}`;
      const cookies = () => page.evaluate(() => document.cookie.split('; ').map((cookie) => cookie.split('=')[0]).filter(Boolean).toSorted());
      const leave = (names: string[]) => page.evaluate((all) => all.forEach((name) => (document.cookie = `${name}=GA1.1.1.2; path=/; max-age=3600`)), names);
      await openGrid(page);
      // As an earlier yes left them, with another site of the host that counts as well and a cookie that is nobody's business here.
      await leave(['_ga', own, '_ga_OTHERSITE1', 'kept']);
      expect(await cookies()).toEqual(['_ga', '_ga_OTHERSITE1', own, 'kept'].toSorted());
      await page.locator('[data-consent-answer="no"]').click();
      expect(await cookies(), 'the shared cookie stays while another site has its own').toEqual(['_ga', '_ga_OTHERSITE1', 'kept'].toSorted());
      // The same without the other site, the no given in the dialog this time.
      await page.evaluate(() => (document.cookie = '_ga_OTHERSITE1=; path=/; max-age=0'));
      await leave([own]);
      await page.locator('.kit-footer [data-consent-again]').click();
      await page.locator('dialog[data-consent] [data-consent-answer="no"]').click();
      expect(await cookies()).toEqual(['kept']);
    });

    test('with "ask again after … days": an answer that old is asked for anew, a younger one holds', async ({ page, context, watch }) => {
      const days = game.analytics?.askAgainAfterDays;
      test.skip(!days, 'the game keeps an answer until the visitor changes it');
      // A yes given a day too long ago, as the site itself would have kept it. Put there once: a new answer must stay.
      const given = (daysAgo: number) => new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString();
      await context.addInitScript(
        ([answer, date, when]) => {
          if (sessionStorage.getItem('test:seeded')) return;
          sessionStorage.setItem('test:seeded', '1');
          localStorage.setItem(answer!, 'granted');
          localStorage.setItem(date!, when!);
        },
        [siteKey(game, 'consent'), siteKey(game, 'consent-date'), given(days! + 1)],
      );
      await openGrid(page);
      const question = page.locator('[data-consent]');
      await expect(question).toBeVisible();
      await page.waitForTimeout(500);
      expect(watch.analytics, 'requests on a yes that is too old').toEqual([]);

      // The new answer holds, and the days start anew.
      await question.locator('[data-consent-answer="yes"]').click();
      await expect.poll(() => watch.analytics.length).toBeGreaterThan(0);
      await page.reload();
      await expect(page.locator('.kit-grid__item').first()).toBeVisible();
      await expect(question).toHaveCount(0);
      const age = await page.evaluate((name) => Date.now() - Date.parse(localStorage.getItem(name) ?? ''), siteKey(game, 'consent-date'));
      expect(age).toBeLessThan(60_000);
    });
  });
});

/** What the keyboard stops at, and what else is a control for a pointer. */
const STOPS = 'a[href], button, input, select, textarea, summary, [tabindex]';
const CONTROLS = 'a[href], button, input, select, textarea, summary, label';

/**
 * A click on something that is no control, and then Tab. A browser goes on from where the click
 * was: to the next stop after it in the page's order. Returns what was clicked, where the focus
 * was after the click, and the stop Tab went to beside the one it should have gone to.
 */
async function clickThenTab(page: Page, x: number, y: number) {
  const before = await page.evaluate(
    ([stops, controls, px, py]) => {
      const all = [...document.querySelectorAll<HTMLElement>(stops)].filter(
        (stop) => stop.tabIndex >= 0 && !stop.matches(':disabled') && stop.getClientRects().length > 0 && getComputedStyle(stop).visibility !== 'hidden',
      );
      const hit = document.elementFromPoint(px, py)!;
      const next = all.findIndex((stop) => Boolean(hit.compareDocumentPosition(stop) & Node.DOCUMENT_POSITION_FOLLOWING));
      const box = next < 0 ? null : all[next]!.getBoundingClientRect();
      return {
        hit: hit.tagName.toLowerCase(),
        'a control': Boolean(hit.closest(controls)),
        stop: next,
        name: next < 0 ? '' : (all[next]!.textContent ?? '').trim().slice(0, 40),
        'on screen': Boolean(box && box.top >= 0 && box.bottom <= window.innerHeight),
        y: Math.round(window.scrollY),
      };
    },
    [STOPS, CONTROLS, x, y] as const,
  );
  await page.mouse.click(x, y);
  const focused = await page.evaluate(() => document.activeElement?.tagName.toLowerCase() ?? 'nothing');
  await page.keyboard.press('Tab');
  await page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
  const after = await page.evaluate((stops) => {
    const all = [...document.querySelectorAll<HTMLElement>(stops)].filter(
      (stop) => stop.tabIndex >= 0 && !stop.matches(':disabled') && stop.getClientRects().length > 0 && getComputedStyle(stop).visibility !== 'hidden',
    );
    const at = document.activeElement as HTMLElement | null;
    return { stop: at ? all.indexOf(at) : -1, name: (at?.textContent ?? '').trim().slice(0, 40), y: Math.round(window.scrollY) };
  }, STOPS);
  return { before, focused, after };
}

/** The keyboard went on from the click, and the page did not go back up for it. */
function expectWentOn({ before, focused, after }: Awaited<ReturnType<typeof clickThenTab>>): void {
  expect(before['a control'], `the place clicked, a <${before.hit}>, is a control`).toBe(false);
  expect(before.stop, 'a stop after the place clicked').toBeGreaterThanOrEqual(0);
  expect(
    { stop: after.stop, name: after.name },
    `after a click on a <${before.hit}> the focus was on <${focused}>; Tab should go on to the next stop after the click`,
  ).toEqual({ stop: before.stop, name: before.name });
  // A stop that was on screen needs no scrolling; one below the screen may bring the page down, never up.
  if (before['on screen']) expect(Math.abs(after.y - before.y), `px the page moved (it stood at ${before.y})`).toBeLessThanOrEqual(1);
  else expect(after.y, 'the page has not gone back up').toBeGreaterThanOrEqual(before.y);
}

/** A place in the middle of a credit's words on the credits page, with the credit brought to the middle of the screen. */
async function creditWords(page: Page): Promise<{ x: number; y: number }> {
  const lines = page.locator('[data-credit-line]');
  await expect(lines.first()).toBeVisible();
  const line = lines.nth(Math.floor((await lines.count()) / 2));
  return line.evaluate((element) => {
    element.scrollIntoView({ block: 'center' });
    const box = element.getClientRects()[0]!;
    return { x: box.left + Math.min(box.width / 2, 24), y: box.top + box.height / 2 };
  });
}

/**
 * Runs in the page. Measures the contrast of the text of the main parts of the
 * screen against what is painted behind them, and returns those below WCAG AA
 * (4.5:1, or 3:1 for large text).
 */
function contrastFailures(): string[] {
  const selectors = [
    '.kit-header__name a',
    '.kit-theme__choice',
    '.kit-sections__choice',
    '.kit-sections__count',
    '.kit-searchbar .kit-button',
    '.kit-group__button',
    '.kit-filter legend',
    '.kit-filter__hint',
    '.kit-chip:not(:disabled)',
    '.kit-chip:not(:disabled) .kit-chip__count',
    '.kit-filter--toggle label',
    '.kit-range__ends span',
    '.kit-results__count strong',
    '.kit-results__count span',
    '.kit-results .kit-button',
    '.kit-results__sort',
    '.kit-results__sort select',
    '.kit-card__type',
    '.kit-card__cost',
    '.kit-card__title a',
    '.kit-card__text',
    '.kit-card__traits li',
    '.kit-card__stat',
    '.kit-footer__notice',
    '.kit-footer a',
  ];
  type Rgba = [number, number, number, number];
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1;
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  // Any CSS colour, as the browser paints it.
  const parse = (color: string): Rgba => {
    context.clearRect(0, 0, 1, 1);
    context.fillStyle = color;
    context.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data;
    return [r!, g!, b!, a! / 255];
  };
  const over = (top: Rgba, under: Rgba): Rgba => {
    const a = top[3] + under[3] * (1 - top[3]);
    if (a === 0) return [0, 0, 0, 0];
    const mix = (i: 0 | 1 | 2) => (top[i] * top[3] + under[i] * under[3] * (1 - top[3])) / a;
    return [mix(0), mix(1), mix(2), a];
  };
  const luminance = ([r, g, b]: Rgba) => {
    const channel = (value: number) => {
      const s = value / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
  };
  const background = (element: Element): Rgba => {
    let color: Rgba = [0, 0, 0, 0];
    for (let node: Element | null = element; node && color[3] < 1; node = node.parentElement) {
      color = over(color, parse(getComputedStyle(node).backgroundColor));
    }
    return over(color, [255, 255, 255, 1]);
  };

  const failures: string[] = [];
  for (const selector of selectors) {
    const seen = new Set<string>();
    for (const element of document.querySelectorAll(selector)) {
      const style = getComputedStyle(element);
      const behind = background(element);
      const text = over(parse(style.color), behind);
      const [light, dark] = [luminance(text), luminance(behind)].sort((a, b) => b - a) as [number, number];
      const ratio = (light + 0.05) / (dark + 0.05);
      const size = parseFloat(style.fontSize);
      const large = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700);
      const key = `${style.color} on ${behind.slice(0, 3).map(Math.round).join(',')}`;
      if (ratio < (large ? 3 : 4.5) && !seen.has(key)) {
        seen.add(key);
        failures.push(`${selector}: ${ratio.toFixed(2)}:1 (${key})`);
      }
    }
  }
  return failures;
}
