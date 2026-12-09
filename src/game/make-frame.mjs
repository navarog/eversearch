#!/usr/bin/env node
// The frame of a card and the board of a forest location: their style sheet, and its entry on the record.
//
//   npm run frame:make
//
// The frame is what the site draws around a card's picture: the name band, the gem with the type symbol,
// the copy marks on their root, the cost boards on their post, the coin with the points, the text sheet,
// the signpost or the banner of the pairing. It is drawn in code, after the look of the printed card,
// which is the publisher's design: the places of the parts were measured on pictures of the printed
// cards, but for the cost boards of a construction, which the frame sets under each other with one
// gap, and are kept as shares of the card's width (frame/geometry.ts); some colours are medians of
// the print's pixels (frame/spec.ts, PRINT). No pixel and no path of a publisher's file is in it, and
// nothing was traced. A forest board is drawn the same way from the places of a printed tile's parts
// (frame/forest.ts).
//
// An AI model wrote these rules, so by the site's rule they are a picture made by a model (CLAUDE.md,
// "What may be shown"): shown on the owner's ruling, on the record, and said on every page.
//
// This writes
//   - src/game/frame.css, from the numbers of frame/. Every place is a length at the card's own scale:
//     `q(px)` turns a pixel of the measured picture (733 wide) into a share of the card's width (`cqw`,
//     the card being the container). The real pixels in the sheet are floors under type, signs and
//     strokes, and hairlines. Change the numbers or this script, never the style sheet;
//   - the entry of the frame in data/sources.json, in the kit's form for an ornament of a style sheet
//     (docs/KIT.md, "show pictures made by a model"): the elements whose rules make a shape, the model,
//     the day, the ruling as its permission, and the colours that are the print's own.
// test/cards.test.mjs holds the style sheet and the entry to this script.
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MODEL, RULING } from './make-drawn.mjs';
import { BANNER_PAD, FLOOR, LOBE, POST_PAD, STEPS, TINT, TYPE } from './frame/fit.ts';
import { TILE } from './frame/forest.ts';
import { DRAWN, H, OURS, PARTS as P, PRINT, W, mix } from './frame/spec.ts';
import { SIGNS } from './signs.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

export const STYLE_SHEET = 'src/game/frame.css';
/** The day the style sheet was written as it stands: the day of the newest change to it in the repository's history. */
export const DAY = '2026-12-09';

const q = (px) => `${((px / W) * 100).toFixed(3)}cqw`;

/** The box of the worker space's drawing (signs.mjs): its width and its height, which the style sheet keeps for the sign before its picture is there. */
export const WORKER = (() => {
  const [, , wide, high] = SIGNS.find((sign) => sign.id === 'worker').box.split(' ').map(Number);
  return { wide, high };
})();

/**
 * The signpost's outline: square at the left, and at the right the point, two straight edges from where
 * the board begins to narrow to the tip. The tip lies above half the board's height. Every place is
 * counted from the board's right end, so that a longer board keeps the same point.
 */
const postCorner = (x, y) => `calc(100% - ${q(P.post.right - x)}) ${(((y - P.post.top) / (P.post.bottom - P.post.top)) * 100).toFixed(2)}%`;
const POST_SHAPE = ['0 0', postCorner(P.post.narrowsFrom, P.post.top), postCorner(P.post.right, P.post.tipY), postCorner(P.post.narrowsFrom, P.post.bottom), '0 100%'].join(', ');
const BANNER_SHAPE = `0 0, calc(100% - ${q(13)}) 0, 100% 50%, calc(100% - ${q(13)}) 100%, 0 100%`;
const NECK = P.neck;
const TEXT = P.own.text;
const NO_ART = P.own.noArt;
const C = P.costConstruction;
/** A construction's board for a resource: as high as the resource's row on the print, with the pad above and below it. */
const boardHigh = (row) => row.bottom - row.top + 2 * C.plankPad;

/**
 * The thin light edge of a banner whose brown stands on a picture of nearly the same tone (the Crane's,
 * for one: src/game/frame/edge.ts has the list). `width` is in pixels of the measured picture.
 */
export const BANNER_EDGE = { colour: OURS.roll, width: 2.5 };

/** The ground of a forest board: the green band's colour laid over the site's card colour at 45 %. */
export const BOARD_GROUND = mix(DRAWN.band.green, OURS.sheet, 0.45);
const SCENE_H = (W * TILE.size.height) / TILE.size.width;
const tx = (share) => q(share * W);
const ty = (share) => q(share * SCENE_H);
const T = TILE;

const c = DRAWN;
const colours = Object.keys(c.band)
  .map((name) => `.ec[data-colour='${name}'] { --ec-band: ${c.band[name]}; --ec-gem-dark: ${c.gemDark[name]}; --ec-tint: ${TINT[name]}; }`)
  .join('\n');

export const frameCss = () => `/* Written by src/game/make-frame.mjs (npm run frame:make) from the numbers of src/game/frame/: change those, not this file. */

/* ================================================================ the card */

.ec {
  container-type: inline-size;
  display: flex;
  flex: 1 0 auto;
  flex-direction: column;
  width: 100%;
  margin: 0;
  --ec-display: var(--kit-font-display);
  --ec-body: var(--kit-font-body);
  --ec-ink: ${OURS.ink};
  --ec-ink-soft: ${OURS.inkSoft};
  --ec-parchment: ${c.parchment};
  --ec-roll: ${OURS.roll};
  --ec-roll-crease: ${OURS.rollCrease};
  --ec-root: ${c.root};
  --ec-lobe: ${c.lobe};
  --ec-marks: ${c.marks};
  --ec-coin: ${c.coin};
  --ec-coin-ring: ${OURS.coinRing};
  --ec-coin-digit: ${c.coinDigit};
  --ec-kind: ${c.kind};
  --ec-plank: ${c.plank};
  --ec-post: ${c.post};
  --ec-post-letters: ${c.postLetters};
  --ec-banner: ${c.banner};
  --ec-banner-letters: ${c.bannerLetters};
  --ec-banner-edge: ${BANNER_EDGE.colour};
}
${colours}

.ec-face {
  position: relative;
  isolation: isolate;
  overflow: hidden;
  display: flex;
  flex: 1 0 auto;
  flex-direction: column;
  width: 100%;
  /* the print's proportions (${W} : ${H}); a text too long for its sheet makes the sheet, and the card, taller */
  min-height: ${q(H)};
  border-radius: ${q(P.own.corner)};
  /* the copy marks' floors: none on a card ${STEPS.marksSturdy} px wide or wider (see the step below) */
  --ec-u: calc(100cqw / ${W});
  --ec-f-w: 0px;
  --ec-f-l: 0px;
  --ec-f-p: 0px;
  --ec-f-gap: 0px;
  --ec-f-pad: 0px;
  --ec-print: 1;
  --ec-pic-top: ${q(NO_ART.top.critter)};
  --ec-lobe-up: 0px;
  background: var(--ec-tint);
  box-shadow: 0 0 0 1px var(--es-card-line);
  color: var(--ec-ink);
  font-family: var(--ec-body);
  font-size: 16px;
  font-weight: 400;
  line-height: 1.15;
  letter-spacing: normal;
  text-align: left;
}
.ec-face *,
.ec-face *::before,
.ec-face *::after {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}
.ec[data-type='construction'] .ec-face { --ec-pic-top: ${q(NO_ART.top.construction)}; }
.ec[data-aka] .ec-face { --ec-pic-top: ${q(NO_ART.top.critter)}; }
.ec-sr {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

/* ---- no picture (the art is switched off): the card's tint, and in small type the words of what the
   picture shows, right of the post and above the band */
.ec-pic {
  position: absolute;
  z-index: 1;
  left: ${q(NO_ART.left)};
  right: ${q(NO_ART.rightRoom)};
  top: var(--ec-pic-top);
  /* down to y ${NO_ART.bottom}, above the lobe; where the lobe has grown upward (a narrow card), that much less */
  height: calc(${q(NO_ART.bottom)} - var(--ec-pic-top) - var(--ec-lobe-up));
  overflow: hidden;
  font-size: max(${FLOOR.words}px, ${q(TYPE.picture)});
  line-height: 1.22;
}
.ec-pic__label {
  display: block;
  margin-bottom: 0.25em;
  color: var(--ec-ink-soft);
  font-size: max(${FLOOR.capitals}px, 0.8em);
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}
.ec-pic__short {
  display: none;
}
.ec-pic__long + .ec-pic__long {
  margin-top: 0.4em;
}
/* a card with the sign OPEN and without its picture: the words begin right of the sign */
.ec[data-open] .ec-pic {
  left: ${q(P.open.right + P.own.openRoom)};
}

/* ---- the card's own art: one picture for the whole card. On the print the picture runs to the card's
   four edges behind every part of the frame, and so does this one: as wide as the card and as high as
   the print (${H} of ${W}), from the card's top. Its middle is the printed picture at the print's place and
   scale (x ${P.crop.critter.left} to ${W} on a critter, x ${P.crop.construction.left} to ${W} on a construction; y 0 to ${P.crop.critter.bottom}); around it the picture is
   extended. It lies under every part of the frame. */
.ec-art {
  position: absolute;
  z-index: 1;
  left: 0;
  top: 0;
  width: 100cqw;
  height: ${q(H)};
  max-width: none;
  display: block;
  border: 0;
  /* until the picture has loaded its place has the card's tint. The tint is the picture's own ground and
     not the face's: a ground on the face would show through the soft edge of the card's rounded corners */
  background: var(--ec-tint);
}
.ec[data-art='shown'] .ec-face {
  background: none;
}
/* a card that its text makes taller than the print, or that stands in a taller place: under the picture
   lies the same picture once more, upside down, so that it goes on from its own lower edge (its mirror
   image) and no ground shows. It begins two real pixels higher than the first ends and lies under the
   first: a turned picture's edge is drawn soft where it falls on a fraction of a pixel, and under the
   first picture, whose own edge is drawn hard, that row is covered. */
.ec-more {
  position: absolute;
  z-index: 0;
  left: 0;
  top: calc(${q(H)} - 2px);
  width: 100cqw;
  height: ${q(H)};
  max-width: none;
  display: block;
  border: 0;
  transform: scaleY(-1);
}

/* ---- the post (a vine on a critter, a trunk on a construction): a straight bar whose middle is the
   middle of the cost boards, x ${P.stem.middle} */
.ec-stem {
  position: absolute;
  z-index: 2;
  left: ${q(P.stem.middle - P.stem.wide.critter / 2)};
  top: ${q(P.stem.top)};
  width: ${q(P.stem.wide.critter)};
  height: ${q(P.stem.bottom - P.stem.top)};
  border-radius: ${q(P.stem.round.critter)};
  background: var(--ec-root);
}
.ec[data-type='construction'] .ec-stem {
  left: ${q(P.stem.middle - P.stem.wide.construction / 2)};
  width: ${q(P.stem.wide.construction)};
  border-radius: ${q(P.stem.round.construction)};
}

/* ---- the sign OPEN with its point token (Inn, Post Office): the drawing in its square box, x ${P.open.left} to
   ${P.open.right}, y ${P.open.top} to ${P.open.bottom}, where the print's sign hangs on the trunk. It lies over the post and the
   picture and under the gem, the roots and the lobe. */
.ec-open,
.ec-open-rim {
  position: absolute;
  z-index: 2;
  left: ${q(P.open.left)};
  top: ${q(P.open.top)};
  width: ${q(P.open.right - P.open.left)};
  height: ${q(P.open.bottom - P.open.top)};
}
.ec-open img,
.ec-open-rim img {
  display: block;
  width: 100%;
  height: 100%;
}
/* the sign's rim, a layer of its own under the board: thin, in the colour of the text sheet's crease,
   and it can only lighten what lies under it, channel by channel: on a ground lighter than its tone in
   every channel there is no rim; on a dark ground it is a thin tan line */
.ec-open-rim {
  mix-blend-mode: lighten;
  pointer-events: none;
}

/* ---- the name band: y ${P.band.top} to ${P.band.bottom}; seen from x ${P.band.left} (the roots) to x ${P.band.right} (the coin's ring) */
.ec-band {
  position: absolute;
  z-index: 3;
  left: ${q(P.band.drawnFrom)};
  top: ${q(P.band.top)};
  width: ${q(P.coin.cx - P.band.drawnFrom)};
  height: ${q(P.band.bottom - P.band.top)};
  background: var(--ec-band);
}
/* the name is the entry's heading, and in the list the link that opens it. It stands on the band: its
   middle at the place worked out for its length (frame/fit.ts). The heading is a line without a height
   at the band's middle, and the name lies across it, so the link has the name's own box: a link around
   a name that is placed by itself would have no box, and nothing could be pressed at its middle. The
   link's ground (the kit's) is the whole face, above every part of it. */
.ec .ec-face .kit-card__title {
  position: static;
  z-index: 20;
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  height: 0;
  overflow: visible;
  margin: ${q((P.band.top + P.band.bottom) / 2 + P.own.nameShift)} 0 -${q((P.band.top + P.band.bottom) / 2 + P.own.nameShift)};
  /* the name's middle is right of the card's: the line begins as far from the left edge as its middle is from the right one */
  padding: 0 0 0 calc((2 * var(--ec-name-middle, ${P.name.middle.critter}) - ${W}) * 100cqw / ${W});
  font-size: 1rem;
  font-weight: 400;
  letter-spacing: normal;
}
.ec .ec-face .kit-card__title a {
  flex: none;
}
.ec .ec-face .kit-card__title a::after {
  border-radius: ${q(P.own.corner)};
}
.ec-name {
  flex: none;
  color: #fff;
  font-family: var(--ec-display);
  font-size: calc(var(--ec-name-size, ${TYPE.name}) * 100cqw / ${W});
  font-weight: 700;
  line-height: 1;
  text-shadow: 0 ${q(1.5)} ${q(3)} rgb(0 0 0 / 0.4);
  text-transform: uppercase;
  white-space: nowrap;
}
.ec-cap {
  font-size: ${TYPE.nameInitial}em;
  line-height: 1;
}

/* ---- the text box: a sheet x ${P.box.left} to ${P.box.right}, from the band (y ${P.box.top}) down; flat to y ${P.box.crease - 1}, then its rolled
   lower edge to y ${P.box.bottom}. On a construction the sheet stops at y ${P.box.constructionStopsAt} right of x ${P.box.constructionStopsFrom} and the roll ends at
   x ${P.box.constructionRollEnds}. Drawn as the sheet down to y ${P.box.constructionStopsAt} and the roll hung under it. The sheet is the one part in the
   flow: it grows with a long text and with a taller place. */
.ec-box {
  position: relative;
  z-index: 4;
  display: flex;
  flex: 1 0 auto;
  flex-direction: column;
  min-height: ${q(P.box.constructionStopsAt - P.box.top)};
  margin: ${q(P.box.top)} ${q(W - P.box.right)} ${q(H - P.box.constructionStopsAt)} ${q(P.box.left)};
  padding: ${q(TEXT.top - P.box.top)} ${q(26)} ${q(P.box.constructionStopsAt - TEXT.critterBottom)};
  border-radius: ${q(8)} ${q(8)} 0 0;
  background: var(--ec-parchment);
}
.ec[data-type='construction'] .ec-box {
  padding-bottom: ${q(P.box.constructionStopsAt - TEXT.constructionBottom)};
}
.ec-roll {
  position: absolute;
  left: 0;
  top: calc(100% - ${q(P.box.constructionStopsAt - P.box.crease)});
  width: 100%;
  height: ${q(P.box.bottom - P.box.crease)};
  border-top: max(1px, ${q(2)}) solid var(--ec-roll-crease);
  border-radius: 0 0 ${q(16)} ${q(16)};
  background: var(--ec-roll);
}
.ec[data-type='construction'] .ec-roll {
  width: ${q(P.box.constructionRollEnds - P.box.left)};
  border-radius: 0 ${q(19)} ${q(19)} ${q(16)};
}
.ec-kind {
  position: absolute;
  left: ${q(P.kind.middle - P.box.left)};
  top: ${q((P.kind.top + P.kind.bottom) / 2 + 1.5 - P.box.top)};
  transform: translate(-50%, -50%);
  color: var(--ec-kind);
  font-size: max(${FLOOR.capitals}px, calc(var(--ec-kind-size, ${TYPE.kindMost}) * 100cqw / ${W}));
  font-weight: 700;
  letter-spacing: 0.02em;
  line-height: 1;
  text-transform: uppercase;
  white-space: nowrap;
}
.ec-text {
  position: relative;
  z-index: 1;
  display: flex;
  flex: 1 0 auto;
  flex-direction: column;
  text-align: center;
}
.ec-small {
  flex: none;
  margin-bottom: ${q(TEXT.smallEnds - TEXT.top - TYPE.small * 1.2)};
  font-size: max(${FLOOR.words}px, ${q(TYPE.small)});
  font-style: italic;
  line-height: 1.2;
}
.ec-main {
  flex: 1 0 auto;
  display: flex;
  flex-direction: column;
  justify-content: center;
  font-size: max(${FLOOR.words}px, ${q(TYPE.main)});
  line-height: 1.13;
}
.ec-main b {
  font-weight: 700;
}
.ec-flavour {
  flex: none;
  padding-top: ${q(8.5)};
  border-top: max(1px, ${q(2)}) dashed var(--ec-kind);
  font-size: max(${FLOOR.words}px, ${q(TYPE.flavour)});
  font-style: italic;
  line-height: 1.2;
}

/* ---- signs set in a line of text: as high as the line's letters, and at least ${FLOOR.sign} px */
.ec-sign {
  display: inline-block;
  width: max(${FLOOR.sign}px, 1.05em);
  height: max(${FLOOR.sign}px, 1.05em);
  vertical-align: -0.2em;
}
.ec-sign--any,
.ec-sign--card {
  width: max(${FLOOR.sign + 2}px, 1.3em);
  height: max(${FLOOR.sign + 2}px, 1.3em);
  vertical-align: -0.3em;
}
/* a symbol the site has no drawing for: its words, in a small box. The words break like the words
   around them: a box that kept to one line would reach out of the text sheet on a narrow card. Each
   piece of a broken box is a box of its own, with its own round ends. */
.ec-any {
  display: inline;
  padding: 0.12em 0.5em 0.14em;
  border-radius: 0.7em;
  -webkit-box-decoration-break: clone;
  box-decoration-break: clone;
  background: var(--ec-plank);
  color: #fff;
  font-size: max(${FLOOR.capitals}px, 0.7em);
  font-weight: 700;
  letter-spacing: 0.04em;
  line-height: 1;
  text-transform: uppercase;
  vertical-align: 0.14em;
}
/* a point token: the coin's drawing under its number */
.ec-token {
  position: relative;
  isolation: isolate;
  display: inline-grid;
  place-items: center;
  width: 1.3em;
  height: 1.3em;
  color: var(--ec-coin-digit);
  font-family: var(--ec-display);
  font-size: max(${FLOOR.capitals}px, 0.95em);
  font-weight: 700;
  line-height: 1;
  vertical-align: -0.28em;
}
.ec-token .ec-sign {
  position: absolute;
  z-index: -1;
  left: -5%;
  top: -5%;
  width: 110%;
  height: 110%;
}
.ec-token b {
  font: inherit;
}
.ec-token.ec-lead {
  display: grid;
  margin: 0 auto 0.12em;
  font-size: max(13px, ${q(43)});
}
.ec-nb {
  white-space: nowrap;
}
/* a worker space: the paw print in its oval, above a text that begins with it (two side by side where the
   print has two), or in a line */
.ec-workersign {
  display: block;
  width: max(48px, ${q(150)});
  margin: 0 auto 0.3em;
  line-height: 0;
}
.ec-spaces {
  display: flex;
  flex: none;
  justify-content: center;
  gap: ${q(18)};
}
.ec-spaces .ec-workersign {
  margin: 0 0 0.3em;
}
/* the sign is as wide as its place and as high as its drawing is for that width (${WORKER.wide} by ${WORKER.high}, the
   box of the drawing in signs.mjs). The style sheet says so: a picture that is still on its way has no
   height of its own, and the lines that fit under a sign are counted when the card is drawn. */
.ec-workersign .ec-sign {
  display: block;
  width: 100%;
  height: auto;
  aspect-ratio: ${WORKER.wide} / ${WORKER.high};
  vertical-align: 0;
}
.ec-workersign--inline {
  display: inline-block;
  width: 2.6em;
  margin: 0;
  vertical-align: -0.3em;
}

/* ---- the roots under the gem: by eye; they end at x ${P.band.left}, where the band begins to show */
.ec-roots {
  position: absolute;
  z-index: 5;
  left: ${q(P.roots.left)};
  top: ${q(P.roots.top)};
  width: ${q(P.roots.right - P.roots.left)};
  height: ${q(P.roots.bottom - P.roots.top)};
  border-radius: 48% 52% 58% 42% / 62% 46% 54% 38%;
  background: var(--ec-root);
}
/* the root that carries the lobe: one plain shape in the roots' colour between the gem and the lobe; it
   ends at x ${P.band.left}, as the roots do, and lies under the gem and the lobe. By eye. */
.ec-roots::before {
  content: '';
  position: absolute;
  left: ${q(NECK.left - P.roots.left)};
  top: ${q(NECK.top - P.roots.top)};
  width: ${q(P.band.left - NECK.left)};
  height: ${q(NECK.bottom - NECK.top)};
  border-radius: 46% 54% 30% 40% / 62% 56% 44% 38%;
  background: var(--ec-root);
}

/* ---- the type symbol: the gem x ${P.gem.left} to ${P.gem.right}, y ${P.gem.top} to ${P.gem.bottom}; the symbol x ${P.symbol.left} to ${P.symbol.right}, y ${P.symbol.top} to ${P.symbol.bottom} */
.ec-gem {
  position: absolute;
  z-index: 6;
  left: ${q(P.gem.left)};
  top: ${q(P.gem.top)};
  width: ${q(P.gem.right - P.gem.left)};
  height: ${q(P.gem.bottom - P.gem.top)};
  border-radius: 50% 50% 50% 50% / 56% 56% 44% 44%;
  background: var(--ec-band);
  box-shadow: inset 0 0 0 ${q(5)} var(--ec-gem-dark);
}
.ec-gem .ec-sign {
  position: absolute;
  left: ${q(P.symbol.left - P.gem.left)};
  top: ${q(P.symbol.top - P.gem.top)};
  width: ${q(P.symbol.right - P.symbol.left)};
  height: ${q(P.symbol.bottom - P.symbol.top)};
}

/* ---- the copy marks: strokes on a lobe right of the gem (lobe x ${P.lobe.left} to ${P.lobe.right}, y ${P.lobe.top} to ${P.lobe.bottom}). Each stroke
   has its measured place, lean, length and width (frame/fit.ts, marksOf). The lobe keeps its lower left
   corner and grows up and to the right where the strokes are at their floors. Its foot is placed from
   the card's top, as the band, the gem and the coin are. */
.ec-lobe {
  position: absolute;
  z-index: 7;
  left: ${q(P.lobe.left)};
  top: ${q(P.lobe.bottom)};
  transform: translateY(-100%);
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: ${q(P.lobe.right + LOBE.wider - P.lobe.left)};
  min-height: ${q(P.lobe.bottom - P.lobe.top)};
  padding: max(var(--ec-f-pad), ${q(LOBE.pad.top)}) max(var(--ec-f-pad) * 1.6, ${q(LOBE.pad.right)}) max(var(--ec-f-pad), ${q(LOBE.pad.bottom)}) max(var(--ec-f-pad) * 1.6, ${q(LOBE.pad.left)});
  border-radius: 46% 54% 44% 56% / 58% 60% 40% 42%;
  background: var(--ec-lobe);
}
.ec-marks {
  display: flex;
  align-items: center;
  min-height: max(var(--ec-f-l), ${q(20)});
  transform: translateX(calc(var(--cx, 0) * var(--ec-u) * var(--ec-print)));
}
/* a stroke's place in the row: a point; from one point to the next is the measured step, or the floor */
.ec-at,
.ec-five {
  position: relative;
  flex: none;
  margin-left: calc(max(var(--ec-f-p), var(--p, 0) * var(--ec-u)) + var(--g, 0) * var(--ec-f-gap));
}
.ec-at {
  width: 0;
  height: 0;
}
.ec-five {
  display: flex;
  align-items: center;
  height: 0;
}
.ec-marks > :first-child,
.ec-five > .ec-at:first-child {
  margin-left: 0;
}
/* the stroke itself: its middle on the point, moved up or down to its height in the row, then leant (top to the left) */
.ec-stroke {
  position: absolute;
  left: 0;
  top: 0;
  width: max(var(--ec-f-w), var(--w) * var(--ec-u));
  height: max(var(--ec-f-l), var(--l) * var(--ec-u));
  border-radius: 999px;
  background: var(--ec-marks);
  transform: translate(-50%, -50%) translateY(calc(var(--y) * var(--ec-u))) rotate(calc(var(--a) * -1deg));
}
/* the stroke laid across four (a tally): a bar from the lower left to the upper right corner of its box
   around the four. Its length and its turn are worked out for the card (frame/fit.ts, crossBar). */
.ec-cross {
  position: absolute;
  left: calc(var(--cl) * var(--ec-u) * -1);
  top: calc((var(--ct) + var(--ch)) * var(--ec-u));
  width: calc(var(--clen) * var(--ec-u));
  height: max(var(--ec-f-w), 3 * var(--ec-u));
  border-radius: 999px;
  background: var(--ec-marks);
  transform-origin: 0 50%;
  transform: translateY(-50%) rotate(calc(var(--cturn) * -1deg));
}

/* ---- the points: a coin, middle x ${P.coin.cx} y ${P.coin.cy}; the gold ${P.coin.gold} across, the rim around it ${P.coin.ring} wide */
.ec-coin {
  position: absolute;
  z-index: 8;
  left: ${q(P.coin.cx - P.coin.gold / 2)};
  top: ${q(P.coin.cy - P.coin.gold / 2)};
  display: grid;
  place-items: center;
  width: ${q(P.coin.gold)};
  height: ${q(P.coin.gold)};
  border-radius: 50%;
  background: var(--ec-coin);
  box-shadow: 0 0 0 ${q(P.coin.ring)} var(--ec-coin-ring);
  color: var(--ec-coin-digit);
}
.ec-coin__digit {
  font-family: var(--ec-display);
  font-size: ${q(TYPE.coinDigit)};
  font-weight: 700;
  line-height: 1;
  transform: translateY(${q(P.own.coinDigitShift)});
}

/* ---- the pairing of a critter: a signpost, x ${P.post.left} to its point at ${P.post.right} (the tip at y ${P.post.tipY}), y ${P.post.top} to ${P.post.bottom};
   it narrows from x ${P.post.narrowsFrom}. It keeps its left end and grows to the right with a longer name. */
.ec-post {
  position: absolute;
  z-index: 9;
  left: ${q(P.post.left)};
  top: ${q(P.post.top)};
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: ${q(P.post.right - P.post.left)};
  height: max(${FLOOR.capitals + 6}px, ${q(P.post.bottom - P.post.top)});
  padding: ${q(6)} ${q(POST_PAD.right)} 0 ${q(POST_PAD.left)};
  background: var(--ec-post);
  clip-path: polygon(${POST_SHAPE});
  color: var(--ec-post-letters);
  font-size: max(${FLOOR.capitals}px, calc(var(--ec-post-size, ${TYPE.postMost}) * 100cqw / ${W}));
  font-weight: 700;
  letter-spacing: 0.03em;
  line-height: 1;
  text-transform: uppercase;
  white-space: nowrap;
}

/* ---- the cost: boards x ${P.costCritter.plank.left} to ${P.costCritter.plank.right}, under each other in the order of the cost, ${C.gap} apart, whatever the resources are
   (ours: the print has a row for each resource, and its rows are not evenly apart). A critter's one board y ${P.costCritter.plank.top} to
   ${P.costCritter.plank.bottom}; more than one stand around its middle. A construction's first board begins at y ${C.slots.twig.top - C.plankPad}. No board has a
   place or a margin of its own: the column sets each under the one before it */
.ec-planks {
  position: absolute;
  z-index: 9;
  left: ${q(P.costCritter.plank.left)};
  top: ${q(P.costCritter.plank.top)};
  width: ${q(P.costCritter.plank.right - P.costCritter.plank.left)};
  height: ${q(P.costCritter.plank.bottom - P.costCritter.plank.top)};
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: ${q(C.gap)};
}
.ec[data-type='construction'] .ec-planks {
  top: ${q(C.slots.twig.top - C.plankPad)};
  height: auto;
  justify-content: flex-start;
}
.ec-plank {
  position: relative;
  flex: none;
  height: ${q(P.costCritter.plank.bottom - P.costCritter.plank.top)};
  border-radius: ${q(8)};
  background: var(--ec-plank);
  color: #fff;
}
.ec-plank b {
  position: absolute;
  left: ${q((P.costCritter.digit.left + P.costCritter.digit.right) / 2 - P.costCritter.plank.left)};
  top: 50%;
  transform: translate(-50%, -50%);
  font-family: var(--ec-display);
  font-size: ${q(TYPE.costDigit)};
  font-weight: 700;
  line-height: 1;
}
/* the sign: at its printed place; on a narrow card at least ${FLOOR.sign} px, and then in the middle of the plank's height */
.ec-plank .ec-sign {
  position: absolute;
  left: min(${q(P.costCritter.sign.left - P.costCritter.plank.left)}, calc(100% - ${FLOOR.sign + 1}px));
  top: min(${q(P.costCritter.sign.top - P.costCritter.plank.top)}, calc(50% - ${FLOOR.sign / 2}px));
  width: max(${FLOOR.sign}px, ${q(P.costCritter.sign.right - P.costCritter.sign.left)});
  height: max(${FLOOR.sign}px, ${q(P.costCritter.sign.bottom - P.costCritter.sign.top)});
}
/* a construction's board is as high as its resource's row on the print; one for berries, which no printed construction has, as a critter's */
.ec-plank--twig { height: ${q(boardHigh(C.slots.twig))}; }
.ec-plank--resin { height: ${q(boardHigh(C.slots.resin))}; }
.ec-plank--pebble { height: ${q(boardHigh(C.slots.pebble))}; }
.ec[data-type='construction'] .ec-plank b {
  left: ${q((C.digit.left + C.digit.right) / 2 - C.plank.left)};
}
.ec[data-type='construction'] .ec-plank .ec-sign {
  left: ${q(C.signLeft - C.plank.left)};
  top: calc(50% - ${q(C.signHigh / 2)});
  width: ${q(C.signRight - C.signLeft)};
  height: ${q(C.signHigh)};
}

/* ---- the pairing of a construction: a banner whose point is at x ${P.banner.right}, y ${P.banner.top} to ${P.banner.bottom}, and which begins at
   x ${P.banner.left} or further left for a longer name; beside it the round portrait, x ${P.portrait.left} to ${P.portrait.right}, y ${P.portrait.top} to ${P.portrait.bottom}. Both hang
   from the card's foot. */
.ec-banner {
  position: absolute;
  z-index: 9;
  isolation: isolate;
  right: ${q(W - P.banner.right)};
  bottom: ${q(H - P.banner.bottom)};
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: ${q(P.banner.right - P.banner.left)};
  height: max(${FLOOR.capitals + 5}px, ${q(P.banner.bottom - P.banner.top)});
  padding: 0 ${q(BANNER_PAD.right)} 0 ${q(BANNER_PAD.left)};
  background: var(--ec-banner);
  clip-path: polygon(${BANNER_SHAPE});
  color: var(--ec-banner-letters);
  font-size: max(${FLOOR.capitals}px, calc(var(--ec-banner-size, ${TYPE.bannerMost}) * 100cqw / ${W}));
  font-weight: 700;
  letter-spacing: 0.03em;
  line-height: 1;
  text-transform: uppercase;
  white-space: nowrap;
}
/* a banner whose brown stands on a picture of nearly its own tone gets a thin light edge: the banner's
   shape in the colour of the text sheet's roll, ${BANNER_EDGE.width} px of the print wider all round, with the banner's
   own shape in its brown laid over it (data/art.json names the cards, by its measure) */
.ec[data-edge] .ec-banner {
  right: ${q(W - P.banner.right - BANNER_EDGE.width)};
  bottom: ${q(H - P.banner.bottom - BANNER_EDGE.width)};
  min-width: calc(${q(P.banner.right - P.banner.left)} + 2 * max(1px, ${q(BANNER_EDGE.width)}));
  height: calc(max(${FLOOR.capitals + 5}px, ${q(P.banner.bottom - P.banner.top)}) + 2 * max(1px, ${q(BANNER_EDGE.width)}));
  padding: 0 calc(${q(BANNER_PAD.right)} + max(1px, ${q(BANNER_EDGE.width)})) 0 calc(${q(BANNER_PAD.left)} + max(1px, ${q(BANNER_EDGE.width)}));
  background: var(--ec-banner-edge);
}
.ec[data-edge] .ec-banner::before {
  content: '';
  position: absolute;
  z-index: -1;
  inset: max(1px, ${q(BANNER_EDGE.width)});
  background: var(--ec-banner);
  clip-path: polygon(${BANNER_SHAPE});
}
.ec-portrait {
  position: absolute;
  z-index: 10;
  left: ${q(P.portrait.left)};
  bottom: ${q(H - P.portrait.bottom)};
  width: ${q(P.portrait.right - P.portrait.left)};
  height: ${q(P.portrait.bottom - P.portrait.top)};
  border: ${q(6)} solid var(--ec-root);
  border-radius: 50%;
  background: var(--ec-tint);
}
/* the paired critter's face in the disc. The cut is the square round the whole disc, so the face fills
   the disc and the ring is drawn over it: no ground lies between the two */
.ec-portrait--face {
  overflow: hidden;
  border: 0;
  background: none;
}
.ec-portrait--face img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.ec-portrait--face::after {
  content: '';
  position: absolute;
  inset: 0;
  border: ${q(6)} solid var(--ec-root);
  border-radius: 50%;
}

/* ---- the printed name, where the site's name on the band is another: a small sheet in the upper right corner */
.ec-aka {
  position: absolute;
  z-index: 9;
  right: ${q(28)};
  top: ${q(28)};
  padding: ${q(7)} ${q(11)};
  border-radius: ${q(8)};
  background: var(--ec-parchment);
  color: var(--ec-kind);
  font-size: max(${FLOOR.capitals}px, ${q(TYPE.aka)});
  font-weight: 600;
  line-height: 1.1;
  white-space: nowrap;
}

/* ---- a card narrower than ${STEPS.marksSturdy} px: the copy marks are sturdier than the print's, so that they can be
   counted. A stroke is at least ${FLOOR.strokeWidth} px wide and ${FLOOR.strokeLength} px long, two strokes' middles are at least ${FLOOR.strokePitch} px apart, a
   tally has ${FLOOR.tallyGap} px more after its five, and the stroke laid across lies in the strokes' upper half, so
   that their feet stand free. */
@container (max-width: ${STEPS.marksSturdy - 0.02}px) {
  .ec-face {
    --ec-f-w: ${FLOOR.strokeWidth}px;
    --ec-f-l: ${FLOOR.strokeLength}px;
    --ec-f-p: ${FLOOR.strokePitch}px;
    --ec-f-gap: ${FLOOR.tallyGap}px;
    --ec-f-pad: 3.5px;
    --ec-print: 0;
    /* how far the lobe's top stands above its printed place (y ${P.lobe.top}) when its strokes and its padding are at their floors */
    --ec-lobe-up: max(0px, max(${FLOOR.strokeLength}px, ${q(20)}) + max(3.5px, ${q(LOBE.pad.top)}) + max(3.5px, ${q(LOBE.pad.bottom)}) - ${q(P.lobe.bottom - P.lobe.top)});
  }
  /* the box of the stroke across: 2.5 px left of the first stroke to 1 px right of the fourth, ${(FLOOR.strokeLength * 0.55).toFixed(1)} px
     high; the bar from its lower left to its upper right corner (${CROSS_SMALL.turn} degrees at the strokes' floor) */
  .ec-cross {
    left: -2.5px;
    top: ${(FLOOR.strokeLength * 0.55 - FLOOR.strokeLength * 0.41).toFixed(1)}px;
    width: calc((100% + 3.5px) * ${CROSS_SMALL.stretch});
    transform: translateY(-50%) rotate(-${CROSS_SMALL.turn}deg);
  }
}

/* ---- a card narrower than ${STEPS.noFlavour} px (the list): the picture's words are the short ones; the line in italics
   at the bottom of a critter is left to the large card */
@container (max-width: ${STEPS.noFlavour - 0.02}px) {
  .ec-flavour,
  .ec-pic__long {
    display: none;
  }
  .ec-pic__short {
    display: block;
  }
  .ec-box {
    padding-bottom: ${q(P.box.constructionStopsAt - TEXT.plainBottom)};
  }
}

/* ---- a card narrower than ${STEPS.kindUnder} px: the Unique/Common line is at or near its floor and its longest wording
   no longer fits between the roots and the coin, so it stands under the coin, in the middle of the box */
@container (max-width: ${STEPS.kindUnder - 0.02}px) {
  .ec-kind {
    left: 50%;
    top: calc(${q(P.coin.bottom + P.coin.ring + P.own.kindUnderCoin - P.box.top)} + ${FLOOR.capitals / 2 + 1}px);
  }
  .ec-box {
    padding-top: calc(${q(P.coin.bottom + P.coin.ring + P.own.kindUnderCoin - P.box.top)} + ${FLOOR.capitals + 4}px);
  }
}

/* ---- a card narrower than ${STEPS.tiny} px: the small line in italics and the round portrait are left to the large
   card; a construction's text ends above its banner */
@container (max-width: ${STEPS.tiny - 0.02}px) {
  .ec-box {
    padding-left: ${q(12)};
    padding-right: ${q(12)};
  }
  .ec[data-type='construction'] .ec-box {
    padding-bottom: max(${q(P.box.constructionStopsAt - TEXT.plainBottom)}, calc(${FLOOR.capitals + 5 + 3}px - ${q(P.banner.bottom - P.box.constructionStopsAt)}));
  }
  .ec-small,
  .ec-portrait {
    display: none;
  }
  .ec-banner,
  .ec[data-edge] .ec-banner {
    right: ${q(W - P.box.right)};
  }
  .ec-main {
    line-height: 1.12;
  }
}

/* ---- in the list every card has one height (the kit's list), and it is the printed card's: ${H} of ${W},
   a little more on a narrow card (place.ts). The face fills its place. A text that needs more room than
   its sheet then has is cut at a whole line with an ellipsis (PrintedCard.tsx counts the lines that fit),
   and is whole in the opened card, which grows with its text. */
.kit-card--grid .ec-face,
.kit-card--grid .ft-face {
  flex: 1 1 0;
  min-height: 0;
}
.kit-card--grid .ec-box,
.kit-card--grid .ec-text,
.kit-card--grid .ec-main {
  flex: 1 1 0;
  min-height: 0;
}
.kit-card--grid .ec-main {
  overflow: hidden;
  justify-content: safe center;
}
.kit-card--grid .ec-words {
  display: -webkit-box;
  flex: none;
  overflow: hidden;
  -webkit-box-orient: vertical;
}
.kit-card--grid .ft-box {
  flex: 1 1 0;
  min-height: 0;
  overflow: hidden;
}

/* ---- where the card stands. A framed card has no sheet of the kit's around it: it stands on the page's
   own ground, with the page's inks for what is said under it (theme.css gives a card its own inks, and
   leaves this one out). */
.kit-card[data-tone='frame'] {
  overflow: visible;
  border: 0;
  border-radius: 0;
  background: none;
  box-shadow: none;
}
/* under an opened card: the way to the card's page on the rules site, a finger high */
.ec-under {
  margin: 0;
}
.ec-original {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  color: var(--es-link);
  font-size: 15px;
  font-weight: 600;
  text-underline-offset: 0.15em;
}
.ec-original:focus-visible {
  outline: 3px solid var(--kit-focus);
  outline-offset: 2px;
}

/* ---- under the card: the credit of its picture. In the list one short line (two on a narrow card), 12 px
   on lines of 15; under an opened card the line and the sentence about the ground, 14 px on lines of 18.
   Whole pixels, so that the rows of the list stand on whole pixels. */
.ec figcaption {
  flex: none;
  margin: 4px 0 0;
  color: var(--kit-ink-soft);
  font-family: var(--kit-font-body);
  font-size: 12px;
  font-style: normal;
  line-height: 15px;
  text-align: left;
}
.ec figcaption[data-ground='full'] {
  margin-top: 6px;
  padding: 4px 0;
  font-size: 14px;
  line-height: 18px;
}

/* ================================================================ the board of a forest location
   As wide and as high as a card (${W} : ${H}), so that it stands in the list's rows with the cards. Its upper
   part has the printed tile's shape (${T.size.width} : ${T.size.height}) with the tile's parts at their shares (frame/forest.ts);
   its lower part is the card frame's sheet with the kind's line and the entry's words. Every colour is
   one of the card frame's, but the ground: the green band's colour laid over the site's card colour at 45 %. */
.ft {
  --ft-ground: ${BOARD_GROUND};
}
.ft-face {
  position: relative;
  isolation: isolate;
  overflow: hidden;
  display: flex;
  flex: 1 0 auto;
  flex-direction: column;
  width: 100%;
  min-height: ${q(H)};
  border-radius: ${q(P.own.corner)};
  background: var(--ft-ground);
  box-shadow: 0 0 0 1px var(--es-card-line);
  color: var(--ec-ink);
  font-family: var(--ec-body);
  font-size: 16px;
  font-weight: 400;
  line-height: 1.15;
  letter-spacing: normal;
  text-align: left;
}
.ft-face *,
.ft-face *::before,
.ft-face *::after {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}
.ec .ft-face .kit-card__title {
  position: static;
  overflow: visible;
  margin: 0;
  font-size: 1rem;
  font-weight: 400;
  letter-spacing: normal;
  white-space: normal;
}
.ec .ft-face .kit-card__title a::after {
  z-index: 20;
  border-radius: ${q(P.own.corner)};
}
.ft-scene {
  position: relative;
  flex: 0 0 auto;
  width: 100%;
  height: ${q(SCENE_H)};
}
/* the board: x ${T.board.left} to ${T.board.right}, y ${T.board.top} to ${T.board.bottom} of the tile. It keeps its foot on the post and its middle, and
   grows upward and to both sides where what it says needs more room (words, on a narrow board) */
.ft-board {
  position: absolute;
  z-index: 2;
  left: ${tx((T.board.left + T.board.right) / 2)};
  bottom: ${ty(1 - T.board.bottom)};
  transform: translateX(-50%);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: ${q(6)} ${q(16)};
  width: max-content;
  min-width: ${tx(T.board.right - T.board.left)};
  max-width: ${tx(0.9)};
  min-height: ${ty(T.board.bottom - T.board.top)};
  padding: ${q(14)} ${q(22)};
  border-radius: ${q(10)};
  background: var(--ec-plank);
  color: var(--ec-post-letters);
  font-size: max(${FLOOR.words}px, ${q(36)});
  font-weight: 700;
  line-height: 1.15;
  text-align: center;
}
.ft-way {
  display: inline-flex;
  align-items: center;
  gap: ${q(8)};
}
.ft-or {
  font-size: max(${FLOOR.capitals}px, ${q(30)});
  font-weight: 600;
}
.ft-words {
  display: block;
  max-width: 100%;
  white-space: normal;
  text-wrap: balance;
}
.ft-n {
  font-family: var(--ec-display);
  font-size: max(13px, ${q(70)});
  line-height: 1;
}
.ft-board .ec-sign {
  width: max(${FLOOR.sign + 2}px, ${q(92)});
  height: max(${FLOOR.sign + 2}px, ${q(92)});
  vertical-align: middle;
}
.ft-board .ec-sign--any,
.ft-board .ec-sign--card {
  width: max(${FLOOR.sign + 4}px, ${q(104)});
  height: max(${FLOOR.sign + 4}px, ${q(104)});
}
/* the post: x ${T.post.left} to ${T.post.right}, from the board's foot (y ${T.post.top}) to y ${T.post.bottom} */
.ft-post {
  position: absolute;
  z-index: 1;
  left: ${tx(T.post.left)};
  top: calc(${ty(T.post.top)} - 1px);
  width: ${tx(T.post.right - T.post.left)};
  height: calc(${ty(T.post.bottom - T.post.top)} + 1px);
  border-radius: 0 0 ${q(8)} ${q(8)};
  background: var(--ec-root);
}
/* the two worker spaces: x ${T.space1.left} to ${T.space1.right} and x ${T.space2.left} to ${T.space2.right}, y ${T.space1.top} to ${T.space1.bottom}: the drawing of a worker space in each.
   The second is for four players or more, and its mark stands at its upper right, where the print has its own */
.ft-space {
  position: absolute;
  z-index: 1;
  top: ${ty(T.space1.top)};
  width: ${tx(T.space1.right - T.space1.left)};
  height: ${ty(T.space1.bottom - T.space1.top)};
}
.ft-space--1 { left: ${tx(T.space1.left)}; }
.ft-space--2 { left: ${tx(T.space2.left)}; }
.ft-space .ec-sign {
  display: block;
  width: 100%;
  height: 100%;
  vertical-align: 0;
}
.ft-four {
  position: absolute;
  z-index: 3;
  right: ${tx(1 - T.four.right)};
  top: ${ty(T.four.top)};
  width: max(20px, ${q(86)});
}
.ft-four .ec-sign {
  display: block;
  width: 100%;
  height: auto;
}
/* the sheet: the card frame's, x ${P.box.left} to ${P.box.right}, with the kind's line and the entry's words */
.ft-box {
  flex: 1 0 auto;
  margin: ${q(10)} ${q(W - P.box.right)} ${q(H - P.box.bottom)} ${q(P.box.left)};
  padding: ${q(30)} ${q(30)} ${q(34)};
  border-radius: ${q(8)} ${q(8)} ${q(16)} ${q(16)};
  background: var(--ec-parchment);
  text-align: center;
  white-space: normal;
}
.ft-kind {
  color: var(--ec-kind);
  font-family: var(--ec-body);
  font-size: max(${FLOOR.capitals}px, ${q(TYPE.kindMost)});
  font-weight: 700;
  letter-spacing: 0.02em;
  line-height: 1.1;
  text-transform: uppercase;
}
.ft-text {
  margin-top: ${q(24)};
  font-size: max(${FLOOR.words}px, ${q(TYPE.main)});
  line-height: 1.2;
  overflow-wrap: break-word;
}
`;

/**
 * The stroke across where the strokes are at their floors (a card narrower than STEPS.marksSturdy): its box
 * is three steps of the floor and 3.5 px wide, and 0.55 of a stroke's floor high.
 */
function crossSmall() {
  const wide = 3 * FLOOR.strokePitch + 3.5;
  const high = Number((FLOOR.strokeLength * 0.55).toFixed(1));
  const turn = Math.atan2(high, wide);
  return { turn: ((turn * 180) / Math.PI).toFixed(1), stretch: (1 / Math.cos(turn)).toFixed(4) };
}
const CROSS_SMALL = crossSmall();

/**
 * The elements whose rules make a shape (the kit's data test names each such rule): the frame is on the
 * record under these names. The parts that are plain boxes (the band, the post, the cost boards, the coin,
 * the text sheet, a forest board) belong to the same drawing and have no name of their own here.
 */
export const SHAPES = ['.ec-roll', '.ec-roots', '.ec-gem', '.ec-lobe', '.ec-stroke', '.ec-cross', '.ec-post', '.ec-banner'];

/** The entry of the frame in data/sources.json. */
export function entry() {
  return {
    kind: 'site',
    title:
      "The frame of a card and the board of a forest location: the name band, the gem of the type symbol, the copy marks on their root, the post with the cost boards, the coin of the points, the text sheet with its rolled edge, the signpost and the banner of the pairing; a forest location's board on its post",
    author: MODEL,
    source: 'original',
    madeByModel: {
      model: MODEL,
      day: DAY,
      code: true,
      after:
        "Drawn after the look of the printed card and of a printed forest tile, which are the publisher's design. The places of the parts were measured on pictures of the printed cards and are kept as shares of the card's width, but for the cost boards of a construction: the print has a row for each resource and leaves it empty on a card that does not cost it, and the frame sets a card's boards under each other with one gap, the first where the print has the twigs' board. No pixel and no path of a publisher's file is in the style sheet, and nothing was traced.",
      printColours: {
        note: "Medians of the pixels of the printed cards' pictures, taken over as measured. The six of the type symbols are the dark tone of each gem and the green of the name band; the frame draws that green 4 % darker, so that white letters read on it.",
        gemDark: PRINT.gemDark,
        band: PRINT.band,
        bandGreenDrawn: DRAWN.band.green,
        coin: PRINT.coin,
        coinDigit: PRINT.coinDigit,
        kind: PRINT.kind,
        parchment: PRINT.parchment,
        plank: PRINT.plank,
        post: PRINT.post,
        postLetters: PRINT.postLetters,
        banner: PRINT.banner,
        root: PRINT.root,
        marks: PRINT.marks,
      },
    },
    permission: { ...RULING },
    ornament: { styleSheet: STYLE_SHEET, selectors: SHAPES },
    credit: "AI-made for this site: written as code by an AI model after the look of the printed card, which is the publisher's design. No file of the game is in it.",
  };
}

/** Whether an entry of data/sources.json is this script's to write. */
export const isFrame = (asset) => asset.ornament?.styleSheet === STYLE_SHEET;

function main() {
  writeFileSync(path.join(root, STYLE_SHEET), frameCss());
  const sourcesFile = path.join(root, 'data/sources.json');
  const sources = JSON.parse(readFileSync(sourcesFile, 'utf8'));
  // The frame stands before the ornaments of the other style sheets, or last.
  const others = sources.assets.filter((asset) => !isFrame(asset));
  const first = others.findIndex((asset) => asset.ornament);
  const at = first >= 0 ? first : others.length;
  sources.assets = [...others.slice(0, at), entry(), ...others.slice(at)];
  writeFileSync(sourcesFile, `${JSON.stringify(sources, null, 2)}\n`);
  console.log(`${STYLE_SHEET}: ${Buffer.byteLength(frameCss())} bytes; the frame is on the record with ${SHAPES.length} shapes`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
