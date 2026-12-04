// The site icon and the link-preview picture: both are the header picture.
//
//   npm run art:site -- <path to everdell-art>     make both from the header picture
//   npm run art:site -- --none                     the site without pictures: an empty icon, no preview
//
// Run it after art:pull. Nothing here draws. The picture in the header (the
// place "header" of import-art.mjs) is an old book illustration in the
// public domain, and the two files a site needs beside its pages are made
// from it:
//   - public/favicon.svg, the icon in the browser's tab and the header's mark
//     until the header picture has loaded. It holds the header picture's own
//     file, byte for byte, and shows the part of it named in WINDOW. No pixel
//     is changed and nothing is added.
//   - public/preview.jpg, the picture a link to the site is shown with: the
//     same picture in the pack's larger size, on a plain field of the paper
//     colour the pack gives its pictures. A browser sets the two together
//     and saves what it shows as a JPEG; the picture is made 10 px smaller
//     to fit.
//
// The larger file is read from the picture pack at the commit that
// data/art-pack.json names, so the pack's folder may have moved on. It is the
// same picture as the header's (the pack's manifest names both sizes), cut
// from the same fetched book file, whose logged fetch art:pull has checked.
//
// It also writes
//   - the two entries in data/sources.json (the artist, the book, the page),
//     keeping the title of the site icon's entry as it is;
//   - src/game/art-site.ts: the name of the preview picture, for config.ts;
//   - data/art-site.json: what each file was made from and its SHA-256.
//
// With --none (after "art:pull -- --none") the icon is an empty picture and
// the pages name no preview picture: nothing of the pack is left.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

/** The place whose picture the site's own two files are made from. */
export const SLOT = 'header';
/** The part of the header picture the icon shows: a square, in pixels of the 160 px file. */
export const WINDOW = { x: 46, y: 22, size: 76 };
/** The link-preview picture: its size, and the paper colour the pack gives every picture. */
export const PREVIEW = { file: 'preview.jpg', width: 1200, height: 630, field: '#f1e9d6', quality: 88 };
/** A preview picture under any of these names is taken away with its entry: the one written here has one name. */
const PREVIEW_FILES = /^public\/preview\.(png|jpe?g)$/;
/** The pack's two sizes, in pixels. */
const SMALL = 160;
const LARGE = 640;

/** An icon with no picture in it. */
export const EMPTY_ICON = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"/>\n';

/** The header picture's own file inside an SVG that shows one square part of it. */
export function iconOf(bytes, credit) {
  if (credit.includes('--') || /[<>&]/.test(credit)) throw new Error('the credit cannot stand in a comment');
  const { x, y, size } = WINDOW;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${size} ${size}"><!-- ${credit} --><image width="${SMALL}" height="${SMALL}" href="data:image/webp;base64,${bytes.toString('base64')}"/></svg>\n`;
}

/** The file an icon made by iconOf holds, or undefined for any other icon. */
export function pictureIn(icon) {
  const found = /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="(\d+) (\d+) (\d+) (\d+)"><!-- [^>]* --><image width="160" height="160" href="data:image\/webp;base64,([A-Za-z0-9+/=]+)"\/><\/svg>\n$/.exec(icon);
  if (!found) return undefined;
  const [, x, y, width, height, data] = found;
  return { window: { x: Number(x), y: Number(y), width: Number(width), height: Number(height) }, bytes: Buffer.from(data, 'base64') };
}

function fail(message) {
  console.error(message);
  process.exit(1);
}

async function main() {
  const args = process.argv.slice(2);
  const none = args.includes('--none');
  const from = args.find((arg) => !arg.startsWith('--'));
  if (!none && !from) fail('usage: npm run art:site -- <path to everdell-art>   (or --none)');

  const readJson = (file) => JSON.parse(readFileSync(path.join(root, file), 'utf8'));
  const pretty = (value) => `${JSON.stringify(value, null, 2)}\n`;
  const hash = (kind, bytes) => createHash(kind).update(bytes).digest('hex');
  const artPack = readJson('data/art-pack.json');
  const sources = readJson('data/sources.json');
  const iconEntry = sources.assets.find((asset) => asset.file === 'public/favicon.svg');
  if (!iconEntry) fail('data/sources.json has no entry for public/favicon.svg: its title is kept, so it has to be there');
  const kept = artPack.slots[SLOT];
  if (none && kept) fail(`the ${SLOT} picture is still in place: run "npm run art:pull -- --none" first`);
  if (!none && !kept) fail(`there is no ${SLOT} picture: run "npm run art:pull -- <path to everdell-art>" first (or pass --none)`);

  const record = { icon: null, preview: null };
  const entries = [];
  let previewImage;

  if (none) {
    writeFileSync(path.join(root, 'public/favicon.svg'), EMPTY_ICON);
    record.icon = { file: 'public/favicon.svg', picture: null, written: hash('sha256', EMPTY_ICON) };
    entries.push({
      file: 'public/favicon.svg',
      kind: 'site',
      title: iconEntry.title,
      author: 'Eversearch',
      source: 'original',
      licence: 'CC0-1.0',
      licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
      credit: 'An empty file: the site is drawn without pictures and has no icon.',
    });
  } else {
    // The header picture as it stands in the page, and its line on the credits page.
    const small = readFileSync(path.join(root, 'public/art', kept.file));
    if (hash('sha1', small) !== kept.sha1) fail(`public/art/${kept.file} is not the file data/art-pack.json describes: run art:pull again`);
    const credited = sources.assets.find((asset) => asset.file === `public/art/${kept.file}`);
    if (!credited) fail(`data/sources.json has no entry for public/art/${kept.file}: run art:pull again`);

    // The same picture in the pack's larger size, at the commit the pictures were taken from.
    const show = (file) => execFileSync('git', ['-C', from, 'show', `${artPack.pack.commit}:${file}`], { maxBuffer: 256 * 1024 * 1024 });
    if (!existsSync(path.join(from, 'manifest.json'))) fail(`${from}: no manifest.json; is this the picture pack?`);
    const picture = JSON.parse(show('manifest.json').toString('utf8')).entries.find((entry) => entry.id === kept.entry)?.picture;
    if (!picture || picture.sha1.small !== kept.sha1) fail(`the pack at ${artPack.pack.commit.slice(0, 7)} has another picture for this place: run art:pull again`);
    if (picture.fetched?.sha256 !== kept.from.sha256 || picture.fetched?.time !== kept.from.fetched) fail('the pack names another fetched file for this picture than data/art-pack.json: run art:pull again');
    const large = show(picture.files.large);
    if (hash('sha1', large) !== picture.sha1.large) fail(`${picture.files.large} is not the file the pack's manifest describes`);

    const subject = `${kept.subject[0].toUpperCase()}${kept.subject.slice(1)}`;
    const iconCredit = `${kept.credit}. A part of the picture "${subject}", shown through a square window. Nothing is redrawn. Decoration only: not the game's art.`;
    const icon = iconOf(small, iconCredit);
    writeFileSync(path.join(root, 'public/favicon.svg'), icon);
    record.icon = { file: 'public/favicon.svg', picture: `public/art/${kept.file}`, sha1: kept.sha1, window: WINDOW, written: hash('sha256', icon) };

    // A browser sets the picture on the field and saves what it shows.
    const { chromium } = await import('@playwright/test');
    const browser = await chromium.launch();
    let preview;
    try {
      const page = await browser.newPage({ viewport: { width: PREVIEW.width, height: PREVIEW.height }, deviceScaleFactor: 1 });
      await page.setContent(
        `<!doctype html><body style="margin:0;height:${PREVIEW.height}px;display:flex;justify-content:center;background:${PREVIEW.field}">` +
          `<img alt="" width="${PREVIEW.height}" height="${PREVIEW.height}" src="data:image/webp;base64,${large.toString('base64')}"></body>`,
      );
      const natural = await page.locator('img').evaluate(async (image) => {
        await image.decode();
        return [image.naturalWidth, image.naturalHeight];
      });
      if (natural[0] !== LARGE || natural[1] !== LARGE) fail(`the pack's larger picture is ${natural.join(' by ')} px, not ${LARGE} by ${LARGE}`);
      preview = await page.screenshot({ type: 'jpeg', quality: PREVIEW.quality });
    } finally {
      await browser.close();
    }
    writeFileSync(path.join(root, 'public', PREVIEW.file), preview);
    previewImage = PREVIEW.file;
    record.preview = {
      file: `public/${PREVIEW.file}`,
      picture: { sha1: picture.sha1.large, size: LARGE, shown: PREVIEW.height },
      width: PREVIEW.width,
      height: PREVIEW.height,
      field: PREVIEW.field,
      written: hash('sha256', preview),
    };

    const common = { author: kept.artist, source: credited.source, licence: credited.licence, licenceUrl: credited.licenceUrl };
    entries.push({ file: 'public/favicon.svg', kind: 'site', title: iconEntry.title, ...common, credit: iconCredit });
    entries.push({
      file: `public/${PREVIEW.file}`,
      kind: 'site',
      title: 'Link preview picture',
      ...common,
      credit: `${kept.credit}. The picture "${subject}" on a plain field of its paper colour. Nothing is redrawn. Decoration only: not the game's art.`,
    });
  }

  // The site icon's entry stays the first of the file, under the title it has; the preview's follows it.
  const rest = sources.assets.filter((asset) => asset.file !== 'public/favicon.svg' && !PREVIEW_FILES.test(asset.file ?? ''));
  for (const asset of sources.assets) {
    if (PREVIEW_FILES.test(asset.file ?? '') && asset.file !== `public/${previewImage}`) rmSync(path.join(root, asset.file), { force: true });
  }
  sources.assets = [...entries, ...rest];
  writeFileSync(path.join(root, 'data/sources.json'), pretty(sources));

  writeFileSync(
    path.join(root, 'src/game/art-site.ts'),
    `// Written by src/game/import-art-site.mjs (npm run art:site): the picture a link to the site is shown\n// with, a file in public/, or none while the site is drawn without pictures.\nexport const PREVIEW_IMAGE: string | undefined = ${previewImage ? `'${previewImage}'` : 'undefined'};\n`,
  );
  writeFileSync(
    path.join(root, 'data/art-site.json'),
    pretty({
      note: `Written by src/game/import-art-site.mjs (npm run art:site). The site icon and the link-preview picture are made from the picture in the place "${SLOT}" (data/art-pack.json has where that picture comes from): the icon holds its 160 px file and shows the part named in "window"; the preview shows its 640 px file of the pack, "shown" px high, on a field of one colour. "written" is the SHA-256 of each file. Not shipped.`,
      slot: none ? null : SLOT,
      pack: none ? null : { repository: artPack.pack.repository, commit: artPack.pack.commit },
      ...record,
    }),
  );
  console.log(none ? 'no pictures: an empty site icon, no link-preview picture' : `the site icon and the link-preview picture from the ${SLOT} picture (${kept.file}) of everdell-art at ${artPack.pack.commit.slice(0, 7)}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
