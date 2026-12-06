/**
 * How high a card's place in the list is.
 *
 * The kit gives every card of a list one height (docs/KIT.md, "choose the card height"). A card drawn in
 * the frame of the printed card, and the board of a forest location, have the printed card's proportions
 * and need more than an entry that is words on a sheet. So a list that can hold one of them gives every
 * card the taller place, and a list that cannot keeps the lower one.
 *
 * Whether a list can hold one is read from its address: the game, the boxes and the kinds it names. The
 * search text, "works with" and the other filters narrow a list and leave its places as they are. The
 * kit asks for the height while it draws, when the address is the list's own; where there is no address
 * (the data tests, which try the tightest widths) the answer is the taller place.
 */

/** The boxes with entries drawn in a frame or as a board, and the kinds of those entries. */
export const FRAMED: Readonly<Record<string, readonly string[]>> = {
  base: ['critter', 'construction', 'forest'],
  bellfaire: ['forest'],
  pearlbrook: ['forest'],
  newleaf: ['forest'],
};
/** The game of those boxes. */
export const FRAMED_GAME = 'everdell';

/** Whether an entry is drawn in the printed card's frame, or as a forest location's board. */
export const isFramed = (card: { readonly game: string; readonly box?: string; readonly kind: string }): boolean =>
  card.game === FRAMED_GAME && card.box !== undefined && (FRAMED[card.box]?.includes(card.kind) ?? false);

/** Whether the list of an address (its query) can hold an entry that is drawn in a frame or as a board. */
export function holdsFramed(query: string): boolean {
  const params = new URLSearchParams(query);
  const named = (name: string) => (params.get(name) ?? '').split(',').filter(Boolean);
  const games = named('game');
  if (games.length > 0 && !games.includes(FRAMED_GAME)) return false;
  const boxes = named('box');
  const kinds = named('kind');
  return Object.entries(FRAMED).some(([box, framed]) => (boxes.length === 0 || boxes.includes(box)) && (kinds.length === 0 || framed.some((kind) => kinds.includes(kind))));
}

/** The place of an entry that is words on a sheet: the name on one line, the text on five. */
export const SHEET_HEIGHT = 232;

/**
 * The room under a framed card in the list for the credit of its picture: 4 px, and one line of 15 px on
 * a card from `CREDIT_ONE_LINE` px, two on a narrower one.
 */
export const CREDIT_ONE_LINE = 400;
export const creditRoom = (width: number): number => 4 + (width >= CREDIT_ONE_LINE ? 15 : 30);

/**
 * The height of a framed card's face in widths, by the card's width: the printed card's 1024 : 733, and
 * a little more on a card narrower than 300 px, where the Unique/Common line stands under the coin and
 * takes a line of the text's sheet. A card whose text needs more than that is cut at a whole line in the
 * list and is whole when it is opened (PrintedCard.tsx); a card that needs less grows at its foot.
 */
export const FACE_RATIO: readonly (readonly [from: number, ratio: number])[] = [
  [0, 1.45],
  [300, 1024 / 733],
];

/** The face and the credit under it, each as its own rule gives it. */
function faceAndCredit(width: number): number {
  let ratio = FACE_RATIO[0]![1];
  for (const [from, at] of FACE_RATIO) if (width >= from) ratio = at;
  return Math.ceil(width * ratio) + creditRoom(width);
}

/**
 * The taller place: the face and the credit under it, and never lower than the place of a card one
 * pixel narrower. At 300 px the face needs less than just under it, and at `CREDIT_ONE_LINE` the credit
 * does: a card a few pixels wider than those keeps the height of the one below, and its face fills it.
 * So a wider card is never lower, and the kit's test of the list's height has one width to walk (the
 * narrowest card) beside the test screens: it walks every width from which a card would get less.
 */
export function framedHeight(width: number): number {
  let most = faceAndCredit(width);
  for (const step of [FACE_RATIO[1]![0], CREDIT_ONE_LINE]) if (width >= step) most = Math.max(most, faceAndCredit(step - 1));
  return most;
}

/** The height of a card's place: `grid.cardHeight` of the config. */
export function placeHeight(width: number): number {
  const query = typeof location === 'undefined' ? null : location.search;
  return query === null || holdsFramed(query) ? framedHeight(width) : SHEET_HEIGHT;
}
