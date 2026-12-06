/**
 * The printed card's colours and copy marks as numbers, and the parts' places in pixels of a picture of
 * 733 x 1024, which come from the table of fractions in geometry.ts. The colours are medians of the pixels
 * of the printed cards' pictures; where a measure is a range, the middle of the range is taken and the range
 * is kept beside it. The frame's style sheet is written from these numbers (make-frame.mjs).
 */
import { PX } from './geometry.ts';

export const W = 733;
export const H = 1024;

/** The colours of the print, as measured. */
export const PRINT = {
  band: { blue: '#2a5a74', green: '#65823e', purple: '#553c82', red: '#712d30', tan: '#7a6b51' },
  gemDark: { blue: '#25404d', green: '#3b4d27', purple: '#362550', red: '#512027', tan: '#4e4430' },
  coin: '#d5a828',
  coinDigit: '#5a3114',
  kind: '#562b04',
  name: '#ffffff', // white, not measured
  parchment: '#debe8d',
  plank: '#432a2b',
  costDigit: '#ffffff',
  post: '#6e403c',
  postLetters: '#f2d3af',
  banner: '#825233',
  bannerLetters: '#f2d3af', // cream-white, not measured: the signpost's cream is taken
  lobe: '#815737', // the root lobe between the copy marks
  root: '#54301a', // the root lobe's shaded left side: the roots, the post and the portrait's ring are drawn in it
  marks: '#3b1f08',
};

/**
 * What the drawn frame changes, and why:
 *  - green band: white on #65823e is 4.36:1, the site's rule for text is 4.5:1. Darkened by 4 %.
 *  - lobe: the marks on #815737 are 2.42:1, under the 3:1 a mark needs to be told from its ground. The lobe
 *    is the same wood a little lighter; the marks keep the print's colour.
 *  - banner letters: a lighter cream, for a margin over 4.5:1.
 */
export const DRAWN = {
  ...PRINT,
  band: { ...PRINT.band, green: '#617d3c' },
  lobe: '#9c6c48',
  bannerLetters: '#f7e6cf',
};

/** The colours of the frame that are no colour of the print: the inks of the text sheet, its rolled edge, the coin's ring. */
export const OURS = { ink: '#2b2014', inkSoft: '#4d3d28', roll: '#ead3a6', rollCrease: '#b9955f', coinRing: '#9c7418', sheet: '#f5ebd0' };

export interface Stroke {
  readonly x: number;
  readonly y: number;
  readonly lean: number;
  readonly length: number;
  readonly width: number;
}

/**
 * The copy marks: each stroke's middle (x, y), its lean in degrees off upright (top to the left), its length
 * along its own axis and its width, in pixels of the measured picture.
 */
const stroke = (x: number, y: number, lean: number, length: number, width: number): Stroke => ({ x, y, lean, length, width });
export const MARKS: Readonly<Record<number, readonly Stroke[]>> = {
  2: [stroke(229.3, 562.0, 30.5, 21.1, 3.75), stroke(238.3, 559.1, 28.5, 19.25, 2.75)],
  3: [stroke(225.0, 564.6, 30.5, 21.0, 3.5), stroke(233.8, 561.5, 28.5, 19.75, 2.75), stroke(242.6, 557.3, 29, 14.75, 2.65)],
  4: [stroke(219.8, 565.4, 20, 17.2, 3.0), stroke(227.1, 563.0, 25.5, 18.8, 2.65), stroke(235.8, 559.5, 30, 16.65, 3.0), stroke(242.1, 555.2, 30.5, 13.8, 2.8)],
};
/**
 * Eight, the Farm's tally: seven strokes and one laid across the first four. Measured: each stroke's x on a
 * line 3 px below the row's middle line, the lean and the length of the second to the seventh, the width as
 * one range, and the stroke across from about (208, 572) to (231, 556). The first stroke's lean and length
 * (the stroke across hides them) and the strokes' heights are ours.
 */
export const TALLY8 = {
  xBelow: [212.9, 220.4, 226.7, 232.7, 239.3, 245.1, 250.7],
  below: 3,
  lean: [null, 30.5, 27, 29, 20, 26.5, 24.5] as readonly (number | null)[],
  length: [null, 22.2, 19.8, 16.8, 13.8, 13.5, 13.0] as readonly (number | null)[],
  widthRange: [2.2, 3.2],
  cross: { from: { x: 208, y: 572 }, to: { x: 231, y: 556 } },
  // ours: the first stroke drawn as the second; the row through (231, 562.5), climbing 20 degrees (measured: 18 to 25)
  first: { lean: 30.5, length: 22.2 },
  row: { x: 231, y: 562.5, climb: 20 },
};

/** The parts, in pixels of the card pictures (733 x 1024): the table of fractions of geometry.ts times 733. */
export const PARTS = PX;

const channels = (colour: string) => [1, 3, 5].map((at) => parseInt(colour.slice(at, at + 2), 16));
/** `a` laid over `b` with the share `t` (0 to 1) of `a`. */
export function mix(a: string, b: string, t: number): string {
  const [x, y] = [channels(a), channels(b)];
  return `#${x.map((value, at) => Math.round(value * t + y[at]! * (1 - t)).toString(16).padStart(2, '0')).join('')}`;
}
