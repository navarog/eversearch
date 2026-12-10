/**
 * The pictures that an AI model made for entries beyond Everdell's base game, in a browser, on the
 * production build.
 *
 * An entry whose name is on the list (data/ai.json) shows its picture on its sheet, with the words
 * that say a model made it: small beside the text in a list of one box (a low place), between the band
 * and the name in a list that can hold the base game's cards (a place with the printed card's height),
 * above the name in the opened entry. This spec holds, on both test screens:
 *   - in a list of each kind of place, card by card: the picture is loaded and whole inside its card,
 *     its words stand with it and are whole, the name and the text are neither covered nor pushed out
 *     of the card, no card needs more than its place gives, and an entry without a picture has none;
 *   - an entry that carries the name of a card of the base game, and Duo's Clocktower, shows no such
 *     picture and asks for none, in the list and opened;
 *   - the opened entry: the picture above the name, as wide as the sheet, with its credit line and
 *     the kit's line for a picture made by a model;
 *   - which file a view asks for: one that has the pixels the screen shows, and each of the three
 *     sizes by some view at one or at two device pixels a CSS pixel.
 * It is written for whatever the list holds and for both settings: with the setting off
 * (`AI_SHOWN` in src/game/shown.ts), or with no picture on the list, the same walks find no picture
 * on any card and no request for one from a list or an opened entry.
 *
 * test/ai.test.mjs holds the files, the list and the entries; src/game/shows.test.ts the rule.
 */
import { readFileSync } from 'node:fs';
import type { Locator, Page } from '@playwright/test';
import { AI_FILES, AI_ON } from '../src/game/ai-list.ts';
import { AI_ON_CARDS } from '../src/game/config.ts';
import { SHEET_HEIGHT } from '../src/game/place.ts';
import { ANALYTICS, basePath, cardById, cardPath, cards, expect, openGrid, resultCount } from './fixtures.ts';
import { keepAtHome, test, text } from './home.ts';

type Card = (typeof cards)[number];
const part = (id: string) => id.slice(id.indexOf(':') + 1);
/** The 48, and the entries that carry the name of one: by their id part, and by the record's line for a name in another spelling. */
const isBase = (card: Card) => card.game === 'everdell' && card.box === 'base' && (card.kind === 'critter' || card.kind === 'construction');
const baseParts = new Set(cards.filter(isBase).map((card) => part(card.id)));
const same = (JSON.parse(readFileSync(new URL('../data/prints.json', import.meta.url), 'utf8')) as { same: { entry: string; base: string }[] }).same;
const NAMED = cards.filter((card) => (['duo', 'emerland'].includes(card.game as string) && baseParts.has(part(card.id))) || same.some((line) => line.entry === card.id));
/** The picture an entry shows, by the list and the setting; undefined for every other entry. */
const pictureOf = (id: string): string | undefined => (AI_ON_CARDS ? AI_ON[id] : undefined);
const listed = cards.filter((card) => card.id in AI_ON);

/** The boxes of Everdell beyond the base game with an entry on the list, the one with the most first; with no picture on the list, one box all the same. */
const BOXES = (() => {
  const count = new Map<string, number>();
  for (const card of listed) if (card.game === 'everdell') count.set(card.box as string, (count.get(card.box as string) ?? 0) + 1);
  const boxes = [...count].sort((a, b) => b[1] - a[1]).map(([box]) => box);
  return boxes.length > 0 ? boxes : ['pearlbrook'];
})();
const BOX = BOXES[0]!;

const dialog = (page: Page) => page.locator('dialog.kit-dialog');
const item = (page: Page, id: string) => page.locator(`.kit-grid__item[data-card-id="${id}"]`);
/** The requests of a page for a file of the folder of these pictures, by their path. */
function askedOf(page: Page): string[] {
  const asked: string[] = [];
  page.on('request', (request) => {
    const { pathname } = new URL(request.url());
    if (pathname.startsWith(`${basePath}ai/`)) asked.push(pathname);
  });
  return asked;
}

interface Box {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
  readonly width: number;
  readonly height: number;
}
const inside = (inner: Box, outer: Box, slack = 0.75) => inner.left >= outer.left - slack && inner.right <= outer.right + slack && inner.top >= outer.top - slack && inner.bottom <= outer.bottom + slack;
const apart = (one: Box, other: Box, slack = 0.75) => one.right <= other.left + slack || other.right <= one.left + slack || one.bottom <= other.top + slack || other.bottom <= one.top + slack;

/** What a card with a picture measures: read in the page, once its picture is there. */
const measure = (within: Locator) =>
  within.evaluate(async (root) => {
    const box = (element: Element | null) => {
      if (!element) return null;
      const rect = element.getBoundingClientRect();
      return { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom, width: rect.width, height: rect.height };
    };
    const card = root.querySelector<HTMLElement>('.kit-card')!;
    const figure = card.querySelector<HTMLElement>('figure.es-pic')!;
    const image = figure.querySelector('img')!;
    const caption = figure.querySelector('figcaption')!;
    // The picture is asked for when it comes near the screen: here it is waited for.
    if (!image.complete) await new Promise((done) => image.addEventListener('load', done, { once: true }));
    await image.decode().catch(() => undefined);
    const words = document.createRange();
    words.selectNodeContents(caption);
    const style = getComputedStyle(image);
    const said = getComputedStyle(caption);
    const title = card.querySelector<HTMLElement>('.kit-card__title')!;
    const sheetText = card.querySelector<HTMLElement>('.kit-card__text');
    return {
      figures: card.querySelectorAll('figure.es-pic').length,
      pic: figure.dataset.pic,
      place: figure.dataset.place,
      asked: new URL(image.currentSrc).pathname,
      natural: [image.naturalWidth, image.naturalHeight],
      alt: image.alt,
      fit: style.objectFit,
      caption: caption.textContent ?? '',
      // The words are whole: no letter of the line is cut off by the line's own box.
      captionCut: caption.scrollWidth - caption.clientWidth,
      captionSize: Number.parseFloat(said.fontSize),
      captionShown: said.visibility === 'visible' && said.display !== 'none' && Number(said.opacity) === 1,
      // What a card holds against the room inside its frame, as the kit's test of the height reads it.
      over: card.scrollHeight - card.clientHeight,
      pixels: devicePixelRatio,
      boxes: { card: box(card)!, figure: box(figure)!, image: box(image)!, caption: box(caption)!, words: box(words as unknown as Element)!, band: box(card.querySelector('.kit-card__band'))!, title: box(title)!, name: box(title.firstElementChild ?? title)!, text: box(sheetText), foot: box(card.querySelector('.kit-card__foot')) },
      nameLine: Number.parseFloat(getComputedStyle(title).lineHeight),
      textLine: sheetText ? Number.parseFloat(getComputedStyle(sheetText).lineHeight) : 0,
    };
  });
type Measured = Awaited<ReturnType<typeof measure>>;

/** What holds for a picture a model made wherever it stands: the file, the words, and that it is whole inside its card. Returns the width of the file that was asked for. */
function holdPicture(seen: Measured, id: string, where: string, place: 'low' | 'tall' | 'opened'): number {
  const picture = AI_ON[id]!;
  const files = AI_FILES[picture]!;
  const at = `${where}: ${cardById(id).name} (${id})`;
  expect(seen.figures, `${at}: one picture`).toBe(1);
  expect([seen.pic, seen.place], at).toEqual(['ai', place]);
  // The file is one of the picture's own, by the name of its card and its width, and it is there.
  // (What a browser says of a picture's size is the size it is laid out for, where the page names several files: the file is told by its address.)
  const widths = files.map(([width]) => width);
  const file = new RegExp(`^${basePath}ai/${picture}-(\\d+)\\.webp$`).exec(seen.asked);
  expect(file, `${at}: asked for ${seen.asked}`).not.toBeNull();
  const fileWidth = Number(file![1]);
  expect(widths, `${at}: the width of the file that was asked for`).toContain(fileWidth);
  expect(Math.min(...seen.natural), `${at}: the picture is there`).toBeGreaterThan(0);
  // It has the pixels the screen shows, where the picture has a file that wide; and it is not a file
  // two sizes wider than that needs.
  const needed = seen.boxes.image.width * seen.pixels;
  const enough = widths.find((width) => width >= needed - 1) ?? widths.at(-1)!;
  expect(fileWidth, `${at}: ${Math.round(needed)} px across are shown`).toBeGreaterThanOrEqual(enough);
  expect(widths.indexOf(fileWidth) - widths.indexOf(enough), `${at}: a file two sizes wider than the ${Math.round(needed)} px shown`).toBeLessThanOrEqual(1);
  // A screen reader is told what it is, and nothing of what it shows.
  expect(seen.alt, at).toBe(text('es.ai.alt'));
  // Whole: as wide for its height as the file, or set whole into a box of another shape; never filled and cut.
  const shape = seen.boxes.image.width / seen.boxes.image.height / (seen.natural[0]! / seen.natural[1]!);
  if (seen.fit !== 'contain') expect(Math.abs(shape - 1), `${at}: the picture's shape on the page against its file's`).toBeLessThan(0.02);
  expect(['fill', 'contain'], `${at}: object-fit`).toContain(seen.fit);
  expect(inside(seen.boxes.image, seen.boxes.card), `${at}: the picture inside its card`).toBe(true);
  expect(inside(seen.boxes.image, seen.boxes.figure), `${at}: the picture inside its figure`).toBe(true);
  expect(Math.min(seen.boxes.image.width, seen.boxes.image.height), `${at}: the picture's smaller side`).toBeGreaterThanOrEqual(place === 'low' ? 80 : 120);
  // The words that say a model made it stand with it: under it, whole, in the card, at a size that reads.
  expect(seen.caption, at).toBe(place === 'low' ? text('es.ai.mark') : place === 'tall' ? text('es.ai.credit') : `${text('es.ai.credit')}${text('es.gap')}${text('card.picture.model')}`);
  expect(seen.caption, at).toMatch(/AI/);
  expect(seen.captionShown, `${at}: the words are shown`).toBe(true);
  expect(seen.captionCut, `${at}: the words are cut by ${seen.captionCut} px`).toBeLessThanOrEqual(0);
  expect(seen.captionSize, `${at}: the size of the words`).toBeGreaterThanOrEqual(11);
  expect(inside(seen.boxes.words, seen.boxes.card), `${at}: the words inside the card`).toBe(true);
  expect(inside(seen.boxes.words, seen.boxes.caption, 1.5), `${at}: the words inside their line`).toBe(true);
  expect(seen.boxes.words.top, `${at}: the words under the picture`).toBeGreaterThanOrEqual(seen.boxes.image.bottom - 0.75);
  expect(seen.boxes.words.top - seen.boxes.image.bottom, `${at}: the words right under the picture`).toBeLessThanOrEqual(12);
  // The name and the text: in the card, and neither under the picture nor under its words.
  expect(inside(seen.boxes.name, seen.boxes.card), `${at}: the name inside the card`).toBe(true);
  expect(apart(seen.boxes.name, seen.boxes.image) && apart(seen.boxes.name, seen.boxes.words), `${at}: the name clear of the picture and its words`).toBe(true);
  expect(apart(seen.boxes.band, seen.boxes.image), `${at}: the band clear of the picture`).toBe(true);
  if (seen.boxes.text) {
    expect(inside(seen.boxes.text, seen.boxes.card), `${at}: the text inside the card`).toBe(true);
    expect(apart(seen.boxes.text, seen.boxes.image) && apart(seen.boxes.text, seen.boxes.words), `${at}: the text clear of the picture and its words`).toBe(true);
  }
  return fileWidth;
}

/**
 * Walks a list from its first card to its last and looks at every card once, each when it is in the
 * page: only the rows near the screen are. Returns the ids it saw.
 */
async function walk(page: Page, where: string, place: 'low' | 'tall'): Promise<string[]> {
  const seen: string[] = [];
  const heights = new Set<number>();
  const frames = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  const total = await resultCount(page);
  for (let steps = 0; steps < total * 3 + 50; steps += 1) {
    const here = await page.locator('.kit-grid__item').evaluateAll((items) =>
      items.map((one) => {
        const card = one.querySelector<HTMLElement>('.kit-card');
        return {
          id: (one as HTMLElement).dataset.cardId ?? '',
          height: Math.round(one.getBoundingClientRect().height),
          over: card ? card.scrollHeight - card.clientHeight : 0,
          figures: one.querySelectorAll('figure.es-pic').length,
          framed: card?.dataset.tone === 'frame',
          // Every file a picture of the card names: the one it shows and, before it has chosen one, each of its sizes.
          pictures: [...one.querySelectorAll<HTMLImageElement>('img:not(.kit-icon)')].flatMap((image) => {
            const named = [image.currentSrc, image.getAttribute('src') ?? '', ...(image.getAttribute('srcset') ?? '').split(',').map((size) => size.trim().split(/\s+/)[0] ?? '')];
            return [...new Set(named.filter((address) => address !== '').map((address) => new URL(address, location.href).pathname))];
          }),
        };
      }),
    );
    const unseen = here.filter((one) => !seen.includes(one.id));
    if (unseen.length === 0) {
      const moved = await page.evaluate(() => {
        const before = window.scrollY;
        window.scrollBy(0, Math.round(window.innerHeight * 0.8));
        return window.scrollY - before;
      });
      await frames();
      if (moved <= 0) break;
      continue;
    }
    // The cards without a picture of this kind, as they stand: none has one, and a card of words has no
    // picture at all. An entry with a base card's name is words while no print of its own and no check is on record.
    for (const one of unseen.filter((card) => pictureOf(card.id) === undefined)) {
      seen.push(one.id);
      heights.add(one.height);
      const at = `${where}: ${cardById(one.id).name} (${one.id})`;
      expect(one.over, `${at}: the card holds ${one.over} px more than its place gives`).toBeLessThanOrEqual(0);
      expect(one.figures, `${at}: a picture on a sheet`).toBe(0);
      if (!one.framed) expect(one.pictures, `${at}: a card of words`).toEqual([]);
      expect(one.pictures.filter((path) => path.startsWith(`${basePath}ai/`)), at).toEqual([]);
    }
    // A card with a picture, one at a time: it is brought onto the screen, and the page may then hold other rows.
    const next = unseen.find((card) => pictureOf(card.id) !== undefined);
    if (!next) continue;
    seen.push(next.id);
    const at = `${where}: ${cardById(next.id).name} (${next.id})`;
    heights.add(next.height);
    const one = item(page, next.id);
    await one.scrollIntoViewIfNeeded();
    await frames();
    const measured = await measure(one);
    holdPicture(measured, next.id, where, place);
    expect(measured.over, `${at}: the card holds ${measured.over} px more than its place gives`).toBeLessThanOrEqual(0);
    // The name keeps to its one line, and the text has its lines: beside the picture in a low place, under the name in a tall one.
    expect(measured.boxes.title.height, `${at}: the name on one line`).toBeLessThanOrEqual(measured.nameLine * 1.5);
    if (measured.boxes.text) {
      expect(measured.boxes.text.width, `${at}: the width of the text`).toBeGreaterThanOrEqual(150);
      expect(measured.boxes.text.height, `${at}: the text has a line at the least`).toBeGreaterThanOrEqual(measured.textLine - 1);
      if (place === 'low') expect(measured.boxes.text.right, `${at}: the text beside the picture`).toBeLessThanOrEqual(measured.boxes.image.left + 0.75);
      else expect(measured.boxes.text.top, `${at}: the text under the picture`).toBeGreaterThanOrEqual(measured.boxes.words.bottom - 0.75);
    }
    if (place === 'tall') expect(measured.boxes.name.top, `${at}: the name under the picture and its words`).toBeGreaterThanOrEqual(measured.boxes.words.bottom - 0.75);
    else expect(measured.boxes.name.bottom, `${at}: the name above the picture`).toBeLessThanOrEqual(measured.boxes.image.top + 0.75);
    if (measured.boxes.foot) expect(apart(measured.boxes.foot, measured.boxes.image) && apart(measured.boxes.foot, measured.boxes.words), `${at}: the foot clear of the picture and its words`).toBe(true);
  }
  expect(seen.length, `${where}: every card of the list was looked at`).toBe(total);
  // The kit gives every card of a list one height: a card with a picture has the height of the others.
  expect([...heights], `${where}: one height for every card`).toHaveLength(1);
  if (place === 'low') expect([...heights][0], `${where}: the height of a low place`).toBe(SHEET_HEIGHT);
  else expect([...heights][0], `${where}: the height of a place for a printed card`).toBeGreaterThan(SHEET_HEIGHT + 150);
  return seen;
}

/** The files a walk may have asked for: those of the pictures of the entries it saw. */
function holdAsked(asked: readonly string[], seen: readonly string[], where: string): void {
  const may = new Set(seen.flatMap((id) => (pictureOf(id) === undefined ? [] : AI_FILES[pictureOf(id)!]!.map(([width]) => `${basePath}ai/${pictureOf(id)}-${width}.webp`))));
  expect(asked.filter((path) => !may.has(path)), `${where}: asked for a picture that no entry of the list shows`).toEqual([]);
  const pictured = seen.filter((id) => pictureOf(id) !== undefined);
  // Each picture was asked for once at the least, in one size; with the setting off, or with no picture on the list, nothing was.
  for (const id of pictured) expect(asked.some((path) => path.startsWith(`${basePath}ai/${pictureOf(id)}-`)), `${where}: the picture of ${id} was asked for`).toBe(true);
  if (pictured.length === 0) expect(asked, where).toEqual([]);
  // No file is named for an entry that carries the name of a base card: there is none to ask for.
  for (const card of NAMED) expect(asked.filter((path) => new RegExp(`^${basePath}ai/${part(card.id)}-\\d+\\.webp$`).test(path)), `${where}: ${card.id}`).toEqual([]);
}

test.describe('the pictures a model made for entries beyond the base game', () => {
  test('in the list of each box, a low place: the picture stands small beside the text with "AI-made" under it, whole, and every card keeps its height', async ({ page }) => {
    test.setTimeout(300_000);
    for (const box of BOXES) {
      const asked = askedOf(page);
      const where = `the list of the box "${box}"`;
      await openGrid(page, `?game=everdell&box=${box}`);
      const seen = await walk(page, where, 'low');
      const inBox = cards.filter((card) => card.game === 'everdell' && card.box === box);
      expect([...seen].sort()).toEqual(inBox.map((card) => card.id).sort());
      // The entries of the list's names in that box, as many as the list says: each showed its picture while the setting is on.
      expect(seen.filter((id) => pictureOf(id) !== undefined).length, where).toBe(AI_ON_CARDS ? inBox.filter((card) => card.id in AI_ON).length : 0);
      await page.waitForLoadState('networkidle');
      holdAsked(asked, seen, where);
      page.removeAllListeners('request');
    }
  });

  test('in the lists of Everdell Duo and of Everdell Emerland: an entry of the list\'s names has its picture, and an entry that carries a base card\'s name has none and asks for none', async ({ page }) => {
    test.setTimeout(240_000);
    for (const id of ['duo', 'emerland']) {
      const asked = askedOf(page);
      const where = `the list of ${text(`value.game.${id}`)}`;
      await openGrid(page, `?game=${id}`);
      const seen = await walk(page, where, 'low');
      const inGame = cards.filter((card) => card.game === id);
      expect([...seen].sort()).toEqual(inGame.map((card) => card.id).sort());
      // The entries with a base card's name were all in the page, and none had a picture: the walk looked at each.
      const named = NAMED.filter((card) => card.game === id);
      expect(named.length, `${where}: entries that carry the name of a base card`).toBeGreaterThan(0);
      for (const card of named) expect(pictureOf(card.id), card.id).toBeUndefined();
      await page.waitForLoadState('networkidle');
      holdAsked(asked, seen, where);
      page.removeAllListeners('request');
    }
  });

  test('in the list of all of Everdell, which holds the base game\'s cards, a place as high as a printed card: the picture stands between the band and the name, whole, with its line under it', async ({ page }) => {
    test.setTimeout(420_000);
    const asked = askedOf(page);
    const where = 'the list of Everdell with every box';
    await openGrid(page, '?game=everdell');
    const seen = await walk(page, where, 'tall');
    // Every entry of Everdell on the list showed its picture there, while the setting is on.
    expect(seen.filter((id) => pictureOf(id) !== undefined).sort()).toEqual(AI_ON_CARDS ? listed.filter((card) => card.game === 'everdell').map((card) => card.id).sort() : []);
    // The 48 are in that list, each in its frame with the art of its own printed card (e2e/cards.spec.ts), and none with a model's picture.
    for (const card of cards.filter(isBase)) expect(seen, card.id).toContain(card.id);
    await page.waitForLoadState('networkidle');
    holdAsked(asked, seen, where);
  });

  test('every opened entry of the list has its picture above its name, as wide as the sheet and whole, with its credit line and the line that a model made it', async ({ page }) => {
    test.setTimeout(420_000);
    // Every entry of the list, in the order of the list; with the setting off, the first of each game.
    const opened = AI_ON_CARDS ? listed : ['everdell', 'duo', 'emerland'].map((id) => listed.find((card) => card.game === id)).filter((card): card is Card => card !== undefined);
    test.skip(opened.length === 0, 'the list holds no picture');
    for (const card of opened) {
      const asked = askedOf(page);
      const where = 'opened';
      await page.goto(`${cardPath(card.id)}?game=${card.game}`);
      await expect(dialog(page)).toBeVisible();
      const figure = dialog(page).locator('figure.es-pic');
      if (!AI_ON_CARDS) {
        // With the setting off the entry is words, and the page asked for no such file.
        await expect(figure, card.id).toHaveCount(0);
        await expect(dialog(page).locator('img:not(.kit-icon)'), card.id).toHaveCount(0);
        await page.waitForLoadState('networkidle');
        expect(asked.filter((path) => path.startsWith(`${basePath}ai/${AI_ON[card.id]}-`)), card.id).toEqual([]);
        page.removeAllListeners('request');
        continue;
      }
      await expect(figure, card.id).toHaveCount(1);
      const seen = await measure(dialog(page));
      holdPicture(seen, card.id, where, 'opened');
      const at = `${where}: ${card.name} (${card.id})`;
      // Above the name, and as wide as the sheet.
      expect(seen.boxes.title.top, `${at}: the name under the picture and its words`).toBeGreaterThanOrEqual(seen.boxes.words.bottom - 0.75);
      expect(seen.boxes.image.top, `${at}: the picture under the band`).toBeGreaterThanOrEqual(seen.boxes.band.bottom - 0.75);
      expect(seen.boxes.card.width - seen.boxes.image.width, `${at}: the picture as wide as the sheet`).toBeLessThanOrEqual(4);
      // Inside the screen from side to side: nothing of it is off the screen.
      const wide = page.viewportSize()!.width;
      expect(seen.boxes.image.left, at).toBeGreaterThanOrEqual(0);
      expect(seen.boxes.image.right, at).toBeLessThanOrEqual(wide);
      // The heading is the entry's name, and the words of the sheet follow as on every other entry.
      await expect(dialog(page).locator('.kit-card__title'), at).toHaveText(card.name as string);
      // Nothing there calls it the card's art or names an artist, and it is not said to be shown with someone's permission.
      await expect(dialog(page), at).not.toContainText(/Andrew Bosley|Art:|illustrat|with permission/i);
      await expect(dialog(page).locator('figure.es-pic figcaption'), at).toContainText(text('card.picture.model'));
      // The file asked for is the picture's own, and no other picture of the folder was asked for by the entry.
      expect(asked.filter((path) => path.startsWith(`${basePath}ai/${AI_ON[card.id]}-`)).length, at).toBeGreaterThan(0);
      page.removeAllListeners('request');
    }
  });

  test('pressed in a list at its picture, an entry opens with its picture; closed again, the card of the list is as it was', async ({ page }) => {
    test.skip(!AI_ON_CARDS, 'no card shows a picture a model made');
    const inBox = cards.filter((card) => card.game === 'everdell' && card.box === BOX && card.id in AI_ON);
    test.skip(inBox.length === 0, 'the box has no entry of the list');
    // The search has the entry in the first row, in the low place of the box's list.
    const card = inBox[0]!;
    await openGrid(page, `?game=everdell&box=${BOX}&find=${encodeURIComponent(card.name as string)}`);
    await expect(item(page, card.id)).toBeVisible();
    const inList = await measure(item(page, card.id));
    holdPicture(inList, card.id, 'a search in the list of the box', 'low');
    // The link that opens a card lies over the whole of it: a press at the middle of the picture opens the entry.
    await page.mouse.click(inList.boxes.image.left + inList.boxes.image.width / 2, inList.boxes.image.top + inList.boxes.image.height / 2);
    await expect(dialog(page)).toBeVisible();
    await expect(dialog(page).locator('.kit-card__title')).toHaveText(card.name as string);
    holdPicture(await measure(dialog(page)), card.id, 'opened from the list', 'opened');
    // Closed again, the card of the list is as it was.
    await page.keyboard.press('Escape');
    await expect(dialog(page)).toHaveCount(0);
    holdPicture(await measure(item(page, card.id)), card.id, 'the list after the entry was closed', 'low');
  });

  test('an entry that carries a base card\'s name, the Clocktower and an entry without a picture are words when opened, and ask for no picture', async ({ page }) => {
    test.setTimeout(120_000);
    const without = cards.find((card) => card.game === 'everdell' && card.box !== 'base' && (card.kind === 'critter' || card.kind === 'construction') && !(card.id in AI_ON));
    const clocktower = same.map((line) => cardById(line.entry));
    const opened = [NAMED.find((card) => card.game === 'duo' && !clocktower.includes(card)), NAMED.find((card) => card.game === 'emerland'), ...clocktower, without].filter((card): card is Card => card !== undefined);
    expect(opened.length).toBeGreaterThanOrEqual(3);
    expect(clocktower.map((card) => card.id)).toEqual(['duo:clocktower']);
    for (const card of opened) {
      const asked = askedOf(page);
      // The search has the entry in the first row of its game's list.
      await openGrid(page, `?game=${card.game}&find=${encodeURIComponent(card.name as string)}`);
      await expect(item(page, card.id)).toBeVisible();
      await expect(item(page, card.id).locator('figure.es-pic'), card.id).toHaveCount(0);
      await expect(item(page, card.id).locator('img:not(.kit-icon)'), card.id).toHaveCount(0);
      await page.goto(`${cardPath(card.id)}?game=${card.game}`);
      await expect(dialog(page)).toBeVisible();
      await expect(dialog(page).locator('.kit-card__title'), card.id).toHaveText(card.name as string);
      await expect(dialog(page).locator('figure.es-pic'), card.id).toHaveCount(0);
      await expect(dialog(page).locator('img:not(.kit-icon)'), card.id).toHaveCount(0);
      await expect(dialog(page), card.id).not.toContainText(/AI-made|AI model/);
      await page.waitForLoadState('networkidle');
      // No file of the folder has this entry's name, and none was asked for under it.
      expect(asked.filter((path) => new RegExp(`^${basePath}ai/${part(card.id)}-\\d+\\.webp$`).test(path)), card.id).toEqual([]);
      expect(Object.keys(AI_FILES), card.id).not.toContain(part(card.id));
      page.removeAllListeners('request');
    }
  });

  test('at one and at two device pixels a CSS pixel, on a wide and on a narrow screen, a view asks for a file with the pixels it shows, and each of the three sizes is asked for by one', async ({ browser, baseURL }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop', 'the screens of this test are its own');
    test.skip(!AI_ON_CARDS, 'no card shows a picture a model made');
    test.setTimeout(240_000);
    const card = listed.find((one) => one.game === 'everdell' && one.box === BOX)!;
    const find = `find=${encodeURIComponent(card.name as string)}`;
    const asked = new Map<number, string[]>();
    for (const pixels of [1, 2]) {
      for (const screen of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
        const context = await browser.newContext({ baseURL, viewport: screen, deviceScaleFactor: pixels, serviceWorkers: 'block', ...(screen.width < 600 ? { isMobile: true, hasTouch: true } : {}) });
        await context.route(ANALYTICS, (route) => route.abort());
        await keepAtHome(context, baseURL);
        const page = await context.newPage();
        const on = `a screen ${screen.width} px wide at ${pixels} device ${pixels === 1 ? 'pixel' : 'pixels'} a CSS pixel`;
        const note = (width: number, view: string) => asked.set(width, [...(asked.get(width) ?? []), `${view} on ${on}`]);
        // The search has the entry in the first row: in the list of its box, a low place, and in the list of all of Everdell, a tall one.
        await openGrid(page, `?game=everdell&box=${BOX}&${find}`);
        await expect(item(page, card.id)).toBeVisible();
        note(holdPicture(await measure(item(page, card.id)), card.id, `the list of the box on ${on}`, 'low'), 'the list of a box');
        await openGrid(page, `?game=everdell&${find}`);
        await expect(item(page, card.id)).toBeVisible();
        note(holdPicture(await measure(item(page, card.id)), card.id, `the list of all of Everdell on ${on}`, 'tall'), 'the list of all of Everdell');
        await page.goto(`${cardPath(card.id)}?game=everdell`);
        await expect(dialog(page)).toBeVisible();
        note(holdPicture(await measure(dialog(page)), card.id, `opened on ${on}`, 'opened'), 'the opened entry');
        await context.close();
      }
    }
    // No size is shipped that no view asks for: each of the three is the file of a view here.
    const widths = AI_FILES[AI_ON[card.id]!]!.map(([width]) => width);
    for (const width of widths) expect(asked.get(width) ?? [], `the file ${width} px wide is asked for by no view`).not.toEqual([]);
    expect([...asked.keys()].sort((a, b) => a - b)).toEqual(widths);
  });

  test('on a narrow screen of 320 px a card of a low place and of a tall one holds its picture, its words, its name and its text', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'phone', 'the narrowest screen is a phone\'s');
    test.skip(!AI_ON_CARDS, 'no card shows a picture a model made');
    test.setTimeout(240_000);
    await page.setViewportSize({ width: 320, height: 640 });
    await openGrid(page, `?game=everdell&box=${BOX}`);
    await walk(page, `the list of the box "${BOX}" at 320 px`, 'low');
    await openGrid(page, `?game=everdell&box=base,${BOX}&kind=construction`);
    await walk(page, `the constructions of the base game and the box "${BOX}" at 320 px`, 'tall');
  });
});
