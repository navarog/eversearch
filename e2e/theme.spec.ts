/**
 * The look of the two pages, in a browser, on the production build.
 *
 * Behind the top of a page that the kit's script has drawn stand trees: a drawing for the light page
 * and one for the dark page (public/drawn/, written by `npm run drawn:make`), and words stand on
 * them. test/theme.test.mjs works out the colours as they are written. This spec reads the page as it
 * is painted:
 *   - the pixels under every word that stands on the drawing, against the word's ink: 4.5:1 or more,
 *     in a window of any width (wider than 1920 px the drawing stops growing);
 *   - the round button that says what a model made: with the keyboard, with a pointer on a first visit,
 *     its box against every control above the list, and its sentence word for word in the notice;
 *   - that the trees and the sprig stand on a page the script has drawn and on no other: a page read
 *     without scripts has neither, says what a model made all the same, and names the site's icon;
 *   - the pictures a page asks for: each a file of public/ with its entry;
 *   - the link preview: the file of the record, and what a browser shows of the page it was set from;
 *   - what stands above the list: the first card is no lower than its limit.
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import type { Browser, BrowserContext, Page } from '@playwright/test';
import { ANALYTICS, basePath, cardPath, expect, game, openGrid, openList, prepareContext, sources, whole } from './fixtures.ts';
import { keepAtHome, test, text } from './home.ts';
import { pixelsOf, type Picture } from './png.ts';

/**
 * The one sentence about what a model made. The page has it from `es.info.sentence`; these are the
 * wordings that text is held to. The first is the owner's, for a site whose pictures for cards are the
 * printed cards' art alone. While the site holds a picture that a model made for a card (data/ai.json),
 * the sentence names those pictures as well: their files are in the built site and their lines on the
 * credits page, whatever the setting that takes them off the cards.
 */
const SENTENCES = {
  plain: 'The background and the ornaments are AI-made for this site. None of them is the game\'s art.',
  cards: 'The background, the ornaments and the pictures for cards beyond Everdell\'s base game are AI-made for this site. None of them is the game\'s art.',
};
/** The pictures a model made for cards, as the step that takes a list wrote them down. */
const forCards = JSON.parse(readFileSync(new URL('../data/ai.json', import.meta.url), 'utf8')) as { model: string; pictures: Record<string, { files: Record<string, unknown> }> };
const FOR_CARDS = Object.values(forCards.pictures).flatMap((picture) => Object.keys(picture.files).map((name) => `public/ai/${name}`));
const SENTENCE = FOR_CARDS.length > 0 ? SENTENCES.cards : SENTENCES.plain;
const drawn = JSON.parse(readFileSync(new URL('../data/drawn.json', import.meta.url), 'utf8')) as {
  model: string;
  /** `where`: in the page, named by the style sheet, or in the browser's tab, as the site's icon. */
  drawings: Record<string, { file: string; theme: 'light' | 'dark'; where: 'page' | 'tab'; sha256: string; words: string[] }>;
  preview: { file: string; width: number; height: number; quality: number; name: string; sentence: string; page: string; bytes: number; sha256: string };
};
const sha256 = (bytes: Buffer | string) => createHash('sha256').update(bytes).digest('hex');
/** The drawing for the browser's tab, by its name on the record. */
const TAB_ICON = Object.keys(drawn.drawings).filter((name) => drawn.drawings[name]!.where === 'tab');
/** The icon that the kit names in the head of every page: the drawing for the tab, a file of public/. */
const SITE_ICON = `${basePath}${TAB_ICON.map((name) => drawn.drawings[name]!.file.replace(/^public\//, ''))[0]}`;
const THEMES = ['light', 'dark'] as const;
type Theme = (typeof THEMES)[number];
/** How tall the drawing behind each page is for its width, as its file says (`viewBox`). */
const TALL_FOR_WIDE = Object.fromEntries(
  THEMES.map((theme) => {
    const behind = Object.values(drawn.drawings).filter((drawing) => drawing.theme === theme && drawing.words.length > 0);
    if (behind.length !== 1) throw new Error(`data/drawn.json: one drawing stands behind the ${theme} page, not ${behind.length}`);
    const box = /viewBox="0 0 (\d+) (\d+)"/.exec(readFileSync(new URL(`../${behind[0]!.file}`, import.meta.url), 'utf8'));
    if (!box) throw new Error(`${behind[0]!.file} names no size`);
    return [theme, Number(box[2]) / Number(box[1])];
  }),
) as Record<Theme, number>;

// ------------------------------------------------------------------ the pixels under the words

/**
 * The widths the words are read at. Every sixteenth from 320 to 1920 px, the two test screens, and
 * both sides of every width at which a style sheet changes the page (`@media` in kit.css and
 * theme.css; below 1000 and 1100 px the drawings stop getting smaller with the window).
 * `THEME_WIDTHS=all npx playwright test e2e/theme.spec.ts` reads every width from 320 to 1920, in
 * each of the three kinds of window (`withoutStrip` below): that is the long run (four browsers side
 * by side need about three quarters of an hour on a busy machine), for when a drawing, a palette or
 * the top of the page changes.
 */
const EDGES = [359, 360, 390, 479, 480, 560, 561, 599, 600, 759, 760, 999, 1000, 1099, 1100, 1199, 1200, 1228, 1229, 1279, 1280];
const EVERY_WIDTH = process.env.THEME_WIDTHS === 'all';
const WIDTHS = [...new Set([...Array.from({ length: EVERY_WIDTH ? 1601 : 101 }, (_, at) => 320 + at * (EVERY_WIDTH ? 1 : 16)), ...EDGES])].sort((a, b) => a - b);
/** The same in four parts, so that four browsers read side by side. */
const BANDS: readonly (readonly [from: number, to: number])[] = [[320, 719], [720, 1119], [1120, 1519], [1520, 1920]];
/** A few widths for the views that are read less closely: a small phone, the two test screens, a tablet, and the widest. */
const SOME_WIDTHS = [320, 390, 600, 768, 1000, 1280, 1600, 1920];
/**
 * Windows wider than the drawing ever is (`--es-backdrop-most` in theme.css, 1920 px). There it stands
 * in the middle of the window and the page, 1240 px at the most, in the middle of it: the words stand
 * on the same part of the drawing in every such window. The first of these is the narrowest window
 * whose page, without the room a browser keeps for its scrollbar, is wider than the drawing.
 */
const WIDER = [1936, 2048, 2560, 3840];
/** The height of the window while the words are read: the taller drawing (the dark page's at 1920 px) ends above it. */
const TALL = 900;

type Rgb = readonly [number, number, number];
const lightnessOf = ([red, green, blue]: Rgb) => {
  const channel = (value: number) => (value / 255 <= 0.04045 ? value / 255 / 12.92 : ((value / 255 + 0.055) / 1.055) ** 2.4);
  return 0.2126 * channel(red) + 0.7152 * channel(green) + 0.0722 * channel(blue);
};
const contrastOf = (one: number, other: number) => (Math.max(one, other) + 0.05) / (Math.min(one, other) + 0.05);
const hex = (colour: Rgb) => `#${colour.map((value) => Math.round(value).toString(16).padStart(2, '0')).join('')}`;

interface Words {
  readonly text: string;
  readonly ink: Rgb;
  /** How much of the ink is there: 1, or less for words that let their ground through. */
  readonly alpha: number;
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  /** No ground of its own between the words and the page. */
  readonly onPage: boolean;
}

/**
 * Runs in the page: each line of words that begins above `limit` px, with its ink and its place.
 * Words are the text a visitor sees: not what is hidden, clipped away (a text for screen readers
 * only) or covered. A control that writes its own words (the search box, a list to choose from)
 * is left out: each stands on a ground of its own, which the tests of the colours hold.
 */
function wordsAbove(limit: number): Words[] {
  window.scrollTo(0, 0);
  // What is at a point is asked below, and a part that lets the pointer through would not be found there.
  const reach = document.createElement('style');
  reach.textContent = '* { pointer-events: auto !important; }';
  document.head.append(reach);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1;
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  const parse = (colour: string): [number, number, number, number] => {
    context.clearRect(0, 0, 1, 1);
    context.fillStyle = colour;
    context.fillRect(0, 0, 1, 1);
    const [red, green, blue, alpha] = context.getImageData(0, 0, 1, 1).data;
    return [red!, green!, blue!, alpha! / 255];
  };
  const painted = (style: CSSStyleDeclaration) => parse(style.backgroundColor)[3] > 0 || style.backgroundImage !== 'none';
  const found: Words[] = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const parent = node.parentElement;
    const words = node.textContent?.replace(/\s+/g, ' ').trim();
    if (!parent || !words || parent.closest('select, option, textarea, script, style, noscript')) continue;
    if (!parent.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
    // A word of a card's frame stands on a part of the frame (the name on its band), and the box of
    // its line reaches past that part onto the card's picture: test/cards.test.mjs works out the inks
    // of the frame against their parts.
    if (parent.closest('.ec-face')) continue;
    const style = getComputedStyle(parent);
    const [red, green, blue, alpha] = parse(style.color);
    let opacity = alpha;
    let onPage = true;
    const clips: DOMRect[] = [];
    for (let up: Element | null = parent; up && up !== document.documentElement; up = up.parentElement) {
      const its = getComputedStyle(up);
      opacity *= Number(its.opacity);
      if (its.overflowX !== 'visible' || its.overflowY !== 'visible') clips.push(up.getBoundingClientRect());
      if (up === document.body) continue;
      const before = getComputedStyle(up, '::before');
      if (painted(its) || (before.content !== 'none' && before.position === 'absolute' && painted(before))) onPage = false;
    }
    const range = document.createRange();
    range.selectNodeContents(node);
    for (const rect of range.getClientRects()) {
      let { left, top, right, bottom } = rect;
      for (const clip of clips) {
        left = Math.max(left, clip.left);
        top = Math.max(top, clip.top);
        right = Math.min(right, clip.right);
        bottom = Math.min(bottom, clip.bottom);
      }
      if (right - left < 2 || bottom - top < 2 || top >= limit) continue;
      // Covered, wholly or in part (a sheet that is open over the page): asked along the line at three heights.
      let covered = false;
      for (const y of [top + 1, (top + bottom) / 2, bottom - 1]) {
        for (let x = left + 1; x < right && !covered; x += x + 6 < right - 1 || x >= right - 1 ? 6 : right - 1 - x) {
          const hit = document.elementFromPoint(x, y);
          covered = hit !== null && hit !== parent && !parent.contains(hit) && !hit.contains(parent);
        }
      }
      if (covered) continue;
      found.push({ text: words.slice(0, 40), ink: [red!, green!, blue!], alpha: opacity, left, top, right, bottom, onPage });
    }
  }
  reach.remove();
  return found;
}

/** Runs in the page: how far down the drawing behind the page reaches, in px, and the page's own colour. */
function drawingBehind(tallForWide: number): { ends: number; page: string; drawing: boolean } {
  // The drawing is as wide as the page between two widths of its own: narrower than the first it stops
  // getting smaller, wider than the second it stops growing (theme.css, `body`). It is behind a page
  // whose body the footer's part has marked, and behind no other.
  const root = getComputedStyle(document.documentElement);
  const least = Number.parseFloat(root.getPropertyValue('--es-backdrop-width'));
  const most = Number.parseFloat(root.getPropertyValue('--es-backdrop-most'));
  const wide = Math.min(Math.max(document.documentElement.clientWidth, least), most);
  return { ends: Math.ceil(wide * tallForWide), page: getComputedStyle(document.body).backgroundColor, drawing: document.body.hasAttribute('data-es-ai-said') };
}

/** Takes the words off the page for a picture of what is under them. */
const NO_WORDS = `*, *::before, *::after, *::marker, *::placeholder {
  color: transparent !important; -webkit-text-fill-color: transparent !important; text-shadow: none !important;
  caret-color: transparent !important; transition: none !important; animation: none !important;
}`;

/** The page as it is painted with its words taken off: what is under them. (A page without scripts takes a style this way too.) */
async function withoutWords(page: Page): Promise<Picture> {
  await page.evaluate((rules) => {
    const style = document.createElement('style');
    style.dataset.noWords = '';
    style.textContent = rules;
    document.head.append(style);
  }, NO_WORDS);
  const picture = pixelsOf(await page.screenshot({ scale: 'css', animations: 'disabled', caret: 'hide' }));
  await page.evaluate(() => document.querySelector('style[data-no-words]')?.remove());
  return picture;
}

interface Read {
  /** The lines of words that were read. */
  lines: number;
  /** Those of them that stand on the drawing itself: no ground of their own, and under them a colour that is not the page's. */
  onDrawing: number;
  /** The lowest contrast found, and where. */
  least: number;
  faint: string[];
}

const lightnessAt = new Map<number, number>();

/** Reads the page as it stands: the pixels under every line of words that begins above `ends` px, against the ink of the words. */
async function read(page: Page, where: string, behind: { ends: number; page: string; drawing: boolean }): Promise<Read> {
  expect(behind.ends, `${where}: the window is taller than the drawing`).toBeLessThanOrEqual(TALL);
  const words = await page.evaluate(wordsAbove, behind.ends);
  const pageColour = (behind.page.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
  let picture = await withoutWords(page);
  if (behind.drawing) {
    // The drawing is in the picture: its sky, at the middle of the top edge, is not the colour of the page.
    // (The drawing stands in the middle of the window, and in a window wider than it the corners are the
    // page's.) A busy browser paints the page's colour first and the drawing a moment later; a picture
    // taken in between would have every word on a plain ground, and nothing would have been read.
    const sky = () => pageColour.some((value, channel) => picture.data[(picture.width + (picture.width >> 1)) * picture.channels + channel] !== value);
    for (let tries = 0; tries < 40 && !sky(); tries += 1) {
      await page.waitForTimeout(100);
      picture = await withoutWords(page);
    }
    expect(sky(), `${where}: the drawing is in the picture of the page`).toBe(true);
  }
  const result: Read = { lines: 0, onDrawing: 0, least: 21, faint: [] };
  for (const line of words) {
    const [left, top, right, bottom] = [Math.max(0, Math.ceil(line.left)), Math.max(0, Math.ceil(line.top)), Math.min(picture.width, Math.floor(line.right)), Math.min(picture.height, Math.floor(line.bottom))];
    if (right <= left || bottom <= top) continue;
    result.lines += 1;
    const inkLightness = lightnessOf(line.ink);
    let least = 21;
    let at = '';
    let offPage = false;
    for (let y = top; y < bottom; y += 1) {
      for (let x = left; x < right; x += 1) {
        const from = (y * picture.width + x) * picture.channels;
        const ground: Rgb = [picture.data[from]!, picture.data[from + 1]!, picture.data[from + 2]!];
        if (ground[0] !== pageColour[0] || ground[1] !== pageColour[1] || ground[2] !== pageColour[2]) offPage = true;
        const key = (ground[0] << 16) | (ground[1] << 8) | ground[2];
        let under = lightnessAt.get(key);
        if (under === undefined) {
          under = lightnessOf(ground);
          lightnessAt.set(key, under);
        }
        // Words that let their ground through have the colour a browser mixes for them.
        const ink = line.alpha >= 0.999 ? inkLightness : lightnessOf([0, 1, 2].map((channel) => line.ink[channel]! * line.alpha + ground[channel]! * (1 - line.alpha)) as unknown as Rgb);
        const ratio = contrastOf(ink, under);
        if (ratio < least) {
          least = ratio;
          at = `${hex(line.ink)} on ${hex(ground)} at ${x},${y}`;
        }
      }
    }
    if (line.onPage && offPage) result.onDrawing += 1;
    if (least < result.least) result.least = least;
    if (least < 4.5) result.faint.push(`${where}: "${line.text}" ${at} is ${least.toFixed(2)}:1`);
  }
  return result;
}

/**
 * Reads one view at each of the widths, in the window as it is resized: the page is loaded once.
 * `behindIt` says whether the drawing is behind the page: it is behind every page that the kit's script
 * has drawn, and behind no page as the build wrote it.
 */
async function readAt(page: Page, theme: Theme, widths: readonly number[], where: string, behindIt = true): Promise<void> {
  const faint: string[] = [];
  const none: number[] = [];
  for (const width of widths) {
    await page.setViewportSize({ width, height: TALL });
    const behind = await page.evaluate(drawingBehind, TALL_FOR_WIDE[theme]);
    expect(behind.drawing, `${where} at ${width} px: the drawing behind the page`).toBe(behindIt);
    const found = await read(page, `${where} at ${width} px`, behind);
    faint.push(...found.faint);
    if (found.lines === 0 || (found.onDrawing > 0) !== behindIt) none.push(width);
  }
  // Both go on after a fault: a test that reads a second window or view names what is wrong in each.
  expect.soft(faint.slice(0, 12), `${where}: words that do not read on what is under them (${faint.length})`).toEqual([]);
  // The test reads something: at every width words stand on the drawing itself. On a page without the
  // drawing, every word without a ground of its own stands on the page's colour.
  expect.soft(none, `${where}: widths at which ${behindIt ? 'no words were found on the drawing' : 'no words were found, or words stand on something that is not the page\'s colour'}`).toEqual([]);
}

/** The colour of the light page, as a browser names it (`--kit-bg` of theme.css, which is `themeColor.light` of the config). */
const LIGHT_PAGE = `rgb(${[1, 3, 5].map((at) => Number.parseInt(game.site.themeColor.light.slice(at, at + 2), 16)).join(', ')})`;

/** A page as a visitor without scripts gets it: what the build wrote, with the style sheet. */
async function withoutScripts(browser: Browser, baseURL: string | undefined, theme: Theme): Promise<{ context: BrowserContext; page: Page; elsewhere: string[] }> {
  const context = await browser.newContext({ javaScriptEnabled: false, colorScheme: theme, viewport: { width: 1280, height: TALL }, serviceWorkers: 'block' });
  await context.route(ANALYTICS, (route) => route.abort());
  await keepAtHome(context, baseURL);
  const page = await context.newPage();
  const elsewhere: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).hostname !== '127.0.0.1') elsewhere.push(request.url());
  });
  return { context, page, elsewhere };
}

/**
 * A window that keeps no strip for a scrollbar and has a mouse: a desktop whose scrollbars lie over
 * the page. Neither project is one (the wide screen's keeps 15 px for its scrollbar, the phone's has a
 * finger), so the wide screen's project opens it beside its own.
 */
async function withoutStrip(browser: Browser, baseURL: string | undefined, theme?: Theme): Promise<Page> {
  const context = await browser.newContext({ baseURL, viewport: { width: 1280, height: 800 }, isMobile: true, hasTouch: false, serviceWorkers: 'block', ...(theme ? { colorScheme: theme } : {}) });
  await context.route(ANALYTICS, (route) => route.abort());
  await keepAtHome(context, baseURL);
  // In a site with Google Analytics the question about it stands above the search box and moves the
  // list: it is answered ahead of time, as it is for the page a test is given (docs/KIT.md, rule 10).
  await prepareContext(context);
  return context.newPage();
}

test.describe('the words on the trees', () => {
  // The window is resized through the widths in one browser, in three kinds of window. A row wraps by
  // the width of the page, and a style sheet changes the page by the width of the window: the wide
  // screen's window keeps 15 px for its scrollbar and the phone's keeps none, so under each width at
  // which a style sheet changes the page a window without the strip has a page 15 px wider with the
  // same rules, and other words over the same part of the drawing. The phone's project reads such a
  // window with a finger, under which the chips of the open filters are taller; the wide screen's
  // project reads its own and then one without the strip, with a mouse.
  for (const theme of THEMES) {
    for (const [from, to] of BANDS) {
      const widths = WIDTHS.filter((width) => width >= from && width <= to);

      test(`a list with everything above it open reads at 4.5:1 on the ${theme} page, from the pixels under the words, ${from} to ${to} px`, async ({ page, browser, baseURL }, testInfo) => {
        test.setTimeout(EVERY_WIDTH ? 1_800_000 : 240_000);
        const windows: [shown: Page, kind: string][] = [[page, '']];
        if (testInfo.project.name === 'desktop') windows.push([await withoutStrip(browser, baseURL, theme), ', in a window without a strip for its scrollbar']);
        for (const [shown, kind] of windows) {
          await shown.emulateMedia({ colorScheme: theme });
          // Loaded on a wide screen in every kind of window: there the filters stand open above the list.
          await shown.setViewportSize({ width: 1280, height: 800 });
          // Everdell has the most above its list, and the open note pushes the rest down over the trees.
          await openGrid(shown, '?game=everdell&with=base-farm');
          await shown.locator('[data-missing] summary').click();
          await shown.evaluate(() => document.fonts.ready);
          await readAt(shown, theme, widths, `Everdell, the note open${kind}`);
          if (shown !== page) await shown.context().close();
        }
      });
    }

    test(`every other view reads at 4.5:1 on the ${theme} page, from the pixels under the words`, async ({ page, watch }, testInfo) => {
      test.setTimeout(240_000);
      const widths = testInfo.project.name === 'desktop' ? SOME_WIDTHS : [page.viewportSize()!.width];
      await page.emulateMedia({ colorScheme: theme });
      await openList(page);
      await page.evaluate(() => document.fonts.ready);
      await readAt(page, theme, widths, 'all three games');
      await page.locator('[data-info] button').click();
      await expect(page.locator('[data-info-about]')).toBeVisible();
      await readAt(page, theme, widths, 'all three games, the round button open');
      await openGrid(page, '?game=emerland');
      await readAt(page, theme, widths, 'Emerland');
      await page.goto(`${basePath}?game=duo&find=zzzzqq`);
      await expect(page.locator('.kit-empty')).toBeVisible();
      await readAt(page, theme, widths, 'a search that finds nothing');
      await page.goto(`${basePath}credits/`);
      await expect(page.locator('[data-credits]')).toBeVisible();
      await readAt(page, theme, widths, 'the credits');
      watch.allow(/404/);
      await page.goto(`${basePath}no-such-page/`);
      await expect(page.locator('[data-about]')).toBeVisible();
      await readAt(page, theme, widths, 'the page "not found"');
    });

    test(`wider than 1920 px the trees stop growing, and the words on the ${theme} page read at 4.5:1 in a window of any width`, async ({ page, watch }, testInfo) => {
      test.skip(testInfo.project.name !== 'desktop', 'a window wider than 1920 px is no phone\'s');
      test.setTimeout(240_000);
      await page.emulateMedia({ colorScheme: theme });
      await openGrid(page);
      await page.evaluate(() => document.fonts.ready);
      // Where the drawing is: its sky is at the middle of the top edge, and 8 px beside its ends is the page.
      for (const width of [1920, ...WIDER]) {
        await page.setViewportSize({ width, height: TALL });
        const { page: ground, drawing } = await page.evaluate(drawingBehind, TALL_FOR_WIDE[theme]);
        expect(drawing, `${width} px`).toBe(true);
        const colour = (ground.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
        const inside = await page.evaluate(() => document.documentElement.clientWidth);
        let picture = await withoutWords(page);
        const at = (x: number) => [0, 1, 2].map((channel) => picture.data[(picture.width + Math.round(x)) * picture.channels + channel]!);
        for (let tries = 0; tries < 40 && String(at(inside / 2)) === String(colour); tries += 1) {
          await page.waitForTimeout(100);
          picture = await withoutWords(page);
        }
        expect(String(at(inside / 2)), `${width} px: the sky at the middle of the top edge`).not.toBe(String(colour));
        if (inside <= 1920 + 16) continue;
        for (const beside of [(inside - 1920) / 2 - 8, (inside + 1920) / 2 + 8]) {
          expect(String(at(beside)), `${width} px: the page's colour at ${Math.round(beside)} px, beside the drawing`).toBe(String(colour));
        }
      }
      await readAt(page, theme, WIDER, 'all three games');
      await openGrid(page, '?game=everdell&with=base-farm');
      await page.locator('[data-missing] summary').click();
      await readAt(page, theme, WIDER, 'Everdell, the note open');
      await page.goto(`${basePath}?game=duo&find=zzzzqq`);
      await expect(page.locator('.kit-empty')).toBeVisible();
      await readAt(page, theme, WIDER, 'a search that finds nothing');
      await page.goto(`${basePath}credits/`);
      await expect(page.locator('[data-credits]')).toBeVisible();
      await readAt(page, theme, WIDER, 'the credits');
      watch.allow(/404/);
      await page.goto(`${basePath}no-such-page/`);
      await expect(page.locator('[data-about]')).toBeVisible();
      await readAt(page, theme, WIDER, 'the page "not found"');
    });
  }

  test('a page read without scripts has neither the trees nor the sprig and asks for neither: it says what a model made, and names the site\'s icon', async ({ page: own, browser, baseURL }, testInfo) => {
    test.setTimeout(240_000);
    // The style sheet names the trees and the sprig for a page whose body the site's part in the
    // footer has marked, which the kit's script draws. A page as the build wrote it has no mark: its
    // heading, its text, its links and the notice stand on the page's plain colour. The notice at its
    // end says what a model made, in the sentence of the round button, and its head names the site's
    // icon, which is such a drawing. The kit's script chooses the dark page as well: without it a
    // visitor who asks for the dark page gets the light one.
    const widths = testInfo.project.name === 'desktop' ? SOME_WIDTHS : [own.viewportSize()!.width];
    const drawings = new RegExp(`/(${Object.keys(drawn.drawings).filter((name) => drawn.drawings[name]!.where === 'page').map((name) => name.replace(/\.svg$/, '')).join('|')})[-.]`);
    const pages = [
      [basePath, 'the front page'],
      [cardPath('nightweave-plot:web-levy'), 'an entry\'s page'],
      [`${basePath}credits/`, 'the credits'],
      [`${basePath}no-such-page/`, 'the page "not found"'],
    ] as const;
    for (const theme of THEMES) {
      const { context, page, elsewhere } = await withoutScripts(browser, baseURL, theme);
      const asked: string[] = [];
      page.on('request', (request) => {
        if (drawings.test(new URL(request.url()).pathname)) asked.push(request.url());
      });
      for (const [path, name] of pages) {
        const where = `${name} without scripts, for a visitor who asks for the ${theme} page`;
        await page.goto(`${baseURL}${path}`);
        await page.evaluate(() => document.fonts.ready);
        const seen = await page.evaluate(() => ({
          ground: getComputedStyle(document.body).backgroundColor,
          behind: getComputedStyle(document.body).backgroundImage,
          beside: getComputedStyle(document.querySelector('h1') ?? document.body, '::before').backgroundImage,
          marked: document.body.hasAttribute('data-es-ai-said'),
          sentence: [...document.querySelectorAll('[data-notice] [data-model-notice]')].map((said) => said.textContent),
          icons: [...document.querySelectorAll<HTMLLinkElement>('link[rel~="icon"], link[rel="apple-touch-icon"], link[rel="mask-icon"]')].map((link) => new URL(link.href).pathname),
        }));
        expect(seen.ground, `${where}: the light page`).toBe(LIGHT_PAGE);
        expect(seen.behind, `${where}: what is behind the page`).toBe('none');
        expect(seen.beside, `${where}: what stands beside the heading`).toBe('none');
        expect(seen.marked, `${where}: the mark of a page that the script has drawn`).toBe(false);
        // The notice at the end of the page says it, with the way to the credits.
        expect(seen.sentence, `${where}: the sentence`).toEqual([`${SENTENCE} ${text('footer.credits')}`]);
        // The icon such a page names is the site's: the sprig on a tile, a drawing of the record.
        expect(seen.icons, `${where}: the icon the page names`).toEqual([SITE_ICON]);
        await readAt(page, 'light', widths, where, false);
      }
      expect(asked, `a page without scripts asked for the trees or the sprig (${theme})`).toEqual([]);
      expect(elsewhere, 'requests to another host').toEqual([]);
      // The file that those pages name, as it is served: the drawing for the tab, as the record has it.
      const icon = await context.request.get(`${baseURL}${SITE_ICON}`);
      expect(icon.headers()['content-type']).toMatch(/^image\/svg\+xml/);
      expect(sha256(await icon.body())).toBe(drawn.drawings[TAB_ICON[0]!]!.sha256);
      await context.close();
    }
  });

  test('the reading itself: a PNG is read pixel by pixel, and words too faint for their ground are found', async ({ page }) => {
    // A page of this test's own: four grounds, and on each a word in an ink that reads there or does not.
    await page.goto(`${basePath}credits/`);
    await page.setViewportSize({ width: 400, height: TALL });
    await page.evaluate(() => {
      document.body.innerHTML = `<div style="position: absolute; inset: 0; background: #ffffff; font: 20px/30px sans-serif">
        <p style="margin: 0; background: #ffffff; color: #767676">reads</p>
        <p style="margin: 0; background: #ffffff; color: #777777">faint</p>
        <p style="margin: 0; background: linear-gradient(90deg, #ffffff 12px, #808080 12px); color: #595959">half</p>
        <p style="margin: 0; background: #000000; color: #ffffff"><span style="opacity: 0.4">thin</span></p>
        <p style="margin: 0; height: 1px; width: 1px; overflow: hidden; color: #ffffff">unseen</p>
      </div>`;
    });
    const words = await page.evaluate(wordsAbove, TALL);
    expect(words.map((line) => line.text)).toEqual(['reads', 'faint', 'half', 'thin']);
    const picture = await withoutWords(page);
    expect([picture.width, picture.height]).toEqual([400, TALL]);
    const pixel = (x: number, y: number) => hex([0, 1, 2].map((channel) => picture.data[(y * picture.width + x) * picture.channels + channel]!) as unknown as Rgb);
    // The words are off the picture: under "reads" stands its ground and no ink.
    expect([pixel(3, 15), pixel(3, 75), pixel(300, 75), pixel(3, 105)]).toEqual(['#ffffff', '#ffffff', '#808080', '#000000']);
    const found = await read(page, 'here', { ends: TALL, page: 'rgb(255, 255, 255)', drawing: false });
    expect(found.lines).toBe(4);
    expect(found.faint.map((line) => line.replace(/ at \d+,\d+/, ''))).toEqual([
      'here: "faint" #777777 on #ffffff is 4.48:1',
      // The part of the word that stands on grey: a word is read against every pixel under it.
      'here: "half" #595959 on #808080 is 1.77:1',
      // White at four parts in ten on black is #666666.
      'here: "thin" #ffffff on #000000 is 3.66:1',
    ]);
  });
});

// ------------------------------------------------------------------ the round button and its sentence

test.describe('what a model made is said on the page', () => {
  const button = (page: Page) => page.locator('[data-info] button');
  const about = (page: Page) => page.locator('[data-info-about]');
  /** The paragraph of the kit's notice about what a model made, in the footer. */
  const footerLine = (page: Page) => page.locator('.kit-footer [data-model-notice]');

  test('the round button opens and closes with the keyboard, and the focus returns to it', async ({ page }) => {
    await openGrid(page);
    expect(text('es.info.sentence')).toBe(SENTENCE);
    await expect(button(page)).toHaveCount(1);
    await expect(button(page)).toHaveAccessibleName(text('es.info.title'));
    await expect(button(page)).toHaveAttribute('aria-expanded', 'false');
    await expect(about(page)).toBeHidden();

    // The keyboard gets to it from the top of the page, before the search box.
    const reached: string[] = [];
    for (let presses = 0; presses < 30; presses += 1) {
      await page.keyboard.press('Tab');
      const at = await page.evaluate(() => (document.activeElement?.matches('[data-info] button') ? 'button' : document.activeElement?.matches('.kit-search__input, input[type="search"]') ? 'search' : 'other'));
      reached.push(at);
      if (at !== 'other') break;
    }
    expect(reached.at(-1), `after ${reached.length} presses of Tab`).toBe('button');

    // Enter opens it: the sentence, and the way to the credits.
    await page.keyboard.press('Enter');
    await expect(about(page)).toBeVisible();
    await expect(button(page)).toHaveAttribute('aria-expanded', 'true');
    await expect(button(page)).toHaveAttribute('aria-controls', (await about(page).getAttribute('id'))!);
    await expect(about(page).locator('[data-ai-made]')).toHaveText(SENTENCE);
    await expect(button(page)).toBeFocused();
    // Tab goes into what it opened; Esc closes it from there, and the focus is on the button again.
    await page.keyboard.press('Tab');
    await expect(about(page).locator('a')).toBeFocused();
    await expect(about(page).locator('a')).toHaveText(text('footer.credits'));
    await page.keyboard.press('Escape');
    await expect(about(page)).toBeHidden();
    await expect(button(page)).toBeFocused();
    await expect(button(page)).toHaveAttribute('aria-expanded', 'false');

    // Space opens it as well, and a second press closes it.
    await page.keyboard.press('Space');
    await expect(about(page)).toBeVisible();
    await page.keyboard.press('Space');
    await expect(about(page)).toBeHidden();
    await expect(button(page)).toBeFocused();

    // The focus going on past it closes it, and stays where the visitor took it.
    await page.keyboard.press('Enter');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await expect(about(page)).toBeHidden();
    await expect(button(page)).not.toBeFocused();
    expect(await page.evaluate(() => document.activeElement !== document.body && !document.activeElement?.closest('[data-info]'))).toBe(true);

    // Its link leads to the credits, where the record of the drawings is named.
    await button(page).focus();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(new RegExp(`${basePath}credits/$`));
    await expect(page.locator('[data-credits]')).toBeVisible();
  });

  test('the notice in the footer of every page has the same sentence, word for word, once', async ({ page, watch }) => {
    await openGrid(page);
    await button(page).click();
    const above = await about(page).locator('[data-ai-made]').innerText();
    expect(above).toBe(SENTENCE);
    watch.allow(/404/);
    for (const [path, name] of [['', 'the list'], ['?game=duo', 'a game'], [cardPath('base:farm').slice(basePath.length), 'an entry'], ['credits/', 'the credits'], ['no-such-page/', 'the page "not found"']] as const) {
      await page.goto(basePath + path);
      await expect(footerLine(page), name).toHaveCount(1);
      await expect(footerLine(page), name).toBeVisible();
      expect(await footerLine(page).innerText(), name).toBe(above);
      // "AI-made" as the page shows it: once, in the notice, and once under each picture that a model
      // made for a card, where a list shows such pictures (e2e/ai.spec.ts holds those words to their
      // pictures). (The note on what is missing has a sentence of its own about the background, and is
      // closed here: what is folded away is not counted.) The credits have it in their intro and in the
      // credit lines under "Made by an AI model" as well.
      const said = await page.locator('body').evaluate((body) => (body as HTMLElement).innerText.split('AI-made').length - 1);
      const under = await page.locator('.es-pic[data-pic="ai"] figcaption').filter({ hasText: 'AI-made' }).count();
      if (path === 'credits/') expect(said, `${name}: "AI-made" on the page`).toBeGreaterThan(1);
      else expect(said, `${name}: "AI-made" on the page, with ${under} under pictures that a model made`).toBe(1 + under);
      // The list of a first visit, a card of the base game and the page "not found" show no such picture.
      if (name !== 'a game' && path !== 'credits/') expect(under, name).toBe(0);
    }
    // The sentence is the last paragraph of the notice: in the foot's ink, and no smaller than the others.
    const sizes = await page.locator('.kit-footer').evaluate((footer) => {
      const notice = [...footer.querySelectorAll('p.kit-footer__notice')];
      const line = footer.querySelector('[data-model-notice]')!;
      return { last: notice.at(-1) === line, line: getComputedStyle(line).fontSize, notice: getComputedStyle(notice[1]!).fontSize, ink: getComputedStyle(line).color, foot: getComputedStyle(footer).color };
    });
    expect(sizes.last).toBe(true);
    expect(sizes.line).toBe(sizes.notice);
    expect(sizes.ink).toBe(sizes.foot);
  });

  test('on a first visit the round button, the games and the theme are each hit at their middle', async ({ page }, testInfo) => {
    // A first visit: nothing is kept in the browser, and the site asks nothing. It has no Google
    // Analytics, and its count of visits keeps nothing in the browser and puts no question on the page.
    const sizes = testInfo.project.name === 'desktop' ? [{ width: 1280, height: 800 }, { width: 1000, height: 800 }, { width: 1920, height: 1080 }, { width: 540, height: 800 }] : [page.viewportSize()!];
    for (const size of sizes) {
      const where = `${size.width}×${size.height}`;
      await page.setViewportSize(size);
      await page.evaluate(() => localStorage.clear()).catch(() => undefined);
      await openGrid(page);
      await page.evaluate(() => document.fonts.ready);
      expect(await page.evaluate(() => localStorage.length), `${where}: a first visit`).toBe(0);
      /** What is at the middle of each of these, by a name: itself or a part of it, else what covers it. */
      const hits = (selector: string) =>
        page.locator(selector).evaluateAll((elements) =>
          elements.map((element) => {
            const box = element.getBoundingClientRect();
            const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
            return hit !== null && (hit === element || element.contains(hit)) ? 'itself' : `${hit?.tagName.toLowerCase()}.${hit?.className}`;
          }),
        );
      expect(await hits('[data-info] button'), `${where}: the round button`).toEqual(['itself']);
      expect(await hits('.kit-theme__choice'), `${where}: the choices of the theme`).toEqual(['itself', 'itself', 'itself']);
      expect(await hits('.es-switch__game'), `${where}: the games`).toEqual(['itself', 'itself', 'itself']);
      expect(await hits('.kit-header__name a'), `${where}: the name`).toEqual(['itself']);
      expect(await hits('.es-missing summary'), `${where}: the note`).toEqual(['itself']);

      // A press at the middle of the round button opens it, whole on the screen, and a second press closes it.
      const middle = await button(page).evaluate((element) => {
        const box = element.getBoundingClientRect();
        return { x: box.left + box.width / 2, y: box.top + box.height / 2, width: box.width, height: box.height };
      });
      expect(Math.min(middle.width, middle.height), `${where}: the button's size`).toBeGreaterThanOrEqual(size.width < 600 ? 44 : 36);
      await page.mouse.click(middle.x, middle.y);
      await expect(about(page), where).toBeVisible();
      const sheet = await about(page).evaluate((element) => {
        const box = element.getBoundingClientRect();
        const link = element.querySelector('a')!.getBoundingClientRect();
        const hit = document.elementFromPoint(link.left + link.width / 2, link.top + link.height / 2);
        return { left: box.left, right: box.right, top: box.top, bottom: box.bottom, link: hit === element.querySelector('a') };
      });
      expect(sheet.left, `${where}: the sheet's left edge`).toBeGreaterThanOrEqual(0);
      expect(sheet.right, `${where}: the sheet's right edge`).toBeLessThanOrEqual(size.width);
      expect(sheet.top, `${where}: the sheet under its button`).toBeGreaterThanOrEqual(middle.y + middle.height / 2);
      expect(sheet.bottom, `${where}: the sheet on the first screen`).toBeLessThanOrEqual(size.height);
      expect(sheet.link, `${where}: the link in the sheet is on top`).toBe(true);
      await page.mouse.click(middle.x, middle.y);
      await expect(about(page), where).toBeHidden();
      // A press beside it closes it too.
      await page.mouse.click(middle.x, middle.y);
      await expect(about(page), where).toBeVisible();
      await page.mouse.click(4, size.height - 4);
      await expect(about(page), where).toBeHidden();

      // A press at the middle of a game chooses it.
      const duo = await page.locator('.es-switch__game[data-game="duo"]').evaluate((element) => {
        const box = element.getBoundingClientRect();
        return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
      });
      await page.mouse.click(duo.x, duo.y);
      await expect(page, where).toHaveURL(/[?&]game=duo/);
      await expect(page.locator('.es-switch__game[data-game="duo"]'), where).toHaveAttribute('aria-current', 'true');
    }
  });

  /** Runs in the page: every control above the list that the round button's box lies on, and whether the button is whole on the screen. */
  function underTheButton(): string[] {
    const round = document.querySelector('[data-info] button')!.getBoundingClientRect();
    const found: string[] = [];
    if (round.left < 0 || round.right > document.documentElement.clientWidth) found.push('the button is not whole on the screen');
    const others = ['.kit-header__name a', '.kit-theme', '.es-switch__game', '.es-switch__hint', '.es-reset__button', '.es-with label', '.es-with select', '.es-with__showing', '.es-missing summary', '.es-missing__body', '.kit-searchbar input', '.kit-searchbar button'];
    for (const selector of others) {
      for (const element of document.querySelectorAll(selector)) {
        const box = element.getBoundingClientRect();
        if (box.width === 0 || box.height === 0) continue;
        const [across, down] = [Math.min(round.right, box.right) - Math.max(round.left, box.left), Math.min(round.bottom, box.bottom) - Math.max(round.top, box.top)];
        if (across > 0.5 && down > 0.5) found.push(`${selector} by ${Math.round(across)}×${Math.round(down)} px`);
      }
    }
    return found;
  }

  for (const [from, to] of [[320, 599], [600, 1920]] as const) {
    test(`the round button lies on no other control above the list, with the note closed and open, ${from} to ${to} px`, async ({ page }) => {
      // Both projects go through the widths: a row wraps by the width of the page, and the wide screen's
      // window keeps 15 px of it for a scrollbar where the phone's keeps none. The third kind of window,
      // no strip and a mouse, has no run of its own here: nothing that the button stands beside goes by
      // the pointer, so its boxes there are the phone's.
      // Every width from 600 px on is the longest test of the long run: five lists, the note closed
      // and open, at each of 1,321 widths.
      test.setTimeout(EVERY_WIDTH ? 2_400_000 : 240_000);
      // A control is hit at its middle while another lies on its end: so the boxes are compared, and
      // not only what is at the middle. Under 600 px, where the button stands in a row of the page's
      // own, at every third width and on both sides of every width at which a style sheet changes the
      // page (`THEME_WIDTHS=all`: at every width); from 600 px, where it stands in the header's row, at
      // the widths the words are read at.
      const widths = from < 600 && !EVERY_WIDTH ? [...new Set([...Array.from({ length: Math.floor((to - from) / 3) + 1 }, (_, at) => from + at * 3), ...EDGES.filter((width) => width >= from && width <= to), to])].sort((a, b) => a - b) : WIDTHS.filter((width) => width >= from && width <= to);
      const crossed: string[] = [];
      for (const [list, path] of [['all three', whole], ['Everdell', '?game=everdell'], ['Duo', '?game=duo'], ['Emerland', '?game=emerland'], ['Everdell with "works with" on', '?game=everdell&with=base-farm']] as const) {
        await page.setViewportSize({ width: from, height: 800 });
        await openGrid(page, path);
        await page.evaluate(() => document.fonts.ready);
        for (const open of [false, true]) {
          await page.locator('.es-missing').evaluate((note, state) => {
            (note as HTMLDetailsElement).open = state;
          }, open);
          for (const width of widths) {
            await page.setViewportSize({ width, height: 800 });
            const found = await page.evaluate(underTheButton);
            if (found.length > 0) crossed.push(`${list}${open ? ', the note open' : ''}, at ${width} px: ${found.join('; ')}`);
          }
        }
      }
      expect(crossed.slice(0, 20), `the round button lies on another control (${crossed.length} places)`).toEqual([]);
    });
  }

  test('the trees and the sprig come with the footer the script draws: a page whose body is not marked by it shows neither', async ({ page, watch }) => {
    // The site's part in the footer marks the page's body while it is in the page (parts.tsx), and the
    // style sheet names the two drawings for a marked body only.
    watch.allow(/404/);
    for (const [path, name] of [['', 'the list'], [cardPath('base:farm').slice(basePath.length), 'an entry'], ['credits/', 'the credits'], ['no-such-page/', 'the page "not found"']] as const) {
      await page.goto(basePath + path);
      await expect(footerLine(page), name).toHaveCount(1);
      const shown = () =>
        page.evaluate(() => ({
          marked: document.body.hasAttribute('data-es-ai-said'),
          trees: getComputedStyle(document.body).backgroundImage,
          sprig: getComputedStyle(document.querySelector('.kit-header__name a')!, '::before').backgroundImage,
          after: getComputedStyle(document.querySelector('.kit-header__name a')!, '::after').content,
        }));
      const marked = await shown();
      expect(marked.marked, `${name}: the footer's part marks the page`).toBe(true);
      expect(marked.trees, `${name}: the trees`).toMatch(/\/backdrop-(light|dark)[-.]/);
      // The sprig stands before the name at every width, and nothing stands after it.
      expect(marked.sprig, `${name}: the sprig`).toMatch(/\/sprig-(light|dark)[-.]/);
      expect(marked.after, `${name}: after the name`).toBe('none');
      await page.evaluate(() => document.body.removeAttribute('data-es-ai-said'));
      const plain = await shown();
      expect(plain.trees, `${name}, the mark taken off: the trees`).toBe('none');
      expect(plain.sprig, `${name}, the mark taken off: the sprig`).toBe('none');
    }
  });

  test('the icon in the browser\'s tab is the drawing of the record, on every page and after Back', async ({ page, request, watch }) => {
    // Every page names the site's icon in its head: the sprig on a tile, a file of public/ that the
    // record has as written by a model. The browser of the tests draws no tab: this reads which file
    // the page names.
    watch.allow(/404/);
    expect(TAB_ICON).toEqual(['icon.svg']);
    const icons = () => page.evaluate(() => [...document.querySelectorAll<HTMLLinkElement>('link[rel~="icon"]')].map((link) => new URL(link.href).pathname));
    const isTheDrawing = async (where: string) => {
      await expect(footerLine(page), where).toHaveCount(1);
      const named = await icons();
      expect(named, `${where}: the icon`).toEqual([SITE_ICON]);
      const file = await request.get(named[0]!);
      expect(file.headers()['content-type'], where).toMatch(/^image\/svg\+xml/);
      expect(sha256(await file.body()), `${where}: the drawing for the tab, as the record has it`).toBe(drawn.drawings[TAB_ICON[0]!]!.sha256);
    };
    for (const [path, name] of [['', 'the list'], ['?game=duo', 'a game'], [cardPath('base:farm').slice(basePath.length), 'an entry'], ['credits/', 'the credits'], ['no-such-page/', 'the page "not found"']] as const) {
      await page.goto(basePath + path);
      await isTheDrawing(name);
    }
    // The pages of one visit.
    await openGrid(page);
    // The footer's own link to the credits, by its address: the notice's links beside it lead to the publisher.
    await page.locator(`.kit-footer__links a[href="${basePath}credits/"]`).click();
    await expect(page.locator('[data-credits]')).toBeVisible();
    await isTheDrawing('the credits, reached from the list');
    await page.goBack();
    await expect(page.locator('.kit-grid')).toBeVisible();
    await isTheDrawing('the list, after Back');
    // Both themes have the one icon: a tab has the browser's colour, not the page's.
    for (const theme of THEMES) {
      await page.emulateMedia({ colorScheme: theme });
      await openGrid(page);
      await isTheDrawing(`the ${theme} page`);
    }
    // And the page as the build wrote it names the same file.
    const built = await (await request.get(basePath)).text();
    expect([...built.matchAll(/<link rel="icon" href="([^"]+)"/g)].map((match) => match[1])).toEqual([SITE_ICON]);

    // As a browser paints it, at the sizes of a tab: the drawing fills its tile and has the leaves'
    // colours on it.
    const painted = (file: string, size: number) =>
      page.evaluate(
        async ([address, side]) => {
          const image = new Image();
          image.src = address;
          await image.decode();
          const canvas = document.createElement('canvas');
          canvas.width = canvas.height = side;
          const pen = canvas.getContext('2d')!;
          pen.drawImage(image, 0, 0, side, side);
          const { data } = pen.getImageData(0, 0, side, side);
          let opaque = 0;
          let green = 0;
          for (let at = 0; at < data.length; at += 4) {
            if (data[at + 3]! > 200) opaque += 1;
            // A leaf: more green than red and than blue, and no light ground.
            if (data[at + 3]! > 200 && data[at + 1]! > data[at]! + 12 && data[at + 1]! > data[at + 2]! + 24 && data[at + 1]! < 170) green += 1;
          }
          return { opaque: opaque / (side * side), green: green / (side * side) };
        },
        [file, size] as const,
      );
    const [tabIcon] = await icons();
    for (const size of [16, 32, 64]) {
      const drawing = await painted(tabIcon!, size);
      expect(drawing.opaque, `the drawing at ${size} px: the tile`).toBeGreaterThan(0.85);
      expect(drawing.green, `the drawing at ${size} px: the leaves`).toBeGreaterThan(0.12);
    }
  });

  test('from 1280 px the games stand in the header\'s row, between the name and the choice of the theme, and touch neither', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop', 'the header\'s row has the room from 1280 px');
    for (const width of [1279, 1280, 1366, 1440, 1920]) {
      await page.setViewportSize({ width, height: 800 });
      await openGrid(page, '?game=everdell');
      await page.evaluate(() => document.fonts.ready);
      const boxes = await page.evaluate(() => {
        const box = (selector: string) => {
          const rect = document.querySelector(selector)!.getBoundingClientRect();
          return { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom };
        };
        return { header: box('.kit-header'), name: box('.kit-header__name a'), games: box('.es-switch ul'), theme: box('.kit-theme'), button: box('[data-info] button') };
      });
      const where = `${width} px`;
      if (width < 1280) {
        expect(boxes.games.top, `${where}: the games under the header`).toBeGreaterThanOrEqual(boxes.header.bottom);
        continue;
      }
      expect(boxes.games.top, `${where}: the games in the header's row`).toBeGreaterThanOrEqual(boxes.header.top);
      expect(boxes.games.bottom, where).toBeLessThanOrEqual(boxes.header.bottom);
      expect(boxes.games.left - boxes.name.right, `${where}: clear of the name`).toBeGreaterThanOrEqual(12);
      expect(boxes.theme.left - boxes.games.right, `${where}: clear of the choice of the theme`).toBeGreaterThanOrEqual(12);
      expect(boxes.button.left - boxes.theme.right, `${where}: the round button beside the choice of the theme`).toBeGreaterThanOrEqual(4);
      expect(boxes.button.top, where).toBeGreaterThanOrEqual(boxes.header.top);
      expect(boxes.button.bottom, where).toBeLessThanOrEqual(boxes.header.bottom);
    }
  });
});

// ------------------------------------------------------------------ the pictures of the page

test.describe('every picture of the page is on a record', () => {
  test('a page asks for files of public/ with their entry, the drawings on the record and the art of the cards it shows among them, and for no other picture', async ({ page }) => {
    const asked = new Set<string>();
    page.on('request', (sent) => {
      const url = new URL(sent.url());
      if (sent.resourceType() === 'image' || /\.(svg|png|jpe?g|webp|avif|gif)$/.test(url.pathname)) asked.add(url.pathname);
    });
    /** Pictures that are in the page without a request for a file, and the two a browser asks for by itself. */
    const named = async () =>
      page.evaluate(() => {
        const inline = document.querySelectorAll('svg, canvas').length;
        const data: string[] = [];
        for (const element of document.querySelectorAll('*')) {
          for (const pseudo of [undefined, '::before', '::after']) {
            const style = getComputedStyle(element, pseudo);
            for (const value of [style.backgroundImage, style.maskImage, style.borderImageSource, style.listStyleImage, style.content]) if (value.includes('data:')) data.push(`${element.tagName.toLowerCase()}.${element.className}${pseudo ?? ''}`);
          }
        }
        for (const image of document.querySelectorAll('img')) if (image.src.startsWith('data:') || image.src.startsWith('blob:')) data.push(`img ${image.src.slice(0, 30)}`);
        return { inline, data, icon: document.querySelector<HTMLLinkElement>('link[rel="icon"]')?.href ?? '', preview: document.querySelector('meta[property="og:image"]')?.getAttribute('content') ?? '' };
      });
    const seen: Awaited<ReturnType<typeof named>>[] = [];
    for (const theme of THEMES) {
      await page.emulateMedia({ colorScheme: theme });
      await openGrid(page);
      await page.evaluate(() => document.fonts.ready);
      seen.push(await named());
      // A search that finds nothing, and the symbols of a text.
      await page.goto(`${basePath}?find=zzzzqq`);
      await expect(page.locator('.kit-empty')).toBeVisible();
      seen.push(await named());
      await page.goto(`${cardPath('nightweave-plot:web-levy')}?game=everdell`);
      await expect(page.locator('dialog.kit-dialog')).toBeVisible();
      seen.push(await named());
      // The credits show every file once more, each as it comes into view.
      await page.goto(`${basePath}credits/`);
      await expect(page.locator('[data-credits]')).toBeVisible();
      // The cards' art is 166 small pictures of one kind there, and the pictures a model made for cards
      // are many of one kind as well: of each the first few are walked (the kit's spec walks the whole page).
      const some = [
        ...(await page.locator('[data-credits] img:not([data-ground] img):not([src*="/ai/"])').all()),
        ...(await page.locator('[data-credits] img[src*="/ai/"]').all()).slice(0, 4),
        ...(await page.locator('[data-credits] [data-ground] img').all()).slice(0, 4),
      ];
      for (const picture of some) {
        await picture.scrollIntoViewIfNeeded();
        await picture.evaluate((image: HTMLImageElement) => image.decode().catch(() => undefined));
      }
      seen.push(await named());
    }
    await page.waitForLoadState('networkidle');
    expect(seen.map((one) => one.inline), 'a drawing in the page itself (svg, canvas)').toEqual(seen.map(() => 0));
    expect(seen.flatMap((one) => one.data), 'a picture written into the page as data').toEqual([]);

    const onRecord = new Set(sources.flatMap((entry) => (entry.file ? [basePath + entry.file.replace(/^public\//, '')] : [])));
    // The icon of the tab is asked for by the browser, not by the page: it is read by the address the page names.
    const all = new Set([...asked, ...seen.map((one) => new URL(one.icon).pathname)]);
    expect([...all].filter((path) => !onRecord.has(path)), 'pictures the page asked for that are on no record').toEqual([]);
    expect(asked.size).toBeGreaterThan(Object.keys(game.icons).length);
    // Each drawing of the record is on one of the two pages or in the tab, under its own name in public/.
    const drawings = Object.values(drawn.drawings).map((drawing) => basePath + drawing.file.replace(/^public\//, ''));
    expect(drawings.filter((path) => !all.has(path)), 'a drawing of the record that no page asked for').toEqual([]);
    // The page asked for no picture of public/ but the symbols, the drawings, the art of the cards it
    // showed (each a file with an entry on its ground: e2e/cards.spec.ts), the pictures that a model made
    // for cards (each a file of the list, with an entry that names the model: e2e/ai.spec.ts) and, on the
    // credits, the link preview.
    const art = new Set(sources.flatMap((entry) => (entry.ground && entry.file ? [basePath + entry.file.replace(/^public\//, '')] : [])));
    const forCard = new Set(FOR_CARDS.map((file) => basePath + file.replace(/^public\//, '')));
    expect([...all].filter((path) => !path.startsWith(`${basePath}icons/`) && !art.has(path) && !forCard.has(path)).sort(), 'the credits show the link preview, and no page another picture').toEqual([...drawings, `${basePath}${game.site.previewImage}`].sort());
    expect([...all].filter((path) => path.startsWith(`${basePath}art/`) && !art.has(path)), 'a file of art/ that is not on the record on a ground').toEqual([]);
    // A file of ai/ is asked for only as a picture of the list, whose entry says that the model made it and names no ground.
    const listed = sources.filter((entry) => FOR_CARDS.includes(entry.file ?? ''));
    expect(listed.length).toBe(FOR_CARDS.length);
    for (const entry of listed) expect([entry.madeByModel?.model, entry.ground], entry.file).toEqual([forCards.model, undefined]);
    expect([...all].filter((path) => path.startsWith(`${basePath}ai/`) && !forCard.has(path)), 'a file of ai/ that is not a picture of the list').toEqual([]);
    // The views of this test hold no entry with such a picture: the credits alone asked for one.
    expect([...all].some((path) => forCard.has(path)), 'the credits show the pictures a model made for cards').toBe(FOR_CARDS.length > 0);
    // The link-preview picture is a file of public/, named with the site's whole address.
    for (const one of seen) expect(one.preview, 'the picture a link to the page is shown with').toBe(`${game.site.origin}${basePath}${game.site.previewImage}`);

    // The credits name what a model made first, under a heading of its own: the drawings, the link
    // preview, the symbols, the two ornaments, the frame of a card and the pictures for cards, each with
    // the model, its credit line and the owner's ruling. A line of a symbol or of the frame ends with
    // what it holds nothing of; every other line with what it is not.
    const made = page.locator('[data-credits] [data-model]');
    await expect(made).toHaveCount(1);
    await expect(made.locator('h2, h3').first()).toHaveText(text('credits.model.title'));
    const byModel = sources.filter((entry) => entry.madeByModel !== undefined);
    const symbols = byModel.filter((entry) => entry.file?.startsWith('public/icons/'));
    // Every icon of the config is a symbol that a model drew, but the two marks of a second language:
    // those are an artist's work each, of an open set (e2e/everdell.spec.ts holds them to their entries).
    const marks = Object.values(game.marks ?? {}).map((mark) => `public/icons/${mark}.svg`);
    expect(marks.length).toBe(2);
    expect(symbols.length).toBe(Object.keys(game.icons).length - marks.length);
    expect(byModel.filter((entry) => marks.includes(entry.file ?? ''))).toEqual([]);
    const frame = byModel.filter((entry) => entry.ornament?.styleSheet === 'src/game/frame.css');
    expect(frame.length).toBe(1);
    expect(byModel.length).toBe(Object.keys(drawn.drawings).length + 3 + symbols.length + frame.length + listed.length);
    for (const entry of byModel) await expect(made.locator(`[data-credit="${entry.file ?? entry.title}"]`), entry.title).toHaveCount(1);
    await expect(made.locator('[data-model-by]').first()).toHaveText(`written as code by the AI model ${drawn.model}`);
    // The pictures for cards stand together, with the model that generated them said once, and never as written in code.
    const generated = made.locator('[data-credit-group]').filter({ has: page.locator('[data-credit^="public/ai/"]') });
    await expect(generated).toHaveCount(FOR_CARDS.length > 0 ? 1 : 0);
    if (FOR_CARDS.length > 0) {
      await expect(generated.locator('[data-credit^="public/ai/"]')).toHaveCount(FOR_CARDS.length);
      await expect(generated.locator('[data-model-by]')).toHaveText(`generated by the AI model ${forCards.model}`);
      await expect(generated.locator('[data-credit-line]')).toHaveText(text('es.ai.credit'));
      // Each is whole in its small box of the list, which the kit has a picture fill: nothing cuts into one.
      const cut = await generated.locator('[data-credit^="public/ai/"] img').evaluateAll((images) => images.filter((image) => getComputedStyle(image).objectFit !== 'contain').length);
      expect(cut, 'small pictures of the credits page that are cut').toBe(0);
      await expect(generated.locator('[data-credit^="public/ai/"] img')).toHaveCount(FOR_CARDS.length);
    }
    const lines = await made.locator('[data-credit-line]').allInnerTexts();
    for (const line of lines) expect(line).toMatch(/AI-made for this site.* (Not the game's art|No file of the game is in it)\.$/);
    for (const credit of new Set(symbols.map((entry) => entry.credit))) expect(lines.filter((line) => line === credit), 'a line of the symbols, said once for those that share it').toHaveLength(1);
    await expect(made.locator('[data-permission-by]').first()).toContainText('Matej Cief');
    await expect(made).toContainText('not offered for reuse');
    // Nothing a model made stands in a list that names a licence.
    await expect(page.locator('[data-credits] [data-open] li').filter({ hasText: 'AI-made' })).toHaveCount(0);
    // No list of pictures under a licence: the cards' art stands under its own heading, with no licence
    // (e2e/everdell.spec.ts), and nothing a model made stands there. The one list of icons under a
    // licence has the two marks, and no symbol.
    await expect(page.locator('[data-credits] [data-open="art"]')).toHaveCount(0);
    await expect(page.locator('[data-credits] [data-ground] [data-credit]').filter({ hasText: 'AI-made' })).toHaveCount(0);
    await expect(page.locator('[data-credits] [data-open="site"]')).toHaveCount(0);
    expect(await page.locator('[data-credits] [data-open="icon"] [data-credit]').evaluateAll((entries) => entries.map((entry) => (entry as HTMLElement).dataset.credit))).toEqual(marks);
  });

  test('the link preview is the file of the record, and what a browser shows of the page it was set from: the trees, the sprig, the name and the sentence', async ({ browser, request, baseURL }) => {
    // A link preview is shown where no page of the site is, so the sentence about what a model made
    // stands in the picture. `npm run drawn:make` shows a browser a page that holds the two drawings,
    // the two fonts, the name and the sentence, and saves what it shows. This does the same, and
    // compares: the file that is served is that picture.
    const served = await request.get(`${basePath}${game.site.previewImage}`);
    expect(served.headers()['content-type']).toBe('image/jpeg');
    const file = await served.body();
    expect(`public/${game.site.previewImage}`).toBe(drawn.preview.file);
    expect({ bytes: file.length, sha256: sha256(file) }, 'the file as served is not the one on the record').toEqual({ bytes: drawn.preview.bytes, sha256: drawn.preview.sha256 });
    expect({ name: drawn.preview.name, sentence: drawn.preview.sentence }).toEqual({ name: game.site.name, sentence: SENTENCE });

    // The page of the record, from the script that wrote it (a module of the site's own: no types of it are read here).
    const script = new URL('../src/game/make-drawn.mjs', import.meta.url).href;
    const { made } = (await import(script)) as { made: (css: string) => { page: string } };
    const shownPage = made(readFileSync(new URL('../src/game/theme.css', import.meta.url), 'utf8')).page;
    expect(sha256(shownPage), 'the page a browser is shown today is not the one on the record: run "npm run drawn:make"').toBe(drawn.preview.page);

    const context = await browser.newContext({ viewport: { width: drawn.preview.width, height: drawn.preview.height }, deviceScaleFactor: 1, serviceWorkers: 'block' });
    await context.route(ANALYTICS, (route) => route.abort());
    await keepAtHome(context, baseURL);
    const page = await context.newPage();
    // The page holds all it shows: whatever it asked for would be something that is not on the record.
    const asked: string[] = [];
    await page.route('**/*', (route) => {
      asked.push(route.request().url());
      return route.abort();
    });
    await page.setContent(shownPage);
    await page.evaluate(() => document.fonts.ready);
    await page.locator('img').evaluate((image: HTMLImageElement) => image.decode());
    expect(asked, 'the page of the link preview asked for something').toEqual([]);
    // Its words: the name of the site and the sentence, in two fonts of the site, each inside the picture.
    const words = await page.evaluate(() => ({
      text: document.body.innerText.replace(/\s+/g, ' ').trim(),
      fonts: [...document.fonts].map((face) => face.status),
      inside: [...document.querySelectorAll('h1, p span')].map((element) => {
        const range = document.createRange();
        range.selectNodeContents(element);
        const box = range.getBoundingClientRect();
        return box.left >= 0 && box.right <= innerWidth && box.top >= 0 && box.bottom <= innerHeight;
      }),
      lines: document.querySelectorAll('p span').length,
    }));
    expect(words.text).toBe(`${game.site.name} ${SENTENCE}`);
    expect(words.fonts).toEqual(['loaded', 'loaded']);
    expect(words.inside).toEqual([true, true, true]);
    expect(words.lines, 'each of the two sentences on a line of its own').toBe(2);

    // What the browser shows, against the file: both are drawn onto a canvas and compared point by point.
    // Three numbers say how far they are apart:
    //   far    the share of points whose brightness differs by more than 48 (of 255);
    //   spot   the most such points in one square of 16 by 16;
    //   tint   how far one of the three colours is off, on average over the picture.
    // The limits stand between what was measured for a picture that is the same to the eye and for one
    // that is not, on the build of Chromium that set the file (its headless shell, which is what
    // `npm run drawn:make` and these tests start):
    //   - the same page again, and the system's fonts set with any style of hinting: the same bytes;
    //   - letters smoothed in colour (fontconfig rgba=rgb), another rasteriser (swiftshader):
    //     far 0, spot 0, tint 0.06 and 0.01;
    //   - a word of the second line changed ("None of them is" as "All of them are", "One of them is",
    //     "Some of them is"; "art." as "arc.", "is" as "in"), or its full stop left out: far 0.32 % to
    //     0.51 %. A word of the first line: 0.77 % to 1.07 %. The sentence 1 px lower: 0.55 %;
    //   - one letter that keeps the width of its line ("are" as "ate"): far 0.009 %, spot 52. Two
    //     letters changed round ("is" as "si"): spot 81;
    //   - the ink 8 (of 255) lighter or darker: tint 0.36 and 0.33. Black: 1.8. As bright and bluer: 1.7;
    //   - the sprig left out or the dark page's: far 0.9 %. The trees of the dark page: 95 %.
    // Not held: a full stop set as a comma (spot 7), the ink 4 lighter (tint 0.18).
    // A browser that sets the letters elsewhere is told from a changed word by nothing here, and
    // fails: Chromium's full browser in place of its headless shell (far 0.91 %), the shell without
    // hinting (0.70 %), a system that hints by itself or does not smooth letters (fontconfig
    // autohint 1.42 %, antialias off 0.55 %).
    const again = await page.screenshot({ type: 'jpeg', quality: drawn.preview.quality });
    const differ = await page.evaluate(
      async ({ one, other, width, height }) => {
        const pixels = async (bytes: string) => {
          const image = new Image();
          image.src = `data:image/jpeg;base64,${bytes}`;
          await image.decode();
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const pen = canvas.getContext('2d')!;
          pen.drawImage(image, 0, 0);
          return { size: [image.naturalWidth, image.naturalHeight], data: pen.getImageData(0, 0, width, height).data };
        };
        const [a, b] = [await pixels(one), await pixels(other)];
        const SQUARE = 16;
        const across = Math.ceil(width / SQUARE);
        const squares = new Uint16Array(across * Math.ceil(height / SQUARE));
        const sums = [0, 0, 0];
        let far = 0;
        for (let y = 0; y < height; y += 1) {
          for (let x = 0; x < width; x += 1) {
            const at = (y * width + x) * 4;
            const [red, green, blue] = [b.data[at]! - a.data[at]!, b.data[at + 1]! - a.data[at + 1]!, b.data[at + 2]! - a.data[at + 2]!];
            sums[0]! += red;
            sums[1]! += green;
            sums[2]! += blue;
            if (Math.abs(0.299 * red + 0.587 * green + 0.114 * blue) > 48) {
              far += 1;
              squares[Math.floor(y / SQUARE) * across + Math.floor(x / SQUARE)]! += 1;
            }
          }
        }
        const points = width * height;
        return { sizes: [a.size, b.size], far: far / points, spot: Math.max(...squares), tint: Math.max(...sums.map((sum) => Math.abs(sum / points))) };
      },
      { one: file.toString('base64'), other: again.toString('base64'), width: drawn.preview.width, height: drawn.preview.height },
    );
    expect(differ.sizes).toEqual([[1200, 630], [1200, 630]]);
    const set = 'the served picture is not what this browser shows of the page on the record. Other words, another drawing or another colour, or a browser that sets letters otherwise than the one "npm run drawn:make" starts';
    expect(differ.far, `${set}: the share of points whose brightness is far off`).toBeLessThan(0.001);
    expect(differ.spot, `${set}: the most such points in one square of 16 by 16`).toBeLessThanOrEqual(16);
    expect(differ.tint, `${set}: how far a colour is off on average (0 to 255)`).toBeLessThan(0.2);
    await context.close();
  });
});

// ------------------------------------------------------------------ what stands above the list

/**
 * Where the first card may begin, in px from the top of the page, by the width of the window: for each
 * list the widths from which a limit holds, each up to the next. A limit: what stands above the list
 * may take less room, never more. The numbers are the places measured on the build at every width from
 * 320 to 1920 px, rounded up. A stretch of widths narrower than 8 px in which the list begins higher
 * than in a neighbour has that neighbour's limit; one in which it begins lower than in both keeps its
 * own.
 * Under 760 px the page is loaded on a narrow screen, where the filters are folded away; from 760 px on
 * a wide one, where they stand open above the list. From 1280 px the games stand in the header's row
 * and take no row of their own.
 *
 * Each list has the steps of three kinds of window, because a row wraps by the width of the page, and
 * a window that keeps 15 px for its scrollbar has a page that much narrower:
 *   strip   keeps the strip and has a mouse: the wide screen's project
 *   touch   keeps no strip and has a finger, under which the chips of the open filters are taller: the
 *           phone's project
 *   mouse   keeps no strip and has a mouse: a window that the wide screen's project opens for it. Under
 *           760 px nothing above the list goes by the pointer (e2e/everdell.spec.ts holds that), and
 *           its steps are those of `touch`
 * Each kind goes through all the widths.
 */
type Steps = readonly (readonly [from: number, limit: number])[];
type Limits = { narrow: Steps; wide: Steps };
type Kind = 'strip' | 'touch' | 'mouse';
const KINDS: Record<Kind, string> = {
  strip: 'in a window that keeps a strip for its scrollbar',
  touch: 'in a window without a strip for a scrollbar, with a finger',
  mouse: 'in a window without a strip for a scrollbar, with a mouse',
};
const LISTS: Record<string, { path: string; strip: Limits; touch: Limits; mouse: Pick<Limits, 'wide'> }> = {
  // The list of all three, by the address that names the three: the plain address shows a first visit Everdell's base game.
  'all three': {
    path: whole,
    strip: {
      narrow: [[320, 472], [336, 434], [360, 408], [483, 339], [522, 329], [600, 343], [606, 329]],
      wide: [[760, 520], [954, 485], [1280, 425]],
    },
    touch: {
      narrow: [[320, 472], [321, 434], [344, 403], [360, 408], [466, 387], [480, 339], [507, 329]],
      wide: [[760, 629], [771, 579], [1001, 529], [1280, 469]],
    },
    mouse: { wide: [[760, 520], [939, 485], [1280, 425]] },
  },
  Everdell: {
    path: '?game=everdell',
    strip: {
      narrow: [[320, 471], [336, 433], [360, 406], [522, 396], [544, 348], [600, 362], [606, 348]],
      wide: [[760, 940], [803, 876], [827, 806], [891, 736], [983, 701], [1000, 651], [1200, 631], [1208, 596], [1235, 561], [1280, 501]],
    },
    touch: {
      narrow: [[320, 471], [321, 433], [343, 401], [360, 406], [507, 396], [529, 348]],
      wide: [[760, 1148], [788, 1084], [846, 1034], [864, 984], [884, 950], [917, 900], [1004, 770], [1200, 750], [1229, 700], [1280, 640]],
    },
    mouse: { wide: [[760, 940], [788, 876], [812, 806], [876, 736], [968, 701], [1000, 651], [1200, 596], [1229, 561], [1280, 501]] },
  },
  'Everdell, the base game': {
    path: '?game=everdell&box=base',
    strip: {
      narrow: [[320, 471], [336, 433], [349, 401], [360, 406], [522, 396], [544, 348], [600, 362], [606, 348]],
      wide: [[760, 870], [789, 835], [803, 736], [827, 701], [899, 631], [1102, 616], [1200, 526], [1280, 466]],
    },
    touch: {
      narrow: [[320, 471], [321, 433], [334, 401], [360, 406], [507, 396], [529, 348]],
      wide: [[760, 1048], [788, 984], [808, 934], [846, 834], [890, 750], [1140, 720], [1200, 650], [1229, 600], [1280, 540]],
    },
    mouse: { wide: [[760, 870], [774, 835], [788, 736], [812, 701], [884, 631], [1087, 616], [1185, 581], [1200, 526], [1280, 466]] },
  },
  Duo: {
    path: '?game=duo',
    strip: {
      narrow: [[320, 471], [336, 433], [352, 401], [360, 406], [522, 396], [544, 348], [600, 362], [606, 348]],
      wide: [[760, 485], [803, 421], [989, 386], [1280, 326]],
    },
    touch: {
      narrow: [[320, 471], [321, 433], [337, 401], [360, 406], [507, 396], [529, 348]],
      wide: [[760, 514], [788, 450], [1026, 400], [1280, 340]],
    },
    mouse: { wide: [[760, 485], [788, 421], [974, 386], [1280, 326]] },
  },
  Emerland: {
    path: '?game=emerland',
    strip: {
      narrow: [[320, 471], [336, 433], [351, 401], [360, 406], [522, 396], [544, 348], [600, 362], [606, 348]],
      wide: [[760, 430], [803, 386], [1280, 326]],
    },
    touch: {
      narrow: [[320, 471], [321, 433], [336, 401], [360, 406], [507, 396], [529, 348]],
      wide: [[760, 444], [788, 400], [1280, 340]],
    },
    mouse: { wide: [[760, 430], [788, 386], [1280, 326]] },
  },
  'Everdell with "works with" on': {
    path: '?game=everdell&with=base-farm',
    strip: {
      narrow: [[320, 608], [343, 549], [360, 554], [361, 506], [462, 485], [522, 475], [544, 427], [600, 458], [606, 444], [659, 396]],
      wide: [[760, 707], [803, 644], [899, 594], [912, 573], [956, 553], [1000, 573], [1145, 538], [1200, 483], [1280, 423]],
    },
    touch: {
      narrow: [[320, 608], [328, 549], [346, 501], [360, 506], [447, 485], [507, 475], [529, 427], [600, 444], [644, 396]],
      wide: [[760, 895], [768, 795], [788, 732], [884, 668], [897, 647], [992, 627], [1000, 647], [1200, 527], [1280, 467]],
    },
    mouse: { wide: [[760, 707], [788, 644], [884, 594], [897, 573], [941, 553], [1000, 573], [1130, 538], [1185, 503], [1200, 483], [1280, 423]] },
  },
  // Two views of Everdell in which a filter is not drawn, because it has no value left to offer: the
  // forest cards have no trait, and the promo cards neither a trait nor a kind to choose. The kit gives
  // the room of such a filter to the others. A rule that sets three columns there leaves one of them
  // empty, and the filters that show wrap in two thirds of their room: the list would begin 35 to 100 px
  // lower from 1229 px, where the kinds' column is the wider one while all three filters show.
  'the forest cards of Everdell': {
    path: '?game=everdell&kind=forest',
    strip: {
      narrow: [[320, 519], [336, 481], [360, 485], [361, 437], [522, 428], [544, 380], [600, 410], [606, 396], [661, 348]],
      wide: [[760, 675], [803, 631], [827, 596], [891, 561], [1000, 631], [1020, 596], [1099, 561], [1200, 526], [1280, 466]],
    },
    touch: {
      narrow: [[320, 519], [321, 481], [346, 433], [360, 437], [507, 428], [529, 380], [600, 396], [646, 348]],
      wide: [[760, 794], [788, 750], [864, 700], [928, 650], [1000, 750], [1069, 700], [1148, 650], [1200, 600], [1280, 540]],
    },
    mouse: { wide: [[760, 675], [788, 631], [812, 596], [876, 561], [1000, 631], [1005, 596], [1084, 561], [1200, 526], [1280, 466]] },
  },
  'the promo cards of Everdell': {
    path: '?game=everdell&box=promo',
    strip: {
      narrow: [[320, 471], [336, 433], [350, 401], [360, 406], [522, 396], [544, 348], [600, 362], [606, 348]],
      wide: [[760, 640], [789, 605], [803, 526], [1000, 631], [1102, 596], [1179, 561], [1200, 491], [1231, 456], [1280, 396]],
    },
    touch: {
      narrow: [[320, 471], [321, 433], [335, 401], [360, 406], [507, 396], [529, 348]],
      wide: [[760, 744], [788, 700], [808, 650], [840, 600], [1000, 750], [1140, 700], [1200, 550], [1280, 490]],
    },
    mouse: { wide: [[760, 640], [774, 605], [788, 526], [990, 491], [1000, 631], [1087, 596], [1164, 561], [1186, 526], [1200, 491], [1216, 456], [1280, 396]] },
  },
};

test('the first card stands no lower than its limit, at every width and in every list', async ({ page, browser, baseURL }, testInfo) => {
  test.setTimeout(EVERY_WIDTH ? 3_600_000 : 300_000);
  // Each project goes through all the widths in its own kind of window, and the wide screen's project
  // then in the kind that neither is.
  const own = page.viewportSize()!;
  const kinds: [kind: Kind, shown: Page][] = testInfo.project.name === 'desktop' ? [['strip', page], ['mouse', await withoutStrip(browser, baseURL)]] : [['touch', page]];
  const low: string[] = [];
  for (const [kind, shown] of kinds) {
    const place = () =>
      shown.evaluate(async () => {
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
        const item = document.querySelector('.kit-grid__item');
        return item ? Math.round((item.getBoundingClientRect().top + window.scrollY) * 10) / 10 : 0;
      });
    await openGrid(shown);
    // The kind is what its name says: the steps of another kind would be the wrong limits.
    const is = await shown.evaluate(() => ({ strip: window.innerWidth > document.documentElement.getBoundingClientRect().width, finger: matchMedia('(pointer: coarse)').matches }));
    expect(is, KINDS[kind]).toEqual({ strip: kind === 'strip', finger: kind === 'touch' });
    for (const [list, limits] of Object.entries(LISTS)) {
      const { path } = limits;
      const narrow = limits[kind === 'mouse' ? 'touch' : kind].narrow;
      const wide = limits[kind].wide;
      const limitAt = (width: number) => (width < 760 ? narrow : wide).findLast(([from]) => from <= width)![1];
      const open = async () => {
        await openGrid(shown, path);
        await expect(shown.locator('[data-all-games]'), list).toHaveCount(path === whole ? 1 : 0);
        await shown.evaluate(() => document.fonts.ready);
        // The place settles with the fonts and the pictures above the list.
        await expect.poll(place, { message: list, timeout: 5000 }).toBeGreaterThan(0);
        await shown.waitForLoadState('load');
      };
      // The list as it is loaded on the project's own screen.
      await shown.setViewportSize(own);
      await open();
      const loaded = await place();
      if (loaded > limitAt(own.width)) low.push(`${list}, loaded at ${own.width} px ${KINDS[kind]}: the first card begins at ${loaded.toFixed(1)} px, its limit is ${limitAt(own.width)}`);
      // And as the window is taken through the widths: near both ends of every stretch of widths and at its
      // middle, or at every width (`THEME_WIDTHS=all`). A wrap that comes 2 px sooner or later on another
      // machine's letters is no fault. A stretch too narrow for that is read at its middle: the list
      // begins lower there than beside it, so such a wrap finds a place within the limit. The narrow
      // widths in a page that was loaded narrow, the wide ones in a page that was loaded wide: a page
      // that is loaded narrow and made wider keeps its filters folded.
      for (const [steps, loadAt, last] of [[narrow, 320, 759], [wide, 1280, 1920]] as const) {
        await shown.setViewportSize({ width: loadAt, height: own.height });
        await open();
        for (const [at, [from, limit]] of steps.entries()) {
          const to = (steps[at + 1]?.[0] ?? last + 1) - 1;
          const middle = Math.round((from + to) / 2);
          const widths = EVERY_WIDTH ? Array.from({ length: to - from + 1 }, (_, more) => from + more) : to - from < 4 ? [middle] : [...new Set([from + 2, middle, to - 2])];
          for (const width of widths) {
            await shown.setViewportSize({ width, height: own.height });
            const top = await place();
            if (top > limit) low.push(`${list} at ${width} px ${KINDS[kind]}: the first card begins at ${top.toFixed(1)} px, its limit is ${limit}`);
          }
        }
      }
    }
    if (shown !== page) await shown.context().close();
  }
  expect(low.slice(0, 20), `the first card begins lower than its limit (${low.length} places)`).toEqual([]);
});
