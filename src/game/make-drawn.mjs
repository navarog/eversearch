// What a model made for this site: the trees behind the top of the page, the sprig beside its name, the
// site's icon and the picture a link to the site is shown with.
//
//   npm run drawn:make                    everything; a browser sets the link-preview picture
//   npm run drawn:make -- --no-browser    everything but that picture, which has to be the one on the record
//
// They are AI-made. A model wrote the shapes below as code, for this site: circles, triangles and
// plain paths, set out by a seeded generator, so every run writes the same files. Nothing in them is
// taken, traced or coloured from the game, its boxes, its cards or its rulebooks, and none of them is a
// card's picture. The colours are this site's own (theme.css has the page's, `drawings` below the trees').
//
// The site shows pictures that a model made on its owner's ruling (docs/rulings/, named in the head of
// data/sources.json), and each is on record the way the kit asks (docs/KIT.md, "show pictures made by a
// model"). So this script writes, for each drawing,
//   - the file in public/drawn/. theme.css names the trees and the sprig, and config.ts the icon
//     (`site.icon`);
//   - its entry in data/sources.json: the model in an author's place, `madeByModel` (the model, the
//     day, "code": true) and the ruling as its permission;
//   - its line in data/drawn.json: the file, what it shows, where it is shown, its seed, its colours,
//     its size and its SHA-256;
// for the link-preview picture, which is shown where no page of the site is,
//   - public/preview.jpg: a browser is shown the trees of the light page, the sprig, the site's name
//     and the sentence about what a model made (PREVIEW below), and what it shows is saved as a JPEG.
//     The picture says of itself what the page says of the drawings;
//   - its entry in data/sources.json, of the same form;
//   - its line in data/drawn.json: the drawings and the fonts it is set from, each with its SHA-256,
//     the words, the SHA-256 of the page the browser was shown and of the JPEG it saved;
// and for each ornament of the style sheet (ORNAMENTS below)
//   - its entry in data/sources.json: `ornament` names the style sheet and the element the rule is
//     about, in the place of a file.
//
// An ornament is what a style rule draws beyond colouring and rounding a box: a shadow in layers, a
// turned box, backgrounds laid over each other (src/kit/core/drawings.ts has the forms). The kit's data
// test fails for a shape of the style sheet that no entry names and for an entry whose rule draws
// nothing; test/pictures.test.mjs fails for a file that this script would write otherwise, and
// test/theme.test.mjs for a colour here on which the page's words would not read.
//
// A new drawing: write it here, name it in `drawings`, run this script, name the file where it is
// shown. A new ornament: write the rule in theme.css, name it in ORNAMENTS, run this script. Never edit
// a file in public/drawn/ or public/preview.jpg by hand.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

/** What the credit lines call them. */
export const AUTHOR = 'AI-made';
/**
 * The model that wrote them and the day, as the repository's history has them: the commits that brought
 * the drawings and the two ornaments are of that day and name the model as their co-author.
 */
export const MODEL = 'Claude Fable 5.2';
export const DAY = '2026-12-05';
/** The owner's ruling, which is the permission of each (docs/KIT.md, "show pictures made by a model"). */
export const RULING = {
  by: 'Matej Cief',
  record: 'docs/rulings/2026-12-04-pictures.md',
  terms: "Made for this site. Shown here by the owner's ruling; not offered for reuse.",
};
export const FOLDER = 'public/drawn';
// ------------------------------------------------------------------ the shapes

/** A small seeded generator (mulberry32): the same drawing on every run. */
function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const n = (value) => Math.round(value * 10) / 10;

/** A broadleaf tree: a tapering trunk and a crown of overlapping circles. `x`, `y` is the foot of the trunk. */
function broadleaf(rand, x, y, height, fill, trunk) {
  const crown = height * (0.5 + rand() * 0.12);
  const width = height * (0.42 + rand() * 0.2);
  const lean = (rand() - 0.5) * height * 0.08;
  const top = y - height + crown * 0.55;
  const t = height * 0.035 + 2;
  let out = `<path fill="${trunk}" d="M${n(x - t)} ${n(y)} Q${n(x - t * 0.5 + lean * 0.4)} ${n((y + top) / 2)} ${n(x + lean - t * 0.4)} ${n(top)} L${n(x + lean + t * 0.4)} ${n(top)} Q${n(x + t * 0.6 + lean * 0.4)} ${n((y + top) / 2)} ${n(x + t)} ${n(y)}Z"/>`;
  const blobs = 6 + Math.floor(rand() * 4);
  const cx = x + lean;
  const cy = y - height + crown * 0.5;
  out += `<g fill="${fill}">`;
  out += `<ellipse cx="${n(cx)}" cy="${n(cy)}" rx="${n(width * 0.36)}" ry="${n(crown * 0.4)}"/>`;
  for (let i = 0; i < blobs; i++) {
    const angle = (i / blobs) * Math.PI * 2 + rand() * 0.5;
    const r = width * (0.2 + rand() * 0.1);
    out += `<circle cx="${n(cx + Math.cos(angle) * width * 0.3)}" cy="${n(cy + Math.sin(angle) * crown * 0.3)}" r="${n(r)}"/>`;
  }
  out += '</g>';
  return out;
}

/** A conifer: three or four triangles, one above the other. */
function conifer(rand, x, y, height, fill, trunk) {
  const width = height * (0.3 + rand() * 0.08);
  const tiers = 3 + Math.floor(rand() * 2);
  let out = `<rect fill="${trunk}" x="${n(x - height * 0.02 - 1)}" y="${n(y - height * 0.14)}" width="${n(height * 0.04 + 2)}" height="${n(height * 0.14)}"/>`;
  out += `<g fill="${fill}">`;
  for (let i = 0; i < tiers; i++) {
    const base = y - height * 0.1 - (i * height * 0.86) / (tiers + 0.6);
    const half = (width / 2) * (1 - i / (tiers + 1.2));
    const tip = base - (height * 0.9) / tiers - height * 0.1;
    out += `<path d="M${n(x - half)} ${n(base)} Q${n(x)} ${n(base + half * 0.18)} ${n(x + half)} ${n(base)} L${n(x)} ${n(tip)}Z"/>`;
  }
  out += '</g>';
  return out;
}

/** A row of trees along a ground line, the tall ones mixed with the small. */
function row(rand, { width, ground, count, min, max, fill, trunk, conifers = 0.3, spread = 0.5 }) {
  let out = '';
  const step = width / count;
  for (let i = 0; i <= count; i++) {
    const x = i * step + (rand() - 0.5) * step * spread;
    const height = min + rand() * (max - min);
    const y = ground + (rand() - 0.5) * 10;
    out += rand() < conifers ? conifer(rand, x, y, height, fill, trunk) : broadleaf(rand, x, y, height, fill, trunk);
  }
  return out;
}

/** Soft ground: a line of low hills, filled down to the foot of the drawing. */
function hills(rand, width, height, y, fill) {
  let d = `M0 ${n(y)}`;
  const steps = 8;
  for (let i = 1; i <= steps; i++) {
    const x = (i / steps) * width;
    d += ` Q${n(x - width / steps / 2)} ${n(y - 14 - rand() * 22)} ${n(x)} ${n(y + (rand() - 0.5) * 12)}`;
  }
  return `<path fill="${fill}" d="${d} L${width} ${height} L0 ${height}Z"/>`;
}

/** One leaf: a pointed oval, with a midrib where `rib` names its colour, turned by `angle`. */
function leaf(x, y, size, angle, fill, rib) {
  const s = size;
  return `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(angle)})"><path fill="${fill}" d="M0 0 C${n(s * 0.45)} ${n(-s * 0.5)} ${n(s * 0.85)} ${n(-s * 0.38)} ${n(s * 1.15)} 0 C${n(s * 0.85)} ${n(s * 0.38)} ${n(s * 0.45)} ${n(s * 0.5)} 0 0Z"/>${rib ? `<path stroke="${rib}" stroke-width="${n(Math.max(0.6, s * 0.05))}" fill="none" d="M0 0 L${n(s * 1.05)} 0"/>` : ''}</g>`;
}

const head = (what) => `<!-- ${what} ${AUTHOR} for this site, written as code (src/game/make-drawn.mjs). Not the game's art. Not offered for reuse. -->`;

/**
 * The trees at dusk, for the dark page: three rows, the far ones lighter, a little warm light at the
 * top. It ends in the colour of the page, so the page goes on under it. Nothing in it is lighter than
 * its sky under that light: the page's words stand on it.
 */
export function treesAtDusk(c) {
  const rand = random(c.seed);
  const w = 1600;
  const h = 620;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMin slice">${head('Trees at dusk.')}<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.skyTop}"/><stop offset="1" stop-color="${c.page}"/></linearGradient><radialGradient id="g" cx="0.6" cy="0.02" r="0.42"><stop offset="0" stop-color="${c.light}" stop-opacity="${c.lightOpacity}"/><stop offset="1" stop-color="${c.light}" stop-opacity="0"/></radialGradient><linearGradient id="f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.page}" stop-opacity="0"/><stop offset="1" stop-color="${c.page}"/></linearGradient></defs><rect width="${w}" height="${h}" fill="url(#s)"/><rect width="${w}" height="${h}" fill="url(#g)"/>${row(rand, { width: w, ground: 330, count: 22, min: 170, max: 290, fill: c.far, trunk: c.far, conifers: 0.45 })}${hills(rand, w, h, 322, c.far)}${row(rand, { width: w, ground: 420, count: 13, min: 260, max: 400, fill: c.mid, trunk: c.mid, conifers: 0.25 })}${hills(rand, w, h, 412, c.mid)}${row(rand, { width: w, ground: 560, count: 6, min: 420, max: 560, fill: c.near, trunk: c.near, conifers: 0.15, spread: 0.9 })}${hills(rand, w, h, 548, c.near)}<rect y="${h - 240}" width="${w}" height="240" fill="url(#f)"/></svg>\n`;
}

/**
 * The edge of the trees along the top of a parchment page, for the light page: light trees that fade
 * into the paper, so that words can stand on them, and a few falling leaves.
 */
export function treesByDay(c) {
  const rand = random(c.seed);
  const w = 1600;
  const h = 330;
  let leaves = '';
  for (let i = 0; i < 14; i++) {
    leaves += leaf(rand() * w, 40 + rand() * 230, 9 + rand() * 7, rand() * 360, i % 3 === 0 ? c.leafWarm : c.leaf, null);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMin slice">${head('Trees by day.')}<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.skyTop}"/><stop offset="1" stop-color="${c.page}"/></linearGradient><linearGradient id="f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.page}" stop-opacity="0"/><stop offset="1" stop-color="${c.page}"/></linearGradient></defs><rect width="${w}" height="${h}" fill="url(#s)"/>${row(rand, { width: w, ground: 190, count: 26, min: 110, max: 190, fill: c.far, trunk: c.far, conifers: 0.4 })}${hills(rand, w, h, 184, c.far)}${row(rand, { width: w, ground: 236, count: 15, min: 150, max: 235, fill: c.mid, trunk: c.trunk, conifers: 0.3 })}${hills(rand, w, h, 230, c.mid)}${row(rand, { width: w, ground: 300, count: 8, min: 200, max: 290, fill: c.near, trunk: c.trunk, conifers: 0.2, spread: 0.8 })}${hills(rand, w, h, 292, c.near)}<g opacity="${c.leafOpacity}">${leaves}</g><rect y="${h - 190}" width="${w}" height="190" fill="url(#f)"/></svg>\n`;
}

/** A sprig of three leaves on a stalk, beside the site's name. */
export function sprig(c) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40">${head('A sprig of leaves.')}${leaf(20, 30, 15, -128, c.leaves[0], c.stalk)}${leaf(20, 30, 17, -64, c.leaves[1], c.stalk)}${leaf(20, 31, 12, -96, c.leaves[2], c.stalk)}<path stroke="${c.stalk}" stroke-width="2" stroke-linecap="round" d="M20 38V28"/></svg>\n`;
}

/**
 * The same three leaves on a tile of the light page's colour, with a line around it: the site's icon,
 * which a browser shows in its tab. The tile gives the leaves a ground of their own, whatever the colour of the tab, and
 * the leaves are larger than beside the name: at 16 px each is still a shape.
 */
export function tabIcon(c) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${head('The sprig on a tile, for the tab of the browser.')}<rect x="1.5" y="1.5" width="61" height="61" rx="13" fill="${c.ground}" stroke="${c.line}" stroke-width="3"/>${leaf(32, 44, 28, -137, c.leaves[0], c.stalk)}${leaf(32, 44, 31, -47, c.leaves[1], c.stalk)}${leaf(32, 45, 24, -93, c.leaves[2], c.stalk)}<path stroke="${c.stalk}" stroke-width="3.6" stroke-linecap="round" d="M32 55V43"/></svg>\n`;
}

// ------------------------------------------------------------------ what is drawn

const THEME = { light: /(?:^|\n):root \{\n([\s\S]*?)\n\}/, dark: /\n:root\[data-theme='dark'\] \{\n([\s\S]*?)\n\}/ };

/** A colour of a theme as theme.css sets it: `--kit-bg`, `--kit-ink`. The drawings end in the page's own colour. */
export function themeColour(css, theme, name) {
  const block = css.match(THEME[theme])?.[1] ?? '';
  const value = block.match(new RegExp(`^ {2}${name}: (#[0-9a-f]{6});$`, 'm'))?.[1];
  if (!value) throw new Error(`theme.css sets no ${name} as #rrggbb for the ${theme} page`);
  return value;
}

/**
 * The drawings: the file, the theme it is for, where it is shown, what it shows, and its colours.
 * `where` is `page` for a drawing that theme.css names for a page the script has drawn, and `tab` for
 * the site's icon, which every page names (`site.icon` in config.ts). `words` names the
 * colours that stand under words of the page in more than a thin edge: each of them holds 4.5:1
 * against the page's soft words, and the test works that out. `over` is a colour laid over others at
 * the opacity beside it; the test takes it at that opacity over the lightest colour under it.
 */
export function drawings(css) {
  const page = (theme) => themeColour(css, theme, '--kit-bg');
  const ink = (theme) => themeColour(css, theme, '--kit-ink');
  const leaves = { light: ['#3f6a3a', '#5d8a4a', '#8a6a2c'], dark: ['#7fa56a', '#a9c58a', '#e9c26a'] };
  return {
    'backdrop-light.svg': {
      theme: 'light',
      where: 'page',
      title: 'The trees behind the top of the page, on the light page',
      draw: treesByDay,
      seed: 23,
      colours: { page: page('light'), skyTop: '#f6ecd2', far: '#d9d9b4', mid: '#c3cc9f', near: '#a9b886', trunk: '#b9ac86', leaf: '#a6b480', leafWarm: '#d0a862', leafOpacity: 0.75 },
      words: ['page', 'skyTop', 'far', 'mid', 'near', 'trunk', 'leaf', 'leafWarm'],
    },
    'backdrop-dark.svg': {
      theme: 'dark',
      where: 'page',
      title: 'The trees behind the top of the page, on the dark page',
      draw: treesAtDusk,
      seed: 11,
      colours: { page: page('dark'), skyTop: '#36533a', far: '#2a4631', mid: '#1d3324', near: '#101a13', light: '#f0c96c', lightOpacity: 0.2 },
      words: ['page', 'skyTop', 'far', 'mid', 'near'],
      over: { colour: 'light', opacity: 'lightOpacity', on: 'skyTop' },
    },
    'sprig-light.svg': {
      theme: 'light',
      where: 'page',
      title: 'The sprig beside the name, on the light page',
      draw: sprig,
      colours: { leaves: leaves.light, stalk: ink('light') },
      words: [],
    },
    'sprig-dark.svg': {
      theme: 'dark',
      where: 'page',
      title: 'The sprig beside the name, on the dark page',
      draw: sprig,
      colours: { leaves: leaves.dark, stalk: ink('dark') },
      words: [],
    },
    // One icon for both pages: a tab has the browser's colour, not the page's.
    'icon.svg': {
      theme: 'light',
      where: 'tab',
      title: 'The sprig on a tile of the light page\'s colour: the site\'s icon',
      draw: tabIcon,
      colours: { ground: page('light'), line: themeColour(css, 'light', '--kit-line'), leaves: leaves.light, stalk: ink('light') },
      words: [],
    },
  };
}

/**
 * The ornaments of the style sheet: the element the rule is about, as theme.css names it in the last
 * part of the rule's selector, the property, and what it is. The kit's data test finds each in
 * theme.css, and finds no other shape there.
 */
export const STYLE_SHEET = 'src/game/theme.css';
export const ORNAMENTS = [
  { selector: '.kit-searchbar::before', property: 'box-shadow', title: 'The edges of the wooden bar: a light line along its top, a dark one along its foot, a shadow under it' },
  { selector: 'body[data-es-ai-said]', property: 'background-image', title: 'The two ends of the trees in a window wider than the drawing: the colour of the page laid over them, thinning towards the middle' },
];

const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');

// ------------------------------------------------------------------ the link preview

/**
 * The picture a link to the site is shown with: a JPEG of 1200 by 630. It is shown where no page of
 * the site is (a chat, a search result), so the sentence about what a model made cannot stand beside
 * it: it stands in it. A browser is shown the light page's trees, the sprig, the site's name and the
 * sentence, each word in a font of the site, and saves what it shows.
 *
 * The name and the sentence are the ones of config.ts (`site.name`, `es.info.sentence`), written out
 * here because this script reads no TypeScript; test/pictures.test.mjs holds the two together. The
 * sentence is one of two, as in config.ts: the second while the site holds a picture that a model made
 * for a card (data/ai.json, which `npm run ai:take` writes), the first while it holds none. So after
 * the first such picture is taken, and after the last one has gone, this script is run again.
 */
export const SENTENCES = {
  plain: "The background and the ornaments are AI-made for this site. None of them is the game's art.",
  cards: "The background, the ornaments and the pictures for cards beyond Everdell's base game are AI-made for this site. None of them is the game's art.",
};
/** Whether the site holds a picture that a model made for a card. */
function cardsToo() {
  const list = path.join(root, 'data/ai.json');
  return existsSync(list) && Object.keys(JSON.parse(readFileSync(list, 'utf8')).pictures ?? {}).length > 0;
}
export const PREVIEW = {
  file: 'public/preview.jpg',
  width: 1200,
  height: 630,
  quality: 88,
  backdrop: 'backdrop-light.svg',
  sprig: 'sprig-light.svg',
  name: { text: 'Eversearch', font: 'public/fonts/fraunces-latin-wght-normal.woff2' },
  sentence: { text: cardsToo() ? SENTENCES.cards : SENTENCES.plain, font: 'public/fonts/atkinson-hyperlegible-next-latin-wght-normal.woff2' },
};

/** The page a browser is shown for the link preview. Everything it needs is in it: nothing is asked for. */
export function previewPage({ trees, leaves, page, ink, nameFont, sentenceFont }) {
  const data = (type, bytes) => `data:${type};base64,${Buffer.from(bytes).toString('base64')}`;
  const escaped = (words) => words.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const { width, height, name, sentence } = PREVIEW;
  // The sentence is two: each begins a line of its own, and the longer first one runs into a second line.
  const lines = sentence.text.split(/(?<=\.) /).map((line) => `<span>${escaped(line)}</span>`).join('');
  return [
    '<!doctype html>',
    '<html lang="en">',
    '<meta charset="utf-8">',
    `<title>${escaped(name.text)}</title>`,
    '<style>',
    `@font-face { font-family: 'Name'; font-weight: 100 900; src: url(${data('font/woff2', nameFont)}) format('woff2'); }`,
    `@font-face { font-family: 'Said'; font-weight: 200 800; src: url(${data('font/woff2', sentenceFont)}) format('woff2'); }`,
    'html, body { margin: 0; }',
    // The trees fill the picture from its top, the middle of the drawing as it shows on a narrow page, and end in the page's colour.
    `body { position: relative; width: ${width}px; height: ${height}px; overflow: hidden; background: ${page} url(${data('image/svg+xml', trees)}) center top / ${width}px ${height}px no-repeat; color: ${ink}; }`,
    // The name as the header has it, with the sprig before it.
    `h1 { position: absolute; top: 132px; left: 0; right: 0; display: flex; align-items: center; justify-content: center; margin: 0; font: 650 136px/1 'Name', serif; letter-spacing: -0.01em; }`,
    // The drawing has room around its leaves: the sprig is set larger than the letters and drawn close to them.
    'h1 img { flex: none; width: 200px; height: 200px; margin: -44px -8px 0 -40px; }',
    `p { position: absolute; bottom: 46px; left: 0; right: 0; margin: 0; font: 400 30px/1.4 'Said', sans-serif; text-align: center; }`,
    'p span { display: block; }',
    '</style>',
    `<h1><img alt="" src="${data('image/svg+xml', leaves)}">${escaped(name.text)}</h1>`,
    `<p>${lines}</p>`,
    '</html>',
    '',
  ].join('\n');
}

/**
 * Everything this script writes, worked out from theme.css and the two fonts: the files, the record,
 * the entries of the credits, and the page a browser is shown for the link preview. The preview's line
 * of the record is whole but for the size and the SHA-256 of the JPEG, which only a browser gives.
 */
export function made(css) {
  const files = new Map();
  const record = {};
  // What every entry of the credits says of such a picture: the model in an author's place, how it was made, and the ruling.
  const byModel = {
    author: MODEL,
    source: 'original',
    madeByModel: { model: MODEL, day: DAY, code: true },
    permission: { ...RULING },
  };
  const entries = [];
  for (const [name, { theme, where, title, draw, seed, colours, words, over }] of Object.entries(drawings(css))) {
    const written = draw({ ...colours, seed });
    files.set(name, written);
    record[name] = {
      file: `${FOLDER}/${name}`,
      title,
      theme,
      where,
      ...(seed === undefined ? {} : { seed }),
      colours,
      words,
      ...(over ? { over } : {}),
      bytes: Buffer.byteLength(written),
      sha256: sha256(Buffer.from(written)),
    };
    // One credit line for all of them: the credits page says it once.
    entries.push({ file: `${FOLDER}/${name}`, kind: 'site', title, ...byModel, credit: `${AUTHOR} for this site, written as code. Not the game's art.` });
  }

  const font = (file) => readFileSync(path.join(root, file));
  const page = previewPage({
    trees: files.get(PREVIEW.backdrop),
    leaves: files.get(PREVIEW.sprig),
    page: themeColour(css, 'light', '--kit-bg'),
    ink: themeColour(css, 'light', '--kit-ink'),
    nameFont: font(PREVIEW.name.font),
    sentenceFont: font(PREVIEW.sentence.font),
  });
  const preview = {
    file: PREVIEW.file,
    title: 'The picture a link to the site is shown with: the trees of the light page, the sprig, the site\'s name, and the sentence about what a model made',
    width: PREVIEW.width,
    height: PREVIEW.height,
    quality: PREVIEW.quality,
    drawings: Object.fromEntries([PREVIEW.backdrop, PREVIEW.sprig].map((name) => [`${FOLDER}/${name}`, record[name].sha256])),
    fonts: Object.fromEntries([PREVIEW.name.font, PREVIEW.sentence.font].map((file) => [file, sha256(font(file))])),
    name: PREVIEW.name.text,
    sentence: PREVIEW.sentence.text,
    page: sha256(Buffer.from(page)),
  };
  entries.push({
    file: PREVIEW.file,
    kind: 'site',
    title: 'Link preview picture',
    ...byModel,
    credit: `${AUTHOR} for this site: the trees of the light page and the sprig, written as code, with the name of the site and the sentence about what a model made set into the picture by a browser. Not the game's art.`,
  });

  // An ornament has no file: its entry names the style sheet and the element its rule is about.
  const ornaments = ORNAMENTS.map(({ selector, title }) => ({
    kind: 'site',
    title,
    ...byModel,
    ornament: { styleSheet: STYLE_SHEET, selectors: [selector] },
    credit: `An ornament of the style sheet, ${AUTHOR} for this site and written as code. Not the game's art.`,
  }));
  return { files, record, entries, ornaments, preview, page };
}

/** Whether an entry of data/sources.json is this script's to write: a drawing, the link preview, an ornament of theme.css. */
export const isDrawn = (asset) => (typeof asset.file === 'string' && (asset.file.startsWith(`${FOLDER}/`) || asset.file === PREVIEW.file)) || asset.ornament?.styleSheet === STYLE_SHEET;

/** What a browser shows of the page, saved as a JPEG. */
async function shown(page) {
  const { chromium } = await import('@playwright/test');
  const browser = await chromium.launch();
  try {
    const tab = await browser.newPage({ viewport: { width: PREVIEW.width, height: PREVIEW.height }, deviceScaleFactor: 1 });
    // The page holds all it shows: a request would be for something that is not on the record.
    await tab.route('**/*', (route) => route.abort());
    await tab.setContent(page);
    const ready = await tab.evaluate(async () => {
      await document.fonts.ready;
      const picture = document.querySelector('img');
      await picture.decode();
      // Both fonts are in use, the sprig has its size, and the words are inside the picture.
      const inside = [...document.querySelectorAll('h1, p span')].every((words) => {
        const range = document.createRange();
        range.selectNodeContents(words);
        const box = range.getBoundingClientRect();
        return box.left >= 0 && box.right <= innerWidth && box.top >= 0 && box.bottom <= innerHeight;
      });
      return { fonts: [...document.fonts].map((face) => `${face.family} ${face.status}`), sprig: picture.naturalWidth > 0, inside };
    });
    if (ready.fonts.length !== 2 || ready.fonts.some((face) => !face.endsWith(' loaded')) || !ready.sprig || !ready.inside) {
      throw new Error(`the page of the link preview is not whole: ${JSON.stringify(ready)}`);
    }
    return await tab.screenshot({ type: 'jpeg', quality: PREVIEW.quality });
  } finally {
    await browser.close();
  }
}

function fail(message) {
  console.error(message);
  process.exit(1);
}

async function main() {
  const withoutBrowser = process.argv.includes('--no-browser');
  const css = readFileSync(path.join(root, STYLE_SHEET), 'utf8');
  const { files, record, entries, ornaments, preview, page } = made(css);

  // The link preview first: without a browser it has to be the picture of the record, or nothing is written.
  const previewFile = path.join(root, PREVIEW.file);
  const recordFile = path.join(root, 'data/drawn.json');
  let picture;
  if (withoutBrowser) {
    const kept = existsSync(recordFile) ? JSON.parse(readFileSync(recordFile, 'utf8')).preview : undefined;
    if (kept?.page !== preview.page) fail(`${PREVIEW.file} would be another picture than the one on the record (a drawing, a colour of the page, a font or a word of it has changed): run "npm run drawn:make" without --no-browser`);
    if (!existsSync(previewFile) || sha256(readFileSync(previewFile)) !== kept.sha256) fail(`${PREVIEW.file} is not the file data/drawn.json describes: run "npm run drawn:make" without --no-browser`);
    picture = { bytes: kept.bytes, sha256: kept.sha256 };
  } else {
    const jpeg = await shown(page);
    mkdirSync(path.dirname(previewFile), { recursive: true });
    writeFileSync(previewFile, jpeg);
    picture = { bytes: jpeg.length, sha256: sha256(jpeg) };
  }

  // The files: one per drawing, and nothing else.
  const folder = path.join(root, FOLDER);
  mkdirSync(folder, { recursive: true });
  for (const name of readdirSync(folder)) if (!files.has(name)) rmSync(path.join(folder, name));
  for (const [name, written] of files) writeFileSync(path.join(folder, name), written);

  // The paper trail: the entries of the drawings, of the link preview and of the ornaments are this script's, the rest is left as it is.
  const sourcesFile = path.join(root, 'data/sources.json');
  const sources = JSON.parse(readFileSync(sourcesFile, 'utf8'));
  sources.assets = [...entries, ...sources.assets.filter((asset) => !isDrawn(asset)), ...ornaments];
  writeFileSync(sourcesFile, `${JSON.stringify(sources, null, 2)}\n`);

  writeFileSync(
    recordFile,
    `${JSON.stringify(
      {
        note: `Written by src/game/make-drawn.mjs (npm run drawn:make). What a model made for this site, each ${AUTHOR}: a model wrote the drawings and the ornaments as code, and none is the game's art. A drawing has its file, where it is shown ("page": named by ${STYLE_SHEET} for a page the script has drawn; "tab": the site's icon, which every page names), its seed and colours, its size and its SHA-256; an ornament the rule of ${STYLE_SHEET} that draws it. "preview" is the picture a link to the site is shown with: the drawings and the fonts it is set from, the words set into it, the SHA-256 of the page a browser was shown ("page") and the size and SHA-256 of the JPEG it saved. The model and the day are the ones the repository's history names. Each is shown on the ruling of the site's owner (${RULING.record}) and is not offered for reuse; data/sources.json has the entry of each. The record itself is not shipped.`,
        model: MODEL,
        day: DAY,
        ruling: RULING.record,
        drawings: record,
        ornaments: ORNAMENTS,
        preview: { ...preview, ...picture },
      },
      null,
      2,
    )}\n`,
  );
  console.log(
    `${files.size} drawings (${[...files].map(([name, written]) => `${name} ${Buffer.byteLength(written)} B`).join(', ')}), ${ornaments.length} ${ornaments.length === 1 ? 'ornament' : 'ornaments'} of the style sheet and the link preview (${PREVIEW.file} ${picture.bytes} B${withoutBrowser ? ', left as it is' : ''}), each on the record as ${AUTHOR}`,
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
