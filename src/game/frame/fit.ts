/**
 * The sizes of the frame's type, its floors, and what is worked out for one card before it is drawn: the
 * size and the middle of its name, the size of its Unique/Common line and of its pairing, and its copy
 * marks. No browser is asked: a text's width comes from the widths of its letters (advances.ts).
 *
 * The style sheet of the frame is written from the same numbers (make-frame.mjs), and the card's component
 * (PrintedCard.tsx) hands what is worked out here to it as custom properties.
 */
import { ADVANCES } from './advances.ts';
import { DRAWN, MARKS, PARTS as P, TALLY8, mix, type Stroke } from './spec.ts';

/** The type sizes, as the font size in pixels of the measured picture. Cap height = size x 0.67 (Atkinson), x 0.70 (Fraunces). */
export const TYPE = {
  name: 47.1, // the name's capitals 33 px high, and the first letter of each word 41 px (measured: 33 to 41), Fraunces 700
  nameInitial: 1.244,
  kindMost: 29.1, // capitals 19.5 px (measured 19 to 21); less for a line that would touch the coin (kindSize)
  postMost: 30.6, // capitals 20.5 px (measured 19 to 22); less for a long name (postSize)
  postLeast: 22, // capitals 14.7 px: from here on the board grows with the name
  bannerMost: 20.9, // capitals 14 px (measured 14); less for a long name (bannerSize)
  bannerLeast: 15, // from here on the banner grows to the left with the name
  main: 38.8, // capitals 26 px (measured about 26)
  small: 23, // the small line in italics above the main text
  flavour: 22, // the line in italics at the bottom of a critter
  costDigit: 56.8, // digits 42 px high (measured 42 to 46)
  coinDigit: 108, // digit 80 px high (measured 77 to 83)
  picture: 18.3,
  aka: 20,
};

/** The floors, in real pixels. */
export const FLOOR = { words: 11, capitals: 10, sign: 12, strokeWidth: 2, strokePitch: 4.6, strokeLength: 11, tallyGap: 1.5 };

/** Card widths (px) at which the card leaves a part out or moves one. */
export const STEPS = { marksSturdy: 500, noFlavour: 340, kindUnder: 300, tiny: 240 };

/** The picture area's tint: the band's colour laid over the site's card colour at 30 %. */
export const TINT = Object.fromEntries(Object.entries(DRAWN.band).map(([colour, band]) => [colour, mix(band, '#f5ebd0', 0.3)])) as Record<keyof typeof DRAWN.band, string>;

/**
 * The lobe is 6 px wider than the print's (by eye, x 202 to 256), so that the last of eight strokes lies
 * inside its round edge. Its padding sets the middle of the strokes' row: x 233.8, y 562.
 */
export const LOBE = P.own.lobe;
export const LOBE_CENTRE = {
  x: (P.lobe.left + LOBE.pad.left + P.lobe.right + LOBE.wider - LOBE.pad.right) / 2,
  y: (P.lobe.top + LOBE.pad.top + P.lobe.bottom - LOBE.pad.bottom) / 2,
};
/** The room the signpost and the banner keep around their letters (px of the measured picture). */
export const POST_PAD = P.own.postPad;
export const BANNER_PAD = P.own.bannerPad;

/** The width of a name in capitals, in font sizes (Fraunces 700); the first letter of each word is larger. */
export function nameWidth(name: string): number {
  let sum = 0;
  let first = true;
  for (const letter of name.toUpperCase()) {
    sum += (ADVANCES.fraunces700[letter] ?? 800) * (first && letter !== ' ' ? TYPE.nameInitial : 1);
    first = letter === ' ' || letter === '-';
  }
  return sum / 1000;
}

/**
 * The name's size and middle (in pixels of the measured picture). The site's letters are wider than the
 * print's, so: the print's size around the print's middle (x 411 on a critter, 382 on a construction) where
 * the name then stays in the part of the band that shows (x 217 to 558, with 10 px of air each side); else
 * the print's size around the middle of that part; else, there, as large as fits.
 */
export function nameFit(name: string, type: 'critter' | 'construction'): { size: number; middle: number } {
  const width = nameWidth(name);
  const room = (middle: number) => 2 * Math.min(middle - (P.band.left + 10), P.band.right - 10 - middle);
  const print = P.name.middle[type];
  if (width * TYPE.name <= room(print)) return { size: TYPE.name, middle: print };
  const middle = (P.band.left + P.band.right) / 2;
  return { size: Math.min(TYPE.name, room(middle) / width), middle };
}

/** The width of a line of capitals in the body font (Atkinson 700), in font sizes, with its letter spacing. */
export function capsWidth(text: string, spacing = 0): number {
  let sum = 0;
  for (const letter of text.toUpperCase()) sum += (ADVANCES.atkinson700[letter] ?? 700) + spacing * 1000;
  return sum / 1000;
}

/**
 * The font size of the Unique/Common line: capitals as high as the print's (19 to 21 px) where the line
 * fits between the roots and the coin's ring, smaller where the site's wider letters would touch the coin
 * ("COMMON CONSTRUCTION").
 */
export function kindSize(line: string): number {
  const room = 2 * (566 - P.kind.middle);
  return Math.min(TYPE.kindMost, room / capsWidth(line, 0.02));
}

/** The font size of the signpost's letters: the print's capitals (19 to 22 px) for a short name, less for a long one, and the board grows from `TYPE.postLeast` on. */
export function postSize(name: string): number {
  const room = P.post.right - P.post.left - POST_PAD.left - POST_PAD.right;
  return Math.max(TYPE.postLeast, Math.min(TYPE.postMost, room / capsWidth(name, 0.03)));
}

/** The font size of the banner's letters: the print's capitals (14 px), less for a long name, and the banner grows to the left from `TYPE.bannerLeast` on. */
export function bannerSize(name: string): number {
  const room = P.banner.right - P.banner.left - BANNER_PAD.left - BANNER_PAD.right;
  return Math.max(TYPE.bannerLeast, Math.min(TYPE.bannerMost, room / capsWidth(name, 0.03)));
}

const tan = (degrees: number) => Math.tan((degrees * Math.PI) / 180);

/** A stroke laid across others (a tally): the first and the last stroke it crosses, and its box around their places. */
export interface Cross {
  readonly over: readonly [number, number];
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly height: number;
}

/**
 * The copy marks of a card: each stroke's middle (x, y), lean, length and width in pixels of the measured
 * picture, and the strokes laid across.
 *
 * Two, three and four are the print's own strokes (spec.ts, MARKS). Eight is the print's tally (TALLY8):
 * seven strokes and one across the first four. No card of the base deck has another number; for one the
 * rule is ours: even steps on a row that climbs 20 degrees, every stroke leaning 29.5 degrees, a stroke
 * across four for every five.
 */
export function marksOf(copies: number): { strokes: readonly Stroke[]; cross: readonly Cross[] } {
  const measured = MARKS[copies];
  if (measured) return { strokes: measured, cross: [] };
  if (copies === 8) {
    const t = TALLY8;
    const strokes = t.xBelow.map((xBelow, at) => {
      const lean = t.lean[at] ?? t.first.lean;
      const x = xBelow - t.below * tan(lean);
      return { x, y: t.row.y - (x - t.row.x) * tan(t.row.climb), lean, length: t.length[at] ?? t.first.length, width: (t.widthRange[0]! + t.widthRange[1]!) / 2 };
    });
    const [a, b] = [strokes[0]!, strokes[3]!];
    return { strokes, cross: [{ over: [0, 3], left: a.x - t.cross.from.x, right: t.cross.to.x - b.x, top: t.cross.to.y, height: t.cross.from.y - t.cross.to.y }] };
  }
  const fives = copies > 4 ? Math.floor(copies / 5) : 0;
  const n = Math.max(1, copies - fives);
  const step = n > 1 ? Math.min(9, 38 / (n - 1)) : 0;
  const strokes = Array.from({ length: n }, (_, at) => {
    const x = 232.5 + (at - (n - 1) / 2) * step;
    return { x, y: 562 - (x - 232.5) * tan(20), lean: 29.5, length: n > 1 ? 21 - (7 * at) / (n - 1) : 21, width: 3 };
  });
  const cross = Array.from({ length: fives }, (_, group): Cross => ({ over: [4 * group, 4 * group + 3], left: 3, right: 0, top: strokes[4 * group + 3]!.y - 6, height: 16 }));
  return { strokes, cross };
}

/**
 * The stroke laid across, as the style sheet draws it: a bar that begins at the lower left corner of its
 * box and is turned up to the box's upper right corner. Its length and its turn, from the box (px of the
 * measured picture): `across` is how far the strokes it crosses stand apart.
 */
export function crossBar(cross: Cross, across: number): { length: number; turn: number } {
  const wide = across + cross.left + cross.right;
  return { length: Math.hypot(wide, cross.height), turn: (Math.atan2(cross.height, wide) * 180) / Math.PI };
}

/** The card's height in widths at which the frame's parts stand where the print has them: 1024 : 733. */
export const RATIO = 1024 / 733;
