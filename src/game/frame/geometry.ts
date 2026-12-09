/**
 * The printed card as one table of fractions. Every place and every size of the card's frame comes from here.
 *
 * THE UNIT IS THE CARD'S WIDTH. A number across is a share of the width counted from the left edge; a number
 * down is a share of the same width counted from the top edge. The printed card is 1.39700 widths high
 * (1024 : 733), so a place half-way down is 0.6985. One unit for both directions keeps a circle round and lets
 * one style rule (`cqw`, a hundredth of the card's own width) place everything, at every size of the card.
 *
 * Where a number is from:
 *   read     measured on five of the printed cards' pictures, the copy marks on all 48
 *   48       measured by a program on the pictures of all 48 printed cards: once on the median of the 24 cards
 *            of a kind, then on each card as its shift against the median. No part lies more than 0.0007 of
 *            the width (half a pixel of a picture 733 px wide) off its place on any card
 *   look     read by eye off a ruled enlargement of that median, to about 0.003 (2 px of the picture)
 *   ours     not on the print: a part of the frame drawn in code that stands for a part of the print (the post,
 *            the roots) and is placed by the print's measures
 *
 * The frame is drawn from these numbers: no part of it is cut, traced or copied from a card.
 */
export const HEIGHT = 1.397; // the card's height in widths: 1024 / 733 = 1.39700
export const PRINT_WIDTH = 733; // px of the card pictures the table was measured on

export const U = {
  // ---- the picture: on the print it has no end inside the card. It shows at the card's edge along 1.00 of the
  // left edge, 0.99 of the right, 1.00 of the top and 0.92 to 0.99 of the bottom, left of the post and around the
  // text box too (48). So the picture area is the whole card, behind every part of the frame.
  picture: { left: 0, right: 1, top: 0, bottom: 1.397 },
  // the part of it that is the print's own picture, cut free of the printed frame (the picture panel): right
  // of the post, above the name's band. Everything else of the picture area is filled .
  crop: { critter: { left: 0.25375, top: 0, right: 1, bottom: 0.79673 }, construction: { left: 0.26739, top: 0, right: 1, bottom: 0.79673 } },

  // ---- the post: a vine on a critter, a trunk on a construction. The print's post winds: on a critter its middle
  // runs between 0.073 and 0.173, 0.103 in the middle of all rows, and it is 0.080 wide (48: rows 100 to 500 of
  // the picture that hold nothing else); on a construction 0.095 to 0.160, 0.121 in the middle, 0.141 wide. Where
  // the cost hangs it stands behind the middle of the cost boards (0.133 to 0.137), and at its foot, above the
  // type symbol, its middle is 0.141 to 0.147. Ours is a straight bar (ours), so it has one middle: the cost
  // boards'. Its width is ours.
  stem: {
    middle: 0.13506, // 99 px: the middle of the cost boards (read: 38 to 160)
    wide: { critter: 0.03274, construction: 0.07094 },
    round: { critter: 0.01637, construction: 0.02729 },
    top: -0.02729,
    bottom: 0.84584, // behind the type symbol and the roots
  },

  // ---- the pairing of a critter: the signpost (read; its point: a corrected measure, see spec.ts)
  post: {
    left: 0.03956,
    right: 0.3779,
    rightInFile: 0.37244,
    tipRows: [0.06548, 0.07094],
    tipY: 0.06821,
    top: 0.03683,
    bottom: 0.10778,
    narrowsFrom: 0.32742,
    edges: [{ x: 0.34106, top: 0.04775, bottom: 0.09277 }, { x: 0.36835, top: 0.06003, bottom: 0.0764 }],
    lettersTop: 0.06276,
    lettersBottom: 0.09004,
    lettersMiddle: 0.21692,
  },

  // ---- the cost (read; on the median of the 24 critters: the board 0.052 to 0.222 across, 0.427 to
  // 0.522 down; the boards are ragged, so to 0.004). The boards of a card stand under each other in the order
  // of the cost, `gap` apart: `costBoards` below has the place of each.
  costCritter: {
    plank: { left: 0.05184, right: 0.21828, top: 0.42974, bottom: 0.52115 },
    digit: { left: 0.08595, right: 0.12278, top: 0.44884, bottom: 0.50614 },
    sign: { left: 0.13506, right: 0.19645, top: 0.44611, bottom: 0.50068 },
  },
  costConstruction: {
    plank: { left: 0.05184, right: 0.21828 },
    digit: { left: 0.07913, right: 0.12415 },
    // read: the rows of the three digits. On the print each resource has a row of its own, whatever the card
    // costs: a card without twigs or without resin leaves that row empty. The rows are not evenly apart (their
    // middles lie 96 and 77 px apart; read on eight constructions: 35 px between the twigs' board and the
    // resin's, 14 px between the resin's and the pebbles'). A row gives its resource's board its height, and
    // the twigs' row gives a card's first board its top, whatever that board's resource is. So the twigs'
    // board alone stands in the row the print has it in: every other is set by `gap`.
    slots: {
      twig: { top: 0.09004, bottom: 0.14734 },
      resin: { top: 0.21828, bottom: 0.28104 },
      pebble: { top: 0.32469, bottom: 0.38472 },
    },
    signRight: 0.21828,
    signLeft: 0.13643, // ours: where a construction's resource sign begins
    signHigh: 0.08186, // ours: how high it is
    plankPad: 0.01774, // ours: a board reaches this far above and below its row
    // ours: what lies between two boards of one card (6 px), whatever the two resources are. The print has
    // no one gap: its rows are fixed, so a card that costs twigs and pebbles has an empty row between them.
    gap: 0.00819,
  },

  // ---- the type symbol: the gem. Its left edge 0.0928 and its right edge 0.2243 (48: the glass's outline walked
  // outwards from its middle), its top 0.712 (48) and its
  // lower end 0.873, behind a root (look). Its middle is 0.158 across: 0.023 right of the post's.
  gem: { left: 0.09277, right: 0.22374, top: 0.71214, bottom: 0.87312 },
  symbol: { left: 0.1146, right: 0.20737, top: 0.73261, bottom: 0.83629 }, // read
  // ---- the ground under the type symbol: the print's roots reach from 0.045 to 0.295 across where the band lies
  // (48: the wood's first and last column in the rows 600 to 620 of the picture), further right below the band
  // (0.36 at 0.87 to 0.90 down), and down to 0.93 (to 0.955 left of 0.18). Ours is one rounded shape (ours)
  // that ends where the band begins to show.
  roots: { left: 0.03547, right: 0.29604, top: 0.8131, bottom: 0.93042 },
  neck: { left: 0.19918, top: 0.75034, bottom: 0.83492 }, // the root that carries the lobe (ours, by eye)
  lobe: { left: 0.27558, right: 0.34925, top: 0.73943, bottom: 0.80218 }, // read (by eye there)
  // ---- the printed sign OPEN with its point token 1: on two of the 48, Inn and Post Office, both constructions.
  // On the print (measured: the pixels in which both cards differ from the median of the 24
  // constructions and agree with each other) the board lies from 0.168 to 0.327 across and from 0.611 to 0.685
  // down (123 to 240 and 448 to 502 px), and the token under it is 0.059 across (43 px) around 0.2544, 0.7154
  // (186.5, 524.4 px). Ours is the icon set's drawing `open` in its square box (ours), set so that its board is
  // as wide as the print's and has the print's middle. The drawing is not a tracing: its board is then 0.090 high
  // (the print's 0.074), its token 0.066 across around 0.2550, 0.7205 (0.4 px right of the print's, 3.7 px under
  // it), and it brings a light rim of its own, 0.016 wide, that the print's sign does not have.
  open: { left: 0.14679, right: 0.34842, top: 0.57299, bottom: 0.77462 },

  // ---- the name's band: top 0.8008, bottom 0.8922 (48: 587 and 654 px in the columns beside the name; each
  // card's own band 586 to 587 and 654); seen from 0.296, where the roots end, to 0.761, where the coin's rim begins
  band: { left: 0.29604, right: 0.76126, top: 0.80082, bottom: 0.89222, drawnFrom: 0.20464 },
  name: {
    top: 0.81446,
    bottom: 0.87449,
    capHeight: [0.04502, 0.05593],
    middle: { critter: 0.56071, construction: 0.52115 },
  }, // read

  // ---- the points: the coin. Its rim is a circle 0.2033 across around 0.8625, 0.8481 (48: a circle laid through
  // 16 points of its outer edge; 632.2, 621.7 and 149 px on both kinds). The gold inside the rim is 0.1924 across
  // (read: 141 px); the rim is 0.0055 wide.
  coin: { cx: 0.86248, cy: 0.84816, gold: 0.19236, ring: 0.00546, left: 0.7663, right: 0.95866, top: 0.75198, bottom: 0.94434 },
  coinDigit: { top: 0.794, bottom: 0.90723 }, // read

  // ---- under the band (read)
  kind: {
    top: 0.90996,
    bottom: 0.93861,
    middle: 0.55935,
    width: { 'UNIQUE CRITTER': 0.2442, 'COMMON CRITTER': 0.26876, 'COMMON CONSTRUCTION': 0.37517 },
  },
  // the text box: left 0.0628, right 0.9400 (48: the parchment in the row 800 of the picture; 46 and 689 px on a
  // critter, 45 and 690 on a construction); the rest read
  box: { left: 0.06276, right: 0.93997, top: 0.89222, bottom: 1.3397, crease: 1.28786, constructionStopsAt: 1.29604, constructionRollEnds: 0.58117, constructionStopsFrom: 0.58663 },
  text: { capHeight: 0.03547, smallTop: 0.9618, smallBottom: 0.99591, mainTop: 1.02319, mainBottom: 1.17326 },
  flavour: { rule: 1.19509, top: 1.21419, bottom: 1.2442 },
  // ---- the pairing of a construction (read)
  banner: { left: 0.59141, right: 0.82606, top: 1.309, bottom: 1.34106, lettersTop: 1.31514, lettersBottom: 1.33424 },
  portrait: { left: 0.82401, right: 0.96317, top: 1.22237, bottom: 1.36153 },

  // ---- the component's own small measures (ours): rooms, shifts and the places of the words inside the parts
  // above. None is a place of a printed part; each is set by eye, in the same unit.
  own: {
    corner: 0.03274, // the card's rounded corner
    // the lobe is wider than the print's, so that the last of eight strokes lies inside its round edge; its padding
    // sets the middle of the strokes' row
    lobe: { wider: 0.00819, pad: { top: 0.00409, right: 0.0101, bottom: 0.01228, left: 0.01501 } },
    postPad: { left: 0.06276, right: 0.04638 }, // the room the signpost keeps around its letters
    bannerPad: { left: 0.01364, right: 0.02865 }, // and the banner
    nameShift: -0.00409, // sets the name's letters where the print has them
    coinDigitShift: 0.00382, // and the coin's digit
    // where the words in the text box begin and end
    text: { top: 0.95839, critterBottom: 1.24557, plainBottom: 1.2824, constructionBottom: 1.21692, smallEnds: 1.00409 },
    // a card whose art is off: the tinted area's words stand right of the post, above the lobe (and right of the
    // sign OPEN on a card that carries it: openRoom is the air between the sign and the words)
    openRoom: 0.00819,
    noArt: { left: 0.25375, rightRoom: 0.04638, bottom: 0.73124, top: { critter: 0.14188, construction: 0.05457 } },
    kindUnderCoin: 0.00136, // on a narrow card the Unique/Common line stands this far under the coin's rim
  },
};

/** A place of the table: a part's left and right edge across, its top and its bottom down. */
export interface Place {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

/**
 * Where the cost boards of a card stand, as shares of the card's width: one board for each resource the
 * card costs, in the order given, each `gap` under the one before it. The gap is one for every card and
 * every pair of resources (ours: the print has a row for each resource, and its rows are not evenly apart).
 *
 * A construction's first board begins where the print has the twigs' board, whatever its resource is, and
 * a board is as high as its resource's row with the pad above and below it. A critter's one board is the
 * print's. What no printed card has stands by the same rule (ours): a board for berries on a construction
 * is as high as a critter's board, and more boards than one on a critter are as high as its one and stand
 * around that board's middle, between the signpost and the type symbol.
 *
 * The style sheet lays the boards out in a column (make-frame.mjs); the browser tests hold what a page
 * paints to these places.
 */
export function costBoards(kind: 'critter' | 'construction', resources: readonly string[]): Place[] {
  const critter = U.costCritter.plank;
  const cost = U.costConstruction;
  const high = (resource: string): number => {
    const row = kind === 'construction' ? cost.slots[resource as keyof typeof cost.slots] : undefined;
    return row ? row.bottom - row.top + 2 * cost.plankPad : critter.bottom - critter.top;
  };
  const all = resources.reduce((sum, resource) => sum + high(resource), 0) + cost.gap * Math.max(0, resources.length - 1);
  let top = kind === 'construction' ? cost.slots.twig.top - cost.plankPad : (critter.top + critter.bottom) / 2 - all / 2;
  const { left, right } = kind === 'construction' ? cost.plank : critter;
  return resources.map((resource) => {
    const place = { left, right, top, bottom: top + high(resource) };
    top = place.bottom + cost.gap;
    return place;
  });
}

/** The table in px of the card pictures (733 wide), for the code that counts in them: fraction x 733, to a hundredth. */
const px = (v: unknown): unknown => (typeof v === 'number' ? Math.round(v * PRINT_WIDTH * 100) / 100 : Array.isArray(v) ? v.map(px) : Object.fromEntries(Object.entries(v as object).map(([k, x]) => [k, px(x)])));
export const PX = px(U) as typeof U;
