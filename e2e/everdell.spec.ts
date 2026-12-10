/**
 * What this site adds to the kit, in a real browser on the production build:
 * the three games that do not mix, "works with", the links from an entry,
 * the honest gaps, the notes. The fixtures are the kit's, so every test here
 * also fails on a console error, a failed request or a request to another host.
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Browser, Locator, Page, TestInfo } from '@playwright/test';
import { AI_FILES, AI_ON } from '../src/game/ai-list.ts';
import { AI_MADE, AI_ON_CARDS, DESIGNED_BY, NOT_OFFICIAL, PICTURES, PRINTS_COPIES, SAY_SO } from '../src/game/config.ts';
import { DOCUMENTS } from '../src/game/generated.ts';
import { SHEET_HEIGHT, tallList } from '../src/game/place.ts';
import { siteKey } from '../src/kit/core/storage.ts';
import { parseView, viewQuery } from '../src/kit/core/url.ts';
import { ANALYTICS, basePath, cardById, cardPath, cards, countAddressList, countAt, countsUses, everyUse, expect, game, isUse, listQuery, onGround, openFilters, openGrid, openList, publishedHome, resultCount, sources, used, usesFor, whole as ALL_THREE, type Counted } from './fixtures.ts';
import { keepAtHome, test, text } from './home.ts';

const GAME_KEY = `kit:${basePath}:game`;
const inGame = (id: string) => cards.filter((card) => card.game === id);
const worksWith = (id: string, token: string) => inGame(id).filter((card) => ((card.with as string[] | undefined) ?? []).includes(token));
const tile = (page: Page, id: string) => page.locator(`.es-switch__game[data-game="${id}"]`);
const dialog = (page: Page) => page.locator('dialog.kit-dialog');
/** The ids of the cards in the page (the rows near the screen). */
const shownIds = (page: Page) => page.locator('.kit-grid__item').evaluateAll((items) => items.map((item) => (item as HTMLElement).dataset.cardId ?? ''));
const address = (query: string) => new RegExp(`${basePath}${query.replace(/[?+]/g, '\\$&')}$`);
/**
 * The list of all three with more asked of it, as the page writes its address. The site's own address
 * shows a browser that has kept nothing Everdell with the base game, so the list of all three is
 * opened by the address that names the three (`ALL_THREE`, `openList`).
 */
const allThree = (more = '') => viewQuery(game, parseView(game, listQuery(more)));
/** The line for the publisher in the footer, word for word, and where it stands in the page. */
const TAKE_DOWN_WORDS = 'Tabletop Tycoon: if you want anything here changed or removed, or the site taken down, say so and it is done the same day.';
const takeDown = (page: Page) => page.locator('.kit-footer [data-foot="take-down"]');

/** The record of the publisher's documents, as the import wrote it (data/everdell-data.json). */
interface RecordedDocument {
  readonly id: string;
  readonly title: string;
  readonly url: string;
  readonly fetched: string;
  readonly bytes: number;
  readonly sha256: string;
  /** The pages of a PDF; null for a web page. */
  readonly pages: number | null;
}
const record = JSON.parse(readFileSync(new URL('../data/everdell-data.json', import.meta.url), 'utf8')) as {
  readonly commit: string;
  readonly documentsFetched: { readonly first: string; readonly last: string };
  readonly documents: readonly RecordedDocument[];
  readonly documentsWritten: string;
  readonly written: Readonly<Record<string, string>>;
  readonly files: Readonly<Record<string, string>>;
};
/** A day of the record as the page says it, worked out here by another way than the page's. */
const sayDay = (day: string) => {
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const date = new Date(`${day}T12:00:00Z`);
  return `${date.getUTCDate()} ${months[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
};
/** "on 3 December 2026" while every document has the same day, "between … and …" once they differ. */
const stoodWhen = () => {
  const { first, last } = record.documentsFetched;
  return first === last ? `on ${sayDay(last)}` : `between ${sayDay(first)} and ${sayDay(last)}`;
};

test.describe('three games that do not mix', () => {
  test('the list of all three shows all three, says so, and offers the switch', async ({ page }) => {
    // What a first visit shows is e2e/first-visit.spec.ts's.
    await openList(page);
    expect(await resultCount(page)).toBe(cards.length);
    await expect(page.locator('[data-all-games]')).toBeVisible();
    for (const id of ['everdell', 'duo', 'emerland']) {
      await expect(tile(page, id)).toBeVisible();
      await expect(tile(page, id)).not.toHaveAttribute('aria-current', 'true');
      await expect(tile(page, id).locator('.es-switch__count')).toContainText(String(inGame(id).length));
    }
    // Each game's entries stand together, Everdell first, and each card names its game or box. A game's
    // list begins with its critters (e2e/kind-order.spec.ts has the order of a list).
    expect((await shownIds(page))[0]).toBe(inGame('everdell').filter((card) => card.kind === 'critter').sort((a, b) => a.name.localeCompare(b.name))[0]!.id);
  });

  test('picking a game shows that game alone; it is in the address and remembered', async ({ page }) => {
    await openGrid(page);
    await tile(page, 'duo').click();
    await expect(page).toHaveURL(address('?game=duo'));
    await expect.poll(() => resultCount(page)).toBe(inGame('duo').length);
    await expect(tile(page, 'duo')).toHaveAttribute('aria-current', 'true');
    await expect(page.locator('[data-all-games]')).toHaveCount(0);
    for (const id of await shownIds(page)) expect(cardById(id).game).toBe('duo');
    expect(await page.evaluate((key) => localStorage.getItem(key), GAME_KEY)).toBe('duo');

    // A later visit to the plain address opens the same game.
    await page.goto(basePath);
    await expect(page).toHaveURL(address('?game=duo'));
    await expect.poll(() => resultCount(page)).toBe(inGame('duo').length);

    // An address that names another game shows that one and keeps nothing: the game chosen with the
    // switch is still the one remembered (e2e/first-visit.spec.ts has the rest of that rule).
    await page.goto(`${basePath}?game=emerland`);
    await expect.poll(() => resultCount(page)).toBe(inGame('emerland').length);
    await expect(tile(page, 'emerland')).toHaveAttribute('aria-current', 'true');
    await page.goto(basePath);
    await expect(page).toHaveURL(address('?game=duo'));
  });

  test('"clear all" clears the filters and keeps the game; the game alone is nothing to clear', async ({ page }) => {
    await openGrid(page, '?game=duo');
    await expect(page.locator('.kit-results__clear')).toBeHidden();
    await expect(page.locator('.kit-badge')).toBeHidden();
    await openFilters(page);
    await page.locator('[data-filter="kind"] [data-value="critter"]').click();
    await expect(page).toHaveURL(address('?game=duo&kind=critter'));
    await expect.poll(() => resultCount(page)).toBe(inGame('duo').filter((card) => card.kind === 'critter').length);
    // The badge on the Filters button counts what is on in the panel: not the game, not "works with".
    const badge = page.locator('.kit-badge');
    const shownCount = () => badge.evaluate((element) => getComputedStyle(element, '::after').content);
    expect(await shownCount()).toBe('"1"');
    // Read aloud, the badge gives no number: the kit's own count would say 2 here.
    await expect(badge).toHaveAttribute('aria-label', text('filters.on.other'));
    expect(text('filters.on.one') + text('filters.on.other')).not.toMatch(/\d|count/);
    await page.locator('.es-with select').selectOption('colour-production');
    await expect(page).toHaveURL(address('?game=duo&kind=critter&with=colour-production'));
    expect(await shownCount()).toBe('"1"');
    await page.locator('.kit-results__clear').click();
    await expect.poll(() => resultCount(page)).toBe(inGame('duo').length);
    await expect(page).toHaveURL(address('?game=duo'));
    await expect(badge).toBeHidden();
    // "Works with" alone can be cleared, and is no filter of the panel.
    await page.locator('.es-with select').selectOption('colour-production');
    await expect(page.locator('.kit-results__clear')).toBeVisible();
    await expect(badge).toBeHidden();
  });

  test('Back and Forward go through the games as they were shown, the list of all three too', async ({ page }) => {
    await openList(page);
    await tile(page, 'everdell').click();
    await expect.poll(() => resultCount(page)).toBe(inGame('everdell').length);
    await tile(page, 'emerland').click();
    await expect.poll(() => resultCount(page)).toBe(inGame('emerland').length);
    await page.goBack();
    await expect(page).toHaveURL(address('?game=everdell'));
    await expect.poll(() => resultCount(page)).toBe(inGame('everdell').length);
    await expect(tile(page, 'everdell')).toHaveAttribute('aria-current', 'true');
    await page.goBack();
    await expect(page).toHaveURL(address(ALL_THREE));
    await expect.poll(() => resultCount(page)).toBe(cards.length);
    await expect(page.locator('[data-all-games]')).toBeVisible();
    await page.goForward();
    await expect(page).toHaveURL(address('?game=everdell'));
    await expect.poll(() => resultCount(page)).toBe(inGame('everdell').length);
  });

  test('the list of all three stays whole while it is searched and sorted, also when a game is remembered', async ({ page }) => {
    await openList(page);
    await tile(page, 'duo').click();
    await expect.poll(() => resultCount(page)).toBe(inGame('duo').length);
    await page.goBack();
    await expect(page).toHaveURL(address(ALL_THREE));
    await expect.poll(() => resultCount(page)).toBe(cards.length);
    // The remembered game is for arriving. What is typed into a list already on screen searches that list.
    await page.fill('#kit-search', 'harvester');
    await expect(page).toHaveURL(address(allThree('?find=harvester')));
    await expect.poll(async () => (await shownIds(page)).filter((id) => id.endsWith(':harvester')).sort()).toEqual(['base:harvester', 'duo:harvester']);
    await expect(page.locator('[data-all-games]')).toBeVisible();
    await page.locator('.kit-results__sort select').selectOption('name');
    await expect(page).toHaveURL(address(allThree('?find=harvester&sort=name')));
    // "Clear all" takes the words away and leaves the order: still all three.
    await page.locator('.kit-results__clear').click();
    await expect(page).toHaveURL(address(allThree('?sort=name')));
    await expect.poll(() => resultCount(page)).toBe(cards.length);
    expect(await page.evaluate((key) => localStorage.getItem(key), GAME_KEY)).toBe('duo');
  });

  test('a card opened by its address stands in its own game, once a game is remembered', async ({ page }) => {
    // Duo was chosen last; the address is of a card of Everdell, and names no game.
    await openGrid(page);
    await tile(page, 'duo').click();
    await expect(page).toHaveURL(address('?game=duo'));
    await page.goto(cardPath('base:fool'));
    await expect(dialog(page).locator('.kit-card__title')).toHaveText('Fool');
    await expect(page).toHaveURL(new RegExp(`${cardPath('base:fool')}\\?game=everdell$`));
    // It is one of Everdell's entries, and the entry after it is one too.
    await expect(dialog(page).locator('.kit-dialog__position')).toContainText(`of ${inGame('everdell').length}`);
    await expect(tile(page, 'everdell')).toHaveAttribute('aria-current', 'true');
    await dialog(page).getByRole('button', { name: text('dialog.next') }).click();
    await expect(page).toHaveURL(/[?&]game=everdell$/);
    await expect(dialog(page).locator('.kit-dialog__position')).toContainText(`of ${inGame('everdell').length}`);
    // Closing it leads to the list of the card's game, not of the game looked at before.
    await dialog(page).locator('.kit-dialog__bar button').first().click();
    await expect(dialog(page)).toHaveCount(0);
    await expect(page).toHaveURL(address('?game=everdell'));
    await expect.poll(() => resultCount(page)).toBe(inGame('everdell').length);
    // An entry's address shows its game and keeps nothing: Duo is still the game that was chosen.
    expect(await page.evaluate((key) => localStorage.getItem(key), GAME_KEY)).toBe('duo');
  });

  test('the way back from the credits leads to the game one came from', async ({ page }) => {
    await openGrid(page);
    await tile(page, 'emerland').click();
    await expect(page).toHaveURL(address('?game=emerland'));
    await page.locator('.kit-footer a[href$="credits/"]').click();
    await expect(page.locator('[data-credits]')).toBeVisible();
    await page.locator('[data-credits] a').first().click();
    await expect(page).toHaveURL(address('?game=emerland'));
    await expect.poll(() => resultCount(page)).toBe(inGame('emerland').length);
    // A visit that begins on the credits page goes on to the remembered game.
    await page.goto(`${basePath}credits/`);
    await page.locator('[data-credits] a').first().click();
    await expect(page).toHaveURL(address('?game=emerland'));
  });

  test('a search stays inside the game, and switching the game keeps the words', async ({ page }) => {
    // Everdell and Everdell Duo both have a Harvester, with different texts.
    await openList(page);
    await page.fill('#kit-search', 'harvester');
    await expect.poll(async () => (await shownIds(page)).filter((id) => id.endsWith(':harvester')).sort()).toEqual(['base:harvester', 'duo:harvester']);
    await tile(page, 'duo').click();
    await expect(page).toHaveURL(address('?find=harvester&game=duo'));
    await expect(page.locator('#kit-search')).toHaveValue('harvester');
    await expect.poll(() => shownIds(page)).toContain('duo:harvester');
    for (const id of await shownIds(page)) expect(cardById(id).game).toBe('duo');
    await tile(page, 'everdell').click();
    await expect.poll(() => shownIds(page)).toContain('base:harvester');
    for (const id of await shownIds(page)) expect(cardById(id).game).toBe('everdell');
  });

  test('an address that still says "q" opens the same search in the remembered game, and says "find" after it', async ({ page }) => {
    // The kit writes the search into the address as `find` and reads an address that still says `q`
    // (docs/KIT.md, "add a filter", has why). On arrival two things then write the address: the kit puts
    // `find` in the place of `q`, and this site adds the game it remembers. The address has both after
    // it, and the visit is one step of the history, so Back leaves the site as it would without either.
    await openGrid(page);
    await tile(page, 'duo').click();
    await expect(page).toHaveURL(address('?game=duo'));
    const steps = await page.evaluate(() => history.length);
    await page.goto(`${basePath}?q=harvester`);
    await expect(page).toHaveURL(address('?find=harvester&game=duo'));
    await expect(page.locator('#kit-search')).toHaveValue('harvester');
    await expect.poll(() => shownIds(page)).toEqual(['duo:harvester']);
    expect(await page.evaluate(() => history.length)).toBe(steps + 1);
    // The same for an entry's address: it gets its own game.
    await page.goto(`${cardPath('base:harvester')}?q=harvester`);
    await expect(dialog(page).locator('.kit-card__title')).toHaveText('Harvester');
    await expect(page).toHaveURL(new RegExp(`${cardPath('base:harvester')}\\?find=harvester&game=everdell$`));
    expect(await page.evaluate(() => history.length)).toBe(steps + 2);
  });

  test('each game shows the filters that say something about it', async ({ page }) => {
    const groups: Record<string, string[]> = {
      '': ['kind'],
      everdell: ['box', 'kind', 'trait'],
      duo: ['kind', 'trait'],
      emerland: ['colour'],
    };
    for (const [id, visible] of Object.entries(groups)) {
      await openGrid(page, id ? `?game=${id}` : ALL_THREE);
      await openFilters(page);
      for (const filter of game.filters) {
        const group = page.locator(`[data-filter="${filter.id}"]`);
        if (visible.includes(filter.id)) await expect(group, `${id || 'all three'}: ${filter.id}`).toBeVisible();
        else await expect(group, `${id || 'all three'}: ${filter.id}`).toBeHidden();
      }
      // Within a game, only values its entries have are offered.
      if (id) await expect(page.locator('.kit-filter .kit-chip:disabled:visible')).toHaveCount(0);
    }
    // Duo's index tells critters from constructions, and has no other kind.
    await openGrid(page, '?game=duo');
    await openFilters(page);
    await expect(page.locator('[data-filter="kind"] .kit-chip:visible')).toHaveCount(2);
    // Everdell's expansions are the boxes: one of them narrows the list to its entries.
    await openGrid(page, '?game=everdell');
    await openFilters(page);
    await page.locator('[data-filter="box"] [data-value="pearlbrook"]').click();
    await expect(page).toHaveURL(address('?game=everdell&box=pearlbrook'));
    await expect.poll(() => resultCount(page)).toBe(cards.filter((card) => card.box === 'pearlbrook').length);
  });
});

test.describe('works with', () => {
  test('in Emerland a kind and a colour list every entry whose text names them', async ({ page }) => {
    // Emerland's index writes "a construction" and "3 red cards": lower case, and no card type beside the colour.
    await openGrid(page, '?game=emerland');
    const picker = page.locator('.es-with select');
    /** The list shows these entries, as many as there are of them, and (in the rows near the screen) no other. */
    const lists = async (token: string, names: string[]) => {
      expect(worksWith('emerland', token).map((card) => card.name).sort()).toEqual(names);
      await expect.poll(() => resultCount(page)).toBe(names.length);
      await expect.poll(async () => (await shownIds(page)).every((id) => names.includes(cardById(id).name))).toBe(true);
    };
    await picker.selectOption('kind-construction');
    await expect(page).toHaveURL(address('?game=emerland&with=kind-construction'));
    await lists('kind-construction', ['Dancer', 'Elder', 'Maestro', 'River Explorer', 'Thatcher', 'Travel Center']);
    await expect(page.locator('.es-with__showing')).toContainText('Constructions');
    await picker.selectOption('kind-critter');
    await expect(page).toHaveURL(address('?game=emerland&with=kind-critter'));
    await lists('kind-critter', ['Performer', 'Playwright', 'Travel Center', 'Waypoint']);
    // The six colours of Emerland, each as its texts name it. The other games' "green Production cards" are not offered here.
    await expect(picker.locator('option[value^="colour-"]')).toHaveCount(6);
    await expect(picker.locator('option[value="colour-production"]')).toHaveCount(0);
    await picker.selectOption('colour-green');
    await expect(page).toHaveURL(address('?game=emerland&with=colour-green'));
    await lists('colour-green', ['Chipchop', 'Drummer', 'Interpreter', 'River Wharf']);
    await expect(page.locator('.es-with__showing')).toContainText('Green cards');
    // From the entry, one tap to the same list.
    await page.goto(`${cardPath('emerland:canopy-stadium')}?game=emerland`);
    await dialog(page).locator('[data-links="names"] [data-link="colour-red"]').click();
    await expect(page).toHaveURL(address('?game=emerland&with=colour-red'));
    await expect.poll(() => resultCount(page)).toBe(1);
    // Duo's Carnival says "1 green production card", in lower case.
    await openGrid(page, '?game=duo&with=colour-production');
    await expect.poll(() => shownIds(page)).toContain('duo:carnival');
  });

  test('in Everdell a card type named without its colour is in the list of that colour', async ({ page }) => {
    // "Whenever you play a Production card" (Toads) names the green Production cards as much as "1 green
    // Production card" does. The page says "the entries whose text names Green Production cards".
    const inList = async (token: string, ids: string[]) => {
      const all = worksWith('everdell', token).map((card) => card.id);
      await openGrid(page, `?game=everdell&with=${token}`);
      await expect.poll(() => resultCount(page)).toBe(all.length);
      for (const id of ids) {
        expect(all).toContain(id);
        // A long list has only the rows near the screen in the page: the entry is looked for by its name.
        await openGrid(page, `?game=everdell&with=${token}&find=${encodeURIComponent(cardById(id).name.toLowerCase())}`);
        await expect.poll(() => shownIds(page)).toContain(id);
      }
    };
    await inList('colour-production', ['player-power:toads', 'extra-extra:carnival']);
    await expect(page.locator('.es-with__showing')).toContainText('Green Production cards');
    await inList('colour-destination', ['player-power:foxes', 'nightweave-plan:snagged', 'nightweave-plot:infestation']);
    await expect(page.locator('.es-with__showing')).toContainText('Red Destination cards');
    // From the entry, one tap to the list.
    await page.goto(`${cardPath('player-power:toads')}?game=everdell`);
    await dialog(page).locator('[data-links="names"] [data-link="colour-production"]').click();
    await expect(page).toHaveURL(address('?game=everdell&with=colour-production'));
    await expect.poll(() => resultCount(page)).toBe(worksWith('everdell', 'colour-production').length);
    // The word alone is something else: the Farm activates "during Production" and is not in the list.
    expect(worksWith('everdell', 'colour-production').map((card) => card.id)).not.toContain('base:farm');
    await page.goto(`${cardPath('base:farm')}?game=everdell`);
    await expect(dialog(page)).toContainText('during Production');
    await expect(dialog(page).locator('[data-link="colour-production"]')).toHaveCount(0);
  });

  test('the picker lists what works with a card, and with a kind of card', async ({ page }) => {
    await openGrid(page, '?game=everdell');
    const picker = page.locator('.es-with select');
    await picker.selectOption('base-farm');
    await expect(page).toHaveURL(address('?game=everdell&with=base-farm'));
    const farm = worksWith('everdell', 'base-farm');
    expect(farm.length).toBeGreaterThan(5);
    await expect.poll(() => resultCount(page)).toBe(farm.length);
    await expect(page.locator('.es-with__showing')).toContainText('Farm');
    for (const id of await shownIds(page)) expect(farm.map((card) => card.id)).toContain(id);

    await picker.selectOption('kind-critter');
    await expect(page).toHaveURL(address('?game=everdell&with=kind-critter'));
    await expect.poll(() => resultCount(page)).toBe(worksWith('everdell', 'kind-critter').length);

    await page.locator('.es-with__showing a').click();
    await expect(page).toHaveURL(address('?game=everdell'));
    await expect(picker).toHaveValue('');
    await expect.poll(() => resultCount(page)).toBe(inGame('everdell').length);
  });

  test('the picker offers the cards of the chosen game only, and nothing while all three are shown', async ({ page }) => {
    await openList(page);
    await expect(page.locator('.es-with')).toHaveCount(0);
    await tile(page, 'duo').click();
    const values = await page.locator('.es-with select option').evaluateAll((options) => options.map((option) => (option as HTMLOptionElement).value));
    expect(values.length).toBeGreaterThan(3);
    for (const value of values.filter((token) => token !== '' && !/^(kind|colour)-/.test(token))) expect(value, 'a card of Everdell Duo').toMatch(/^duo-/);
    for (const value of values.filter((token) => token !== '')) expect(worksWith('duo', value).length, value).toBeGreaterThan(0);
  });

  test('a pairing is a link both ways: the Fool and the Fairgrounds', async ({ page }) => {
    await page.goto(`${cardPath('base:fool')}?game=everdell`);
    await expect(dialog(page)).toHaveAttribute('data-card-id', 'base:fool');
    await expect(dialog(page).locator('.es-facts')).toContainText('Fairgrounds');
    await dialog(page).locator('.es-link[data-link="base-fairgrounds"]').first().click();
    await expect(dialog(page)).toHaveAttribute('data-card-id', 'base:fairgrounds');
    await expect(dialog(page).locator('.es-facts')).toContainText('Fool');
    await expect(dialog(page).locator('.es-link[data-link="base-fool"]').first()).toBeVisible();
  });

  test('from an entry, one tap to the cards it names and to the cards that name it', async ({ page }) => {
    await page.goto(`${cardPath('base:harvester')}?game=everdell`);
    await expect(dialog(page)).toHaveAttribute('data-card-id', 'base:harvester');
    // Its text names the Farm and the Gatherer …
    const names = dialog(page).locator('[data-links="names"] .es-link');
    await expect(names).toHaveText(['Farm', 'Gatherer']);
    await names.first().click();
    await expect(dialog(page)).toHaveAttribute('data-card-id', 'base:farm');
    await expect(page).toHaveURL(new RegExp(`${cardPath('base:farm')}\\?game=everdell$`));
    await expect(page).toHaveTitle(`Farm · ${game.site.name}`);
    // … and the Farm lists the Harvester among the cards that name it.
    await dialog(page).locator('[data-links="namedBy"] .es-link[data-link="base-harvester"]').click();
    await expect(dialog(page)).toHaveAttribute('data-card-id', 'base:harvester');
    // Back goes through the cards as they were opened.
    await page.goBack();
    await expect(dialog(page)).toHaveAttribute('data-card-id', 'base:farm');
    await page.goBack();
    await expect(dialog(page)).toHaveAttribute('data-card-id', 'base:harvester');

    // The whole list of what works with it is one more tap.
    const all = worksWith('everdell', 'base-harvester');
    await dialog(page).locator('[data-link-all]').click();
    await expect(dialog(page)).toHaveCount(0);
    await expect(page).toHaveURL(address('?game=everdell&with=base-harvester'));
    await expect.poll(() => resultCount(page)).toBe(all.length);
    await expect(page.locator('.es-with select')).toHaveValue('base-harvester');
  });

  test('a kind or a colour named by a text opens the list of its game', async ({ page }) => {
    await page.goto(`${cardPath('duo:harvester')}?game=duo`);
    await dialog(page).locator('.es-link[data-link="colour-production"]').click();
    await expect(dialog(page)).toHaveCount(0);
    await expect(page).toHaveURL(address('?game=duo&with=colour-production'));
    await expect.poll(() => resultCount(page)).toBe(worksWith('duo', 'colour-production').length);
  });
});

test.describe('what is known and what is not', () => {
  test('an entry whose printed fields are in no official list says so, and shows none of them', async ({ page }) => {
    const card = cardById('duo:harvester');
    await page.goto(`${cardPath(card.id)}?game=duo`);
    const unknown = dialog(page).locator('[data-unknown]');
    await expect(unknown).toBeVisible();
    for (const field of card.unknown as string[]) await expect(unknown).toContainText(text(`value.unknown.${field}`));
    // Nothing is shown in their place: no colour, no points, no cost.
    const facts = dialog(page).locator('.es-facts');
    for (const label of ['card.colour', 'card.points', 'card.cost']) await expect(facts).not.toContainText(text(label));
    await expect(dialog(page).locator('.kit-card__stat')).toHaveCount(0);
  });

  test('a number of cards in the deck says where it is from when the entry\'s own document does not print it', async ({ page }) => {
    // The details name one document as the entry's source. The Duo index and the Archive print no number
    // of cards: there the number goes by a rulebook's count, and its label says so. The Emerland index
    // prints the number on the card's own line, and there the label is the plain one.
    const facts = dialog(page).locator('.es-facts');
    const numberOf = async (id: string, query: string) => {
      const card = cardById(id);
      await page.goto(`${cardPath(card.id)}${query}`);
      await expect(dialog(page).locator('[data-source]')).toContainText(text(`value.doc.${card.doc as string}`));
      const row = facts.locator('div', { has: page.locator('dt', { hasText: text('card.copies') }) });
      await expect(row).toHaveCount(1);
      return { label: await row.locator('dt').innerText(), value: await row.locator('dd').innerText(), card };
    };
    expect(text('card.copies.counted')).toBe('Cards in the deck, by a rulebook\'s count');
    for (const [id, query] of [['duo:harvester', '?game=duo'], ['base:farm', '?game=everdell'], ['legends:amilla-glistendew', '?game=everdell']] as const) {
      const { label, value, card } = await numberOf(id, query);
      expect(PRINTS_COPIES, `${id}: its document prints no number of cards`).not.toContain(card.doc);
      expect(label, id).toBe(text('card.copies.counted'));
      expect(value, id).toBe(String(card.copies));
    }
    const emerland = await numberOf('emerland:academy', '?game=emerland');
    expect(PRINTS_COPIES).toContain(emerland.card.doc);
    expect(emerland.label).toBe('Cards in the deck');
    expect(emerland.value).toBe(String(emerland.card.copies));

    // The page written at build time has one label for every entry, and it names the games it is about.
    const built = (id: string) => readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../dist', cardPath(id).slice(basePath.length), 'index.html'), 'utf8');
    for (const id of ['duo:harvester', 'base:farm', 'emerland:academy']) {
      expect(built(id), id).toContain(`<li>Cards in the deck (Everdell and Everdell Duo: by a rulebook&#39;s count): ${cardById(id).copies as number}</li>`);
    }
  });

  test('an entry of Emerland shows the colour and both point values its list gives', async ({ page }) => {
    const card = cardById('emerland:academy');
    await page.goto(`${cardPath(card.id)}?game=emerland`);
    const facts = dialog(page).locator('.es-facts');
    await expect(facts).toContainText(text(`value.colour.${card.colour as string}`));
    await expect(facts).toContainText(String(card.points));
    await expect(facts).toContainText(String(card.pointsUp));
    await expect(dialog(page).locator('[data-unknown]')).toContainText(text('value.unknown.kind'));
    await expect(dialog(page).locator('[data-unknown]')).not.toContainText(text('value.unknown.colour'));
  });

  test('an entry links the page of the official document it comes from', async ({ page }) => {
    const card = cardById('base:harvester');
    await page.goto(`${cardPath(card.id)}?game=everdell`);
    const source = dialog(page).locator('[data-source] a');
    await expect(source).toHaveAttribute('href', `${DOCUMENTS[card.doc as string]!.url}#page=${card.page as number}`);
    await expect(source).toContainText(`page ${card.page as number}`);
  });

  test('the details end with the source and the button to copy the link: the key of the data file is not shown', async ({ page }) => {
    const card = cardById('base:harvester');
    await page.goto(`${cardPath(card.id)}?game=everdell`);
    await expect(dialog(page).locator('[data-source]')).toBeVisible();
    await expect(dialog(page)).not.toContainText(card.id);
    // The foot holds the button and nothing to read beside it; the button keeps its side.
    const foot = dialog(page).locator('.kit-dialog__foot');
    await expect(foot.locator('.kit-dialog__id')).toHaveCount(0);
    await expect(foot).not.toContainText('Entry');
    await expect(foot.locator('.kit-button')).toHaveCount(1);
    const [whole, button] = [await foot.boundingBox(), await foot.locator('.kit-button').boundingBox()];
    expect(button!.x + button!.width / 2, 'the button stands in the right half').toBeGreaterThan(whole!.x + whole!.width / 2);
  });

  test('the note on what is missing is on the list of every game, with that game\'s numbers', async ({ page }) => {
    await openGrid(page, '?game=everdell');
    const note = page.locator('[data-missing]');
    await expect(note.locator('summary')).toBeVisible();
    await expect(note.locator('.es-missing__body')).toBeHidden();
    await note.locator('summary').click();
    const everdell = note.locator('[data-missing-game="everdell"]');
    await expect(everdell).toBeVisible();
    const city = inGame('everdell').filter((card) => card.colour !== undefined);
    await expect(everdell).toContainText(`the ${city.length} critters and constructions`);
    await expect(everdell).toContainText('basic information printed on the cards');
    // Where an entry of Everdell has a number of cards in the deck, the note says where it is from: no
    // such number is in the Archive, which the entry names as its source.
    const numbered = city.filter((card) => card.copies !== undefined);
    expect(numbered.length).toBeGreaterThan(0);
    await expect(everdell).toContainText(`no number of cards in the deck for ${city.length - numbered.length}. The number that the other ${numbered.length} have is not printed in the Archive.`);
    await expect(everdell).toContainText(`names "the ${cardById('base:farm').copies as number} original Farm cards" (PDF page 4)`);
    await expect(everdell).toContainText('the list of contents in The Gilded Book (PDF page 5)');
    await expect(note.locator('[data-missing-game]')).toHaveCount(1);
    await expect(note).toContainText('Farshore');
    await expect(note).toContainText('Silverfrost');
    await expect(note).toContainText(text('es.missing.help'));
    await expect(note.locator('[data-read-on]')).toContainText(`${cards.length} entries`);
    // The day it names is the day the publisher's documents were fetched, as the import noted it; the data's
    // last commit may be later (a renamed id reads no document). One day when all were fetched on it, the
    // earliest and the latest when not.
    await expect(note.locator('[data-read-on]')).toContainText(`as the publisher's documents stood ${stoodWhen()}.`);
    // The sentence ends with the way to the documents themselves: the list on the credits page.
    const toDocuments = note.locator('[data-read-on] a[data-documents-link]');
    await expect(toDocuments).toHaveText(`The ${record.documents.length} documents, each with its checksum`);
    await expect(toDocuments).toHaveAttribute('href', `${basePath}credits/#documents`);

    // Duo: one of each, by the rulebook's count of the cards and the index's count of its entries.
    await openGrid(page, '?game=duo');
    await page.locator('[data-missing] summary').click();
    const duo = inGame('duo');
    const duoCards = duo.reduce((sum, card) => sum + (card.copies as number), 0);
    await expect(page.locator('[data-missing-game="duo"]')).toContainText(
      `The number of cards in the deck is not in the index: the Everdell Duo rulebook lists ${duoCards} critter and construction cards (PDF page 2) and the index has ${duo.length} entries, so there is one of each.`,
    );
    expect(duoCards).toBe(duo.length);

    // While all three are shown, the note speaks of each.
    await page.evaluate((key) => localStorage.removeItem(key), GAME_KEY);
    await openList(page);
    await page.locator('[data-missing] summary').click();
    await expect(page.locator('[data-missing-game]')).toHaveCount(3);
  });

  test('every page says what goes together, and its footer whose game it is and where the texts come from', async ({ page }) => {
    for (const path of [basePath, `${basePath}?game=duo`, cardPath('base:farm'), `${basePath}credits/`]) {
      await page.goto(path);
      const about = page.locator('[data-about]');
      await expect(about, path).toBeVisible();
      await expect(about.locator('[data-combine]')).toContainText('only one of Pearlbrook, Spirecrest or Newleaf');
      await expect(about.locator('[data-combine] a[data-document="gilded"]')).toHaveAttribute('href', `${DOCUMENTS.gilded!.url}#page=14`);
      await expect(about.locator('[data-combine] a[data-document="duo-rules"]')).toHaveAttribute('href', `${DOCUMENTS['duo-rules']!.url}#page=16`);
      await expect(about.locator('[data-combine] a[data-document="emerland-rules"]')).toHaveAttribute('href', `${DOCUMENTS['emerland-rules']!.url}#page=3`);
      // The notice: the line that the site is not official, whose game it is, and the documents. Each is
      // said once in the page: the note on what goes together links its three rulebook pages and no list.
      // The fourth says what the site shows of the cards, in the owner's wording, and follows the switch
      // for the art. After the four the kit says what a model made, in the sentence of the round button.
      const notice = page.locator('.kit-footer p.kit-footer__notice');
      await expect(notice, path).toHaveCount(5);
      await expect(notice.nth(3), path).toHaveText(PICTURES);
      expect(PICTURES.startsWith("The site shows the art of each card's picture panel, by Andrew Bosley, © Tabletop Tycoon, Inc., on the site owner's decision and without the publisher's permission;")).toBe(onGround.length > 0);
      await expect(notice.nth(4), path).toHaveText(AI_MADE);
      await expect(notice.nth(0)).toHaveText(NOT_OFFICIAL);
      for (const words of ['fan site, not endorsed by', 'Tabletop Tycoon, Inc. (Tycoon Games)', 'Starling Games', DESIGNED_BY, 'belong to the publisher']) {
        await expect(notice.nth(1), path).toContainText(words);
      }
      for (const id of ['archive', 'duo-index', 'emerland-index', 'promo-page']) {
        await expect(notice.nth(2).locator(`a[href="${DOCUMENTS[id]!.url}"]`), `${path}: ${id}`).toHaveText(text(`value.doc.${id}`));
      }
      // The Archive as a whole is linked once, in the notice. The credits page shows the list of the documents
      // besides, where the Archive's row gives its address: that is the record, and no second notice.
      const listed = page.locator(`[data-documents] a[href="${DOCUMENTS.archive!.url}"]:visible`);
      await expect(listed, path).toHaveCount(path.endsWith('credits/') ? 1 : 0);
      await expect(page.locator(`a[href="${DOCUMENTS.archive!.url}"]:visible`), `${path}: the Archive as a whole`).toHaveCount(1 + (await listed.count()));
      await expect(page.getByText(NOT_OFFICIAL)).toHaveCount(1);
    }
  });

  test('the footer begins with the line that the site is not official, placed and sized as in the footer of Wingsearch, in the ink of the wood it stands on', async ({ page }) => {
    // Measured on a local build of Wingsearch at 1280 and at 390 px: "This is not an official Stonemaier Games
    // app and has no official connection to Wingspan" stands in the footer at 16 px on a 24 px line, weight
    // 400, upright, centred, not underlined, with 25 px clear above and below. There it has the page's ink.
    // Here the foot is a board of wood with one ink for all its words: the line is told by its size and its
    // place, and it reads on the wood as words must (4.5:1).
    for (const path of [`${basePath}?game=duo`, `${basePath}credits/`]) {
      for (const theme of ['light', 'dark'] as const) {
        await page.emulateMedia({ colorScheme: theme });
        await page.goto(path);
        const line = page.locator('.kit-footer > :first-child');
        await expect(line, path).toHaveText(NOT_OFFICIAL);
        await line.scrollIntoViewIfNeeded();
        const measured = await line.evaluate(async (element) => {
          await document.fonts.ready;
          const style = getComputedStyle(element);
          const footer = element.parentElement!;
          const words = document.createRange();
          words.selectNodeContents(element);
          const next = document.createRange();
          next.selectNodeContents(element.nextElementSibling!);
          const lines = [...words.getClientRects()];
          const box = element.getBoundingClientRect();
          return {
            fontSize: style.fontSize,
            lineHeight: style.lineHeight,
            fontWeight: style.fontWeight,
            fontStyle: style.fontStyle,
            textAlign: style.textAlign,
            underline: style.textDecorationLine,
            color: style.color,
            foot: getComputedStyle(footer).color,
            ground: getComputedStyle(footer).backgroundColor,
            nextSize: Number.parseFloat(getComputedStyle(element.nextElementSibling!).fontSize),
            // Clear room: from the line that begins the footer to the words, and from the words to the next paragraph's.
            above: Math.round(lines[0]!.top - footer.getBoundingClientRect().top),
            below: Math.round(next.getClientRects()[0]!.top - lines[lines.length - 1]!.bottom),
            // Centred: the words stand as far from the left edge of their line as from the right.
            offCentre: Math.max(...lines.map((rect) => Math.abs(rect.left - box.left - (box.right - rect.right)))),
            rule: getComputedStyle(footer).borderTopWidth,
            lines: lines.length,
          };
        });
        const where = `${path} (${theme})`;
        expect({ fontSize: measured.fontSize, lineHeight: measured.lineHeight, fontWeight: measured.fontWeight, fontStyle: measured.fontStyle, textAlign: measured.textAlign, underline: measured.underline }, where).toEqual({
          fontSize: '16px', lineHeight: '24px', fontWeight: '400', fontStyle: 'normal', textAlign: 'center', underline: 'none',
        });
        expect(measured.color, `${where}: the ink of the foot, which is the ink of every word on the wood`).toBe(measured.foot);
        expect(contrastOf(measured.color, measured.ground), `${where}: ${measured.color} on the wood (${measured.ground})`).toBeGreaterThanOrEqual(4.5);
        expect(measured.nextSize, `${where}: larger than the paragraph under it`).toBeLessThan(16);
        expect(measured.offCentre, `${where}: centred`).toBeLessThanOrEqual(2);
        expect(measured.rule, `${where}: the footer begins under a line of its own`).toBe('1px');
        expect(measured.above, `${where}: clear room above`).toBeGreaterThanOrEqual(24);
        expect(measured.above, where).toBeLessThanOrEqual(30);
        expect(measured.below, `${where}: clear room below`).toBeGreaterThanOrEqual(24);
        expect(measured.below, where).toBeLessThanOrEqual(30);
        // One line on a wide screen, as on Wingsearch; two on a phone, as there.
        expect(measured.lines, where).toBe((page.viewportSize()?.width ?? 0) >= 1000 ? 1 : 2);
      }
    }
  });
});

test.describe('the line for the publisher in the footer', () => {
  // The site promises the publisher that what it wants changed or removed is changed or removed, and that
  // the site is taken down the same day (README.md). The footer of every page says so in one line, a part
  // of the site's own in the kit's place for one (src/game/parts.tsx): under the notice and the row of the
  // other card searches, above the row of links. "say so" leads to the page for a new issue in the
  // site's repository. What that page is told is in 'what the page a visitor goes on to is told' below.
  const pages: [name: string, path: string, shown: string][] = [
    ['the list of all three', basePath, '.kit-grid__item'],
    ['the list of a game', `${basePath}?game=emerland`, '.kit-grid__item'],
    ['an opened entry', `${cardPath('base:harvester')}?game=everdell`, 'dialog.kit-dialog'],
    ['the credits', `${basePath}credits/`, '[data-credits]'],
    ['the page "not found"', `${basePath}no-such-page/`, '[data-not-found]'],
  ];

  test('every page has it once, under the notice and above the row of links, in the footer\'s own type, in both themes', async ({ page, watch }) => {
    // The page "not found" is answered with 404, and the browser says so in its console. A 404 for
    // anything else is still a failure: its address is named, and only this one is let through.
    watch.allow(/^HTTP 404: .*\/no-such-page\/$/);
    watch.allow(/^console error: Failed to load resource: the server responded with a status of 404 \(Not Found\)$/);
    const wide = (page.viewportSize()?.width ?? 0) >= 1000;
    for (const theme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme: theme });
      for (const [name, path, shown] of pages) {
        const where = `${name} (${theme})`;
        await page.goto(path);
        await expect(page.locator(shown).first(), where).toBeVisible();
        const line = takeDown(page);
        await expect(line, where).toHaveCount(1);
        await expect(line, where).toHaveText(TAKE_DOWN_WORDS);
        await expect(page.getByText('it is done the same day'), `${where}: said once`).toHaveCount(1);
        // The notice has its three paragraphs and the kit's one about what a model made, and the line is none of them.
        await expect(page.locator('.kit-footer p.kit-footer__notice'), where).toHaveCount(5);
        await expect(page.locator('.kit-footer > :first-child'), where).toHaveText(NOT_OFFICIAL);
        const link = line.locator('a');
        await expect(link, where).toHaveCount(1);
        await expect(link, where).toHaveText('say so');
        await expect(link, where).toHaveAttribute('href', SAY_SO);
        const measured = await line.evaluate(async (element) => {
          await document.fonts.ready;
          const footer = element.closest('.kit-footer')!;
          const part = element.parentElement!;
          const notice = [...footer.querySelectorAll('p.kit-footer__notice')].at(-1)!;
          const sisters = footer.querySelector('nav')!;
          const row = footer.querySelector('.kit-footer__links')!;
          const anchor = element.querySelector('a')!;
          const other = row.querySelector('a')!;
          const style = getComputedStyle(element);
          /** The lines of an element's words, as the boxes of each line. */
          const linesOf = (of: Element) => {
            const range = document.createRange();
            range.selectNodeContents(of);
            const tops = new Map<number, { top: number; bottom: number }>();
            for (const rect of range.getClientRects()) {
              const key = Math.round(rect.top);
              const known = tops.get(key);
              if (!known) tops.set(key, { top: rect.top, bottom: rect.bottom });
              else known.bottom = Math.max(known.bottom, rect.bottom);
            }
            return [...tops.values()].sort((a, b) => a.top - b.top);
          };
          const own = linesOf(element);
          // What stands right above the line and right below it: another line of the site's in the same
          // place, or the row above the place and the row below it.
          const above = linesOf(element.previousElementSibling ?? sisters).at(-1)!;
          const below = linesOf(element.nextElementSibling ?? row)[0]!;
          const follows = (later: Element, earlier: Element) => Boolean(earlier.compareDocumentPosition(later) & Node.DOCUMENT_POSITION_FOLLOWING);
          const box = element.getBoundingClientRect();
          return {
            place: part.matches('.kit-footer > .kit-part[data-part="footer"]'),
            order: follows(part, notice) && follows(part, sisters) && follows(row, part),
            // Its type and ink are the notice's: the footer's own, not a look of its own.
            type: [style.fontSize, style.lineHeight, style.fontWeight, style.fontStyle, style.textAlign].join(' '),
            noticeType: (({ fontSize, lineHeight, fontWeight, fontStyle, textAlign }) => [fontSize, lineHeight, fontWeight, fontStyle, textAlign].join(' '))(getComputedStyle(notice)),
            ink: style.color,
            noticeInk: getComputedStyle(notice).color,
            // The link looks as the footer's other links do: their colour, underlined.
            link: [getComputedStyle(anchor).color, getComputedStyle(anchor).textDecorationLine].join(' '),
            otherLink: [getComputedStyle(other).color, getComputedStyle(other).textDecorationLine].join(' '),
            marks: ['target', 'rel', 'referrerpolicy', 'tabindex'].filter((attribute) => anchor.hasAttribute(attribute)),
            lines: own.length,
            // Clear room between the words above and the line, and between the line and the words below.
            roomAbove: Math.round(own[0]!.top - above.bottom),
            roomBelow: Math.round(below.top - own.at(-1)!.bottom),
            // What stands between the footer's other lines: the last two paragraphs of the notice.
            roomElsewhere: Math.round(linesOf(notice)[0]!.top - linesOf(notice.previousElementSibling!).at(-1)!.bottom),
            inside: box.left >= 0 && box.right <= document.documentElement.clientWidth,
          };
        });
        expect(measured.place, `${where}: in the kit's place for a part of the site in the footer`).toBe(true);
        expect(measured.order, `${where}: after the notice and the other card searches, before the row of links`).toBe(true);
        expect(measured.type, `${where}: the type of the notice`).toBe(measured.noticeType);
        expect(measured.ink, `${where}: the ink of the notice`).toBe(measured.noticeInk);
        expect(measured.link, `${where}: "say so" looks as the footer's other links do`).toBe(measured.otherLink);
        expect(measured.link, `${where}: a link in running text is underlined`).toContain('underline');
        expect(measured.marks, `${where}: a plain link, as the kit's own are`).toEqual([]);
        expect(measured.roomAbove, `${where}: as much room above the line as between the footer's other lines`).toBe(measured.roomElsewhere);
        expect(measured.roomBelow, `${where}: and as much below it`).toBe(measured.roomElsewhere);
        expect(measured.inside, `${where}: whole on the screen`).toBe(true);
        // One line on a wide screen; on a phone it wraps, and no word is cut.
        if (wide) expect(measured.lines, where).toBe(1);
        else expect(measured.lines, where).toBeLessThanOrEqual(3);
      }
    }
  });

  test('the keyboard reaches "say so" after the other card searches and before the row of links, and shows where it is', async ({ page }) => {
    for (const path of [`${basePath}?game=duo`, `${basePath}credits/`]) {
      await page.goto(path);
      await expect(takeDown(page), path).toHaveCount(1);
      // Everything in the footer that the keyboard stops at, in the order of the page. The stop before
      // "say so" is the last of the other card searches and the stop after it the first of the row of
      // links, or a link of another line of the site's in the same place.
      const stops = page.locator('.kit-footer :is(a[href], button, select, input)');
      const at = await stops.evaluateAll((all) => all.findIndex((stop) => stop.matches('[data-foot="take-down"] a')));
      expect(at, `${path}: "say so" among the footer's stops`).toBeGreaterThan(0);
      const [before, after] = [stops.nth(at - 1), stops.nth(at + 1)];
      const within = (stop: Locator, places: string) => stop.evaluate((element, selector) => Boolean(element.closest(selector)), places);
      expect(await within(before, '.kit-footer nav, .kit-footer .kit-part[data-part="footer"]'), `${path}: before it, the other card searches`).toBe(true);
      expect(await within(after, '.kit-footer .kit-part[data-part="footer"], .kit-footer__links'), `${path}: after it, the row of links`).toBe(true);
      await before.focus();
      await page.keyboard.press('Tab');
      const link = takeDown(page).locator('a');
      await expect(link, `${path}: one press of Tab after the stop before it`).toBeFocused();
      const ring = await link.evaluate((element) => {
        const style = getComputedStyle(element);
        const box = element.getBoundingClientRect();
        return { seen: element.matches(':focus-visible'), style: style.outlineStyle, width: parseFloat(style.outlineWidth), onScreen: box.top >= 0 && box.bottom <= window.innerHeight };
      });
      expect(ring.seen && ring.style !== 'none' && ring.width >= 2, `${path}: the focus is drawn around the link`).toBe(true);
      expect(ring.onScreen, `${path}: the page went to the link`).toBe(true);
      await page.keyboard.press('Tab');
      await expect(after, `${path}: the next press goes on to the stop after it`).toBeFocused();
      await page.keyboard.press('Shift+Tab');
      await expect(link, `${path}: and back`).toBeFocused();
    }
  });

  test('"say so" stays on one row, however wide the line is', async ({ page }) => {
    // The words of a link may end one row and begin the next. The link is then two boxes: its focus ring
    // is in two pieces, and the middle of the box around both lies between the rows, where a press
    // meets no link. Whether that happens goes by the width of the line to the pixel (in a desktop
    // window of 650 px it would, in one of 640 px not), so the line is given every width from the one
    // it has down to the link's own, and the link is asked for its boxes at each.
    await page.goto(`${basePath}credits/`);
    const line = takeDown(page);
    await expect(line).toHaveCount(1);
    const swept = await line.evaluate(async (element) => {
      await document.fonts.ready;
      const link = element.querySelector('a')!;
      const widest = Math.floor(element.getBoundingClientRect().width);
      const narrowest = Math.ceil(link.getBoundingClientRect().width) + 1;
      const twoRows: number[] = [];
      for (let width = widest; width >= narrowest; width -= 1) {
        element.style.width = `${width}px`;
        if (link.getClientRects().length !== 1) twoRows.push(width);
      }
      element.style.width = '';
      return { tried: widest - narrowest + 1, twoRows };
    });
    expect(swept.tried, 'widths of the line that were tried').toBeGreaterThan(200);
    expect(swept.twoRows, 'widths of the line, in px, at which "say so" is on two rows').toEqual([]);
  });

  test('nothing lies over "say so": at 1280, 960, 650, 390, 360 and 320 px wide a press at its middle meets the link', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop', 'the widths are set here: once is enough');
    for (const [width, height] of [[1280, 800], [960, 700], [650, 700], [390, 844], [360, 740], [320, 640]] as const) {
      await page.setViewportSize({ width, height });
      for (const path of [`${basePath}?game=everdell`, `${basePath}credits/`]) {
        const where = `${path} at ${width} px`;
        await page.goto(path);
        const link = takeDown(page).locator('a');
        await link.scrollIntoViewIfNeeded();
        const met = await link.evaluate((element) => {
          const box = element.getBoundingClientRect();
          const at = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
          // A link on two rows has no middle to press: that is said first, so that it is not taken
          // for something lying over the link.
          return { rows: element.getClientRects().length, link: at === element, onScreen: box.top >= 0 && box.bottom <= window.innerHeight && box.left >= 0 && box.right <= window.innerWidth };
        });
        expect(met.rows, `${where}: "say so" on one row`).toBe(1);
        expect(met, where).toEqual({ rows: 1, link: true, onScreen: true });
        expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${where}: the page is no wider than the screen`).toBeLessThanOrEqual(0);
      }
    }
  });
});

test.describe('the publisher\'s documents on the credits page', () => {
  // The site says of its card data "as the publisher's documents stood on" a day. The credits page names
  // those documents, each with its address, the day it was downloaded, its size and its SHA-256, so that a
  // visitor can tell the version of each. The rows are the record's (`documents` in
  // data/everdell-data.json): the page is compared with the file here, value by value. The list is the data
  // repository's list of sources, whole, and not every document in it gave the entries something: the
  // words over the rows say how many the entries cite and what the others are.
  const section = (page: Page) => page.locator('[data-documents]');
  const rows = (page: Page) => page.locator('[data-documents] [data-documents-row]');
  /** "5,150,202" for 5150202: the digits in threes, worked out by another way than the page's. */
  const inThrees = (count: number) => String(count).replace(/\B(?=(\d{3})+$)/g, ',');

  test('one row for each of the fifteen documents: its title, its address as a link, the day, the size and the SHA-256 of the record', async ({ page, watch }) => {
    expect(record.documents.length, 'the documents of the record').toBe(15);
    await page.goto(`${basePath}credits/`);
    await expect(page.locator('[data-credits]')).toBeVisible();
    await expect(section(page).locator('h3')).toHaveText('The publisher\'s documents');
    await expect(section(page).locator('[data-documents-stood]')).toHaveText(`Card data as the publisher's documents stood ${stoodWhen()}.`);
    // The entries cite four of the fifteen, counted here from the entries; the others are rulebooks.
    const cited = record.documents.filter((document) => cards.some((card) => card.doc === document.id));
    expect(cited.map((document) => document.id)).toEqual(['archive', 'duo-index', 'emerland-index', 'promo-page']);
    const about = section(page).locator('[data-documents-about]');
    await expect(about).toHaveText(
      `${record.documents.length} documents of the publisher, each with its address, the day it was downloaded, its size and its SHA-256 checksum. ` +
        `The entries cite ${cited.length} of them: ${cited.map((document) => document.title).join('; ')}. The other ${record.documents.length - cited.length} are rulebooks. ` +
        'For the card data they were used for counts of cards, for rules of the game and for checks, or not at all: those are listed for reference. ' +
        'A file with another checksum is another version of the document. The links to them were not checked when the site was built.',
    );
    // What the sentence gives as the documents the entries cite are those documents, each by the title
    // of its row.
    const named = /The entries cite \d+ of them: (.*?)\. The other /.exec((await about.textContent()) ?? '')?.[1]?.split('; ');
    expect(named, 'the documents the sentence names').toEqual(cited.map((document) => document.title));
    for (const document of cited) {
      await expect(section(page).locator(`[data-documents-row="${document.id}"] [data-documents-name]`)).toHaveText(document.title);
    }
    // The sentence names them and does not point at the links under the list, because those are more
    // documents than the four. Every link under the list that leads to a document of the record, to
    // the file or to a page of it (`#page=…`): the notice in the footer has the four, and above it
    // "What goes together" has three rulebooks that no entry cites.
    const under = await section(page).evaluate((list) =>
      [...list.ownerDocument.querySelectorAll('a[href]')]
        .filter((link) => !list.contains(link) && (list.compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0)
        .map((link) => ({ href: link.getAttribute('href') ?? '', part: link.closest('[data-about]') ? 'about' : link.closest('.kit-footer') ? 'footer' : 'elsewhere' })),
    );
    const linked = (part: string) =>
      under.filter((link) => link.part === part).flatMap((link) => record.documents.filter((document) => document.url === link.href.replace(/#page=\d+$/, '')).map((document) => document.id));
    expect(linked('footer'), 'the documents the notice links').toEqual(cited.map((document) => document.id));
    expect(linked('about'), 'the documents "What goes together" links').toEqual(['gilded', 'duo-rules', 'emerland-rules']);
    expect(linked('elsewhere'), 'a document linked under the list by another part').toEqual([]);
    for (const id of linked('about')) expect(cited.map((document) => document.id), `${id}: no entry cites it`).not.toContain(id);
    for (const document of record.documents) {
      await expect(page.locator(`.kit-footer a[href="${document.url}"]`), document.id).toHaveCount(cited.includes(document) ? 1 : 0);
    }
    // No words of the page have every document of the list read for the card data: the data repository
    // says of two of them that it did not use them.
    await expect(page.locator('.kit-page')).not.toContainText(/read for the card data|documents that were read/);
    await expect(page.locator('[data-credits]')).toContainText('Under these lists stand the publisher\'s documents, each with its checksum.');
    await expect(rows(page)).toHaveCount(15);
    const shown = await rows(page).evaluateAll((items) =>
      items.map((item) => {
        const words = (selector: string) => item.querySelector(selector)?.textContent ?? null;
        const link = item.querySelector<HTMLAnchorElement>('a[data-documents-address]');
        return {
          id: (item as HTMLElement).dataset.documentsRow,
          title: words('[data-documents-name]'),
          address: link?.textContent ?? null,
          leadsTo: link?.getAttribute('href') ?? null,
          links: item.querySelectorAll('a').length,
          day: words('[data-documents-day]'),
          size: words('[data-documents-size]'),
          sha256: words('code[data-documents-sha256]'),
          webPage: words('[data-documents-webpage]'),
        };
      }),
    );
    expect(shown).toEqual(
      record.documents.map((document) => ({
        id: document.id,
        title: document.title,
        address: document.url,
        leadsTo: document.url,
        links: 1,
        day: sayDay(document.fetched),
        size: `${inThrees(document.bytes)} bytes`,
        sha256: document.sha256,
        // A web page is saved anew with every download: its row says what the checksum is of.
        webPage: document.pages === null ? 'A web page: the checksum is of the page as it was saved that day, and a later download is not the same bytes.' : null,
      })),
    );
    expect(record.documents.filter((document) => document.pages === null).map((document) => document.id)).toEqual(['promo-page']);
    for (const document of record.documents) expect(document.sha256, `${document.id}: a whole SHA-256`).toMatch(/^[0-9a-f]{64}$/);
    // The list stands under the kit's credits and above what goes together, and each row names its values.
    const order = await page.evaluate(() => {
      const top = (selector: string) => document.querySelector(selector)!.getBoundingClientRect().top;
      return [top('[data-credits]'), top('[data-documents]'), top('[data-about]'), top('.kit-footer')];
    });
    expect(order).toEqual([...order].sort((a, b) => a - b));
    await expect(rows(page).first().locator('dt')).toHaveText(['Address', 'Downloaded', 'Size', 'SHA-256']);
    // The list is in the page on every page and shows where the kit has its credits; the parts under the
    // header show where it has its search box. What is not shown is not there for a visitor: no screen
    // reader says it and no key reaches it.
    // A browser that cannot ask the style sheet what the kit has drawn goes by `data-on`, which says the
    // same of the address: it is held here beside what is seen.
    const on = (part: Locator) => part.evaluate((element) => element.hasAttribute('data-on'));
    const above = page.locator('#es-top .es-top');
    await expect(above).toBeHidden();
    expect([await on(section(page)), await on(above)], 'the credits page: the list, the parts under the header').toEqual([true, false]);
    await openGrid(page, '?game=duo');
    await expect(section(page)).toBeHidden();
    await expect(above).toBeVisible();
    expect([await on(section(page)), await on(above)], 'a list').toEqual([false, true]);
    await page.goto(cardPath('base:farm'));
    await expect(dialog(page)).toBeVisible();
    await expect(section(page)).toBeHidden();
    await expect(above).toBeVisible();
    expect([await on(section(page)), await on(above)], 'a card').toEqual([false, true]);
    // An address the site does not know: the page "not found" shows neither.
    watch.allow(/404/);
    await page.goto(`${basePath}no-such-page/`);
    await expect(page.locator('[data-about]')).toBeVisible();
    await expect(section(page)).toBeHidden();
    await expect(above).toBeHidden();
    expect([await on(section(page)), await on(above)], 'not found').toEqual([false, false]);
  });

  test('a checksum is text that can be selected, whole on the screen, and an address leaves the site naming nothing', async ({ page }) => {
    await page.goto(`${basePath}credits/`);
    await expect(rows(page)).toHaveCount(record.documents.length);
    for (const recorded of record.documents) {
      const row = page.locator(`[data-documents-row="${recorded.id}"]`);
      const selected = await row.locator('code').evaluate((code) => {
        const selection = getSelection()!;
        selection.selectAllChildren(code);
        const style = getComputedStyle(code);
        const lines = [...code.getClientRects()];
        return {
          words: selection.toString(),
          cut: style.textOverflow !== 'clip' || style.overflow !== 'visible',
          left: Math.min(...lines.map((line) => line.left)),
          right: Math.max(...lines.map((line) => line.right)),
          screen: document.documentElement.clientWidth,
        };
      });
      expect(selected.words, `${recorded.id}: the checksum, selected`).toBe(recorded.sha256);
      expect(selected.cut, `${recorded.id}: nothing cuts the checksum short`).toBe(false);
      expect(selected.left, `${recorded.id}: on the screen`).toBeGreaterThanOrEqual(0);
      expect(selected.right, `${recorded.id}: on the screen`).toBeLessThanOrEqual(selected.screen);
      await expect(row.locator('a')).toHaveAttribute('rel', 'noreferrer');
    }
  });

  test('the keyboard leads from the cards page to the list, through the note on what is missing, and on into the list', async ({ page }) => {
    await openGrid(page, '?game=duo');
    await page.locator('[data-missing] summary').focus();
    await page.keyboard.press('Enter');
    const link = page.locator('[data-missing] a[data-documents-link]');
    await expect(link).toBeVisible();
    let presses = 0;
    while (presses < 5 && !(await link.evaluate((element) => element === document.activeElement))) {
      await page.keyboard.press('Tab');
      presses += 1;
    }
    await expect(link, 'the link, within five presses of Tab from the note\'s button').toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(new RegExp(`${basePath}credits/#documents$`));
    await expect(page.locator('[data-credits]')).toBeVisible();
    // The page stands at the list, with its heading at the top of the screen, and the keyboard is there too.
    const heading = section(page).locator('h3');
    await expect(heading).toBeFocused();
    await expect.poll(() => heading.evaluate((element) => Math.round(element.getBoundingClientRect().top))).toBeLessThanOrEqual(40);
    expect(await heading.evaluate((element) => element.getBoundingClientRect().top)).toBeGreaterThanOrEqual(0);
    await page.keyboard.press('Tab');
    await expect(rows(page).first().locator('a')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(rows(page).nth(1).locator('a')).toBeFocused();
    // Back leads to the cards, in the game they were in.
    await page.goBack();
    await expect(page.locator('.kit-grid__item').first()).toBeVisible();
    await expect(page).toHaveURL(address('?game=duo'));
    // From the credits page itself the keyboard goes from the last credit on into the list.
    await page.goto(`${basePath}credits/`);
    await expect(rows(page)).toHaveCount(record.documents.length);
    await page.locator('[data-credits] a').last().focus();
    await page.keyboard.press('Tab');
    await expect(rows(page).first().locator('a')).toBeFocused();
  });

  test('the address that names the list shows it on arrival, and a reload leaves the page where the visitor had it', async ({ page }) => {
    await page.goto(`${basePath}credits/#documents`);
    const heading = section(page).locator('h3');
    await expect(heading).toBeVisible();
    await expect.poll(() => heading.evaluate((element) => Math.round(element.getBoundingClientRect().top))).toBeLessThanOrEqual(40);
    expect(await heading.evaluate((element) => element.getBoundingClientRect().top)).toBeGreaterThanOrEqual(0);
    // The visitor goes back up the page and reloads: the kit puts the page where it was, and the list does
    // not take it again.
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.reload();
    await expect(heading).toBeVisible();
    await page.evaluate(async () => {
      await document.fonts.ready;
      for (let frames = 0; frames < 12; frames += 1) await new Promise((resolve) => requestAnimationFrame(resolve));
    });
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => window.scrollY), 'the top of the page, as it was left').toBeLessThanOrEqual(1);
    // The plain address of the credits begins at the top as well.
    await page.goto(`${basePath}credits/`);
    await expect(heading).toBeVisible();
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  });

  test('the list reads at the width of the screen and at 320 px: the page is no wider than the screen', async ({ page }) => {
    const size = page.viewportSize()!;
    for (const width of [size.width, 320]) {
      await page.setViewportSize({ width, height: size.height });
      await page.goto(`${basePath}credits/`);
      await expect(rows(page)).toHaveCount(record.documents.length);
      await page.evaluate(() => document.fonts.ready);
      const measured = await page.evaluate(() => {
        // Asked to go sideways, the page stays: there is nowhere to go.
        window.scrollTo(5000, 0);
        const sideways = window.scrollX;
        window.scrollTo(0, 0);
        const wide = document.documentElement.clientWidth;
        const outside: string[] = [];
        for (const row of document.querySelectorAll<HTMLElement>('[data-documents] [data-documents-row]')) {
          for (const part of row.querySelectorAll('strong, dt, dd, a, code')) {
            for (const line of part.getClientRects()) {
              if (line.left < 0 || line.right > wide + 0.5) outside.push(`${row.dataset.documentsRow}: ${part.tagName.toLowerCase()} from ${Math.round(line.left)} to ${Math.round(line.right)}`);
            }
          }
        }
        const list = document.querySelector('[data-documents]')!.getBoundingClientRect();
        return { sideways, outside, wide, left: list.left, right: list.right };
      });
      expect(measured.sideways, `${width} px: the page scrolled sideways`).toBe(0);
      expect(measured.outside, `${width} px: words outside the screen`).toEqual([]);
      expect(measured.left, `${width} px`).toBeGreaterThanOrEqual(0);
      expect(measured.right, `${width} px`).toBeLessThanOrEqual(measured.wide);
    }
  });
});

test.describe('the look', () => {
  test('a page shows no picture but the symbols, the drawings, the art of a framed card and, on an entry of the list\'s names, the picture a model made for it: the games, the note and an empty search are words', async ({ page }) => {
    // Every picture a page asks for, by its address. The symbols of a text and the signs of a card's
    // frame are files of public/icons, the drawings are files of public/drawn (e2e/theme.spec.ts holds
    // each to its record), a card's own art is a file of public/art with its entry
    // (e2e/cards.spec.ts), and a picture that a model made for an entry beyond the base game is a file
    // of public/ai with its entry, inside the figure that says so (e2e/ai.spec.ts). public/ has no
    // other picture that a page shows.
    const asked: string[] = [];
    page.on('request', (request) => {
      const { pathname } = new URL(request.url());
      if (request.resourceType() === 'image' || /\.(svg|png|jpe?g|webp|avif|gif)$/.test(pathname)) asked.push(pathname);
    });
    await openGrid(page, '?game=everdell');
    /**
     * The pictures inside cards that are neither a symbol of a text, nor a file of the two folders a
     * frame draws from, nor a model's picture in its own figure on an entry that the list names.
     */
    const others = (within: Locator) =>
      within.locator('img:not(.kit-icon)').evaluateAll(
        (images, [base, on]) =>
          images
            .filter((image) => {
              const path = new URL((image as HTMLImageElement).currentSrc || (image as HTMLImageElement).src).pathname;
              if (path.startsWith(`${base}icons/`) || path.startsWith(`${base}art/`)) return false;
              const id = image.closest<HTMLElement>('[data-card-id]')?.dataset.cardId ?? '';
              return !(path.startsWith(`${base}ai/`) && image.closest('figure.es-pic[data-pic="ai"]') !== null && on.includes(id));
            })
            .map((image) => (image as HTMLImageElement).currentSrc || (image as HTMLImageElement).src),
        [basePath, AI_ON_CARDS ? Object.keys(AI_ON) : []] as const,
      );
    expect(await others(page.locator('.kit-grid__item'))).toEqual([]);
    // A card of words has no picture at all, but the one a model made for its name.
    await expect(page.locator('.kit-card:not([data-tone="frame"]) img:not(.kit-icon):not(figure.es-pic[data-pic="ai"] img)')).toHaveCount(0);
    // And a framed card none of that kind: its picture is its printed card's.
    await expect(page.locator('.kit-card[data-tone="frame"] figure.es-pic')).toHaveCount(0);
    // The games are their names and their counts; the note is its words.
    for (const id of ['everdell', 'duo', 'emerland']) {
      await expect(tile(page, id)).toBeVisible();
      await expect(tile(page, id)).toHaveText(new RegExp(`^${text(`value.game.${id}`)}\\s*${inGame(id).length}\\b`));
    }
    await page.locator('[data-missing] summary').click();
    await expect(page.locator('[data-missing] [data-drawn]')).toBeVisible();
    await expect(page.locator('#es-top img')).toHaveCount(0);
    await page.goto(`${cardPath('base:historian')}?game=everdell`);
    await expect(dialog(page)).toBeVisible();
    expect(await others(dialog(page))).toEqual([]);
    // An entry beyond the base game whose name the list does not have: words, and no picture.
    const beyond = cards.filter((card) => card.game === 'everdell' && card.box !== 'base' && !(card.id in AI_ON));
    const plain = beyond.find((card) => card.id === 'pearlbrook:ferry-ferret') ?? beyond.find((card) => card.kind === 'critter' || card.kind === 'construction') ?? beyond[0]!;
    await page.goto(`${cardPath(plain.id)}?game=everdell`);
    await expect(dialog(page)).toBeVisible();
    await expect(dialog(page).locator('img:not(.kit-icon)')).toHaveCount(0);
    // A search that finds nothing: its words, and nothing drawn before them.
    await page.goto(`${basePath}?game=everdell&find=zzqxjv`);
    await expect(page.locator('[data-empty]')).toBeVisible();
    await expect(page.locator('[data-empty] img')).toHaveCount(0);
    expect(await page.evaluate(() => getComputedStyle(document.querySelector('[data-empty]')!, '::before').content)).toBe('none');
    await page.waitForLoadState('networkidle');
    expect(asked.length).toBeGreaterThan(0);
    const art = new Set(sources.flatMap((entry) => (entry.ground && entry.file ? [basePath + entry.file.replace(/^public\//, '')] : [])));
    // A model's picture for a card: a file of public/ai whose entry says that a model made it, asked for only while cards show such pictures.
    const forCards = new Set(AI_ON_CARDS ? sources.flatMap((entry) => (entry.madeByModel && entry.file?.startsWith('public/ai/') ? [basePath + entry.file.replace(/^public\//, '')] : [])) : []);
    expect(
      asked.filter((path) => !path.startsWith(`${basePath}drawn/`) && !path.startsWith(`${basePath}icons/`) && !art.has(path) && !forCards.has(path)),
      'pictures asked for beside the drawings, the symbols, the art on the record and the pictures a model made for the list\'s names',
    ).toEqual([]);
    // The build has a folder of pictures for each kind it holds, and no other: the cards' art while it is
    // shown, the pictures a model made for cards while the list holds one.
    const built = (folder: string) => existsSync(join(dirname(fileURLToPath(import.meta.url)), `../dist/${folder}`));
    expect(built('art')).toBe(onGround.length > 0);
    expect(built('ai')).toBe(Object.keys(AI_FILES).length > 0);
  });

  test('the script ships the documents, the days and the count of the data, and not the record around them', () => {
    // data/everdell-data.json is for a reader of the repository and for the tests. The page shows three
    // values of it: the list of the documents (the credits page), the days they were downloaded and the
    // count of the entries. A default import of the file in src/game would put the rest into every visitor's
    // download as well: the commit the entries were copied from, the checksums of the files the import
    // reads and writes.
    const app = join(dirname(fileURLToPath(import.meta.url)), '../dist/app');
    const scripts = readdirSync(app).filter((file) => file.endsWith('.js'));
    expect(scripts.length).toBeGreaterThan(0);
    const whole = scripts.map((file) => readFileSync(join(app, file), 'utf8')).join('\n');
    expect(whole.includes(record.commit), 'the commit of the data repository').toBe(false);
    expect(whole.includes(record.documentsWritten), 'the checksum of the list of documents').toBe(false);
    for (const [file, sha256] of [...Object.entries(record.written), ...Object.entries(record.files)]) {
      expect(whole.includes(sha256), `the checksum of ${file}`).toBe(false);
    }
    // The list is shipped once, as the record has it.
    for (const document of record.documents) {
      expect(whole.split(document.sha256).length - 1, `the checksum of ${document.id}`).toBe(1);
      expect(whole.includes(document.url), `the address of ${document.id}`).toBe(true);
    }
  });

  test('every page written at build time ends with the notice, the line that the site is not official first, and says it once', async ({ request, browser, baseURL }) => {
    // What a crawler, a link preview's reader and a visitor without scripts get: the pages as the build wrote them.
    const escaped = (words: string) => words.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const begins = `<footer class="kit-static kit-static--notice" data-notice><p>${NOT_OFFICIAL}</p><p>Eversearch is a fan site, not endorsed by the publisher, Tabletop Tycoon, Inc. (Tycoon Games), or by Starling Games, its imprint.`;
    // Every HTML file of the build, read from the folder: 599 entries, the credits, the front page, 404.html.
    const dist = join(dirname(fileURLToPath(import.meta.url)), '../dist');
    const pages = (readdirSync(dist, { recursive: true }) as string[]).filter((file) => file.endsWith('.html'));
    expect(pages.length).toBe(cards.length + 3);
    for (const file of pages) {
      const html = readFileSync(join(dist, file), 'utf8');
      const at = html.indexOf(begins);
      expect(at, `${file}: the notice, with the line first`).toBeGreaterThan(html.indexOf('</main>'));
      expect(html.split(NOT_OFFICIAL).length - 1, `${file}: the line, once`).toBe(1);
      expect(html.split('belong to the publisher').length - 1, `${file}: whose game it is, once`).toBe(1);
      expect(html, `${file}: a second wording of the notice, beside the kit's`).not.toMatch(/not affiliated with or endorsed by/i);
      for (const id of ['archive', 'duo-index', 'emerland-index', 'promo-page']) {
        expect(html.slice(at), `${file}: a link to ${id}`).toContain(`<a href="${DOCUMENTS[id]!.url}">${text(`value.doc.${id}`)}</a>`);
      }
    }
    // The same over the wire, for an entry of each game, one with marked letters in its name and one without text.
    // König Der Säfte: its address keeps every letter, plain.
    expect(cardPath('promo:konig-der-safte')).toBe(`${basePath}card/konig-der-safte/`);
    for (const id of ['base:fool', 'duo:harvester', 'emerland:thatcher', 'promo:konig-der-safte', 'nightweave-activity:winter-activity-1']) {
      const response = await request.get(cardPath(id));
      expect(response.status(), id).toBe(200);
      const html = await response.text();
      expect(html, id).toContain(begins);
      // The entry's own lines and its description begin with the entry, not with a notice.
      expect(html, `the text of the page of ${id}`).toMatch(/<ul><li>Game: Everdell[^<]*<\/li>/);
      expect(html, `the description of ${id}`).toMatch(/<meta name="description" content="Game: Everdell/);
    }
    const credits = await (await request.get(`${basePath}credits/`)).text();
    expect(credits).toContain(begins);
    expect(credits).toMatch(/<h1>Credits<\/h1><section data-model><h2>Made by an AI model<\/h2>/);
    const front = await (await request.get(basePath)).text();
    expect(front).toMatch(/<meta name="description" content="[^"]*An unofficial fan site\./);
    expect(front).toMatch(new RegExp(`<noscript><p>${escaped(text('page.noScript'))}</p></noscript></main>${escaped(begins)}`));

    // And as a visitor without scripts sees it: the line is the first of the notice, in the page's ink,
    // centred, at the size it has in the footer.
    const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
    await context.route(ANALYTICS, (route) => route.abort());
    await keepAtHome(context, baseURL);
    const plain = await context.newPage();
    for (const at of [basePath, cardPath('base:fool'), `${basePath}credits/`]) {
      await plain.goto(at);
      const line = plain.locator('[data-notice] > p').first();
      await expect(line, at).toHaveText(NOT_OFFICIAL);
      await expect(line, at).toBeVisible();
      const style = await line.evaluate((element) => {
        const computed = getComputedStyle(element);
        return { fontSize: computed.fontSize, lineHeight: computed.lineHeight, fontWeight: computed.fontWeight, textAlign: computed.textAlign, own: computed.color === getComputedStyle(document.body).color };
      });
      expect(style, at).toEqual({ fontSize: '16px', lineHeight: '24px', fontWeight: '400', textAlign: 'center', own: true });
      // The four paragraphs of the notice, and the kit's one about what a model made, with the way to the credits.
      await expect(plain.locator('[data-notice] > p'), at).toHaveCount(5);
      await expect(plain.locator('[data-notice] > p').nth(3), at).toHaveText(PICTURES);
      await expect(plain.locator('[data-notice] > p[data-model-notice]'), at).toHaveText(`${AI_MADE} ${text('footer.credits')}`);
    }
    await context.close();
  });

  test('the credits list the cards\' own art under the site\'s heading, with the plain statement that no licence was given, and in no other list; what a model made stands under a heading of its own, each as what it is', async ({ page }) => {
    await page.goto(`${basePath}credits/`);
    await expect(page.locator('[data-credits]')).toContainText('The background and the ornaments are AI-made for this site and are not the game\'s art');
    // The cards' art: the kit's group for pictures on a ground, under the heading and the sentence the
    // site words. No licence was given for them, and the group says so; with the art switched off the
    // page has no such group. They are in no list that names a licence ("Pictures"), in no list of
    // what is shown with someone's permission, and not among what a model made.
    const art = page.locator('[data-credits] [data-ground]');
    await expect(page.locator('[data-credits] [data-open="art"]')).toHaveCount(0);
    await expect(art).toHaveCount(onGround.length > 0 ? 1 : 0);
    await expect(page.locator('[data-credit^="public/art/"]')).toHaveCount(onGround.length);
    if (onGround.length > 0) {
      await expect(art.locator('h2, h3').first()).toHaveText(text('credits.ground.title'));
      await expect(art).toContainText('No licence was given for them and nobody was asked.');
      await expect(art).toContainText('removed the same day if the publisher asks');
      await expect(art.locator('[data-credit^="public/art/"]')).toHaveCount(onGround.length);
      await expect(art.locator('[data-ground-owner]').first()).toContainText('Tabletop Tycoon, Inc.');
      // The lines of the entries: the credit of a card's picture and of a critter's face, each said once, and the ground after each.
      for (const credit of new Set(onGround.map((entry) => entry.credit))) await expect(art.locator('[data-credit-line]').filter({ hasText: credit })).toHaveCount(1);
      await expect(art.locator('[data-ground-words]').first()).toHaveText(onGround[0]!.ground!.words);
      await expect(art).not.toContainText(/AI-made|with permission|licensed/i);
      await expect(page.locator('[data-credits] [data-model] [data-credit^="public/art/"]')).toHaveCount(0);
    }
    // What a model made is in no list that names a licence: the site's pictures are all of that kind.
    await expect(page.locator('[data-credits] [data-open="site"]')).toHaveCount(0);
    const made = page.locator('[data-credits] [data-model]');
    await expect(made).toHaveCount(1);
    // The pictures that a model made for cards beyond the base game stand there, each file with its
    // entry, and never among the cards' own art: the page says of them what they are while the site
    // holds one, and nothing without.
    const forCards = sources.filter((entry) => entry.madeByModel && entry.file?.startsWith('public/ai/'));
    expect(forCards.length).toBe(Object.values(AI_FILES).reduce((sum, files) => sum + files.length, 0));
    await expect(page.locator('[data-credit^="public/ai/"]')).toHaveCount(forCards.length);
    await expect(made.locator('[data-credit^="public/ai/"]')).toHaveCount(forCards.length);
    await expect(art.locator('[data-credit^="public/ai/"]')).toHaveCount(0);
    if (forCards.length > 0) {
      await expect(page.locator('[data-credits]')).toContainText('The pictures for cards beyond Everdell\'s base game stand there as well: an image model generated them for this site, and they are not the game\'s art.');
      await expect(made).toContainText('generated by an image model from words alone: no printed card was read for them. No person drew any of these.');
      // Nobody compared a picture with a printed card: the page says neither that one shows what the card shows nor that it does not.
      await expect(page.locator('[data-credits]')).not.toContainText(/what (a|the|its) printed card shows/);
    } else await expect(page.locator('[data-credits]')).not.toContainText(/image model|pictures for cards/);
    // The site's icon, which every page names: the sprig on a tile.
    await expect(made.locator(`[data-credit="public/${game.site.icon}"]`)).toHaveCount(1);
    // The picture a link to the site is shown with: AI-made, and not the game's art (e2e/theme.spec.ts holds it to its record).
    const preview = made.locator('[data-credit="public/preview.jpg"]');
    await expect(preview.locator('strong')).toHaveText('Link preview picture');
    await expect(preview.locator('[data-model-by]')).toHaveText(/^written as code by the AI model /);
    await expect(preview.locator('[data-credit-line]')).toHaveText(/^AI-made for this site: .+ Not the game's art\.$/);
  });

  test('the symbols are drawings that a model wrote, each with its credit; a card colour is a plain mark; the note opens with a character', async ({ page, request }) => {
    // The symbols of a text: each a file of public/icons, loaded, with the words of the config beside it for a screen reader.
    const levy = cardById('nightweave-plot:web-levy');
    const tokens = [...new Set([...(levy.text as string).matchAll(/\[([a-z0-9]+)\]/g)].map((match) => match[1]!))];
    expect(tokens.length).toBeGreaterThan(3);
    await page.goto(`${cardPath(levy.id)}?game=everdell`);
    await expect(dialog(page)).toBeVisible();
    for (const token of tokens) {
      const icon = dialog(page).locator(`img.kit-icon[src$="/icons/${token}.svg"]`).first();
      await expect(icon).toHaveAttribute('alt', game.icons[token]!.alt);
      const width = await icon.evaluate(async (image: HTMLImageElement) => {
        await image.decode();
        return image.naturalWidth;
      });
      expect(width, `[${token}]`).toBeGreaterThan(0);
    }
    // The file as it is served says of itself what it is, so the words travel with the sign: made by a
    // model, and after the look of the printed symbol, or, of the one that follows none, a figure of the site's own.
    // The two marks of a second language are no signs and no model's work: each is an icon of an open
    // set, and its file says whose, in the words of its entry on the record.
    const twoMarks = Object.values(game.marks ?? {});
    const signs = Object.keys(game.icons).filter((token) => !twoMarks.includes(token));
    expect(twoMarks.length).toBe(2);
    expect(signs.length).toBe(Object.keys(game.icons).length - 2);
    for (const token of signs) {
      const file = await (await request.get(`${basePath}icons/${token}.svg`)).text();
      expect(file, token).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="[\d. ]+"[^>]*><!-- [^:<>]+: AI-made\. Drawn in code by an AI model for Eversearch\. /);
      expect(file, token).toContain(token === 'nightweave' ? "A figure of this site's own: it does not follow the game's figure, and no file of the game was copied or traced." : 'It follows the look of the symbol in the printed game; no file of the game was copied or traced.');
      expect(file, token).not.toMatch(/<text|<image|<script|href\s*=/i);
    }
    for (const token of twoMarks) {
      const file = await (await request.get(`${basePath}icons/${token}.svg`)).text();
      const { credit } = sources.find((source) => source.file === `public/icons/${token}.svg`)!;
      expect(file, token).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="[\d. ]+"><!-- /);
      expect(file, token).toContain(`><!-- ${credit} --><path `);
      expect(file, token).not.toMatch(/AI-made|AI model|<text|<image|<script|href\s*=/i);
    }
    // A card is a light sheet on the light page and on the dark one: a sign on it is as the file has it on both.
    await expect(dialog(page).locator('img.kit-icon').first()).toHaveCSS('filter', 'none');
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect(dialog(page).locator('img.kit-icon').first()).toHaveCSS('filter', 'none');
    await page.emulateMedia({ colorScheme: 'light' });

    // A card colour: a round mark of that colour and its name. No picture, and nothing painted but one colour.
    await openGrid(page, '?game=emerland');
    const marks = page.locator('.kit-card .es-colour');
    await expect(marks.first()).toBeVisible();
    await expect(page.locator('.es-colour img')).toHaveCount(0);
    const painted = await page.locator('.kit-card .es-swatch').evaluateAll((swatches) =>
      swatches.map((swatch) => {
        const style = getComputedStyle(swatch);
        return { colour: (swatch as HTMLElement).dataset.colour, background: style.backgroundColor, image: style.backgroundImage, clip: style.clipPath, width: swatch.getBoundingClientRect().width };
      }),
    );
    expect(painted.length).toBeGreaterThan(3);
    for (const mark of painted) {
      expect(mark.image, mark.colour).toBe('none');
      expect(mark.clip, mark.colour).toBe('none');
      expect(mark.background, mark.colour).not.toBe('rgba(0, 0, 0, 0)');
      expect(mark.width, mark.colour).toBeGreaterThanOrEqual(10);
    }
    // One colour of paint per card colour.
    const paintOf = new Map(painted.map((mark) => [mark.colour, mark.background]));
    expect(new Set(paintOf.values()).size).toBe(paintOf.size);
    expect(paintOf.size).toBeGreaterThan(1);
    // The chips of the colour filter have the same mark and no picture.
    await openFilters(page);
    const chips = page.locator('.kit-filter[data-filter="colour"] .kit-chip');
    await expect(chips.first()).toBeVisible();
    await expect(chips.locator('img')).toHaveCount(0);
    for (const [colour, paint] of paintOf) {
      const chip = await page.locator(`.kit-filter[data-filter="colour"] .kit-chip[data-value="${colour}"]`).evaluate((element) => {
        const style = getComputedStyle(element, '::before');
        return { background: style.backgroundColor, image: style.backgroundImage };
      });
      expect(chip, colour).toEqual({ background: paint, image: 'none' });
    }

    // The mark before "what is missing" is a character of the page's type: a plus, and a minus once it is open.
    await openGrid(page, '?game=everdell');
    const summary = page.locator('[data-missing] summary');
    const before = () =>
      summary.evaluate((element) => {
        const style = getComputedStyle(element, '::before');
        return { content: style.content, transform: style.transform, border: style.borderTopWidth };
      });
    // The character is for the eye: its spoken text is empty, so the summary is called by its words alone.
    expect(await before()).toEqual({ content: '"+" / ""', transform: 'none', border: '0px' });
    await expect(summary).toHaveAccessibleName(text('es.missing.summary'));
    await summary.click();
    // The open note says whose the symbols are and what the background is.
    await expect(page.locator('[data-missing] [data-symbols]')).toHaveText(text('es.missing.symbols'));
    expect(text('es.missing.symbols')).toBe('The symbols are drawings that an AI model wrote as code after the look of the game\'s own symbols, which are the publisher\'s design; the spider of the Nightweave is this site\'s own figure. No file of the game is in them; the credits page names each one.');
    await expect(page.locator('[data-missing] [data-drawn]')).toHaveText(text('es.missing.drawn'));
    // While cards show pictures that a model made (the list holds one, and the setting is on), the sentence names them too.
    expect(text('es.missing.drawn')).toBe(
      AI_ON_CARDS
        ? 'The background, the ornaments and the pictures on some cards beyond Everdell\'s base game are AI-made for this site and are not the game\'s art; the credits page names them.'
        : 'The background and the ornaments are AI-made for this site and are not the game\'s art; the credits page names them.',
    );
    // And of the 48 cards in the printed card's frame: where the frame's values were read, and, while the art is shown, whose the pictures are.
    await expect(page.locator('[data-missing] [data-frame]')).toHaveText(onGround.length > 0 ? `${text('es.missing.frame')} ${text('es.missing.art')}` : text('es.missing.frame'));
    // And of the values from players' card lists, in one sentence (e2e/players.spec.ts has its words).
    await expect(page.locator('[data-missing] [data-from-players]')).toBeVisible();
    await expect(page.locator('[data-missing] .es-missing__data')).toHaveCount(5);
    expect(await before()).toEqual({ content: '"\u2212" / ""', transform: 'none', border: '0px' });
    await expect(summary).toHaveAccessibleName(text('es.missing.summary'));

    // The credits list each sign under the heading for what a model made: the model in an author's
    // place, the line that says after what it was drawn, the owner's ruling. No sign stands in a list
    // that names a licence, and none names one.
    await page.goto(`${basePath}credits/`);
    await expect(page.locator('[data-credits]')).toContainText('each is a drawing that an AI model wrote as code, all but the spider of the Nightweave after the look of the game\'s own, which is the publisher\'s design');
    const made = page.locator('[data-credits] [data-model]');
    await expect(made).toHaveCount(1);
    const icons = page.locator('[data-credit^="public/icons/"]');
    await expect(icons).toHaveCount(Object.keys(game.icons).length);
    await expect(made.locator('[data-credit^="public/icons/"]')).toHaveCount(signs.length);
    // The one list of icons under a licence has the two marks and no sign: each is an artist's work,
    // with the artist, the line the set asks for, the licence and no word of a model.
    const open = page.locator('[data-credits] [data-open="icon"]');
    await expect(open).toHaveCount(1);
    expect(await open.locator('[data-credit]').evaluateAll((entries) => entries.map((entry) => (entry as HTMLElement).dataset.credit))).toEqual(twoMarks.map((token) => `public/icons/${token}.svg`));
    for (const token of twoMarks) {
      const source = sources.find((one) => one.file === `public/icons/${token}.svg`)!;
      const entry = open.locator(`[data-credit="${source.file}"]`);
      await expect(entry.locator('strong'), token).toHaveText(source.title);
      await expect(entry, token).toContainText(source.author);
      await expect(entry.locator('[data-credit-line]'), token).toHaveText(source.credit);
      await expect(entry.locator(`a[href="${source.licenceUrl}"]`), token).toHaveText(source.licence!);
      await expect(entry.locator(`a[href="${source.source}"]`), token).toHaveCount(1);
      await expect(entry, token).not.toContainText(/AI-made|AI model/);
      await expect(made.locator(`[data-credit="${source.file}"]`), token).toHaveCount(0);
    }
    const AFTER_THE_GAME = "AI-made for this site: drawn as code by an AI model after the look of the game's own symbol, which is the publisher's design. No file of the game is in it.";
    const OWN_FIGURE = "AI-made for this site: drawn as code by an AI model. A figure of this site's own, not drawn after the game's figure. No file of the game is in it.";
    for (const token of signs) {
      const file = `public/icons/${token}.svg`;
      const entry = made.locator(`[data-credit="${file}"]`);
      await expect(entry, token).toHaveCount(1);
      await expect(entry.locator('strong'), token).toHaveText(sources.find((source) => source.file === file)!.title);
      // What the signs of one line share is said once, for all of them: the line of a sign stands in
      // its own entry, or in the group it is a member of.
      const said = await entry.evaluate((element) => {
        const among = element.closest('[data-credit-group]') ?? element;
        const words = (selector: string) => [...among.querySelectorAll(selector)].map((one) => one.textContent ?? '');
        return { line: words('[data-credit-line]'), by: words('[data-model-by]'), ruling: words('[data-permission-by]'), licences: among.querySelectorAll('a[href*="creativecommons.org"], a[href*="/licenses/"]').length };
      });
      expect(said.line, token).toEqual([token === 'nightweave' ? OWN_FIGURE : AFTER_THE_GAME]);
      expect(said.by, token).toHaveLength(1);
      expect(said.by[0], token).toMatch(/^written as code by the AI model \S/);
      expect(said.ruling, token).toEqual([`Shown by the decision of ${sources.find((source) => source.file === file)!.permission!.by}`]);
      expect(said.licences, token).toBe(0);
    }
    // There the signs stand on the page's own sheet, light on the one page and dark on the other, as their files have them.
    const small = made.locator('[data-credit^="public/icons/"]').first().locator('img.kit-credits__thumb--icon');
    await expect(small).toHaveCount(1);
    await expect(small).toHaveCSS('filter', 'none');
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect(small).toHaveCSS('filter', 'none');
    await page.emulateMedia({ colorScheme: 'light' });
  });

  test('with a mouse, the first card is within 40 presses of Tab from the search box in every game', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop', 'the filter panel is open on a wide screen only');
    // The kit holds the list of all three to this; Everdell, with the most filters, is where it is tight.
    for (const query of [ALL_THREE, '?game=everdell', '?game=duo', '?game=emerland']) {
      await openGrid(page, query);
      await page.locator('#kit-search').focus();
      let presses = 0;
      let reached = false;
      while (!reached && presses < 60) {
        await page.keyboard.press('Tab');
        presses += 1;
        reached = await page.evaluate(() => Boolean(document.activeElement?.closest('.kit-grid__item')));
      }
      expect(presses, query).toBeLessThanOrEqual(40);
    }
    // Everdell's promo cards are one box and one kind: with the box offered, the kind is not, unless it is on.
    await openGrid(page, '?game=everdell');
    await expect(page.locator('[data-filter="box"] [data-value="promo"]')).toBeVisible();
    await expect(page.locator('[data-filter="kind"] [data-value="promo"]')).toBeHidden();
    await openGrid(page, '?game=everdell&kind=promo');
    await expect(page.locator('[data-filter="kind"] [data-value="promo"]')).toBeVisible();
    // On the list of all three no box is offered, and the kind is.
    await page.evaluate((key) => localStorage.removeItem(key), GAME_KEY);
    await openList(page);
    await expect(page.locator('[data-all-games]')).toBeVisible();
    await expect(page.locator('[data-filter="kind"] [data-value="promo"]')).toBeVisible();
  });

  test('the first row of cards is on the first screen with the name of each, and whole where the cards are words on a sheet', async ({ page }, testInfo) => {
    const screen = page.viewportSize()!.height;
    const firstCard = () =>
      page.locator('.kit-grid__item').first().evaluate((item) => {
        const box = item.getBoundingClientRect();
        return { top: box.top, height: box.height, name: item.querySelector('.kit-card__title a')!.getBoundingClientRect().bottom };
      });
    for (const query of [ALL_THREE, '?game=everdell', '?game=duo', '?game=emerland']) {
      await openGrid(page, query);
      await page.evaluate(() => document.fonts.ready);
      const card = await firstCard();
      // What a player came for is the cards. A list that can hold a card in the printed card's frame
      // gives every card the printed card's height (src/game/place.ts), which is more than the screen
      // has left under the filters: there the first row shows each card's picture and its name, and
      // its text is a scroll away. Everdell has the most filters above the list and the least room.
      const tall = card.height > SHEET_HEIGHT;
      expect(tall, `the taller place at ${query}`).toBe(tallList(query));
      expect(card.name, `where the name of the first card ends at ${query}`).toBeLessThanOrEqual(screen);
      // A list of words on sheets has its first row whole on the first screen.
      if (!tall) expect(card.top + card.height, `where the first card ends at ${query}`).toBeLessThanOrEqual(screen);
      if (testInfo.project.name !== 'phone') continue;
      // On a phone a game takes no more room above the list than all three do: the count shares a line with the order.
      expect(await page.locator('.kit-results').evaluate((row) => row.getBoundingClientRect().height), query).toBeLessThan(60);
    }
    if (testInfo.project.name !== 'phone') return;
    // What a finger presses is 44 px high: the site's own controls as the kit's chips.
    await openGrid(page, '?game=everdell');
    for (const control of ['.es-with select', '.es-missing summary', '.es-switch__game']) {
      const height = await page.locator(control).first().evaluate((element) => element.getBoundingClientRect().height);
      expect(height, control).toBeGreaterThanOrEqual(44);
    }
    // With a filter on, the count says "of 599 in the three games" and has a line of its own; "Clear all"
    // stands beside the sort order. Left to wrap as it fits, on a wider phone the count shares its line
    // with "Clear all", the sort order takes a third line, and the list begins 17 px lower.
    await page.setViewportSize({ width: 414, height: 844 });
    await openGrid(page, '?game=duo&kind=critter');
    await page.evaluate(() => document.fonts.ready);
    const bar = await page.evaluate(() => {
      const top = (selector: string) => Math.round(document.querySelector(selector)!.getBoundingClientRect().top);
      return { count: top('.kit-results__count'), clear: top('.kit-results__clear'), sort: top('.kit-results__sort'), height: document.querySelector('.kit-results')!.getBoundingClientRect().height };
    });
    expect(bar.clear, '"Clear all" stands under the count, at 414 px').toBeGreaterThan(bar.count + 10);
    expect(Math.abs(bar.clear - bar.sort), '"Clear all" and the sort order share a line, at 414 px').toBeLessThan(20);
    expect(bar.height, 'the bar above the list is two lines, at 414 px').toBeLessThan(80);
  });

  test('a sort order that changes nothing in a game is not offered there', async ({ page }) => {
    const offered = async () => {
      const options = await page.locator('.kit-results__sort option').evaluateAll((all) => all.map((option) => [(option as HTMLOptionElement).value, getComputedStyle(option).display] as const));
      return options.filter(([, display]) => display !== 'none').map(([value]) => value);
    };
    await openList(page);
    expect(await offered()).toEqual(['kind', 'name', 'box', 'points']);
    await openGrid(page, '?game=everdell');
    expect(await offered()).toEqual(['kind', 'name', 'box']);
    await openGrid(page, '?game=duo');
    expect(await offered()).toEqual(['kind', 'name']);
    // One kind: the order by kind, which a list has without a choice, is the order by name there.
    await openGrid(page, '?game=emerland');
    expect(await offered()).toEqual(['kind', 'points']);
    // Emerland's list gives the points of every card: the order by points is a real one there.
    await page.locator('.kit-results__sort select').selectOption('points');
    await expect(page).toHaveURL(address('?game=emerland&sort=points'));
    const most = Math.max(...inGame('emerland').map((card) => Number(card.points)));
    await expect.poll(async () => Number(cardById((await shownIds(page))[0]!).points)).toBe(most);
  });

  test('what stands above the list on a phone does not follow the pointer', async ({ page, browser }, testInfo) => {
    test.skip(testInfo.project.name !== 'phone', 'the phone is where the test browser plays a finger');
    // A browser that plays a phone says "pointer: coarse", and stops saying so at the moment a page is left.
    // A rule for fingers on anything above the list then moves the list at that moment, by 4 px for the
    // site's two controls there. So their height goes by the width of the screen (theme.css), and the list
    // stands where it stands, finger or mouse.
    const top = async (target: Page, query: string) => {
      await target.goto(`${basePath}${query}`);
      await expect(target.locator('.kit-grid__item').first()).toBeVisible();
      await target.evaluate(() => document.fonts.ready);
      return target.evaluate(() => Math.round((document.querySelector('#cards')!.getBoundingClientRect().top + window.scrollY) * 100) / 100);
    };
    const coarse = (target: Page) => target.evaluate(() => matchMedia('(pointer: coarse)').matches);
    const context = await browser.newContext({ baseURL: testInfo.project.use.baseURL, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: false });
    await context.route(ANALYTICS, (route) => route.abort());
    await keepAtHome(context, testInfo.project.use.baseURL);
    // Should the site ever have Google Analytics: the question about it stands in the page above the list
    // until it is answered, and this second browser has to have answered it, as the first one has (the
    // kit's fixtures). The count without cookies asks nothing and puts nothing above the list.
    if (game.analytics) await context.addInitScript((key) => localStorage.setItem(key, 'denied'), siteKey(game, 'consent'));
    const mouse = await context.newPage();
    for (const query of [ALL_THREE, '?game=everdell', '?game=everdell&with=base-farm', '?game=duo&kind=critter', '?game=emerland']) {
      const finger = await top(page, query);
      expect(await top(mouse, query), `the list at ${query}`).toBe(finger);
    }
    expect(await coarse(page), 'the phone plays a finger').toBe(true);
    expect(await coarse(mouse), 'the other one a mouse').toBe(false);
    await context.close();
  });

  test('nothing of the site\'s own parts is wider than a 320 px screen', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'phone', 'checked once, at the phone size');
    await page.setViewportSize({ width: 320, height: 640 });
    const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    await openGrid(page, '?game=everdell&with=special-event-a-brilliant-marketing-plan');
    await page.locator('[data-missing] summary').click();
    await openFilters(page);
    expect(await overflow(), 'the list of a game, with a "works with" and the note open').toBeLessThanOrEqual(0);
    for (const id of ['everdell', 'duo', 'emerland']) {
      const box = (await tile(page, id).boundingBox())!;
      expect(box.x + box.width, `the ${id} tile`).toBeLessThanOrEqual(320);
      // A name is never cut inside a word.
      const lines = await tile(page, id).locator('.es-switch__name').evaluate((name) => {
        const range = document.createRange();
        range.selectNodeContents(name);
        return range.getClientRects().length;
      });
      expect(lines, `lines of the ${id} name`).toBeLessThanOrEqual(2);
    }
    await page.goto(`${cardPath('base:harvester')}?game=everdell`);
    await expect(dialog(page)).toBeVisible();
    expect(await overflow(), 'an entry with links and a note').toBeLessThanOrEqual(0);
    const wide = await dialog(page).evaluate((element) => element.scrollWidth - element.clientWidth);
    expect(wide, 'the dialog itself').toBeLessThanOrEqual(0);
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    expect(await overflow(), 'the foot of the page').toBeLessThanOrEqual(0);
  });

  test('the longest names are whole in the list at 320 px', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'phone', 'checked once, at the phone size');
    await page.setViewportSize({ width: 320, height: 640 });
    const longest = [...cards].sort((a, b) => b.name.length - a.name.length).slice(0, 4);
    for (const card of longest) {
      await openList(page, `?find=${encodeURIComponent(card.name)}`);
      const title = page.locator(`.kit-grid__item[data-card-id="${card.id}"] .kit-card__title`);
      await expect(title).toHaveText(card.name);
      expect(await title.evaluate((element) => element.scrollWidth - element.clientWidth), `"${card.name}" is cut`).toBeLessThanOrEqual(0);
    }
  });

  for (const theme of ['light', 'dark'] as const) {
    test(`the text of the site's own parts has AA contrast in the ${theme} theme`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: theme });
      const check = async (where: string) => {
        await page.evaluate(() => document.fonts.ready);
        expect(await page.evaluate(contrastFailures), where).toEqual([]);
      };
      await openList(page);
      await check('all three games');
      await page.locator('[data-info] button').click();
      await expect(page.locator('[data-info-about]')).toBeVisible();
      await check('all three games, with the sentence about what a model made open');
      await openGrid(page, '?game=everdell&with=base-farm');
      await page.locator('[data-missing] summary').click();
      await check('a game, with "works with" on and the note open');
      await openGrid(page, '?game=emerland');
      await check('a list with card colours');
      await openGrid(page, '?game=everdell&box=pearlbrook');
      await expect(page.locator('.kit-grid__item .es-marked').first()).toBeVisible();
      await expect(page.locator('.es-starred a')).toHaveCount(1);
      await check('a list with values from players\' card lists');
      for (const id of ['base:harvester', 'emerland:academy', 'nightweave-plan:snagged', 'base:fool', 'pearlbrook:bridge']) {
        await page.goto(`${cardPath(id)}?game=${cardById(id).game}`);
        await expect(dialog(page)).toBeVisible();
        await check(`the entry ${id}`);
      }
      await page.goto(`${basePath}credits/`);
      await expect(page.locator('[data-documents] [data-documents-row]')).toHaveCount(record.documents.length);
      await expect(page.locator('[data-players-lists] [data-players-list]').first()).toBeVisible();
      await check('the credits page, with the publisher\'s documents and the players\' card lists');
    });
  }
});

test.describe('nothing leaves the machine', () => {
  // The page links other hosts: the publisher's documents in the notice, the repository, the sources on
  // the credits. A test that follows the wrong link would ask one of them for a file. The kit's fixtures
  // fail such a test, and by then the request is sent; e2e/home.ts refuses it before that, in the context
  // a test is given and in every context a spec opens itself.
  //
  // The address asked here is this machine's own (127.0.0.2, at the port of the build), so the test
  // itself sends nothing anywhere: refused by the route the request fails as "blocked by the client",
  // and let through it would find nobody at that address.
  // (Chromium says so of a link that is followed, and adds ".Inspector" for a request of a script.)
  const blocked = /^net::ERR_BLOCKED_BY_CLIENT(\.Inspector)?$/;

  /** What becomes of a request of the page's script and of a link that is followed, both to `other`. */
  async function asked(page: Page, other: string) {
    const failure = (path: string) => page.waitForEvent('requestfailed', (request) => request.url() === `${other}${path}`).then((request) => request.failure()?.errorText);
    const byScript = failure('/asked');
    await page.evaluate((url) => fetch(url, { mode: 'no-cors' }).catch(() => undefined), `${other}/asked`);
    const script = await byScript;
    const byLink = failure('/followed');
    await page.evaluate((url) => {
      const link = document.createElement('a');
      link.id = 'elsewhere';
      link.href = url;
      link.textContent = 'elsewhere';
      document.body.prepend(link);
    }, `${other}/followed`);
    await page.locator('#elsewhere').click();
    return { script, link: await byLink };
  }

  test('a request to another address is refused before it is sent: one of the page\'s script and a link that is followed, in the page a test is given and in a context a test opens', async ({ page, browser, baseURL, watch }) => {
    const other = `http://127.0.0.2:${new URL(baseURL!).port}`;
    expect(new URL(other).origin).not.toBe(new URL(baseURL!).origin);
    watch.allow(new RegExp(`^(request to another host|failed request): ${other.replace(/\./g, '\\.')}/(asked|followed)$`));
    watch.allow(/^console error: Failed to load resource: net::ERR_BLOCKED_BY_CLIENT/);
    await openGrid(page);
    expect(await asked(page, other), 'the page a test is given').toEqual({ script: expect.stringMatching(blocked), link: expect.stringMatching(blocked) });

    const context = await browser.newContext({ baseURL });
    await context.route(ANALYTICS, (route) => route.abort());
    await keepAtHome(context, baseURL);
    const second = await context.newPage();
    await second.goto(basePath);
    expect(await asked(second, other), 'a context a test opens').toEqual({ script: expect.stringMatching(blocked), link: expect.stringMatching(blocked) });
    await context.close();
  });

  test('a text that neither the site nor the kit has is no text: the helper throws, and a locator gets no empty filter', () => {
    // Playwright reads `hasText: undefined` as no filter at all: `.kit-footer a` with such a filter is
    // every link of the footer, and the first of them leads to the publisher's document.
    expect(text('footer.credits'), 'a text of the kit that the site leaves as it is').toBe('Credits');
    expect(text('es.info.sentence')).toBe(game.texts.en!['es.info.sentence']);
    expect(() => text('footer.credit')).toThrow(/no text "footer\.credit"/);
  });
});

test.describe('what the page a visitor goes on to is told', () => {
  // The owner's other card searches are on this site's host, and each counts its own visits. A browser
  // gives a page of the same host the whole address of the page a visitor came from, and this site's
  // address holds what was looked for (`?find=…`, the game, the filters). What counts their visits is
  // told where a visitor came from. The kit keeps this one from them: while the address holds what was
  // looked for, the page names the host alone to whatever comes next (docs/KIT.md, "know what a link
  // tells the next page"). The kit's own test follows the kit's links where the tests are served. Here
  // it is tested as a visitor of this site meets it: the build under its live name, the site's own
  // switch between the games changing the address, the next page played by a stand-in that shows what
  // it was told, and at the end the stand-in made to speak.
  const live = `${game.site.origin}${basePath}`;
  const host = `${game.site.origin}/`;
  const dist = join(dirname(fileURLToPath(import.meta.url)), '../dist');
  const types: Record<string, string> = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.jpg': 'image/jpeg',
    '.webp': 'image/webp',
    '.woff2': 'font/woff2',
    '.txt': 'text/plain; charset=utf-8',
    '.xml': 'application/xml; charset=utf-8',
  };
  // The stand-in names its own icon, so a browser that looks for one asks nobody.
  const standIn =
    '<!doctype html><meta charset="utf-8"><link rel="icon" href="data:,"><title>The next page, played</title><p id="came-from"></p><script>document.getElementById("came-from").textContent = document.referrer;</script>';

  /**
   * A browser from which nothing leaves the machine: the site's own files come from dist/ under the live
   * name, every other page is the stand-in, and any other request is refused and kept.
   *
   * Under the live name the page counts its visits and its page views (`count` in the config): each
   * page load sends each of the two count addresses one request. They are refused here like every
   * other, and kept apart (`counted`, each with the header that could name the page) from the requests
   * that nothing accounts for (`refused`), beside the pages of the site that were loaded, each by its
   * kind (`loads`): `expectTheCountAlone` holds what the counter would have been sent. A request that
   * is refused gets no answer, so no cookie is ever on offer here: that the count keeps none and sends
   * none is held where a stand-in answers ("the count of visits without cookies, as this site meets
   * it", below).
   */
  async function played(browser: Browser, testInfo: TestInfo) {
    const context = await browser.newContext({ viewport: testInfo.project.use.viewport, serviceWorkers: 'block' });
    await context.route(ANALYTICS, (route) => route.abort());
    await keepAtHome(context, testInfo.project.use.baseURL);
    const told: (string | undefined)[] = [];
    const refused: string[] = [];
    const counted: { url: string; referer: string | undefined }[] = [];
    const loads = { pages: 0, kinds: [] as string[] };
    await context.route('**/*', async (route) => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.origin !== game.site.origin || !url.pathname.startsWith(basePath)) {
        if (!request.isNavigationRequest()) {
          if (countAddressList.some((counter) => request.url().startsWith(`${counter}?`))) {
            // A page that is left may take its request with it before the browser has said what it sent.
            const { referer } = await request.allHeaders().catch(() => request.headers());
            counted.push({ url: request.url(), referer });
          } else refused.push(request.url());
          return route.abort();
        }
        told.push((await request.allHeaders()).referer);
        return route.fulfill({ status: 200, contentType: types['.html'], body: standIn });
      }
      if (request.isNavigationRequest()) {
        loads.pages += 1;
        // The kind of page an address opens, as a page view names it.
        const [first = '', ...more] = url.pathname.slice(basePath.length).split('/').filter(Boolean);
        loads.kinds.push(first === '' ? 'list' : first === 'card' && more.length === 1 ? 'card' : first === 'credits' && more.length === 0 ? 'credits' : 'notfound');
      }
      const file = join(dist, decodeURIComponent(url.pathname.slice(basePath.length)), url.pathname.endsWith('/') ? 'index.html' : '');
      if (!existsSync(file) || statSync(file).isDirectory()) return route.fulfill({ status: 404, contentType: types['.html'], body: readFileSync(join(dist, '404.html')) });
      return route.fulfill({ status: 200, contentType: types[extname(file)] ?? 'application/octet-stream', body: readFileSync(file) });
    });
    const page = await context.newPage();
    /**
     * Follows a link, by a click or with the keyboard, and says what the page it leads to was told: the
     * header, and what its script reads.
     */
    const follow = async (link: Locator, how: 'click' | 'keyboard' = 'click') => {
      told.length = 0;
      if (how === 'click') await link.click();
      else {
        await link.focus();
        await page.keyboard.press('Enter');
      }
      await page.waitForURL((url) => url.origin !== game.site.origin || !url.pathname.startsWith(basePath));
      return { header: told.at(-1), script: await page.locator('#came-from').textContent() };
    };
    return { context, page, refused, counted, loads, follow };
  }

  /**
   * What the count was sent while a test walked the site under its live name: for a page load one
   * visit and one page view at the most, each with the mark of an automated browser, and beside
   * them names of what was used. The visit has the fixed word for a page and at the most the page a
   * visitor came from: by its host and no more, or, where it is one of the owner's other card
   * searches, by that site's folder. The page view has this site's name with the kind of a page that
   * was loaded, and the word that it is no path. A name of use is one of the site's list
   * (`count.uses` in the config), sent bare to the site's own address: in a site that hands the
   * count no list there is none. No header names the page: the requests have no `Referer`. The two
   * tests that use this open every page of the site by its address, so none of their requests names
   * a page a visitor came from: the one that this site's own pages pass on is held by the test of an
   * entry in a new tab, below.
   */
  function expectTheCountAlone(counted: { url: string; referer: string | undefined }[], loads: { pages: number; kinds: string[] }) {
    const sisters = game.site.otherSites.map((other) => other.url);
    const toOwn = counted.filter(({ url }) => url.startsWith(`${countAt.visits}?`));
    const names = toOwn.filter(({ url }) => new URL(url).searchParams.get('e') === 'true');
    const visits = toOwn.filter((request) => !names.includes(request));
    const views = counted.filter(({ url }) => url.startsWith(`${countAt.views}?`));
    expect(toOwn.length + views.length, 'every request went to one of the two count addresses').toBe(counted.length);
    for (const { url, referer } of names) {
      const fields = Object.fromEntries(new URL(url).searchParams);
      expect(Object.keys(fields).sort().join(), url).toBe('b,e,p');
      expect(everyUse, `${url}: a name of the site's list`).toContain(fields.p);
      expect(referer, `${url}: its Referer header`).toBeUndefined();
    }
    if (!countsUses) expect(names, 'names of use from a site that hands the count no list').toEqual([]);
    for (const { url, referer } of visits) {
      const fields = Object.fromEntries(new URL(url).searchParams);
      expect(Object.keys(fields).sort().join(), url).toMatch(/^b,p(,r)?$/);
      expect([fields.p, fields.b], url).toEqual(['/', '153']);
      if (fields.r !== undefined) expect([new URL(fields.r).origin, ...sisters], `${url}: the page a visitor came from, by its host or by a sister site's folder`).toContain(fields.r);
      expect(referer, `${url}: its Referer header`).toBeUndefined();
    }
    // A page view is the site's name, one of the four kinds of page and nothing else. No more of a
    // kind were sent than pages of that kind were loaded.
    const left = [...loads.kinds];
    for (const { url, referer } of views) {
      const fields = Object.fromEntries(new URL(url).searchParams);
      expect(Object.keys(fields).sort().join(), url).toBe('b,e,p');
      expect([fields.e, fields.b], url).toEqual(['true', '153']);
      const kind = /^eversearch-view-(list|card|credits|notfound)$/.exec(fields.p ?? '')?.[1];
      expect(kind, `${url}: the name of the page view`).toBeDefined();
      expect(left, `${url}: a page of that kind was loaded`).toContain(kind);
      left.splice(left.indexOf(kind!), 1);
      expect(referer, `${url}: its Referer header`).toBeUndefined();
    }
    // A page that is left at once may not have sent its requests yet: never more than the pages loaded.
    expect(loads.kinds.length).toBe(loads.pages);
    expect(visits.length, 'visits, against the pages of the site that were loaded').toBeLessThanOrEqual(loads.pages);
    expect(views.length, 'page views, against the pages of the site that were loaded').toBeLessThanOrEqual(loads.pages);
    // A site that names the count addresses was sent both kinds of request; one that names none was sent nothing.
    if (countAt.visits !== '') expect([visits.length > 0, views.length > 0], 'visits and page views were sent').toEqual([true, true]);
    else expect(counted).toEqual([]);
  }

  test('while the address holds what was looked for, the next page is told the host and no more', async ({ browser }, testInfo) => {
    expect(game.site.otherSites.length, 'the row "More card searches"').toBeGreaterThan(0);
    for (const other of game.site.otherSites) expect(new URL(other.url).origin, `${other.name} is on this site's host`).toBe(game.site.origin);
    expect(new URL(game.site.sourceUrl).origin, 'the source code is on another host').not.toBe(game.site.origin);

    const { context, page, refused, counted, loads, follow } = await played(browser, testInfo);
    const sisters = page.locator('.kit-footer nav a');
    const sister = (name: string) => sisters.filter({ hasText: new RegExp(`^${name}$`) });
    const source = page.locator(`.kit-footer__links a[href="${game.site.sourceUrl}"]`);
    const open = async (query: string) => {
      await page.goto(`${live}${query}`);
      await expect(sisters).toHaveCount(game.site.otherSites.length);
    };
    const onlyTheHost = { header: host, script: host };
    // A search of the list of all three, by the address that names the three: an address that names
    // no game is given the game of a first visit, which is looked at below.
    const search = allThree(`?find=${game.e2e.search.query}`);

    // From a search: a sister site, and the source code on another host.
    await open(search);
    expect(page.url()).toBe(`${live}${search}`);
    expect(await follow(sister('Wingsearch'))).toEqual(onlyTheHost);
    await open(search);
    expect(await follow(source)).toEqual(onlyTheHost);

    // The links to the publisher's documents: the ones this site draws tell the publisher nothing at
    // all, and the notice's are the kit's, which go by the page's word as the source code's link does.
    // No code of the site gives a link of the kit's a word of its own: such a link would keep it, and
    // the kit's test of what its links tell from the credits fails then.
    await open(search);
    expect(await page.locator('a[referrerpolicy]').count(), 'links with a referrerpolicy of their own').toBe(0);
    const documents = record.documents.map((document) => document.url);
    const toDocuments = await page
      .locator('a[href]')
      .evaluateAll((links, urls) => (links as HTMLAnchorElement[]).filter((link) => urls.some((url) => link.href.startsWith(url))).map((link) => ({ notice: Boolean(link.closest('.kit-footer__notice')), nothing: link.relList.contains('noreferrer') })), documents);
    expect(toDocuments.filter((link) => link.notice).length, 'the notice links the documents the entries cite').toBe(4);
    expect(toDocuments.filter((link) => !link.notice).length, 'the site\'s own links to the documents').toBeGreaterThanOrEqual(3);
    expect(toDocuments.filter((link) => !link.notice && !link.nothing), 'a link of the site\'s own to a document that names where the visitor came from').toEqual([]);

    // The game is something looked for too, and the site writes it into the address: a browser that
    // has kept nothing is given Everdell with the base game at the plain address, and from there a
    // sister site is told only the host. So it is after a click on a game of the site's own switch.
    await open('');
    await page.evaluate(() => localStorage.clear());
    await open('');
    await expect(page).toHaveURL(`${live}?game=everdell&box=base`);
    expect(await follow(sister('Wyrmsearch'))).toEqual(onlyTheHost);
    await open('');
    await tile(page, 'duo').click();
    await expect(page).toHaveURL(`${live}?game=duo`);
    expect(await follow(sister('Wyrmsearch'))).toEqual(onlyTheHost);

    // From a game with a "works with" filter, after an entry was opened and closed.
    await open('?game=everdell&with=base-farm');
    await page.locator('.kit-grid__item').first().locator('.kit-card').click();
    await expect(dialog(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog(page)).toHaveCount(0);
    expect(await follow(sister('Expeditions'))).toEqual(onlyTheHost);

    // The credits' address holds nothing that was looked for, also when they are reached from a search:
    // a sister site is told that address, and another host the host alone, by the browser's own rule.
    const credits = `${live}credits/`;
    const toCredits = async () => {
      await open(`?find=${game.e2e.search.query}&game=everdell`);
      await page.locator('.kit-footer__links a', { hasText: 'Credits' }).click();
      await expect(page.getByRole('heading', { level: 2, name: 'Credits' })).toBeVisible();
      expect(page.url()).toBe(credits);
      await expect(sisters).toHaveCount(game.site.otherSites.length);
    };
    await toCredits();
    expect(await follow(sister('Finsearch'))).toEqual({ header: credits, script: credits });
    await toCredits();
    expect(await follow(source)).toEqual(onlyTheHost);

    // The control: the stand-in does say what it is told. A link that says for itself that it names the
    // whole address is taken at its word, and the sister site reads the search.
    await open(search);
    const searched = page.url();
    expect(searched).toContain(search);
    await sister('Wyrmsearch').evaluate((link) => link.setAttribute('referrerpolicy', 'unsafe-url'));
    expect(await follow(sister('Wyrmsearch'))).toEqual({ header: searched, script: searched });

    expect(refused, 'requests other than for a page and to the count addresses').toEqual([]);
    expectTheCountAlone(counted, loads);
    await context.close();
  });

  test('"say so" in the line for the publisher leads to the page for a new issue, by a click and by the keyboard, and tells it what the link to the source code tells', async ({ browser }, testInfo) => {
    // The line is a part of the site's own, and its link is a plain one: the kit's word speaks for the links
    // a part draws as for its own. The page for a new issue is on the host of the source code, so whatever
    // the link "Source code" tells that host is the measure: from a search, from a game, from the credits
    // and from the address of a first visit, "say so" tells it the same and no more.
    expect(new URL(SAY_SO).origin, 'the page for a new issue is on the host of the source code').toBe(new URL(game.site.sourceUrl).origin);
    const { context, page, refused, counted, loads, follow } = await played(browser, testInfo);
    const saySo = takeDown(page).locator('a');
    const source = page.locator(`.kit-footer__links a[href="${game.site.sourceUrl}"]`);
    const open = async (path: string) => {
      await page.goto(`${live}${path}`);
      await expect(saySo).toHaveCount(1);
    };
    const onlyTheHost = { header: host, script: host };
    const search = `?find=${game.e2e.search.query}`;

    for (const [from, path] of [
      ['a search', search],
      ['a game with a filter', '?game=everdell&kind=forest'],
      ['an entry opened by its address', `${cardPath('base:harvester').slice(basePath.length)}?game=everdell`],
      ['the credits', 'credits/'],
    ] as const) {
      await open(path);
      if (path.startsWith('card/')) {
        // The footer is behind the entry: a visitor closes it first, and the address is then the list's.
        await page.keyboard.press('Escape');
        await expect(dialog(page)).toHaveCount(0);
      }
      const bySource = await follow(source);
      expect(bySource, `${from}: what the link to the source code tells`).toEqual(onlyTheHost);
      for (const how of ['click', 'keyboard'] as const) {
        await open(path);
        if (path.startsWith('card/')) {
          await page.keyboard.press('Escape');
          await expect(dialog(page)).toHaveCount(0);
        }
        expect(await follow(saySo, how), `${from}: what "say so" tells, by ${how}`).toEqual(bySource);
        expect(page.url(), `${from}: where "say so" leads, by ${how}`).toBe(SAY_SO);
      }
    }
    // The plain address, as a first visit shows it: the site writes the game and the box of a first
    // visit into the address, and another host is told the host alone.
    await open('');
    await page.evaluate(() => localStorage.clear());
    await open('');
    await expect(page).toHaveURL(`${live}?game=everdell&box=base`);
    const plainly = await follow(source);
    expect(plainly).toEqual(onlyTheHost);
    await open('');
    expect(await follow(saySo), 'the plain address').toEqual(plainly);

    // The control: the stand-in does say what it is told, on this host too. A link that says for itself
    // that it names the whole address is taken at its word, and the page for a new issue reads the search.
    await open(search);
    const searched = page.url();
    expect(searched).toContain(search);
    await saySo.evaluate((link) => link.setAttribute('referrerpolicy', 'unsafe-url'));
    expect(await follow(saySo)).toEqual({ header: searched, script: searched });

    expect(refused, 'requests other than for a page and to the count addresses').toEqual([]);
    expectTheCountAlone(counted, loads);
    await context.close();
  });

  test('a page as the build wrote it has no link to another site of this host: without scripts the page says nothing', () => {
    // The kit's word is put into the page by its script. A visitor without scripts reads the pages the
    // build wrote, and the address may hold a search all the same (a link someone sent). The kit writes
    // the notice and the site's links at the end of those pages, and not the row of sister sites. Should
    // it ever write the row there, or a link to another folder of the host, that link says by itself what
    // it may tell.
    const pages = (readdirSync(dist, { recursive: true }) as string[]).filter((file) => file.endsWith('.html'));
    expect(pages.length).toBeGreaterThan(cards.length);
    const telling: string[] = [];
    let leaving = 0;
    for (const file of pages) {
      const html = readFileSync(join(dist, file), 'utf8');
      for (const [link, href = ''] of html.slice(html.indexOf('<body')).matchAll(/<a\s[^>]*?href="([^"]+)"[^>]*>/g)) {
        if (!/^https?:\/\//.test(href)) continue;
        const to = new URL(href.replace(/&amp;/g, '&'));
        if (to.origin !== game.site.origin) {
          // Another host is told this host's name and no more by every browser's own rule.
          leaving += 1;
          continue;
        }
        if (to.pathname.startsWith(basePath)) continue;
        if (!/\sreferrerpolicy="origin"/.test(link) && !/\srel="[^"]*\bnoreferrer\b/.test(link)) telling.push(`${file}: ${href}`);
      }
    }
    expect(leaving, 'the links to the publisher\'s documents are in those pages').toBeGreaterThan(pages.length);
    expect(telling, 'links to another site of this host that would tell it the whole address').toEqual([]);
  });
});

test.describe('the count of visits without cookies, as this site meets it', () => {
  // The kit counts a visit of the published site at GoatCounter, a page view with it, and by name
  // what is used (`count` in the config; docs/KIT.md, "count visits without cookies" and "count what
  // is used"), and its own spec walks the kit's page. Two things are this site's.
  // It changes the address itself: the game and the box that the plain address is given on a first
  // visit, the switch between the games, "works with", "Reset" (src/game/bridge.ts). And its footer is
  // its own: a board of wood, with a line of the site's in the kit's place for one. So the build is
  // shown under its published address, which this machine's server answers, and a stand-in answers for
  // the counter and keeps what it is sent (`published`, the kit's fixture). Neither host is asked.
  // These tests hold the visit and the page view; e2e/uses.spec.ts holds the names of what is used,
  // control by control.
  test.use({ published: true });

  const VISITS = countAt.visits;
  const VIEWS = countAt.views;
  /**
   * The line of the footer, word for word. It is the kit's sentence for a site that counts page views:
   * the one for a site that hands the count a list of what is used, and without the list the one that
   * names the page view alone. The site words none of its own. Which of the two the config asks for is
   * held by test/publish.test.mjs, with the setting.
   */
  const COUNT_WORDS = countsUses
    ? 'Every visit is counted without cookies by GoatCounter: a page view, the site you came from, your country, your search, filters, sorting, buttons, links, cards and language, never what you type. It stores nothing in your browser.'
    : 'Every visit is counted without cookies by GoatCounter: a page view, the site you came from, your country. That count stores nothing in your browser.';
  /**
   * What a page load sends from the browser of the tests, which says that it is automated (`b=153`):
   * the visit to the first address, and to the second a page view, named by the site and the kind of
   * page that was loaded. The two leave the page together, and a test takes them in either order.
   */
  const A_VISIT = `POST ${VISITS}?p=%2F&b=153`;
  const aView = (kind: 'list' | 'card' | 'credits' | 'notfound') => `POST ${VIEWS}?p=eversearch-view-${kind}&e=true&b=153`;
  /** What the counter was sent by page loads of these kinds: nothing, in a site that names no count address. */
  const loadsOf = (...kinds: Parameters<typeof aView>[0][]) => (VISITS === '' ? [] : kinds.flatMap((kind) => [A_VISIT, aView(kind)]).sort());
  /** The visits and the page views among what the counter was sent: everything that is no name of use. */
  const loadsIn = (counted: readonly Counted[]) => counted.filter((request) => !isUse(request));
  /**
   * Every name of use among what the counter was sent is one of the site's list, sent bare to the
   * site's own address: the name, that it is an event, the mark of an automated browser, no body
   * and no `Referer` header. In a site that hands the count no list there is none.
   */
  const expectNames = (counted: readonly Counted[]) => {
    for (const request of counted.filter(isUse)) {
      expect(everyUse, `${request.url}: a name of the site's list`).toContain(request.fields.p);
      expect(request.url).toBe(`${VISITS}?p=${request.fields.p}&e=true&b=153`);
      expect([request.method, request.body, request.headers.referer], `${request.url}: a POST with no body and no Referer header`).toEqual(['POST', null, undefined]);
    }
    if (!countsUses) expect(used(counted), 'names of use from a site that hands the count no list').toEqual([]);
  };
  const frames = (page: Page) => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  /**
   * The count keeps no cookie and sends none, and no header of it names the page. It says something
   * from the second request of a browser on: the stand-in's answer to each request offers a cookie.
   */
  const noCookie = async (page: Page, counted: readonly { url: string; headers: Record<string, string> }[]) => {
    for (const request of counted) expect([request.headers.cookie, request.headers.referer], `${request.url}: its cookie and its Referer header`).toEqual([undefined, undefined]);
    expect((await page.context().cookies()).map((cookie) => `${cookie.name} (${cookie.domain})`), 'the cookies the browser holds').toEqual([]);
  };

  test('a first visit is counted once, with nothing of the address; what the site does with the address after it sends no visit and no page view again, and of what was used a name of the list each: the games, "works with", a search, an entry, "Reset", Back and Forward', async ({ page, watch }) => {
    // The page's timers are Playwright's from here on, so that what the page would send in the next ten
    // seconds can be run at once.
    await page.clock.install();
    const sent = () => loadsIn(watch.counted).map(({ method, url }) => `${method} ${url}`).sort();
    const loaded = (times: number) => loadsOf(...Array.from({ length: times }, () => 'list' as const));

    // A first visit at the plain address: before the kit starts, the site writes the game and the box
    // of a first visit into the address. The count is sent `/` and a page view of a list, and nothing
    // of that address.
    await page.goto(publishedHome);
    await expect(page.locator('.kit-grid__item').first()).toBeVisible();
    await expect(page).toHaveURL(`${publishedHome}?game=everdell&box=base`);
    await expect.poll(sent, { message: 'what the counter was sent by a first visit' }).toEqual(loaded(1));
    for (const request of loadsIn(watch.counted)) {
      expect(request.fields, request.url).toEqual(request.address === VISITS ? { p: '/', b: '153' } : { p: 'eversearch-view-list', e: 'true', b: '153' });
      expect([request.body, request.headers.referer], 'no body, no Referer header').toEqual([null, undefined]);
    }
    // What the browser adds by itself names the host, never the page: in the visit, the page view and
    // the names of what was drawn, which follow the visit.
    for (const request of watch.counted) expect(JSON.stringify(request.headers), 'the headers of the request').not.toMatch(/everdell|game=|box=|eversearch\//);

    // The site's own changes of the address, and the kit's: each is a new address, none a page load.
    await page.locator('.es-with select').selectOption('base-farm');
    await expect(page).toHaveURL(`${publishedHome}?game=everdell&box=base&with=base-farm`);
    await tile(page, 'duo').click();
    await expect(page).toHaveURL(`${publishedHome}?game=duo`);
    await page.goBack();
    await expect(page).toHaveURL(`${publishedHome}?game=everdell&box=base&with=base-farm`);
    await page.goBack();
    await expect(page).toHaveURL(`${publishedHome}?game=everdell&box=base`);
    await page.goForward();
    await expect(page).toHaveURL(`${publishedHome}?game=everdell&box=base&with=base-farm`);
    await tile(page, 'duo').click();
    await expect(page).toHaveURL(`${publishedHome}?game=duo`);
    await page.fill('#kit-search', 'harvester');
    await expect(page).toHaveURL(`${publishedHome}?find=harvester&game=duo`);
    await page.locator('.kit-grid__item').first().locator('.kit-card').click();
    await expect(dialog(page)).toBeVisible();
    await expect(page).toHaveURL(/\/card\//);
    const opened = (await dialog(page).getAttribute('data-card-id')) ?? '';
    await page.keyboard.press('Escape');
    await expect(dialog(page)).toHaveCount(0);
    await expect(page).toHaveURL(`${publishedHome}?find=harvester&game=duo`);
    await tile(page, 'emerland').click();
    await expect(page).toHaveURL(/[?&]game=emerland/);
    await page.locator('[data-reset]').click();
    await expect(page).toHaveURL(`${publishedHome}?game=everdell&box=base`);
    await page.clock.runFor(10_000);
    await frames(page);
    expect(sent(), 'the visits and the page views the counter was sent, after all of it and ten seconds on').toEqual(loaded(1));
    // What was used is told by name, where the site hands the count its list (e2e/uses.spec.ts has
    // each control): every name one of the list and sent bare, none twice in this page load. The
    // entry is named by its id of the data; of the search nothing is told but that one was typed.
    expectNames(watch.counted);
    const names = used(watch.counted);
    expect(new Set(names).size, `no name twice in one page load: ${names.join(' ')}`).toBe(names.length);
    expect(names).toEqual(
      expect.arrayContaining([
        ...usesFor('view-list'),
        ...usesFor('filter-with'),
        ...usesFor('filter-game', 'duo'),
        ...usesFor('filter-game', 'emerland'),
        ...usesFor('search-typed'),
        ...usesFor('card-opened'),
        ...usesFor('view-card', opened),
        ...usesFor('filter-reset'),
      ]),
    );

    // The control: the stand-in does hear a page load. A reload is one, and is counted as the first was.
    await page.reload();
    await expect(page.locator('.kit-grid__item').first()).toBeVisible();
    await expect.poll(sent, { message: 'what the counter was sent, after a reload' }).toEqual(loaded(2));
    await page.clock.runFor(10_000);
    await frames(page);
    expect(sent(), 'and ten seconds after the reload').toEqual(loaded(2));
    expectNames(watch.counted);

    // No cookie. The first request of a browser can carry none, so this is looked at here: the
    // stand-in's answers to the first visit offered a cookie (the kit's fixture), and a count that took
    // cookies would have kept it and sent it with the requests of the reload.
    await noCookie(page, watch.counted);
  });

  test('an entry opened in a new tab from the list of a first visit is counted with this site\'s host as the site a visitor came from, and so is a reload of that tab', async ({ page, context, watch }) => {
    // Every address of a list holds a view here: a first visit is given its game and its box by the
    // site, before the kit starts. A page whose address holds a view names its host alone to the next
    // page (docs/KIT.md, "know what a link tells the next page"), and the count is told what the page
    // is told. The host is no page of this site, which is a folder of it, so it is passed on: the
    // visit of such a tab names `https://navarog.github.io`, and nothing of the list it was opened
    // from; its page view names the kind of page, an entry, and no page a visitor came from. A name
    // of use has no field for that page at all. README.md and CLAUDE.md ("Publishing") say so.
    const fields = () => loadsIn(watch.counted).map((request) => JSON.stringify(request.fields)).sort();
    const loaded = (...requests: Record<string, string>[]) => (VISITS === '' ? [] : requests.map((request) => JSON.stringify(request)).sort());
    const first: Record<string, string>[] = [{ p: '/', b: '153' }, { p: 'eversearch-view-list', e: 'true', b: '153' }];
    const fromThisHost: Record<string, string>[] = [{ p: '/', r: game.site.origin, b: '153' }, { p: 'eversearch-view-card', e: 'true', b: '153' }];
    await page.goto(publishedHome);
    await expect(page.locator('.kit-grid__item').first()).toBeVisible();
    await expect(page).toHaveURL(`${publishedHome}?game=everdell&box=base`);
    await expect.poll(fields, { message: 'what the counter was sent by a first visit' }).toEqual(loaded(...first));

    const opened = context.waitForEvent('page');
    await page.locator('.kit-grid__item .kit-card__title a').first().click({ button: 'middle' });
    const tab = await opened;
    await expect(dialog(tab)).toBeVisible();
    expect(await tab.evaluate(() => document.referrer), 'what the new tab is told of the page it was opened from').toBe(`${game.site.origin}/`);
    await expect.poll(fields, { message: 'what the counter was sent, after the entry in a new tab' }).toEqual(loaded(...first, ...fromThisHost));

    await tab.reload();
    await expect(dialog(tab)).toBeVisible();
    await expect.poll(fields, { message: 'what the counter was sent, after a reload of that tab' }).toEqual(loaded(...first, ...fromThisHost, ...fromThisHost));
    // Each request went to its own address: the visits to the first, the page views to the second.
    for (const request of loadsIn(watch.counted)) expect(request.address, request.url).toBe('e' in request.fields ? VIEWS : VISITS);
    // The names of use beside them: the list and the entry as they were drawn, each a name of the
    // site's list with no field for the page a visitor came from.
    expectNames(watch.counted);
    await noCookie(tab, watch.counted);
    await tab.close();
  });

  test('the footer of every page of the published site says what is counted, once: after the notice and before the other card searches, in the notice\'s type and ink, in both themes; the build on this machine says nothing and sends nothing', async ({ page, watch, baseURL }) => {
    // The page "not found" is answered with 404, and the browser says so in its console: only that one
    // is let through.
    watch.allow(/^HTTP 404: .*\/no-such-page\/$/);
    watch.allow(/^console error: Failed to load resource: the server responded with a status of 404 \(Not Found\)$/);
    const pages: [name: string, path: string, shown: string, kind: Parameters<typeof aView>[0]][] = [
      ['a first visit', '', '.kit-grid__item', 'list'],
      ['the list of a game', '?game=emerland', '.kit-grid__item', 'list'],
      ['an opened entry', `${cardPath('base:harvester').slice(basePath.length)}?game=everdell`, 'dialog.kit-dialog', 'card'],
      ['the credits', 'credits/', '[data-credits]', 'credits'],
      ['the page "not found"', 'no-such-page/', '[data-not-found]', 'notfound'],
    ];
    const line = page.locator('.kit-footer [data-count-said]');
    const loads: Parameters<typeof aView>[0][] = [];
    for (const theme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme: theme });
      for (const [name, path, shown, kind] of pages) {
        const where = `${name} (${theme})`;
        await page.goto(publishedHome + path);
        await expect(page.locator(shown).first(), where).toBeVisible();
        loads.push(kind);
        if (VISITS === '') {
          // A site that names no count address says nothing of a count.
          await expect(line, where).toHaveCount(0);
          continue;
        }
        await expect(line, where).toHaveCount(1);
        await expect(line, where).toHaveText(COUNT_WORDS);
        await expect(page.getByText('counted without cookies'), `${where}: said once`).toHaveCount(1);
        const measured = await line.evaluate(async (element) => {
          await document.fonts.ready;
          const footer = element.closest('.kit-footer')!;
          const model = footer.querySelector('p[data-model-notice]')!;
          const sisters = footer.querySelector('nav')!;
          const type = (of: Element) => (({ fontSize, lineHeight, fontWeight, fontStyle, textAlign }) => [fontSize, lineHeight, fontWeight, fontStyle, textAlign].join(' '))(getComputedStyle(of));
          /** The top of an element's first line of words and the foot of its last. */
          const words = (of: Element) => {
            const range = document.createRange();
            range.selectNodeContents(of);
            const rects = [...range.getClientRects()];
            return { top: Math.min(...rects.map((rect) => rect.top)), bottom: Math.max(...rects.map((rect) => rect.bottom)) };
          };
          const box = element.getBoundingClientRect();
          return {
            // Right after the last paragraph of the notice, which says what a model made, and right
            // before the row of the other card searches: a child of the footer, as the notice's are.
            before: element.previousElementSibling === model,
            after: element.nextElementSibling === sisters,
            child: element.parentElement === footer,
            type: type(element),
            noticeType: type(model),
            ink: getComputedStyle(element).color,
            noticeInk: getComputedStyle(model).color,
            footInk: getComputedStyle(footer).color,
            // As much room above the line as between two paragraphs of the notice.
            roomAbove: Math.round(words(element).top - words(model).bottom),
            roomElsewhere: Math.round(words(model).top - words(model.previousElementSibling!).bottom),
            inside: box.left >= 0 && box.right <= document.documentElement.clientWidth,
          };
        });
        expect([measured.before, measured.after, measured.child], `${where}: after the notice, before the other card searches`).toEqual([true, true, true]);
        expect(measured.type, `${where}: the type of the notice`).toBe(measured.noticeType);
        expect([measured.ink, measured.footInk], `${where}: the ink of the notice, which is the foot's`).toEqual([measured.noticeInk, measured.noticeInk]);
        expect(measured.roomAbove, `${where}: as much room above the line as between the notice's paragraphs`).toBe(measured.roomElsewhere);
        expect(measured.inside, `${where}: whole on the screen`).toBe(true);
        // The line for the publisher keeps its place under it: after the other card searches.
        await expect(takeDown(page), where).toHaveCount(1);
      }
    }
    // Each of those page loads was counted once as a visit, as `/`: the entry, the credits and the
    // address that leads nowhere as the list is. And once as a page view, by the kind of page it is:
    // which entry, which game and the address that leads nowhere are in neither.
    const sent = () => loadsIn(watch.counted).map(({ method, url }) => `${method} ${url}`).sort();
    const counted = loadsOf(...loads);
    await expect.poll(sent, { message: 'what the counter was sent by those page loads' }).toEqual(counted);
    for (const request of loadsIn(watch.counted)) expect(request.url, 'nothing of an address in a visit or a page view').not.toMatch(/harvester|emerland|everdell|no-such-page/);
    // Beside them, what was drawn is told by name: the kind of screen, the language, and the entry
    // that an address opened by its id of the data. No name has the game of an address or an address
    // that leads nowhere.
    expectNames(watch.counted);
    for (const request of watch.counted) expect(request.url, 'nothing of a list\'s address or of an address that leads nowhere').not.toMatch(/emerland|everdell|no-such-page/);
    // And each without a cookie, though the stand-in's answer to every one before it offered one.
    await noCookie(page, watch.counted);

    // The same build on this machine's address, where the other specs open it: no such line, and
    // nothing is sent.
    await page.goto(`${baseURL}${basePath}`);
    await expect(page.locator('.kit-grid__item').first()).toBeVisible();
    await expect(page.locator('.kit-footer p.kit-footer__notice')).toHaveCount(5);
    await expect(page.locator('[data-count-said]')).toHaveCount(0);
    await frames(page);
    expect(sent(), 'what the counter was sent, after the build on this machine was opened').toEqual(counted);
  });
});

test.describe('the place on the page after a reload', () => {
  // The kit puts the page back where it was left and holds the place while the page settles (docs/KIT.md,
  // "put parts of the site's own into the page"). Its own tests reload with something of the test's put
  // in above the list and under it. These reload with what this site puts there, beside the kit's page
  // (src/game/mount.ts), from the two places such parts could move: one above the first card, and the
  // foot of the page.
  for (const browser of ['keeps what is on screen in place', 'leaves the page where it is'] as const) {
    test(`a reload returns to the place above the first card and to the foot of the page (a browser that ${browser})`, async ({ page }) => {
      if (browser === 'leaves the page where it is') {
        await page.addInitScript(() => {
          const sheet = new CSSStyleSheet();
          sheet.replaceSync('html, body { overflow-anchor: none; }');
          document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
        });
      }
      /** Where the page stands, and how far down the screen the list begins (off the screen too: the number still tells). */
      const stands = () => page.evaluate(() => ({ page: Math.round(window.scrollY), list: Math.round(document.getElementById('cards')!.getBoundingClientRect().top) }));
      const settled = async () => {
        await expect(page.locator('.kit-grid__item').first()).toBeAttached();
        await expect(page.locator('#es-top')).toBeAttached();
        await page.waitForLoadState('load');
        await page.evaluate(() => document.fonts.ready);
      };
      const places: [query: string, place: string, down: (foot: number) => number][] = [
        [ALL_THREE, '200 px down the list of all three', () => 200],
        ['?game=everdell', '200 px down Everdell', () => 200],
        ['?game=duo', 'the foot of Duo', (foot) => foot],
        ['?game=duo', '100 px above the foot of Duo', (foot) => foot - 100],
      ];
      for (const [query, place, down] of places) {
        await openGrid(page, query);
        await settled();
        const target = down(await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight));
        await page.evaluate((y) => window.scrollTo(0, y), target);
        await expect.poll(async () => (await stands()).page, { message: `the page goes to ${place}` }).toBe(target);
        const before = await stands();

        await page.reload();
        await settled();
        const off = async () => Math.abs((await stands()).list - before.list);
        await expect.poll(off, { message: `${place}: how far the list stands from where it stood, in px` }).toBeLessThanOrEqual(1);
        // And it stays there, and the page with it.
        await page.waitForTimeout(300);
        expect(await off(), `${place}: the same, a moment later`).toBeLessThanOrEqual(1);
        expect(Math.abs((await stands()).page - before.page), `${place}: the page, against where it stood`).toBeLessThanOrEqual(1);
      }
    });
  }
});

test.describe('the place on the page after Back and Forward', () => {
  // On Back and Forward the kit notes the place on the page it leaves and puts the page it shows where it
  // was left. Both come out right only when the page keeps its shape until the kit has noted the place, and
  // has its whole height when the kit puts it back. The site's parts are in the page on every page and show
  // by what the kit has drawn (theme.css, "which of the site's parts show"), so they change with the kit's
  // page and not before it. Shown by the address they change first: the credits page then comes back as far
  // off as the parts under the header are tall, or at the foot of a page without the list of documents.
  const stands = (page: Page) => page.evaluate(() => Math.round(window.scrollY));
  /** The page as it stays: loaded, its fonts in, and some frames on. */
  const still = async (page: Page) => {
    await page.waitForLoadState('load');
    await page.evaluate(async () => {
      await document.fonts.ready;
      for (let frames = 0; frames < 12; frames += 1) await new Promise((resolve) => requestAnimationFrame(resolve));
    });
  };
  const onCards = async (page: Page) => {
    await expect(page.locator('.kit-grid__item').first()).toBeVisible();
    await still(page);
  };
  const onCredits = async (page: Page) => {
    await expect(page.locator('[data-credits]')).toBeVisible();
    await expect(page.locator('[data-documents]')).toBeVisible();
    await still(page);
  };
  /**
   * Puts the page at a place, leaves it and comes back by the browser's own buttons, and wants the page
   * where it was left: to the pixel (one is allowed for rounding), or within `within` px where a test says so.
   */
  async function comesBack(page: Page, place: string, target: number, away: () => Promise<void>, back: () => Promise<void>, within = 1): Promise<void> {
    await page.evaluate((y) => window.scrollTo(0, y), target);
    await expect.poll(() => stands(page), { message: `the page goes to ${place}` }).toBe(target);
    await away();
    await back();
    const off = async () => Math.abs((await stands(page)) - target);
    await expect.poll(off, { message: `${place}: how far the page stands from where it was left, in px` }).toBeLessThanOrEqual(within);
    // And it stays there.
    await page.waitForTimeout(300);
    expect(await off(), `${place}: the same, a moment later`).toBeLessThanOrEqual(within);
  }
  const anchoring = async (page: Page, browser: string) => {
    if (browser !== 'leaves the page where it is') return;
    await page.addInitScript(() => {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync('html, body { overflow-anchor: none; }');
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
    });
  };

  for (const browser of ['keeps what is on screen in place', 'leaves the page where it is'] as const) {
    test(`the credits page comes back where it was left: in the kit's lists, in the list of documents, at its foot (a browser that ${browser})`, async ({ page }) => {
      await anchoring(page, browser);
      await openGrid(page, '?game=duo');
      await onCards(page);
      // Inside the site: by the link in the footer, as a visitor goes there.
      await page.locator('.kit-footer a[href$="/credits/"]').click();
      await onCredits(page);
      const whole = await page.evaluate(() => ({
        list: Math.round(document.querySelector('[data-documents]')!.getBoundingClientRect().top + window.scrollY),
        foot: document.documentElement.scrollHeight - window.innerHeight,
      }));
      expect(whole.list, 'the list begins more than two screens down: a place in the kit\'s lists is above it').toBeGreaterThan(1500 + page.viewportSize()!.height);
      expect(whole.foot, 'the list is more than 1800 px long').toBeGreaterThan(whole.list + 1800);
      const places: [place: string, target: number][] = [
        ['1500 px down, in the kit\'s lists', 1500],
        ['the top of the list of documents', whole.list - 16],
        ['600 px down the list of documents', whole.list + 600],
        ['1800 px down the list of documents', whole.list + 1800],
        ['the foot of the credits page', whole.foot],
      ];
      for (const [place, target] of places) {
        await comesBack(
          page,
          place,
          target,
          async () => {
            await page.goBack();
            await onCards(page);
            await expect(page).toHaveURL(address('?game=duo'));
          },
          async () => {
            await page.goForward();
            await onCredits(page);
          },
        );
      }
      // A reload from inside the list and from the foot leaves the page there as well.
      for (const [place, target] of [places[2]!, places[4]!]) {
        await comesBack(
          page,
          `${place}, reloaded`,
          target,
          () => Promise.resolve(),
          async () => {
            await page.reload();
            await onCredits(page);
          },
        );
      }
    });

    test(`the cards' page comes back where it was left above the first card, with the credits in between (a browser that ${browser})`, async ({ page }) => {
      await anchoring(page, browser);
      // Everdell has the most above its list. The note on what is missing is opened: it stays as the
      // visitor left it, and the page with it.
      await openGrid(page, '?game=everdell');
      await onCards(page);
      await page.locator('[data-missing] summary').click();
      await expect(page.locator('[data-missing] [data-read-on]')).toBeVisible();
      await page.locator('.kit-footer a[href$="/credits/"]').click();
      await onCredits(page);
      await page.goBack();
      await onCards(page);
      const first = await page.evaluate(() => Math.round(document.getElementById('cards')!.getBoundingClientRect().top + window.scrollY));
      expect(first, 'the list begins more than 300 px down').toBeGreaterThan(300);
      for (const [place, target] of [
        ['60 px down', 60],
        ['200 px down, above the first card', 200],
        ['20 px above the list', first - 20],
      ] as const) {
        await comesBack(
          page,
          place,
          target,
          async () => {
            await page.goForward();
            await onCredits(page);
          },
          async () => {
            await page.goBack();
            await onCards(page);
          },
        );
        await expect(page.locator('[data-missing] [data-read-on]'), `${place}: the note is open as it was left`).toBeVisible();
      }
    });
  }

  // Between two lists the order is the wrong one: the parts under the header and the marks on the
  // page's root are the new list's a moment before the kit notes the place on the old one (bridge.ts hears
  // of Back and Forward first, and these parts are not the kit's to draw). The kit keeps a place in a list
  // as a distance into the list, which comes out right where the browser keeps what is on screen in place.
  // Everywhere else the page comes back off by what the two lists differ in above the place: measured
  // 29 px above the list (Duo, with all three in between, 1280 px wide) and 31 to 64 px in a list where
  // the browser leaves the page where it is. This holds the limit, so that it does not grow unseen.
  const LIMIT = 70;
  const pairs: [from: string, to: string][] = [
    [ALL_THREE, 'duo'],
    ['?game=duo', 'everdell'],
    ['?game=everdell', 'emerland'],
  ];
  for (const browser of ['keeps what is on screen in place', 'leaves the page where it is'] as const) {
    const exact = browser === 'keeps what is on screen in place';
    const title = exact
      ? `between two lists a place in the list comes back where it was left, and a place above the list no more than ${LIMIT} px off`
      : `between two lists a place comes back no more than ${LIMIT} px off`;
    test(`${title} (a browser that ${browser})`, async ({ page }) => {
      await anchoring(page, browser);
      for (const [from, to] of pairs) {
        await openGrid(page, from);
        // Nothing remembered: each list is opened by an address that names it.
        await page.evaluate(() => localStorage.clear());
        await openGrid(page, from);
        await onCards(page);
        await tile(page, to).click();
        await expect(page).toHaveURL(address(`?game=${to}`));
        await onCards(page);
        const list = await page.evaluate(() => Math.round(document.getElementById('cards')!.getBoundingClientRect().top + window.scrollY));
        for (const [place, target, within] of [
          [`${to} after "${from}": 150 px down, above the list`, 150, LIMIT],
          [`${to} after "${from}": 900 px down the list`, list + 900, exact ? 1 : LIMIT],
        ] as const) {
          await comesBack(
            page,
            place,
            target,
            async () => {
              await page.goBack();
              await expect(page).toHaveURL(address(from));
              await onCards(page);
            },
            async () => {
              await page.goForward();
              await expect(page).toHaveURL(address(`?game=${to}`));
              await onCards(page);
            },
            within,
          );
        }
      }
    });
  }

  test('the link to the list of documents takes the page to its heading once: Back and Forward return to the place that was left', async ({ page }) => {
    await openGrid(page, '?game=duo');
    await onCards(page);
    await page.locator('[data-missing] summary').click();
    await page.locator('[data-missing] a[data-documents-link]').click();
    await onCredits(page);
    const heading = page.locator('[data-documents] h3');
    await expect.poll(() => heading.evaluate((element) => Math.round(element.getBoundingClientRect().top))).toBeLessThanOrEqual(40);
    const arrived = await stands(page);
    // Read on from there, leave and come back: the page is where the visitor read, and the heading is not
    // taken to the top of the screen a second time.
    await comesBack(
      page,
      '700 px below the heading the link led to',
      arrived + 700,
      async () => {
        await page.goBack();
        await onCards(page);
      },
      async () => {
        await page.goForward();
        await onCredits(page);
        await expect(page).toHaveURL(new RegExp(`${basePath}credits/#documents$`));
      },
    );
  });
});

/** How far two colours of a computed style (`rgb(r, g, b)`) are apart, as WCAG counts it: 1 (the same) to 21. */
function contrastOf(one: string, other: string): number {
  const lightness = (colour: string) => {
    const [red, green, blue] = (colour.match(/[\d.]+/g) ?? []).slice(0, 3).map((value) => Number(value) / 255).map((value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
    return 0.2126 * red! + 0.7152 * green! + 0.0722 * blue!;
  };
  const [more, less] = [lightness(one), lightness(other)].sort((a, b) => b - a);
  return (more! + 0.05) / (less! + 0.05);
}

/** Runs in the page: the site's own text against what is painted behind it. Below 4.5:1 is a failure. */
function contrastFailures(): string[] {
  const selectors = [
    '.es-switch__name',
    '.es-switch__count',
    '.es-switch__hint',
    '.es-with label > span',
    '.es-with select',
    '.es-with__showing',
    '.es-with__showing a',
    '.es-missing summary',
    '.es-missing__body p',
    '.es-missing__body a',
    '.es-documents h3',
    '.es-documents p',
    '.es-documents strong',
    '.es-documents dt',
    '.es-documents dd',
    '.es-documents li > p',
    '.es-documents a',
    '.es-documents code',
    '.es-players-lists__boxes li',
    '.es-about p',
    '.es-about a',
    '.es-info__about h2',
    '.es-info__about p',
    '.es-info__about a',
    '.es-foot',
    '.es-foot a',
    '.es-band__box',
    '.es-colour',
    '.es-linked',
    '.es-sub',
    '.es-aka',
    '.es-foil',
    '.es-facts dt',
    '.es-facts dd',
    '.es-players h3 a',
    '.es-marked',
    '.es-starred a',
    '.es-links h3',
    '.es-link',
    '.es-links__all a',
    '.es-note',
    '.es-unknown',
    '.es-source',
    '.es-source a',
  ];
  type Rgba = [number, number, number, number];
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1;
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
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
  const ratio = (a: Rgba, b: Rgba) => {
    const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
    return (high + 0.05) / (low + 0.05);
  };
  // The page's own ground: its colour, and every solid stop of a gradient painted over it. The trees
  // behind the top of the page are a picture, which no style names by its colours: e2e/theme.spec.ts
  // reads the pixels under the words there.
  const body = getComputedStyle(document.body);
  const grounds: Rgba[] = [parse(body.backgroundColor)];
  for (const stop of body.backgroundImage.match(/rgba?\([^)]+\)/g) ?? []) {
    const colour = parse(stop);
    if (colour[3] === 1) grounds.push(colour);
  }
  /** The colours behind an element: its nearest solid ground, or every ground of the page when there is none. */
  const behind = (element: Element): Rgba[] => {
    let colour: Rgba = [0, 0, 0, 0];
    for (let node: Element | null = element; node; node = node.parentElement) {
      colour = over(colour, parse(getComputedStyle(node).backgroundColor));
      if (colour[3] >= 0.999) return [colour];
    }
    return grounds.map((ground) => over(colour, ground));
  };
  const failures: string[] = [];
  let looked = 0;
  for (const selector of selectors) {
    for (const element of document.querySelectorAll<HTMLElement>(selector)) {
      if (element.getClientRects().length === 0 || !element.textContent?.trim()) continue;
      looked++;
      const style = getComputedStyle(element);
      for (const ground of behind(element)) {
        const colour = over(parse(style.color), ground);
        const found = ratio(colour, ground);
        if (found < 4.5) failures.push(`${selector} "${element.textContent.trim().slice(0, 30)}": ${found.toFixed(2)}`);
      }
    }
  }
  if (looked === 0) failures.push('none of the site\'s own parts is on this page');
  return [...new Set(failures)];
}
