/**
 * A printed card's text, read from the record's form: a symbol stands in square brackets, and a small
 * line in italics above the text is marked. No file is read here, so Node runs it as it is.
 */
export type Resource = 'twig' | 'resin' | 'pebble' | 'berry';

export const RESOURCES: readonly Resource[] = ['twig', 'resin', 'pebble', 'berry'];

/** A printed text taken apart: the small line in italics above it, a sign that opens it, and the text. */
export interface PrintedText {
  readonly small: string | null;
  readonly lead: { readonly worker: true; readonly second?: string } | { readonly points: number } | null;
  readonly main: string;
}

/**
 * `(small italic line) … (main text) …` is how the record writes a card with a small line above its text.
 * Where worker spaces stand between the two, the record leaves `(main text)` out: the small line ends at
 * the first sign.
 */
export function splitPrinted(text: string): PrintedText {
  const found = /^\(small italic line\)\s*(.*?)\s*(?:\(main text\)\s*|(?=\[))(.*)$/s.exec(text);
  const small = found ? found[1]! : null;
  let main = found ? found[2]! : text;
  // A worker space or a point token that opens the text stands above it, large, as on the print. A second
  // worker space stands beside the first, with the record's words for what the print marks it with.
  let lead: PrintedText['lead'] = null;
  const opens = /^\[(worker space[^\]]*|point token \d+)\]\s*/.exec(main);
  if (opens) {
    main = main.slice(opens[0].length);
    if (opens[1]!.startsWith('worker')) {
      const second = /^\[(worker space[^\]]*)\]\s*/.exec(main);
      if (second) main = main.slice(second[0].length);
      lead = second ? { worker: true, second: second[1]! } : { worker: true };
    } else {
      lead = { points: Number(/\d+/.exec(opens[1]!)![0]) };
    }
  }
  return { small, lead, main };
}

/**
 * A symbol the frame has no drawing for stands as words in a small box: the record's own words for it.
 * For two symbols the record's words are a sentence for whoever reads the record ("symbol: a card with
 * an arrow pointing down"), and in a card's text such a sentence reads as words of the card. The frame
 * shows a few words in its place, the text of the site that is named here: what the symbol looks like,
 * in words the record has, and no more. A screen reader and the pointer are given the record's words.
 * The record stays as it was read.
 */
export const SHORT_FOR: Readonly<Record<string, string>> = {
  'symbol: a card with an arrow pointing down': 'frame.symbol.card-down',
  'the same symbol with a padlock and the word RANGER': 'frame.symbol.card-down.ranger',
};

/** A piece of a printed text: words, or a symbol with the number before it and the stop after it. */
export type Piece =
  | { readonly words: string }
  | { readonly token: string; readonly before: string; readonly after: string };

/** A printed text as pieces. A sign stays on one line with the number before it and the stop after it ("draw 2 [card]."). */
export function pieces(text: string): Piece[] {
  return text
    .split(/((?:\d+ )?\[[^\]]+\][.,;:]?)/)
    .filter((part) => part !== '')
    .map((part): Piece => {
      const found = /^(\d+ )?\[([^\]]+)\]([.,;:]?)$/.exec(part);
      return found ? { token: found[2]!, before: found[1]?.trim() ?? '', after: found[3] ?? '' } : { words: part };
    });
}
