/**
 * The browser tests for a site in more than one language: the choice of languages in the header,
 * the language in the address, the direction of the page, and what a card says of its texts.
 * They run when the game has a second language, and what is about a language written from right
 * to left runs when it has one of those. What a visit counter may learn of the language is in
 * site.spec.ts, with the stand-in for Google's tag.
 */
import type { Page } from '@playwright/test';
import { FROM_KEY } from '../src/kit/core/i18n.ts';
import { languageDir } from '../src/kit/core/language.ts';
import { siteKey } from '../src/kit/core/storage.ts';
import { viewQuery } from '../src/kit/core/url.ts';
import { EMPTY_VIEW, type ViewState } from '../src/kit/core/view.ts';
import { en } from '../src/kit/i18n/en.ts';
import { basePath, cardById, cardPath, cardTranslations, cards, cardsTooTall, expect, firstSection, game, listed, missedAtTheMiddle, openFilters, openGrid, pickLanguage, test } from './fixtures.ts';

const [first, ...others] = game.languages;
const kit: Readonly<Record<string, string>> = en;
/** What a language calls itself, and what the first language calls it: the two names of its row. */
const ownName = (code: string) => game.texts[code]?.[`language.${code}`] ?? kit[`language.${code}`] ?? code;
const firstName = (code: string) => game.texts[first]?.[`language.${code}`] ?? kit[`language.${code}`] ?? code;
/** The text of the kit or the game in a language, as the page shows it: the language's, else the first language's, else the kit's. */
const textIn = (code: string, key: string) => game.texts[code]?.[key] ?? game.texts[first]?.[key] ?? kit[key] ?? key;
/** The languages that have texts of their own, beyond a name: the ones a page can be looked at in. A site with very many is looked at in eight. */
const spoken = game.languages.filter((code) => code === first || Object.keys(game.texts[code] ?? {}).length > 2).slice(0, 8);
const rightToLeft = game.languages.find((code) => languageDir(game, code) === 'rtl');
const leftToRight = game.languages.find((code) => languageDir(game, code) === 'ltr');
/** Another language than the first whose file of card texts has some cards and not others. */
const withCards = others.find((code) => {
  const have = Object.keys(cardTranslations(code)).length;
  return have > 0 && have < cards.length;
});

/** The address of the list a visitor starts in, with what is asked of it: a site that remembers the section names it there. */
const listAt = (asked: Partial<ViewState> = {}) => basePath + viewQuery(game, { ...EMPTY_VIEW, section: firstSection, ...asked });

const html = (page: Page) => page.locator('html');
const button = (page: Page) => page.locator('[data-language-button]');
const list = (page: Page) => page.locator('dialog[data-languages]');
const row = (page: Page, code: string, group = 'all') => page.locator(`dialog[data-languages] [data-languages-group="${group}"] a[data-language="${code}"]`);
const address = (page: Page) => page.evaluate(() => location.pathname + location.search);
const kept = (page: Page) => page.evaluate((key) => localStorage.getItem(key), siteKey(game, 'language'));

test.describe('a site in more than one language', () => {
  test.skip(game.languages.length < 2, 'the game has one language');

  test('the choice of languages stands in the header, and the keyboard reaches it, opens it, finds a language by typing, chooses it and is back on the button', async ({ page, isMobile }) => {
    await openGrid(page);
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
    await openGrid(page);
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
    await openGrid(page);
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
      await openGrid(page, `?lang=${code}`);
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
    await openGrid(page, `?lang=${other}`);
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
    await sent.goto(`${basePath}?find=${word}`);
    await expect(sent.locator('.kit-grid__item').first()).toBeVisible();
    await expect(html(sent)).toHaveAttribute('lang', first);
    await expect(sent.locator(`.kit-grid__item[data-card-id="${game.e2e.search.id}"]`)).toHaveCount(1);
    expect(await address(sent)).toBe(listAt({ q: word }));
    expect(await kept(sent), 'the pick is as it was').toBe(other);
    // An address that asks nothing: the visitor's own language.
    await sent.goto(basePath);
    await expect(html(sent)).toHaveAttribute('lang', other);
    // A language the site does not have is none.
    await sent.goto(`${basePath}?lang=zz-nowhere`);
    await expect(html(sent)).toHaveAttribute('lang', other);
    await sent.close();
  });

  test('Back, Forward and a reload keep the language and the place in the list', async ({ page }) => {
    const other = others[0]!;
    const scrollY = () => page.evaluate(() => Math.round(window.scrollY));
    await openGrid(page);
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
    await openFilters(page);
    const chip = page.locator('#kit-filters .kit-chip:not([disabled])').first();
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
    await page.goto(`${basePath}?lang=${other}`);
    await expect(page).toHaveTitle(game.site.name);
  });

  test('texts the game translated show in the language, and addresses keep the names of the first', async ({ page }) => {
    const other = others[0]!;
    await openGrid(page);
    const before = await page.locator('.kit-grid__item .kit-card__title a').first().getAttribute('href');
    await pickLanguage(page, other);
    const texts = game.texts[other] ?? {};
    if (texts['filters.button']) await expect(page.locator('[aria-controls="kit-filters"]')).toContainText(texts['filters.button']);
    if (texts['footer.credits']) await expect(page.locator('.kit-footer a[href*="credits/"]')).toHaveText(texts['footer.credits']);
    await page.goto(`${basePath}?lang=${first}`);
    await expect(page.locator(`.kit-grid__item .kit-card__title a[href^="${before!.split('?')[0]}"]`).first()).toBeVisible();
    // A translated card shows its translated name, at the same address.
    const [id, translated] = Object.entries(cardTranslations(other)).find(([, entry]) => entry.name) ?? [];
    if (id && translated?.name) {
      await page.goto(cardPath(id));
      await expect(html(page)).toHaveAttribute('lang', other);
      await expect(page.locator('dialog.kit-dialog .kit-card__title')).toHaveText(translated.name);
      expect(await address(page)).toBe(cardPath(id));
    }
  });

  test('a page in a language written from right to left is laid out from the right, its cards stay as they are printed, and the arrows lead on', async ({ page, isMobile }) => {
    test.skip(!rightToLeft || !leftToRight, 'the game has no language written from right to left, or no other');
    await openGrid(page, `?lang=${rightToLeft}`);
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
      await openGrid(page, `?lang=${rightToLeft}`);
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
    await openGrid(page, `?lang=${rightToLeft}`);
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
    await openGrid(page);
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
      await openGrid(page, `?lang=${code}`);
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
      await openGrid(page, `?lang=${first}`);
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
      await openGrid(page, `?lang=${code}`);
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
    await openGrid(page);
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
