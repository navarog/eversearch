// The pictures that decorate the page: taken from the picture pack, one step.
//
//   npm run art:pull -- <path to everdell-art>     take the pictures of the pack
//   npm run art:pull -- --none                     take every picture away
//
// The pack (everdell-art) holds old book illustrations in the public domain,
// one per card of Everdell's original line, with where each comes from. It is
// not public; what a picture was cut from is, and is recorded here. This site does not
// show them as card pictures (they are not the game's art): a few of them
// decorate the page, in the places named in SLOTS. Each one copied here gets
//   - its entry in data/sources.json, so the credits page lists it;
//   - its place in src/game/art.json, which is where the page reads its
//     pictures from: the file and the year, nothing more, for this is shipped;
//   - its line in data/art-pack.json: which picture of the pack it is, the
//     commit of the pack, and the file the picture was cut from: its address,
//     the time it was fetched, its size and SHA-256. That file stays in the
//     repository.
//
// A picture is served with the site, and a file the site serves must have
// been downloaded by the tool that keeps a log of every request. So a
// picture is taken only when the pack says which fetched file it was cut from
// (picture.fetched in its manifest) and the pack's data/fetched.tsv, its copy
// of that log, has the line of that fetch. The pack lists such pictures in
// its data/recorded.tsv; its other pictures are refused here.
//
// The files are named by what they show (decor-reading-bird-160.webp), not by
// the card the pack drew the picture for: no address of the site says that a
// picture belongs to a card or is a game's.
//
// A slot whose entry has no picture in the pack stays empty, and the page is
// whole without it. Nothing but this script writes public/art/.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

/**
 * Where a picture goes, the pack entry it is taken from, the size (the pack
 * has 640 and 160 px), and what the picture shows in a word or two: that
 * names the file. A file is not named after a card or a game.
 */
export const SLOTS = {
  header: { entry: 'base:historian', size: 'small', shows: 'reading-bird' },
  everdell: { entry: 'base:ever-tree', size: 'small', shows: 'old-oak' },
  duo: { entry: 'legends:tarry-hare', size: 'small', shows: 'tortoise-fable' },
  emerland: { entry: 'newleaf:gardener', size: 'small', shows: 'bear-gardening' },
  missing: { entry: 'newleaf:poet', size: 'small', shows: 'writing-bird' },
  empty: { entry: 'base:wanderer', size: 'large', shows: 'traveller' },
};

/** The service worker saves the pictures ahead for offline use while they are this small together. */
const MOST_BYTES = 2 * 1024 * 1024;
const PUBLIC_DOMAIN_MARK = 'https://creativecommons.org/publicdomain/mark/1.0/';

function fail(message) {
  console.error(message);
  process.exit(1);
}

const args = process.argv.slice(2);
const none = args.includes('--none');
const allowDirty = args.includes('--allow-dirty');
const from = args.find((arg) => !arg.startsWith('--'));
if (!none && !from) fail('usage: npm run art:pull -- <path to everdell-art>   (or --none)');

const git = (...command) => execFileSync('git', ['-C', from, ...command], { encoding: 'utf8' }).trim();

const slots = {};
const taken = {};
const entries = [];
const files = new Map();
let pack = null;

if (!none) {
  if (!existsSync(path.join(from, 'manifest.json'))) fail(`${from}: no manifest.json; is this the picture pack?`);
  const dirty = git('status', '--porcelain') !== '';
  if (dirty && !allowDirty) fail('the picture pack has uncommitted changes: commit them there first (or pass --allow-dirty)');
  pack = {
    repository: 'everdell-art',
    commit: git('rev-parse', 'HEAD'),
    committed: git('log', '-1', '--format=%cI'),
    uncommittedChanges: dirty,
  };
  const manifest = JSON.parse(readFileSync(path.join(from, 'manifest.json'), 'utf8'));
  // The pack's copy of the fetch log, one line per request: time, host, path, status, bytes, SHA-256 of the
  // saved file, the address that was asked for. The line with status 200 is the one that brought the file.
  const logFile = path.join(from, 'data/fetched.tsv');
  const fetched = new Map();
  for (const line of existsSync(logFile) ? readFileSync(logFile, 'utf8').split('\n') : []) {
    const [time, , , status, bytes, sha256, asked] = line.split('\t');
    if (!line.startsWith('#') && status === '200') fetched.set(asked, { time, bytes: Number(bytes), sha256 });
  }
  for (const [slot, { entry: id, size, shows }] of Object.entries(SLOTS)) {
    const entry = manifest.entries.find((candidate) => candidate.id === id);
    const picture = entry?.picture;
    if (!picture) {
      console.log(`${slot}: the pack has no picture for ${id}; the place stays empty`);
      continue;
    }
    if (picture.licence !== 'Public domain') fail(`${id}: licence "${picture.licence}"; only public-domain pictures are taken`);
    if (!/^https:\/\/\S+$/.test(picture.sourcePage ?? '')) fail(`${id}: no source page`);
    const source = path.join(from, picture.files[size]);
    const bytes = readFileSync(source);
    const sha1 = createHash('sha1').update(bytes).digest('hex');
    if (sha1 !== picture.sha1[size]) fail(`${id}: ${picture.files[size]} is not the file the manifest describes`);
    if (!/^[a-z]+(-[a-z]+)*$/.test(shows)) fail(`${slot}: say what the picture shows in lower-case words, with hyphens`);
    if (!picture.credit?.startsWith(picture.artist)) fail(`${id}: the credit line does not begin with the artist`);
    const line = fetched.get(picture.originalUrl);
    if (!picture.fetched || !line) {
      fail(`${id}: the pack does not name the logged fetch of the file this picture was cut from (its data/recorded.tsv lists the pictures that have one); only those are taken`);
    }
    if (!/^https:\/\/archive\.org\/download\/\S+$/.test(picture.originalUrl) || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(line.time) || !/^[0-9a-f]{64}$/.test(line.sha256)) {
      fail(`${id}: the line of its fetch in the pack's data/fetched.tsv is not whole`);
    }
    if (picture.fetched.time !== line.time || picture.fetched.sha256 !== line.sha256 || picture.fetched.bytes !== line.bytes) {
      fail(`${id}: the pack's manifest and its data/fetched.tsv name different fetched files`);
    }
    const file = `decor-${shows}-${size === 'large' ? 640 : 160}.webp`;
    if (files.has(file)) fail(`${slot}: another place already has a file named ${file}`);
    files.set(file, source);
    slots[slot] = { file, year: picture.year };
    taken[slot] = {
      file,
      entry: id,
      subject: picture.subject,
      artist: picture.artist,
      year: picture.year,
      credit: picture.credit,
      sha1,
      from: { url: picture.originalUrl, page: picture.pdfPage, fetched: line.time, bytes: line.bytes, sha256: line.sha256 },
    };
    // The credits page shows the title, "by" the author, the credit line, the licence and a link to the
    // source. The title says what the picture shows, the author is the artist, and the credit line is the
    // pack's (the artist, the book, the year, whose scan it is) with the words that it is not the game's art.
    entries.push({
      file: `public/art/${file}`,
      kind: 'art',
      title: `${picture.subject[0].toUpperCase()}${picture.subject.slice(1)}`,
      author: picture.artist,
      source: picture.sourcePage,
      licence: 'Public-Domain',
      licenceUrl: PUBLIC_DOMAIN_MARK,
      credit: `${picture.credit}. Decoration only: not the game's art.`,
    });
  }
}

// The files: what the slots name, and nothing else.
const folder = path.join(root, 'public/art');
if (existsSync(folder)) for (const name of readdirSync(folder)) if (!files.has(name)) rmSync(path.join(folder, name));
if (files.size > 0) mkdirSync(folder, { recursive: true });
else rmSync(folder, { recursive: true, force: true });
let total = 0;
for (const [name, source] of files) {
  copyFileSync(source, path.join(folder, name));
  total += statSync(path.join(folder, name)).size;
}
if (total > MOST_BYTES) fail(`the pictures are ${total} bytes together; over ${MOST_BYTES} the kit does not save them ahead for offline use`);

// The paper trail: the art entries of data/sources.json are this script's, the rest is left as it is.
const sourcesFile = path.join(root, 'data/sources.json');
const sources = JSON.parse(readFileSync(sourcesFile, 'utf8'));
const kept = sources.assets.filter((asset) => asset.kind !== 'art');
const firstSoftware = kept.findIndex((asset) => asset.kind === 'software');
const at = firstSoftware === -1 ? kept.length : firstSoftware;
sources.assets = [...kept.slice(0, at), ...entries, ...kept.slice(at)];
writeFileSync(sourcesFile, `${JSON.stringify(sources, null, 2)}\n`);

const pretty = (value) => `${JSON.stringify(value, null, 2)}\n`;
writeFileSync(
  path.join(root, 'src/game/art.json'),
  pretty({
    note: 'Written by src/game/import-art.mjs (npm run art:pull). The pictures that decorate the page, by their place. Shipped with the page: where each comes from is in data/art-pack.json and data/sources.json.',
    slots,
  }),
);
writeFileSync(
  path.join(root, 'data/art-pack.json'),
  pretty({
    note:
      'Written by src/game/import-art.mjs (npm run art:pull). Which picture of the picture pack stands in which place, the commit of the pack, and the file each picture was cut from ("from": its address, the page, the time it was fetched as the fetch log has it, its size and SHA-256). Not shipped. ' +
      'The picture pack ("pack") is not public: its commit names a state of it for those who have it. What anyone can check is "from": the scanned book as the Internet Archive serves it, the page of that file the picture was cut from, and the SHA-256 of the file as it was downloaded. The picture itself is in public/art/.',
    pack,
    slots: taken,
  }),
);

const places = Object.keys(slots);
console.log(
  places.length > 0
    ? `${places.length} pictures (${files.size} files, ${total} bytes) from everdell-art at ${pack.commit.slice(0, 7)}: ${places.join(', ')}`
    : 'no pictures: the page is drawn without',
);
