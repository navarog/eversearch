/**
 * Drawings made in code. A site built with the kit is written by whoever works on it, person or
 * agent, and a shape written into a component or built in a style sheet (an inline SVG, a canvas, a
 * triangle from borders, a figure from gradients) is a picture all the same, with no author to name
 * and no licence. The data tests keep such pictures out: what a visitor sees as a picture is a file
 * of `public/` with its entry in `data/sources.json`, a character of a font, or a box that is only
 * coloured and rounded.
 *
 * These are the forms the check knows. The rule is wider than the list: a shape made some other way
 * (two elements laid across each other, a figure out of many small boxes, a turn that comes from an
 * animation) is a drawing too. The guide has the list of what is not seen (docs/KIT.md, "say who made
 * each picture"), and of the plain styling that has the form of a drawing and is refused with it.
 */

/** A value's parts between the commas that stand outside brackets. */
function layers(value: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let from = 0;
  for (let at = 0; at < value.length; at += 1) {
    if (value[at] === '(') depth += 1;
    else if (value[at] === ')') depth -= 1;
    else if (value[at] === ',' && depth === 0) {
      parts.push(value.slice(from, at).trim());
      from = at + 1;
    }
  }
  return [...parts, value.slice(from).trim()];
}

/** A value's words between the spaces that stand outside brackets. */
function words(value: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let word = '';
  for (const ch of value) {
    if (ch === '(') depth += 1;
    else if (ch === ')') depth -= 1;
    if (ch === ' ' && depth === 0) {
      if (word) parts.push(word);
      word = '';
    } else word += ch;
  }
  return word ? [...parts, word] : parts;
}

interface Declaration {
  readonly selector: string;
  readonly property: string;
  readonly value: string;
}

/** A rule inside a rule: its selector with the outer one before it, or in the place of each "&". */
function nested(outer: string, inner: string): string {
  if (!outer) return inner;
  return layers(outer)
    .flatMap((parent) => layers(inner).map((child) => (child.includes('&') ? child.replaceAll('&', parent) : `${parent} ${child}`)))
    .join(', ');
}

/** Every declaration of a style sheet with the selector of its rule; comments left out, at-rules looked into. */
function declarations(css: string): Declaration[] {
  const found: Declaration[] = [];
  const walk = (text: string, selector: string): void => {
    let depth = 0;
    let round = 0;
    let quote = '';
    let statement = 0;
    let body = 0;
    let head = '';
    const declare = (to: number): void => {
      const [, property, value] = /^\s*([\w-]+)\s*:\s*([\s\S]+?)\s*$/.exec(text.slice(statement, to)) ?? [];
      if (property && value && selector) found.push({ selector, property: property.toLowerCase(), value: value.replace(/\s+/g, ' ') });
    };
    for (let at = 0; at < text.length; at += 1) {
      const ch = text[at]!;
      if (quote) {
        if (ch === '\\') at += 1;
        else if (ch === quote) quote = '';
      } else if (ch === '"' || ch === "'") quote = ch;
      else if (ch === '(') round += 1;
      else if (ch === ')') round -= 1;
      else if (round > 0) continue;
      else if (ch === '{') {
        if (depth === 0) {
          head = text.slice(statement, at).replace(/\s+/g, ' ').trim();
          body = at + 1;
        }
        depth += 1;
      } else if (ch === '}') {
        depth -= 1;
        if (depth === 0) {
          // What an at-rule holds belongs to the rules inside it; a rule inside a rule adds to its selector.
          walk(text.slice(body, at), head.startsWith('@') ? selector : nested(selector, head));
          statement = at + 1;
        }
      } else if (ch === ';' && depth === 0) {
        declare(at);
        statement = at + 1;
      }
    }
    declare(text.length);
  };
  walk(css.replace(/\/\*[\s\S]*?\*\//g, ''), '');
  return found;
}

/**
 * What one selector is about: the last of its parts, as the names that tell which element it is (its
 * tag, classes, id, attributes, its place among its siblings) and the made box of it, if the rule is
 * about one (`before`, `after`).
 */
interface Subject {
  readonly names: readonly string[];
  readonly box: string;
  /** The selector as it is written, without the made box's name. */
  readonly written: string;
}

/** What an element is for a while, and what narrows a rule without naming another element. */
const STATE = /^:(hover|focus|focus-visible|focus-within|active|visited|link|any-link|target|checked|indeterminate|disabled|enabled|open|popover-open|not|has)(\(|$)/i;

/** The subjects of a rule's selector, one for each selector of its list. */
function subjects(selector: string): Subject[] {
  return layers(selector).map((one) => {
    // The last part: what follows the last space, ">", "+" or "~" that stands outside brackets.
    let depth = 0;
    let from = 0;
    for (let at = 0; at < one.length; at += 1) {
      const ch = one[at]!;
      if (ch === '(' || ch === '[') depth += 1;
      else if (ch === ')' || ch === ']') depth -= 1;
      else if (depth === 0 && /[\s>+~]/.test(ch)) from = at + 1;
    }
    const names = new Set<string>();
    let box = '';
    for (const [token] of one.slice(from).matchAll(/::?[\w-]+(?:\((?:[^()]|\([^()]*\))*\))?|\[[^\]]*\]|[.#](?:\\.|[\w-])+|[\w-]+/g)) {
      const made = /^::?(before|after)$/i.exec(token) ?? /^::([\w-]+)/.exec(token);
      if (made) box = made[1]!.toLowerCase();
      else if (!STATE.test(token)) names.add(/^[.#[]/.test(token) ? token : token.toLowerCase());
    }
    return { names: [...names], box, written: one.replace(/::?(before|after)$/i, '') };
  });
}

/** Whether every name of the one is a name of the other: the other is that element, or that element in one of its forms. */
const within = (one: Subject, other: Subject): boolean => one.box === other.box && one.names.length > 0 && one.names.every((name) => other.names.includes(name));

/** Whether a length says "nothing": 0 with or without a unit. */
const isZero = (length: string): boolean => /^[+-]?0(\.0+)?[a-z%]*$/i.test(length);
const LENGTH = /^[+-]?(\d+\.?\d*|\.\d+)[a-z%]*$/i;

/**
 * How many of a shadow value's layers are hard copies of the box set beside it: no blur, and moved.
 * A shadow that is not moved is a ring around the box (a focus ring is two of them) or a glow.
 */
function movedCopies(value: string): number {
  return layers(value).filter((layer) => {
    const lengths = words(layer).filter((word) => LENGTH.test(word));
    const [x = '0', y = '0', blur = '0'] = lengths;
    return lengths.length >= 2 && isZero(blur) && !(isZero(x) && isZero(y));
  }).length;
}

/**
 * Whether a gradient is a fade from one colour to another, the one gradient that is no shape: a
 * single `linear-gradient` with two colours and no hard edge between them.
 */
function isFade(value: string): boolean {
  const [, inside] = /^linear-gradient\(([\s\S]*)\)$/.exec(value) ?? [];
  if (inside === undefined || /gradient\(/.test(inside)) return false;
  const parts = layers(inside);
  const stops = /^(to |[+-]?[\d.]+(deg|grad|rad|turn)\b)/.test(parts[0] ?? '') ? parts.slice(1) : parts;
  if (stops.length !== 2) return false;
  // What follows the colour: where it stands. Two places on one colour are a band; the same place on both, an edge.
  const places = stops.map((stop) => words(stop).slice(1));
  if (places.some((place) => place.length > 1)) return false;
  return !(places[0]![0] !== undefined && places[0]![0] === places[1]![0]);
}

/** The four corners of a `border-radius` value: top left, top right, bottom right, bottom left. */
function corners(value: string): string[] | null {
  const given = words(value);
  if (given.length === 0 || given.length > 4) return null;
  const [a, b = a, c = a, d = b] = given as [string, string?, string?, string?];
  return [a, b!, c!, d!];
}

/** Rounded all round, or along one side (a tab, a sheet): a box. Corners that differ across the box: a leaf, a drop. */
const roundedAsBox = ([tl, tr, br, bl]: readonly string[]): boolean => (tl === tr && br === bl) || (tl === bl && tr === br);

/** The corner a property rounds, by its place in the list of four; the names that follow the writing as it runs here. */
const CORNER: Readonly<Record<string, number>> = {
  'border-top-left-radius': 0,
  'border-top-right-radius': 1,
  'border-bottom-right-radius': 2,
  'border-bottom-left-radius': 3,
  'border-start-start-radius': 0,
  'border-start-end-radius': 1,
  'border-end-end-radius': 2,
  'border-end-start-radius': 3,
};

/** The functions a value calls, each with what stands between its brackets; one inside another is part of that one. */
function calls(value: string): (readonly [string, string])[] {
  const found: (readonly [string, string])[] = [];
  let depth = 0;
  let name = '';
  let from = 0;
  for (let at = 0; at < value.length; at += 1) {
    if (value[at] === '(') {
      if (depth === 0) {
        name = /[a-z0-9-]*$/.exec(value.slice(0, at))![0];
        from = at + 1;
      }
      depth += 1;
    } else if (value[at] === ')') {
      depth -= 1;
      if (depth === 0) found.push([name, value.slice(from, at)]);
    }
  }
  return found;
}

/**
 * Whether a `transform` makes another shape of a box. A move leaves the box the box it is, and so does
 * a size changed evenly (a card that grows a little under the pointer) and a turn by nothing.
 */
function reshapes(value: string): boolean {
  return calls(value).some(([name, inside]) => {
    if (/^(translate(x|y|z|3d)?|perspective|var|calc|min|max|clamp)$/.test(name)) return false;
    const given = layers(inside);
    if (name === 'scale') return !(given.length === 1 || given.every((one) => one === given[0]));
    if (/^(rotate(x|y|z)?|skew(x|y)?)$/.test(name)) return !given.every(isZero);
    return true;
  });
}

/** A colour that is not there: `transparent`, or one whose last part, how much of it shows, is 0. */
const CLEAR =
  /\btransparent\b|#(?:[0-9a-f]{3}0|[0-9a-f]{6}00)\b|\b[a-z]+\((?:[^(),]*,){3}\s*0(?:\.0+)?%?\s*\)|\b[a-z]+\([^()]*\/\s*0(?:\.0+)?%?\s*\)/;

/** A text with nothing in it: what the made box of a bar, a dot or an arrowhead holds. */
const EMPTY = /^(['"])\s*\1(\s*\/.*)?$/;

const MAKES_A_BOX = /^(background(-color|-image)?|border(-(top|right|bottom|left|block|inline)(-(start|end))?)?(-width)?|box-shadow)$/;
const EDGE = /^(border(-(top|right|bottom|left|block|inline)(-(start|end))?)?(-width)?|box-shadow)$/;
const ONE_SIDE = /^border-(top|right|bottom|left|block|inline)(-(start|end))?(-color)?$/;
const BAR = /^(background(-color)?|border(-(top|right|bottom|left))?|box-shadow)$/;

/**
 * Whether a value gives an edge, a ground or a shadow that is there. An edge of no width or of no
 * colour is none; a ground or a shadow that begins with a 0 has its place or its offset there.
 */
function there(property: string, value: string): boolean {
  const low = value.toLowerCase();
  if (/^(background|box-shadow)/.test(property)) return !/^(none|transparent|inherit|initial|unset)$/.test(low);
  return !/^(none|[+-]?0(\.0+)?[a-z%]*|transparent|inherit|initial|unset)(\s|$)/.test(low);
}

/** A drawing found in a style sheet: the selector of the rule that makes it, and the finding in words. */
export interface StyleDrawing {
  readonly selector: string;
  /** `selector { property: value } (why)`. */
  readonly text: string;
}

/**
 * The declarations of a style sheet that make a shape instead of colouring and rounding a box, each
 * with the selector of its rule.
 *
 * A shape is often written in two rules: the box in one, the turn in the rule of a state
 * (`.mark` and `.open .mark`). So what a rule says is read together with the other rules about the
 * same element: those whose last part has the same names, or the same names and more (`.mark.open`,
 * `button.mark`); a state (`:hover`) and what stands before the last part name no other element.
 */
export function styleDrawings(css: string): StyleDrawing[] {
  const found: StyleDrawing[] = [];
  const all = declarations(css);
  const known = new Map<string, Subject[]>();
  const about = (selector: string): Subject[] => known.get(selector) ?? known.set(selector, subjects(selector)).get(selector)!;
  /** Whether two rules are about one element, or about an element and one of its forms. */
  const sameElement = (a: string, b: string): boolean => a === b || about(a).some((one) => about(b).some((other) => within(one, other) || within(other, one)));
  /** Whether what the first rule says holds for the element of the second: the same element, or all of its kind. */
  const holdsFor = (a: string, b: string): boolean => a === b || about(a).some((one) => about(b).some((other) => within(one, other)));
  const clear = (value: string): boolean => CLEAR.test(value.toLowerCase().replace(/color-mix\([^()]*(\([^()]*\)[^()]*)*\)/g, 'a-colour'));
  /** Whether the rules about this element make a box of it: an edge, a ground, a shadow, or nothing inside. */
  const madeBox = (selector: string): boolean =>
    all.some((other) => sameElement(other.selector, selector) && ((MAKES_A_BOX.test(other.property) && there(other.property, other.value)) || (other.property === 'content' && EMPTY.test(other.value))));
  /** Whether they give it an edge or a shadow: all that a box without a size can show. */
  const edged = (selector: string): boolean => all.some((other) => sameElement(other.selector, selector) && EDGE.test(other.property) && there(other.property, other.value));
  /** Whether they give one of its sides a colour of its own, one that is there. */
  const sideOfItsOwn = (selector: string): boolean => all.some((other) => sameElement(other.selector, selector) && ONE_SIDE.test(other.property) && there(other.property, other.value) && !clear(other.value));
  /** The four corners of the element as its rules round them, the corners written singly put into their places. */
  const rounded = (selector: string): string[] => {
    const four = ['0', '0', '0', '0'];
    for (const { selector: other, property, value } of all) {
      if (!holdsFor(other, selector)) continue;
      const place = CORNER[property];
      if (place !== undefined) four[place] = words(value.toLowerCase())[0] ?? '0';
      else if (property === 'border-radius') four.splice(0, 4, ...(corners(value.toLowerCase().split('/')[0]!.trim()) ?? four));
    }
    return four;
  };
  const cornersSaid = new Set<string>();

  for (const { selector, property, value } of all) {
    const say = (why: string): void => void found.push({ selector, text: `${selector} { ${property}: ${value} } (${why})` });
    const low = value.toLowerCase();
    // A colour mixed with "transparent" is one colour; a border that is transparent is a missing side.
    const colours = low.replace(/color-mix\([^()]*(\([^()]*\)[^()]*)*\)/g, 'a-colour');
    const focus = /:focus/.test(selector);

    if (/^(-webkit-)?clip-path$/.test(property)) {
      // A box cut smaller is a box (`inset`); any other outline is a shape.
      if (!/^(none|inset\([^()]*\))$/.test(low)) say('a cut-out');
    } else if (/^(-webkit-)?mask(-image)?$/.test(property)) {
      // A file's shape filled with one colour shows the file: the file has its author. A mask written here is a shape.
      if (/gradient\(|data:|element\(|image-set\(/.test(low)) say('a mask that is written here and is no file');
    } else if (/^(shape-outside|offset-path|border-image(-source)?)$/.test(property)) {
      if (low !== 'none') say('a shape for the text to follow, a path, or a picture for a border');
    } else if (property === 'transform') {
      // A made box (one with a border, a ground, a shadow or nothing in it) that is turned, slanted or
      // stretched is another shape: an arrowhead, a diamond. A picture or a character that is turned
      // is still its author's.
      if (reshapes(low) && madeBox(selector)) say('a made box, turned, slanted or stretched');
    } else if (property === 'rotate') {
      if (!/^(none|[+-]?0(\.0+)?[a-z]*)$/.test(low) && madeBox(selector)) say('a made box, turned');
    } else if (property === 'scale') {
      const given = words(low);
      if (!given.every((one) => one === given[0]) && madeBox(selector)) say('a made box, stretched');
    } else if (/polygon\(|path\(|data:[i]mage/.test(low)) say('a shape or a picture written into the value');
    else if (/gradient\(/.test(low)) {
      if (/(radial|conic)-gradient\(|repeating-[a-z]+-gradient\(/.test(low)) say('a round gradient or a pattern');
      else if (!isFade(low)) say('a gradient that is more than a fade from one colour to another');
    } else if ((property === 'border' || property === 'border-color' || ONE_SIDE.test(property)) && CLEAR.test(colours)) {
      // Sides that are not there beside one that is: a triangle. All four gone at once, and none given a
      // colour of its own anywhere, is the place kept for an edge that comes later (on hover).
      const allFour = property === 'border' || words(colours).length === 1;
      if (ONE_SIDE.test(property) || !allFour || sideOfItsOwn(selector)) say('a side that is not there: the way a triangle is made');
    } else if (property === 'border-color' && words(colours).length > 1) say('sides in colours of their own');
    else if (/^(width|height|inline-size|block-size)$/.test(property) && isZero(low)) {
      // A box that is folded away has no size either, and shows nothing: only an edge or a shadow fills a box without a size.
      if (edged(selector)) say('a box without a size, which only its borders or shadows can fill');
    } else if (/^(box-shadow|text-shadow)$/.test(property) && movedCopies(low) > 1) say('a figure from several hard shadows');
    else if (/drop-shadow\(.*drop-shadow\(/.test(low)) say('more than one shadow');
    else if (/^background(-image)?$/.test(property) && layers(low).length > 1) say('several backgrounds laid over each other');
    else if (property === 'border-radius') {
      const four = corners(low);
      if (low.includes('/') || four === null || !roundedAsBox(four)) say('corners rounded unevenly: a leaf or a drop');
    } else if (CORNER[property] !== undefined) {
      // One corner rounded is a box with a soft corner. Two or more, written singly, are read as the four they make.
      const four = rounded(selector);
      if (!cornersSaid.has(selector) && four.filter((corner) => !isZero(corner)).length > 1 && !roundedAsBox(four)) {
        cornersSaid.add(selector);
        say(`corners rounded unevenly (${four.join(' ')}): a leaf or a drop`);
      }
    } else if (property === 'content' && /url\(|gradient\(/.test(low)) say('a picture in place of text');
    else if (/^outline(-width|-style)?$/.test(property) && !focus && !/^(none|0|0px|inherit|revert)\b/.test(low)) {
      say('an outline where nothing has the focus: a ring drawn around a box');
    }
  }

  // Two made boxes on one element (its ::before and its ::after, each empty and each filled or edged):
  // the way a plus, a cross and a tick are put together out of bars.
  const bars: Subject[] = [];
  for (const selector of new Set(all.map((declaration) => declaration.selector))) {
    for (const subject of about(selector)) {
      if (!/^(before|after)$/.test(subject.box) || bars.some((bar) => bar.box === subject.box && within(bar, subject) && within(subject, bar))) continue;
      const own = all.filter((declaration) => about(declaration.selector).some((other) => within(other, subject) || within(subject, other)));
      const empty = own.some(({ property, value }) => property === 'content' && EMPTY.test(value));
      const filled = own.some(({ property, value }) => BAR.test(property) && there(property, value));
      if (empty && filled) bars.push(subject);
    }
  }
  const element = (bar: Subject): Subject => ({ ...bar, box: '' });
  for (const bar of bars.filter((one) => one.box === 'before')) {
    if (bars.some((other) => other.box === 'after' && (within(element(bar), element(other)) || within(element(other), element(bar))))) {
      found.push({ selector: bar.written, text: `${bar.written}::before and ${bar.written}::after (two made boxes on one element: the way a plus or a cross is put together)` });
    }
  }
  return found;
}

/** The drawings of a style sheet, each as `selector { property: value } (why)`. */
export function drawnInStyles(css: string): string[] {
  return styleDrawings(css).map((drawing) => drawing.text);
}

/**
 * Whether a rule is about an element that one of the named selectors names: that element, one of its
 * forms (`.bar.open`, `.dark .bar`, `.bar:hover`) or a made box of it (`.bar::after`). A name that
 * ends in a made box names that box alone. Every selector of the rule's list has to be about one.
 */
export function ruleIsAbout(selector: string, named: readonly string[]): boolean {
  const wanted = named.flatMap(subjects).filter((one) => one.names.length > 0);
  return subjects(selector).every((subject) => wanted.some((one) => one.names.every((name) => subject.names.includes(name)) && (one.box === '' || one.box === subject.box)));
}

/**
 * Whether a selector names its element by something of the site's own: a class, an id or an attribute
 * in its last part. A tag alone (`a`, `li:hover`) names every such element of the page, and an ornament
 * on record under such a name would speak for every drawing on one of them.
 */
export function namesItsElement(selector: string): boolean {
  const found = subjects(selector);
  return found.length > 0 && found.every((subject) => subject.names.some((name) => /^[.#[]/.test(name)));
}

/**
 * The drawings of a style sheet that are on no record, with the ornaments on record that it does not
 * draw. `ornaments` are those `data/sources.json` names for this style sheet (`ornamentsOf`): a
 * drawing in a rule about an element that one of them names is that ornament, written by a model
 * and listed on the credits page. With none on record this is every drawing of the style sheet.
 */
export function drawnOffRecord(css: string, ornaments: readonly { readonly title: string; readonly selectors: readonly string[] }[]): string[] {
  const drawings = styleDrawings(css);
  // A name may be a list (".bar, .banner"): each name of it is held by itself, so that one that
  // nothing draws is not hidden behind one that something does.
  const named = ornaments.flatMap((ornament) => ornament.selectors.flatMap(layers)).filter(namesItsElement);
  const problems = drawings.filter((drawing) => !ruleIsAbout(drawing.selector, named)).map((drawing) => drawing.text);
  for (const { title, selectors } of ornaments) {
    for (const selector of selectors.flatMap(layers)) {
      if (!namesItsElement(selector)) {
        problems.push(`the ornament "${title}" names ${selector}, which has no class, id or attribute of its element: a tag alone names every such element of the page`);
      } else if (!drawings.some((drawing) => ruleIsAbout(drawing.selector, [selector]))) {
        problems.push(`the ornament "${title}" names ${selector}, and no rule about it draws anything: name the element as the style sheet's rule does, or take the entry out of data/sources.json`);
      }
    }
  }
  return problems;
}

const SHAPES = 'svg|path|circle|ellipse|rect|line|polyline|polygon|canvas';

/**
 * What draws in a component or a script. An element that draws, written as a tag: with an attribute or
 * with props spread into it, or with its end right after its name where no name stands before it (a
 * type between such brackets has one: `Array<line>`). The same element made by a call. A canvas at work.
 * White space is any, so an element a formatter has spread over lines is read like one on a line.
 */
const DRAWN_IN_CODE = new RegExp(
  [
    `<(?:${SHAPES})(?:\\s+[\\w:-]+\\s*=|\\s+\\{\\s*\\.{3})`,
    `(?<![\\w$)\\]])<(?:${SHAPES})\\s*\\/?>`,
    `\\b_?(?:createElement|jsxs?|jsxDEV)\\(\\s*['"\`](?:${SHAPES})['"\`]`,
    'getContext\\(',
    'createElement[N]S',
    'Offscreen[C]anvas',
  ].join('|'),
  'g',
);

/** A picture written as a data address, in small letters or capitals. */
const PICTURE_AS_ADDRESS = /data:[i]mage/gi;

/**
 * The lines of a component or a script on which a drawing begins, each as `line <n>: <the line>`: an
 * inline SVG, a canvas, a picture written as a data address.
 */
export function drawnInCode(source: string): string[] {
  const lines = source.split('\n');
  const begun = new Set<number>();
  for (const pattern of [DRAWN_IN_CODE, PICTURE_AS_ADDRESS]) {
    for (const match of source.matchAll(pattern)) begun.add(source.slice(0, match.index).split('\n').length - 1);
  }
  return [...begun].sort((a, b) => a - b).map((line) => `line ${line + 1}: ${lines[line]!.trim()}`);
}
