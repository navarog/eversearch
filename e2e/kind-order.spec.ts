/**
 * The order of the list, in a real browser on the production build, on both test screens.
 *
 * A list stands in groups, one for each kind: critters, constructions, special events, basic events,
 * every other kind, and the forest cards last (asked by the site's owner, 5 Dec 2026). Inside a group the
 * entries stand by name. That is the order of a list no order was chosen for; "previous" and "next" in an
 * opened entry follow it, a search ranks by how well an entry matches, and the order by name is still in
 * the menu and in the address. src/game/order.test.ts holds the same for every game and every box.
 *
 * Every view is opened by its address, with its game in it: what a first visit shows is not this
 * spec's to say. What is expected is worked out here from the data, without the kit's sort.
 */
import type { Page } from '@playwright/test';
import type { AnyCard } from '../src/kit/core/define.ts';
import { ANALYTICS, cardById, cardPath, cards, expect, game, openGrid, resultCount, walkList } from './fixtures.ts';
import { keepAtHome, test, text } from './home.ts';

const BASE = '?game=everdell&box=base';
const names = new Intl.Collator('en', { sensitivity: 'base', numeric: true });
const byName = (list: readonly AnyCard[]) => [...list].sort((a, b) => names.compare(String(a.name), String(b.name)));
const ids = (list: readonly AnyCard[]) => list.map((card) => card.id);
/** The entries of a list in groups: each kind of `kinds` in turn, and a group by name. */
const inGroups = (list: readonly AnyCard[], kinds: readonly string[]) => kinds.map((kind) => byName(list.filter((card) => card.kind === kind)));

const base = cards.filter((card) => card.game === 'everdell' && card.box === 'base');
/** The groups of the base game, in the order asked for. */
const BASE_KINDS = ['critter', 'construction', 'special-event', 'basic-event', 'forest'];
const [critters, constructions, , , forest] = inGroups(base, BASE_KINDS) as [AnyCard[], AnyCard[], AnyCard[], AnyCard[], AnyCard[]];

/**
 * The ids of the whole list as a visitor reads it: row by row from the top, each row from its first
 * card. Only the rows near the screen are in the page, so the list is walked; a card's place is where
 * it stands on the page, not what it says of itself.
 */
async function shownOrder(page: Page): Promise<string[]> {
  const seen = new Map<string, { top: number; left: number; place: number }>();
  await walkList(page, async () => {
    const items = await page.locator('.kit-grid__item').evaluateAll((all) =>
      all.map((item) => {
        const box = item.getBoundingClientRect();
        return { id: (item as HTMLElement).dataset.cardId ?? '', top: Math.round(box.top + window.scrollY), left: Math.round(box.left), place: Number(item.getAttribute('aria-posinset')) };
      }),
    );
    for (const { id, ...at } of items) seen.set(id, at);
  });
  const order = [...seen.entries()].sort(([, a], [, b]) => a.top - b.top || a.left - b.left);
  // What a card says of its place to a screen reader is the place it has on the page.
  expect(order.map(([, at]) => at.place)).toEqual(order.map((_, index) => index + 1));
  expect(order.length).toBe(await resultCount(page));
  return order.map(([id]) => id);
}

const sortMenu = (page: Page) => page.locator('.kit-results__sort select');
const dialog = (page: Page) => page.locator('dialog.kit-dialog');
const position = (index: number, count: number) => text('dialog.position').replace('{index}', String(index)).replace('{count}', String(count));
/** What the address asks for, parameter by parameter: the order they are written in is the kit's to choose. */
const asked = (page: Page) => Object.fromEntries(new URL(page.url()).searchParams);
const IN_BASE = { game: 'everdell', box: 'base' };

test.describe('the list stands in groups', () => {
  test('the base game: critters, constructions, special events, basic events, forest cards, each group by name', async ({ page }) => {
    const groups = inGroups(base, BASE_KINDS);
    expect(groups.every((group) => group.length > 0)).toBe(true);
    expect(groups.flat().length, 'the five kinds are the whole base game').toBe(base.length);
    await openGrid(page, BASE);
    expect(await resultCount(page)).toBe(base.length);
    // No order is chosen: the menu shows the first one, and the address names none.
    await expect(sortMenu(page)).toHaveCount(1);
    await expect(sortMenu(page)).toHaveValue('kind');
    expect(asked(page)).toEqual(IN_BASE);
    expect(await shownOrder(page)).toEqual(ids(groups.flat()));
  });

  test('"previous" and "next" in an opened entry follow the groups', async ({ page }) => {
    const lastCritter = critters.at(-1)!;
    const firstConstruction = constructions[0]!;
    await page.goto(`${cardPath(lastCritter.id)}${BASE}`);
    await expect(dialog(page)).toHaveAttribute('data-card-id', lastCritter.id);
    await expect(dialog(page).locator('.kit-dialog__position')).toHaveText(position(critters.length, base.length));
    const next = dialog(page).locator(`button[aria-label="${text('dialog.next')}"]`);
    const previous = dialog(page).locator(`button[aria-label="${text('dialog.previous')}"]`);
    await expect(next).toHaveCount(1);
    await expect(previous).toHaveCount(1);
    await next.click();
    await expect(dialog(page)).toHaveAttribute('data-card-id', firstConstruction.id);
    await expect(dialog(page).locator('.kit-dialog__position')).toHaveText(position(critters.length + 1, base.length));
    // The address follows: the entry now shown, over the same list.
    expect(new URL(page.url()).pathname).toBe(cardPath(firstConstruction.id));
    expect(asked(page)).toEqual(IN_BASE);
    await previous.click();
    await expect(dialog(page)).toHaveAttribute('data-card-id', lastCritter.id);
    // The ends of the list: the first critter has nothing before it, the last forest card nothing after it.
    await page.goto(`${cardPath(critters[0]!.id)}${BASE}`);
    await expect(dialog(page).locator('.kit-dialog__position')).toHaveText(position(1, base.length));
    await expect(dialog(page).locator(`button[aria-label="${text('dialog.previous')}"]`)).toBeDisabled();
    await page.goto(`${cardPath(forest.at(-1)!.id)}${BASE}`);
    await expect(dialog(page).locator('.kit-dialog__position')).toHaveText(position(base.length, base.length));
    await expect(dialog(page).locator(`button[aria-label="${text('dialog.next')}"]`)).toBeDisabled();
  });

  test('all of Everdell: every other kind after the basic events, the forest cards last', async ({ page }) => {
    const everdell = cards.filter((card) => card.game === 'everdell');
    const declared = game.fields.kind && game.fields.kind.kind === 'oneOf' ? game.fields.kind.values : [];
    const kinds = declared.filter((kind) => everdell.some((card) => card.kind === kind));
    expect(kinds.slice(0, 4)).toEqual(['critter', 'construction', 'special-event', 'basic-event']);
    expect(kinds.at(-1)).toBe('forest');
    expect(kinds.length).toBeGreaterThan(BASE_KINDS.length);
    await openGrid(page, '?game=everdell');
    expect(await shownOrder(page)).toEqual(ids(inGroups(everdell, kinds).flat()));
  });

  test('Everdell Duo: the critters, then the constructions', async ({ page }) => {
    const duo = cards.filter((card) => card.game === 'duo');
    const groups = inGroups(duo, ['critter', 'construction']);
    expect(groups.flat().length).toBe(duo.length);
    await openGrid(page, '?game=duo');
    expect(await shownOrder(page)).toEqual(ids(groups.flat()));
  });

  test('the order is the site\'s, whatever language the browser speaks', async ({ browser, baseURL }, testInfo) => {
    // Slovak has a letter "ch" after "h": by the browser's own rules Chip Sweep would stand after
    // Harvester among the critters, and Chapel after every other construction that begins with C.
    const slovak = new Intl.Collator('sk');
    expect([...critters].sort((a, b) => slovak.compare(String(a.name), String(b.name))).map((card) => card.id)).not.toEqual(ids(critters));
    const context = await browser.newContext({ baseURL, viewport: testInfo.project.use.viewport, serviceWorkers: 'block', locale: 'sk-SK' });
    await context.route(ANALYTICS, (route) => route.abort());
    await keepAtHome(context, baseURL);
    const page = await context.newPage();
    await openGrid(page, BASE);
    expect(await page.evaluate(() => new Intl.Collator().resolvedOptions().locale), 'the browser sorts by Slovak rules when it is left to').toMatch(/^sk/);
    expect(await shownOrder(page)).toEqual(ids(inGroups(base, BASE_KINDS).flat()));
    await context.close();
  });
});

test.describe('the orders of the menu', () => {
  test('the menu begins with the order by kind, which is the one a list has without a choice', async ({ page }) => {
    await openGrid(page, BASE);
    const options = page.locator('.kit-results__sort option');
    expect(await options.evaluateAll((all) => all.map((option) => (option as HTMLOptionElement).value))).toEqual(['kind', 'name', 'box', 'points']);
    expect(await options.allTextContents()).toEqual([text('sort.kind'), text('sort.name'), text('sort.box'), text('sort.points')]);
    await expect(sortMenu(page)).toHaveValue('kind');
    // An address that names the order by kind is the same list.
    await openGrid(page, `${BASE}&sort=kind`);
    await expect(sortMenu(page)).toHaveValue('kind');
    expect(await shownOrder(page)).toEqual(ids(inGroups(base, BASE_KINDS).flat()));
  });

  test('the order by name is in the menu and in the address, and is the names from A to Z', async ({ page }) => {
    await openGrid(page, `${BASE}&sort=name`);
    await expect(sortMenu(page)).toHaveValue('name');
    expect(asked(page)).toEqual({ ...IN_BASE, sort: 'name' });
    expect(await shownOrder(page)).toEqual(ids(byName(base)));
    // The kinds are mixed in it: that is what tells it from the first order.
    expect(byName(base)[0]!.kind).not.toBe('critter');
    // Chosen from the menu, the first order is the plain address of the list again, and the groups are back.
    await sortMenu(page).selectOption('kind');
    await expect.poll(() => asked(page)).toEqual(IN_BASE);
    await expect.poll(async () => (await page.locator('.kit-grid__item').first().getAttribute('data-card-id')) ?? '').toBe(critters[0]!.id);
    await sortMenu(page).selectOption('name');
    await expect.poll(() => asked(page)).toEqual({ ...IN_BASE, sort: 'name' });
    await expect.poll(async () => (await page.locator('.kit-grid__item').first().getAttribute('data-card-id')) ?? '').toBe(byName(base)[0]!.id);
  });

  test('a search ranks by how well an entry matches; the groups are one choice away', async ({ page }) => {
    // A basic event has the word at the start of its name, critters have it later in theirs or in their text.
    await openGrid(page, `${BASE}&find=harvest`);
    await expect(sortMenu(page)).toHaveValue('');
    await expect(sortMenu(page).locator('option').first()).toHaveText(text('sort.relevance'));
    const ranked = await shownOrder(page);
    expect(ranked.length).toBeGreaterThan(1);
    expect(cardById(ranked[0]!).kind).toBe('basic-event');
    expect(ranked.slice(1).map((id) => cardById(id).kind)).toContain('critter');
    // With the order by kind chosen, the same entries stand in their groups.
    await sortMenu(page).selectOption('kind');
    await expect.poll(() => asked(page)).toEqual({ ...IN_BASE, find: 'harvest', sort: 'kind' });
    await expect.poll(async () => cardById((await page.locator('.kit-grid__item').first().getAttribute('data-card-id')) ?? ranked[0]!).kind).toBe('critter');
    const grouped = await shownOrder(page);
    expect(grouped).toEqual(ids(inGroups(ranked.map(cardById), BASE_KINDS).flat()));
    expect(grouped).not.toEqual(ranked);
  });
});
