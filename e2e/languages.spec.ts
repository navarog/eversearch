/**
 * The browser tests for a site in more than one language: the choice of languages in the header,
 * the language in the address, the direction of the page, and what a card says of its texts.
 * They run when the game has a second language, and what is about a language written from right
 * to left runs when it has one of those. What a visit counter may learn of the language is in
 * site.spec.ts, with the stand-in for Google's tag.
 */
import { readFileSync, readdirSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { FROM_KEY } from '../src/kit/core/i18n.ts';
import { languageDir } from '../src/kit/core/language.ts';
import { siteKey } from '../src/kit/core/storage.ts';
import { viewQuery } from '../src/kit/core/url.ts';
import { EMPTY_VIEW, type ViewState } from '../src/kit/core/view.ts';
import { en } from '../src/kit/i18n/en.ts';
import { note as noteTexts } from '../src/kit/i18n/note.ts';
import { visit } from '../src/kit/i18n/visit.ts';
import { basePath, cardById, cardPath, cardTranslations, cards, cardsTooTall, expect, firstSection, game, listQuery, listView, listed, missedAtTheMiddle, openFilters, openList, pickLanguage, prepareContext, test } from './fixtures.ts';

const [first, ...others] = game.languages;
const kit: Readonly<Record<string, string>> = { ...en, ...noteTexts, ...visit };
/** What a language calls itself, and what the first language calls it: the two names of its row. */
const ownName = (code: string) => game.texts[code]?.[`language.${code}`] ?? kit[`language.${code}`] ?? code;
const firstName = (code: string) => game.texts[first]?.[`language.${code}`] ?? kit[`language.${code}`] ?? code;
/** The text of the kit or the game in a language, as the page shows it: the language's, else the first language's, else the kit's. */
const textIn = (code: string, key: string) => game.texts[code]?.[key] ?? game.texts[first]?.[key] ?? kit[key] ?? key;
/** A text with its `{places}` filled in. */
const fill = (text: string, values: Readonly<Record<string, string>>) => text.replace(/\{(\w+)\}/g, (whole, name: string) => values[name] ?? whole);
/** The languages that have texts of their own, beyond a name: the ones a page can be looked at in. A site with very many is looked at in eight. */
const spoken = game.languages.filter((code) => code === first || Object.keys(game.texts[code] ?? {}).length > 2).slice(0, 8);
const rightToLeft = game.languages.find((code) => languageDir(game, code) === 'rtl');
const leftToRight = game.languages.find((code) => languageDir(game, code) === 'ltr');
/** Another language than the first whose file of card texts has some cards and not others. */
const withCards = others.find((code) => {
  const have = Object.keys(cardTranslations(code)).length;
  return have > 0 && have < cards.length;
});

/**
 * The address of the list the tests work on, with what is asked of it: a site that remembers the
 * section names it there, and a site that names the address of its whole list (`e2e.whole`) has that
 * list's own filters in it.
 */
const listAt = (asked: Partial<ViewState> = {}) => basePath + viewQuery(game, listView({ ...EMPTY_VIEW, section: firstSection, ...asked }));

const html = (page: Page) => page.locator('html');
const button = (page: Page) => page.locator('[data-language-button]');
const list = (page: Page) => page.locator('dialog[data-languages]');
const row = (page: Page, code: string, group = 'all') => page.locator(`dialog[data-languages] [data-languages-group="${group}"] a[data-language="${code}"]`);
const address = (page: Page) => page.evaluate(() => location.pathname + location.search);
const kept = (page: Page) => page.evaluate((key) => localStorage.getItem(key), siteKey(game, 'language'));

test.describe('a site in more than one language', () => {
  test.skip(game.languages.length < 2, 'the game has one language');

  test('the choice of languages stands in the header, and the keyboard reaches it, opens it, finds a language by typing, chooses it and is back on the button', async ({ page, isMobile }) => {
    await openList(page);
    const started = (await html(page).getAttribute('lang'))!;
    expect(game.languages).toContain(started);
    const other = game.languages.find((code) => code !== started)!;
    await expect(page.locator('.kit-header [data-language-button]')).toBeVisible();
    await expect(page.locator('.kit-footer select')).toHaveCount(0);
    await expect(button(page)).toContainText(ownName(started));
    await expect(button(page)).toHaveAttribute('aria-expanded', 'false');

    // Reached: Tab from the top of the page gets there before the search box.
    let reached = false;
    for (let presses = 0; presses < 12 && !reached; presses++) {
      await page.keyboard.press('Tab');
      reached = await button(page).evaluate((element) => element === document.activeElement);
      expect(await page.evaluate(() => document.activeElement?.id), 'the search box comes after the choice of languages').not.toBe('kit-search');
    }
    expect(reached, 'Tab reaches the button').toBe(true);

    // Opened: the focus is in the box to type in where there is a keyboard at hand, else on the language in use.
    await page.keyboard.press('Enter');
    await expect(list(page)).toBeVisible();
    await expect(button(page)).toHaveAttribute('aria-expanded', 'true');
    const search = list(page).locator('input[type="search"]');
    if (isMobile) await expect(row(page, started, 'yours')).toBeFocused();
    else await expect(search).toBeFocused();
    await expect(row(page, started, 'yours')).toHaveAttribute('aria-current', 'true');

    // The arrows walk the rows in the order they are read, and up from the first row is the box again.
    await search.focus();
    await page.keyboard.press('ArrowDown');
    await expect(row(page, started, 'yours')).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(list(page).locator('a[data-language]').nth(1)).toBeFocused();
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('ArrowUp');
    await expect(search).toBeFocused();
    await page.keyboard.press('End');
    await expect(search, 'End in the box is the box\'s own').toBeFocused();

    // Found by typing its own name; Enter takes the first that is left.
    await page.keyboard.type(ownName(other));
    const found = list(page).locator('[data-languages-group="found"] a[data-language]');
    await expect(found.first()).toHaveAttribute('data-language', other);
    await page.keyboard.press('Enter');
    await expect(list(page)).toHaveCount(0);
    await expect(html(page)).toHaveAttribute('lang', other);
    await expect(button(page)).toBeFocused();
    await expect(button(page)).toHaveAttribute('aria-expanded', 'false');
    await expect(button(page)).toContainText(ownName(other));
    expect(await kept(page), 'the pick is kept for this site').toBe(other);

    // Esc closes it, changes nothing and gives the focus back.
    await page.keyboard.press('Enter');
    await expect(list(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(list(page)).toHaveCount(0);
    await expect(button(page)).toBeFocused();
    await expect(html(page)).toHaveAttribute('lang', other);
    // With words in the box, Esc first does what the browser does with a box to search in (it may empty
    // it: the whole list is back then), and Esc again closes the list. Two presses at the most, and
    // nothing is chosen on the way.
    await page.keyboard.press('Enter');
    await expect(list(page)).toBeVisible();
    await search.focus();
    await page.keyboard.type(ownName(started));
    await expect(found.first()).toBeVisible();
    await expect(list(page).locator('[data-languages-group="yours"]')).toHaveCount(0);
    await page.keyboard.press('Escape');
    if ((await list(page).count()) > 0) {
      await expect(search, 'Esc left the list open: it emptied the box').toHaveValue('');
      await expect(row(page, first, 'yours'), 'and every language is listed again').toBeVisible();
      await expect(search).toBeFocused();
      await page.keyboard.press('Escape');
    }
    await expect(list(page)).toHaveCount(0);
    await expect(button(page)).toBeFocused();
    await expect(html(page)).toHaveAttribute('lang', other);

    // A row is chosen with Enter as well, and the first language like any other.
    await page.keyboard.press('Enter');
    await row(page, first).focus();
    await page.keyboard.press('Enter');
    await expect(html(page)).toHaveAttribute('lang', first);
    await expect(button(page)).toBeFocused();
    expect(await kept(page)).toBe(first);
  });

  test('by touch: the button, the rows, the box to type in and the way out are a finger high, a tap chooses, and a tap beside the list closes it', async ({ page, hasTouch }) => {
    test.skip(!hasTouch, 'looked at where the screen is touched');
    await openList(page);
    const started = (await html(page).getAttribute('lang'))!;
    const other = game.languages.find((code) => code !== started)!;
    const size = page.viewportSize()!;
    const box = await button(page).boundingBox();
    expect(box!.height, 'the button').toBeGreaterThanOrEqual(44);
    expect(box!.width, 'the button').toBeGreaterThanOrEqual(44);

    await button(page).tap();
    await expect(list(page)).toBeVisible();
    // No keyboard comes up over the list: the focus is on the language in use, not in the box.
    await expect(row(page, started, 'yours')).toBeFocused();
    const sheet = (await list(page).boundingBox())!;
    expect(sheet.x, 'the list is inside the window').toBeGreaterThanOrEqual(0);
    expect(sheet.x + sheet.width).toBeLessThanOrEqual(size.width);
    expect(sheet.y).toBeGreaterThanOrEqual(0);
    expect(sheet.y + sheet.height).toBeLessThanOrEqual(size.height);
    const heights = await list(page).evaluate((dialog) => ({
      rows: Math.min(...[...dialog.querySelectorAll('a[data-language]')].map((link) => link.getBoundingClientRect().height)),
      search: dialog.querySelector('input')!.getBoundingClientRect().height,
      close: dialog.querySelector('[data-languages-close]')!.getBoundingClientRect().height,
    }));
    expect(heights.rows, 'the lowest row').toBeGreaterThanOrEqual(44);
    expect(heights.search, 'the box to type in').toBeGreaterThanOrEqual(44);
    expect(heights.close, 'the way out').toBeGreaterThanOrEqual(44);

    await row(page, other).scrollIntoViewIfNeeded();
    await row(page, other).tap();
    await expect(list(page)).toHaveCount(0);
    await expect(html(page)).toHaveAttribute('lang', other);
    await expect(button(page)).toBeFocused();

    // The way out, and a tap on the dimmed page above the list.
    await button(page).tap();
    await list(page).locator('[data-languages-close]').tap();
    await expect(list(page)).toHaveCount(0);
    await button(page).tap();
    await expect(list(page)).toBeVisible();
    const top = (await list(page).boundingBox())!.y;
    expect(top, 'the dimmed page shows above the list').toBeGreaterThan(40);
    await page.touchscreen.tap(size.width / 2, top / 2);
    await expect(list(page)).toHaveCount(0);
    await expect(html(page)).toHaveAttribute('lang', other);
  });

  test('however many languages there are, the list is one box inside the window with a scroll of its own, in the order of the names, and typing leaves what matches', async ({ page, isMobile }) => {
    await openList(page);
    const started = (await html(page).getAttribute('lang'))!;
    await button(page).click();
    await expect(list(page)).toBeVisible();
    const size = page.viewportSize()!;
    const facts = await list(page).evaluate((dialog) => {
      const box = dialog.getBoundingClientRect();
      const rows = dialog.querySelector<HTMLElement>('.kit-languages__lists')!;
      const all = [...dialog.querySelectorAll<HTMLElement>('[data-languages-group="all"] a[data-language]')];
      return {
        box: [Math.floor(box.left), Math.floor(box.top), Math.ceil(box.right), Math.ceil(box.bottom)],
        all: all.map((link) => link.dataset.language),
        yours: [...dialog.querySelectorAll<HTMLElement>('[data-languages-group="yours"] a[data-language]')].map((link) => link.dataset.language),
        // Do the rows need more room than the box gives them, and does the box scroll then?
        more: rows.scrollHeight - rows.clientHeight,
        scrolls: getComputedStyle(rows).overflowY,
        pageHeld: getComputedStyle(document.documentElement).overflowY,
        firstTwo: all.slice(0, 2).map((link) => Math.round(link.getBoundingClientRect().top)),
        outside: [...dialog.querySelectorAll('a[data-language], input, button')].filter((part) => {
          const at = part.getBoundingClientRect();
          return at.left < box.left - 0.5 || at.right > box.right + 0.5;
        }).length,
        hreflang: all.every((link) => link.getAttribute('hreflang') === link.dataset.language && new URL((link as HTMLAnchorElement).href).searchParams.get('lang') === link.dataset.language),
      };
    });
    expect(facts.box[0], 'inside the window').toBeGreaterThanOrEqual(0);
    expect(facts.box[1]).toBeGreaterThanOrEqual(0);
    expect(facts.box[2]).toBeLessThanOrEqual(size.width);
    expect(facts.box[3]).toBeLessThanOrEqual(size.height);
    expect(facts.outside, 'rows and controls that reach out of the list').toBe(0);
    expect(facts.scrolls, 'the rows scroll in the list').toBe('auto');
    expect(facts.pageHeld, 'the page behind does not').toBe('hidden');
    // Every language once, by its own name, in the order that keeps each script together whatever the page is in.
    const order = new Intl.Collator('en');
    const byName = [...game.languages].sort((a, b) => order.compare(ownName(a), ownName(b)) || (a < b ? -1 : 1));
    expect(facts.all).toEqual(byName);
    // The visitor's languages first: the one in use, and the site's first, always.
    expect(facts.yours[0]).toBe(started);
    expect(facts.yours).toContain(first);
    expect(facts.hreflang, 'each row is a link to the page in its language').toBe(true);
    // Two columns are read across, then down; on a phone there is one.
    if (game.languages.length > 1) expect(facts.firstTwo[0] === facts.firstTwo[1], 'the first two rows stand side by side').toBe(!isMobile);
    // Each row names its language twice: as its speakers write it, and as the first language calls it.
    const last = game.languages.at(-1)!;
    await expect(row(page, last)).toContainText(ownName(last));
    if (firstName(last) !== ownName(last)) await expect(row(page, last)).toContainText(firstName(last));
    for (const code of game.languages.filter((one) => game.languageSettings?.[one]?.partial).slice(0, 1)) {
      await expect(row(page, code).locator('.kit-languages__tag')).toHaveText(textIn(started, 'language.partial'));
    }

    // Typing: the code, the name in the first language and the own name each find the language.
    const search = list(page).locator('input[type="search"]');
    const found = list(page).locator('[data-languages-group="found"] a[data-language]');
    for (const typed of [last, firstName(last), ownName(last)]) {
      await search.fill(typed);
      await expect(found.filter({ has: page.locator(`xpath=self::*[@data-language="${last}"]`) }), `"${typed}" finds ${last}`).toHaveCount(1);
      expect(await found.count()).toBeLessThanOrEqual(game.languages.length);
    }
    await search.fill(last.toUpperCase());
    await expect(found.first(), 'in capitals as well').toBeVisible();
    // Nothing matches: the list says so, to a screen reader too.
    await search.fill('zzqxjv kwpfh');
    await expect(found).toHaveCount(0);
    await expect(list(page).locator('[role="status"]')).toHaveText(textIn(started, 'language.none'));
    await search.fill('');
    await expect(row(page, first, 'yours')).toBeVisible();
    await expect(list(page).locator('[role="status"]')).toHaveText('');
  });

  test('between a phone and a desk the whole list is inside the window, as near the button as that allows, and every row can be hit, in every language', async ({ page }) => {
    test.slow(); // every language is a page load of its own, and the list is opened at each width
    // From the width at which the list stops being a sheet to one at which it has room beside the
    // button. The button is not the last thing in the header: a list hung from its far edge began
    // outside a window of 600 to 860 px (a tablet held upright, a phone held sideways), where nothing
    // scrolls to it. The widths are set here, whatever the screen of the test: with a pointer, and with
    // a finger.
    const own = page.viewportSize()!;
    const height = own.height;
    for (const code of spoken) {
      await openList(page, `?lang=${code}`);
      await expect(html(page)).toHaveAttribute('lang', code);
      for (const width of [600, 640, 700, 768, 860, 1000]) {
        await page.setViewportSize({ width, height });
        await button(page).click();
        await expect(list(page)).toBeVisible();
        const at = await page.evaluate(() => {
          const from = document.querySelector('[data-language-button]')!.getBoundingClientRect();
          const box = document.querySelector('dialog[data-languages]')!.getBoundingClientRect();
          const rtl = getComputedStyle(document.documentElement).direction === 'rtl';
          const wide = document.documentElement.clientWidth;
          // The near side is where the list begins: the left on a page written from the left.
          return {
            near: rtl ? wide - box.right : box.left,
            far: rtl ? box.left : wide - box.right,
            button: rtl ? from.left : wide - from.right,
            // The room left between the window's near side and the list, were its far edge on the button's.
            room: (rtl ? wide - from.left : from.right) - box.width,
            top: box.top,
            bottom: box.bottom,
          };
        });
        const where = `${code}, ${width} px`;
        expect(at.near, `${where}: the list begins inside the window`).toBeGreaterThanOrEqual(0);
        expect(at.far, `${where}: the list ends inside the window`).toBeGreaterThanOrEqual(0);
        expect(at.top, `${where}: the list is under the button`).toBeGreaterThan(0);
        expect(at.bottom, `${where}: the list ends above the foot of the window`).toBeLessThanOrEqual(height);
        if (at.room >= 8) expect(Math.abs(at.far - at.button), `${where}: there is room, so the list's far edge is on the button's`).toBeLessThanOrEqual(1);
        else expect(Math.abs(at.near - 8), `${where}: there is no room, so the list begins at the window's side`).toBeLessThanOrEqual(1);
        const rows = await list(page).locator('a[data-language]').count();
        const hit = await missedAtTheMiddle(page, 'dialog[data-languages] a[data-language], dialog[data-languages] input, dialog[data-languages] [data-languages-close]');
        expect(hit.missed, `${where}: rows and controls of the list that cannot be hit at their middle`).toEqual([]);
        expect(hit.tried, `${where}: every row, the box to type in and the way out`).toBe(rows + 2);
        await page.keyboard.press('Escape');
        await expect(list(page)).toHaveCount(0);
      }
      await page.setViewportSize(own);
    }
  });

  test('the address names the language where it would be read as another, a search without one is read in the first language, and the language of a link is for that visit only', async ({ page, context }) => {
    const other = others[0]!;
    const word = game.e2e.search.query;
    // 1. `lang` in the address: that language, and every address of the visit says it.
    await openList(page, `?lang=${other}`);
    await expect(html(page)).toHaveAttribute('lang', other);
    expect(await kept(page), "a link's language is not kept").toBeNull();
    await page.locator('.kit-grid__item .kit-card__title a').first().click();
    await expect(page.locator('dialog.kit-dialog')).toBeVisible();
    expect(new URL(page.url()).searchParams.get('lang')).toBe(other);
    await page.keyboard.press('Escape');
    await expect(page.locator('dialog.kit-dialog')).toHaveCount(0);
    expect(new URL(page.url()).searchParams.get('lang')).toBe(other);
    await expect(page.locator('.kit-header__name a')).toHaveAttribute('href', new RegExp(`[?&]lang=${other}$`));
    await expect(page.locator('.kit-footer a[href*="credits/"]')).toHaveAttribute('href', new RegExp(`[?&]lang=${other}$`));

    // 2. The visitor picks it: it is their own from now on, and an address that asks nothing says nothing.
    await pickLanguage(page, other);
    await expect(html(page)).toHaveAttribute('lang', other);
    expect(await address(page)).toBe(listAt());
    expect(await kept(page)).toBe(other);
    await expect(page.locator('.kit-header__name a')).toHaveAttribute('href', basePath);
    // A search would be read in the first language without it: the address says the language.
    await page.locator('#kit-search').fill(word);
    await expect.poll(() => address(page)).toBe(listAt({ q: word, lang: other }));
    for (const link of await page.locator('.kit-grid__item .kit-card__title a').all()) {
      expect(await link.getAttribute('href'), 'the address of a card over that list').toContain(`lang=${other}`);
    }

    // 3. A search without a language, in a tab of the same browser: the first language, whatever was picked.
    const sent = await context.newPage();
    // The address as the site writes it: the kit leaves an address it is sent as it is.
    await sent.goto(listAt({ q: word }));
    await expect(sent.locator('.kit-grid__item').first()).toBeVisible();
    await expect(html(sent)).toHaveAttribute('lang', first);
    await expect(sent.locator(`.kit-grid__item[data-card-id="${game.e2e.search.id}"]`)).toHaveCount(1);
    expect(await address(sent)).toBe(listAt({ q: word }));
    expect(await kept(sent), 'the pick is as it was').toBe(other);
    // An address that asks nothing: the visitor's own language.
    await sent.goto(basePath + listQuery());
    await expect(html(sent)).toHaveAttribute('lang', other);
    // A language the site does not have is none.
    await sent.goto(basePath + listQuery('?lang=zz-nowhere'));
    await expect(html(sent)).toHaveAttribute('lang', other);
    await sent.close();
  });

  test('Back, Forward and a reload keep the language and the place in the list', async ({ page }) => {
    const other = others[0]!;
    const scrollY = () => page.evaluate(() => Math.round(window.scrollY));
    await openList(page);
    await pickLanguage(page, other);
    await expect(page.locator(`.kit-page[data-card-texts="${other}"]`)).toHaveCount(1);
    // Some way down the list, a card whose name is on screen, clear of the search bar: a click does not scroll.
    const room = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
    test.skip(room < 500, 'the whole list fits on about one screen');
    const target = Math.min(1200, room - 200);
    await page.evaluate((y) => window.scrollTo(0, y), target);
    await expect.poll(scrollY).toBe(target);
    const onScreen = () =>
      page.evaluate(() => {
        const bar = document.querySelector('.kit-searchbar')?.getBoundingClientRect().bottom ?? 0;
        for (const item of document.querySelectorAll<HTMLElement>('.kit-grid__item')) {
          const box = item.querySelector('.kit-card__title a')?.getBoundingClientRect();
          if (box && box.top > bar + 8 && box.bottom < window.innerHeight - 8) return item.dataset.cardId ?? null;
        }
        return null;
      });
    await expect.poll(onScreen, { message: 'a card with its name on screen' }).not.toBeNull();
    const id = (await onScreen())!;
    await page.locator(`.kit-grid__item[data-card-id="${id}"] .kit-card__title a`).click();
    const dialog = page.locator('dialog.kit-dialog');
    await expect(dialog).toBeVisible();
    const before = await scrollY();
    expect(before).toBeGreaterThan(0);

    await page.goBack();
    await expect(dialog).toHaveCount(0);
    await expect(html(page)).toHaveAttribute('lang', other);
    await page.waitForTimeout(200); // anything that would move the page has had its chance
    expect(await scrollY(), 'the place after Back').toBe(before);

    await page.goForward();
    await expect(dialog).toBeVisible();
    await expect(html(page)).toHaveAttribute('lang', other);
    await page.goBack();
    await expect(dialog).toHaveCount(0);
    expect(await scrollY(), 'the place after Forward and Back').toBe(before);

    await page.reload();
    await expect(page.locator('.kit-grid__item').first()).toBeVisible();
    await expect(html(page)).toHaveAttribute('lang', other);
    await expect.poll(scrollY, 'the place after a reload').toBe(before);
    expect(await address(page), 'the address is as it was: the language is the visitor\'s own').toBe(listAt());

    // The language is the page's, not an entry's: picked anew on a later entry, it is the language of
    // every entry Back and Forward lead to.
    // (The filter is the one the config names for the tests: a site may hide a filter of the panel and
    // draw its control itself, and the first chip of the panel is then one that nobody can press.)
    await openFilters(page);
    const chip = page.locator(`[data-filter="${game.e2e.filter.id}"] [data-value="${game.e2e.filter.value}"]`);
    await expect(chip).toHaveCount(1);
    await chip.click();
    await expect(chip).toHaveAttribute('aria-pressed', 'true');
    const filtered = await address(page);
    expect(filtered).not.toBe(listAt());
    await pickLanguage(page, first);
    await page.goBack();
    await expect.poll(() => address(page)).toBe(listAt());
    await expect(html(page)).toHaveAttribute('lang', first);
    await page.goForward();
    await expect.poll(() => address(page)).toBe(filtered);
    await expect(html(page)).toHaveAttribute('lang', first);
    await page.reload();
    await expect(page.locator('.kit-grid__item').first()).toBeVisible();
    await expect(html(page)).toHaveAttribute('lang', first);
  });

  test("the tab's title stays in the first language, whatever the page is in", async ({ page }) => {
    const other = others[0]!;
    const id = Object.keys(cardTranslations(other))[0] ?? game.e2e.search.id;
    await page.goto(`${cardPath(id)}?lang=${other}`);
    await expect(page.locator('dialog.kit-dialog')).toBeVisible();
    await expect(html(page)).toHaveAttribute('lang', other);
    const translated = (cardTranslations(other)[id] as { name?: string } | undefined)?.name;
    if (translated) await expect(page.locator('dialog.kit-dialog .kit-card__title')).toHaveText(translated);
    await expect(page).toHaveTitle(`${cardById(id).name} · ${game.site.name}`);
    await page.goto(`${basePath}credits/?lang=${other}`);
    await expect(page.locator('[data-credits]')).toBeVisible();
    await expect(page).toHaveTitle(`${textIn(first, 'credits.title')} · ${game.site.name}`);
    await expect(page.locator('[data-credits] h2').first()).toHaveText(textIn(other, 'credits.title'));
    await page.goto(basePath + listQuery(`?lang=${other}`));
    await expect(page).toHaveTitle(game.site.name);
  });

  test('texts the game translated show in the language, and addresses keep the names of the first', async ({ page }) => {
    const other = others[0]!;
    await openList(page);
    const before = await page.locator('.kit-grid__item .kit-card__title a').first().getAttribute('href');
    await pickLanguage(page, other);
    const texts = game.texts[other] ?? {};
    if (texts['filters.button']) await expect(page.locator('[aria-controls="kit-filters"]')).toContainText(texts['filters.button']);
    if (texts['footer.credits']) await expect(page.locator('.kit-footer a[href*="credits/"]')).toHaveText(texts['footer.credits']);
    await page.goto(basePath + listQuery(`?lang=${first}`));
    await expect(page.locator(`.kit-grid__item .kit-card__title a[href^="${before!.split('?')[0]}"]`).first()).toBeVisible();
    // A translated card shows its translated name, at the same address.
    const [id, translated] = Object.entries(cardTranslations(other)).find(([, entry]) => entry.name) ?? [];
    if (id && translated?.name) {
      await page.goto(cardPath(id));
      await expect(html(page)).toHaveAttribute('lang', other);
      await expect(page.locator('dialog.kit-dialog .kit-card__title')).toHaveText(translated.name);
      // The card's own address, and no language in it. (A site's own rule may name the card's list there.)
      expect(new URL(page.url()).pathname).toBe(cardPath(id));
      expect(new URL(page.url()).searchParams.has('lang')).toBe(false);
    }
  });

  test('a page in a language written from right to left is laid out from the right, its cards stay as they are printed, and the arrows lead on', async ({ page, isMobile }) => {
    test.skip(!rightToLeft || !leftToRight, 'the game has no language written from right to left, or no other');
    await openList(page, `?lang=${rightToLeft}`);
    await expect(html(page)).toHaveAttribute('dir', 'rtl');
    await openFilters(page);
    const laid = await page.evaluate(() => {
      const box = (selector: string) => document.querySelector(selector)?.getBoundingClientRect();
      const items = [...document.querySelectorAll<HTMLElement>('.kit-grid__item')].sort((a, b) => Number(a.getAttribute('aria-posinset')) - Number(b.getAttribute('aria-posinset')));
      const grid = document.getElementById('cards')!.getBoundingClientRect();
      const card = items[0]!.querySelector('.kit-card');
      return {
        wide: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        nameRightOfTools: box('.kit-header__name')!.left >= box('.kit-header__tools')!.right - 1 || box('.kit-header__name')!.bottom <= box('.kit-header__tools')!.top + 1,
        firstCardAtTheRight: Math.abs(items[0]!.getBoundingClientRect().right - grid.right) <= 1,
        secondCardLeftOfIt: items.length < 2 || items[1]!.getBoundingClientRect().top > items[0]!.getBoundingClientRect().top || items[1]!.getBoundingClientRect().right < items[0]!.getBoundingClientRect().left,
        cardsOutside: items.filter((item) => item.getBoundingClientRect().left < grid.left - 1 || item.getBoundingClientRect().right > grid.right + 1).length,
        cardDir: card?.getAttribute('dir') ?? null,
        skip: getComputedStyle(document.querySelector('.kit-skip')!).insetInlineStart,
      };
    });
    expect(laid.wide, 'nothing is wider than the window').toBeLessThanOrEqual(0);
    expect(laid.nameRightOfTools, "the site's name is at the right, the choice of languages and the theme at the left").toBe(true);
    expect(laid.firstCardAtTheRight, 'the first card of the list stands at the right').toBe(true);
    expect(laid.secondCardLeftOfIt).toBe(true);
    expect(laid.cardsOutside, 'cards outside the list').toBe(0);
    // A card keeps the direction of the site's first language: a translation does not mirror it.
    expect(laid.cardDir).toBe(languageDir(game, first) === 'rtl' ? null : 'ltr');

    // What stands in a card and is no text of it (the type in the band, a trait, the kit's line under
    // a picture) is in the language of the page: it runs the way its first letter is written, inside
    // a card that keeps its own direction.
    const againstTheirLetters = () =>
      page.locator('.kit-card__type, .kit-card__traits li, .kit-card__picture figcaption').evaluateAll((lines) =>
        lines.flatMap((line) => {
          const letter = /\p{L}/u.exec(line.textContent ?? '')?.[0];
          if (letter === undefined) return [];
          const written = /[\p{Script=Arabic}\p{Script=Hebrew}\p{Script=Syriac}\p{Script=Thaana}\p{Script=Nko}\p{Script=Adlam}]/u.test(letter) ? 'rtl' : 'ltr';
          return getComputedStyle(line).direction === written ? [] : [`${line.className || line.tagName.toLowerCase()} "${(line.textContent ?? '').trim().slice(0, 30)}" runs ${getComputedStyle(line).direction}`];
        }),
      );
    expect(await againstTheirLetters(), 'labels in the cards of the list that run against their own letters').toEqual([]);
    const pictureField = Object.keys(game.fields).find((key) => game.fields[key]!.kind === 'picture');
    const pictured = pictureField === undefined ? undefined : listed.find((card) => typeof (card as Record<string, unknown>)[pictureField] === 'string');
    if (pictured) {
      await page.goto(`${cardPath(pictured.id)}?lang=${rightToLeft}`);
      await expect(page.locator('dialog.kit-dialog .kit-card')).toBeVisible();
      expect(await againstTheirLetters(), "lines in a card's details that run against their own letters").toEqual([]);
      await openList(page, `?lang=${rightToLeft}`);
    }

    // The card's details: the arrow that points the way the list is read leads on.
    const ids = await page.locator('.kit-grid__item').evaluateAll((items) =>
      items.sort((a, b) => Number(a.getAttribute('aria-posinset')) - Number(b.getAttribute('aria-posinset'))).map((item) => (item as HTMLElement).dataset.cardId),
    );
    if (ids.length > 1) {
      await page.locator(`.kit-grid__item[data-card-id="${ids[0]}"] .kit-card__title a`).click();
      const dialog = page.locator('dialog.kit-dialog');
      await expect(dialog).toHaveAttribute('data-card-id', ids[0]!);
      await page.keyboard.press('ArrowLeft');
      await expect(dialog, 'the left arrow leads on').toHaveAttribute('data-card-id', ids[1]!);
      await page.keyboard.press('ArrowRight');
      await expect(dialog, 'the right arrow leads back').toHaveAttribute('data-card-id', ids[0]!);
      // The two buttons have changed sides with the page: the one that leads on is at the left.
      const sides = await dialog.locator('.kit-dialog__steps button').evaluateAll((buttons) => buttons.map((one) => one.getBoundingClientRect().left));
      expect(sides[0], 'the button that leads back is at the right').toBeGreaterThan(sides[1]!);
      await page.keyboard.press('Escape');
    }

    // The way back from the credits points to the right there, and to the left in a language written from the left.
    await page.goto(`${basePath}credits/?lang=${rightToLeft}`);
    await expect(page.locator('[data-credits] a').first()).toHaveText(new RegExp(`^→\\s`));
    // A credit line and the terms of a permission are the site's data, in whatever language they were
    // written. One that begins with a letter written from the left and ends with a stop or a bracket
    // keeps that at its end, at the right, on a page that runs the other way. (A line that wraps is
    // passed over, and so is one of another kind: a site may have none to look at.)
    const ends = await page.locator('[data-credit-line], .kit-credits__terms').evaluateAll((lines) =>
      lines.flatMap((line) => {
        const node = line.firstChild;
        const text = line.textContent ?? '';
        if (!(node instanceof Text) || node.data !== text || !/^\p{Script=Latin}.*[.!?)\]]$/su.test(text)) return [];
        const at = (from: number) => {
          const range = document.createRange();
          range.setStart(node, from);
          range.setEnd(node, from + 1);
          return range.getBoundingClientRect();
        };
        const [head, tail] = [at(0), at(text.length - 1)];
        return Math.abs(head.top - tail.top) > 1 ? [] : [{ text, endsAtTheRight: tail.left > head.left }];
      }),
    );
    expect(
      ends.filter((line) => !line.endsAtTheRight).map((line) => line.text),
      'lines of the credits whose last sign stands before their first letter',
    ).toEqual([]);
    await page.goto(`${basePath}credits/?lang=${leftToRight}`);
    await expect(page.locator('[data-credits] a').first()).toHaveText(new RegExp(`^←\\s`));
    // Back to a language written from the left: the page says so again.
    expect(await html(page).evaluate((root) => getComputedStyle(root).direction)).toBe('ltr');

    // The list of languages opens at the button's side, inside the window.
    await openList(page, `?lang=${rightToLeft}`);
    await button(page).click();
    await expect(list(page)).toBeVisible();
    const at = await page.evaluate(() => {
      const from = document.querySelector('[data-language-button]')!.getBoundingClientRect();
      const box = document.querySelector('dialog[data-languages]')!.getBoundingClientRect();
      return { left: box.left, right: box.right, button: from.left, width: document.documentElement.clientWidth };
    });
    expect(at.left).toBeGreaterThanOrEqual(0);
    expect(at.right).toBeLessThanOrEqual(at.width);
    if (!isMobile) expect(Math.abs(at.left - at.button), "the list's edge is on the button's").toBeLessThanOrEqual(1);
  });

  test('a card says which of its texts are in the language of the page, which way each runs, and which are still the first language\'s', async ({ page }) => {
    test.skip(!withCards, 'no language has card texts for some cards and not for others');
    const code = withCards!;
    const file = cardTranslations(code) as Record<string, Record<string, unknown>>;
    const has = listed.find((card) => file[card.id]?.name !== undefined && file[card.id]!.name !== card.name);
    const lacks = listed.find((card) => file[card.id] === undefined);
    test.skip(!has || !lacks, 'the default section has no card of each kind');
    await page.goto(`${cardPath(has!.id)}?lang=${code}`);
    const title = page.locator('dialog.kit-dialog .kit-card__title');
    await expect(title).toHaveText(String(file[has!.id]!.name));
    await expect(title).toHaveAttribute('data-field', 'name');
    await expect(title).toHaveAttribute('dir', languageDir(game, code));
    expect(await title.getAttribute('lang'), 'a text in the language of the page names no other').toBeNull();
    // A card the language does not have: its texts are the first language's, and say so.
    await page.goto(`${cardPath(lacks!.id)}?lang=${code}`);
    await expect(title).toHaveText(lacks!.name as string);
    await expect(title).toHaveAttribute('lang', first);
    await expect(title).toHaveAttribute('dir', languageDir(game, first));
    // In the first language a card says nothing of the kind: it is as it always was.
    await page.goto(`${cardPath(lacks!.id)}?lang=${first}`);
    await expect(title).toHaveText(lacks!.name as string);
    expect(await title.evaluate((element) => [element.getAttribute('lang'), element.getAttribute('dir'), element.getAttribute('data-field')])).toEqual([null, null, null]);
    expect(await page.locator('.kit-grid__item .kit-card').first().getAttribute('dir')).toBeNull();
  });

  test("the site's part for the note stands in a card's details, right under the card, while the page is in another language than the first", async ({ page }) => {
    await openList(page);
    const places = ((await page.locator('.kit-page').getAttribute('data-parts')) ?? '').split(' ');
    test.skip(!places.includes('note'), 'the site has no part for the note');
    const other = withCards ?? others[0]!;
    const id = Object.keys(cardTranslations(other))[0] ?? game.e2e.search.id;
    await page.goto(`${cardPath(id)}?lang=${other}`);
    const dialog = page.locator('dialog.kit-dialog');
    await expect(dialog.locator('[data-part="note"]')).toHaveCount(1);
    expect(
      await dialog.evaluate((element) => {
        const note = element.querySelector('[data-part="note"]')!;
        return { underTheCard: note.previousElementSibling?.classList.contains('kit-card') ?? false, beforeTheSitesOwn: !note.previousElementSibling?.matches('[data-part]') };
      }),
    ).toEqual({ underTheCard: true, beforeTheSitesOwn: true });
    // What the file says a text is from is the site's to show: it is no text of the card, and not in the page as one.
    const said = Object.values((cardTranslations(other) as Record<string, Record<string, unknown>>)[id] ?? {}).some((value) => typeof value === 'object');
    if (said) await expect(dialog.locator('.kit-card')).not.toContainText(FROM_KEY);
    await page.goto(`${cardPath(id)}?lang=${first}`);
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('[data-part="note"]')).toHaveCount(0);
  });

  test('in every language nothing is wider than a 320 px screen, no control reaches out of the window and no word of one is cut off', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'phone', 'checked once, at the phone size');
    test.slow(); // every language is a page load of its own
    await page.setViewportSize({ width: 320, height: 640 });
    for (const code of spoken) {
      await openList(page, `?lang=${code}`);
      await expect(html(page)).toHaveAttribute('lang', code);
      // The first card, before the filters are opened: under them the list begins below the screen, and its rows are not in the page.
      const item = (await page.locator('.kit-grid__item').first().boundingBox())!;
      expect(item.x, `${code}: the first card`).toBeGreaterThanOrEqual(0);
      expect(item.x + item.width, `${code}: the first card`).toBeLessThanOrEqual(320);
      await openFilters(page);
      const look = () =>
        page.evaluate(() => {
          const width = document.documentElement.clientWidth;
          const shown = (element: Element) => {
            const style = getComputedStyle(element);
            return style.display !== 'none' && style.visibility !== 'hidden' && element.getClientRects().length > 0;
          };
          const name = (element: Element) => `<${element.tagName.toLowerCase()} class="${element.getAttribute('class') ?? ''}"> "${(element.textContent ?? '').trim().slice(0, 30)}"`;
          const controls = [...document.querySelectorAll<HTMLElement>('.kit-header a, .kit-header button, .kit-searchbar button, #kit-filters legend, #kit-filters button, #kit-filters label, .kit-results *, .kit-footer a, .kit-footer button, dialog[open] a, dialog[open] button, dialog[open] h2')].filter(shown);
          return {
            wide: document.documentElement.scrollWidth - width,
            outside: controls.filter((element) => element.getBoundingClientRect().left < -0.5 || element.getBoundingClientRect().right > width + 0.5).map(name),
            // A box whose words need more room than it has, and hides the rest.
            cut: controls.filter((element) => element.clientWidth > 0 && element.scrollWidth > element.clientWidth + 1 && getComputedStyle(element).overflowX !== 'visible').map(name),
            tried: controls.length,
          };
        });
      const onPage = await look();
      expect(onPage.tried, `${code}: controls looked at`).toBeGreaterThan(5);
      expect(onPage.wide, `${code}: horizontal overflow in px`).toBeLessThanOrEqual(0);
      expect(onPage.outside, `${code}: controls that reach out of the window`).toEqual([]);
      expect(onPage.cut, `${code}: controls whose words are cut off`).toEqual([]);
      // The list of languages, open.
      await button(page).click();
      await expect(list(page)).toBeVisible();
      const inList = await look();
      expect(inList.outside, `${code}, the list of languages: rows that reach out of the window`).toEqual([]);
      expect(inList.cut, `${code}, the list of languages: words that are cut off`).toEqual([]);
      const sheet = (await list(page).boundingBox())!;
      expect(sheet.x).toBeGreaterThanOrEqual(0);
      expect(sheet.x + sheet.width).toBeLessThanOrEqual(320);
      await page.keyboard.press('Escape');
    }
  });

  test('in every language, every card fits its place in the grid', async ({ page }) => {
    // What site.spec.ts asks of the first language, of each of the others: a language whose words are
    // longer wraps more lines, and `grid.cardHeight` is given the language to give such a page more.
    test.skip(spoken.length < 2, 'no other language has texts of its own');
    test.slow(); // every language is walked at every width where the height is tightest
    const tooTall: string[] = [];
    for (const code of spoken.filter((one) => one !== first)) tooTall.push(...(await cardsTooTall(page, code)));
    expect(tooTall, 'cards whose content in a language is taller than grid.cardHeight allows on a page in it').toEqual([]);
  });
});

test.describe('a site in more than one language, on a first visit', () => {
  test.skip(game.languages.length < 2, 'the game has one language');
  test.use({ consent: 'ask' });

  test('with the question about Google Analytics unanswered, the choice of languages is hit at its middle and works, at the width of this screen and at three between a desk and a phone', async ({ page, isMobile }, testInfo) => {
    test.skip(!game.analytics, 'the game has no Google Analytics');
    const own = page.viewportSize()!;
    const other = others[0]!;
    // Between a desk and a phone: 1000 px, a tablet held upright, and the narrowest window in which the
    // list is no sheet, where it has the least room beside the button.
    for (const width of isMobile ? [own.width] : [own.width, 1000, 768, 600]) {
      await page.setViewportSize({ width, height: own.height });
      await openList(page, `?lang=${first}`);
      const question = page.locator('[data-consent]');
      await expect(question).toBeVisible();
      const onPage = await missedAtTheMiddle(page, '[data-consent-answer], [data-language-button], [data-theme-choice]');
      expect(onPage.missed, `${width} px: something lies over these`).toEqual([]);
      expect(onPage.tried, `${width} px: the two answers, the button of the languages and the three themes`).toBe(6);
      await page.evaluate(() => window.scrollTo(0, 0));
      await button(page).click();
      await expect(list(page)).toBeVisible();
      const rows = await list(page).locator('a[data-language]').count();
      const inList = await missedAtTheMiddle(page, 'dialog[data-languages] a[data-language], dialog[data-languages] input, dialog[data-languages] [data-languages-close]');
      expect(inList.missed, `${width} px, the list open: something lies over these`).toEqual([]);
      expect(inList.tried, `${width} px: every row, the box to type in and the way out`).toBe(rows + 2);
      await testInfo.attach(`first-visit-languages-${width}`, { body: await page.screenshot(), contentType: 'image/png' });
      await row(page, other).click();
      await expect(list(page)).toHaveCount(0);
      await expect(html(page)).toHaveAttribute('lang', other);
      await expect(question, 'the question is still asked').toBeVisible();
    }
  });

  test('on a 320 px screen the question about Google Analytics keeps its two answers inside it, in every language', async ({ page }, testInfo) => {
    test.skip(!game.analytics, 'the game has no Google Analytics');
    test.skip(testInfo.project.name !== 'phone', 'checked once, at the phone size');
    test.slow(); // every language is a page load of its own
    await page.setViewportSize({ width: 320, height: 640 });
    for (const code of spoken) {
      await openList(page, `?lang=${code}`);
      await expect(html(page)).toHaveAttribute('lang', code);
      const question = page.locator('[data-consent="page"]');
      await expect(question).toBeVisible();
      const seen = await question.evaluate((box) => {
        const frame = box.getBoundingClientRect();
        const answers = [...box.querySelectorAll<HTMLElement>('[data-consent-answer]')].map((answer) => answer.getBoundingClientRect());
        return {
          answers: answers.length,
          // How far an answer reaches past the question's own edge, in px (0: it is inside).
          past: Math.max(0, ...answers.map((answer) => Math.max(frame.left - answer.left, answer.right - frame.right, frame.top - answer.top, answer.bottom - frame.bottom))),
          sideBySide: answers.length === 2 && Math.abs(answers[0]!.top - answers[1]!.top) < 1,
          sameWidth: answers.length === 2 && Math.abs(answers[0]!.width - answers[1]!.width) < 1,
          wide: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        };
      });
      expect(seen.answers, `${code}: the two answers`).toBe(2);
      expect(seen.past, `${code}: px an answer reaches out of the question`).toBeLessThanOrEqual(0.5);
      expect(seen.wide, `${code}: horizontal overflow in px`).toBeLessThanOrEqual(0);
      // In the first language the answers stand as they always did: side by side, of one width.
      if (code === first) {
        expect(seen.sideBySide, 'the answers side by side').toBe(true);
        expect(seen.sameWidth, 'the answers of one width').toBe(true);
      }
    }
  });

  test('while the question stands a pick rides in the address and nothing is kept; the answer keeps it and the address goes plain', async ({ page }) => {
    test.skip(!game.analytics, 'the game has no Google Analytics');
    const other = others[0]!;
    await openList(page);
    const started = (await html(page).getAttribute('lang'))!;
    const pick = started === other ? first : other;
    await pickLanguage(page, pick);
    await expect(html(page)).toHaveAttribute('lang', pick);
    expect(await address(page)).toBe(listAt({ lang: pick }));
    expect(await kept(page), 'nothing is kept before the answer').toBeNull();
    // A reload: still the language picked, from the address.
    await page.reload();
    await expect(page.locator('.kit-grid__item').first()).toBeVisible();
    await expect(html(page)).toHaveAttribute('lang', pick);
    expect(await address(page)).toBe(listAt({ lang: pick }));
    // Another entry (a filter), another pick there, and Back: the entry before is in the language picked
    // last, and its address says so. The language is the page's, not an entry's.
    await openFilters(page);
    const chip = page.locator('#kit-filters .kit-chip:not([disabled])').first();
    await chip.click();
    await expect(chip).toHaveAttribute('aria-pressed', 'true');
    const last = game.languages.find((code) => code !== pick && code !== started) ?? started;
    await pickLanguage(page, last);
    expect(new URL(page.url()).searchParams.get('lang')).toBe(last);
    await page.goBack();
    await expect.poll(() => address(page)).toBe(listAt({ lang: last }));
    await expect(html(page)).toHaveAttribute('lang', last);
    await pickLanguage(page, pick);
    await expect.poll(() => address(page)).toBe(listAt({ lang: pick }));
    // The answer, here "no": the pick is kept and the address goes plain.
    await page.locator('[data-consent="page"] [data-consent-answer="no"]').click();
    await expect(page.locator('[data-consent]')).toHaveCount(0);
    await expect.poll(() => address(page)).toBe(listAt());
    expect(await kept(page)).toBe(pick);
    await expect(html(page)).toHaveAttribute('lang', pick);
    await page.reload();
    await expect(page.locator('.kit-grid__item').first()).toBeVisible();
    await expect(html(page)).toHaveAttribute('lang', pick);
    expect(await address(page)).toBe(listAt());
  });
});

// ---- the kit's note under a card (ui/Note.tsx), in a site that takes it: it says so by `note` in the config

type Entry = Readonly<Record<string, unknown>>;
const printedWords: readonly string[] = game.note?.printed ?? [];
/** The texts of a card that the language's file has, each with what the file says it is from. */
const textsOf = (code: string, id: string): { field: string; from?: string }[] => {
  const own = (cardTranslations(code) as Readonly<Record<string, Entry>>)[id];
  if (!own) return [];
  const from = (own[FROM_KEY] ?? {}) as Readonly<Record<string, string>>;
  return Object.keys(own)
    .filter((field) => field !== FROM_KEY)
    .map((field) => ({ field, from: from[field] }));
};
/** The ones the note names: every text that is not from a word the site calls the printed edition. */
const namedOf = (code: string, id: string) => textsOf(code, id).filter((text) => text.from === undefined || !printedWords.includes(text.from));
const printedOf = (code: string, id: string) => textsOf(code, id).filter((text) => text.from !== undefined && printedWords.includes(text.from));
/** A card of some language's file that `fits`, with its language: the first there is. */
const cardWhere = (fits: (code: string, id: string) => boolean): { code: string; id: string } | undefined => {
  for (const code of others) {
    const id = Object.keys(cardTranslations(code)).find((one) => fits(code, one));
    if (id !== undefined) return { code, id };
  }
  return undefined;
};
/** A card with a text the note names; where the site has one, a card that has a printed text beside it. */
const noted = cardWhere((code, id) => namedOf(code, id).length > 0 && printedOf(code, id).length > 0) ?? cardWhere((code, id) => namedOf(code, id).length > 0);
/** A card with two texts the note names, a card whose texts are all the printed edition's, and a card the language's file does not have. */
const twoNamed = cardWhere((code, id) => namedOf(code, id).length > 1);
/** Such a card in each language that has one, at most three of them: the words of each are of another length. */
const twoNamedIn = others.flatMap((code) => {
  const id = Object.keys(cardTranslations(code)).find((one) => namedOf(code, one).length > 1);
  return id === undefined ? [] : [{ code, id }];
}).slice(0, 3);
const allPrinted = cardWhere((code, id) => textsOf(code, id).length > 0 && namedOf(code, id).length === 0);
/** What a row of the note says of a text, in a language: the text's label, and the site's words for what it is from. */
const rowIn = (code: string, text: { field: string; from?: string }) => {
  const own = text.from === undefined ? undefined : (game.texts[code]?.[`note.from.${text.from}`] ?? game.texts[first]?.[`note.from.${text.from}`]);
  return fill(textIn(code, 'note.row'), { label: textIn(code, `field.${text.field}`), from: own ?? textIn(code, 'note.from') });
};
/** The name of the first language in a language: what the note's sentence and its button call it. */
const firstIn = (code: string) => textIn(code, `language.${first}`);

const dialogOf = (page: Page) => page.locator('dialog.kit-dialog');
const noteOf = (page: Page) => dialogOf(page).locator('[data-part="note"] [data-note]');
const markOf = (page: Page) => noteOf(page).locator('.kit-note__button');
const panelOf = (page: Page) => noteOf(page).locator('.kit-note__panel');
/** Opens a card by its own address in a language and waits for the language's card texts. */
async function openCardIn(page: Page, code: string, id: string): Promise<void> {
  await page.goto(`${cardPath(id)}?lang=${code}`);
  await expect(dialogOf(page)).toBeVisible();
  if (code !== first) await expect(page.locator(`.kit-page[data-card-texts="${code}"]`)).toHaveCount(1);
}
/** What `window.open` was called with, in place of a new tab: the fixtures stop a request to another host, and a test reads the address here. */
async function watchOpened(page: Page): Promise<() => Promise<string[][]>> {
  await page.addInitScript(() => {
    const opened: string[][] = [];
    (window as unknown as { kitOpened: string[][] }).kitOpened = opened;
    window.open = (...args: unknown[]) => {
      opened.push(args.map(String));
      return null;
    };
  });
  return () => page.evaluate(() => (window as unknown as { kitOpened: string[][] }).kitOpened);
}
/** How the open panel lies: inside the window, and over which texts of the card. */
const panelLies = (page: Page) =>
  dialogOf(page).evaluate((dialog) => {
    const panel = dialog.querySelector('.kit-note__panel')!.getBoundingClientRect();
    const texts = [...dialog.querySelectorAll<HTMLElement>('.kit-card [data-field], .kit-card .kit-card__title, .kit-card .kit-card__text')];
    const over = texts.filter((text) => {
      const box = text.getBoundingClientRect();
      return box.width > 0 && box.height > 0 && box.left < panel.right - 0.5 && box.right > panel.left + 0.5 && box.top < panel.bottom - 0.5 && box.bottom > panel.top + 0.5;
    });
    return {
      texts: texts.length,
      over: over.map((text) => text.dataset.field ?? text.className),
      outside: Math.max(0, -panel.left, -panel.top, panel.right - document.documentElement.clientWidth, panel.bottom - window.innerHeight),
      height: Math.round(panel.height),
    };
  });
/**
 * The buttons of the open panel as a finger finds them: what is wrong with their boxes (one that is
 * no finger high, two that meet, a correction that reaches out of its row, a correction that does
 * not stand straight above the next row's, the button under the rows over a row or out of the
 * panel), which rows stand in one line (the button beside its label), and how many buttons stand
 * straight above the button of the next row.
 */
const fingersOn = (page: Page) =>
  panelOf(page).evaluate((panel) => {
    const round = (value: number) => Math.round(value * 10) / 10;
    const rows = [...panel.querySelectorAll<HTMLElement>('[data-note-row]')].map((entry) => {
      const box = entry.querySelector('.kit-note__action')!.getBoundingClientRect();
      return { name: entry.dataset.noteRow!, line: entry.getBoundingClientRect(), box, beside: (box.top + box.bottom) / 2 < entry.querySelector('.kit-note__what')!.getBoundingClientRect().bottom };
    });
    const under = { name: 'the button under the rows', box: panel.querySelector('[data-note-original]')!.getBoundingClientRect() };
    const within = panel.getBoundingClientRect();
    const shared = (one: DOMRect, other: DOMRect) => [Math.min(one.right, other.right) - Math.max(one.left, other.left), Math.min(one.bottom, other.bottom) - Math.max(one.top, other.top)] as const;
    const wrong: string[] = [];
    for (const [at, one] of [...rows, under].entries()) {
      if (Math.round(one.box.height) < 44) wrong.push(`${one.name}: ${round(one.box.height)} px high`);
      for (const other of [...rows, under].slice(at + 1)) {
        const [wide, high] = shared(one.box, other.box);
        if (wide > 0.5 && high > 0.5) wrong.push(`${one.name} and ${other.name} meet: ${round(high)} px by ${round(wide)} px`);
      }
    }
    for (const [at, one] of rows.entries()) {
      const out = Math.max(one.line.top - one.box.top, one.box.bottom - one.line.bottom, one.line.left - one.box.left, one.box.right - one.line.right);
      if (out > 0.5) wrong.push(`${one.name}: its button reaches ${round(out)} px out of its row`);
      // The corrections stand in one column. A browser gives a finger's tap to the control it reckons nearest,
      // also from beside the control (from 9 px away in this suite's browser): of two buttons a pixel apart that
      // stand askew, a tap in the corner of the one presses the other, though their boxes do not meet.
      const next = rows[at + 1];
      if (next && Math.max(Math.abs(one.box.left - next.box.left), Math.abs(one.box.right - next.box.right)) > 0.5) {
        wrong.push(`${one.name} and ${next.name} do not stand straight above each other (${round(next.box.top - one.box.bottom)} px apart)`);
      }
    }
    if (rows.some((one) => under.box.top < one.line.bottom - 0.5)) wrong.push(`${under.name} lies over a row`);
    if (Math.max(within.top - under.box.top, under.box.bottom - within.bottom, within.left - under.box.left, under.box.right - within.right) > 0.5) wrong.push(`${under.name} reaches out of the panel`);
    return {
      wrong,
      beside: rows.map((one) => one.beside),
      above: rows.filter((one, at) => at + 1 < rows.length && shared(one.box, rows[at + 1]!.box)[0] > 0.5 && one.box.bottom <= rows[at + 1]!.box.top + 0.5).length,
    };
  });
/** Nine places of a button's box, each a pixel inside it: its corners, the middles of its edges, and its middle. */
const PLACES = (['top', 'middle', 'foot'] as const).flatMap((down, y) => (['left', 'middle', 'right'] as const).map((across, x) => ({ where: down === across ? 'middle' : `${down} ${across}`, x, y })));
/**
 * One of those places in the window, for a tap. A panel that stands in the page may reach under the
 * bar or the foot of the card's details: the button is brought between them first. A panel that lies
 * over the page is whole inside the window, and nothing is scrolled for it.
 */
const placeOn = (control: ReturnType<Page['locator']>, x: number, y: number) =>
  control.evaluate(
    async (element, [across, down]) => {
      if (element.closest('[data-note]')!.getAttribute('data-note') === 'in') {
        const details = element.closest('dialog')!;
        const clear = [details.querySelector('.kit-dialog__bar')?.getBoundingClientRect().bottom ?? 0, Math.min(window.innerHeight, details.getBoundingClientRect().bottom)] as const;
        const lies = element.getBoundingClientRect();
        if (lies.top < clear[0] || lies.bottom > clear[1]) {
          element.scrollIntoView({ block: 'center', behavior: 'instant' });
          await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
        }
      }
      const box = element.getBoundingClientRect();
      return { x: box.left + [1, box.width / 2, box.width - 1][across]!, y: box.top + [1, box.height / 2, box.height - 1][down]! };
    },
    [x, y] as const,
  );

test.describe("a site in more than one language that takes the kit's note", () => {
  test.skip(game.languages.length < 2, 'the game has one language');
  test.skip(game.note === undefined, 'the site does not take the kit\'s note: its config says nothing of one');
  test.skip(!noted, 'no card text of another language is named by the note: every one is the printed edition\'s');

  test('the note is one mark under the card and no banner: closed until it is asked for, it names each text that is not the printed edition\'s with what the site says it is from, and covers no text of the card', async ({ page }) => {
    const { code, id } = noted!;
    await openCardIn(page, code, id);
    await expect(noteOf(page)).toHaveCount(1);
    await expect(markOf(page)).toHaveCount(1);
    // Closed: a button that says what it is about, described by its panel, which is in the page and hidden.
    await expect(noteOf(page)).toHaveAttribute('data-note', 'closed');
    await expect(markOf(page)).toHaveAttribute('aria-expanded', 'false');
    await expect(markOf(page)).toHaveAccessibleName(textIn(code, 'note.label'));
    await expect(panelOf(page)).toBeHidden();
    expect(await markOf(page).getAttribute('aria-describedby')).toBe(await panelOf(page).getAttribute('id'));
    await expect(markOf(page)).toHaveAccessibleDescription(new RegExp(rowIn(code, namedOf(code, id)[0]!).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    await expect(dialogOf(page).locator('[data-marked]')).toHaveCount(0);
    // No banner: closed, the note is as tall as its mark, and has no words on the page.
    const closed = (await noteOf(page).boundingBox())!;
    const mark = (await markOf(page).locator('.kit-note__mark').boundingBox())!;
    expect(closed.height, 'the height of the closed note').toBeLessThanOrEqual(mark.height + 1);
    expect(await noteOf(page).evaluate((note) => (note as HTMLElement).innerText.trim())).toBe(game.marks?.note ? '' : 'i');
    // The mark is the site's icon where it names one. Where it names none, the letter stands in the
    // frame of the kit's buttons, with their line and their sheet and corners that make no circle:
    // the style sheet draws no ring around it.
    if (game.marks?.note) await expect(markOf(page).locator(`[data-icon="${game.marks.note}"]`)).toHaveCount(1);
    else {
      const frame = await markOf(page)
        .locator('.kit-note__mark')
        .evaluate((letter) => {
          const probe = document.createElement('button');
          probe.className = 'kit-button';
          document.body.append(probe);
          const own = getComputedStyle(letter);
          const usual = getComputedStyle(probe);
          const found = {
            line: own.borderTopColor === usual.borderTopColor,
            width: own.borderTopWidth === usual.borderTopWidth,
            sheet: own.backgroundColor === usual.backgroundColor,
            corner: parseFloat(own.borderTopLeftRadius),
            side: letter.getBoundingClientRect().width,
          };
          probe.remove();
          return found;
        });
      expect({ line: frame.line, width: frame.width, sheet: frame.sheet }, "the letter's frame is the one of the kit's buttons").toEqual({ line: true, width: true, sheet: true });
      expect(frame.corner, "the corners of the letter's frame are no half of its side: no ring").toBeLessThan(frame.side / 2 - 2);
    }

    // Open: one row for each such text, in the file's order, then the sentence, then that the others are printed where some are.
    await markOf(page).click();
    await expect(markOf(page)).toHaveAttribute('aria-expanded', 'true');
    await expect(panelOf(page)).toBeVisible();
    const named = namedOf(code, id);
    const rows = panelOf(page).locator('[data-note-row]');
    await expect(rows).toHaveCount(named.length);
    for (const [at, text] of named.entries()) {
      await expect(rows.nth(at)).toHaveAttribute('data-note-row', text.field);
      await expect(rows.nth(at).locator('.kit-note__what')).toHaveText(rowIn(code, text));
    }
    await expect(panelOf(page)).toContainText(fill(textIn(code, 'note.sentence'), { language: firstIn(code) }));
    const rest = panelOf(page).getByText(textIn(code, 'note.printed'), { exact: true });
    await expect(rest).toHaveCount(printedOf(code, id).length > 0 ? 1 : 0);
    // It lies inside the window and over no text of the card, and the card is still the printed card: its own direction.
    const lies = await panelLies(page);
    expect(lies.texts, 'texts of the card looked at').toBeGreaterThan(0);
    expect({ over: lies.over, outside: lies.outside }).toEqual({ over: [], outside: 0 });
    expect(await dialogOf(page).locator('.kit-card').first().getAttribute('dir')).toBe(languageDir(game, code) === languageDir(game, first) ? null : languageDir(game, first));
  });

  test('a card whose texts are all the printed edition\'s has no mark, and neither has a card that is not in the language, nor any card in the first language', async ({ page }) => {
    const { code, id } = noted!;
    // The control: the card with a named text has its mark.
    await openCardIn(page, code, id);
    await expect(noteOf(page)).toHaveCount(1);
    const none: [string, string, string][] = [[first, id, 'the same card in the first language']];
    if (allPrinted) none.push([allPrinted.code, allPrinted.id, 'a card printed throughout']);
    const absent = cards.find((card) => (cardTranslations(code) as Readonly<Record<string, unknown>>)[card.id] === undefined);
    if (absent) none.push([code, absent.id, 'a card the language does not have']);
    for (const [language, card, what] of none) {
      await openCardIn(page, language, card);
      await expect(dialogOf(page).locator('.kit-card')).toHaveCount(1);
      await expect(dialogOf(page).locator('[data-note], .kit-note__button'), what).toHaveCount(0);
      // Nothing stands in its place: the note's place takes no room.
      expect(await dialogOf(page).evaluate((dialog) => (dialog.querySelector<HTMLElement>('[data-part="note"]')?.offsetHeight ?? 0)), what).toBe(0);
    }
  });

  test('while the note is open the texts it names are tinted and no other, and "Show the text" of the first language swaps those in place, each saying its language, while the printed ones stay', async ({ page }) => {
    const { code, id } = noted!;
    await openCardIn(page, code, id);
    const named = namedOf(code, id).map((text) => text.field);
    const card = dialogOf(page).locator('.kit-card').first();
    const look = () =>
      card.evaluate((element) =>
        Object.fromEntries(
          [...element.querySelectorAll<HTMLElement>('[data-field]')].map((text) => [
            text.dataset.field!,
            { said: text.textContent, lang: text.getAttribute('lang'), dir: text.getAttribute('dir'), marked: text.hasAttribute('data-marked'), ground: getComputedStyle(text).backgroundColor },
          ]),
        ),
      );
    const before = await look();
    for (const field of named) expect(Object.keys(before), 'the texts the card draws with the kit\'s parts').toContain(field);
    expect(Object.values(before).some((text) => text.marked)).toBe(false);

    await markOf(page).click();
    await expect(panelOf(page)).toBeVisible();
    await expect.poll(async () => Object.entries(await look()).filter(([, text]) => text.marked).map(([field]) => field).sort()).toEqual([...named].sort());
    const open = await look();
    for (const [field, text] of Object.entries(open)) {
      if (named.includes(field)) expect(text.ground, `${field}: the ground of a text the note names`).not.toBe(before[field]!.ground);
      else expect(text, `${field}: a text the note does not name`).toEqual(before[field]);
    }

    // The first language's text, in place: the named texts change and say so, every other is as it was.
    const toggle = panelOf(page).locator('[data-note-original]');
    await expect(toggle).toHaveText(fill(textIn(code, 'note.original.show'), { language: firstIn(code) }));
    await toggle.click();
    await expect(toggle).toHaveText(fill(textIn(code, 'note.original.hide'), { language: firstIn(code) }));
    const swapped = await look();
    for (const [field, text] of Object.entries(swapped)) {
      if (named.includes(field)) {
        // The first language's words: the name whole, of another text what stands before its first icon.
        const original = String(cardById(id)[field]);
        if (field === 'name') expect(text.said, `${field}: in the first language`).toBe(original);
        else expect(text.said, `${field}: in the first language`).toContain(original.split(/[[\n]/)[0]!.trim());
        expect({ lang: text.lang, dir: text.dir }, `${field}: says its language`).toEqual({ lang: first, dir: languageDir(game, first) });
        expect(text.said, `${field}: another text than the language's`).not.toBe(open[field]!.said);
        expect(text.marked, `${field}: still pointed at`).toBe(true);
      } else expect(text, `${field}: a printed text stays`).toEqual(before[field]);
    }
    // And back.
    await toggle.click();
    await expect(toggle).toHaveText(fill(textIn(code, 'note.original.show'), { language: firstIn(code) }));
    expect(await look()).toEqual(open);
    // Closed: nothing is tinted.
    await markOf(page).click();
    await expect(panelOf(page)).toBeHidden();
    await expect.poll(look).toEqual(before);
  });

  test('by keyboard and mouse: focus opens the note, Esc closes it and not the card, Enter pins it, Tab reaches each correction and the button for the first language, the note closes when the focus leaves, and a mouse opens it and closes it', async ({ page, isMobile }) => {
    test.skip(isMobile, 'a keyboard and a mouse: at the desktop size');
    const { code, id } = noted!;
    const opened = await watchOpened(page);
    await openCardIn(page, code, id);
    const named = namedOf(code, id);
    const focused = () => page.evaluate(() => document.activeElement?.getAttribute('data-note-correct') ?? document.activeElement?.getAttribute('data-note-original') ?? document.activeElement?.className ?? '');
    // Closed at the start.
    await expect(panelOf(page)).toBeHidden();
    // The keyboard reaches the mark, and the focus opens the note.
    let reached = false;
    for (let presses = 0; presses < 40 && !reached; presses++) {
      await page.keyboard.press('Tab');
      reached = (await focused()) === 'kit-note__button';
    }
    expect(reached, 'Tab reaches the mark').toBe(true);
    await expect(panelOf(page)).toBeVisible();
    // Esc closes the note, the card stays open, and the focus stays on the mark.
    await page.keyboard.press('Escape');
    await expect(panelOf(page)).toBeHidden();
    await expect(dialogOf(page)).toBeVisible();
    expect(await focused()).toBe('kit-note__button');
    // Enter opens it again, pinned.
    await page.keyboard.press('Enter');
    await expect(panelOf(page)).toBeVisible();
    await expect(markOf(page)).toHaveAttribute('aria-expanded', 'true');
    // Tab: each correction in the rows' order, then the button for the first language.
    if (game.note?.corrections) {
      for (const text of named) {
        await page.keyboard.press('Tab');
        expect(await focused()).toBe(text.field);
      }
      // The correction of the last row, by the keyboard: the form opens in a new tab.
      await page.keyboard.press('Enter');
      expect((await opened()).length).toBe(1);
      expect(new URL((await opened())[0]![0]!).searchParams.get('field'), 'the form is told the text by its label in the first language').toBe(textIn(first, `field.${named.at(-1)!.field}`));
      await expect(panelOf(page), 'the note stays open').toBeVisible();
    }
    await page.keyboard.press('Tab');
    expect(await focused()).toMatch(/^(hidden|shown)$/);
    const text = dialogOf(page).locator(`.kit-card [data-field="${named[0]!.field}"]`).first();
    await page.keyboard.press('Enter');
    await expect(text).toHaveAttribute('lang', first);
    expect(await focused(), 'the focus stays on the button').toBe('shown');
    await page.keyboard.press('Enter');
    await expect(text).not.toHaveAttribute('lang', first);
    expect(await focused()).toBe('hidden');
    // Esc from inside the panel: closed, the focus on the mark, the card still open.
    await page.keyboard.press('Escape');
    await expect(panelOf(page)).toBeHidden();
    await expect(dialogOf(page)).toBeVisible();
    expect(await focused()).toBe('kit-note__button');
    // The focus leaves: the note closes.
    await page.keyboard.press('Enter');
    await expect(panelOf(page)).toBeVisible();
    await page.keyboard.press('Shift+Tab');
    expect(await focused()).not.toBe('kit-note__button');
    await expect(panelOf(page)).toBeHidden();
    // A mouse: over the mark the note opens; away from it the note closes, after a moment.
    const box = (await markOf(page).boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await expect(panelOf(page)).toBeVisible();
    await expect(markOf(page)).toHaveAttribute('aria-expanded', 'true');
    // From the mark onto the panel: it stays. (A panel that stands in the page may reach under the foot of
    // the card's details, and a mouse over the mark has scrolled nothing: the mouse goes to the highest
    // point of the panel's middle line that a mouse meets, and where it meets none, the step is left out.)
    const onPanel = await panelOf(page).evaluate((panel) => {
      const lies = panel.getBoundingClientRect();
      const x = lies.left + lies.width / 2;
      for (let y = lies.top + 2; y < lies.bottom; y += 4) {
        const met = document.elementFromPoint(x, y);
        if (met && panel.contains(met)) return { x, y: Math.min(y + 8, lies.top + lies.height / 2) };
      }
      return null;
    });
    if (onPanel) {
      await page.mouse.move(onPanel.x, onPanel.y, { steps: 4 });
      await page.waitForTimeout(400);
      await expect(panelOf(page), 'the note stays while the mouse is on its panel').toBeVisible();
    }
    const bar = (await dialogOf(page).locator('.kit-dialog__position').boundingBox())!;
    await page.mouse.move(bar.x + bar.width / 2, bar.y + bar.height / 2);
    await expect(panelOf(page)).toBeHidden();
    // A click pins it: away from it, it stays; a click anywhere else closes it; the card is still open.
    await markOf(page).click();
    await expect(panelOf(page)).toBeVisible();
    await page.mouse.move(bar.x + bar.width / 2, bar.y + bar.height / 2);
    await page.waitForTimeout(400);
    await expect(panelOf(page), 'pinned: it stays when the mouse leaves').toBeVisible();
    await page.mouse.click(bar.x + bar.width / 2, bar.y + bar.height / 2);
    await expect(panelOf(page)).toBeHidden();
    await expect(dialogOf(page)).toBeVisible();
    // With the note closed Esc closes the card, as it always did.
    await page.keyboard.press('Escape');
    await expect(dialogOf(page)).toHaveCount(0);
    // And the page itself asked for nothing in all of this: the fixtures fail a test on a request to another host.
  });

  test('by touch: a tap opens the note, a tap elsewhere closes it, a second tap on the mark closes it, the mark is 28 px in a place of 44 px for a finger, and each button of the panel is a finger high', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'by touch: at the phone size');
    const { code, id } = noted!;
    await openCardIn(page, code, id);
    await expect(panelOf(page)).toBeHidden();
    await markOf(page).scrollIntoViewIfNeeded();
    const sizes = await markOf(page).evaluate((place) => {
      const box = place.getBoundingClientRect();
      const mark = place.querySelector('.kit-note__mark')!.getBoundingClientRect();
      return { place: [Math.round(box.width), Math.round(box.height)], mark: [Math.round(mark.width), Math.round(mark.height)] };
    });
    expect(sizes).toEqual({ place: [44, 44], mark: [28, 28] });
    expect(await missedAtTheMiddle(page, '.kit-note__button')).toEqual({ tried: 1, missed: [] });
    await markOf(page).tap();
    await expect(panelOf(page)).toBeVisible();
    // Under a finger each button of the panel is a finger high: the one for a correction is there to be
    // pressed. Each is whole inside the panel. This card may have one row: that the height is each
    // button's own, with a row above or below it and however the rows stand, is held on a card with two
    // rows, among the tests of a correction below.
    const fingers = await panelOf(page).evaluate((panel) => {
      const boxes = [...panel.querySelectorAll('.kit-note__action')].map((one) => one.getBoundingClientRect());
      const within = panel.getBoundingClientRect();
      return {
        heights: boxes.map((box) => Math.round(box.height)),
        outOfThePanel: boxes.filter((box) => box.top < within.top - 0.5 || box.bottom > within.bottom + 0.5).length,
      };
    });
    expect(fingers.heights.length, 'the buttons of the panel').toBeGreaterThan(0);
    expect(Math.min(...fingers.heights), 'the lowest button of the panel').toBeGreaterThanOrEqual(44);
    expect(fingers.outOfThePanel, 'buttons that reach out of the panel').toBe(0);
    // The open panel is inside the window and over no text of the card.
    const lies = await panelLies(page);
    expect({ over: lies.over, outside: lies.outside }).toEqual({ over: [], outside: 0 });
    // A tap elsewhere in the card's details.
    await dialogOf(page).locator('.kit-dialog__position').tap();
    await expect(panelOf(page)).toBeHidden();
    await expect(dialogOf(page)).toBeVisible();
    // Open again, and a second tap on the mark.
    await markOf(page).tap();
    await expect(panelOf(page)).toBeVisible();
    await markOf(page).tap();
    await expect(panelOf(page)).toBeHidden();
    await markOf(page).tap();
    await expect(panelOf(page)).toBeVisible();
  });

  test('where the window has no room under the mark the open note stands in the page, the card\'s details keep their top edge and scroll to it for a press, not for a mouse that passes over; where it has, it lies over what stands under the card and nothing moves', async ({ page }) => {
    const { code, id } = noted!;
    const own = page.viewportSize()!;
    // A window so low that nothing fits under the mark: 360 px, or as much more as the card's details
    // need there to show the whole panel (under a finger its rows are taller, and the details end 8 px
    // from the window's top and foot). Then the test's own (where the card's details may stand in the
    // window's middle with no room under the mark, and would grow to both sides), then one with all
    // the room there is.
    await page.setViewportSize({ width: own.width, height: 360 });
    await openCardIn(page, code, id);
    await markOf(page).click();
    await expect(panelOf(page)).toBeVisible();
    const low = 360 + Math.max(0, Math.ceil(await dialogOf(page).evaluate((dialog) => dialog.querySelector('.kit-note__panel')!.getBoundingClientRect().height - dialog.clientHeight)));
    for (const [height, how] of [[low, 'in'], [own.height, undefined], [2400, 'over']] as const) {
      await page.setViewportSize({ width: own.width, height });
      await openCardIn(page, code, id);
      await markOf(page).scrollIntoViewIfNeeded();
      // The card's place in what scrolls, and where the card's details stand in the window.
      const place = () =>
        dialogOf(page).evaluate((dialog) => {
          const box = dialog.getBoundingClientRect();
          return { card: Math.round(dialog.querySelector('.kit-card')!.getBoundingClientRect().top - box.top + dialog.scrollTop), top: Math.round(box.top), height: Math.round(box.height), scrolled: dialog.scrollTop };
        });
      const before = await place();
      // A mouse that only passes over the mark opens the note and moves nothing above the panel, where
      // the panel stands in the page too: the mark stays under the mouse, the card's details keep their
      // top edge and are not scrolled. The press that follows is what the details scroll for.
      const mark = (await markOf(page).boundingBox())!;
      await page.mouse.move(mark.x + mark.width / 2, mark.y + mark.height / 2);
      await expect(noteOf(page), `${height} px high, under a mouse`).toHaveAttribute('data-note', how ?? /^(in|over)$/);
      const under = await place();
      expect({ top: under.top, scrolled: under.scrolled, mark: await markOf(page).boundingBox() }, `${height} px high: a mouse over the mark moves nothing above the panel`).toEqual({ top: before.top, scrolled: before.scrolled, mark });
      expect(under.top + under.height, `${height} px high: the card's details end inside the window`).toBeLessThanOrEqual(height);
      await markOf(page).click();
      await expect(noteOf(page), `${height} px high`).toHaveAttribute('data-note', how ?? /^(in|over)$/);
      await expect(panelOf(page)).toBeVisible();
      const lies = await panelLies(page);
      expect({ over: lies.over, outside: lies.outside }, `${height} px high`).toEqual({ over: [], outside: 0 });
      // In the page the card is where it was in what scrolls. Over the page nothing has moved at all.
      const open = await place();
      expect(open.card, `${height} px high: the card's place in its details`).toBe(before.card);
      if ((await noteOf(page).getAttribute('data-note')) === 'over') expect(open, `${height} px high: the card's details in the window`).toEqual(before);
      else expect(open.top, `${height} px high: the top edge of the card's details`).toBe(before.top);
      // Closed again, the card's details stand where they stood.
      await page.keyboard.press('Escape');
      await expect(panelOf(page)).toBeHidden();
      await expect(dialogOf(page)).toBeVisible();
      await page.mouse.move(1, 1);
      const closed = await place();
      expect({ top: closed.top, height: closed.height }, `${height} px high: the card's details with the note closed again`).toEqual({ top: before.top, height: before.height });
    }
  });

  test('what is open on one card is closed on the next, and the first language\'s text is shown for the one card it was asked of', async ({ page }) => {
    const { code, id } = noted!;
    const field = namedOf(code, id)[0]!.field;
    await openCardIn(page, code, id);
    await markOf(page).click();
    await expect(panelOf(page)).toBeVisible();
    await panelOf(page).locator('[data-note-original]').click();
    await expect(panelOf(page).locator('[data-note-original]')).toHaveAttribute('data-note-original', 'shown');
    await expect(dialogOf(page).locator(`.kit-card [data-field="${field}"]`).first()).toHaveAttribute('lang', first);
    // The next card of the list, and back: the note is closed, nothing is tinted, and the text is in the language again.
    const steps = dialogOf(page).locator('.kit-dialog__steps button');
    await expect(steps).toHaveCount(2);
    const on = (await steps.last().isDisabled()) ? steps.first() : steps.last();
    const back = (await steps.last().isDisabled()) ? steps.last() : steps.first();
    await on.click();
    await expect(dialogOf(page)).not.toHaveAttribute('data-card-id', id);
    await expect(dialogOf(page).locator('[data-marked]')).toHaveCount(0);
    await expect(dialogOf(page).locator('[data-note]:not([data-note="closed"])')).toHaveCount(0);
    await back.click();
    await expect(dialogOf(page)).toHaveAttribute('data-card-id', id);
    await expect(noteOf(page)).toHaveAttribute('data-note', 'closed');
    await expect(dialogOf(page).locator('[data-marked]')).toHaveCount(0);
    await expect(dialogOf(page).locator(`.kit-card [data-field="${field}"]`).first()).not.toHaveAttribute('lang', first);
    await markOf(page).click();
    await expect(panelOf(page).locator('[data-note-original]')).toHaveAttribute('data-note-original', 'hidden');
  });

  test.describe('a correction', () => {
    test.skip(!game.note?.corrections, 'the site names no repository for corrections');

    test("each row has a button, never a link: its press opens a new issue of the site's repository in a new tab, with the form's fields filled for that row's text, and no element of the page holds that address", async ({ page }) => {
      const { code, id } = twoNamed ?? noted!;
      const to = game.note!.corrections!;
      const opened = await watchOpened(page);
      await openCardIn(page, code, id);
      await markOf(page).click();
      await expect(panelOf(page)).toBeVisible();
      const named = namedOf(code, id);
      const buttons = panelOf(page).locator('[data-note-correct]');
      await expect(buttons).toHaveCount(named.length);
      const shown = (cardTranslations(code) as Readonly<Record<string, Readonly<Record<string, string>>>>)[id]!;
      for (const [at, text] of named.entries()) {
        const correct = buttons.nth(at);
        expect(await correct.evaluate((element) => [element.tagName, element.getAttribute('type'), element.closest('a') === null])).toEqual(['BUTTON', 'button', true]);
        // Its name says which text it is about, and begins with the words on it.
        await expect(correct).toHaveText(textIn(code, 'note.correct'));
        await expect(correct).toHaveAccessibleName(fill(textIn(code, 'note.correct.for'), { label: textIn(code, `field.${text.field}`) }));
        await correct.click();
        const calls = await opened();
        expect(calls.length, 'one new tab for one press').toBe(at + 1);
        const [form, target, features] = calls[at]!;
        expect([target, features]).toEqual(['_blank', 'noopener']);
        const issue = new URL(form!);
        expect(issue.origin + issue.pathname).toBe(`https://github.com/${to.repository}/issues/new`);
        expect(Object.fromEntries(issue.searchParams)).toEqual({
          template: to.template ?? 'translation.yml',
          title: `[${code}] ${String(cardById(id).name)}`,
          language: code,
          card: id,
          // The text's label as the first language has it: the issue is read by whoever keeps the site.
          field: textIn(first, `field.${text.field}`),
          current: shown[text.field],
        });
        expect(form!.length).toBeLessThan(2000);
      }
      // No element of the page holds such an address, before a press or after: not a link, not an attribute.
      const held = await page.evaluate((repository) => {
        const marks = ['issues/new', repository, 'github.com/' + repository];
        const found: string[] = [];
        for (const element of document.querySelectorAll('.kit-note, .kit-note *')) {
          for (const attribute of element.attributes) if (marks.some((mark) => attribute.value.includes(mark))) found.push(`${element.tagName} ${attribute.name}`);
        }
        return { found, links: document.querySelectorAll('.kit-note a, .kit-note form, .kit-note [href]').length, anywhere: [...document.querySelectorAll('a[href*="issues/new?"]')].filter((link) => link.getAttribute('href')!.includes('template=')).length };
      }, to.repository);
      expect(held).toEqual({ found: [], links: 0, anywhere: 0 });
    });

    // By touch a correction is a finger high, and that height is its own: no button reaches into the
    // row above or below it, and the buttons of neighbouring rows stand straight above each other, so
    // a tap inside a button never presses another row's. How the rows stand is a matter of the words
    // and of the window: a button beside its label where both fit one line, under it where they do
    // not. No test knows the words of a site's next language, so each window is tried with the words
    // as the language has them, with the first language's, and with words of lengths put into the
    // rows by hand that make each standing: a row in two lines over rows in one, the other way round,
    // and every row in one line. The address of a correction is put together from the card and not
    // from the words on the page: it says which row a tap pressed.
    for (const [width, height] of [[820, 1180], [844, 390], [390, 844]] as const) {
      test(`by touch in a window ${width} px wide and ${height} px high, however the rows of the panel stand: each button is a finger high, none reaches out of its row, no two meet, and a tap anywhere inside a button is a press of that button`, async ({ page, isMobile }) => {
        test.skip(!isMobile, 'by touch: at the phone size');
        test.skip(twoNamedIn.length === 0, 'no card has two texts that the note names');
        test.slow(); // every language is a page load of its own, and every standing of the rows is tapped all over
        await page.setViewportSize({ width, height });
        const opened = await watchOpened(page);
        /** What the taps on a button did, a place at a time: the fields of the forms each opened. A tap that went astray may have closed the note: the taps end there. */
        const pressed = async (correct: ReturnType<Page['locator']>) => {
          const forms: string[][] = [];
          for (const place of PLACES) {
            if (!(await correct.isVisible())) {
              forms.push(['the button is gone: the tap before this one pressed something else']);
              break;
            }
            const before = (await opened()).length;
            const { x, y } = await placeOn(correct, place.x, place.y);
            await page.touchscreen.tap(x, y);
            // A press is answered within a few frames, and a tap that pressed nothing is waited for no longer.
            const calls = await page.evaluate(async (had) => {
              const all = (window as unknown as { kitOpened: string[][] }).kitOpened;
              for (let frames = 0; frames < 12 && all.length === had; frames++) await new Promise((done) => requestAnimationFrame(done));
              return all.slice(had);
            }, before);
            forms.push(calls.map((call) => new URL(call[0]!).searchParams.get('field') ?? ''));
          }
          return forms;
        };
        // What is wrong with the boxes is gathered and said at the end: a rule that fails one standing is seen in all of them.
        const wrong: string[] = [];
        for (const { code, id } of twoNamedIn) {
          await openCardIn(page, code, id);
          const named = namedOf(code, id);
          const letter = (text: string) => [...text][0]!;
          const long = (text: string) => Array<string>(4).fill(text).join(' ');
          const worded = [code, first].flatMap((language) => {
            const rows = named.map((text) => rowIn(language, text));
            const correct = textIn(language, 'note.correct');
            const whose = language === first ? "the first language's words" : "the language's words";
            return [
              language === first ? { how: whose, rows, correct } : { how: 'as the language words them' },
              { how: `${whose}, a long label over short ones`, rows: rows.map((text, at) => (at === 0 ? long(text) : letter(text))), correct },
              { how: `${whose}, a short label over long ones`, rows: rows.map((text, at) => (at === 0 ? letter(text) : long(text))), correct },
            ];
          });
          // The last standing is made whatever the site's words are: two letters on a button stand beside a label of one in any window.
          const standings: { how: string; rows?: string[]; correct?: string; inOneLine?: boolean }[] = [
            ...worded,
            { how: 'every label one letter and every button two', rows: named.map((text) => letter(rowIn(code, text))), correct: [...textIn(code, 'note.correct')].slice(0, 2).join(''), inOneLine: true },
          ];
          for (const [at, standing] of standings.entries()) {
            const here = `${code}, ${standing.how}`;
            // The words go in while the note is closed, and the note is opened on them: the panel stands where it has the room with these words.
            if ((await noteOf(page).getAttribute('data-note')) !== 'closed') await markOf(page).tap();
            await expect(panelOf(page)).toBeHidden();
            if (standing.rows) {
              await panelOf(page).evaluate(
                (panel, said) =>
                  panel.querySelectorAll('[data-note-row]').forEach((entry, to) => {
                    entry.querySelector('.kit-note__what')!.textContent = said.rows[to]!;
                    entry.querySelector('.kit-note__action')!.textContent = said.correct;
                  }),
                { rows: standing.rows, correct: standing.correct! },
              );
            }
            await markOf(page).tap();
            await expect(panelOf(page)).toBeVisible();
            const lies = await fingersOn(page);
            wrong.push(...lies.wrong.map((what) => `${here}: ${what}`));
            if (standing.inOneLine && !(lies.beside.every(Boolean) && lies.above === named.length - 1)) {
              wrong.push(`${here}: not every row stands in one line with its button straight above the next (in one line: ${lies.beside.join(', ')}; straight above the next: ${lies.above})`);
            }
            // Where the boxes are wrong the taps say nothing more, and a tap that goes astray may press anything: they are left out.
            if (lies.wrong.length > 0) continue;
            // A tap at each of the nine places of a row's button opens one form, for that row's text.
            for (const text of named) {
              const own = textIn(first, `field.${text.field}`);
              const forms = await pressed(panelOf(page).locator(`[data-note-correct="${text.field}"]`));
              const astray = forms.flatMap((form, to) => (form.length === 1 && form[0] === own ? [] : [`${PLACES[to]!.where}: ${form.length === 0 ? 'no form' : form.join(' and ')}`]));
              expect(astray, `${here}: taps inside the button of "${own}" that opened another form than its own, or none`).toEqual([]);
            }
            // The button under the rows, once: a tap at each of its nine places shows the first language's text, or the language's again.
            if (at > 0) continue;
            const toggle = panelOf(page).locator('[data-note-original]');
            for (const [to, place] of PLACES.entries()) {
              const { x, y } = await placeOn(toggle, place.x, place.y);
              await page.touchscreen.tap(x, y);
              await expect(toggle, `${here}: a tap at the ${place.where} of the button under the rows`).toHaveAttribute('data-note-original', to % 2 === 0 ? 'shown' : 'hidden');
            }
          }
        }
        expect(wrong).toEqual([]);
      });
    }
  });

  test('a site that names no repository for corrections has no button for one, and the note says the rest', async ({ page }) => {
    test.skip(game.note?.corrections !== undefined, 'the site names a repository for corrections');
    const { code, id } = noted!;
    const opened = await watchOpened(page);
    await openCardIn(page, code, id);
    await markOf(page).click();
    await expect(panelOf(page)).toBeVisible();
    await expect(panelOf(page).locator('[data-note-row]')).toHaveCount(namedOf(code, id).length);
    await expect(panelOf(page).locator('[data-note-correct]')).toHaveCount(0);
    // The one button of the panel is the one for the first language's text.
    await expect(panelOf(page).locator('button')).toHaveCount(1);
    await expect(panelOf(page).locator('[data-note-original]')).toHaveCount(1);
    expect(await opened()).toEqual([]);
  });
});

test.describe("a site in more than one language that takes the kit's note, on a first visit", () => {
  test.skip(game.languages.length < 2, 'the game has one language');
  test.skip(game.note === undefined || !noted, 'the site does not take the kit\'s note, or no card text is named by it');
  test.use({ consent: 'ask' });

  test("with the question about Google Analytics unanswered, the mark of the note and the buttons of its panel are hit at their middle and work, at the width of this screen and at one between a desk and a phone", async ({ page, isMobile }, testInfo) => {
    test.skip(!game.analytics, 'the game has no Google Analytics');
    const { code, id } = noted!;
    const own = page.viewportSize()!;
    const opened = await watchOpened(page);
    for (const width of isMobile ? [own.width] : [own.width, 1000]) {
      await page.setViewportSize({ width, height: own.height });
      await openCardIn(page, code, id);
      await expect(page.locator('[data-consent]')).toBeVisible();
      expect(await missedAtTheMiddle(page, '.kit-note__button'), `${width} px: the mark`).toEqual({ tried: 1, missed: [] });
      await markOf(page).click();
      await expect(panelOf(page)).toBeVisible();
      const buttons = namedOf(code, id).length * (game.note?.corrections ? 1 : 0) + 1;
      expect(await missedAtTheMiddle(page, '.kit-note__panel button'), `${width} px: the buttons of the panel`).toEqual({ tried: buttons, missed: [] });
      await testInfo.attach(`first-visit-note-${width}`, { body: await page.screenshot(), contentType: 'image/png' });
      // Each works: the first language's text and back, and a correction where the site has them.
      const toggle = panelOf(page).locator('[data-note-original]');
      await toggle.click();
      await expect(toggle).toHaveAttribute('data-note-original', 'shown');
      await toggle.click();
      await expect(toggle).toHaveAttribute('data-note-original', 'hidden');
      if (game.note?.corrections) {
        const before = (await opened()).length;
        await panelOf(page).locator('[data-note-correct]').first().click();
        expect((await opened()).length).toBe(before + 1);
      }
      await page.keyboard.press('Escape');
      await expect(panelOf(page)).toBeHidden();
      await page.keyboard.press('Escape');
      await expect(dialogOf(page)).toHaveCount(0);
      await expect(page.locator('[data-consent]'), 'the question is still asked').toBeVisible();
    }
  });
});

// ---- the line of a first visit (ui/FirstVisit.tsx)

/** A language the site begins a visit in by itself, and one it has and does not begin in. */
const begun = others.find((code) => game.languageSettings?.[code]?.fromBrowser === true);
const offeredOnly = others.find((code) => game.languageSettings?.[code]?.fromBrowser !== true);
const visitLine = (page: Page) => page.locator('[data-first-visit]');
/** A browser that asks for these languages, in this order. */
const asks = (page: Page, languages: readonly string[]) =>
  page.addInitScript((asked) => Object.defineProperty(Navigator.prototype, 'languages', { get: () => asked }), [...languages]);
/** Where the line stands: under the search, above the list, and how tall its buttons are. */
const lineStands = (page: Page) =>
  page.evaluate(() => {
    const line = document.querySelector('[data-first-visit]')!.getBoundingClientRect();
    const search = document.querySelector('.kit-searchbar')!.getBoundingClientRect();
    const main = document.querySelector('.kit-main')!.getBoundingClientRect();
    const buttons = [...document.querySelectorAll('[data-first-visit] button')].map((one) => one.getBoundingClientRect());
    return {
      underTheSearch: line.top >= search.bottom - 0.5,
      aboveTheList: line.bottom <= main.top + 0.5,
      height: Math.round(line.height),
      lowestButton: Math.min(...buttons.map((box) => Math.round(box.height))),
      outside: Math.max(0, ...buttons.flatMap((box) => [-box.left, box.right - document.documentElement.clientWidth])),
      wide: Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth),
    };
  });

test.describe('a site in more than one language, on a first visit from a browser that asks for one of them', () => {
  test.skip(game.languages.length < 2, 'the game has one language');

  test('a language the site begins a visit in: the page is in it, one line under the search says so in that language, and the first language is one press that holds after a reload', async ({ page, isMobile }) => {
    test.skip(!begun, 'the site begins a visit in no language by itself (fromBrowser)');
    await asks(page, [begun!, first]);
    await openList(page);
    await expect(html(page)).toHaveAttribute('lang', begun!);
    await expect(visitLine(page)).toHaveCount(1);
    await expect(visitLine(page)).toHaveAttribute('data-first-visit', 'shown');
    await expect(visitLine(page).locator('p')).toHaveText(fill(textIn(begun!, 'visit.shown'), { language: ownName(begun!) }));
    const buttons = visitLine(page).locator('button');
    await expect(buttons).toHaveCount(2);
    // The first language by its own name, saying its language; then "Keep" with the language's own name.
    await expect(buttons.nth(0)).toHaveText(ownName(first));
    await expect(buttons.nth(0)).toHaveAttribute('lang', first);
    await expect(buttons.nth(0)).toHaveAttribute('dir', languageDir(game, first));
    await expect(buttons.nth(1)).toHaveText(fill(textIn(begun!, 'visit.keep'), { language: ownName(begun!) }));
    // One line and no banner: under the search, above the list, with a finger's height for each button.
    const stands = await lineStands(page);
    expect({ underTheSearch: stands.underTheSearch, aboveTheList: stands.aboveTheList, outside: stands.outside, wide: stands.wide }).toEqual({ underTheSearch: true, aboveTheList: true, outside: 0, wide: 0 });
    expect(stands.lowestButton, 'the height of a button of the line').toBeGreaterThanOrEqual(44);
    if (!isMobile) expect(stands.height, 'the height of the line where it has the width for one').toBeLessThanOrEqual(48);
    // Nothing was picked: the address is plain and nothing is kept.
    expect(await address(page)).toBe(listAt());
    expect(await kept(page)).toBeNull();

    // The first language, in one press: the page is in it, the line is gone, and the pick is kept.
    await buttons.nth(0).click();
    await expect(html(page)).toHaveAttribute('lang', first);
    await expect(visitLine(page)).toHaveCount(0);
    expect(await kept(page)).toBe(first);
    expect(await address(page)).toBe(listAt());
    await page.reload();
    await expect(page.locator('.kit-grid__item').first()).toBeVisible();
    await expect(html(page)).toHaveAttribute('lang', first);
    await expect(visitLine(page)).toHaveCount(0);
  });

  test('"Keep" keeps the language the visit began in: the line is gone, now and after a reload', async ({ page }) => {
    test.skip(!begun, 'the site begins a visit in no language by itself (fromBrowser)');
    await asks(page, [begun!, first]);
    await openList(page);
    await expect(visitLine(page)).toHaveCount(1);
    await visitLine(page).locator('button').nth(1).click();
    await expect(visitLine(page)).toHaveCount(0);
    await expect(html(page)).toHaveAttribute('lang', begun!);
    expect(await kept(page)).toBe(begun);
    expect(await address(page)).toBe(listAt());
    await page.reload();
    await expect(page.locator('.kit-grid__item').first()).toBeVisible();
    await expect(html(page)).toHaveAttribute('lang', begun!);
    await expect(visitLine(page)).toHaveCount(0);
  });

  test('a language the site has and does not begin in: the page stays in the first language, and one line offers the language in that language, with one button that has its name', async ({ page }) => {
    test.skip(!offeredOnly, 'the site begins a visit in every other language it has');
    await asks(page, [`${offeredOnly!}-ZZ`, first]);
    await openList(page);
    await expect(html(page)).toHaveAttribute('lang', first);
    await expect(visitLine(page)).toHaveCount(1);
    await expect(visitLine(page)).toHaveAttribute('data-first-visit', 'offered');
    // In the language it offers, and saying so, where the site has the sentence in it: else in the first language.
    const own = game.texts[offeredOnly!]?.['visit.offer'] !== undefined;
    const said = own ? offeredOnly! : first;
    const sentence = visitLine(page).locator('p');
    await expect(sentence).toHaveText(fill(textIn(said, 'visit.offer'), { language: ownName(offeredOnly!) }));
    await expect(sentence).toHaveAttribute('lang', said);
    await expect(sentence).toHaveAttribute('dir', languageDir(game, said));
    const buttons = visitLine(page).locator('button');
    await expect(buttons).toHaveCount(1);
    await expect(buttons).toHaveText(ownName(offeredOnly!));
    await expect(buttons).toHaveAttribute('lang', offeredOnly!);
    await expect(buttons).toHaveAttribute('dir', languageDir(game, offeredOnly!));
    const stands = await lineStands(page);
    expect({ underTheSearch: stands.underTheSearch, aboveTheList: stands.aboveTheList, outside: stands.outside, wide: stands.wide }).toEqual({ underTheSearch: true, aboveTheList: true, outside: 0, wide: 0 });
    expect(stands.lowestButton).toBeGreaterThanOrEqual(44);
    expect(await kept(page)).toBeNull();
    // The press: the page is in that language, the line is gone, the pick is kept.
    await buttons.click();
    await expect(html(page)).toHaveAttribute('lang', offeredOnly!);
    await expect(visitLine(page)).toHaveCount(0);
    expect(await kept(page)).toBe(offeredOnly);
    await page.reload();
    await expect(page.locator('.kit-grid__item').first()).toBeVisible();
    await expect(html(page)).toHaveAttribute('lang', offeredOnly!);
    await expect(visitLine(page)).toHaveCount(0);
  });

  test('no line: for a browser that asks for the first language or for none of the site\'s, on an address that names a language, and for a visitor who has picked', async ({ page, browser, contextOptions, baseURL }) => {
    const other = begun ?? offeredOnly!;
    // The control: this browser is shown the line.
    await asks(page, [other]);
    await openList(page);
    await expect(visitLine(page)).toHaveCount(1);
    // An address that names a language is in it for that visit, and says nothing of the browser's.
    for (const code of [first, other]) {
      await openList(page, `?lang=${code}`);
      await expect(html(page)).toHaveAttribute('lang', code);
      await expect(visitLine(page), `on an address that names "${code}"`).toHaveCount(0);
    }
    // A pick in the choice of languages is a pick: the line goes.
    await openList(page);
    await expect(visitLine(page)).toHaveCount(1);
    await pickLanguage(page, first);
    await expect(visitLine(page)).toHaveCount(0);
    // And it stays away: the visitor has picked.
    await openList(page);
    await expect(visitLine(page)).toHaveCount(0);
    // Also on a search, which is read in the first language whatever was picked: the browser still asks
    // for the other language, and the visitor has said which one they read.
    await pickLanguage(page, other);
    await openList(page, `?find=${game.e2e.search.query}`);
    await expect(html(page)).toHaveAttribute('lang', first);
    await expect(visitLine(page), 'on a search, for a visitor who has picked').toHaveCount(0);
    // Other browsers: one that asks for the first language before the other, and one that asks for no language of the site.
    for (const wanted of [[first, other], [`${first}-ZZ`], ['zz-nowhere'], []]) {
      const tab = await browser.newContext({ ...contextOptions, baseURL });
      await prepareContext(tab);
      const fresh = await tab.newPage();
      await asks(fresh, wanted);
      await openList(fresh);
      await expect(html(fresh)).toHaveAttribute('lang', first);
      await expect(visitLine(fresh), `a browser that asks for ${wanted.join(', ') || 'nothing'}`).toHaveCount(0);
      await tab.close();
    }
  });

  test('on a 320 px screen the line is inside the window, with every button whole', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'phone', 'checked once, at the phone size');
    await page.setViewportSize({ width: 320, height: 640 });
    for (const code of [begun, offeredOnly].filter((one): one is string => one !== undefined)) {
      const tab = await page.context().newPage();
      await asks(tab, [code]);
      await openList(tab);
      await expect(visitLine(tab), code).toHaveCount(1);
      const stands = await lineStands(tab);
      expect({ outside: stands.outside, wide: stands.wide }, code).toEqual({ outside: 0, wide: 0 });
      expect(stands.lowestButton, code).toBeGreaterThanOrEqual(44);
      const cut = await tab.locator('[data-first-visit] button').evaluateAll((buttons) => buttons.filter((one) => one.scrollWidth > one.clientWidth + 1).length);
      expect(cut, `${code}: buttons whose words are cut off`).toBe(0);
      await tab.close();
    }
  });
});

test.describe('a site in more than one language, on a first visit from a browser that asks for one of them, with the question unanswered', () => {
  test.skip(game.languages.length < 2, 'the game has one language');
  test.use({ consent: 'ask' });

  test('with the question about Google Analytics unanswered, the buttons of the line are hit at their middle and work, at the width of this screen and at one between a desk and a phone', async ({ page, isMobile }, testInfo) => {
    test.skip(!game.analytics, 'the game has no Google Analytics');
    const other = begun ?? offeredOnly!;
    const own = page.viewportSize()!;
    await asks(page, [other]);
    for (const width of isMobile ? [own.width] : [own.width, 1000]) {
      await page.setViewportSize({ width, height: own.height });
      await openList(page);
      await expect(page.locator('[data-consent]')).toBeVisible();
      await expect(visitLine(page)).toHaveCount(1);
      const buttons = await visitLine(page).locator('button').count();
      const hit = await missedAtTheMiddle(page, '[data-first-visit] button, [data-consent-answer], [data-language-button]');
      expect(hit, `${width} px: the buttons of the line, the two answers and the choice of languages`).toEqual({ tried: buttons + 3, missed: [] });
      await page.evaluate(() => window.scrollTo(0, 0));
      await testInfo.attach(`first-visit-line-${width}`, { body: await page.screenshot(), contentType: 'image/png' });
      // The first button of the line: the other language than the one the page is in.
      const to = (await html(page).getAttribute('lang')) === first ? other : first;
      await visitLine(page).locator('button').first().click();
      await expect(html(page)).toHaveAttribute('lang', to);
      await expect(visitLine(page)).toHaveCount(0);
      await expect(page.locator('[data-consent]'), 'the question is still asked').toBeVisible();
      // For the next width: a new visit.
      await page.goto('about:blank');
    }
  });

  test('while the question stands, the first language picked on the line rides in the address and nothing is kept; it holds after a reload, and the answer keeps it', async ({ page }) => {
    test.skip(!game.analytics, 'the game has no Google Analytics');
    test.skip(!begun, 'the site begins a visit in no language by itself (fromBrowser)');
    await asks(page, [begun!]);
    await openList(page);
    await expect(html(page)).toHaveAttribute('lang', begun!);
    await visitLine(page).locator('button').first().click();
    await expect(html(page)).toHaveAttribute('lang', first);
    await expect(visitLine(page)).toHaveCount(0);
    expect(await kept(page), 'nothing is kept before the answer').toBeNull();
    expect(await address(page)).toBe(listAt({ lang: first }));
    await page.reload();
    await expect(page.locator('.kit-grid__item').first()).toBeVisible();
    await expect(html(page)).toHaveAttribute('lang', first);
    await expect(visitLine(page), 'the pick rides in the address: the line stays away').toHaveCount(0);
    // The answer, here "no": the pick is kept, and the address goes plain.
    await page.locator('[data-consent="page"] [data-consent-answer="no"]').click();
    await expect(page.locator('[data-consent]')).toHaveCount(0);
    await expect.poll(() => kept(page)).toBe(first);
    await expect.poll(() => address(page)).toBe(listAt());
    await page.reload();
    await expect(page.locator('.kit-grid__item').first()).toBeVisible();
    await expect(html(page)).toHaveAttribute('lang', first);
    await expect(visitLine(page)).toHaveCount(0);
  });
});

test('what a site is sent of the note under a card and of the line of a first visit: nothing in one language, both with their words and their rules in more than one', () => {
  const app = new URL('../dist/app/', import.meta.url);
  const built = (ending: string) =>
    readdirSync(app)
      .filter((name) => name.endsWith(ending))
      .map((name) => readFileSync(new URL(name, app), 'utf8'))
      .join('\n');
  const script = built('.js');
  const styles = built('.css');
  expect(script.length, 'the built script').toBeGreaterThan(1000);
  expect(styles.length, 'the built style sheet').toBeGreaterThan(1000);
  // What only the two bring: the names their places have in the page, the kit's words for them, and their rules.
  const ofTheScript = ['data-first-visit', 'data-note-row', 'kit-note__panel', visit['visit.shown'].slice(0, 24), visit['visit.offer'].slice(0, 24), noteTexts['note.sentence'].slice(0, 24), noteTexts['note.correct']];
  const ofTheStyles = ['.kit-visit', '.kit-note'];
  const held = [...ofTheScript.filter((mark) => script.includes(mark)), ...ofTheStyles.filter((mark) => styles.includes(mark))];
  if (game.languages.length < 2) expect(held, 'a site in one language is sent nothing of the note or of the line, also where its parts name the note').toEqual([]);
  else expect(held, 'a site in more than one language is sent both').toEqual([...ofTheScript, ...ofTheStyles]);
});
