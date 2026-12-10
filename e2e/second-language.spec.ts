/**
 * A second language, on the built site.
 *
 * As it ships the site is in one language, and the first tests here hold that in a browser: no choice
 * of languages, no line of a first visit, no mark of a note, nothing kept for a language, and no other
 * language by an address, by what a browser kept or by what a browser asks for. They are skipped in a
 * site with more languages.
 *
 * The others run where the site has more than one language, which today is the copy that
 * test/languages-copy.mjs builds, with its two made-up languages: the site's own parts beside the
 * kit's page in the language shown, their numbers and days, the language carried on by the site's own
 * links, the page from right to left, the words under a picture that a model made for a card, and the
 * controls a second language brings on a first visit.
 * What the kit brings (the choice of languages, the line of a first visit, the note under a card and
 * its button for a correction) is tested for any site in e2e/languages.spec.ts, which runs in the
 * same copy.
 */
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Locator, Page } from '@playwright/test';
import { AI_ON } from '../src/game/ai-list.ts';
import { AI_ON_CARDS } from '../src/game/config.ts';
import { costBoards } from '../src/game/frame/geometry.ts';
import { RESOURCES } from '../src/game/frame/text.ts';
import { languageDir, languageLocale } from '../src/kit/core/language.ts';
import { en } from '../src/kit/i18n/en.ts';
import { ANALYTICS, basePath, cardPath, cards, cardTranslations, expect, game, isCounter, missedAtTheMiddle } from './fixtures.ts';
import { keepAtHome, test, text } from './home.ts';

const first: string = game.languages[0]!;
const others: readonly string[] = game.languages.slice(1);
const WHOLE = 'game=everdell,duo,emerland';
const KEPT = `kit:${basePath}:language`;

/** A text of the site in one of its languages: the language's table, then the first language's, then the kit's. A key no table has throws. */
function textIn(code: string, key: string): string {
  const tables = game.texts as Readonly<Record<string, Readonly<Record<string, string>>>>;
  const words = tables[code]?.[key] ?? tables[first]?.[key] ?? (en as Record<string, string>)[key];
  if (words === undefined) throw new Error(`no text "${key}" for "${code}" in the site's tables or in the kit's`);
  return words;
}
const fill = (words: string, values: Readonly<Record<string, string>>) => words.replace(/\{(\w+)\}/g, (whole, name: string) => values[name] ?? whole);
/** A number and a day as the page's own browser writes them by a language's tag: what the site's parts are held to. */
const numberIn = (page: Page, code: string, value: number) => page.evaluate(([tag, n]) => new Intl.NumberFormat(tag).format(n as number), [languageLocale(game, code), value] as const);
/**
 * A day of the record. A language writes it by its tag, but for English, where the site writes the
 * day first ("3 December 2026"), the form that `src/game/fetched.ts` names for it.
 */
const dayIn = (page: Page, code: string, day: string) =>
  page.evaluate(([tag, value]) => new Intl.DateTimeFormat(tag, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(value)), [code === 'en' ? 'en-GB' : languageLocale(game, code), day] as const);
/**
 * What each element says, without the parts of it that say they are in the first language: a value of
 * the record or a text of a card in an element of its own (`lang`), and a value of the record inside a
 * sentence, which stands between the two signs that set it apart (U+2068, U+2069).
 */
const lettersOf = (locator: Locator) =>
  locator.evaluateAll(
    (elements, code) =>
      elements.map((element) => {
        const copy = element.cloneNode(true) as Element;
        for (const own of copy.querySelectorAll(`[lang="${code}"]`)) own.remove();
        return (copy.textContent ?? '')
          .replace(/\u2068[^\u2069]*\u2069/g, '')
          .replace(/\s+/g, ' ')
          .trim();
      }),
    first,
  );
/** A browser that asks for these languages, in this order. */
const asks = (page: Page, languages: readonly string[]) =>
  page.addInitScript((asked) => Object.defineProperty(Navigator.prototype, 'languages', { get: () => asked, configurable: true }), [...languages]);

const record = JSON.parse(readFileSync(new URL('../data/everdell-data.json', import.meta.url), 'utf8')) as {
  documents: { id: string; bytes: number; fetched: string }[];
  documentsFetched: { first: string; last: string };
  entries: { all: number };
};
const perGame = (id: string) => cards.filter((card) => card.game === id).length;
/** The cards that are drawn in the printed card's frame, with the words read off each printed card. */
const printedCards = (JSON.parse(readFileSync(new URL('../data/printed.json', import.meta.url), 'utf8')) as { cards: { id: string; type: string; text: string; cost: Record<string, number> }[] }).cards;

// ----------------------------------------------------------------- as it ships

test.describe('the site as it ships', () => {
  test.skip(game.languages.length > 1, 'the site has more than one language: these hold the site as it ships, in one');

  test('as it ships the site is in one language: no choice of languages, no line of a first visit, no mark of a note, and nothing is kept or read for a language', async ({ page }) => {
    const id = game.e2e.search.id;
    for (const address of [basePath, `${basePath}?${WHOLE}`, cardPath(id), `${basePath}credits/`]) {
      await page.goto(address);
      await expect(page.locator('.kit-header')).toBeVisible();
      await expect(page.locator('html')).toHaveAttribute('lang', 'en');
      expect(await page.locator('html').getAttribute('dir'), address).toBeNull();
      // The button of the choice and its list, the line of a first visit, the note under a card with its panel.
      for (const part of ['.kit-language', '.kit-languages', '[data-languages]', '.kit-visit', '[data-first-visit]', '.kit-note', '[data-note]', '[data-part="note"]']) {
        expect(await page.locator(part).count(), `${address}: ${part}`).toBe(0);
      }
      // The strip of the games stands in the middle of its room: the rule for a site with a choice of languages is not asked for.
      expect(await page.locator('.es-switch').getAttribute('data-languages'), address).toBeNull();
      expect(await page.evaluate(() => Object.keys(localStorage)), `${address}: what the browser keeps`).not.toContain(KEPT);
    }
  });

  test('as it ships no other language can be reached: not by the address, not by what a browser kept, not by the languages a browser asks for', async ({ page, browser, baseURL }) => {
    const reset = fill(text('es.reset'), { game: text('value.game.everdell'), box: text('value.box.base') });
    const english = async (shown: Page, how: string) => {
      await expect(shown.locator('[data-reset]'), how).toHaveText(reset);
      await expect(shown.locator('html'), how).toHaveAttribute('lang', 'en');
      expect(await shown.locator('html').getAttribute('dir'), how).toBeNull();
      await expect(shown.locator('.kit-footer a', { hasText: text('footer.credits') }).first(), how).toBeAttached();
      for (const part of ['.kit-language', '[data-first-visit]', '.kit-note']) expect(await shown.locator(part).count(), `${how}: ${part}`).toBe(0);
    };
    // The codes of the test languages, two real ones, and one written as an address would not write it.
    for (const code of ['qaa', 'qab', 'de', 'ar', 'EN', '']) {
      for (const address of [`${basePath}?lang=${code}`, `${basePath}?${WHOLE}&lang=${code}`, `${cardPath(game.e2e.search.id)}?lang=${code}`]) {
        await page.goto(address);
        await english(page, address);
        expect(await page.evaluate(() => Object.keys(localStorage)), `${address}: what the browser keeps`).not.toContain(KEPT);
      }
    }
    // A browser that kept a pick (of a site with more languages, or by someone's hand) and asks for
    // other languages first: English all the same, and what was kept is not taken for a pick.
    for (const [kept, languages] of [['qaa', ['en-GB']], ['qab', ['ar', 'en']], ['de', ['de-DE', 'de']], [null, ['ar-EG', 'ar']], [null, ['qaa']]] as const) {
      const context = await browser.newContext({ viewport: page.viewportSize() });
      await context.route(ANALYTICS, (route) => route.abort());
      await keepAtHome(context, baseURL);
      await context.route((url) => isCounter(url), (route) => route.abort());
      const visit = await context.newPage();
      await asks(visit, languages);
      await visit.addInitScript(
        ([key, value]) => {
          if (value !== null) localStorage.setItem(key, value);
        },
        [KEPT, kept] as const,
      );
      await visit.goto(basePath);
      await english(visit, `kept "${kept}", asking for ${languages.join(', ')}`);
      await context.close();
    }
  });

  test('as it ships nothing of the test languages is in what is built: no card texts of another language, no code and no word of one', () => {
    const dist = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
    const files: string[] = [];
    const walk = (folder: string) => {
      for (const entry of readdirSync(folder, { withFileTypes: true })) {
        if (entry.isDirectory()) walk(path.join(folder, entry.name));
        else files.push(path.join(folder, entry.name));
      }
    };
    walk(dist);
    expect(files.length).toBeGreaterThan(600);
    expect(files.filter((file) => /cards[.-]q[a-t][a-z]\b/.test(path.basename(file))).map((file) => path.relative(dist, file))).toEqual([]);
    const scripts = files.filter((file) => /\.(js|css|html|json|webmanifest)$/.test(file));
    const found: string[] = [];
    for (const file of scripts) {
      const holds = readFileSync(file, 'utf8');
      // The codes as a script names a language, the words the test languages have for what a text is from, and their letters.
      if (/["'`](qaa|qab)["'`]|lang=(qaa|qab)|language\.q[a-t][a-z]|note\.from\.(machine|players)|machine translation|[؀-ۿ]/.test(holds)) found.push(path.relative(dist, file));
    }
    expect(found, 'files of dist/ with a made-up language in them').toEqual([]);
    // The script that is built has no second table of texts: the first language's name for itself is not in it either.
    const app = scripts.filter((file) => file.endsWith('.js')).map((file) => readFileSync(file, 'utf8')).join('\n');
    expect(app.includes(text('es.switch.all'))).toBe(true);
    expect(/Longish|Rightish/.test(app)).toBe(false);
  });
});

// ------------------------------------------------ a site in more than one language

test.describe('the site in more than one language', () => {
  test.skip(game.languages.length < 2, 'the site has one language');

  /** Opens a list in a language, by the address that names both: the list of all three games where no other is asked for. */
  async function openIn(page: Page, code: string, more = WHOLE): Promise<void> {
    await page.goto(`${basePath}?${more}&lang=${code}`);
    await expect(page.locator('html')).toHaveAttribute('lang', code);
    await expect(page.locator('.kit-card').first()).toBeVisible();
  }
  /** Opens an entry in a language and waits for the language's card texts. */
  async function openEntryIn(page: Page, code: string, id: string): Promise<Locator> {
    await page.goto(`${cardPath(id)}?lang=${code}`);
    const details = page.locator('dialog.kit-dialog');
    await expect(details).toBeVisible();
    await expect(page.locator(`.kit-page[data-card-texts="${code}"]`)).toHaveCount(1);
    return details;
  }
  const langOf = (href: string | null) => new URL(href ?? '', 'http://x.example').searchParams.get('lang');

  test('the site\'s own parts beside the kit\'s page are in the language shown: the games, "Reset", "works with", the note on what is missing and what goes together', async ({ page }) => {
    for (const code of others) {
      await openIn(page, code);
      const t = (key: string) => textIn(code, key);
      expect(await page.locator('html').getAttribute('dir')).toBe(languageDir(game, code) === 'rtl' ? 'rtl' : null);
      await expect(page.locator('nav.es-switch')).toHaveAttribute('aria-label', t('es.switch.label'));
      for (const id of ['everdell', 'duo', 'emerland']) {
        const link = page.locator(`.es-switch__game[data-game="${id}"]`);
        await expect(link.locator('.es-switch__name')).toHaveText(t(`value.game.${id}`));
        await expect(link.locator('.es-switch__count')).toHaveText(fill(t('es.switch.count'), { count: await numberIn(page, code, perGame(id)) }));
      }
      await expect(page.locator('[data-all-games]')).toHaveText(t('es.switch.all'));
      await expect(page.locator('[data-reset]')).toHaveText(fill(t('es.reset'), { game: t('value.game.everdell'), box: t('value.box.base') }));
      // What goes together, under the list, with the three rulebooks by their names in the language.
      await expect(page.locator('[data-about]')).toHaveAttribute('aria-label', t('es.about.title'));
      for (const [id, key, pageOf] of [['gilded', 'es.ref.gilded', 14], ['duo-rules', 'es.ref.duo', 16], ['emerland-rules', 'es.ref.emerland', 3]] as const) {
        await expect(page.locator(`[data-about] [data-document="${id}"]`)).toHaveText(fill(t(key), { page: await numberIn(page, code, pageOf) }));
      }
      // "Works with" is offered for one game: its label, its groups, and a kind by the language's word for it.
      await openIn(page, code, 'game=duo&with=kind-critter');
      await expect(page.locator('.es-with label > span')).toHaveText(t('es.with.label'));
      const groups = await page.locator('.es-with optgroup').evaluateAll((all) => all.map((group) => (group as HTMLOptGroupElement).label));
      const named = [t('es.with.group.colours'), t('es.with.group.kinds'), t('es.with.group.cards')];
      expect(groups.length).toBeGreaterThan(1);
      expect(groups, 'the groups, in their order').toEqual(named.filter((label) => groups.includes(label)));
      expect(groups.at(-1)).toBe(t('es.with.group.cards'));
      await expect(page.locator('.es-with select option[value=""]')).toHaveText(t('es.with.none'));
      await expect(page.locator('.es-with__showing')).toHaveText(`${fill(t('es.with.showing.class'), { name: t('value.with.kind-critter') })}${t('es.gap')}${t('es.with.clear')}`);
      // The note on what is missing: its way in, and the sentence about the data with the number and the day.
      const missing = page.locator('[data-missing]');
      expect(await missing.locator('summary').count()).toBe(1);
      await expect(missing.locator('summary')).toHaveText(t('es.missing.summary'));
      await missing.locator('summary').click();
      expect(record.documentsFetched.first, 'the record names one day').toBe(record.documentsFetched.last);
      const when = fill(t('es.fetched.on'), { day: await dayIn(page, code, record.documentsFetched.last) });
      await expect(missing.locator('[data-read-on]')).toHaveText(
        `${fill(t('es.missing.data'), { entries: await numberIn(page, code, record.entries.all), when })}${t('es.gap')}${fill(t('es.missing.documents'), { count: await numberIn(page, code, record.documents.length) })}`,
      );
      await expect(missing.locator('[data-drawn]')).toHaveText(t('es.missing.drawn'));
    }
  });

  test('in a language whose letters are not Latin ones, no word of the first language is left in the site\'s own parts: on a list, under an opened entry and on the credits page', async ({ page }) => {
    // The made-up language written from right to left has another letter for each Latin one. A Latin
    // letter in a part of the site's own is then a word that was typed into the page, or a text that
    // the table of the language was not asked for. What says that it is in the first language (a value
    // of the record, a text of a card that the language does not have) is left out of the reading.
    const code = others.find((other) => !/[A-Za-z]/.test(textIn(other, 'es.switch.all')));
    test.skip(code === undefined, 'every language of the site is written in Latin letters');
    const latin = async (locator: Locator) => {
      const said = await lettersOf(locator);
      expect(said.length, 'the parts that are read').toBeGreaterThan(0);
      return said.filter((words) => /[A-Za-z]/.test(words));
    };
    await openIn(page, code!);
    await page.locator('[data-missing] summary').click();
    expect(await latin(page.locator('.es-switch, .es-reset, [data-missing] summary, [data-missing] p, [data-about]'))).toEqual([]);
    await openIn(page, code!, 'game=duo&with=kind-critter');
    expect(await latin(page.locator('.es-with label > span, .es-with optgroup:not(:last-of-type) option, .es-with__showing'))).toEqual([]);
    // An opened entry of an expansion that is in the language, names other entries and has printed
    // fields left out: where it is from, the labels of its facts, the headings of its links, what no
    // list has, and the label of its source.
    const texts = cardTranslations(code!);
    const entry = cards.find((card) => texts[card.id] !== undefined && card.game === 'everdell' && card.box !== 'base' && Array.isArray(card.unknown) && card.unknown.length > 1 && Array.isArray(card.names) && card.names.length > 0);
    expect(entry, 'an entry of an expansion that is in the language, names another and has printed fields left out').toBeDefined();
    const details = await openEntryIn(page, code!, entry!.id);
    expect(await latin(details.locator('.es-sub, .es-facts dt, .es-links h3, [data-unknown]'))).toEqual([]);
    expect(await details.locator('[data-source]').evaluate((source) => [...source.childNodes].filter((node) => node.nodeType === Node.TEXT_NODE).map((node) => node.textContent).join(''))).toBe(fill(textIn(code!, 'es.labelled'), { label: textIn(code!, 'card.source') }));
    // The credits page: the headings, the labels and the sentences of the two parts of the site's own.
    await page.goto(`${basePath}credits/?lang=${code}`);
    const documents = page.locator('[data-documents]');
    await expect(documents).toBeVisible();
    expect(await latin(documents.locator('h3, [data-documents-stood], dt, [data-documents-day], [data-documents-size], [data-documents-webpage]'))).toEqual([]);
    const lists = page.locator('[data-players-lists]');
    expect(await latin(lists.locator('h3, [data-players-about], [data-players-taken], .es-players-lists__boxes li'))).toEqual([]);
    // What stays in Latin letters there is the record's. Inside a sentence it is set apart from the
    // words around it: the titles of the documents the entries cite, and the rulebook's count that
    // the numbers of a box add up to.
    for (const sentence of [documents.locator('[data-documents-about]'), lists.locator('[data-players-adds]').first()]) {
      expect(await sentence.evaluate((element) => /\u2068[^\u2069]*[A-Za-z][^\u2069]*\u2069/.test(element.textContent ?? '')), (await sentence.textContent()) ?? '').toBe(true);
    }
    // In an element of its own (a title, an address, a checksum, the name of a repository) it says
    // that it is in the first language and runs its way.
    for (const data of [documents.locator('[data-documents-name]').first(), documents.locator('[data-documents-address]').first(), documents.locator('[data-documents-sha256]').first(), lists.locator('[data-players-list] strong').first()]) {
      expect(await data.evaluate((element) => [element.getAttribute('lang'), getComputedStyle(element).direction]), (await data.textContent()) ?? '').toEqual([first, languageDir(game, first)]);
    }
  });

  test('a number and a day of the site\'s own sentences are written as the language writes them, and a value printed on a card stays as the card has it', async ({ page }) => {
    const large = record.documents.reduce((most, doc) => (doc.bytes > most.bytes ? doc : most));
    expect(large.bytes).toBeGreaterThan(999);
    const written = new Set<string>();
    for (const code of [first, ...others]) {
      await page.goto(`${basePath}credits/?lang=${code}`);
      const row = page.locator(`[data-documents-row="${large.id}"]`);
      await expect(row).toBeVisible();
      const bytes = await numberIn(page, code, large.bytes);
      const day = await dayIn(page, code, large.fetched);
      await expect(row.locator('[data-documents-size]')).toHaveText(fill(textIn(code, 'es.documents.bytes'), { bytes }));
      await expect(row.locator('[data-documents-day]')).toHaveText(day);
      written.add(`${bytes} ${day}`);
    }
    // The tags of the site's languages write them in more than one way: the test would hold nothing otherwise.
    expect(written.size, [...written].join(' | ')).toBe(others.length + 1);
    // Under an opened entry: the page of its source is a number of the site's sentence, the points are
    // the card's and keep the digits of the record.
    const scored = cards.find((card) => typeof card.points === 'number' && card.pointsUp === undefined && typeof card.page === 'number' && !(card.game === 'everdell' && card.box === 'base'))!;
    expect(scored, 'an entry with points and a page, outside the printed cards').toBeDefined();
    for (const code of others) {
      const details = await openEntryIn(page, code, scored.id);
      const points = await details.locator('.es-facts > div').evaluateAll((rows, label) => rows.filter((row) => row.querySelector('dt')?.textContent === label).map((row) => row.querySelector('dd')?.textContent), textIn(code, 'card.points'));
      expect(points, `${code}: the points of ${scored.id}`).toEqual([String(scored.points)]);
      await expect(details.locator('[data-source] a')).toHaveText(fill(textIn(code, 'card.source.page'), { title: textIn(code, `value.doc.${scored.doc}`), page: await numberIn(page, code, scored.page as number) }));
    }
  });

  test('the cards of "works with" are named in the language and stand in the order of those names', async ({ page }) => {
    // Everdell is the game with the most cards that a text names.
    const own = cards.filter((card) => card.game === 'everdell');
    for (const code of others) {
      await openIn(page, code, 'game=everdell');
      const texts = cardTranslations(code);
      // The names come with the language's card texts: the list waits for them.
      await expect(page.locator(`.kit-page[data-card-texts="${code}"]`)).toHaveCount(1);
      const read = () => page.locator('.es-with optgroup').last().locator('option').evaluateAll((all) => all.map((option) => option.textContent ?? ''));
      const inLanguage = (names: readonly string[]) => names.filter((name) => own.some((card) => texts[card.id]?.name === name)).length;
      await expect.poll(async () => inLanguage(await read()), `cards named in ${code}`).toBeGreaterThan(10);
      const names = await read();
      // Two entries in three are in the language, and one that is not keeps the name of the first.
      expect(names.length - inLanguage(names), `cards that ${code} does not have`).toBeGreaterThan(3);
      for (const name of names) expect(own.some((card) => (texts[card.id]?.name ?? card.name) === name), `"${name}" is the name of an entry in ${code}`).toBe(true);
      const order = await page.evaluate(([tag, all]) => [...all].sort(new Intl.Collator(tag, { sensitivity: 'base', numeric: true }).compare), [languageLocale(game, code), names] as const);
      expect(names, `the order in ${code}`).toEqual(order);
    }
  });

  test('where the address carries the language, the site\'s own links carry it on: the games, "Reset", the way to the list of documents and the links of an opened entry', async ({ page }) => {
    // A browser that kept nothing and asks for the first language, at an address that names another:
    // the language is shown and stays in the address. A link of the site's own that dropped it would
    // lead to the same list in the first language.
    const code = others.at(-1)!;
    await openIn(page, code, 'game=duo');
    const games = await page.locator('.es-switch__game').evaluateAll((links) => links.map((link) => link.getAttribute('href')));
    expect(games.length).toBe(3);
    for (const href of games) expect(langOf(href), href ?? '').toBe(code);
    expect(await page.locator('.es-switch__game[data-game="everdell"]').count()).toBe(1);
    await page.locator('.es-switch__game[data-game="everdell"]').click();
    await expect(page).toHaveURL(/[?&]game=everdell(&|$)/);
    expect(langOf(page.url())).toBe(code);
    await expect(page.locator('html')).toHaveAttribute('lang', code);
    const reset = page.locator('[data-reset]');
    await expect(reset).toHaveText(fill(textIn(code, 'es.reset'), { game: textIn(code, 'value.game.everdell'), box: textIn(code, 'value.box.base') }));
    // "Reset" from a list that is not its own.
    expect(await reset.count()).toBe(1);
    await reset.click();
    await expect(page).toHaveURL(/[?&]box=base(&|$)/);
    expect(langOf(page.url())).toBe(code);
    await expect(page.locator('html')).toHaveAttribute('lang', code);
    // The way to the list of the publisher's documents, from the note on what is missing.
    await page.locator('[data-missing] summary').click();
    expect(langOf(await page.locator('[data-documents-link]').getAttribute('href'))).toBe(code);
    // An opened entry: the link to a kind of card is a list of the site's own making.
    const naming = cards.find((card) => card.game === 'duo' && Array.isArray(card.names) && card.names.some((token) => String(token).startsWith('kind-')))!;
    const details = await openEntryIn(page, code, naming.id);
    const kind = details.locator('.es-link[data-link^="kind-"]').first();
    await expect(kind).toBeVisible();
    expect(langOf(await kind.getAttribute('href'))).toBe(code);
    await kind.click();
    await expect(page).toHaveURL(/[?&]with=kind-/);
    expect(langOf(page.url())).toBe(code);
    await expect(page.locator('html')).toHaveAttribute('lang', code);
  });

  test('written from right to left the page reads from the right: the header\'s row, the games, "Reset", the list of documents and the players\' lists, with nothing across another and nothing out of the window', async ({ page }) => {
    const code = others.find((other) => languageDir(game, other) === 'rtl');
    test.skip(code === undefined, 'no language of the site is written from right to left');
    const own = page.viewportSize()!;
    const widths = own.width > 600 ? [1920, 1280, 1000, 760] : [own.width, 320];
    for (const width of widths) {
      await page.setViewportSize({ width, height: own.height });
      await openIn(page, code!);
      const seen = await page.evaluate(() => {
        const box = (selector: string) => {
          const lies = document.querySelector(selector)?.getBoundingClientRect();
          return lies && lies.width > 0 ? { left: lies.left, right: lies.right, top: lies.top, bottom: lies.bottom } : null;
        };
        return {
          dir: document.documentElement.dir,
          wide: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          name: box('.kit-header__name'),
          language: box('.kit-language'),
          theme: box('.kit-theme'),
          info: box('.es-info__button'),
          strip: box('.es-switch ul'),
          games: [...document.querySelectorAll('.es-switch__game')].map((link) => {
            const lies = link.getBoundingClientRect();
            return { top: Math.round(lies.top), right: Math.round(lies.right) };
          }),
          reset: box('.es-reset__button'),
          page: box('.kit-page'),
        };
      });
      expect(seen.dir).toBe('rtl');
      expect(seen.wide, `${width} px: the page is wider than the window`).toBeLessThanOrEqual(0);
      // The name begins the row at the right; the choice of languages and of the theme end it at the left.
      expect(seen.name!.right, `${width} px`).toBeGreaterThan(Math.max(seen.language!.right, seen.theme!.right));
      type Box = { left: number; right: number; top: number; bottom: number } | null;
      const crosses = (one: Box, other: Box) => one !== null && other !== null && one.left < other.right - 0.5 && other.left < one.right - 0.5 && one.top < other.bottom - 0.5 && other.top < one.bottom - 0.5;
      const across = Object.entries({ name: seen.name, language: seen.language, theme: seen.theme, info: seen.info, games: seen.strip }).flatMap(([one, lies], at, all) =>
        all.slice(at + 1).flatMap(([other, there]) => (crosses(lies, there) ? [`${one} and ${other}`] : [])),
      );
      expect(across, `${width} px: parts of the header's row that lie across each other`).toEqual([]);
      // The games are read from the right, in the order of the page; "Reset" begins its row at the right.
      expect(seen.games.length).toBe(3);
      expect(seen.games, `${width} px`).toEqual([...seen.games].sort((one, other) => one.top - other.top || other.right - one.right));
      if (width >= 480) expect(seen.page!.right - seen.reset!.right, `${width} px: "Reset" begins its row`).toBeLessThan(seen.reset!.left - seen.page!.left);
      for (const control of ['.kit-language', '.es-info__button', '.es-switch__game', '.es-reset__button', '.kit-theme__choice']) {
        const hit = await missedAtTheMiddle(page, control);
        expect(hit.tried, `${width} px: ${control}`).toBeGreaterThan(0);
        expect(hit.missed, `${width} px: ${control}`).toEqual([]);
      }
    }
    // The credits page: nothing of the two parts reaches out of its sheet, a row of the list of
    // documents has its label at the right of its value, and a box of the players' lists begins with
    // its name at the right.
    await page.setViewportSize(own);
    await page.goto(`${basePath}credits/?lang=${code}`);
    for (const part of ['[data-documents]', '[data-players-lists]']) {
      const section = page.locator(part);
      await expect(section).toBeVisible();
      const out = await section.evaluate((element) => {
        const sheet = element.getBoundingClientRect();
        return [...element.querySelectorAll('h3, p, li, dt, dd, a, code, strong')]
          .filter((inner) => {
            const lies = inner.getBoundingClientRect();
            return lies.width > 0 && (lies.left < sheet.left - 0.5 || lies.right > sheet.right + 0.5);
          })
          .map((inner) => `${inner.tagName} ${(inner.textContent ?? '').slice(0, 40)}`);
      });
      expect(out, `${part}: out of its sheet`).toEqual([]);
      expect(await section.evaluate((element) => getComputedStyle(element).direction)).toBe('rtl');
    }
    const line = await page
      .locator('[data-documents-row]')
      .first()
      .locator('dl > div')
      .nth(1)
      .evaluate((row) => {
        const [label, value] = [row.querySelector('dt')!.getBoundingClientRect(), row.querySelector('dd')!.getBoundingClientRect()];
        return { beside: Math.abs(label.top - value.top) < 4, label: { left: label.left, right: label.right }, value: { left: value.left, right: value.right } };
      });
    if (line.beside) expect(line.label.left, 'the label of a row stands at the right of its value').toBeGreaterThanOrEqual(line.value.right - 1);
    else expect(Math.abs(line.label.right - line.value.right), 'the label and its value begin at the same edge, the right one').toBeLessThan(2);
    const box = await page
      .locator('[data-players-box]')
      .first()
      .evaluate((item) => {
        const [name, whole] = [item.querySelector('strong')!.getBoundingClientRect(), item.getBoundingClientRect()];
        return { fromTheRight: whole.right - name.right, fromTheLeft: name.left - whole.left };
      });
    expect(box.fromTheRight, 'the name of a box begins its line at the right').toBeLessThan(box.fromTheLeft);
  });

  test('the note under an entry reaches the texts the site draws itself: a foil text and a note on every card of a kind are named, tinted while the note is open, and shown in the first language with the rest', async ({ page }) => {
    // The kit marks the texts it draws with its own parts (the name, the card text). The foil text and
    // the note on every card of a kind stand in elements of the site's own, under the card: each asks
    // the kit what it is (`Said` in CardFace.tsx), so the note's row for it has a text to point at.
    const code = others[0]!;
    const texts = cardTranslations(code) as Record<string, { $from?: Record<string, string> }>;
    const printed: readonly string[] = game.note?.printed ?? [];
    for (const field of ['foil', 'note'] as const) {
      const entry = cards.find((card) => typeof card[field] === 'string' && texts[card.id]?.$from?.[field] !== undefined && !printed.includes(texts[card.id]!.$from![field]!));
      expect(entry, `an entry whose ${field} is not the printed edition's in "${code}"`).toBeDefined();
      const details = await openEntryIn(page, code, entry!.id);
      const own = details.locator(`[data-field="${field}"]`);
      await expect(own, `${entry!.id}: the ${field} in an element that says what it is`).toHaveCount(1);
      const look = () => own.evaluate((element) => ({ said: element.textContent, lang: element.getAttribute('lang'), marked: element.hasAttribute('data-marked') }));
      const closed = await look();
      expect(closed.marked, `${entry!.id}: nothing is tinted while the note is closed`).toBe(false);
      expect(closed.lang, `${entry!.id}: a text in the language of the page names no other`).toBeNull();
      const mark = details.locator('.kit-note__button');
      expect(await mark.count(), entry!.id).toBe(1);
      await mark.click();
      await expect(details.locator(`[data-note-row="${field}"]`), `${entry!.id}: the row of the note for the ${field}`).toHaveCount(1);
      await expect.poll(async () => (await look()).marked, `${entry!.id}: the ${field} is tinted while the note names it`).toBe(true);
      const toggle = details.locator('[data-note-original]');
      expect(await toggle.count(), entry!.id).toBe(1);
      await toggle.click();
      await expect(own, `${entry!.id}: the ${field} says it is in the first language`).toHaveAttribute('lang', first);
      const swapped = await look();
      expect(swapped.said, `${entry!.id}: another text than the language's`).not.toBe(closed.said);
      // The first language's words: what stands before the first icon or link of the text.
      expect(swapped.said, `${entry!.id}: the ${field} of the first language`).toContain(String(entry![field]).split(/[[\n]/)[0]!.trim());
      await toggle.click();
      await expect.poll(look, `${entry!.id}: and back`).toEqual({ ...closed, marked: true });
    }
  });

  test('a card in the printed frame and a forest board say which of their words are the first language\'s: the printed words name it, a sign inside them names the language of the page, and a board has its heading and its text in the language where the language has the entry', async ({ page }) => {
    // The frame of a card of the base deck shows the words of the printed card, which the record has
    // in the first language whatever the page is in. A forest board shows the entry's own text, and
    // its heading is the kind's words, with which the entry's name begins.
    const code = others.find((other) => !/[A-Za-z]/.test(textIn(other, 'es.switch.all'))) ?? others[0]!;
    const texts = cardTranslations(code) as Record<string, { $from?: Record<string, string> }>;
    const ofFirst = [first, languageDir(game, first)];
    const drawn = printedCards.find((card) => /\[point token\]/.test(card.text) && texts[card.id] !== undefined);
    expect(drawn, 'a card in the printed frame that is in the language and has a point token in its printed words').toBeDefined();
    const details = await openEntryIn(page, code, drawn!.id);
    const frame = details.locator('figure.ec:not(.ft)');
    await expect(frame).toHaveCount(1);
    const said = await frame.locator('.ec-kind, .ec-small, .ec-words, .ec-flavour').evaluateAll((elements) => elements.map((element) => [element.className, element.getAttribute('lang'), getComputedStyle(element).direction]));
    expect(said.length, 'the printed words of the frame').toBeGreaterThan(1);
    for (const [part, ...says] of said) expect(says, `${drawn!.id}: ${part} says it is in the first language`).toEqual(ofFirst);
    // A sign inside those words whose name is a text of the table: it is named in the language of the page, and says so.
    const sign = frame.locator('.ec-words .ec-token[aria-label]').first();
    await expect(sign).toHaveAttribute('aria-label', textIn(code, 'frame.token'));
    await expect(sign).toHaveAttribute('lang', code);

    const boards = cards.filter((card) => card.kind === 'forest');
    const printed: readonly string[] = game.note?.printed ?? [];
    for (const inLanguage of [true, false]) {
      const entry = boards.find((card) => (texts[card.id] !== undefined) === inLanguage);
      expect(entry, `a forest location that is${inLanguage ? '' : ' not'} in "${code}"`).toBeDefined();
      const opened = await openEntryIn(page, code, entry!.id);
      const board = opened.locator('figure.ft');
      await expect(board).toHaveCount(1);
      // The heading: the kind's words in the language the entry's name is in. (What follows them is for a screen reader alone.)
      const heading = await board.locator('.ft-kind').evaluate((element) => [...element.childNodes].filter((node) => node.nodeType === Node.TEXT_NODE).map((node) => node.textContent).join(''));
      expect(heading, entry!.id).toBe(textIn(inLanguage ? code : first, 'frame.forest'));
      // The entry's text on the board says what it is, as a text the kit draws does.
      const words = board.locator('.ft-text');
      await expect(words, entry!.id).toHaveAttribute('data-field', 'text');
      expect(await words.getAttribute('lang'), `${entry!.id}: the language its text names`).toBe(inLanguage ? null : first);
      // And the note under the board reaches it: a text that is not the printed edition's is tinted while the note is open.
      const from = texts[entry!.id]?.$from?.text;
      if (from !== undefined && !printed.includes(from)) {
        const mark = opened.locator('.kit-note__button');
        expect(await mark.count(), entry!.id).toBe(1);
        await mark.click();
        await expect.poll(() => words.evaluate((element) => element.hasAttribute('data-marked')), `${entry!.id}: the board's text is tinted while the note names it`).toBe(true);
      }
    }
  });

  test('a picture that a model made for a card says so in the language shown: under it in the list of a box, in a list with the base game\'s cards and in the opened entry, whole and inside the card, and to a screen reader', async ({ page }) => {
    // The box of Everdell with the fewest entries among those that have such a picture: its list is short.
    const pictured = cards.filter((card) => card.game === 'everdell' && card.box !== 'base' && card.id in AI_ON);
    test.skip(!AI_ON_CARDS || pictured.length === 0, 'no card shows a picture that a model made');
    test.setTimeout(120_000);
    const size = (box: unknown) => cards.filter((card) => card.game === 'everdell' && card.box === box).length;
    const entry = pictured.toSorted((a, b) => size(a.box) - size(b.box))[0]!;
    /** The card of the entry in the list, brought into the page: only the rows near the screen are in it. */
    const inList = async (): Promise<Locator> => {
      const card = page.locator(`.kit-grid__item[data-card-id="${entry.id}"]`);
      for (let steps = 0; steps < 80 && (await card.count()) === 0; steps += 1) {
        await page.evaluate(() => window.scrollBy(0, Math.round(window.innerHeight * 0.8)));
        await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
      }
      await card.scrollIntoViewIfNeeded();
      return card;
    };
    /** The words under the picture and for a screen reader, and whether the words are whole and inside the card. */
    const said = (within: Locator) =>
      within.locator('figure.es-pic[data-pic="ai"]').evaluate((figure) => {
        const caption = figure.querySelector('figcaption')!;
        const words = document.createRange();
        words.selectNodeContents(caption);
        const [line, card] = [words.getBoundingClientRect(), figure.closest('.kit-card')!.getBoundingClientRect()];
        return {
          caption: caption.textContent ?? '',
          alt: figure.querySelector('img')!.alt,
          cut: caption.scrollWidth - caption.clientWidth,
          inside: line.left >= card.left - 0.75 && line.right <= card.right + 0.75 && line.top >= card.top - 0.75 && line.bottom <= card.bottom + 0.75,
          over: figure.closest<HTMLElement>('.kit-card')!.scrollHeight - figure.closest<HTMLElement>('.kit-card')!.clientHeight,
        };
      });
    for (const code of others) {
      const t = (key: string) => textIn(code, key);
      // Each of the picture's texts is the language's own: none is left to the first language's words.
      for (const key of ['es.ai.alt', 'es.ai.credit', 'es.ai.mark', 'card.picture.model']) expect(t(key), `${code}: ${key}`).not.toBe(textIn(first, key));
      // The list of the entry's box, a low place: the two words under the small picture.
      await openIn(page, code, `game=everdell&box=${entry.box}`);
      expect(await said(await inList()), `${code}: the list of the box`).toEqual({ caption: t('es.ai.mark'), alt: t('es.ai.alt'), cut: 0, inside: true, over: 0 });
      // The list of the base game and that box, a place as high as a printed card: the credit line.
      await openIn(page, code, `game=everdell&box=base,${entry.box}&kind=${entry.kind}`);
      expect(await said(await inList()), `${code}: a list with the base game's cards`).toEqual({ caption: t('es.ai.credit'), alt: t('es.ai.alt'), cut: 0, inside: true, over: 0 });
      // Opened: the credit line and the kit's line for a picture made by a model.
      const details = await openEntryIn(page, code, entry.id);
      expect(await said(details), `${code}: opened`).toEqual({ caption: `${t('es.ai.credit')}${t('es.gap')}${t('card.picture.model')}`, alt: t('es.ai.alt'), cut: 0, inside: true, over: 0 });
    }
  });

  test('the cost boards of a card in the printed frame stand in every other language where they stand in the first: under each other in the order of the cost with one gap, left of the picture whichever way the page runs', async ({ page }) => {
    // A board holds a digit and a sign and no word, and a card keeps the direction of the first
    // language: a language changes nothing of a cost. Held where the page is in another language on
    // the constructions a list begins with, and on an opened construction with three boards and an
    // opened critter, against the table's arithmetic (`costBoards`), which e2e/cards.spec.ts holds
    // the first language to on every card.
    const costOf = (id: string) => {
      const cost = printedCards.find((card) => card.id === id)?.cost ?? {};
      return RESOURCES.filter((resource) => (cost[resource] ?? 0) > 0);
    };
    const read = (scope: string) =>
      page.evaluate(
        (place) =>
          [...document.querySelectorAll<HTMLElement>(`${place} figure.ec:not(.ft)`)].map((card) => {
            const face = card.querySelector<HTMLElement>('.ec-face')!.getBoundingClientRect();
            return {
              id: card.dataset.card ?? '',
              type: card.dataset.type ?? '',
              width: face.width,
              boards: [...card.querySelectorAll<HTMLElement>('.ec-plank')].map((board) => {
                const at = board.getBoundingClientRect();
                return { resource: board.dataset.resource ?? '', left: (at.left - face.left) / face.width, right: (at.right - face.left) / face.width, top: (at.top - face.top) / face.width, bottom: (at.bottom - face.top) / face.width };
              }),
            };
          }),
        scope,
      );
    const faults = (drawn: Awaited<ReturnType<typeof read>>, where: string): string[] =>
      drawn.flatMap((card) => {
        const at = `${where}, ${card.id} at ${Math.round(card.width)} px`;
        const cost = costOf(card.id);
        if (card.boards.map((board) => board.resource).join(' ') !== cost.join(' ')) return [`${at}: cost boards for "${card.boards.map((board) => board.resource).join(', ')}", where the cost is "${cost.join(', ')}"`];
        const want = costBoards(card.type === 'critter' ? 'critter' : 'construction', cost);
        return card.boards.flatMap((board, turn) => {
          const found = (['left', 'right', 'top', 'bottom'] as const)
            .filter((edge) => Math.abs(board[edge] - want[turn]![edge]) > 0.002)
            .map((edge) => `${at}: the cost board ${turn + 1} of ${cost.length} (${board.resource}), ${edge}: ${board[edge].toFixed(4)} of the card's width, held at ${want[turn]![edge].toFixed(4)}`);
          const gap = turn === 0 ? null : (board.top - card.boards[turn - 1]!.bottom) * card.width;
          const second = turn === 0 ? null : (card.boards[1]!.top - card.boards[0]!.bottom) * card.width;
          if (gap !== null && Math.abs(gap - second!) > 0.1) found.push(`${at}: above the cost board ${turn + 1} lie ${gap.toFixed(2)} px, and ${second!.toFixed(2)} px above the second: the gaps are not one length`);
          return found;
        });
      });
    const three = printedCards.find((card) => card.type === 'construction' && costOf(card.id).length === 3);
    const critter = printedCards.find((card) => card.type === 'critter' && costOf(card.id).length === 1);
    expect([three, critter].map((card) => card !== undefined), 'a construction with three cost boards and a critter with one, among the printed cards').toEqual([true, true]);
    const found: string[] = [];
    for (const code of others) {
      const where = `"${code}" (${languageDir(game, code)})`;
      await openIn(page, code, 'game=everdell&box=base&kind=construction');
      await expect(page.locator('.kit-grid figure.ec:not(.ft) .ec-plank').first()).toBeVisible();
      const listed = (await read('.kit-grid')).filter((card) => card.boards.length > 1);
      expect(listed.length, `${where}: a construction with more than one cost board is in the page of the list`).toBeGreaterThan(0);
      found.push(...faults(listed, `${where}, in the list`));
      for (const card of [three!, critter!]) {
        await openEntryIn(page, code, card.id);
        const opened = await read('dialog.kit-dialog');
        expect(opened.map((one) => one.id), `${where}: the opened card`).toEqual([card.id]);
        found.push(...faults(opened, `${where}, opened`));
      }
    }
    expect(found).toEqual([]);
  });

  test('on a first visit the controls a second language brings are hit at their middle beside the site\'s own: the choice of languages, the buttons of the line, the round button, the games, "Reset" and the mark of the note with its buttons', async ({ page }, testInfo) => {
    // A browser that has kept nothing and asks for a language of the site: the plain address is given
    // the list of a first visit, and the kit's line says which language is shown or offered. The site
    // asks no question about Google Analytics, so this is all a first visit has above the list.
    const own = page.viewportSize()!;
    const sizes = testInfo.project.name === 'desktop' ? [own, { width: 1000, height: own.height }] : [own];
    for (const code of others) {
      await asks(page, [code, first]);
      for (const size of sizes) {
        const where = `${code}, ${size.width} px`;
        await page.setViewportSize(size);
        await page.goto(basePath);
        await expect(page.locator('.kit-card').first()).toBeVisible();
        expect(await page.evaluate((key) => localStorage.getItem(key), KEPT), `${where}: nothing is kept for a language`).toBeNull();
        const line = page.locator('[data-first-visit]');
        await expect(line, where).toBeVisible();
        for (const control of ['.kit-language', '[data-first-visit] button', '.es-info__button', '.es-switch__game', '.es-reset__button', '.kit-theme__choice', '[data-missing] summary']) {
          const hit = await missedAtTheMiddle(page, control);
          expect(hit.tried, `${where}: ${control}`).toBeGreaterThan(0);
          expect(hit.missed, `${where}: ${control}`).toEqual([]);
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${where}: the page is wider than the window`).toBeLessThanOrEqual(0);
        // An entry with a text the note names: the mark under it, and the buttons of its panel once it is open.
        const texts = cardTranslations(code) as Record<string, { name?: string; $from?: Record<string, string> }>;
        const noted = cards.find((card) => card.game === 'duo' && Object.values(texts[card.id]?.$from ?? {}).some((from) => !(game.note?.printed ?? []).includes(from)))!;
        expect(noted, 'an entry with a text that is not the printed edition\'s').toBeDefined();
        const details = await openEntryIn(page, code, noted.id);
        const mark = details.locator('.kit-note__button');
        expect(await mark.count(), where).toBe(1);
        expect((await missedAtTheMiddle(page, 'dialog.kit-dialog .kit-note__button')).missed, `${where}: the mark of the note`).toEqual([]);
        await mark.click();
        await expect(details.locator('.kit-note__panel'), where).toBeVisible();
        const buttons = await missedAtTheMiddle(page, 'dialog.kit-dialog .kit-note__action');
        expect(buttons.tried, where).toBeGreaterThan(1);
        expect(buttons.missed, `${where}: the buttons of the note`).toEqual([]);
        expect(await page.evaluate((key) => localStorage.getItem(key), KEPT), `${where}: nothing is kept for a language`).toBeNull();
      }
    }
  });
});
