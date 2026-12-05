/**
 * The game and the boxes a visitor chose, kept in the browser for the next visit, and the button that
 * leads back to Everdell with the base game: in a real browser on the production build, on both test
 * screens. src/game/kept.ts has the rules, and src/game/kept.test.ts holds each of them without a browser.
 *
 * No test here says in which order a list stands.
 */
import type { Locator, Page } from '@playwright/test';
import { FIRST_VISIT, START, withChoice } from '../src/game/kept.ts';
import { placeHref } from '../src/kit/core/url.ts';
import { EMPTY_VIEW } from '../src/kit/core/view.ts';
import { ANALYTICS, basePath, cardById, cardPath, cards, expect, game, openFilters, openGrid, resultCount } from './fixtures.ts';
import { keepAtHome, test, text } from './home.ts';

const GAME_KEY = `kit:${basePath}:game`;
const BOXES_KEY = `kit:${basePath}:boxes`;
/** What the browser has kept: the game, and its boxes as the site writes them. */
const kept = (page: Page) => page.evaluate((keys) => keys.map((key) => localStorage.getItem(key)), [GAME_KEY, BOXES_KEY]);

const RESET = 'Reset to Everdell · Base game';
const reset = (page: Page) => page.locator('[data-reset]');
const tile = (page: Page, id: string) => page.locator(`.es-switch__game[data-game="${id}"]`);
const chip = (page: Page, filter: string, value: string) => page.locator(`[data-filter="${filter}"] [data-value="${value}"]`);
const dialog = (page: Page) => page.locator('dialog.kit-dialog');
const shownIds = (page: Page) => page.locator('.kit-grid__item').evaluateAll((items) => items.map((item) => (item as HTMLElement).dataset.cardId ?? ''));
/** How many entries a game has, in these boxes or in all of them. */
const held = (id: string, ...boxes: string[]) => cards.filter((card) => card.game === id && (boxes.length === 0 || boxes.includes(String(card.box)))).length;
const address = (query: string) => new RegExp(`${basePath}${query.replace(/[?+.]/g, '\\$&')}$`);
/** A press on something a test has not pressed before: there is one of it. */
async function press(target: Locator): Promise<void> {
  await expect(target).toHaveCount(1);
  await target.click();
}

/** Everdell with the base game, and the three games together, as an address says them. */
const START_QUERY = placeHref(game, { name: 'grid' }, withChoice(EMPTY_VIEW, START)).slice(basePath.length);
const ALL_THREE = placeHref(game, { name: 'grid' }, withChoice(EMPTY_VIEW, { game: null, boxes: [] })).slice(basePath.length);
/** What a browser that has kept nothing is shown at the site's own address (`FIRST_VISIT` in kept.ts). */
const FIRST_QUERY = FIRST_VISIT ? placeHref(game, { name: 'grid' }, withChoice(EMPTY_VIEW, FIRST_VISIT)).slice(basePath.length) : '';
const FIRST_COUNT = FIRST_VISIT ? held(FIRST_VISIT.game, ...FIRST_VISIT.boxes) : cards.length;
/** An order that is not the first, and that every game's list offers. */
const OTHER_ORDER = game.sorts.map((sort) => sort.id).filter((id) => id !== game.sorts[0]!.id && id !== 'points')[0]!;

/** A browser that kept this choice at an earlier visit. The page is left on the credits, which have no list. */
async function keptBefore(page: Page, id: string, boxes: string | null): Promise<void> {
  await page.goto(`${basePath}credits/`);
  await expect(page.locator('[data-credits]')).toBeVisible();
  await page.evaluate(
    ([gameKey, boxesKey, gameId, list]) => {
      localStorage.setItem(gameKey!, gameId!);
      if (list === null) localStorage.removeItem(boxesKey!);
      else localStorage.setItem(boxesKey!, list!);
    },
    [GAME_KEY, BOXES_KEY, id, boxes] as const,
  );
}

test('the addresses of this file are the ones the site writes', () => {
  expect(START_QUERY).toBe('?game=everdell&box=base');
  expect(ALL_THREE).toBe('?game=everdell,duo,emerland');
  expect(held('everdell', 'base')).toBe(79);
});

test.describe('what a visitor is shown on arrival', () => {
  test('a browser that has kept nothing is shown what a first visit shows, keeps nothing by arriving, and has Everdell with the base game one press away', async ({ page }) => {
    await openGrid(page);
    await expect(page).toHaveURL(address(FIRST_QUERY));
    expect(await resultCount(page)).toBe(FIRST_COUNT);
    expect(await kept(page)).toEqual([null, null]);
    // The same at an address that asks something and names no game.
    await page.goto(`${basePath}?kind=forest`);
    const forest = withChoice({ ...EMPTY_VIEW, chips: { kind: ['forest'] } }, FIRST_VISIT ?? { game: null, boxes: [] });
    await expect(page).toHaveURL(address(FIRST_VISIT ? placeHref(game, { name: 'grid' }, forest).slice(basePath.length) : '?kind=forest'));
    expect(await kept(page)).toEqual([null, null]);

    await openGrid(page);
    await expect(reset(page)).toBeVisible();
    if (FIRST_QUERY !== START_QUERY) {
      await press(reset(page));
      await expect(page).toHaveURL(address(START_QUERY));
    }
    await expect.poll(() => resultCount(page)).toBe(held('everdell', 'base'));
    await expect(tile(page, 'everdell')).toHaveAttribute('aria-current', 'true');
    for (const id of await shownIds(page)) expect(cardById(id).box).toBe('base');
  });

  test('the switch keeps the game: the site\'s own address leads to it at the next visit, in this tab and in another', async ({ page }) => {
    await openGrid(page);
    await press(tile(page, 'duo'));
    await expect(page).toHaveURL(address('?game=duo'));
    await expect.poll(() => resultCount(page)).toBe(held('duo'));
    expect(await kept(page)).toEqual(['duo', null]);

    await page.goto(basePath);
    await expect(page).toHaveURL(address('?game=duo'));
    await expect.poll(() => resultCount(page)).toBe(held('duo'));
    await page.reload();
    await expect(page).toHaveURL(address('?game=duo'));
    await expect.poll(() => resultCount(page)).toBe(held('duo'));

    const other = await page.context().newPage();
    await other.goto(basePath);
    await expect(other).toHaveURL(address('?game=duo'));
    await expect.poll(() => resultCount(other)).toBe(held('duo'));
    await other.close();

    // The tile of a game is the game with every box, also from a list of some of its boxes.
    await page.goto(`${basePath}${START_QUERY}`);
    await expect.poll(() => resultCount(page)).toBe(held('everdell', 'base'));
    await press(tile(page, 'everdell'));
    await expect(page).toHaveURL(address('?game=everdell'));
    await expect.poll(() => resultCount(page)).toBe(held('everdell'));
    expect(await kept(page)).toEqual(['everdell', null]);
  });

  test('a box pressed in the filter panel is kept with its game, and every box again once the last one is taken away', async ({ page }) => {
    await openGrid(page, '?game=everdell');
    expect(await kept(page), 'arriving by an address keeps nothing').toEqual([null, null]);
    await openFilters(page);
    await press(chip(page, 'box', 'pearlbrook'));
    await expect(page).toHaveURL(address('?game=everdell&box=pearlbrook'));
    await expect.poll(() => kept(page)).toEqual(['everdell', 'pearlbrook']);
    await press(chip(page, 'box', 'base'));
    await expect(page).toHaveURL(address('?game=everdell&box=base,pearlbrook'));
    await expect.poll(() => kept(page)).toEqual(['everdell', 'base,pearlbrook']);

    const other = await page.context().newPage();
    await other.goto(basePath);
    await expect(other).toHaveURL(address('?game=everdell&box=base,pearlbrook'));
    await expect.poll(() => resultCount(other)).toBe(held('everdell', 'base', 'pearlbrook'));
    await other.close();

    await chip(page, 'box', 'base').click();
    await chip(page, 'box', 'pearlbrook').click();
    await expect(page).toHaveURL(address('?game=everdell'));
    await expect.poll(() => kept(page)).toEqual(['everdell', null]);
  });

  test('a link in an entry\'s details keeps nothing, also where it leads from some boxes to every box and changes nothing else; a box pressed on the list it leads to is kept', async ({ page }) => {
    // Over a list of what works with critters, the link "Critters" in an entry's details names the game,
    // that list and no box. The address changes as it does when the box is taken away in the filter panel.
    const critters = (...boxes: string[]) => cards.filter((card) => card.game === 'everdell' && (boxes.length === 0 || boxes.includes(String(card.box))) && ((card.with as string[] | undefined) ?? []).includes('kind-critter')).length;
    await keptBefore(page, 'everdell', 'base');
    await openGrid(page, '?with=kind-critter');
    await expect(page).toHaveURL(address(`${START_QUERY}&with=kind-critter`));
    expect(await resultCount(page)).toBe(critters('base'));
    expect(critters()).toBeGreaterThan(critters('base'));

    await press(page.locator('.kit-grid__item').first().locator('.kit-card'));
    await expect(dialog(page)).toBeVisible();
    await press(dialog(page).locator('[data-links="names"] [data-link="kind-critter"]'));
    await expect(page).toHaveURL(address('?game=everdell&with=kind-critter'));
    await expect(dialog(page)).toHaveCount(0);
    await expect.poll(() => resultCount(page)).toBe(critters());
    expect(await kept(page), 'the link is no press on a box').toEqual(['everdell', 'base']);

    const other = await page.context().newPage();
    await other.goto(basePath);
    await expect(other).toHaveURL(address(START_QUERY));
    await expect.poll(() => resultCount(other)).toBe(held('everdell', 'base'));
    await other.close();

    // On the list itself a box is pressed in the panel, with "works with" on as without it.
    await openFilters(page);
    await press(chip(page, 'box', 'pearlbrook'));
    await expect(page).toHaveURL(address('?game=everdell&box=pearlbrook&with=kind-critter'));
    await expect.poll(() => kept(page)).toEqual(['everdell', 'pearlbrook']);
  });

  test('a search, another filter and the order of the list are in the address alone: the next visit has none of them', async ({ page }) => {
    await keptBefore(page, 'everdell', 'base');
    await openGrid(page);
    await openFilters(page);
    await press(chip(page, 'kind', 'critter'));
    await page.fill('#kit-search', 'farm');
    await page.locator('.kit-results__sort select').selectOption(OTHER_ORDER);
    await expect(page).toHaveURL(address(`?find=farm&game=everdell&box=base&kind=critter&sort=${OTHER_ORDER}`));
    expect(await kept(page)).toEqual(['everdell', 'base']);

    await page.goto(basePath);
    await expect(page).toHaveURL(address(START_QUERY));
    await expect(page.locator('#kit-search')).toHaveValue('');
    await expect.poll(() => resultCount(page)).toBe(held('everdell', 'base'));
  });

  test('what the storage holds and the site does not know is not used: a game it has not, a box of another game', async ({ page }) => {
    await keptBefore(page, 'farshore', 'base');
    await openGrid(page);
    await expect(page).toHaveURL(address(FIRST_QUERY));
    expect(await resultCount(page)).toBe(FIRST_COUNT);

    await keptBefore(page, 'duo', 'base,nonsense');
    await openGrid(page);
    await expect(page).toHaveURL(address('?game=duo'));

    // The boxes are written in the order of the filter, whatever order the storage has them in.
    await keptBefore(page, 'everdell', 'pearlbrook,duo,,base');
    await openGrid(page);
    await expect(page).toHaveURL(address('?game=everdell&box=base,pearlbrook'));

    // A game with no word of its boxes is the game with every box.
    await keptBefore(page, 'everdell', null);
    await openGrid(page);
    await expect(page).toHaveURL(address('?game=everdell'));
    expect(await resultCount(page)).toBe(held('everdell'));
  });
});

test.describe('"Reset to Everdell · Base game"', () => {
  test('is on the page with every list, outside the filter panel, and leads to Everdell with the base game: no search, no other filter, the first order, and that is what is kept', async ({ page }, testInfo) => {
    for (const query of ['', '?game=everdell', '?game=duo&kind=critter', '?game=emerland', ALL_THREE, `?game=everdell&find=${encodeURIComponent(String(game.e2e.nonsense))}`]) {
      await page.goto(`${basePath}${query}`);
      await expect(page.locator('#cards')).toBeVisible();
      const button = reset(page);
      await expect(button, query).toHaveCount(1);
      await expect(button, query).toBeVisible();
      await expect(button, query).toHaveText(RESET);
      await expect(button, query).toHaveAccessibleName(RESET);
      expect(await button.evaluate((element) => element.tagName), query).toBe('BUTTON');
      await expect(page.locator('#kit-filters [data-reset]'), query).toHaveCount(0);
      // On a phone the panel is closed, and the button is there all the same.
      if (testInfo.project.name === 'phone') await expect(page.locator('.kit-searchbar__filters'), query).toHaveAttribute('aria-expanded', 'false');
    }

    await openGrid(page, '?game=duo&kind=critter');
    await page.fill('#kit-search', 'the');
    await page.locator('.kit-results__sort select').selectOption(OTHER_ORDER);
    await expect(page).toHaveURL(address(`?find=the&game=duo&kind=critter&sort=${OTHER_ORDER}`));
    expect(await kept(page)).toEqual([null, null]);
    await press(reset(page));
    await expect(page).toHaveURL(address(START_QUERY));
    await expect.poll(() => resultCount(page)).toBe(held('everdell', 'base'));
    await expect(page.locator('#kit-search')).toHaveValue('');
    await expect(page.locator('.kit-results__sort select')).toHaveValue(game.sorts[0]!.id);
    await expect(tile(page, 'everdell')).toHaveAttribute('aria-current', 'true');
    expect(await kept(page)).toEqual(['everdell', 'base']);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    // In the panel the base game is the one box that is on.
    await openFilters(page);
    await expect(chip(page, 'box', 'base')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-filter="box"] .kit-chip[aria-pressed="true"]')).toHaveCount(1);
    // (The kit's own chips for the game are in the panel as well, and are not drawn: theme.css.)
    await expect(page.locator('#kit-filters .kit-filter:not([data-filter="game"]) .kit-chip[aria-pressed="true"]')).toHaveCount(1);

    // From then on the site's own address leads there, and after another choice the button sets it back.
    await page.goto(basePath);
    await expect(page).toHaveURL(address(START_QUERY));
    await press(tile(page, 'emerland'));
    await expect.poll(() => kept(page)).toEqual(['emerland', null]);
    await reset(page).click();
    await expect(page).toHaveURL(address(START_QUERY));
    expect(await kept(page)).toEqual(['everdell', 'base']);
  });

  test('while its list is on screen it stands where it stood, says so to a screen reader, keeps the focus, and a press does nothing', async ({ page }) => {
    await openGrid(page, `${START_QUERY}&kind=critter`);
    await page.evaluate(() => document.fonts.ready);
    const button = reset(page);
    const places = async () => ({ button: await button.boundingBox(), search: await page.locator('.kit-searchbar').boundingBox() });
    const before = await places();
    expect(await button.getAttribute('aria-disabled')).toBeNull();
    await expect(button).toHaveAccessibleDescription('');

    await press(button);
    await expect(page).toHaveURL(address(START_QUERY));
    await expect(button).toHaveAttribute('aria-disabled', 'true');
    await expect(button).toBeVisible();
    await expect(button).toBeFocused();
    await expect(button).toHaveAccessibleName(RESET);
    await expect(button).toHaveAccessibleDescription(text('es.reset.here'));
    // Not the `disabled` of a button, which would take it out of the keyboard's path.
    expect(await button.evaluate((element) => (element as HTMLButtonElement).disabled)).toBe(false);
    expect(await places(), 'the button and the search bar under it are where they were').toEqual(before);

    // A press now changes nothing: by the keyboard, and at its middle.
    const steps = await page.evaluate(() => history.length);
    await page.keyboard.press('Enter');
    await page.keyboard.press('Space');
    const box = (await button.boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await expect(page).toHaveURL(address(START_QUERY));
    expect(await page.evaluate(() => history.length)).toBe(steps);
    await expect(button).toBeFocused();
    expect(await resultCount(page)).toBe(held('everdell', 'base'));

    // Once something else is asked, there is something to set back.
    await page.fill('#kit-search', 'farm');
    await expect(page).toHaveURL(address(`?find=farm&game=everdell&box=base`));
    expect(await button.getAttribute('aria-disabled')).toBeNull();
    await expect(button).toHaveAccessibleDescription('');
    expect(await places()).toEqual(before);
  });

  test('the keyboard comes to it after the games and before "works with", and Enter presses it', async ({ page }) => {
    await openGrid(page, '?game=duo');
    await tile(page, 'emerland').focus();
    await page.keyboard.press('Tab');
    await expect(reset(page)).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.locator('.es-with select')).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(reset(page)).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(address(START_QUERY));
    await expect(reset(page)).toBeFocused();
    await expect(reset(page)).toHaveAttribute('aria-disabled', 'true');
    // The keyboard goes on from where it was.
    await page.keyboard.press('Tab');
    await expect(page.locator('.es-with select')).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Shift+Tab');
    await expect(tile(page, 'emerland')).toBeFocused();
  });

  test('at 320, 390, 768, 1000, 1280 and 1920 px it is whole and so is the Filters button: a press at the middle of each meets it, its words are on one line, it is 44 px high under a finger, and it lies on no other control', async ({ page }, testInfo) => {
    const above = ['.kit-header__name a', '.kit-theme', '.es-switch__game', '.es-switch__hint', '.es-with select', '.es-with__showing', '.es-missing summary', '.es-info__button', '.kit-searchbar'];
    for (const width of [320, 390, 768, 1000, 1280, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      for (const query of ['', START_QUERY, '?game=everdell&with=base-farm', '?game=emerland']) {
        const where = `${width} px, ${query || 'the plain address'}`;
        await openGrid(page, query);
        await page.evaluate(() => document.fonts.ready);
        const seen = await page.evaluate((selectors) => {
          const box = (element: Element) => {
            const { left, top, right, bottom } = element.getBoundingClientRect();
            return { left, top, right, bottom };
          };
          const shown = (selector: string) => [...document.querySelectorAll(selector)].filter((element) => element.getClientRects().length > 0);
          const whole = (selector: string) => {
            const element = shown(selector)[0]!;
            const at = box(element);
            const hit = document.elementFromPoint((at.left + at.right) / 2, (at.top + at.bottom) / 2);
            return { ...at, hit: hit !== null && element.contains(hit), cut: element.scrollWidth > element.clientWidth };
          };
          return {
            // The width of the page: the window's, less the strip a window keeps for its scrollbar.
            wide: document.documentElement.getBoundingClientRect().width,
            page: document.documentElement.scrollWidth,
            finger: matchMedia('(pointer: coarse)').matches,
            reset: whole('[data-reset]'),
            filters: whole('.kit-searchbar__filters'),
            others: selectors.flatMap((selector) => shown(selector).map((element) => ({ selector, ...box(element) }))),
          };
        }, above);
        expect(seen.page, `${where}: nothing is wider than the page`).toBeLessThanOrEqual(Math.ceil(seen.wide));
        for (const [name, control] of [['"Reset"', seen.reset], ['the Filters button', seen.filters]] as const) {
          expect(control.left, `${where}: ${name} begins on the screen`).toBeGreaterThanOrEqual(0);
          expect(control.right, `${where}: ${name} ends on the screen`).toBeLessThanOrEqual(seen.wide);
          expect(control.hit, `${where}: a press at the middle of ${name} meets it`).toBe(true);
          expect(control.cut, `${where}: the words of ${name} are whole`).toBe(false);
        }
        // The phone of the tests has a finger at every width it is given, the wide screen a mouse.
        expect(seen.finger, `${where}: a finger`).toBe(testInfo.project.name === 'phone');
        const height = seen.reset.bottom - seen.reset.top;
        // One line of words: 44 px under a finger, and on a narrow screen whatever the pointer; else 40 px.
        expect(height, `${where}: the height of "Reset"`).toBe(width < 760 || seen.finger ? 44 : 40);
        const crossed = seen.others.filter((other) => other.left < seen.reset.right && seen.reset.left < other.right && other.top < seen.reset.bottom && seen.reset.top < other.bottom);
        expect(crossed, `${where}: what "Reset" lies on`).toEqual([]);
        expect(seen.others.length, `${where}: the controls it is compared with`).toBeGreaterThanOrEqual(7);
      }
    }
  });

  test('with the note on what is missing open, the sentence about what "works with" shows stands between the picker and the note, and the keyboard goes down the page: the picker, the sentence\'s link, the note', async ({ page }) => {
    await openGrid(page, '?game=everdell&with=base-farm');
    await page.evaluate(() => document.fonts.ready);
    const note = page.locator('.es-missing');
    const head = note.locator('summary');
    const link = page.locator('.es-with__showing a');
    await press(head);
    await expect(note).toHaveAttribute('open', '');
    for (const width of [390, 480, 768, 1000, 1280, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      const seen = await page.evaluate(async () => {
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
        const box = (selector: string) => {
          const { top, bottom } = document.querySelector(selector)!.getBoundingClientRect();
          return { top: Math.round(top + window.scrollY), bottom: Math.round(bottom + window.scrollY) };
        };
        return { picker: box('.es-with select'), sentence: box('.es-with__showing'), head: box('.es-missing summary'), body: box('.es-missing__body') };
      });
      expect(seen.sentence.top, `${width} px: the sentence begins under the picker`).toBeGreaterThanOrEqual(seen.picker.bottom);
      expect(seen.sentence.bottom, `${width} px: the sentence ends above the head of the note`).toBeLessThanOrEqual(seen.head.top);
      expect(seen.body.top, `${width} px: the note is open under its head`).toBeGreaterThanOrEqual(seen.head.bottom);

      await page.locator('.es-with select').focus();
      await page.keyboard.press('Tab');
      await expect(link, `${width} px`).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(head, `${width} px`).toBeFocused();
    }
  });
});

test.describe('an address that names a game or a box', () => {
  test('shows what it says and keeps nothing: the site\'s own address still leads to what was kept', async ({ page }) => {
    await openGrid(page);
    await press(tile(page, 'duo'));
    await expect.poll(() => kept(page)).toEqual(['duo', null]);
    const critters = cards.filter((card) => card.game === 'everdell' && card.box === 'base' && card.kind === 'critter').length;
    for (const [query, count] of [
      ['?game=emerland', held('emerland')],
      ['?game=everdell&box=pearlbrook', held('everdell', 'pearlbrook')],
      ['?game=everdell&box=base&kind=critter', critters],
    ] as const) {
      await openGrid(page, query);
      await expect(page).toHaveURL(address(query));
      expect(await resultCount(page), query).toBe(count);
      expect(await kept(page), query).toEqual(['duo', null]);
    }
    await page.goto(basePath);
    await expect(page).toHaveURL(address('?game=duo'));
    await expect.poll(() => resultCount(page)).toBe(held('duo'));
  });

  test('says the whole choice: a game alone is the game with every box, a box names its game, and the three games together have an address', async ({ page }) => {
    await keptBefore(page, 'everdell', 'base');
    await openGrid(page, '?game=everdell');
    await expect(page).toHaveURL(address('?game=everdell'));
    expect(await resultCount(page), 'no kept box is added to an address that names the game').toBe(held('everdell'));

    await openGrid(page, '?box=pearlbrook');
    await expect(page).toHaveURL(address('?game=everdell&box=pearlbrook'));
    expect(await resultCount(page)).toBe(held('everdell', 'pearlbrook'));

    await openGrid(page, ALL_THREE);
    await expect(page).toHaveURL(address(ALL_THREE));
    expect(await resultCount(page)).toBe(cards.length);
    await expect(page.locator('[data-all-games]')).toBeVisible();
    for (const id of ['everdell', 'duo', 'emerland']) await expect(tile(page, id)).not.toHaveAttribute('aria-current', 'true');
    await expect(page.locator('.kit-results__clear'), 'the three games alone are nothing to clear').toBeHidden();

    // More than one game is all three.
    await openGrid(page, '?game=duo,emerland');
    await expect(page).toHaveURL(address(ALL_THREE));
    expect(await resultCount(page)).toBe(cards.length);

    // That list stays whole while it is searched, and "Clear all" leads back to it.
    await page.fill('#kit-search', 'harvester');
    await expect(page).toHaveURL(address('?find=harvester&game=everdell,duo,emerland'));
    await expect.poll(async () => (await shownIds(page)).filter((id) => id.endsWith(':harvester')).sort()).toEqual(['base:harvester', 'duo:harvester']);
    await press(page.locator('.kit-results__clear'));
    await expect(page).toHaveURL(address(ALL_THREE));
    await expect.poll(() => resultCount(page)).toBe(cards.length);
    expect(await kept(page)).toEqual(['everdell', 'base']);
  });

  test('an address that names neither is given what is kept, with what it asks', async ({ page }) => {
    await keptBefore(page, 'everdell', 'base');
    await openGrid(page, '?kind=forest');
    await expect(page).toHaveURL(address('?game=everdell&box=base&kind=forest'));
    expect(await resultCount(page)).toBe(cards.filter((card) => card.box === 'base' && card.kind === 'forest').length);

    await openGrid(page, '?find=harvester');
    await expect(page).toHaveURL(address('?find=harvester&game=everdell&box=base'));
    await expect.poll(() => shownIds(page)).toContain('base:harvester');
    for (const id of await shownIds(page)) expect(cardById(id).box, id).toBe('base');

    await openGrid(page, `?sort=${OTHER_ORDER}`);
    await expect(page).toHaveURL(address(`?game=everdell&box=base&sort=${OTHER_ORDER}`));
    expect(await resultCount(page)).toBe(held('everdell', 'base'));
    expect(await kept(page)).toEqual(['everdell', 'base']);
  });

  test('"Clear all" and the site\'s name in the header keep the game and its boxes; with those alone there is nothing to clear', async ({ page }) => {
    await openGrid(page, START_QUERY);
    const clear = page.locator('.kit-results__clear');
    await expect(clear).toBeHidden();
    await openFilters(page);
    await press(chip(page, 'kind', 'critter'));
    await expect(page).toHaveURL(address(`${START_QUERY}&kind=critter`));
    await expect(clear).toBeVisible();
    await press(clear);
    await expect(page).toHaveURL(address(START_QUERY));
    await expect.poll(() => resultCount(page)).toBe(held('everdell', 'base'));
    await expect(clear).toBeHidden();
    // The badge on the Filters button counts the box: it is a filter of the panel.
    expect(await page.locator('.kit-badge').evaluate((element) => getComputedStyle(element, '::after').content)).toBe('"1"');

    await page.fill('#kit-search', 'farm');
    await expect(page).toHaveURL(address('?find=farm&game=everdell&box=base'));
    await press(page.locator('.kit-header__name a'));
    await expect(page).toHaveURL(address(START_QUERY));
    await expect(page.locator('#kit-search')).toHaveValue('');
    await expect.poll(() => resultCount(page)).toBe(held('everdell', 'base'));
  });
});

test.describe('an entry opened by its own address', () => {
  test('opens whatever is kept, in a list that holds it: the kept one where it does, else the entry\'s game with every box', async ({ page }) => {
    const close = async () => {
      await dialog(page).locator('.kit-dialog__bar button').first().click();
      await expect(dialog(page)).toHaveCount(0);
    };
    const pearl = cards.find((card) => card.box === 'pearlbrook')!;
    await keptBefore(page, 'everdell', 'base');

    await page.goto(cardPath('base:fool'));
    await expect(dialog(page).locator('.kit-card__title')).toHaveText('Fool');
    await expect(page).toHaveURL(new RegExp(`${cardPath('base:fool')}\\?game=everdell&box=base$`));
    await expect(dialog(page).locator('.kit-dialog__position')).toContainText(`of ${held('everdell', 'base')}`);
    await close();
    await expect(page).toHaveURL(address(START_QUERY));

    // The base game does not hold a card of Pearlbrook: Everdell with every box does.
    await page.goto(cardPath(pearl.id));
    await expect(dialog(page).locator('.kit-card__title')).toHaveText(String(pearl.name));
    await expect(page).toHaveURL(new RegExp(`${cardPath(pearl.id)}\\?game=everdell$`));
    await expect(dialog(page).locator('.kit-dialog__position')).toContainText(`of ${held('everdell')}`);
    await close();
    await expect(page).toHaveURL(address('?game=everdell'));
    await expect.poll(() => resultCount(page)).toBe(held('everdell'));

    // An entry of another game stands in its own.
    await page.goto(cardPath('duo:harvester'));
    await expect(dialog(page).locator('.kit-card__title')).toHaveText('Harvester');
    await expect(page).toHaveURL(new RegExp(`${cardPath('duo:harvester')}\\?game=duo$`));
    await close();
    await expect(page).toHaveURL(address('?game=duo'));
    expect(await kept(page), 'an entry\'s address keeps nothing').toEqual(['everdell', 'base']);
  });
});

test.describe('the steps of a visit', () => {
  test('arriving adds no step; Back and Forward go through the lists the visitor made and keep nothing; a reload shows the same list', async ({ page }) => {
    await keptBefore(page, 'duo', null);
    const steps = await page.evaluate(() => history.length);
    await openGrid(page);
    await expect(page).toHaveURL(address('?game=duo'));
    expect(await page.evaluate(() => history.length), 'the kept game is written into the step of the arrival').toBe(steps + 1);

    await press(tile(page, 'everdell'));
    await expect(page).toHaveURL(address('?game=everdell'));
    await openFilters(page);
    await press(chip(page, 'box', 'base'));
    await expect(page).toHaveURL(address(START_QUERY));
    await press(tile(page, 'emerland'));
    await expect(page).toHaveURL(address('?game=emerland'));
    await expect.poll(() => kept(page)).toEqual(['emerland', null]);

    await page.goBack();
    await expect(page).toHaveURL(address(START_QUERY));
    await expect.poll(() => resultCount(page)).toBe(held('everdell', 'base'));
    await page.goBack();
    await expect(page).toHaveURL(address('?game=everdell'));
    await expect.poll(() => resultCount(page)).toBe(held('everdell'));
    await page.goBack();
    await expect(page).toHaveURL(address('?game=duo'));
    await expect.poll(() => resultCount(page)).toBe(held('duo'));
    await page.goForward();
    await expect(page).toHaveURL(address('?game=everdell'));
    await expect.poll(() => resultCount(page)).toBe(held('everdell'));
    expect(await kept(page), 'Back and Forward show a list and keep nothing').toEqual(['emerland', null]);

    await page.reload();
    await expect(page).toHaveURL(address('?game=everdell'));
    await expect.poll(() => resultCount(page)).toBe(held('everdell'));
    expect(await kept(page)).toEqual(['emerland', null]);
  });

  test('a list whose address names no game is shown again as it is by a reload and by Back: what is kept is for arriving', async ({ page }) => {
    test.skip(FIRST_VISIT !== null, 'with a choice for a first visit, every list a visitor arrives at names its game');
    await openGrid(page);
    await page.fill('#kit-search', 'harvester');
    await expect(page).toHaveURL(address('?find=harvester'));
    await press(tile(page, 'duo'));
    await expect(page).toHaveURL(address('?find=harvester&game=duo'));
    await expect.poll(() => kept(page)).toEqual(['duo', null]);
    await page.goBack();
    await expect(page).toHaveURL(address('?find=harvester'));
    await expect.poll(async () => (await shownIds(page)).filter((id) => id.endsWith(':harvester')).sort()).toEqual(['base:harvester', 'duo:harvester']);
    await page.reload();
    await expect(page).toHaveURL(address('?find=harvester'));
    await expect.poll(async () => (await shownIds(page)).filter((id) => id.endsWith(':harvester')).sort()).toEqual(['base:harvester', 'duo:harvester']);
    await expect(page.locator('[data-all-games]')).toBeVisible();
  });
});

test.describe('a browser that keeps nothing', () => {
  // Two storages that fail in use. A browser in which the storage cannot even be named (reading
  // `localStorage` throws) is not among them: there the kit's script stops before the page is drawn
  // (src/kit/app/theme.ts asks `typeof localStorage` outside its `try`), and no code of the site runs.
  const without: readonly (readonly [string, () => void])[] = [
    [
      'a storage whose every call throws',
      () => {
        for (const call of ['getItem', 'setItem', 'removeItem', 'clear', 'key'] as const) {
          Storage.prototype[call] = () => {
            throw new DOMException('The operation is insecure.', 'SecurityError');
          };
        }
      },
    ],
    [
      'a storage that takes nothing',
      () => {
        Storage.prototype.setItem = () => {
          throw new DOMException('The quota has been exceeded.', 'QuotaExceededError');
        };
      },
    ],
  ];
  for (const [name, breakStorage] of without) {
    test(`${name}: the site works, the switch, a box and "Reset" do what they do, every arrival is a first visit, and the page reports no error`, async ({ browser, baseURL }, testInfo) => {
      const context = await browser.newContext({ baseURL, viewport: testInfo.project.use.viewport, serviceWorkers: 'block' });
      await context.route(ANALYTICS, (route) => route.abort());
      await keepAtHome(context, baseURL);
      await context.addInitScript(breakStorage);
      const page = await context.newPage();
      const said: string[] = [];
      page.on('console', (message) => {
        if (message.type() === 'error') said.push(`console error: ${message.text()}`);
      });
      page.on('pageerror', (error) => said.push(`page error: ${error.message}`));

      await openGrid(page);
      await expect(page).toHaveURL(address(FIRST_QUERY));
      expect(await resultCount(page)).toBe(FIRST_COUNT);
      await press(tile(page, 'duo'));
      await expect(page).toHaveURL(address('?game=duo'));
      await expect.poll(() => resultCount(page)).toBe(held('duo'));
      await press(tile(page, 'everdell'));
      await openFilters(page);
      await press(chip(page, 'box', 'pearlbrook'));
      await expect(page).toHaveURL(address('?game=everdell&box=pearlbrook'));
      await expect.poll(() => resultCount(page)).toBe(held('everdell', 'pearlbrook'));
      await press(reset(page));
      await expect(page).toHaveURL(address(START_QUERY));
      await expect.poll(() => resultCount(page)).toBe(held('everdell', 'base'));
      await expect(reset(page)).toHaveAttribute('aria-disabled', 'true');

      await page.goto(basePath);
      await expect(page.locator('.kit-grid__item').first()).toBeVisible();
      await expect(page).toHaveURL(address(FIRST_QUERY));
      expect(await resultCount(page)).toBe(FIRST_COUNT);
      expect(said).toEqual([]);
      await context.close();
    });
  }
});

test.describe('the count and a list with nothing in it', () => {
  test('the count says how many of all the entries are shown, and a search that finds nothing says where else to look, with "Reset" still there', async ({ page }, testInfo) => {
    const counted = (count: number) => `${text('results.count.other').replace('{count}', String(count))} ${text('results.of').replace('{total}', String(cards.length))}`;
    const line = page.locator('.kit-results__count');
    await openGrid(page, START_QUERY);
    await expect(line).toHaveText(counted(held('everdell', 'base')));
    // On a narrow screen a game and its boxes alone show the number, on the line of the order.
    if (testInfo.project.name === 'phone') await expect(line.locator('span')).toBeHidden();
    else await expect(line.locator('span')).toBeVisible();
    const critters = cards.filter((card) => card.box === 'base' && card.kind === 'critter').length;
    await openGrid(page, `${START_QUERY}&kind=critter`);
    await expect(line).toHaveText(counted(critters));
    await expect(line.locator('span')).toBeVisible();

    await page.fill('#kit-search', String(game.e2e.nonsense));
    const empty = page.locator('[data-empty]');
    await expect(empty).toBeVisible();
    await expect(empty).toContainText(text('empty.hint'));
    expect(text('empty.hint')).toMatch(/another box/);
    await expect(reset(page)).toBeVisible();
    expect(await reset(page).getAttribute('aria-disabled')).toBeNull();
    await press(reset(page));
    await expect(page).toHaveURL(address(START_QUERY));
    await expect(page.locator('#kit-search')).toHaveValue('');
    await expect.poll(() => resultCount(page)).toBe(held('everdell', 'base'));
  });
});
