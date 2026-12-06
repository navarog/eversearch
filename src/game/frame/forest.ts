/**
 * A forest location as a board drawn in code, from the site's entry alone: what the location gives, as
 * signs where the whole of it can be said in signs, and the words that say it.
 *
 * The board's upper part follows the printed tile: a board on a post with what the location gives, two
 * worker spaces under it, and a mark at the second space for games of four players or more. Nothing is
 * cut, traced or copied from a picture of a tile: the places of its parts were read off one as shares of
 * its width and height (`TILE`), and each part is drawn with the card frame's own colours, lettering and
 * signs.
 */

/** The printed tile's parts as shares of its width and height (read off a picture of 400 x 280, to about 0.01). */
export const TILE = {
  size: { width: 400, height: 280 },
  board: { left: 0.21, right: 0.75, top: 0.3, bottom: 0.545 },
  post: { left: 0.46, right: 0.54, top: 0.545, bottom: 0.69 },
  space1: { left: 0.09, right: 0.48, top: 0.71, bottom: 0.91 },
  space2: { left: 0.52, right: 0.91, top: 0.71, bottom: 0.91 },
  four: { left: 0.84, right: 0.93, top: 0.64, bottom: 0.76 },
};

/** What a board can show as a sign: the four resources, any resource, a card. */
export type Thing = 'twig' | 'resin' | 'pebble' | 'berry' | 'any' | 'card';
export interface Item {
  readonly n: number;
  readonly what: Thing;
}

const RESOURCE: Readonly<Record<string, Thing>> = { twig: 'twig', twigs: 'twig', resin: 'resin', pebble: 'pebble', pebbles: 'pebble', berry: 'berry', berries: 'berry' };
const PLURAL: Readonly<Record<Thing, string>> = { twig: 'twigs', resin: 'resin', pebble: 'pebbles', berry: 'berries', card: 'cards', any: 'of any resource' };

/** "1 twig, 1 resin and 1 berry" as items, or null when a part of it is something else. */
function listOf(words: string): Item[] | null {
  const items: Item[] = [];
  for (const part of words.split(/,\s*|\s+and\s+/)) {
    const found = /^(\d+) (twigs?|resin|pebbles?|berr(?:y|ies))$/.exec(part) ?? /^(\d+) (of any resources?)$/.exec(part);
    if (!found) return null;
    items.push({ n: Number(found[1]), what: RESOURCE[found[2]!] ?? 'any' });
  }
  return items;
}

/** One way to use the location, when it is gains and nothing else: "Gain <list>", "draw N cards from the deck", or both. */
function gainsOf(sentence: string): Item[] | null {
  const draw = '[Dd]raw (\\d+) cards? from the (?:main )?deck';
  let found: RegExpExecArray | null;
  if ((found = new RegExp(`^Gain (.+) and ${draw}$`).exec(sentence))) {
    const list = listOf(found[1]!);
    return list && [...list, { n: Number(found[2]), what: 'card' }];
  }
  if ((found = new RegExp(`^${draw} and gain (.+)$`).exec(sentence))) {
    const list = listOf(found[2]!);
    return list && [{ n: Number(found[1]), what: 'card' }, ...list];
  }
  if ((found = new RegExp(`^${draw}$`).exec(sentence))) return [{ n: Number(found[1]), what: 'card' }];
  if ((found = /^Gain (.+)$/.exec(sentence))) return listOf(found[1]!);
  return null;
}

const itemWords = (item: Item): string => (item.what === 'any' ? `${item.n} of any resource` : `${item.n} ${item.n === 1 ? item.what : PLURAL[item.what]}`);
const joined = (parts: readonly string[]): string => (parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`);

/**
 * What a location gives, read from its text.
 *  - `signs`: the ways to use it (one, or two with "or" between), each a list of items, when the whole text
 *    is gains: resources gained and cards drawn from the deck. An example after ", such as" is left out.
 *  - else `signs` is null and `label` is the text's first sentence, without what stands in brackets and
 *    without a clause that begins ", such as", " except" or ", even if". The whole text stands in the
 *    board's sheet.
 * `label` is what the board says, in words: its text for a screen reader.
 */
export function givesOf(text: string): { signs: Item[][] | null; label: string } {
  const whole = text.trim().replace(/\.$/, '').replace(/, such as .*$/, '');
  const either = /^Gain either (.+) or (.+)$/.exec(whole);
  const ways = either ? [`Gain ${either[1]}`, `Gain ${either[2]}`] : whole.split(/\. Or, /).map((way, at) => (at ? way[0]!.toUpperCase() + way.slice(1) : way));
  const signs = ways.map(gainsOf);
  if (signs.every((way) => way !== null)) {
    const said = (signs as Item[][]).map((way) => joined(way.map(itemWords)));
    return { signs: signs as Item[][], label: said.length > 1 ? (said.some((one) => / and |, /.test(one)) ? said.join(', or ') : said.join(' or ')) : said[0]! };
  }
  const first = text
    .trim()
    .replace(/\s*\([^)]*\)/g, '')
    .split(/\.(?:\s|$)/)[0]!
    .replace(/, such as .*$| except .*$|, even if .*$/, '');
  return { signs: null, label: first };
}

/**
 * The name of a forest location, which no document of the publisher's gives: the kind's words and what
 * the location gives. It stands where an entry needs a name: the heading, the address, the list's name
 * for a screen reader, "previous" and "next".
 */
export const KIND_WORDS = 'Forest location';
export function forestName(text: string): string {
  const { signs, label } = givesOf(text);
  return `${KIND_WORDS}: ${signs ? label : label[0]!.toLowerCase() + label.slice(1)}`;
}
