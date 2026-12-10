/**
 * What the count without cookies is told of what is used, as this site meets it (`count.uses` in
 * src/game/config.ts; docs/KIT.md, "count what is used").
 *
 * The kit's own spec walks the kit's controls and screens (e2e/count.spec.ts). This site has controls
 * of its own beside them, and each tells the count through the same door (src/game/tell.ts): the
 * games, "Reset", "works with", the note on what is missing, the round button, the links in an
 * entry's details, the marks that lead to the credits, and the links that lead away. Here each is
 * pressed and its name is read from what a stand-in for the counter was sent, on the build shown
 * under its published address (`published`, the kit's fixture): neither host is asked.
 *
 * And the rules, each with a control that makes the stand-in speak: no word that was typed, no
 * address and nothing the browser keeps is in a request; a request has the fields `p`, `e` and `b`
 * and the visit `r`, and no other; no cookie is sent or kept; what an address sets, or what the
 * browser has kept, tells nothing; no name goes twice in a page load, none before the page was seen
 * and none from a build on this machine; and two browsers that do the same send the same.
 *
 * What a test expects comes from the config through the kit's fixtures (`usesFor`: the names a call
 * of the door comes to), so the same tests hold in a site whose `count` line hands no list, or is
 * out: there a control tells nothing, and nothing is sent.
 */
import type { Browser, Locator, Page, TestInfo } from '@playwright/test';
import { ANALYTICS, basePath, cardPath, countAt, countsUses, cutOff, everyUse, expect, game, isUse, keptInBrowser, publishedHome, showBuildAt, standInForCounter, used, usesFor, type Counted } from './fixtures.ts';
import { keepAtHome, test, text } from './home.ts';

const VISITS = countAt.visits;
const VIEWS = countAt.views;
const LIVE = game.site.origin;
const FOLDER = basePath.split('/')[1] ?? '';
/** A word that no entry holds and no name of the list: it stands wherever a visitor's own words can stand. */
const WORD = 'zzownwordzz';
/** The names the site's own controls tell (`USES.own` in the config): none in a site that hands the count no list. */
const OWN: readonly string[] = countsUses ? ((game.count?.uses as { own?: readonly string[] } | undefined)?.own ?? []) : [];

/** What a page load tells with no press: the screen that is drawn and the language. */
const drawn = (kind: 'list' | 'credits' | 'notfound' = 'list'): string[] => [...usesFor(`view-${kind}`), ...usesFor('language-shown', game.languages[0]!)];
const drawnEntry = (id: string): string[] => [...usesFor('view-card', id), ...usesFor('language-shown', game.languages[0]!)];
/** The visit and the page view of a page load, as the browser of the tests sends them (`b=153`). */
const loadOf = (kind: 'list' | 'card' | 'credits' | 'notfound', from?: string): string[] =>
  VISITS === '' ? [] : [`POST ${VISITS}?${new URLSearchParams(from === undefined ? { p: '/', b: '153' } : { p: '/', r: from, b: '153' })}`, ...(VIEWS === '' ? [] : [`POST ${VIEWS}?p=${FOLDER}-view-${kind}&e=true&b=153`])];

const frames = (page: Page) => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
const sentAs = ({ method, url }: Counted): string => `${method} ${url}`;
/** Everything a request tells, as one text: its query as sent and as read, its headers and its body. */
const wholeOf = ({ url, headers, body }: Counted): string => {
  const query = url.slice(url.indexOf('?') + 1);
  return [query, decodeURIComponent(query), JSON.stringify(headers), body ?? ''].join('\n');
};

/**
 * Every request the counter was sent is one of three, each with its fields and no other: the visit
 * (`p=/`, and `r` where a page is named that the visitor came from), a page view at the second
 * address (this site's name with one of the four kinds of page), or a name of the site's list at
 * the first, bare. None has a body, a cookie or a `Referer` header.
 */
function expectEveryRequest(counted: readonly Counted[]): void {
  for (const request of counted) {
    const { fields } = request;
    expect([request.method, request.body, request.headers.cookie, request.headers.referer], `${request.url}: its method, body, cookie and Referer header`).toEqual(['POST', null, undefined, undefined]);
    expect(fields.b, `${request.url}: the mark of an automated browser`).toBe('153');
    if (isUse(request)) {
      expect(Object.keys(fields).sort().join(), request.url).toBe('b,e,p');
      expect(everyUse, `${request.url}: a name of the site's list`).toContain(fields.p);
      expect(request.url).toBe(`${VISITS}?p=${fields.p}&e=true&b=153`);
    } else if (request.address === VISITS) {
      expect(Object.keys(fields).sort().join(), request.url).toMatch(/^b,p(,r)?$/);
      expect(fields.p, request.url).toBe('/');
    } else {
      expect(request.address, request.url).toBe(VIEWS);
      expect(Object.keys(fields).sort().join(), request.url).toBe('b,e,p');
      expect([fields.p, fields.e], request.url).toEqual([expect.stringMatching(new RegExp(`^${FOLDER}-view-(list|card|credits|notfound)$`)), 'true']);
    }
  }
}

/**
 * A walk through page loads: after each use the page's next second and a half is run, and the
 * counter has the names expected so far of this page load and no other. At the end of a page load
 * no name went twice.
 */
function walkOf(page: Page, counted: readonly Counted[]) {
  let from = 0;
  let loads = 0;
  const expected = new Set<string>();
  const everyTold = new Set<string>();
  const names = () => used(counted.slice(from));
  const told = async (add: readonly string[], what: string): Promise<void> => {
    for (const name of add) expected.add(name);
    await page.clock.runFor(1500);
    await frames(page);
    await expect.poll(() => [...names()].sort(), { message: `the names of use after ${what}` }).toEqual([...expected].sort());
  };
  const left = async (): Promise<void> => {
    await page.clock.runFor(10_000);
    await frames(page);
    const sent = names();
    expect(new Set(sent).size, `no name twice in one page load: ${sent.join(' ')}`).toBe(sent.length);
    expect([...sent].sort(), 'the names of use of this page load, ten seconds on').toEqual([...expected].sort());
    for (const name of sent) everyTold.add(name);
  };
  const arrive = async (address: string, shown: string, tells: readonly string[]): Promise<void> => {
    if (loads > 0) await left();
    loads += 1;
    from = counted.length;
    expected.clear();
    await page.goto(address);
    await expect(page.locator(shown).first()).toBeVisible();
    await told(tells, `a page load of ${address}`);
  };
  return { told, left, arrive, everyTold, names };
}

/** A link that leads to another host is pressed and not followed: the press is what is counted. A link of the site's own goes on as it does. */
const stay = (page: Page) =>
  page.evaluate(() => {
    document.addEventListener(
      'click',
      (event) => {
        const link = event.target instanceof Element ? event.target.closest('a[href]') : null;
        if (link instanceof HTMLAnchorElement && new URL(link.href).origin !== location.origin) event.preventDefault();
      },
      true,
    );
  });

/** The one element a walk presses: a locator that finds another number of them is a wrong one. */
async function only(locator: Locator, what: string): Promise<Locator> {
  await expect(locator, what).toHaveCount(1);
  return locator;
}

const tile = (page: Page, id: string) => page.locator(`.es-switch__game[data-game="${id}"]`);
const dialog = (page: Page) => page.locator('dialog.kit-dialog');
const search = (page: Page) => page.locator('#kit-search');

test.use({ published: true });

test.beforeEach(async ({ page }) => {
  // The page's timers are Playwright's, so a test can run them ahead and see what would be sent later.
  await page.clock.install();
});

test.describe('what the count is told of what is used on this site', () => {
  test('each control of the site\'s own tells its name, once for a page load: the games, "Reset", "works with", the note on what is missing, the round button, the marks that lead to the credits, the links of an entry\'s details and the links that lead away', async ({ page, watch }) => {
    test.setTimeout(180_000);
    const walk = walkOf(page, watch.counted);
    const { told } = walk;

    // ---- A first visit: the list of Everdell's base game, which the site gives the plain address.
    await walk.arrive(publishedHome, '.kit-grid__item', drawn());
    await expect(page).toHaveURL(`${publishedHome}?game=everdell&box=base`);
    // "Reset" on the list it leads to does nothing, and tells nothing. (The button says that it is
    // of no use there, `aria-disabled`, and Playwright waits on such a button unless it is told not to.)
    await (await only(page.locator('[data-reset]'), '"Reset"')).click({ force: true });
    await told([], '"Reset" on the list it leads to');

    // The games: each by the filter's name and its own; a game pressed again tells nothing new.
    for (const id of ['duo', 'emerland', 'duo', 'everdell']) {
      await (await only(tile(page, id), `the game "${id}"`)).click();
      await expect(page).toHaveURL(`${publishedHome}?game=${id}`);
      await told(usesFor('filter-game', id), `the game "${id}"`);
    }

    // "Works with": the filter's name, and nothing of what was picked. The name has gone once here,
    // so nothing more can follow in this page load; that setting the picker back and the way back
    // tell nothing by themselves is held where an address sets the filter (the test of what an
    // address sets, below).
    const picker = await only(page.locator('.es-with select'), 'the picker of "works with"');
    await picker.selectOption('base-farm');
    await expect(page).toHaveURL(`${publishedHome}?game=everdell&with=base-farm`);
    await told(usesFor('filter-with'), '"works with" set to a card');
    await (await only(page.locator('.es-with__showing a'), 'the way back from "works with"')).click();
    await expect(page).toHaveURL(`${publishedHome}?game=everdell`);
    await picker.selectOption('colour-production');
    await picker.selectOption('');
    await told([], '"works with" set back, and set and set back again');

    // "Reset" clears every filter, as the kit's "Clear all" does, and is counted by that name.
    await page.locator('[data-reset]').click();
    await expect(page).toHaveURL(`${publishedHome}?game=everdell&box=base`);
    await told(usesFor('filter-reset'), '"Reset"');

    // The note on what is missing: opened by a press, closed, and opened again by the keyboard.
    const note = await only(page.locator('details[data-missing]'), 'the note on what is missing');
    const summary = note.locator('summary');
    await summary.click();
    await expect(note).toHaveAttribute('open', '');
    await told(usesFor('missing-opened'), 'the note on what is missing opened');
    await summary.click();
    await expect(note).not.toHaveAttribute('open', '');
    await summary.focus();
    await page.keyboard.press('Enter');
    await expect(note).toHaveAttribute('open', '');
    await told([], 'the note closed, and opened again with the keyboard');

    // The round button: opened, closed with Esc, opened again.
    const info = await only(page.locator('[data-info] .es-info__button'), 'the round button');
    await info.click();
    await expect(page.locator('[data-info-about]')).toBeVisible();
    await told(usesFor('info-opened'), 'the round button opened');
    await page.keyboard.press('Escape');
    await expect(page.locator('[data-info-about]')).toBeHidden();
    await info.click();
    await page.keyboard.press('Escape');
    await told([], 'the round button closed, opened and closed again');

    // The links that lead away, pressed and not followed: "say so" in the footer's line for the
    // publisher, and a page of a rulebook under the list.
    await stay(page);
    const saySo = await only(page.locator('.kit-footer [data-foot="take-down"] a'), '"say so"');
    await expect(saySo).toHaveText('say so');
    await saySo.click();
    await told(usesFor('link-say-so'), '"say so"');
    await page.locator('[data-about] a[data-document]').first().click();
    await told(usesFor('link-rulebook'), 'a page of a rulebook under the list');
    await page.locator('[data-about] a[data-document]').last().click();
    await told([], 'another rulebook');

    // The note's link to the list of the publisher's documents: its own name, and the credits drawn.
    await (await only(page.locator('[data-documents-link]'), 'the link to the list of documents')).click();
    await expect(page.locator('[data-credits]')).toBeVisible();
    await expect(page).toHaveURL(`${publishedHome}credits/#documents`);
    await told([...usesFor('credits-documents'), ...usesFor('view-credits')], 'the link from the note to the list of documents');
    await stay(page);
    await page.locator('[data-documents-address]').first().click();
    await told(usesFor('link-document'), 'the address of a document on the credits');
    await page.locator('[data-players-list] a').first().click();
    await told(usesFor('link-players-list'), 'a card list made by players on the credits');
    await expect(page).toHaveURL(`${publishedHome}credits/#documents`);

    // ---- A list with a value from players' card lists: the line under it leads to the credits.
    await walk.arrive(`${publishedHome}?game=everdell&box=newleaf`, '.kit-grid__item', drawn());
    await (await only(page.locator('[data-players-starred] a'), 'the line under the list')).click();
    await expect(page.locator('[data-credits]')).toBeVisible();
    await told([...usesFor('credits-players'), ...usesFor('view-credits')], 'the line under a list that leads to the players\' card lists');

    // ---- An entry of the base game by its own address: the links under it.
    await walk.arrive(`${LIVE}${cardPath('base:ruins')}`, 'dialog.kit-dialog', drawnEntry('base:ruins'));
    await stay(page);
    await (await only(dialog(page).locator('a.ec-original'), '"Original card"')).click();
    await told(usesFor('link-card-page'), '"Original card"');
    await (await only(dialog(page).locator('[data-source] a'), 'the source of the entry')).click();
    await told(usesFor('link-card-source'), 'the source under an entry');
    // A link to another entry: the link's name, and the entry that is then drawn, by its id.
    await (await only(dialog(page).locator('[data-link="base-farm"]'), 'the link to the Farm')).click();
    await expect(dialog(page)).toHaveAttribute('data-card-id', 'base:farm');
    await told([...usesFor('card-related'), ...usesFor('view-card', 'base:farm')], 'a link to another entry');
    // The list of everything that works with the entry: the link's name, the filter's, and the list drawn.
    await (await only(dialog(page).locator('[data-link-all]'), 'the link to all that works with the Farm')).click();
    await expect(dialog(page)).toHaveCount(0);
    await expect(page).toHaveURL(`${publishedHome}?game=everdell&with=base-farm`);
    await told([...usesFor('card-with-list'), ...usesFor('filter-with'), ...usesFor('view-list')], 'the link to the list of what works with an entry');

    // ---- The same entry again: a link to a kind is a list of what works with that kind.
    await walk.arrive(`${LIVE}${cardPath('base:ruins')}`, 'dialog.kit-dialog', drawnEntry('base:ruins'));
    await (await only(dialog(page).locator('[data-link="kind-construction"]'), 'the link to the constructions')).click();
    await expect(dialog(page)).toHaveCount(0);
    await expect(page).toHaveURL(`${publishedHome}?game=everdell&with=kind-construction`);
    await told([...usesFor('card-with-list'), ...usesFor('filter-with'), ...usesFor('view-list')], 'the link to the list of what works with a kind');

    // ---- An entry beyond the base game with values from players' card lists: the mark leads to the credits.
    await walk.arrive(`${LIVE}${cardPath('newleaf:baker')}`, 'dialog.kit-dialog', drawnEntry('newleaf:baker'));
    await (await only(dialog(page).locator('[data-players-link]'), 'the mark under an opened entry')).click();
    await expect(page.locator('[data-credits]')).toBeVisible();
    await told([...usesFor('credits-players'), ...usesFor('view-credits')], 'the mark under an opened entry');
    await walk.left();

    // Every name of the site's own controls was told by its control, and each request is a visit, a
    // page view or a name of the list, with its fields and no other.
    expect(OWN.filter((name) => !walk.everyTold.has(name)), 'the names of the site\'s own controls that no control told').toEqual([]);
    expectEveryRequest(watch.counted);
    expect(watch.counted.filter((request) => !isUse(request)).map(sentAs).sort(), 'one visit and one page view for each page load').toEqual(
      [...loadOf('list'), ...loadOf('list'), ...loadOf('card'), ...loadOf('card'), ...loadOf('card')].sort(),
    );
    if (!countsUses) expect(used(watch.counted), 'a site that hands the count no list tells no name').toEqual([]);
  });

  test('no word that was typed is in a request: a search is told by what it came to, a space alone is no kind of search, and a box emptied by the keys tells nothing', async ({ page, watch }) => {
    const walk = walkOf(page, watch.counted);
    const { told } = walk;
    watch.allow(new RegExp(WORD));
    // The words of the test are in no name of the list: a request that held one would hold what was typed.
    const finds = 'berries';
    for (const word of [WORD, finds]) expect(everyUse.filter((name) => name.includes(word)), `"${word}" in a name of the list`).toEqual([]);

    await walk.arrive(`${publishedHome}?game=everdell,duo,emerland`, '.kit-grid__item', drawn());
    // A space alone: nothing was looked for. No kind of search follows it.
    await search(page).press('Space');
    await expect(search(page)).toHaveValue(' ');
    await page.clock.runFor(1500);
    await frames(page);
    expect(walk.names().filter((name) => name.startsWith('search-typed-') || name === 'list-empty'), 'what a space alone came to').toEqual([]);
    await search(page).fill('');
    // A word that finds entries, typed letter by letter, and a word that finds none.
    await search(page).pressSequentially(finds);
    await expect(page).toHaveURL(new RegExp(`[?&]find=${finds}(&|$)`));
    await expect(page.locator('.kit-grid__item').first()).toBeVisible();
    await told(usesFor('search-typed', 'text'), 'a search that finds entries');
    await search(page).fill(WORD);
    await expect(page.locator('[data-empty]')).toBeVisible();
    await told([...usesFor('search-typed', 'nothing'), ...usesFor('list-empty')], 'a search that finds none');

    // A search that an address brought, emptied by the keys with nothing typed in this page load:
    // no typed search, and no name of the button that empties the box. Then a letter: a typed search.
    await walk.arrive(`${publishedHome}?find=${finds}&game=everdell,duo,emerland`, '.kit-grid__item', drawn());
    await expect(search(page)).toHaveValue(finds);
    await search(page).press('ControlOrMeta+a');
    await search(page).press('Delete');
    await expect(search(page)).toHaveValue('');
    await expect(page).toHaveURL(`${publishedHome}?game=everdell,duo,emerland`);
    await told([], 'a box emptied by the keys');
    await search(page).pressSequentially('b');
    await told(usesFor('search-typed', 'text'), 'the control: a letter typed after it');

    // A search that an address brought and that finds nothing is an empty list, and no typed search.
    await walk.arrive(`${publishedHome}?find=${WORD}&game=everdell,duo,emerland`, '[data-empty]', [...drawn(), ...usesFor('list-empty')]);
    await walk.left();

    expectEveryRequest(watch.counted);
    for (const request of watch.counted) {
      expect(wholeOf(request), `${request.url}: a word that was typed, or that an address held`).not.toContain(WORD);
      expect(wholeOf(request), `${request.url}: a word that was typed, or that an address held`).not.toContain(finds);
      expect(request.url, `${request.url}: a space that was typed`).not.toMatch(/%20|\+|\s/);
    }
    // The control: the stand-in was sent the names of this walk, so a word in one would have been seen.
    if (countsUses) expect(used(watch.counted)).toEqual(expect.arrayContaining(['search-typed', 'search-typed-text', 'search-typed-nothing', 'list-empty']));
  });

  test('what an address sets and what the browser has kept tell nothing: a game, a box, a kind, "works with", an order and a search are no use, neither is "works with" taken off again, and no address is in a request', async ({ page, watch }) => {
    const walk = walkOf(page, watch.counted);
    watch.allow(/404/);

    // An address that sets every part of a view: the screen it opens is told, and nothing of the view.
    await walk.arrive(`${publishedHome}?find=farm&game=everdell&box=base&kind=construction&with=base-farm&sort=points`, '.kit-grid__item', drawn());
    const picker = await only(page.locator('.es-with select'), 'the picker of "works with"');
    await expect(picker).toHaveValue('base-farm');

    // "Works with" taken off again is no use of the filter: the picker set back to its first choice
    // tells nothing, and neither does the way back under it. Each in a page load in which the
    // filter's name has not gone, because a name goes once for a page load: after it, nothing
    // would show a second one.
    await picker.selectOption('');
    await expect(page).not.toHaveURL(/[?&]with=/);
    await expect(page.locator('.kit-grid__item').first()).toBeVisible();
    await walk.told([], '"works with" set back to its first choice, after an address had set it');
    await walk.arrive(`${publishedHome}?game=everdell&with=base-farm`, '.kit-grid__item', drawn());
    await (await only(page.locator('.es-with__showing a'), 'the way back from "works with"')).click();
    await expect(page).toHaveURL(`${publishedHome}?game=everdell`);
    await walk.told([], 'the way back from "works with", after an address had set it');

    // What the browser kept from a visit before: an address without a game is given that game on
    // arrival, and that is no press.
    await page.evaluate((folder) => {
      localStorage.setItem(`kit:${folder}:game`, 'duo');
      localStorage.removeItem(`kit:${folder}:boxes`);
    }, basePath);
    await walk.arrive(publishedHome, '.kit-grid__item', drawn());
    await expect(page).toHaveURL(`${publishedHome}?game=duo`);

    // An address that is no page, and the address of an entry the site does not have: "not found",
    // and nothing of the address. Back and Forward between two lists tell nothing either.
    await walk.arrive(`${publishedHome}${WORD}/more-${WORD}/?find=${WORD}&game=${WORD}#${WORD}`, '[data-not-found]', drawn('notfound'));
    await walk.arrive(`${publishedHome}card/${WORD}/?with=${WORD}`, '[data-not-found]', drawn('notfound'));
    await walk.arrive(`${publishedHome}?game=emerland`, '.kit-grid__item', drawn());
    await tile(page, 'everdell').click();
    await expect(page).toHaveURL(`${publishedHome}?game=everdell`);
    await walk.told(usesFor('filter-game', 'everdell'), 'the control: a game that was pressed');
    await page.goBack();
    await expect(page).toHaveURL(`${publishedHome}?game=emerland`);
    await page.goForward();
    await expect(page).toHaveURL(`${publishedHome}?game=everdell`);
    await walk.told([], 'Back and Forward');
    await walk.left();

    expectEveryRequest(watch.counted);
    // Of everything those addresses held, a request has the kind of page and no more: no word of a
    // search, no game, box, kind, order or card, and nothing of an address that leads nowhere.
    const told = watch.counted.filter((request) => !request.url.endsWith('p=filter-game-everdell&e=true&b=153') && !request.url.endsWith('p=filter-game&e=true&b=153'));
    for (const request of told) expect(wholeOf(request), request.url).not.toMatch(new RegExp(`${WORD}|farm|everdell|duo|emerland|base|construction|points|box=|game=|kind=|sort=|with=|find=`));
    expect(watch.counted.filter((request) => !isUse(request)).map(sentAs).sort(), 'one visit and one page view for each page load').toEqual(
      [...loadOf('list'), ...loadOf('list'), ...loadOf('list'), ...loadOf('notfound'), ...loadOf('card'), ...loadOf('list')].sort(),
    );
  });

  test('the names of use bring no cookie and keep nothing in the browser: every name in a storage is one the site keeps on a build that counts nothing', async ({ page, context, watch, baseURL }) => {
    /** The same uses on any build: a game, "works with", "Reset", the note, the round button, a search, an entry. */
    const use = async (home: string) => {
      await page.goto(home);
      await expect(page.locator('.kit-grid__item').first()).toBeVisible();
      await tile(page, 'duo').click();
      await tile(page, 'everdell').click();
      await page.locator('.es-with select').selectOption('base-farm');
      await page.locator('[data-reset]').click();
      await page.locator('details[data-missing] summary').click();
      await page.locator('[data-info] .es-info__button').click();
      await page.keyboard.press('Escape');
      await search(page).fill('farm');
      await page.locator('.kit-grid__item .kit-card__title a').first().click();
      await expect(dialog(page)).toBeVisible();
      await page.clock.runFor(10_000);
      await frames(page);
    };
    await use(publishedHome);
    const counting = await keptInBrowser(page);
    if (countsUses) expect(used(watch.counted), 'the control: the uses were told').toEqual(expect.arrayContaining(['filter-game-duo', 'filter-with', 'filter-reset', 'missing-opened', 'info-opened', 'search-typed', 'card-opened']));
    expectEveryRequest(watch.counted);
    // The stand-in's answer to every request offered a cookie: none was kept, and none was sent.
    expect(counting.cookies, 'the cookies the browser holds').toEqual([]);
    expect(counting.documentCookie).toBe('');
    // A reload sends the visit again: with a cookie kept, it would carry one.
    await page.reload();
    await expect(dialog(page)).toBeVisible();
    await page.clock.runFor(10_000);
    await frames(page);
    expectEveryRequest(watch.counted);
    expect((await context.cookies()).map((cookie) => cookie.name)).toEqual([]);

    // The same uses on this machine's address, where nothing is counted: the same names in the storage.
    const before = watch.counted.length;
    await use(`${baseURL}${basePath}`);
    const plain = await keptInBrowser(page);
    expect(watch.counted.length, 'a build on this machine sends nothing').toBe(before);
    expect(cutOff(context).counter, 'a build on this machine asks no counter').toEqual([]);
    expect(counting.localStorage.length, 'the site keeps the game and the theme').toBeGreaterThan(0);
    expect([counting.localStorage, counting.sessionStorage, counting.indexedDB], 'what the browser keeps for the page, with the count and without').toEqual([plain.localStorage, plain.sessionStorage, plain.indexedDB]);
  });

  test('a page that nobody sees tells nothing; once it is seen the visit goes first, then what was used meanwhile', async ({ page, watch }) => {
    await page.addInitScript(() => {
      let state = 'hidden';
      Object.defineProperty(Document.prototype, 'visibilityState', { get: () => state, configurable: true });
      (window as unknown as { becomes: (next: string) => void }).becomes = (next) => {
        state = next;
        document.dispatchEvent(new Event('visibilitychange'));
      };
    });
    await page.goto(publishedHome);
    await expect(page.locator('.kit-grid__item').first()).toBeVisible();
    await tile(page, 'duo').click();
    await page.locator('details[data-missing] summary').click();
    await page.clock.runFor(10_000);
    await frames(page);
    expect(watch.counted, 'what a page that is not seen sends').toEqual([]);

    await page.evaluate(() => (window as unknown as { becomes: (next: string) => void }).becomes('visible'));
    await page.clock.runFor(10_000);
    await frames(page);
    const expected = [...loadOf('list'), ...[...drawn(), ...usesFor('filter-game', 'duo'), ...usesFor('missing-opened')].map((name) => `POST ${VISITS}?p=${name}&e=true&b=153`)];
    await expect.poll(() => watch.counted.map(sentAs).sort(), { message: 'what the counter was sent once the page was seen' }).toEqual([...expected].sort());
    if (VISITS !== '') expect(sentAs(watch.counted[0]!), 'the visit goes first').toBe(loadOf('list')[0]);
    expectEveryRequest(watch.counted);
  });

  test('two browsers that do the same send the same, letter for letter: no request holds a mark of a visitor or of a visit', async ({ browser, baseURL }, testInfo) => {
    const first = await sameWalk(browser, testInfo, baseURL);
    const second = await sameWalk(browser, testInfo, baseURL);
    expect(first.length, 'the control: the walk was counted').toBeGreaterThan(VISITS === '' ? -1 : countsUses ? 8 : 1);
    expect(second, 'what the second browser sent').toEqual(first);
  });
});

/**
 * A browser of its own, shown the build as the published site with a stand-in for the counter: a
 * first visit, a game, the note, a search, an entry and a step. What the counter was sent, each
 * request as it was sent, in an order of their own.
 */
async function sameWalk(browser: Browser, testInfo: TestInfo, baseURL: string | undefined): Promise<string[]> {
  const context = await browser.newContext({ viewport: testInfo.project.use.viewport, serviceWorkers: 'block' });
  await context.route(ANALYTICS, (route) => route.abort());
  await keepAtHome(context, baseURL);
  await showBuildAt(context);
  const counted = await standInForCounter(context);
  const page = await context.newPage();
  await page.clock.install();
  await page.goto(publishedHome);
  await expect(page.locator('.kit-grid__item').first()).toBeVisible();
  await tile(page, 'emerland').click();
  await page.locator('details[data-missing] summary').click();
  await search(page).fill(text('value.game.emerland').slice(0, 3));
  await page.locator('.kit-grid__item .kit-card__title a').first().click();
  await expect(dialog(page)).toBeVisible();
  await dialog(page).locator('.kit-dialog__steps button').last().click();
  await page.clock.runFor(10_000);
  await frames(page);
  const sent = counted.map((request) => `${sentAs(request)} ${request.body ?? ''}`).sort();
  await context.close();
  return sent;
}
