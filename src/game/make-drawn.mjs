// The drawings of the page: the trees behind its top and the sprig beside its name.
//
//   npm run drawn:make
//
// They are AI-made. A model wrote the shapes below as code, for this site: circles, triangles and
// plain paths, set out by a seeded generator, so every run writes the same files. Nothing in them is
// taken, traced or coloured from the game, its boxes, its cards or its rulebooks, and none of them is a
// card's picture. The colours are this site's own (theme.css has the page's, `drawings` below the trees').
//
// The site may show a picture that a model made when its record says so and the page says so
// (CLAUDE.md, "What may be shown"). So this script writes, for each drawing,
//   - the file in src/game/drawn/, which theme.css names: the build then ships it with the style sheet,
//     and the service worker saves it with the style sheet for a visit without a network;
//   - its line in data/drawn.json: the file, what it shows, "AI-made" as its author, its seed, its
//     colours, its size and its SHA-256;
// and, for all of them together with the ornaments of the style sheet (ORNAMENTS below),
//   - the entry in data/sources.json, from which the credits page is written.
//
// An ornament is what a style rule draws beyond colouring and rounding a box: a shadow in layers, a
// turned box, backgrounds laid over each other (test/pictures.test.mjs, `drawnInStyles`, has the forms).
// Each is named in ORNAMENTS by its selector and its property. The test fails for a drawing or an
// ornament that is not on the record, for a file that this script would write otherwise, and for a
// colour here on which the page's words would not read.
//
// A new drawing: write it here, name it in `drawings`, run this script, name the file in theme.css.
// A new ornament: write the rule in theme.css, name it in ORNAMENTS, run this script. Never edit a
// file in src/game/drawn/ by hand.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

/** Who made them, as the record and the credits page name it. */
export const AUTHOR = 'AI-made';
/** They are part of the site's source: the licence of the code. */
export const LICENCE = { id: 'MIT', url: 'https://spdx.org/licenses/MIT.html' };
export const FOLDER = 'src/game/drawn';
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

const head = (what) => `<!-- ${what} ${AUTHOR} for this site, written as code (src/game/make-drawn.mjs). Not the game's art. ${LICENCE.id} licence. -->`;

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
 * The drawings: the file, the theme it is for, what it shows, and its colours. `words` names the
 * colours that stand under words of the page in more than a thin edge: each of them holds 4.5:1
 * against the page's soft words, and the test works that out. `over` is a colour laid over others at
 * the opacity beside it; the test takes it at that opacity over the lightest colour under it.
 */
export function drawings(css) {
  const page = (theme) => themeColour(css, theme, '--kit-bg');
  const ink = (theme) => themeColour(css, theme, '--kit-ink');
  return {
    'backdrop-light.svg': {
      theme: 'light',
      title: 'The trees behind the top of the page, on the light page',
      draw: treesByDay,
      seed: 23,
      colours: { page: page('light'), skyTop: '#f6ecd2', far: '#d9d9b4', mid: '#c3cc9f', near: '#a9b886', trunk: '#b9ac86', leaf: '#a6b480', leafWarm: '#d0a862', leafOpacity: 0.75 },
      words: ['page', 'skyTop', 'far', 'mid', 'near', 'trunk', 'leaf', 'leafWarm'],
    },
    'backdrop-dark.svg': {
      theme: 'dark',
      title: 'The trees behind the top of the page, on the dark page',
      draw: treesAtDusk,
      seed: 11,
      colours: { page: page('dark'), skyTop: '#36533a', far: '#2a4631', mid: '#1d3324', near: '#101a13', light: '#f0c96c', lightOpacity: 0.2 },
      words: ['page', 'skyTop', 'far', 'mid', 'near'],
      over: { colour: 'light', opacity: 'lightOpacity', on: 'skyTop' },
    },
    'sprig-light.svg': {
      theme: 'light',
      title: 'The sprig beside the name, on the light page',
      draw: sprig,
      colours: { leaves: ['#3f6a3a', '#5d8a4a', '#8a6a2c'], stalk: ink('light') },
      words: [],
    },
    'sprig-dark.svg': {
      theme: 'dark',
      title: 'The sprig beside the name, on the dark page',
      draw: sprig,
      colours: { leaves: ['#7fa56a', '#a9c58a', '#e9c26a'], stalk: ink('dark') },
      words: [],
    },
  };
}

/**
 * The ornaments of the style sheet: the rule (its selector as theme.css writes it), the property, and
 * what it is. test/pictures.test.mjs finds each in theme.css, and finds no other.
 */
export const ORNAMENTS = [
  { selector: '.kit-searchbar::before', property: 'box-shadow', title: 'The edges of the wooden bar: a light line along its top, a dark one along its foot, a shadow under it' },
  { selector: ':root[data-es-ai-said] body', property: 'background-image', title: 'The two ends of the trees in a window wider than the drawing: the colour of the page laid over them, thinning towards the middle' },
];

const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');

/** Everything this script writes, worked out from theme.css: the files, the record, the entry of the credits. */
export function made(css) {
  const files = new Map();
  const record = {};
  for (const [name, { theme, title, draw, seed, colours, words, over }] of Object.entries(drawings(css))) {
    const written = draw({ ...colours, seed });
    files.set(name, written);
    record[name] = {
      file: `${FOLDER}/${name}`,
      title,
      author: AUTHOR,
      theme,
      ...(seed === undefined ? {} : { seed }),
      colours,
      words,
      ...(over ? { over } : {}),
      bytes: Buffer.byteLength(written),
      sha256: sha256(Buffer.from(written)),
    };
  }
  const ornaments = ORNAMENTS.map((ornament) => ({ ...ornament, author: AUTHOR }));
  const entry = {
    kind: 'software',
    title: 'The background and the ornaments',
    author: AUTHOR,
    source: 'original',
    licence: LICENCE.id,
    licenceUrl: LICENCE.url,
    credit: `${AUTHOR} for this site, written as code: the trees behind the top of the page and the sprig beside the name, each for the light and for the dark page, the edges of the wooden bar, and the ends of the trees thinning into the page in a wide window. None of them is the game's art.`,
  };
  return { files, record, ornaments, entry };
}

function main() {
  const css = readFileSync(path.join(root, 'src/game/theme.css'), 'utf8');
  const { files, record, ornaments, entry } = made(css);

  // The files: one per drawing, and nothing else.
  const folder = path.join(root, FOLDER);
  mkdirSync(folder, { recursive: true });
  for (const name of readdirSync(folder)) if (!files.has(name)) rmSync(path.join(folder, name));
  for (const [name, written] of files) writeFileSync(path.join(folder, name), written);

  // The paper trail: the entry of the credits page is this script's, the rest is left as it is.
  const sourcesFile = path.join(root, 'data/sources.json');
  const sources = JSON.parse(readFileSync(sourcesFile, 'utf8'));
  sources.assets = [...sources.assets.filter((asset) => asset.author !== AUTHOR), entry];
  writeFileSync(sourcesFile, `${JSON.stringify(sources, null, 2)}\n`);

  writeFileSync(
    path.join(root, 'data/drawn.json'),
    `${JSON.stringify(
      {
        note: `Written by src/game/make-drawn.mjs (npm run drawn:make). The drawings and the ornaments of the page, each ${AUTHOR}: a model wrote them as code for this site, and none is the game's art. A drawing has its file, its seed and colours, its size and its SHA-256; an ornament the rule of src/game/theme.css that draws it. Part of the site's source, under the licence of the code (${LICENCE.id}). Not shipped.`,
        author: AUTHOR,
        licence: LICENCE.id,
        drawings: record,
        ornaments,
      },
      null,
      2,
    )}\n`,
  );
  console.log(`${files.size} drawings (${[...files].map(([name, written]) => `${name} ${Buffer.byteLength(written)} B`).join(', ')}) and ${ornaments.length} ${ornaments.length === 1 ? 'ornament' : 'ornaments'} of the style sheet, each on the record as ${AUTHOR}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
