/** Text helpers shared by search, slugs, icons and the page generator. */

const FOLDS: Readonly<Record<string, string>> = {
  ß: 'ss',
  æ: 'ae',
  œ: 'oe',
  ø: 'o',
  ł: 'l',
  đ: 'd',
  ð: 'd',
  þ: 'th',
  ı: 'i',
};

/** Lower case, without accents: "Élan" and "elan" become the same string. */
export function fold(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[ßæœøłđðþı]/g, (ch) => FOLDS[ch] ?? ch);
}

/** The words of a text, folded. Apostrophes join ("keeper's" is "keepers"). */
export function words(text: string): string[] {
  return fold(text)
    .replace(/['’]/g, '')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

/** The part of a card's address: "Élan Skiff" becomes "elan-skiff". */
export function slugify(text: string): string {
  return words(text).join('-');
}

// ----------------------------------------------------------------- icons

/**
 * The file of an icon as a path below `public/`, and below the base path in the built site:
 * `icons/<token>.svg`, or the file the game names for the token (`icons: { power: { alt, file } }`).
 */
export function iconFile(icons: Readonly<Record<string, { readonly alt: string; readonly file?: string }>>, token: string): string {
  return `icons/${icons[token]?.file ?? `${token}.svg`}`;
}

export type TextPart =
  | { readonly type: 'text'; readonly value: string }
  | { readonly type: 'icon'; readonly token: string }
  | { readonly type: 'break' };

const TOKEN = /\[([A-Za-z0-9_-]+)\]/g;

/** Splits card text into plain runs, `[token]` icons and line breaks. */
export function parseIconText(text: string): TextPart[] {
  const parts: TextPart[] = [];
  const lines = text.split('\n');
  lines.forEach((line, lineIndex) => {
    if (lineIndex > 0) parts.push({ type: 'break' });
    let last = 0;
    for (const match of line.matchAll(TOKEN)) {
      if (match.index > last) parts.push({ type: 'text', value: line.slice(last, match.index) });
      parts.push({ type: 'icon', token: match[1]! });
      last = match.index + match[0].length;
    }
    if (last < line.length) parts.push({ type: 'text', value: line.slice(last) });
  });
  return parts;
}

/** The icon tokens used in a text, in order, with repeats. */
export function iconTokens(text: string): string[] {
  return [...text.matchAll(TOKEN)].map((match) => match[1]!);
}

/**
 * Card text as plain words: each known icon becomes its text alternative.
 * Used for search, page descriptions and the pages without JavaScript.
 */
export function plainText(text: string, icons: Readonly<Record<string, { readonly alt: string }>>): string {
  return text
    .replace(TOKEN, (whole, token: string) => icons[token]?.alt ?? whole)
    .replace(/\s*\n\s*/g, ' ')
    .trim();
}

/** Cuts a text at a word boundary, for meta descriptions. */
export function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const space = cut.lastIndexOf(' ');
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s.,;:]+$/, '')}…`;
}

// ---------------------------------------------------------------- notice

/** A piece of a notice: words, or words that lead somewhere. */
export interface NoticePiece {
  readonly text: string;
  readonly href?: string;
}

const NOTICE_LINK = /\[([^\]\n]+)\]\((https:\/\/[^\s)]+)\)/g;

/**
 * A notice as paragraphs of words and links. In the text, an empty line begins a new paragraph
 * and `[words](https://address)` is a link; everything else is words and is shown as written.
 */
export function noticeParagraphs(text: string): NoticePiece[][] {
  return text
    .split(/\n[ \t]*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean)
    .map((paragraph) => {
      const pieces: NoticePiece[] = [];
      let at = 0;
      for (const link of paragraph.matchAll(NOTICE_LINK)) {
        if (link.index > at) pieces.push({ text: paragraph.slice(at, link.index) });
        pieces.push({ text: link[1]!, href: link[2]! });
        at = link.index + link[0].length;
      }
      if (at < paragraph.length) pieces.push({ text: paragraph.slice(at) });
      return pieces;
    });
}
