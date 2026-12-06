/**
 * The printed values that are from card lists made by players, in a real browser on the production
 * build, on both test screens.
 *
 * Such a value is shown only where two lists agree on it (data/players.json, which test/players.test.mjs
 * holds to the rule), and never without its mark, "from players' card lists (two agree)". Under an
 * opened card the mark is the link to what the credits page says of the lists; in a card of the list,
 * which is one link, it is an asterisk with the same words for a screen reader. What is expected here is
 * read from the record, not typed: the page shows the record's values and no other.
 *
 * Every view is opened by its address, with its game in it.
 */
import { readFileSync } from 'node:fs';
import type { Locator, Page } from '@playwright/test';
import { ANALYTICS, basePath, cardById, cardPath, cards, expect, openGrid, resultCount } from './fixtures.ts';
import { keepAtHome, test, text } from './home.ts';

interface Value {
  readonly is: unknown;
  readonly lists: readonly string[];
}
type Values = { readonly id: string } & Readonly<Partial<Record<'colour' | 'points' | 'cost' | 'unique' | 'copies' | 'base', Value>>>;
interface Off {
  readonly why: string;
  readonly which?: readonly { readonly id: string; readonly field?: string }[];
}
const record = JSON.parse(readFileSync(new URL('../data/players.json', import.meta.url), 'utf8')) as {
  cards: Values[];
  lists: { repository: string; by: string; licence: string | null; address: string; notFor?: Record<string, unknown> }[];
  boxes: { box: string; cards: number; values: Record<string, number>; copies?: { sum: number; counted: string } }[];
  off: Off[];
};
const valuesOf = (id: string) => record.cards.find((card) => card.id === id);

const MARK = text('es.players.mark');
const FIELDS = ['colour', 'points', 'cost', 'unique', 'copies', 'base'] as const;
const dialog = (page: Page) => page.locator('dialog.kit-dialog');
const block = (page: Page) => dialog(page).locator('[data-players]');
const section = (page: Page) => page.locator('[data-players-lists]');
const capital = (word: string) => word[0]!.toUpperCase() + word.slice(1);

/** A value of the record as the page says it, worked out here from the texts. */
function said(field: (typeof FIELDS)[number], values: Values): string {
  const value = values[field]!.is;
  if (field === 'colour') return capital(value as string);
  if (field === 'unique') return value ? 'Unique' : 'Common';
  if (field === 'base') return String(cardById(value as string).name);
  if (field === 'cost') {
    const parts = Object.entries(value as Record<string, number>).map(([resource, count]) => text(`frame.${resource}.${count === 1 ? 'one' : 'other'}`).replace('{count}', String(count)));
    return parts.length > 0 ? parts.join(', ') : 'nothing';
  }
  return String(value);
}

/** The rows of the block under an opened card: the name of each value and the value. */
const rows = (page: Page) =>
  block(page)
    .locator('[data-players-value]')
    .evaluateAll((items) => items.map((item) => [(item as HTMLElement).dataset.playersValue, item.querySelector('dt')?.textContent, item.querySelector('dd')?.textContent]));

async function openCard(page: Page, id: string): Promise<void> {
  const card = cardById(id);
  await page.goto(`${cardPath(id)}?game=${card.game}&box=${card.box}`);
  await expect(dialog(page)).toBeVisible();
  await expect(dialog(page).locator('.kit-card__title')).toHaveText(String(card.name));
}

/** Whether the heading stands on the screen. */
const onScreen = (heading: Locator) =>
  heading.evaluate((element) => {
    const box = element.getBoundingClientRect();
    return box.top >= 0 && box.bottom <= window.innerHeight;
  });

/**
 * The parts of a block that reach past its right edge or the window's. A card cuts off what is wider than
 * it, so the width of the page does not tell: each part is measured against the block it stands in.
 */
const outside = (root: Locator) =>
  root.evaluate((element) => {
    const limit = Math.min(element.getBoundingClientRect().right, window.innerWidth) + 1;
    return [...element.querySelectorAll('*')]
      .filter((part) => part.getClientRects().length > 0 && part.getBoundingClientRect().right > limit)
      .map((part) => `${part.tagName.toLowerCase()}: ${Math.round(part.getBoundingClientRect().right)} px, past ${Math.round(limit)} px`);
  });

test.describe('the values from players\' card lists', () => {
  test('an opened card beyond the base game shows the values two lists agree on, under their mark, and no other', async ({ page }) => {
    // One card of each box that has such values: together they have every kind of value.
    const shown = ['pearlbrook:bridge', 'newleaf:ever-wall', 'legends:silver-scale-spring', 'extra-extra:scurrble-champion', 'rugwort:rugwort-the-robber'];
    expect([...new Set(shown.flatMap((id) => FIELDS.filter((field) => valuesOf(id)?.[field] !== undefined)))].sort()).toEqual([...FIELDS].sort());
    for (const id of shown) {
      const values = valuesOf(id)!;
      await openCard(page, id);
      await expect(block(page), id).toHaveCount(1);
      // The mark is the block's heading and its name for a screen reader, in the owner's words.
      await expect(block(page).locator('h3')).toHaveText(MARK);
      await expect(block(page)).toHaveAccessibleName(MARK);
      expect(MARK).toBe("from players' card lists (two agree)");
      const expected = FIELDS.filter((field) => values[field] !== undefined).map((field) => [field, text(`card.players.${field}`), said(field, values)]);
      expect(await rows(page), id).toEqual(expected);
      // The entry still says what the publisher's lists leave out: the value is not the documents'.
      await expect(dialog(page).locator('[data-unknown]')).toBeVisible();
    }
    // The values the documents give stand apart from them, above the mark: a card of Legends has its
    // number in the deck by a rulebook's count there, and no second one under the mark.
    const above = dialog(page).locator('dl.es-facts').first();
    await openCard(page, 'legends:silver-scale-spring');
    await expect(above.locator('dt')).toHaveText([text('card.copies.counted')]);
    expect(await above.evaluate((list) => list.closest('[data-players]') === null)).toBe(true);
  });

  test('the mark under an opened card is a link to the credits page: by keyboard, high enough for a finger, and it leads to the paragraph', async ({ page }, testInfo) => {
    await openCard(page, 'pearlbrook:bridge');
    const link = block(page).locator('a[data-players-link]');
    await expect(link).toHaveCount(1);
    await expect(link).toHaveAttribute('href', `${basePath}credits/#players-lists`);
    await expect(link).toHaveAccessibleName(MARK);
    const box = (await link.boundingBox())!;
    // 44 px for a finger on the phone; with a mouse the link is as high as the links of an entry are.
    expect(box.height, 'the height of the link').toBeGreaterThanOrEqual(testInfo.project.name === 'phone' ? 44 : 36);
    // The keyboard reaches it from the top of the opened card: the dialog's own buttons come first.
    await dialog(page).locator('button').first().focus();
    let presses = 0;
    while (presses < 8 && !(await link.evaluate((element) => element === document.activeElement))) {
      await page.keyboard.press('Tab');
      presses += 1;
    }
    await expect(link, 'the mark, within eight presses of Tab from the first button of the opened card').toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(new RegExp(`${basePath}credits/#players-lists$`));
    await expect(page.locator('[data-credits]')).toBeVisible();
    // The page stands at the paragraph, and the keyboard is there too: the next Tab is the first list.
    const heading = section(page).locator('h3');
    await expect(heading).toHaveText(text('es.players.title'));
    await expect(heading).toBeFocused();
    await expect.poll(() => onScreen(heading)).toBe(true);
    await page.keyboard.press('Tab');
    await expect(section(page).locator('a').first()).toBeFocused();
    // Back leads to the card that was open.
    await page.goBack();
    await expect(dialog(page).locator('.kit-card__title')).toHaveText('Bridge');
    await expect(block(page)).toBeVisible();
  });

  test('a finger on the mark leads to the paragraph as well, and Back to the card', async ({ page }, testInfo) => {
    await openCard(page, 'newleaf:ever-wall');
    const link = block(page).locator('a[data-players-link]');
    await expect(link).toHaveCount(1);
    if (testInfo.project.name === 'phone') await link.tap();
    else await link.click();
    await expect(page).toHaveURL(new RegExp(`${basePath}credits/#players-lists$`));
    const heading = section(page).locator('h3');
    await expect(heading).toBeFocused();
    await expect.poll(() => onScreen(heading)).toBe(true);
    await page.goBack();
    await expect(dialog(page).locator('.kit-card__title')).toHaveText('Ever Wall');
  });

  test('on a first visit, by a card\'s plain address, the mark is there, is hit at its middle and leads to the paragraph', async ({ page }, testInfo) => {
    // A browser that has kept nothing, and an address that names no game: the site gives it the card's
    // game, and the card is opened over that list.
    const id = 'extra-extra:scurrble-champion';
    await page.goto(cardPath(id));
    await expect(dialog(page).locator('.kit-card__title')).toHaveText(String(cardById(id).name));
    await expect(page).toHaveURL(/[?&]game=everdell(&|$)/);
    const link = block(page).locator('a[data-players-link]');
    await expect(link).toHaveCount(1);
    await link.scrollIntoViewIfNeeded();
    const hit = await link.evaluate((element) => {
      const box = element.getBoundingClientRect();
      const at = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
      return at !== null && element.contains(at);
    });
    expect(hit, 'nothing lies over the middle of the mark').toBe(true);
    if (testInfo.project.name === 'phone') await link.tap();
    else await link.click();
    await expect(page).toHaveURL(new RegExp(`${basePath}credits/#players-lists$`));
    const heading = section(page).locator('h3');
    await expect(heading).toBeFocused();
    await expect.poll(() => onScreen(heading)).toBe(true);
  });

  test('the address that names the paragraph shows it on arrival, once: a reload leaves the page where the visitor had it', async ({ page }) => {
    await page.goto(`${basePath}credits/#players-lists`);
    const heading = section(page).locator('h3');
    await expect(heading).toBeFocused();
    await expect.poll(() => onScreen(heading)).toBe(true);
    // The visitor goes back up the page and reloads: the kit puts the page where it was, and the
    // paragraph does not take it again. The step that would take it waits for the fonts and a frame.
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.reload();
    await expect(heading).toBeVisible();
    await page.evaluate(async () => {
      await document.fonts.ready;
      for (let frames = 0; frames < 12; frames += 1) await new Promise((resolve) => requestAnimationFrame(resolve));
    });
    expect(await page.evaluate(() => window.scrollY), 'the top of the page, as it was left').toBeLessThanOrEqual(1);
    await expect(heading).not.toBeFocused();
  });

  test('in the list a value from the lists has the mark as an asterisk, with its words for a screen reader and under the pointer', async ({ page }) => {
    await openGrid(page, '?game=everdell&box=pearlbrook&kind=critter,construction');
    const own = cards.filter((card) => card.box === 'pearlbrook' && (card.kind === 'critter' || card.kind === 'construction'));
    expect(await resultCount(page)).toBe(own.length);
    // The cards near the screen are in the page: each of them is looked at, and they are the box's.
    await expect(page.locator('.kit-grid__item').nth(1)).toBeVisible();
    const inPage = await page.locator('.kit-grid__item').evaluateAll((items) => items.map((item) => (item as HTMLElement).dataset.cardId!));
    expect(own.map((card) => card.id)).toEqual(expect.arrayContaining(inPage));
    for (const id of inPage) {
      const card = cardById(id);
      const values = valuesOf(card.id)!;
      const item = page.locator(`.kit-grid__item[data-card-id="${card.id}"]`);
      const colour = item.locator('.es-colour');
      await expect(colour, card.id).toHaveText(`${capital(values.colour!.is as string)}*, ${MARK}`);
      await expect(colour.locator('[data-players-mark]')).toHaveAttribute('title', MARK);
      const points = item.locator('.kit-card__stat');
      await expect(points).toHaveAccessibleName(`${text('card.points')}: ${values.points!.is}, ${MARK}`);
      await expect(points.locator('[data-players-mark]')).toHaveText('*');
    }
    // A list of the base game has no such mark: its values are read off the printed cards.
    await openGrid(page, '?game=everdell&box=base');
    await expect(page.locator('.kit-grid__item').first()).toBeVisible();
    await expect(page.locator('[data-players-mark]')).toHaveCount(0);
  });

  test('what stays off is on no card: a value of one list, a value that needs the typed-out rulebook, a value the lists differ on, and what the owner ruled off', async ({ page }) => {
    const off = (why: RegExp) => record.off.find((group) => why.test(group.why))!.which!;
    const places = [...off(/typed out/), ...off(/differ/), ...off(/ruled off/)];
    expect(places.map((place) => `${place.id} ${place.field ?? 'whole'}`).sort()).toEqual(
      [
        'legends:bridge-of-the-sky points',
        'legends:darkdeep-prison whole',
        'legends:everflame-tomb pairing',
        'legends:jor-goldwing pairing',
        'newleaf:ever-wall pairing',
        'newleaf:inventor pairing',
        'promo:kids copies',
        'promo:kindergarten copies',
        'rugwort:rugwort-the-robber colour',
      ].sort(),
    );
    const ROW = { pairing: 'base', rarity: 'unique' } as Record<string, string>;
    for (const place of places) {
      await openCard(page, place.id);
      if (valuesOf(place.id) === undefined) await expect(block(page), `${place.id}: nothing of it is shown`).toHaveCount(0);
      else await expect(block(page).locator(`[data-players-value="${ROW[place.field!] ?? place.field}"]`), `${place.id}: ${place.field}`).toHaveCount(0);
    }
    // More Legends is in one list alone: none of its ten cards has the mark, Darkdeep Prison among them.
    await expect(dialog(page)).toBeVisible();
    for (const id of ['legends:darkdeep-prison', 'legends:strongroot-castle']) {
      expect(valuesOf(id), id).toBeUndefined();
      await openCard(page, id);
      await expect(block(page)).toHaveCount(0);
      await expect(dialog(page).locator('[data-players-mark]')).toHaveCount(0);
    }
    // A card of the base game and an entry that is no critter and no construction have none either.
    for (const id of ['base:farm', 'special-event:a-brilliant-marketing-plan']) {
      await page.goto(`${cardPath(id)}?game=everdell`);
      await expect(dialog(page)).toBeVisible();
      await expect(block(page), id).toHaveCount(0);
    }
  });

  test('the credits page says what the values are, names the four lists with their licences, and what is shown of each box', async ({ page }) => {
    await page.goto(`${basePath}credits/#players-lists`);
    await expect(section(page)).toBeVisible();
    await expect(section(page).locator('h3')).toHaveText("Values from players' card lists");
    const boxes = record.boxes.map((box) => text(`value.box.${box.box}`));
    expect(boxes).toEqual(['Pearlbrook', 'Newleaf', 'Legends and More Legends', 'Extra! Extra!', 'Rugwort']);
    await expect(section(page).locator('[data-players-about]')).toHaveText(text('es.players.about').replace('{boxes}', boxes.join(', ')).replace('{mark}', MARK));
    await expect(section(page).locator('[data-players-about]')).toContainText('a value is shown only where two lists that do not copy one another say the same');
    await expect(section(page).locator('[data-players-taken]')).toHaveText('No text and no code was taken from them.');
    // The four lists, each by the name of its repository, which is its link, and with its licence.
    const lists = await section(page)
      .locator('[data-players-list]')
      .evaluateAll((items) =>
        items.map((item) => {
          const link = item.querySelector('a')!;
          return { name: link.textContent, href: link.getAttribute('href'), rel: link.getAttribute('rel'), links: item.querySelectorAll('a').length, licence: item.querySelector('[data-players-licence]')?.textContent };
        }),
      );
    expect(lists).toEqual(
      record.lists.map((list) => ({ name: list.repository, href: `https://github.com/${list.repository}`, rel: 'noreferrer', links: 1, licence: list.licence ? `Licence: ${list.licence}.` : 'No licence stated.' })),
    );
    expect(lists.map((list) => list.licence)).toEqual(['Licence: GPL-3.0.', 'Licence: MIT.', 'Licence: MIT.', 'No licence stated.']);
    for (const list of record.lists) {
      const row = section(page).locator(`[data-players-list="${list.repository}"]`);
      await expect(row).toContainText(`by ${list.by}.`);
      if (list.notFor) await expect(row).toContainText(`Not counted for: ${Object.keys(list.notFor).map((field) => text(`es.players.field.${field}`)).join(', ')}.`);
      else await expect(row).not.toContainText('Not counted for');
    }
    // What is shown of each box, in the record's numbers; where the number of cards in the deck is
    // shown, the box's cards add up to the rulebook's count, and the page says so for that box alone.
    for (const box of record.boxes) {
      const row = section(page).locator(`[data-players-box="${box.box}"]`);
      for (const field of FIELDS.filter((name) => box.values[name] !== undefined)) await expect(row).toContainText(`${text(`es.players.field.${field}`)} for ${box.values[field]}`);
      const adds = row.locator('[data-players-adds]');
      if (box.copies) {
        expect(box.values.copies, `${box.box}: every card of the box has its number`).toBe(cards.filter((card) => card.box === box.box && (card.kind === 'critter' || card.kind === 'construction')).length);
        await expect(adds).toContainText(`add up to ${box.copies.sum}, as many cards as the publisher's rulebook counts for the box (${box.copies.counted}).`);
      } else await expect(adds).toHaveCount(0);
    }
    expect(record.boxes.filter((box) => box.copies).map((box) => [box.box, box.copies!.sum])).toEqual([
      ['pearlbrook', 20],
      ['newleaf', 59],
      ['extra-extra', 15],
    ]);
    // It stands under the publisher's documents and above what goes together, and only on the credits page.
    const order = await page.evaluate(() => ['[data-credits]', '[data-documents]', '[data-players-lists]', '[data-about]'].map((selector) => document.querySelector(selector)!.getBoundingClientRect().top));
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(await section(page).evaluate((element) => element.hasAttribute('data-on'))).toBe(true);
    await openGrid(page, '?game=everdell&box=pearlbrook');
    await expect(section(page)).toBeHidden();
    expect(await section(page).evaluate((element) => element.hasAttribute('data-on'))).toBe(false);
    // The note on what is missing says it in one sentence, with the number of cards from the record.
    await page.locator('[data-missing] summary').click();
    await expect(page.locator('[data-missing] [data-from-players]')).toHaveText(
      text('es.missing.players')
        .replace('{cards}', String(record.cards.length))
        .replace('{boxes}', boxes.join(', '))
        .replace('{mark}', MARK),
    );
  });

  test('on the dark page the mark and the values read as on the light one, and nothing of them is wider than a 320 px screen', async ({ browser, baseURL }, testInfo) => {
    const context = await browser.newContext({ baseURL, viewport: { width: 320, height: 640 }, serviceWorkers: 'block', colorScheme: 'dark', ...(testInfo.project.name === 'phone' ? { isMobile: true, hasTouch: true } : {}) });
    await context.route(ANALYTICS, (route) => route.abort());
    await keepAtHome(context, baseURL);
    const page = await context.newPage();
    await openCard(page, 'pearlbrook:bridge');
    expect(await page.evaluate(() => document.documentElement.dataset.theme), 'the page follows the system to the dark theme').toBe('dark');
    await expect(block(page).locator('h3')).toHaveText(MARK);
    const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(await overflow(), 'an opened card with every kind of value but the base card').toBeLessThanOrEqual(0);
    expect(await dialog(page).evaluate((element) => element.scrollWidth - element.clientWidth), 'the dialog itself').toBeLessThanOrEqual(0);
    expect(await outside(block(page)), 'the values and their mark, inside their card').toEqual([]);
    // The label of a Legends card's base card is the longest of the block.
    await openCard(page, 'legends:oleanders-opera-house');
    expect(await dialog(page).evaluate((element) => element.scrollWidth - element.clientWidth), 'a card of Legends').toBeLessThanOrEqual(0);
    expect(await outside(block(page)), 'a card of Legends: the values and their mark, inside their card').toEqual([]);
    await page.goto(`${basePath}credits/#players-lists`);
    await expect(section(page)).toBeVisible();
    expect(await overflow(), 'the credits page').toBeLessThanOrEqual(0);
    expect(await outside(section(page)), 'the paragraph about the lists, inside its column').toEqual([]);
    await context.close();
  });
});
