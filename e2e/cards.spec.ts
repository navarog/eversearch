/**
 * The cards in the printed card's frame, in a browser, on the production build.
 *
 * The 48 critters and constructions of Everdell's base game are drawn in the frame of the printed card,
 * with the card's own picture behind every part of it (src/game/PrintedCard.tsx, frame.css), and a forest
 * location as a board on its post. This spec reads the cards as they are painted, in the list and
 * opened, on the light and on the dark page, at the width of each test screen:
 *   - every part of the frame at its place, by the table of the printed card (frame/geometry.ts), as a
 *     share of the card's width; the name on its band and the text on its sheet;
 *   - the cost boards under each other in the order of the cost, with one gap between any two, on each
 *     of the 48 and for costs no printed card has: one to four boards, in every order;
 *   - no part of a face shows the ground: the page is pictured with the ground under the picture in one
 *     colour and in another, and inside a card's outline the two pictures are the same;
 *   - no picture and no words outside their card;
 *   - under every card the credit of its picture, and under an opened card the sentence after it, in
 *     an ink that reads; the way to the card's own page;
 *   - under an opened card the sentence on where its frame was read, with the day as the site's
 *     English writes that day: the month first;
 *   - the sign OPEN's rim shows, by a floor, and darkens nothing;
 *   - a picture is asked for when its card comes near the screen, and is a file on the record.
 *   - a press on the credit under a card, which is no control, and then Tab goes on from that card: the
 *     kit's test of it finds no card whole on a phone's screen at the place it scrolls a list of printed
 *     cards to. With the art off a card has no credit, every place of it is its link, and nothing is pressed.
 *   - a box whose only tall entries would be its few forest locations keeps the lower place, each
 *     forest location as words on a sheet that fit it; opened, and in a list of forest locations alone,
 *     it is a board, also when the one list turns into the other in the page.
 *   - a symbol the frame has no drawing for and the record describes in a sentence stands as a few
 *     words in its box, inside the text sheet, with the record's words for a screen reader.
 *   - a text of the list that needs more room than its sheet has is cut at a whole line, never through
 *     one: in a list opened by its address while the sign above a text is still on its way, after a
 *     reload far down the list, and when the words grow after the card is drawn.
 * And with the art switched off (src/game/shown.ts): no page asks for a file of art/, the build has
 * none, and each card shows the words of what its picture shows in the picture's place.
 *
 * Two pictures of one page are never held to each other to the pixel. A browser paints a card with a
 * blended part (the sign's rim, on the Inn and the Post Office) through a layer of its own, and a pixel
 * beside such a card can differ by 1 or 2 of 255 from one picture to the next; a long list of pictures
 * is painted a little differently each time. So every limit here is coarse (a ground that shows differs
 * by all of 255), and a place that shows the ground is pictured again before it counts.
 */
import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { BANNER_EDGED } from '../src/game/frame/edge.ts';
import { HEIGHT, U, costBoards } from '../src/game/frame/geometry.ts';
import { RESOURCES, SHORT_FOR, pieces, splitPrinted, type Resource } from '../src/game/frame/text.ts';
import { SHEET_HEIGHT, isFramed } from '../src/game/place.ts';
import type { SiteCard } from '../src/game/transform.ts';
import { ANALYTICS, basePath, cardPath, cards, expect, onGround, openFilters, openGrid, walkList } from './fixtures.ts';
import { keepAtHome, test, text } from './home.ts';
import { pixelsOf, type Picture } from './png.ts';

const json = <T>(file: string) => JSON.parse(readFileSync(new URL(`../${file}`, import.meta.url), 'utf8')) as T;
const printed = new Map(json<{ cards: { id: string; type: 'critter' | 'construction'; cost: Partial<Record<Resource, number>>; page: string; open?: string; text: string; read: string }[] }>('data/printed.json').cards.map((card) => [card.id, card]));
const pictureWords = json<{ cards: Record<string, string> }>('data/picture-words.json').cards;

/** The 48, and the list a first visit shows, which holds them: Everdell's base game. */
const entries = cards as unknown as readonly SiteCard[];
const framed = entries.filter((card) => isFramed(card) && card.kind !== 'forest');
const LIST = '?game=everdell&box=base';
const boards = entries.filter((card) => card.game === 'everdell' && card.box === 'base' && card.kind === 'forest');
/** Whether this build shows the art: the kit hands the entries of the pictures on only then. */
const SHOWN = onGround.length > 0;
const creditOf = (file: string) => onGround.find((entry) => entry.file === `public/art/${file}`);

const THEMES = ['light', 'dark'] as const;
/** The window while the cards are read: as wide as the test screen, and tall, so that few pictures of the page show every card whole. */
const TALL = 1800;
const STEP = 1100;

/** What is held, as numbers of the test's own. */
const TOLERANCE = 0.002; // of the card's width: 1.5 px of the printed card's picture, half a pixel on a card 264 px wide
const FLOORS = { signpostHigh: 16, bannerHigh: 15 }; // real px: 10 px capitals and their room
const EDGE = 0.00341; // the banner's light edge, of the card's width (2.5 px of the print), and 1 px at the least
const SHOWS = 96; // of 255: a pixel whose red or green differs by more between the two grounds shows the ground
const INSET = 1.5; // px: on a card's outermost pixels a browser blends its edge with the page
const TAKES = 3; // a place that shows the ground is pictured again, so many times in all
/** The sign's rim: where it lies on a picture, so many of the pixels of the sign's box are lighter with it by more than `by` of 255. */
const RIM = { by: 32, least: 0.04, darker: 8 };
/** The rim's drawing hidden. Not the rim's element: it carries the blend, and without it a browser paints the card another way. */
const NO_RIM = '.ec-open-rim img { visibility: hidden !important; }';
// Of 255: two pictures of the sign's box with the rim are one picture when no pixel differs by more.
// Measured: none differs at all between two pictures of a card painted whole, and 20 to 71 px differ, by
// up to 16, between a card painted whole and one painted in part (the test of the rim says what that is).
const AT_REST = 2;
const INK = 4.5; // the credit's ink on its ground
const NAME_OFF = 0.008; // of the card's width: how far the middle of the name may lie from the middle of its band (0.0041 at the most over the 48, from 320 to 1280 px)
const GAP = 0.1; // px: how far a gap between two cost boards may lie from the table's, and from the card's other gaps (0.02 at the most over the 48 on both test screens)

type Place = { left: number; top: number; width: number; height: number };
type Box = { left: number; right: number; top: number; bottom: number; footToTop: number; footToBottom: number } | null;
interface Frame {
  id: string;
  type: string;
  art: string;
  edged: boolean;
  width: number;
  high: number;
  /** The face in the window, in px. */
  at: Place;
  clips: boolean;
  inCard: boolean;
  picture: Box;
  more: Box;
  pictures: { src: string; loaded: boolean; lazy: boolean }[];
  words: string | null;
  stem: Box;
  post: Box;
  planks: (NonNullable<Box> & { resource: string })[];
  gem: Box;
  symbol: Box;
  roots: Box;
  lobe: Box;
  open: Box;
  openSign: Box;
  openAt: Place | null;
  rim: Box;
  rimBlend: string | null;
  band: Box;
  name: Box;
  text: Box;
  coin: Box;
  box: Box;
  roll: Box;
  banner: Box;
  portrait: Box;
  face: boolean;
  outside: string[];
  credit: string | null;
  creditKind: string | null;
  ink: [string, string] | null;
  original: { href: string; rel: string; height: number; hit: boolean } | null;
}

/** Runs in the page: every framed card of a place, its parts as shares of the card's width counted from the face's upper left corner. */
function readFrames(scope: string): Frame[] {
  const root = document.querySelector(scope);
  if (!root) return [];
  return [...root.querySelectorAll<HTMLElement>('figure.ec:not(.ft)')].map((card) => {
    const face = card.querySelector<HTMLElement>('.ec-face')!;
    const fr = face.getBoundingClientRect();
    const w = fr.width;
    const drawn = (el: Element | null): el is HTMLElement => !!el && getComputedStyle(el).display !== 'none';
    const box = (el: Element | null) => {
      if (!drawn(el)) return null;
      const r = el.getBoundingClientRect();
      return { left: (r.left - fr.left) / w, right: (r.right - fr.left) / w, top: (r.top - fr.top) / w, bottom: (r.bottom - fr.top) / w, footToTop: (fr.bottom - r.top) / w, footToBottom: (fr.bottom - r.bottom) / w };
    };
    const q = (selector: string) => card.querySelector(selector);
    const sheet = (card.closest('.kit-card') ?? card).getBoundingClientRect();
    const within = (r: DOMRect, of: DOMRect) => r.left >= of.left - 0.5 && r.right <= of.right + 0.5 && r.top >= of.top - 0.5 && r.bottom <= of.bottom + 0.5;
    const lettered = '.ec-name, .ec-post, .ec-banner, .ec-kind, .ec-small, .ec-words, .ec-flavour, .ec-coin, .ec-aka, .ec-pic, figcaption';
    const sign = q('.ec-open');
    const signAt = drawn(sign) ? sign.getBoundingClientRect() : null;
    const rim = q('.ec-open-rim');
    const caption = drawn(q('figcaption')) ? q('figcaption') : null;
    /** The first ground under an element that is a colour. */
    const groundOf = (el: Element) => {
      for (let at: Element | null = el; at; at = at.parentElement) {
        const colour = getComputedStyle(at).backgroundColor;
        if (!/^(rgba\(0, 0, 0, 0\)|transparent)$/.test(colour)) return colour;
      }
      return getComputedStyle(document.documentElement).backgroundColor;
    };
    const link = (card.closest('.kit-card') ?? card).querySelector<HTMLAnchorElement>('a.ec-original');
    const linkAt = link?.getBoundingClientRect();
    const under = linkAt ? document.elementFromPoint(linkAt.left + linkAt.width / 2, linkAt.top + linkAt.height / 2) : null;
    return {
      id: card.dataset.card ?? '',
      type: card.dataset.type ?? '',
      art: card.dataset.art ?? '',
      edged: card.hasAttribute('data-edge'),
      width: w,
      high: fr.height / w,
      at: { left: fr.left, top: fr.top, width: fr.width, height: fr.height },
      // A picture reaches past the face's foot on purpose (its second copy): the face cuts it off, and stands inside its card.
      clips: getComputedStyle(face).overflowX === 'hidden' && getComputedStyle(face).overflowY === 'hidden',
      inCard: within(fr, sheet),
      picture: box(q('img.ec-art')),
      more: box(q('img.ec-more')),
      pictures: [...card.querySelectorAll<HTMLImageElement>('img.ec-art, img.ec-more, .ec-portrait--face img')].map((img) => ({ src: new URL(img.currentSrc || img.src).pathname, loaded: img.complete && img.naturalWidth > 0, lazy: img.loading === 'lazy' })),
      words: q('.ec-pic__short')?.textContent ?? null,
      stem: box(q('.ec-stem')),
      post: box(q('.ec-post')),
      planks: [...card.querySelectorAll<HTMLElement>('.ec-plank')].map((plank) => ({ resource: plank.dataset.resource ?? '', ...box(plank)! })),
      gem: box(q('.ec-gem')),
      symbol: box(q('.ec-gem img')),
      roots: box(q('.ec-roots')),
      lobe: box(q('.ec-lobe')),
      open: box(sign),
      openSign: box(q('.ec-open img')),
      openAt: signAt ? { left: signAt.left, top: signAt.top, width: signAt.width, height: signAt.height } : null,
      rim: box(rim),
      rimBlend: rim ? getComputedStyle(rim).mixBlendMode : null,
      band: box(q('.ec-band')),
      name: box(q('.ec-name')),
      text: box(q('.ec-words')),
      coin: box(q('.ec-coin')),
      box: box(q('.ec-box')),
      roll: box(q('.ec-roll')),
      banner: box(q('.ec-banner')),
      portrait: box(q('.ec-portrait')),
      face: !!q('.ec-portrait--face img'),
      outside: [...card.querySelectorAll<HTMLElement>(lettered)].filter(drawn).filter((el) => el.getBoundingClientRect().width > 0 && !within(el.getBoundingClientRect(), sheet)).map((el) => el.className || el.tagName.toLowerCase()),
      credit: caption?.textContent ?? null,
      creditKind: caption?.getAttribute('data-ground') ?? null,
      ink: caption ? [getComputedStyle(caption).color, groundOf(caption)] : null,
      original: link && linkAt ? { href: link.href, rel: link.rel, height: linkAt.height, hit: !!under && link.contains(under) } : null,
    };
  });
}

/** What the cost boards are held against: the card, its boards as they are painted, and the parts no board may touch. */
type Costed = Pick<Frame, 'id' | 'type' | 'width' | 'high' | 'planks' | 'band' | 'gem' | 'lobe' | 'open'>;

/**
 * The cost boards of one card that do not stand as the table has them (`costBoards` in frame/geometry.ts):
 * a board for each resource of `cost`, in that order; each at its place, to TOLERANCE of the card's
 * width, so a construction's first begins where the print has the twigs' board, whatever its resource
 * is, a critter's one board stands where the print has it, and each other board a gap under the one
 * before it; every gap the table's and the card's gaps one length, to GAP px; each board whole on the
 * card; and no board on another, on the name's band, on the gem of the type symbol, on the copy marks
 * or on the sign OPEN. A board that had a place of its own by its resource, or a margin, fails here.
 */
function costFaults(c: Costed, cost: readonly string[], drawn = ''): string[] {
  const at = `${c.id}${drawn} at ${Math.round(c.width)} px`;
  const got = c.planks.map((plank) => plank.resource);
  if (got.join(' ') !== cost.join(' ')) return [`${at}: cost boards for "${got.join(', ')}", where the cost is "${cost.join(', ')}"`];
  const found: string[] = [];
  const want = costBoards(c.type === 'critter' ? 'critter' : 'construction', cost);
  const touched: [string, Box][] = [["the name's band", c.band], ['the gem of the type symbol', c.gem], ['the copy marks', c.lobe], ['the sign OPEN', c.open]];
  c.planks.forEach((plank, turn) => {
    const board = `the cost board ${turn + 1} of ${cost.length} (${plank.resource})`;
    for (const edge of ['left', 'right', 'top', 'bottom'] as const) {
      if (Math.abs(plank[edge] - want[turn]![edge]) > TOLERANCE) found.push(`${at}: ${board}, ${edge}: ${plank[edge].toFixed(4)} of the card's width, held at ${want[turn]![edge].toFixed(4)}`);
    }
    if (plank.left < 0 || plank.right > 1 || plank.top < 0 || plank.bottom > c.high) found.push(`${at}: ${board} does not lie whole on the card`);
    for (const [name, part] of touched) {
      if (part && plank.left < part.right && plank.right > part.left && plank.top < part.bottom && plank.bottom > part.top) found.push(`${at}: ${board} lies on ${name}`);
    }
    if (turn === 0) return;
    // The gap to the board above: the table's, and the same as the card's first.
    const gap = (plank.top - c.planks[turn - 1]!.bottom) * c.width;
    if (gap <= 0) found.push(`${at}: ${board} lies on the board above it`);
    if (Math.abs(gap - U.costConstruction.gap * c.width) > GAP) found.push(`${at}: above ${board} lie ${gap.toFixed(2)} px, where the gap between two boards is ${(U.costConstruction.gap * c.width).toFixed(2)} px (${U.costConstruction.gap} of the card's width)`);
    const first = (c.planks[1]!.top - c.planks[0]!.bottom) * c.width;
    if (Math.abs(gap - first) > GAP) found.push(`${at}: above ${board} lie ${gap.toFixed(2)} px, and ${first.toFixed(2)} px above the card's second board: the gaps are not one length`);
  });
  return found;
}

/** Every way to put one to four of `left` in a row: each choice of them, in each order. */
const arrangements = (left: readonly Resource[]): Resource[][] => left.flatMap((resource) => [[resource], ...arrangements(left.filter((other) => other !== resource)).map((rest) => [resource, ...rest])]);

/**
 * Every cost a card's column can be handed: one to four of the four resources, in every order. A card's
 * component draws a cost in the record's order (RESOURCES); the boards stand by their turn in the column,
 * so a cost in any other order is held to the same rule.
 */
const COSTS: readonly (readonly Resource[])[] = arrangements(RESOURCES);

/**
 * Runs in the page: draws each cost on one framed card of a place, in the place of the card's own boards
 * and the way the card's component draws a cost (a board for each resource, in the cost's column, with the
 * component's class for it and the resource in `data-resource`), and reads the card with each. The style
 * sheet sets the boards, as it sets the card's own, which are put back before anything else happens.
 */
function withCosts([scope, costs]: [string, readonly (readonly string[])[]]): { own: string[]; read: Costed[] } {
  const card = document.querySelector<HTMLElement>(scope)!;
  const fr = card.querySelector<HTMLElement>('.ec-face')!.getBoundingClientRect();
  const w = fr.width;
  const box = (el: Element | null) => {
    if (!el || getComputedStyle(el).display === 'none') return null;
    const r = el.getBoundingClientRect();
    return { left: (r.left - fr.left) / w, right: (r.right - fr.left) / w, top: (r.top - fr.top) / w, bottom: (r.bottom - fr.top) / w, footToTop: (fr.bottom - r.top) / w, footToBottom: (fr.bottom - r.bottom) / w };
  };
  const critter = card.dataset.type === 'critter';
  const own = [...card.querySelectorAll<HTMLElement>('.ec-plank')];
  const column = own[0]!.parentElement!;
  const read: Costed[] = [];
  for (const cost of costs) {
    const made = cost.map((resource) => {
      const plank = own[0]!.cloneNode(true) as HTMLElement;
      plank.className = `ec-plank ec-plank--${critter ? 'critter' : resource}`;
      plank.dataset.resource = resource;
      return plank;
    });
    for (const plank of own) plank.remove();
    column.append(...made);
    read.push({
      id: card.dataset.card ?? '',
      type: card.dataset.type ?? '',
      width: w,
      high: fr.height / w,
      planks: made.map((plank) => ({ resource: plank.dataset.resource ?? '', ...box(plank)! })),
      band: box(card.querySelector('.ec-band')),
      gem: box(card.querySelector('.ec-gem')),
      lobe: box(card.querySelector('.ec-lobe')),
      open: box(card.querySelector('.ec-open')),
    });
    for (const plank of made) plank.remove();
    column.append(...own);
  }
  return { own: own.map((plank) => `${plank.className} / ${plank.dataset.resource}`), read };
}

/** Every part of one card that is not at its place: the table of the printed card, held to TOLERANCE of the card's width. */
function misplaced(c: Frame): string[] {
  const found: string[] = [];
  const critter = c.type === 'critter';
  const w = c.width;
  const hold = (piece: string, edge: string, want: number, got: number, mode: 'at' | 'least' | 'most' = 'at') => {
    const off = got - want;
    const holds = mode === 'at' ? Math.abs(off) <= TOLERANCE : mode === 'least' ? off >= -TOLERANCE : off <= TOLERANCE;
    if (!holds) found.push(`${c.id} at ${Math.round(w)} px: ${piece}, ${edge}: ${got.toFixed(4)} of the card's width, held ${mode === 'at' ? 'at' : `${mode} at`} ${want.toFixed(4)}`);
  };
  const four = (piece: string, got: Box, want: { left: number; right: number; top: number; bottom: number }) => {
    if (!got) return void found.push(`${c.id} at ${Math.round(w)} px: ${piece}: not drawn`);
    for (const edge of ['left', 'right', 'top', 'bottom'] as const) hold(piece, edge, want[edge], got[edge]);
  };
  // The picture: the whole card, and under it the same picture once more, from two real pixels above the first one's end to the card's foot.
  if (c.art === 'shown') {
    four('the picture', c.picture, { left: 0, right: 1, top: 0, bottom: HEIGHT });
    if (!c.more) found.push(`${c.id}: the picture's second copy is not drawn`);
    else {
      hold("the picture's second copy", 'top', HEIGHT - 2 / w, c.more.top);
      hold("the picture's second copy", "reaches the card's foot", c.high, c.more.bottom, 'least');
    }
  } else if (c.picture || c.more) found.push(`${c.id}: a picture is drawn while the art is off`);
  const wide = U.stem.wide[critter ? 'critter' : 'construction'];
  four('the post', c.stem, { left: U.stem.middle - wide / 2, right: U.stem.middle + wide / 2, top: U.stem.top, bottom: U.stem.bottom });
  if (critter) {
    // The signpost keeps its left end and its top, is 16 px high at the least and grows to the right with a longer name.
    if (!c.post) found.push(`${c.id}: the signpost is not drawn`);
    else {
      hold('the signpost', 'left', U.post.left, c.post.left);
      hold('the signpost', 'top', U.post.top, c.post.top);
      hold('the signpost', 'bottom', U.post.top + Math.max(FLOORS.signpostHigh / w, U.post.bottom - U.post.top), c.post.bottom);
      hold('the signpost', 'right', U.post.right, c.post.right, 'least');
    }
    // A critter's one board is where the print has it.
    if (c.planks.length !== 1) found.push(`${c.id}: ${c.planks.length} cost boards on a critter`);
    for (const plank of c.planks) four('the cost board', plank, U.costCritter.plank);
  }
  // The cost boards: one for each resource the record has the card cost, in the cost's order, each at its place.
  found.push(...costFaults(c, RESOURCES.filter((resource) => (printed.get(c.id)?.cost[resource] ?? 0) > 0)));
  four('the gem', c.gem, U.gem);
  four('the type symbol in the gem', c.symbol, U.symbol);
  four('the roots', c.roots, U.roots);
  // The sign OPEN: on the two cards whose print has it, with its rim under it in the same box; on no other.
  if (printed.get(c.id)?.open) {
    four('the sign OPEN', c.open, U.open);
    four("the sign OPEN's drawing", c.openSign, U.open);
    four("the sign OPEN's rim", c.rim, U.open);
    if (c.rimBlend !== 'lighten') found.push(`${c.id}: the sign's rim is blended "${c.rimBlend}": it is to show the lighter of its tone and what lies under it`);
  } else if (c.open || c.rim) found.push(`${c.id}: the sign OPEN on a card whose print has none`);
  // The lobe keeps its lower left corner; on a narrow card it grows up and to the right.
  if (!c.lobe) found.push(`${c.id}: the lobe is not drawn`);
  else {
    hold('the lobe', 'left', U.lobe.left, c.lobe.left);
    hold('the lobe', 'bottom', U.lobe.bottom, c.lobe.bottom);
    hold('the lobe', 'right', U.lobe.right + U.own.lobe.wider, c.lobe.right, 'least');
    hold('the lobe', 'top', U.lobe.top, c.lobe.top, 'most');
  }
  four("the name's band", c.band, { left: U.band.drawnFrom, right: U.coin.cx, top: U.band.top, bottom: U.band.bottom });
  // The name lies on its band: inside it on every side, its middle at the band's. A rule that moves the
  // name (a margin, a place of its own, another line height) leaves the band where the table has it.
  if (!c.name) found.push(`${c.id}: the name is not drawn`);
  else if (c.band) {
    hold('the name', "left, inside its band", c.band.left, c.name.left, 'least');
    hold('the name', "right, inside its band", c.band.right, c.name.right, 'most');
    hold('the name', "top, inside its band", c.band.top, c.name.top, 'least');
    hold('the name', "bottom, inside its band", c.band.bottom, c.name.bottom, 'most');
    const off = (c.name.top + c.name.bottom) / 2 - (c.band.top + c.band.bottom) / 2;
    if (Math.abs(off) > NAME_OFF) found.push(`${c.id} at ${Math.round(w)} px: the name's middle lies ${off.toFixed(4)} of the card's width from the middle of its band, held within ${NAME_OFF}`);
  }
  four('the coin', c.coin, { left: U.coin.left, right: U.coin.right, top: U.coin.top, bottom: U.coin.bottom });
  // The text sheet: its sides and its top; its foot and its rolled edge hang from the card's foot.
  if (!c.box || !c.roll) found.push(`${c.id}: the text sheet is not drawn`);
  else {
    hold('the text sheet', 'left', U.box.left, c.box.left);
    hold('the text sheet', 'right', U.box.right, c.box.right);
    hold('the text sheet', 'top', U.box.top, c.box.top);
    hold('the text sheet', "its foot, from the card's foot", HEIGHT - U.box.constructionStopsAt, c.box.footToBottom);
    hold('the text sheet', "the crease of its rolled edge, from the card's foot", HEIGHT - U.box.crease, c.roll.footToTop);
    hold('the text sheet', "the roll's end, from the card's foot", HEIGHT - U.box.bottom, c.roll.footToBottom);
    // The words of the text lie on the sheet, inside it on every side.
    if (!c.text) found.push(`${c.id}: the text is not drawn`);
    else {
      hold('the text', 'left, inside its sheet', c.box.left, c.text.left, 'least');
      hold('the text', 'right, inside its sheet', c.box.right, c.text.right, 'most');
      hold('the text', 'top, inside its sheet', c.box.top, c.text.top, 'least');
      hold('the text', 'bottom, inside its sheet', c.box.bottom, c.text.bottom, 'most');
    }
  }
  if (!critter) {
    // The pairing of a construction hangs from the card's foot: the banner, 15 px high at the least, and the round portrait.
    // A banner with the light edge is wider and higher by the edge, all round.
    const edge = c.edged ? EDGE : 0;
    const around = c.edged ? Math.max(1 / w, EDGE) : 0;
    if (c.edged !== BANNER_EDGED.includes(c.id) && c.art === 'shown') found.push(`${c.id}: the banner's light edge is ${c.edged ? 'drawn' : 'missing'}`);
    if (!c.banner) found.push(`${c.id}: the banner is not drawn`);
    else {
      const high = Math.max(FLOORS.bannerHigh / w, U.banner.bottom - U.banner.top) + 2 * around;
      hold('the banner', 'right', U.banner.right + edge, c.banner.right);
      hold('the banner', "bottom, from the card's foot", HEIGHT - U.banner.bottom - edge, c.banner.footToBottom);
      hold('the banner', "top, from the card's foot", HEIGHT - U.banner.bottom - edge + high, c.banner.footToTop);
      hold('the banner', 'left', U.banner.left - edge, c.banner.left, 'most');
    }
    if (!c.portrait) found.push(`${c.id}: the portrait is not drawn`);
    else {
      hold('the portrait', 'left', U.portrait.left, c.portrait.left);
      hold('the portrait', 'right', U.portrait.right, c.portrait.right);
      hold('the portrait', "top, from the card's foot", HEIGHT - U.portrait.top, c.portrait.footToTop);
      hold('the portrait', "bottom, from the card's foot", HEIGHT - U.portrait.bottom, c.portrait.footToBottom);
    }
  }
  // No picture and no words outside the card: the face cuts off what reaches past it and stands inside its card.
  if (!c.clips) found.push(`${c.id}: the face does not cut off what reaches past it`);
  if (!c.inCard) found.push(`${c.id}: the face reaches out of its card`);
  if (c.outside.length > 0) found.push(`${c.id}: outside the card: ${c.outside.join(', ')}`);
  return found;
}

const lightness = (colour: string) => {
  const [red, green, blue] = (colour.match(/[\d.]+/g) ?? []).map(Number);
  const channel = (value: number) => (value / 255 <= 0.04045 ? value / 255 / 12.92 : ((value / 255 + 0.055) / 1.055) ** 2.4);
  return 0.2126 * channel(red!) + 0.7152 * channel(green!) + 0.0722 * channel(blue!);
};
const contrast = (one: string, other: string) => (Math.max(lightness(one), lightness(other)) + 0.05) / (Math.min(lightness(one), lightness(other)) + 0.05);

/** What a card says of its picture, and what it does not: the credit under it, the pictures it asks for, or the words in the picture's place. */
function said(c: Frame, variant: 'grid' | 'full'): string[] {
  const found: string[] = [];
  const card = framed.find((one) => one.id === c.id)!;
  if (!SHOWN) {
    if (c.art !== 'off' || c.pictures.length > 0 || c.credit !== null) found.push(`${c.id}: the art is off, and the card has a picture or a credit`);
    if (!c.words || c.words !== pictureWords[c.id]) found.push(`${c.id}: in the picture's place stand the words "${c.words}", not what its picture shows`);
    return found;
  }
  const entry = creditOf(String(card.picture));
  if (!entry?.ground) return [`${c.id}: its picture has no entry on a ground`];
  if (c.art !== 'shown' || c.words !== null) found.push(`${c.id}: the art is shown, and the card has words in the picture's place`);
  // Under the card: the credit, and under an opened card the sentence about the ground after it. Word for word the entry's.
  const want = variant === 'grid' ? entry.credit : `${entry.credit} ${entry.ground.words}`;
  if (c.credit !== want || c.creditKind !== variant) found.push(`${c.id}: under the card stands "${c.credit}", not "${want}"`);
  if (c.ink && contrast(...c.ink) < INK) found.push(`${c.id}: the credit's ink ${c.ink[0]} on ${c.ink[1]} is ${contrast(...c.ink).toFixed(2)}:1`);
  // Every picture of the card is a file of art/ with its entry; in the list it waits until the card is near the screen.
  for (const picture of c.pictures) {
    const file = picture.src.startsWith(`${basePath}art/`) ? picture.src.slice(`${basePath}art/`.length) : null;
    if (!file || !creditOf(file)) found.push(`${c.id}: a picture that is no file of art/ on the record: ${picture.src}`);
    if (picture.lazy !== (variant === 'grid')) found.push(`${c.id}: ${picture.src} is ${picture.lazy ? '' : 'not '}loaded late`);
  }
  if (c.pictures.length < 2) found.push(`${c.id}: ${c.pictures.length} pictures, where the card has its picture and its second copy`);
  if (c.face !== (creditOf(`${String(card.picture).replace(/-\d+\.webp$/, '')}-face.webp`) !== undefined)) found.push(`${c.id}: the portrait ${c.face ? 'shows a face that is not on the record' : 'does not show its face'}`);
  if (variant === 'full') {
    // The way to the card's own page: a link under the opened card that tells that page nothing, 44 px high under a finger.
    const page = printed.get(c.id)!.page;
    if (!c.original || c.original.href !== page || c.original.rel !== 'noreferrer') found.push(`${c.id}: the link "${text('frame.original')}" is missing, or leads elsewhere than to the card's page`);
    else {
      if (!c.original.hit) found.push(`${c.id}: the link "${text('frame.original')}" is not hit at its middle`);
      if (c.original.height < 44 - 0.5) found.push(`${c.id}: the link "${text('frame.original')}" is ${c.original.height} px high`);
    }
  }
  return found;
}

const frames = (page: Page) => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));

/** Waits until the pictures of the cards that are in the window have loaded and are ready to be painted. */
async function settled(page: Page, scope: string): Promise<void> {
  await page.waitForFunction((place) => {
    const inWindow = [...document.querySelectorAll<HTMLImageElement>(`${place} figure.ec .ec-face img`)].filter((img) => {
      const at = img.closest('.ec-face')!.getBoundingClientRect();
      return at.bottom > 0 && at.top < innerHeight;
    });
    return inWindow.every((img) => img.complete && img.naturalWidth > 0);
  }, scope);
  await page.evaluate(async (place) => {
    await Promise.all([...document.querySelectorAll<HTMLImageElement>(`${place} figure.ec .ec-face img`)].filter((img) => img.complete).map((img) => img.decode().catch(() => null)));
  }, scope);
  await frames(page);
}

/** A picture of the window, or of a part of it, with where its first pixel lies in the window. */
type Shot = Picture & { x: number; y: number };

/** A rule of the test's own put into the page, and two frames for the page to be painted with it. */
async function styled(page: Page, rule: string): Promise<void> {
  await page.evaluate((css) => {
    const style = document.getElementById('cards-spec') ?? document.head.appendChild(Object.assign(document.createElement('style'), { id: 'cards-spec' }));
    style.textContent = css;
  }, rule);
  await frames(page);
}

/** The window, or a part of it, pictured with a rule of the test's own in the page. */
async function pictured(page: Page, rule: string, part?: Place): Promise<Shot> {
  await styled(page, rule);
  // A part is pictured with a pixel's room around it, on whole pixels.
  const clip = part ? { x: Math.max(0, Math.floor(part.left) - 1), y: Math.max(0, Math.floor(part.top) - 1), width: Math.ceil(part.width) + 3, height: Math.ceil(part.height) + 3 } : undefined;
  return { ...pixelsOf(await page.screenshot({ scale: 'css', animations: 'disabled', caret: 'hide', ...(clip ? { clip } : {}) })), x: clip?.x ?? 0, y: clip?.y ?? 0 };
}

/**
 * The ground in a colour: the page, the card's sheet, and the card's tint, which is the colour under its
 * picture. The disc of a construction that has no face to show is a part of the frame filled with the
 * tint: it gets a colour of its own, so that it does not count as ground.
 */
const ground = (colour: string) =>
  `html, body, .kit-card, figure.ec { background: ${colour} !important; } .ec { --ec-tint: ${colour} !important; } .ec-portrait:not(.ec-portrait--face) { background: #808080 !important; }`;

/** How many pixels inside a face's outline (its box with its rounded corners, INSET px smaller) differ between two pictures by more than SHOWS in red or green. */
function showing(one: Shot, other: Shot, at: Place, corner: number): number {
  const [left, top, right, bottom] = [at.left - one.x + INSET, at.top - one.y + INSET, at.left - one.x + at.width - INSET, at.top - one.y + at.height - INSET];
  const round = Math.max(0, corner - INSET);
  const inside = (x: number, y: number) => {
    if (x < left || x > right || y < top || y > bottom) return false;
    const [cx, cy] = [x < left + round ? left + round : x > right - round ? right - round : x, y < top + round ? top + round : y > bottom - round ? bottom - round : y];
    return (x - cx) ** 2 + (y - cy) ** 2 <= round * round;
  };
  let count = 0;
  for (let y = Math.max(0, Math.floor(top)); y < Math.min(one.height, Math.ceil(bottom)); y++) {
    for (let x = Math.max(0, Math.floor(left)); x < Math.min(one.width, Math.ceil(right)); x++) {
      if (!inside(x, y) || !inside(x + 1, y + 1)) continue;
      const [a, b] = [(y * one.width + x) * one.channels, (y * other.width + x) * other.channels];
      if (Math.abs(one.data[a]! - other.data[b]!) > SHOWS || Math.abs(one.data[a + 1]! - other.data[b + 1]!) > SHOWS) count += 1;
    }
  }
  return count;
}

/** How many pixels of two pictures of one part differ by more than `by` of 255 in red, green or blue. */
function differing(one: Shot, other: Shot, by: number): number {
  let count = 0;
  for (let pixel = 0; pixel < one.width * one.height; pixel++) {
    const [a, b] = [pixel * one.channels, pixel * other.channels];
    if ([0, 1, 2].some((channel) => Math.abs(one.data[a + channel]! - other.data[b + channel]!) > by)) count += 1;
  }
  return count;
}

/** The cards, of those given, whose face shows the ground in every one of TAKES pictures. */
async function bare(page: Page, faces: readonly Frame[], part?: Place): Promise<string[]> {
  let found: string[] = [];
  for (let take = 0; take < TAKES; take++) {
    const [cyan, magenta] = [await pictured(page, ground('#00ffff'), part), await pictured(page, ground('#ff00ff'), part)];
    found = faces.flatMap((face) => {
      const count = showing(cyan, magenta, face.at, U.own.corner * face.width);
      return count > 0 ? [`${face.id} at ${Math.round(face.width)} px: ${count} px of its face show the ground`] : [];
    });
    if (found.length === 0) break;
  }
  await pictured(page, '');
  return found;
}

const wholeInWindow = (frame: Frame, height: number) => frame.at.top >= 0 && frame.at.top + frame.at.height <= height;

/**
 * The texts of the list's printed cards that reach under their part of the sheet, which hides what
 * reaches out of it. A text that needs more room is cut at a whole line with an ellipsis, so none does;
 * one that does is cut through the middle of a line, with no sign that words are missing. A pixel is
 * allowed for: the count goes by whole pixels.
 */
function cutThrough(): string[] {
  return [...document.querySelectorAll<HTMLElement>('.kit-grid__item figure.ec:not(.ft) .ec-main')].flatMap((main) => {
    const words = main.querySelector<HTMLElement>('.ec-words');
    if (!words) return [];
    const under = words.getBoundingClientRect().bottom - main.getBoundingClientRect().bottom;
    if (under <= 1 && main.scrollHeight <= main.clientHeight) return [];
    const id = main.closest<HTMLElement>('.kit-grid__item')?.dataset.cardId;
    return [`${id}: its text ends ${under.toFixed(1)} px under its part of the sheet (lines counted: ${words.style.getPropertyValue('-webkit-line-clamp') || 'none'})`];
  });
}

/** The signs of a worker space above a text, in the list: whether each has its picture, and its box. */
function workerSigns(): { id: string; there: boolean; width: number; height: number }[] {
  return [...document.querySelectorAll<HTMLImageElement>('.kit-grid__item .ec-main .ec-lead.ec-workersign img')].map((img) => {
    const at = img.getBoundingClientRect();
    return { id: img.closest<HTMLElement>('.kit-grid__item')?.dataset.cardId ?? '', there: img.complete && img.naturalWidth > 0, width: at.width, height: at.height };
  });
}

/**
 * The cards whose text is cut in the list, on each test screen: the printed text needs more room than
 * the sheet of a card in the list has, at the size its words are readable at. Each is whole in the
 * opened card. The list is here so that whoever changes a size of the frame's type or of the sheet
 * sees which cards it costs or gains, and so that what the site's guide says of it stays true.
 * With the art off a card has no credit under it, its face has that room as well, and fewer are cut.
 */
const CUT = {
  shown: {
    wide: ['base:cemetery', 'base:chapel', 'base:clock-tower', 'base:crane', 'base:dungeon', 'base:monastery', 'base:post-office', 'base:university'],
    phone: ['base:cemetery', 'base:chapel', 'base:clock-tower', 'base:dungeon', 'base:university'],
  },
  off: {
    wide: ['base:dungeon'],
    phone: ['base:clock-tower', 'base:dungeon', 'base:university'],
  },
};

/** The count of lines of each text of the list, which is what cuts a text at a whole line: one line for all of them, to compare. */
const counted = () => [...document.querySelectorAll<HTMLElement>('.kit-grid__item figure.ec:not(.ft) .ec-words')].map((words) => `${words.closest<HTMLElement>('.kit-grid__item')?.dataset.cardId}=${words.style.getPropertyValue('-webkit-line-clamp') || 'all'}`).join(' ');

test.describe('the cards in the printed card\'s frame', () => {
  for (const theme of THEMES) {
    test(`the list, ${theme} page: each of the 48 has every part of its frame at its place, its picture over its whole face and its credit under it, and a forest location is a board`, async ({ page }) => {
      test.setTimeout(180_000);
      await page.emulateMedia({ colorScheme: theme });
      await page.setViewportSize({ width: page.viewportSize()!.width, height: TALL });
      await openGrid(page, LIST);
      const read = new Set<string>();
      const whole = new Set<string>();
      const seenBoards = new Set<string>();
      const problems: string[] = [];
      for (let stop = 0; stop < 120; stop++) {
        await settled(page, '.kit-grid');
        const found = await page.evaluate(readFrames, '.kit-grid');
        for (const frame of found) {
          if (read.has(frame.id)) continue;
          read.add(frame.id);
          problems.push(...misplaced(frame), ...said(frame, 'grid'));
        }
        // The cards that stand whole in the window: their pictures are in, and no pixel of a face shows the ground.
        const inWindow = found.filter((frame) => wholeInWindow(frame, TALL) && !whole.has(frame.id));
        for (const frame of inWindow) {
          whole.add(frame.id);
          if (SHOWN && !frame.pictures.every((picture) => picture.loaded)) problems.push(`${frame.id}: a picture of a card in the window has not loaded`);
        }
        if (SHOWN && inWindow.length > 0) problems.push(...(await bare(page, inWindow)));
        // A forest location: a board with its name, and no picture.
        for (const board of await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.kit-grid figure.ec.ft')].map((one) => ({ id: one.closest('[data-card-id]')?.getAttribute('data-card-id') ?? '', board: !!one.querySelector('.ft-board'), name: one.querySelector('.kit-card__title')?.textContent ?? '', pictures: one.querySelectorAll('img:not(.kit-icon):not(.ec-sign)').length })))) {
          if (seenBoards.has(board.id)) continue;
          seenBoards.add(board.id);
          if (!board.board || board.pictures > 0 || board.name !== entries.find((card) => card.id === board.id)?.name) problems.push(`${board.id}: a forest location that is no board with its name, or has a picture`);
        }
        const moved = await page.evaluate((step) => {
          const from = window.scrollY;
          window.scrollBy(0, step);
          return window.scrollY - from;
        }, STEP);
        if (moved < 1) break;
        await frames(page);
      }
      expect(problems).toEqual([]);
      expect([...read].sort()).toEqual(framed.map((card) => card.id).sort());
      expect([...whole].sort(), 'every card stood whole in the window once').toEqual(framed.map((card) => card.id).sort());
      expect([...seenBoards].sort()).toEqual(boards.map((card) => card.id).sort());
    });

    test(`opened, ${theme} page: each of the 48 has every part of its frame at its place, its picture over its whole face, the credit with its sentence under it and the way to the card's own page`, async ({ page }) => {
      test.setTimeout(240_000);
      await page.emulateMedia({ colorScheme: theme });
      await page.setViewportSize({ width: page.viewportSize()!.width, height: TALL });
      await openGrid(page, LIST);
      // The first entries of the list are the 48: critters, then constructions. "Next" leads through them.
      await page.locator('.kit-grid__item .kit-card__title a').first().click();
      const dialog = page.locator('dialog.kit-dialog');
      const next = dialog.getByRole('button', { name: text('dialog.next') });
      const read: string[] = [];
      const problems: string[] = [];
      for (let step = 0; step < framed.length; step++) {
        const figure = dialog.locator('figure.ec:not(.ft)');
        await expect(figure).toHaveCount(1);
        const id = await figure.getAttribute('data-card');
        await figure.locator('.ec-face').evaluate((face) => face.scrollIntoView({ block: 'start' }));
        await settled(page, 'dialog.kit-dialog');
        const [frame] = await page.evaluate(readFrames, 'dialog.kit-dialog');
        read.push(frame!.id);
        problems.push(...misplaced(frame!), ...said(frame!, 'full'));
        if (SHOWN) {
          if (!frame!.pictures.every((picture) => picture.loaded)) problems.push(`${id}: a picture of the opened card has not loaded`);
          if (!wholeInWindow(frame!, TALL)) problems.push(`${id}: the opened card's face is not whole in a window ${TALL} px high`);
          else problems.push(...(await bare(page, [frame!], frame!.at)));
        }
        if (step + 1 < framed.length) {
          await next.click();
          await expect(dialog.locator(`figure.ec[data-card="${id}"]`)).toHaveCount(0);
        }
      }
      expect(problems).toEqual([]);
      expect([...read].sort()).toEqual(framed.map((card) => card.id).sort());
    });

    test(`the sign OPEN on the Inn and the Post Office, ${theme} page: its rim shows where it lies on the picture, and darkens nothing`, async ({ page }) => {
      test.setTimeout(120_000);
      await page.emulateMedia({ colorScheme: theme });
      await page.setViewportSize({ width: page.viewportSize()!.width, height: TALL });
      const signed = framed.filter((card) => printed.get(card.id)?.open);
      expect(signed.map((card) => card.id).sort()).toEqual(['base:inn', 'base:post-office']);
      const problems: string[] = [];
      /** One pair of pictures of the sign's box, with the rim's drawing and without it: the pixels the rim makes lighter by more than RIM.by, and darker by more than RIM.darker. */
      const read = (frame: Frame, where: string, withRim: Shot, without: Shot): string[] => {
        const at = { left: frame.openAt!.left - withRim.x, top: frame.openAt!.top - withRim.y, width: frame.openAt!.width, height: frame.openAt!.height };
        let [lighter, darker, of] = [0, 0, 0];
        for (let y = Math.floor(at.top); y < Math.ceil(at.top + at.height); y++) {
          for (let x = Math.floor(at.left); x < Math.ceil(at.left + at.width); x++) {
            const [a, b] = [(y * withRim.width + x) * withRim.channels, (y * without.width + x) * without.channels];
            const by = [0, 1, 2].map((channel) => withRim.data[a + channel]! - without.data[b + channel]!);
            of += 1;
            if (Math.max(...by) > RIM.by) lighter += 1;
            if (Math.min(...by) < -RIM.darker) darker += 1;
          }
        }
        const found: string[] = [];
        // With the art off the sign lies on the card's light tint, where its rim is not to show at all.
        if (SHOWN && lighter < RIM.least * of) found.push(`${frame.id}, ${where}: the sign's rim makes ${lighter} of the ${of} px of the sign's box lighter by more than ${RIM.by} of 255 (held: ${RIM.least} of them)`);
        if (darker > 0) found.push(`${frame.id}, ${where}: the sign's rim makes ${darker} px darker by more than ${RIM.darker} of 255`);
        return found;
      };
      /**
       * The sign's box pictured with the rim's drawing and without it, the card painted whole each time.
       *
       * After a drawing of a card has changed, a browser paints the box of that drawing again and
       * leaves the rest of the page as it has it, or paints the whole tile of the page around it
       * again: which of the two, it decides at that moment. The gem, its symbol and the lobe
       * lie over the sign and reach out of the rim's box. Painted through that box, the pixels of
       * their edges come out a little other than painted whole (20 to 71 px of the sign's box on the
       * wide screen, by up to 16 of 255). A picture taken after the rim's drawing was hidden or shown
       * is therefore one of two pictures, and a pair of one of each reads an edge of the gem as darker
       * with the rim, which the rim did not make so. (Chromium's switch --disable-partial-raster
       * leaves one picture.) No visitor sees the other one: the page never hides the rim's drawing.
       *
       * So the card is painted anew before each picture: hidden whole and shown again, with the rim's
       * drawing as the picture wants it. That is the picture of a card when it is first painted. A
       * pair counts when the picture with the rim is the same before the one without it and after. A
       * pair that names a problem is taken again, TAKES times in all, and the problem stands when
       * every pair names one.
       */
      const rim = async (frame: Frame, where: string, scope: string) => {
        const away = `${scope} figure.ec[data-card="${frame.id}"] { visibility: hidden !important; }`;
        const anew = async (rule: string) => {
          await styled(page, `${rule} ${away}`);
          return pictured(page, rule, frame.openAt!);
        };
        let found: string[] = [];
        for (let take = 0; take < TAKES; take++) {
          const withRim = await anew('');
          const without = await anew(NO_RIM);
          const again = await anew('');
          const moved = differing(withRim, again, AT_REST);
          found = moved > 0 ? [`${frame.id}, ${where}: ${moved} px of the sign's box differ between two pictures with the rim, one before the picture without it and one after`] : read(frame, where, withRim, without);
          if (found.length === 0) break;
        }
        problems.push(...found);
      };
      for (const card of signed) {
        // In the list, which is searched for the card so that it stands at the top.
        await openGrid(page, `${LIST}&find=${encodeURIComponent(card.name)}`);
        const item = page.locator(`.kit-grid__item[data-card-id="${card.id}"]`);
        await expect(item).toHaveCount(1);
        await item.evaluate((one) => one.scrollIntoView({ block: 'center' }));
        await settled(page, '.kit-grid');
        const listed = (await page.evaluate(readFrames, '.kit-grid')).find((frame) => frame.id === card.id)!;
        expect(listed.openAt, `${card.id}: the sign in the list`).not.toBeNull();
        await rim(listed, 'in the list', '.kit-grid');
        // Opened.
        await item.locator('.kit-card__title a').click();
        const dialog = page.locator('dialog.kit-dialog');
        await expect(dialog.locator(`figure.ec[data-card="${card.id}"]`)).toHaveCount(1);
        await dialog.locator('.ec-open').evaluate((sign) => sign.scrollIntoView({ block: 'center' }));
        await settled(page, 'dialog.kit-dialog');
        const [opened] = await page.evaluate(readFrames, 'dialog.kit-dialog');
        await rim(opened!, 'opened', 'dialog.kit-dialog');
      }
      expect(problems).toEqual([]);
    });
  }

  test('a cost that no printed card has, one to four boards in every order of the four resources, on a critter and on a construction, in the list and opened: every board at its place, one gap between any two, and no board on another, on the band, the gem, the copy marks or the sign OPEN', async ({ page }) => {
    // The 48 have six shapes of cost: berries alone on a critter, and on a construction pebbles, resin
    // and pebbles, twigs and pebbles, twigs and resin, all three. A rule that set those six right and
    // no other (a place for each resource, a place for each of the six) would pass the tests above. So
    // would a rule that set the boards by their resource in the record's order, whatever order a cost
    // names them in: the costs here are in every order, pebbles before twigs among them.
    expect(COSTS.length).toBe(64);
    expect(new Set(COSTS.map((cost) => cost.join(' '))).size).toBe(COSTS.length);
    expect([...new Set(COSTS.map((cost) => cost.length))].sort()).toEqual([1, 2, 3, 4]);
    expect([...new Set(COSTS.map((cost) => cost[0]))].sort()).toEqual([...RESOURCES].sort());
    expect(COSTS.filter((cost) => cost.every((resource, turn) => turn === 0 || RESOURCES.indexOf(resource) > RESOURCES.indexOf(cost[turn - 1]!))).length).toBe(15);
    // A critter, and a construction that has every part a board could lie on: the Inn, with the sign OPEN.
    const critter = framed.find((card) => printed.get(card.id)!.type === 'critter')!;
    const construction = framed.find((card) => printed.get(card.id)!.type === 'construction' && printed.get(card.id)!.open)!;
    const problems: string[] = [];
    let read = 0;
    for (const card of [critter, construction]) {
      const type = printed.get(card.id)!.type;
      const own = RESOURCES.filter((resource) => (printed.get(card.id)!.cost[resource] ?? 0) > 0);
      for (const variant of ['grid', 'full'] as const) {
        // In the list the card is found by its name, so that it is in the page; a card has one width in every list.
        const scope = variant === 'grid' ? `.kit-grid figure.ec[data-card="${card.id}"]` : `dialog.kit-dialog figure.ec[data-card="${card.id}"]`;
        if (variant === 'grid') await openGrid(page, `${LIST}&find=${encodeURIComponent(card.name)}`);
        else await page.goto(cardPath(card.id));
        await expect(page.locator(scope)).toHaveCount(1);
        await frames(page);
        const found = await page.evaluate(withCosts, [scope, COSTS] as [string, readonly (readonly string[])[]]);
        // The boards drawn here have the class the component gives a board: the card's own boards say which that is.
        expect(found.own, `${card.id}: the card's own boards, as its component draws them`).toEqual(own.map((resource) => `ec-plank ec-plank--${type === 'critter' ? 'critter' : resource} / ${resource}`));
        for (const [at, one] of found.read.entries()) {
          read += 1;
          problems.push(...costFaults(one, COSTS[at]!, ` ${variant === 'grid' ? 'in the list' : 'opened'}, with a cost of ${COSTS[at]!.join(', ')}`));
        }
        // The card's own boards stand again as they did.
        const [after] = await page.evaluate(readFrames, variant === 'grid' ? '.kit-grid' : 'dialog.kit-dialog').then((all) => all.filter((frame) => frame.id === card.id));
        problems.push(...costFaults(after!, own, ' after the costs were drawn on it'));
      }
    }
    expect(problems).toEqual([]);
    expect(read).toBe(2 * 2 * COSTS.length);
  });

  test('a picture is asked for when its card comes near the screen, and every file asked for is a picture on the record; with the art off none is asked for and the build has none', async ({ page }) => {
    const asked: string[] = [];
    page.on('request', (request) => {
      const { pathname } = new URL(request.url());
      if (pathname.startsWith(`${basePath}art/`)) asked.push(pathname.slice(`${basePath}art/`.length));
    });
    await openGrid(page, LIST);
    await page.waitForLoadState('networkidle');
    if (SHOWN) {
      // The first view: the cards near the screen, not the list's 48.
      expect(asked.length).toBeGreaterThan(0);
      expect(new Set(asked).size, `asked for at the first view: ${[...new Set(asked)].join(', ')}`).toBeLessThan(framed.length / 2);
      for (const file of asked) expect(creditOf(file), `${file} has no entry on a ground`).toBeDefined();
    } else {
      // Down the whole list and into a card: nothing of art/ is asked for.
      for (let stop = 0; stop < 200; stop++) {
        const moved = await page.evaluate(() => {
          const from = window.scrollY;
          window.scrollBy(0, window.innerHeight);
          return window.scrollY - from;
        });
        if (moved < 1) break;
        await frames(page);
      }
      await page.goto(cardPath(framed[0]!.id));
      await expect(page.locator('dialog.kit-dialog figure.ec')).toHaveCount(1);
      await expect(page.locator('dialog.kit-dialog .ec-pic__short')).toHaveText(pictureWords[framed[0]!.id]!);
      await expect(page.locator('dialog.kit-dialog figcaption')).toHaveCount(0);
      await page.waitForLoadState('networkidle');
      expect(asked).toEqual([]);
    }
    // A file of art/ is in the build while the art is shown, and in no build with the art off.
    const record = json<{ cards: Record<string, { files: Record<string, unknown>; face?: { file: string } }> }>('data/art.json');
    const all = Object.values(record.cards).flatMap((card) => [...Object.keys(card.files), ...(card.face ? [card.face.file] : [])]);
    expect(all.length).toBeGreaterThan(framed.length);
    for (const file of all) expect((await page.request.get(`${basePath}art/${file}`)).status(), file).toBe(SHOWN ? 200 : 404);
  });

  test('the way to the card\'s own page is hit at its middle in a window 1000 px wide, and an opened forest location is a board', async ({ browser, baseURL }) => {
    const context = await browser.newContext({ baseURL, viewport: { width: 1000, height: 800 }, serviceWorkers: 'block' });
    await context.route(ANALYTICS, (route) => route.abort());
    await keepAtHome(context, baseURL);
    const page = await context.newPage();
    for (const card of [framed.find((one) => printed.get(one.id)!.type === 'critter')!, framed.find((one) => printed.get(one.id)!.type === 'construction')!]) {
      await page.goto(cardPath(card.id));
      const link = page.locator('dialog.kit-dialog a.ec-original');
      await expect(link).toHaveCount(1);
      await link.scrollIntoViewIfNeeded();
      const [frame] = await page.evaluate(readFrames, 'dialog.kit-dialog');
      expect(frame!.original, card.id).toMatchObject({ href: printed.get(card.id)!.page, rel: 'noreferrer', hit: true });
      expect(misplaced(frame!)).toEqual([]);
    }
    const board = boards[0]!;
    await page.goto(cardPath(board.id));
    const opened = page.locator('dialog.kit-dialog figure.ec.ft');
    await expect(opened).toHaveCount(1);
    await expect(opened.locator('.ft-board')).toHaveCount(1);
    await expect(page.locator('dialog.kit-dialog .kit-card__title')).toHaveText(board.name);
    await expect(page.locator('dialog.kit-dialog img[src*="/art/"]')).toHaveCount(0);
    await context.close();
  });

  test("under an opened card of the record one sentence says where its frame was read and on which day, the month first as the site's English writes that day; an entry that is not of the record has no such sentence", async ({ page }) => {
    // The day is written by the tag of the language. English has the kit's, and a setting that gave it
    // another would change these words under each of the 48 cards: read here as a visitor reads them.
    const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    for (const card of [framed.find((one) => printed.get(one.id)!.type === 'critter')!, framed.findLast((one) => printed.get(one.id)!.type === 'construction')!]) {
      const [year, month, day] = printed.get(card.id)!.read.split('-').map(Number) as [number, number, number];
      await page.goto(cardPath(card.id));
      const sentence = page.locator('dialog.kit-dialog [data-printed]');
      await expect(sentence, card.id).toHaveCount(1);
      await expect(sentence, card.id).toHaveText(text('frame.read').replace('{day}', `${months[month - 1]} ${day}, ${year}`));
      await expect(sentence, card.id).toHaveText(/ on [A-Z][a-z]+ \d{1,2}, 20\d\d\.$/);
    }
    const other = entries.find((card) => !printed.has(card.id) && card.kind !== 'forest')!;
    await page.goto(cardPath(other.id));
    await expect(page.locator('dialog.kit-dialog')).toBeVisible();
    await expect(page.locator('[data-printed]')).toHaveCount(0);
  });

  test('a press on the credit under a card that is whole on the screen, and then Tab, goes on from that card, and the page stays where it is', async ({ page }) => {
    // The kit's test of this presses a card that is whole on the screen at one place of the list, where
    // the card is no control. On a phone a list of printed cards has no such card at that place (a card
    // is two thirds of the screen high), and the kit's test finds nothing to press. Here a card is
    // brought under the search bar first.
    await openGrid(page, LIST);
    await expect(page.locator('.kit-grid__item figure.ec:not(.ft)').first()).toBeVisible();
    // The first card of the second row. It is brought up twice: the search bar stays at the top of the
    // screen once the page has moved, and stands lower before.
    const id = await page.evaluate(() => {
      const items = [...document.querySelectorAll<HTMLElement>('.kit-grid__item')];
      const first = items[0]!.getBoundingClientRect().top;
      return items.find((item) => item.getBoundingClientRect().top > first + 1)?.dataset.cardId ?? null;
    });
    expect(id, 'a card of the second row').not.toBeNull();
    for (let step = 0; step < 2; step++) {
      await page.evaluate((card) => {
        const bar = document.querySelector('.kit-searchbar')!.getBoundingClientRect().bottom;
        window.scrollBy(0, document.querySelector(`.kit-grid__item[data-card-id="${card}"]`)!.getBoundingClientRect().top - bar - 12);
      }, id!);
      await settled(page, '.kit-grid');
    }
    const STOPS = 'a[href], button, input, select, textarea, summary, [tabindex]';
    const CONTROLS = 'a[href], button, input, select, textarea, summary, label';
    const before = await page.evaluate(
      ([stops, controls, card]) => {
        const all = [...document.querySelectorAll<HTMLElement>(stops)].filter(
          (stop) => stop.tabIndex >= 0 && !stop.matches(':disabled') && stop.getClientRects().length > 0 && getComputedStyle(stop).visibility !== 'hidden',
        );
        const item = document.querySelector(`.kit-grid__item[data-card-id="${card}"]`)!;
        const box = item.getBoundingClientRect();
        const bar = document.querySelector('.kit-searchbar')!.getBoundingClientRect().bottom;
        if (!item.querySelector('figure.ec:not(.ft)') || box.top < bar + 8 || box.bottom > window.innerHeight - 8) return 'not whole on the screen';
        // The card's edge at its sides, and then every place of it, 12 px apart: the first that is no control.
        const places = [
          { x: box.right - 0.5, y: box.top + box.height / 2 },
          { x: box.left + 0.5, y: box.top + box.height / 2 },
        ];
        for (let y = box.top + 6; y < box.bottom; y += 12) for (let x = box.left + 6; x < box.right; x += 12) places.push({ x, y });
        for (const at of places) {
          const hit = document.elementFromPoint(at.x, at.y);
          if (!hit || !item.contains(hit) || hit.closest(controls)) continue;
          const next = all.findIndex((stop) => Boolean(hit.compareDocumentPosition(stop) & Node.DOCUMENT_POSITION_FOLLOWING));
          const stop = next < 0 ? null : all[next]!.getBoundingClientRect();
          return {
            at,
            stop: next,
            name: next < 0 ? '' : (all[next]!.textContent ?? '').trim().slice(0, 40),
            onScreen: Boolean(stop && stop.top >= 0 && stop.bottom <= window.innerHeight),
            y: Math.round(window.scrollY),
          };
        }
        return null;
      },
      [STOPS, CONTROLS, id!] as const,
    );
    expect(before, `${id}: the card is brought under the search bar`).not.toBe('not whole on the screen');
    // The link that opens a card lies over the whole of it. What is no control is the credit under the
    // card: with the art off a card has none, and there is nothing to press.
    if (!SHOWN && before === null) return;
    expect(before, `${id}: a place of the card that is no control (the credit under it)`).not.toBeNull();
    if (before === null || typeof before === 'string') return;
    expect(before.stop, 'a stop after the place pressed').toBeGreaterThanOrEqual(0);
    await page.mouse.click(before.at.x, before.at.y);
    await expect(page.locator('dialog.kit-dialog'), 'the press opened no card').toHaveCount(0);
    await page.keyboard.press('Tab');
    await page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
    const after = await page.evaluate((stops) => {
      const all = [...document.querySelectorAll<HTMLElement>(stops)].filter(
        (stop) => stop.tabIndex >= 0 && !stop.matches(':disabled') && stop.getClientRects().length > 0 && getComputedStyle(stop).visibility !== 'hidden',
      );
      const at = document.activeElement as HTMLElement | null;
      return { stop: at ? all.indexOf(at) : -1, name: (at?.textContent ?? '').trim().slice(0, 40), y: Math.round(window.scrollY) };
    }, STOPS);
    expect({ stop: after.stop, name: after.name }, `${id}: Tab goes on to the next stop after the place pressed`).toEqual({ stop: before.stop, name: before.name });
    // A stop that was on the screen needs no scrolling; one under the screen may bring the page down, never up.
    if (before.onScreen) expect(Math.abs(after.y - before.y), `px the page moved (it stood at ${before.y})`).toBeLessThanOrEqual(1);
    else expect(after.y, 'the page has not gone back up').toBeGreaterThanOrEqual(before.y);
  });

  test('a box with only a few forest locations keeps the lower place, each of them as words on a sheet that fit it; opened, and in a list of forest locations alone, a forest location is a board', async ({ page }) => {
    // A board needs the printed card's height, and the kit gives a list one height. Pearlbrook has 4
    // forest locations among 46 entries, Bellfaire 4 among 29, Newleaf 3 among 74: the taller place
    // there would stand empty under the words of every other entry.
    const place = () => page.locator('.kit-grid__item').first().evaluate((item) => item.getBoundingClientRect().height);
    const tooTall = () =>
      page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>('.kit-grid__item')].flatMap((item) => {
          const card = item.querySelector<HTMLElement>('.kit-card');
          const extra = card ? card.scrollHeight - card.clientHeight : 0;
          return extra > 0 ? [`${item.dataset.cardId}: ${extra} px too tall in a card ${Math.round(item.clientWidth)} px wide`] : [];
        }),
      );
    const size = page.viewportSize()!;
    const few: Record<string, number> = { pearlbrook: 4, bellfaire: 4, newleaf: 3 };
    for (const [box, count] of Object.entries(few)) {
      const forest = entries.filter((card) => card.game === 'everdell' && card.box === box && card.kind === 'forest');
      expect(forest.length, `the forest locations of ${box}`).toBe(count);
      // On this screen, and on the narrowest card (one column in a window 320 px wide).
      for (const width of [size.width, 320]) {
        await page.setViewportSize({ width, height: size.height });
        await openGrid(page, `?game=everdell&box=${box}`);
        expect(await place(), `${box} at ${width} px: the place of a card`).toBe(SHEET_HEIGHT);
        const seen = new Map<string, { id: string; board: number; name: string | null }>();
        const over = new Set<string>();
        await walkList(page, async () => {
          for (const one of await tooTall()) over.add(one);
          const here = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.kit-grid__item')].map((item) => ({ id: item.dataset.cardId ?? '', board: item.querySelectorAll('figure.ec').length, name: item.querySelector('.kit-card__title a')?.textContent ?? null })));
          for (const item of here) seen.set(item.id, item);
        });
        expect([...over], `${box} at ${width} px: cards that hold more than their place`).toEqual([]);
        // No board and no framed card in the list, and each forest location with its name as the link.
        expect([...seen.values()].filter((item) => item.board > 0).map((item) => item.id), `${box} at ${width} px`).toEqual([]);
        for (const card of forest) expect(seen.get(card.id), `${box} at ${width} px: ${card.id}`).toEqual({ id: card.id, board: 0, name: card.name });
      }
      await page.setViewportSize(size);
    }

    // Opened from such a list, a forest location is its board.
    const one = entries.find((card) => card.game === 'everdell' && card.box === 'pearlbrook' && card.kind === 'forest')!;
    await page.goto(`${cardPath(one.id)}?game=everdell&box=pearlbrook`);
    await expect(page.locator('dialog.kit-dialog figure.ec.ft .ft-board')).toHaveCount(1);
    await expect(page.locator('dialog.kit-dialog .kit-card__title')).toHaveText(one.name);
    await expect(page.locator('.kit-grid figure.ec')).toHaveCount(0);

    // The forest locations of the box alone: boards, in the taller place.
    await openGrid(page, '?game=everdell&box=pearlbrook&kind=forest');
    expect(await place(), 'forest locations alone: the place of a card').toBeGreaterThan(SHEET_HEIGHT);
    await expect(page.locator('.kit-grid figure.ec.ft .ft-board')).toHaveCount(few.pearlbrook!);
    expect(await tooTall()).toEqual([]);
    // The kind taken off in the page: the same entries are in the list of the whole box, drawn again as
    // words in the lower place. And Back: boards again.
    await openFilters(page);
    const chip = page.locator('#kit-filters [data-filter="kind"] [data-value="forest"]');
    await expect(chip).toHaveCount(1);
    await chip.click();
    await expect(page).toHaveURL(/\?game=everdell&box=pearlbrook$/);
    await expect.poll(place, { message: 'the whole box: the place of a card' }).toBe(SHEET_HEIGHT);
    await expect(page.locator('.kit-grid figure.ec')).toHaveCount(0);
    // The forest locations are the last of a list: at its end, which on a phone is far above the page's.
    await page.evaluate(() => scrollBy(0, document.querySelector('.kit-grid')!.getBoundingClientRect().bottom - innerHeight));
    const last = page.locator(`.kit-grid__item[data-card-id="${one.id}"]`);
    await expect(last).toHaveCount(1);
    await expect(last.locator('figure.ec')).toHaveCount(0);
    await expect(last.locator('.kit-card__title a')).toHaveText(one.name);
    await page.goBack();
    await expect(page).toHaveURL(/\?game=everdell&box=pearlbrook&kind=forest$/);
    await expect(page.locator('.kit-grid figure.ec.ft .ft-board')).toHaveCount(few.pearlbrook!);
    await expect.poll(place, { message: 'forest locations alone again: the place of a card' }).toBeGreaterThan(SHEET_HEIGHT);
  });

  test('an address with a box, a kind or a game that the site does not have shows its printed cards whole, in the taller place: as it is opened, and after a letter typed into the search', async ({ page }) => {
    // The kit drops a value of an address that the config does not have and shows the list without
    // that filter: a link with a capital in it, with a stop or a bracket taken into it, with a value
    // of some other site. The place of a list is read from its address the same way (place.ts). Read
    // otherwise, such a list has the lower place while it holds printed cards, and each of them is cut
    // at 232 px: the upper part of its picture, and no name, no points, no text.
    test.setTimeout(180_000);
    const place = () => page.locator('.kit-grid__item').first().evaluate((item) => item.getBoundingClientRect().height);
    const listed = () => page.locator('.kit-grid__item').first().evaluate((item) => Number(item.getAttribute('aria-setsize')));
    const tooTall = () =>
      page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>('.kit-grid__item')].flatMap((item) => {
          const card = item.querySelector<HTMLElement>('.kit-card');
          const extra = card ? card.scrollHeight - card.clientHeight : 0;
          return extra > 0 ? [`${item.dataset.cardId}: ${extra} px more than its place holds`] : [];
        }),
      );
    /** The printed cards of the page from its top on, a screen at a time, until `enough` of them were read: what is wrong with each. */
    const readPrinted = async (where: string, enough: number, stops: number) => {
      const read = new Set<string>();
      const problems: string[] = [];
      await page.evaluate(() => scrollTo(0, 0));
      for (let stop = 0; stop < stops; stop++) {
        await settled(page, '.kit-grid');
        for (const frame of await page.evaluate(readFrames, '.kit-grid')) {
          if (read.has(frame.id)) continue;
          read.add(frame.id);
          problems.push(...misplaced(frame).map((problem) => `${where}: ${problem}`));
        }
        for (const one of await tooTall()) problems.push(`${where}: ${one}`);
        if (read.size >= enough) break;
        const more = await page.evaluate(() => {
          const before = scrollY;
          scrollBy(0, innerHeight - 120);
          return scrollY > before;
        });
        if (!more) break;
        await frames(page);
      }
      return { read: read.size, problems };
    };
    const base = entries.filter((card) => card.game === 'everdell' && card.box === 'base').length;
    const everdell = entries.filter((card) => card.game === 'everdell').length;
    /** The address, the list the kit shows for it (the one without the value it does not know), and that list's address once a letter is typed. */
    const odd = [
      { query: '?game=everdell&box=base&kind=event', shows: base, typed: '?find=a&game=everdell&box=base' },
      { query: '?game=everdell&box=bogus', shows: everdell, typed: '?find=a&game=everdell' },
      { query: '?game=everdell&box=base&kind=Critter', shows: base, typed: '?find=a&game=everdell&box=base' },
    ];
    const problems: string[] = [];
    for (const { query, shows, typed } of odd) {
      await page.goto(basePath + query);
      await expect(page.locator('.kit-grid__item').first()).toBeVisible();
      // The address stays as it was sent, and the list is the one without the unknown value.
      expect(new URL(page.url()).search, query).toBe(query);
      expect(await listed(), `${query}: the entries of its list`).toBe(shows);
      const high = await place();
      if (high <= SHEET_HEIGHT) problems.push(`${query}: the place of a card is ${high} px, the lower place`);
      const opened = await readPrinted(query, 8, 4);
      expect(opened.read, `${query}: printed cards read in its first rows`).toBeGreaterThan(0);
      problems.push(...opened.problems);

      // One letter typed into the search: the kit shows the narrower list at once and writes its
      // address a moment later, without the value it did not know. The cards stay whole through both.
      await page.evaluate(() => scrollTo(0, 0));
      await page.fill('#kit-search', 'a');
      await expect.poll(listed, { message: `${query}: the list is narrower with a letter typed` }).toBeLessThan(shows);
      await frames(page);
      if ((await place()) <= SHEET_HEIGHT) problems.push(`${query}, a letter typed, before the address is written: the place of a card is ${await place()} px`);
      await expect.poll(() => new URL(page.url()).search, { message: `${query}: the address with the letter` }).toBe(typed);
      await frames(page);
      if ((await place()) <= SHEET_HEIGHT) problems.push(`${query}, a letter typed: the place of a card is ${await place()} px`);
      const after = await readPrinted(`${query}, a letter typed`, 4, 40);
      expect(after.read, `${query}, a letter typed: printed cards read in the list`).toBeGreaterThan(0);
      problems.push(...after.problems);
    }
    expect(problems).toEqual([]);
  });

  test('a symbol that the record describes in a sentence stands in the frame as a few words in a box, inside the text sheet, and a screen reader is told the record\'s words', async ({ page }) => {
    // The record's words for such a symbol are a sentence for whoever reads the record. Set into a
    // card's text they read as words of the card, so the frame shows the site's few words for the symbol.
    const withOne = [...printed.values()]
      .map((card) => ({ id: card.id, tokens: pieces(splitPrinted(card.text).main).flatMap((piece) => ('token' in piece && piece.token in SHORT_FOR ? [piece.token] : [])) }))
      .filter((card) => card.tokens.length > 0);
    expect(withOne.map((card) => card.id).sort(), 'the cards whose text has such a symbol').toEqual(['base:dungeon', 'base:ranger']);
    for (const { id, tokens } of withOne) {
      await page.goto(cardPath(id));
      const boxes = page.locator('dialog.kit-dialog figure.ec .ec-main .ec-any');
      await expect(boxes, id).toHaveCount(tokens.length);
      for (const [at, token] of tokens.entries()) {
        await expect(boxes.nth(at), id).toHaveText(text(SHORT_FOR[token]!));
        await expect(boxes.nth(at), id).toHaveAttribute('aria-label', token);
        await expect(boxes.nth(at), id).toHaveAttribute('title', token);
      }
      // Every piece of a box that breaks into two lines lies inside the text sheet.
      const out = await page.evaluate(() => {
        const sheet = document.querySelector('dialog.kit-dialog figure.ec .ec-box')!.getBoundingClientRect();
        return [...document.querySelectorAll('dialog.kit-dialog figure.ec .ec-main .ec-any')].flatMap((box) => [...box.getClientRects()].filter((piece) => piece.left < sheet.left - 0.5 || piece.right > sheet.right + 0.5 || piece.top < sheet.top - 0.5 || piece.bottom > sheet.bottom + 0.5).map((piece) => `${box.textContent}: ${Math.round(piece.left)} to ${Math.round(piece.right)}, the sheet ${Math.round(sheet.left)} to ${Math.round(sheet.right)}`));
      });
      expect(out, `${id}: words in a box that reach out of the text sheet`).toEqual([]);
    }
  });

  test('a text of the list is cut at a whole line, never through one: with the sign above it still on its way, after a reload far down the list, and when the words grow after the card is drawn', async ({ page }) => {
    // The sign of a worker space stands above a text, and the lines that fit under it are counted when
    // the card is drawn. A sign without a height of its own until its picture is there lets the count
    // go by a sheet with more room than the text gets: the text is then cut through a line. The test
    // holds the sign's file back, so the card is drawn before the picture is there, as it is for a
    // visitor who opens a list by its address.
    let wait: Promise<void> = Promise.resolve();
    const hold = () => {
      let release = () => {};
      wait = new Promise<void>((done) => (release = done));
      return release;
    };
    await page.route(/\/icons\/worker\.svg(?:\?|$)/, async (route) => {
      await wait;
      await route.fallback();
    });
    const wide = page.viewportSize()!.width >= 1000;
    const signsAreThere = () => page.waitForFunction(() => [...document.querySelectorAll<HTMLImageElement>('.kit-grid__item .ec-workersign img')].every((img) => img.complete && img.naturalWidth > 0));
    /** The whole list, a screen at a time: the kit has only the rows near the screen in the page. */
    const walk = async (where: string): Promise<string[]> => {
      const found = new Set<string>();
      for (let step = 0; step < 60; step++) {
        await settled(page, '.kit-grid');
        await signsAreThere();
        await frames(page);
        for (const one of await page.evaluate(cutThrough)) found.add(`${where}: ${one}`);
        const more = await page.evaluate(() => {
          const before = scrollY;
          scrollBy(0, innerHeight - 120);
          return scrollY > before;
        });
        if (!more) break;
      }
      return [...found];
    };

    const problems: string[] = [];
    // Three lists, each opened by its address: the constructions, where the first rows have such
    // signs, a search for one card, and at 1000 px a card whose text fills its sheet.
    const lists: { query: string; width?: number }[] = [{ query: `${LIST}&kind=construction` }, { query: `${LIST}&find=post+office` }, ...(wide ? [{ query: `${LIST}&find=university`, width: 1000 }] : [])];
    for (const { query, width } of lists) {
      if (width) await page.setViewportSize({ width, height: page.viewportSize()!.height });
      const release = hold();
      await page.goto(basePath + query, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('.kit-grid__item .ec-main .ec-lead.ec-workersign img').first()).toBeAttached();
      await frames(page);
      const signs = await page.evaluate(workerSigns);
      expect(signs.filter((sign) => !sign.there).length, `${query}: signs of a worker space whose picture is still on its way`).toBeGreaterThan(0);
      // The sign has its place before its picture: as high as the drawing is for its width (48 by 20).
      for (const sign of signs) if (Math.abs(sign.height - (sign.width * 20) / 48) > 1) problems.push(`${query}: ${sign.id}: the sign above its text is ${sign.width.toFixed(1)} px wide and ${sign.height.toFixed(1)} px high ${sign.there ? 'with' : 'before'} its picture`);
      for (const one of await page.evaluate(cutThrough)) problems.push(`${query}, before the sign's picture is there: ${one}`);
      release();
      problems.push(...(await walk(`${query}, with the sign's picture there`)));
      if (width) await page.setViewportSize({ width: wide ? 1280 : 390, height: page.viewportSize()!.height });
    }

    // A reload far down the list: the kit puts the page back there, and the cards of that place are
    // drawn while their signs are on their way again.
    await openGrid(page, LIST);
    await settled(page, '.kit-grid');
    await page.evaluate(() => scrollTo(0, 4800));
    await settled(page, '.kit-grid');
    const there = await page.evaluate(() => scrollY);
    expect(there, 'the list is long enough to stand far down in it').toBeGreaterThan(3000);
    const release = hold();
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('.kit-grid__item figure.ec:not(.ft)').first()).toBeAttached();
    await expect.poll(() => page.evaluate(() => scrollY), { message: 'the page is back where it was left' }).toBeGreaterThan(there - 600);
    await frames(page);
    for (const one of await page.evaluate(cutThrough)) problems.push(`after a reload ${there} px down, before the signs' pictures are there: ${one}`);
    release();
    await settled(page, '.kit-grid');
    await signsAreThere();
    await frames(page);
    for (const one of await page.evaluate(cutThrough)) problems.push(`after a reload ${there} px down: ${one}`);

    // Which texts are cut on this screen, the whole list through: the ones on the list above, and each
    // of them at a whole line.
    await page.evaluate(() => scrollTo(0, 0));
    const cut = new Set<string>();
    for (let step = 0; step < 80; step++) {
      await settled(page, '.kit-grid');
      await signsAreThere();
      await frames(page);
      for (const one of (await page.evaluate(counted)).split(' ')) if (one !== '' && !one.endsWith('=all')) cut.add(one.slice(0, one.lastIndexOf('=')));
      for (const one of await page.evaluate(cutThrough)) problems.push(`the list, ${await page.evaluate(() => scrollY)} px down: ${one}`);
      const more = await page.evaluate(() => {
        const before = scrollY;
        scrollBy(0, innerHeight - 120);
        return scrollY > before;
      });
      if (!more) break;
    }
    expect([...cut].sort(), `the cards whose text is cut in the list on this screen, with the art ${SHOWN ? 'shown' : 'off'}`).toEqual(CUT[SHOWN ? 'shown' : 'off'][wide ? 'wide' : 'phone']);

    // The words grow after the card is drawn, as they do when a font comes late: wider letters and
    // spaces, so a text wraps into more lines (far wider than a font makes them: on a phone the first
    // text of the list is short, and it has to need more room than its sheet has). The sheet stays as
    // it is, and the lines are counted again.
    await openGrid(page, `${LIST}&kind=construction`);
    await settled(page, '.kit-grid');
    await signsAreThere();
    await frames(page);
    const before = await page.evaluate(counted);
    await page.addStyleTag({ content: '.kit-grid__item .ec-words { letter-spacing: 0.6em; word-spacing: 3em; }' });
    const again = await expect
      .poll(() => page.evaluate(counted), { timeout: 5000 })
      .not.toBe(before)
      .then(
        () => true,
        () => false,
      );
    if (!again) problems.push(`with the words grown after the cards were drawn: no text's lines were counted again (${before})`);
    await frames(page);
    for (const one of await page.evaluate(cutThrough)) problems.push(`with the words grown after the cards were drawn: ${one}`);

    expect(problems).toEqual([]);
  });
});
