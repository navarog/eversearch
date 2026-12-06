// The symbols in card text: icons that people made, taken from an open set.
//
//   npm run icons:make
//
// Nothing here draws. Each symbol is an icon of the game-icons.net set
// (https://game-icons.net, Creative Commons Attribution 3.0), made by the
// artist the set names for it. The files as they were fetched are in
// data/icons/game-icons/, unchanged, with the set's own licence file beside
// them; data/icons/fetched.tsv has the line of the fetch log for each (the
// time, the size, the SHA-256 and the address).
//
// The set gives every icon as a white shape on a black square, and says how
// to give it other colours (its colorize-svgs.sh). This script does that and
// nothing else: it leaves the square out and gives the shape one colour of
// this site, so that it reads on the light and on the dark page. The shape
// itself (the path) is copied as it is, character for character. The credit
// goes into the file as a comment, so that it travels with it.
//
// For each symbol it writes
//   - public/icons/<token>.svg;
//   - its entry in data/sources.json, so the credits page names the artist,
//     the set and the licence;
//   - its line in data/icons.json: which file of the set it is, the fetch of
//     that file, the colour, and the SHA-256 of what was written.
//
// A new symbol: fetch the icon's file from the set's repository with a tool
// that logs each download (time, address, size, SHA-256), put it into
// data/icons/game-icons/<artist>/ as it came, add the line of that log to
// data/icons/fetched.tsv in the form of the lines there, name it in
// ICONS below and in `icons` of config.ts, and run this script. An icon
// whose file has no such line, or is not the file of that line, is refused.
// Never write a path by hand, and never touch one up.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

/** The set the icons come from, as its own repository describes it. */
export const SET = {
  name: 'game-icons.net',
  site: 'https://game-icons.net',
  repository: 'https://raw.githubusercontent.com/game-icons/icons/master/',
  folder: 'data/icons/game-icons',
  licence: 'CC-BY-3.0',
  licenceName: 'CC BY 3.0',
  licenceUrl: 'https://creativecommons.org/licenses/by/3.0/',
  /** The artists by the name of their folder in the set. */
  artists: { lorc: 'Lorc', delapouite: 'Delapouite' },
};

/**
 * The symbols: the icon of the set each one is (`<artist>/<name>`), the one
 * colour it gets, and the title of its line on the credits page. The colours
 * are told apart on the light page as they are; on the dark page theme.css
 * makes every icon lighter.
 */
export const ICONS = {
  twig: { from: 'delapouite/wood-stick', colour: '#7d5126', title: 'Twig' },
  resin: { from: 'lorc/drop', colour: '#a8660a', title: 'Resin' },
  pebble: { from: 'lorc/rock', colour: '#69737d', title: 'Pebble' },
  berry: { from: 'delapouite/raspberry', colour: '#8e44a6', title: 'Berry' },
  card: { from: 'lorc/poker-hand', colour: '#7d6a3a', title: 'Card' },
  point: { from: 'delapouite/round-star', colour: '#9a7410', title: 'Point' },
  open: { from: 'delapouite/open-gate', colour: '#35793b', title: 'Open' },
  '4p': { from: 'delapouite/meeple-group', colour: '#3f7399', title: 'Four players or more' },
  nightweave: { from: 'lorc/hanging-spider', colour: '#7a56a8', title: 'Nightweave' },
};

/** The one form in which the set gives an icon: a black square, then the shape in white. */
const AS_GIVEN = /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 512 512"><path d="M0 0h512v512H0z"\/><path fill="#fff" d="([^"]+)"\/><\/svg>\n?$/;

/** The shape of an icon as the set gives it: the path, untouched. Undefined for a file of another form. */
export function shapeOf(svg) {
  return AS_GIVEN.exec(svg)?.[1];
}

/** "wood-stick" is called "Wood stick" on the set's pages. */
export function nameOf(from) {
  const words = from.split('/')[1].replaceAll('-', ' ');
  return `${words[0].toUpperCase()}${words.slice(1)}`;
}

/** Who made it, where it is from and under which licence: the words that go with the file. */
export function creditOf(from) {
  const artist = SET.artists[from.split('/')[0]];
  return `Icon "${nameOf(from)}" made by ${artist}, available on ${SET.site}, ${SET.licenceName}. Recoloured by a script of this site; the shape is unchanged. Not the game's own symbol.`;
}

/** The icon without its black square, the shape in one colour, the credit inside the file. */
export function recolour(svg, colour, credit) {
  const shape = shapeOf(svg);
  if (!shape) throw new Error('not the form in which the set gives its icons (a black square, then one white shape)');
  if (!/^#[0-9a-f]{6}$/.test(colour)) throw new Error(`"${colour}" is not a colour as #rrggbb`);
  if (credit.includes('--') || /[<>&]/.test(credit)) throw new Error('the credit cannot stand in a comment');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><!-- ${credit} --><path fill="${colour}" d="${shape}"/></svg>\n`;
}

/** The lines of the fetch log kept in data/icons/fetched.tsv that brought a file, by the address asked for. */
export function fetchedLines(text) {
  const lines = new Map();
  for (const line of text.split('\n')) {
    const [time, , , status, bytes, sha256, asked] = line.split('\t');
    if (!line.startsWith('#') && status === '200') lines.set(asked, { time, bytes: Number(bytes), sha256 });
  }
  return lines;
}

function fail(message) {
  console.error(message);
  process.exit(1);
}

function main() {
  const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
  const logFile = path.join(root, 'data/icons/fetched.tsv');
  const fetched = fetchedLines(existsSync(logFile) ? readFileSync(logFile, 'utf8') : '');

  const record = {};
  const entries = [];
  const files = new Map();
  for (const [token, { from, colour, title }] of Object.entries(ICONS)) {
    const artist = SET.artists[from.split('/')[0]];
    if (!artist) fail(`${token}: ${from} names no artist of the set that SET knows`);
    const kept = `${SET.folder}/${from}.svg`;
    if (!existsSync(path.join(root, kept))) fail(`${token}: ${kept} is missing; fetch it from the set's repository first`);
    const bytes = readFileSync(path.join(root, kept));
    const url = `${SET.repository}${from}.svg`;
    const line = fetched.get(url);
    if (!line) fail(`${token}: data/icons/fetched.tsv has no line of a fetch that brought ${url}; only fetched files are taken`);
    if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(line.time) || !/^[0-9a-f]{64}$/.test(line.sha256)) fail(`${token}: the line of its fetch in data/icons/fetched.tsv is not whole`);
    if (line.bytes !== bytes.length || line.sha256 !== sha256(bytes)) fail(`${token}: ${kept} is not the file that was fetched (data/icons/fetched.tsv names another size or SHA-256)`);
    let written;
    try {
      written = recolour(bytes.toString('utf8'), colour, creditOf(from));
    } catch (error) {
      fail(`${token}: ${kept}: ${error.message}`);
    }
    files.set(`${token}.svg`, written);
    record[token] = {
      file: `public/icons/${token}.svg`,
      from: kept,
      url,
      artist,
      fetched: line.time,
      bytes: line.bytes,
      sha256: line.sha256,
      colour,
      written: sha256(Buffer.from(written)),
    };
    entries.push({
      file: `public/icons/${token}.svg`,
      kind: 'icon',
      title,
      author: artist,
      source: url,
      // The file as it was fetched, kept beside its record: the one picture file an entry keeps outside public/.
      original: kept,
      licence: SET.licence,
      licenceUrl: SET.licenceUrl,
      credit: creditOf(from),
    });
  }

  // The files: one per symbol, and nothing else.
  const folder = path.join(root, 'public/icons');
  mkdirSync(folder, { recursive: true });
  for (const name of readdirSync(folder)) if (!files.has(name)) rmSync(path.join(folder, name));
  for (const [name, written] of files) writeFileSync(path.join(folder, name), written);

  // The paper trail: the icon entries of data/sources.json are this script's, the rest is left as it is.
  const sourcesFile = path.join(root, 'data/sources.json');
  const sources = JSON.parse(readFileSync(sourcesFile, 'utf8'));
  const first = sources.assets.findIndex((asset) => asset.kind === 'icon');
  const kept = sources.assets.filter((asset) => asset.kind !== 'icon');
  // Where the icons stood; in a list without any, after the site's own files.
  const at = first === -1 ? kept.findLastIndex((asset) => asset.kind === 'site') + 1 : sources.assets.slice(0, first).filter((asset) => asset.kind !== 'icon').length;
  sources.assets = [...kept.slice(0, at), ...entries, ...kept.slice(at)];
  writeFileSync(sourcesFile, `${JSON.stringify(sources, null, 2)}\n`);

  writeFileSync(
    path.join(root, 'data/icons.json'),
    `${JSON.stringify(
      {
        note: 'Written by src/game/import-icons.mjs (npm run icons:make). Which icon of the set each symbol is, who made it, the fetch that brought its file ("fetched", "bytes" and "sha256", as data/icons/fetched.tsv has them), the colour it was given, and the SHA-256 of the file that was written. Not shipped.',
        set: { name: SET.name, site: SET.site, licence: SET.licence, licenceUrl: SET.licenceUrl, licenceFile: `${SET.folder}/license.txt` },
        icons: record,
      },
      null,
      2,
    )}\n`,
  );
  console.log(`${files.size} icons from ${SET.name}: ${Object.keys(record).join(', ')}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
