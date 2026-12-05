/**
 * The look of the two pages, in a browser, on the production build.
 *
 * Behind the top of every page stand trees: a drawing for the light page and one for the dark page
 * (src/game/drawn/, written by `npm run drawn:make`), and words stand on them. test/theme.test.mjs works
 * out the colours as they are written. This spec reads the page as it is painted:
 *   - the pixels under every word that stands on the drawing, against the word's ink: 4.5:1 or more;
 *   - the round button that says what a model made: with the keyboard, with a pointer on a first visit,
 *     and its sentence word for word in the footer of every page;
 *   - the pictures a page asks for: each a file of public/ with its entry, or a drawing on the record
 *     as AI-made;
 *   - what stands above the list: the first card is no lower than its limit.
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import type { Browser, BrowserContext, Page } from '@playwright/test';
import { ANALYTICS, basePath, cardPath, expect, game, openGrid, sources, test } from './fixtures.ts';

const text = (key: string) => game.texts.en![key]!;
/** The sentence as the owner worded it. The page has it from `es.info.sentence`; this is the wording that text is held to. */
const SENTENCE = 'The background and the ornaments are AI-made for this site. None of them is the game\'s art.';
const drawn = JSON.parse(readFileSync(new URL('../data/drawn.json', import.meta.url), 'utf8')) as {
  author: string;
  drawings: Record<string, { file: string; author: string; theme: 'light' | 'dark'; sha256: string; words: string[] }>;
};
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
 * theme.css; below 1000 and 1100 px the drawings stop growing with the window).
 * `THEME_WIDTHS=all npx playwright test e2e/theme.spec.ts` reads every width from 320 to 1920:
 * that takes about ten minutes of a processor's time and is run when a drawing, a palette or the top
 * of the page changes.
 */
const EDGES = [359, 360, 390, 399, 400, 560, 561, 599, 600, 759, 760, 999, 1000, 1099, 1100, 1199, 1200, 1279, 1280];
const EVERY_WIDTH = process.env.THEME_WIDTHS === 'all';
const WIDTHS = [...new Set([...Array.from({ length: EVERY_WIDTH ? 1601 : 101 }, (_, at) => 320 + at * (EVERY_WIDTH ? 1 : 16)), ...EDGES])].sort((a, b) => a - b);
/** The same in four parts, so that four browsers read side by side. */
const BANDS: readonly (readonly [from: number, to: number])[] = [[320, 719], [720, 1119], [1120, 1519], [1520, 1920]];
/** A few widths for the views that are read less closely: a small phone, the two test screens, a tablet, and the widest. */
const SOME_WIDTHS = [320, 390, 600, 768, 1000, 1280, 1600, 1920];
/** The height of the window while the words are read: the taller drawing (the dark page's at 1920 px) ends above it. */
const TALL = 900;

interface Picture {
  readonly width: number;
  readonly height: number;
  readonly channels: number;
  readonly data: Buffer;
}

/** A PNG as its pixels: eight bits a channel, with or without transparency, not interlaced, as a browser saves a screenshot. */
function pixelsOf(file: Buffer): Picture {
  let width = 0;
  let height = 0;
  let channels = 0;
  const packed: Buffer[] = [];
  for (let at = 8; at < file.length; ) {
    const length = file.readUInt32BE(at);
    const name = file.toString('latin1', at + 4, at + 8);
    const body = file.subarray(at + 8, at + 8 + length);
    if (name === 'IHDR') {
      width = body.readUInt32BE(0);
      height = body.readUInt32BE(4);
      channels = body[9] === 6 ? 4 : body[9] === 2 ? 3 : 0;
      if (body[8] !== 8 || channels === 0 || body[12] !== 0) throw new Error(`a PNG of a kind this test does not read: depth ${body[8]}, colour type ${body[9]}, interlace ${body[12]}`);
    } else if (name === 'IDAT') packed.push(body);
    at += 12 + length;
  }
  const raw = inflateSync(Buffer.concat(packed));
  const stride = width * channels;
  const data = Buffer.alloc(stride * height);
  for (let row = 0; row < height; row += 1) {
    const filter = raw[row * (stride + 1)]!;
    const from = row * (stride + 1) + 1;
    const to = row * stride;
    for (let at = 0; at < stride; at += 1) {
      const left = at >= channels ? data[to + at - channels]! : 0;
      const up = row > 0 ? data[to + at - stride]! : 0;
      const upLeft = row > 0 && at >= channels ? data[to + at - stride - channels]! : 0;
      let value = raw[from + at]!;
      if (filter === 1) value += left;
      else if (filter === 2) value += up;
      else if (filter === 3) value += (left + up) >> 1;
      else if (filter === 4) {
        const guess = left + up - upLeft;
        const [byLeft, byUp, byUpLeft] = [Math.abs(guess - left), Math.abs(guess - up), Math.abs(guess - upLeft)];
        value += byLeft <= byUp && byLeft <= byUpLeft ? left : byUp <= byUpLeft ? up : upLeft;
      }
      data[to + at] = value & 255;
    }
  }
  return { width, height, channels, data };
}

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
  // The drawing is as wide as the page, and below a width of its own it stops getting smaller (theme.css, `body`).
  const least = Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--es-backdrop-width'));
  return { ends: Math.ceil(Math.max(document.documentElement.clientWidth, least) * tallForWide), page: getComputedStyle(document.body).backgroundColor, drawing: true };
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
    // The drawing is in the picture: its sky, in the corner at the top left, is not the colour of the page.
    // A busy browser paints the page's colour first and the drawing a moment later; a picture taken in
    // between would have every word on a plain ground, and nothing would have been read.
    const sky = () => pageColour.some((value, channel) => picture.data[(picture.width + 1) * picture.channels + channel] !== value);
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

/** Reads one view at each of the widths, in the window as it is resized: the page is loaded once. */
async function readAt(page: Page, theme: Theme, widths: readonly number[], where: string): Promise<void> {
  const faint: string[] = [];
  const none: number[] = [];
  for (const width of widths) {
    await page.setViewportSize({ width, height: TALL });
    const found = await read(page, `${where} at ${width} px`, await page.evaluate(drawingBehind, TALL_FOR_WIDE[theme]));
    faint.push(...found.faint);
    if (found.lines === 0 || found.onDrawing === 0) none.push(width);
  }
  expect(faint.slice(0, 12), `${where}: words that do not read on what is under them (${faint.length})`).toEqual([]);
  // The test reads something: at every width words stand on the drawing itself.
  expect(none, `${where}: widths at which no words were found on the drawing`).toEqual([]);
}

/** The colour of the light page, as a browser names it (`--kit-bg` of theme.css, which is `themeColor.light` of the config). */
const LIGHT_PAGE = `rgb(${[1, 3, 5].map((at) => Number.parseInt(game.site.themeColor.light.slice(at, at + 2), 16)).join(', ')})`;

/** A page as a visitor without scripts gets it: what the build wrote, with the style sheet. */
async function withoutScripts(browser: Browser, theme: Theme): Promise<{ context: BrowserContext; page: Page; elsewhere: string[] }> {
  const context = await browser.newContext({ javaScriptEnabled: false, colorScheme: theme, viewport: { width: 1280, height: TALL }, serviceWorkers: 'block' });
  await context.route(ANALYTICS, (route) => route.abort());
  const page = await context.newPage();
  const elsewhere: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).hostname !== '127.0.0.1') elsewhere.push(request.url());
  });
  return { context, page, elsewhere };
}

test.describe('the words on the trees', () => {
  // The window is resized through the widths in one browser: the wide screen's project does that, and
  // the phone's project reads its own screen in the test of the views below.
  for (const theme of THEMES) {
    for (const [from, to] of BANDS) {
      const widths = WIDTHS.filter((width) => width >= from && width <= to);

      test(`a list with everything above it open reads at 4.5:1 on the ${theme} page, from the pixels under the words, ${from} to ${to} px`, async ({ page }, testInfo) => {
        test.skip(testInfo.project.name !== 'desktop', 'the widths are gone through in the wide screen\'s project');
        test.setTimeout(EVERY_WIDTH ? 900_000 : 120_000);
        await page.emulateMedia({ colorScheme: theme });
        // Everdell has the most above its list, and the open note pushes the rest down over the trees.
        await openGrid(page, '?game=everdell&with=base-farm');
        await page.locator('[data-missing] summary').click();
        await page.evaluate(() => document.fonts.ready);
        await readAt(page, theme, widths, 'Everdell, the note open');
      });
    }

    test(`every other view reads at 4.5:1 on the ${theme} page, from the pixels under the words`, async ({ page, browser, baseURL, watch }, testInfo) => {
      test.setTimeout(240_000);
      const widths = testInfo.project.name === 'desktop' ? SOME_WIDTHS : [page.viewportSize()!.width];
      await page.emulateMedia({ colorScheme: theme });
      await openGrid(page);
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

      // Without scripts: the light page, whichever the visitor asks for.
      const plain = await withoutScripts(browser, theme);
      for (const [path, name] of [['', 'the front page'], ['credits/', 'the credits'], ['no-such-page/', 'the page "not found"']] as const) {
        await plain.page.goto(`${baseURL}${basePath}${path}`);
        await plain.page.evaluate(() => document.fonts.ready);
        await readAt(plain.page, 'light', widths, `${name} without scripts`);
      }
      expect(plain.elsewhere, 'requests to another host').toEqual([]);
      await plain.context.close();
    });
  }

  for (const [from, to] of BANDS) {
    const widths = WIDTHS.filter((width) => width >= from && width <= to);

    test(`a page written at build time reads at 4.5:1 without scripts, where it is the light page for every visitor, ${from} to ${to} px`, async ({ browser, baseURL }, testInfo) => {
      test.skip(testInfo.project.name !== 'desktop', 'the widths are gone through in the wide screen\'s project');
      test.setTimeout(EVERY_WIDTH ? 900_000 : 120_000);
      // Such a page has no sheet and no bar: its heading, its text, its links and the notice stand on the page
      // itself. The kit's script chooses the dark page: without it a visitor who asks for the dark one gets the light one.
      const { context, page, elsewhere } = await withoutScripts(browser, 'dark');
      await page.goto(`${baseURL}${cardPath('nightweave-plot:web-levy')}`);
      await page.evaluate(() => document.fonts.ready);
      expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe(LIGHT_PAGE);
      await readAt(page, 'light', widths, 'an entry\'s page without scripts');
      expect(elsewhere, 'requests to another host').toEqual([]);
      await context.close();
    });
  }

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
  const footerLine = (page: Page) => page.locator('.kit-footer [data-part="footer"] [data-ai-made]');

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
    await expect(about(page).locator('a')).toHaveText(text('footer.credits') ?? 'Credits');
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

  test('the footer of every page has the same sentence, word for word, once', async ({ page, watch }) => {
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
      // Once in the footer, and no second wording of it anywhere on the page.
      const said = await page.locator('body').evaluate((body) => (body as HTMLElement).innerText.split('AI-made').length - 1);
      expect(said, `${name}: "AI-made" on the page`).toBe(path === 'credits/' ? 4 : 1);
    }
    // The footer's line stands above the footer's row of links, in the foot's ink, and is not smaller than the notice's paragraphs.
    const sizes = await page.locator('.kit-footer').evaluate((footer) => {
      const line = footer.querySelector('[data-ai-made]')!;
      const notice = footer.querySelectorAll('.kit-footer__notice')[1]!;
      return { line: getComputedStyle(line).fontSize, notice: getComputedStyle(notice).fontSize, ink: getComputedStyle(line).color, foot: getComputedStyle(footer).color, order: line.compareDocumentPosition(footer.querySelector('.kit-footer__links')!) & Node.DOCUMENT_POSITION_FOLLOWING };
    });
    expect(sizes.line).toBe(sizes.notice);
    expect(sizes.ink).toBe(sizes.foot);
    expect(sizes.order).toBeTruthy();
  });

  test('on a first visit the round button, the games and the theme are each hit at their middle', async ({ page }, testInfo) => {
    // A first visit: nothing is kept in the browser, and the site asks nothing (it counts no visits).
    const sizes = testInfo.project.name === 'desktop' ? [{ width: 1280, height: 800 }, { width: 1000, height: 800 }, { width: 1920, height: 1080 }] : [page.viewportSize()!];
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
  test('a page asks for files of public/ with their entry and for the drawings on the record as AI-made, and for no other picture', async ({ page, request }) => {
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
      const screen = page.viewportSize()!;
      if (screen.width < 400) {
        // On a screen that narrow the sprig beside the name is left out, and its file is not asked for: a wider one asks.
        await page.setViewportSize({ width: 600, height: screen.height });
        await openGrid(page);
        await expect(page.locator('.kit-header__name a')).toBeVisible();
        await page.waitForLoadState('networkidle');
        await page.setViewportSize(screen);
      }
      // The picture of a search that finds nothing, and the symbols of a text.
      await page.goto(`${basePath}?find=zzzzqq`);
      await expect(page.locator('.kit-empty')).toBeVisible();
      seen.push(await named());
      await page.goto(`${cardPath('nightweave-plot:web-levy')}?game=everdell`);
      await expect(page.locator('dialog.kit-dialog')).toBeVisible();
      seen.push(await named());
      // The credits show every file once more, each as it comes into view.
      await page.goto(`${basePath}credits/`);
      await expect(page.locator('[data-credits]')).toBeVisible();
      for (const picture of await page.locator('[data-credits] img').all()) {
        await picture.scrollIntoViewIfNeeded();
        await picture.evaluate((image: HTMLImageElement) => image.decode().catch(() => undefined));
      }
      seen.push(await named());
    }
    await page.waitForLoadState('networkidle');
    expect(seen.map((one) => one.inline), 'a drawing in the page itself (svg, canvas)').toEqual(seen.map(() => 0));
    expect(seen.flatMap((one) => one.data), 'a picture written into the page as data').toEqual([]);

    const onRecord = new Set(sources.flatMap((entry) => (entry.file ? [basePath + entry.file.replace(/^public\//, '')] : [])));
    const drawings = new Map(Object.entries(drawn.drawings).map(([name, drawing]) => [drawing.sha256, name]));
    const found = new Set<string>();
    const stray: string[] = [];
    for (const path of asked) {
      if (onRecord.has(path)) continue;
      // A file the style sheet names is served under a name of the build's: it is told by what is in it.
      const name = drawings.get(createHash('sha256').update(await (await request.get(path)).body()).digest('hex'));
      if (name && path.startsWith(`${basePath}app/`)) found.add(name);
      else stray.push(path);
    }
    expect(stray, 'pictures the page asked for that are on no record').toEqual([]);
    expect(asked.size).toBeGreaterThan(Object.keys(game.icons).length);
    // Each drawing of the record is on one of the two pages, and each is on the record as AI-made.
    expect([...found].sort()).toEqual(Object.keys(drawn.drawings).sort());
    for (const [name, drawing] of Object.entries(drawn.drawings)) expect([name, drawing.author]).toEqual([name, 'AI-made']);
    expect(drawn.author).toBe('AI-made');
    // The site icon and the link-preview picture are files of public/ too.
    for (const one of seen) {
      expect(onRecord.has(new URL(one.icon).pathname), one.icon).toBe(true);
      expect(onRecord.has(new URL(one.preview).pathname), one.preview).toBe(true);
    }

    // The credits name them once: AI-made, made for this site, not the game's art, under the licence of the code.
    const entry = page.locator('[data-credits] [data-open="software"] li').filter({ hasText: 'AI-made' });
    await expect(entry).toHaveCount(1);
    await expect(entry.locator('strong')).toHaveText('The background and the ornaments');
    await expect(entry).toContainText('(AI-made)');
    await expect(entry.locator('[data-credit-line]')).toHaveText(/^AI-made for this site, written as code: .+ None of them is the game's art\.$/);
    await expect(entry).toContainText('made for this site');
    await expect(entry.locator('a[href="https://spdx.org/licenses/MIT.html"]')).toHaveText('MIT');
    await expect(page.locator('[data-credits] li').filter({ hasText: 'AI-made' })).toHaveCount(1);
  });
});

// ------------------------------------------------------------------ what stands above the list

/**
 * The first card's place, in px from the top of the page, by the width of the window: the list of all
 * three, Everdell, Duo, Emerland. A limit: what stands above the list may take less room, never more.
 * From 1280 px the games stand in the header's row and take no row of their own.
 */
const FIRST_CARD: Record<string, readonly (readonly [width: number, all: number, everdell: number, duo: number, emerland: number])[]> = {
  phone: [
    [320, 424, 425, 425, 425],
    [360, 360, 360, 360, 360],
    [390, 360, 360, 360, 360],
    [414, 360, 360, 360, 360],
    [600, 343, 314, 314, 314],
  ],
  desktop: [
    [768, 522, 933, 443, 388],
    [850, 522, 808, 423, 388],
    [1000, 487, 653, 388, 388],
    [1100, 487, 653, 388, 388],
    [1280, 425, 501, 326, 326],
    [1440, 425, 501, 326, 326],
    [1920, 425, 501, 326, 326],
  ],
};

test('the first card stands no lower than its limit, at every width and in every list', async ({ page }, testInfo) => {
  test.setTimeout(180_000);
  const low: string[] = [];
  await openGrid(page);
  for (const [width, ...limits] of FIRST_CARD[testInfo.project.name] ?? []) {
    await page.setViewportSize({ width, height: page.viewportSize()!.height });
    for (const [at, list] of ['', 'everdell', 'duo', 'emerland'].entries()) {
      // The plain address shows all three while no game is remembered: the game of the list before is forgotten first.
      if (!list) await page.evaluate(() => localStorage.clear());
      await openGrid(page, list ? `?game=${list}` : '');
      await expect(page.locator('[data-all-games]'), `${list || 'all three'} at ${width} px`).toHaveCount(list ? 0 : 1);
      await page.evaluate(() => document.fonts.ready);
      const limit = limits[at]!;
      // The place settles with the fonts and the pictures above the list.
      const place = () => page.locator('.kit-grid__item').first().evaluate((item) => item.getBoundingClientRect().top + window.scrollY);
      await expect.poll(place, { message: `${list || 'all three'} at ${width} px`, timeout: 5000 }).toBeGreaterThan(0);
      await page.waitForLoadState('load');
      const top = Math.round((await place()) * 10) / 10;
      if (top > limit) low.push(`${list || 'all three'} at ${width} px: the first card begins at ${top.toFixed(1)} px, its limit is ${limit}`);
    }
  }
  expect(low).toEqual([]);
});
