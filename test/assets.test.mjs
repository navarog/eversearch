// Every asset has a paper trail. Each file in public/ has one entry in
// data/sources.json (source, author, credit line, and its open licence, or the
// permission the site shows it with, or the ground it is shown on without
// either), each entry has its file, every icon token and every card picture
// resolves. The rules for an entry and the list of open licences are in
// src/kit/core/sources.ts.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { hasFile, kitFiles, loadCards, loadCore, loadGame, readJson, root, textOf } from '../scripts/lib/game.mjs';

const game = await loadGame();
const core = await loadCore();
const { en } = await import(path.join(root, 'src/kit/i18n/en.ts'));
const cards = loadCards();
const record = readJson('data/sources.json');
const sources = record.assets;
// The ruling of the site's owner that the site shows pictures made by a model, when the head of the
// record names one and it is on record whole. Null for every other site: no entry may then say that a
// model made it, and the tests on who made the pictures hold every entry as they always did.
const { ruling, problems: unruled } = core.readRuling(record.modelPictures, textOf, kitFiles());
// (A record that holds no list is the first test's to name.)
const byModel = Array.isArray(sources) ? core.modelAssets(sources) : [];

function filesUnder(folder) {
  const found = [];
  // A site that shows no file yet has no public/ at all.
  if (!existsSync(path.join(root, folder))) return found;
  const walk = (dir) => {
    for (const name of readdirSync(path.join(root, dir)).sort()) {
      const relative = `${dir}/${name}`;
      if (statSync(path.join(root, relative)).isDirectory()) walk(relative);
      else found.push(relative);
    }
  };
  walk(folder);
  return found;
}

const publicFiles = filesUnder('public');

test('every entry of data/sources.json is complete and names an open licence, or the permission the file is shown with, or the ground it is shown on without either', () => {
  const problems = core.checkSources(sources, hasFile, ruling);
  assert.equal(problems.length, 0, `\n${problems.join('\n')}`);
});

test('the list of licences holds no share-alike, non-commercial or no-derivatives licence', () => {
  const conditional = core.OPEN_LICENCES.filter((licence) => /-(SA|NC|ND)\b/i.test(licence) || /GPL/i.test(licence));
  assert.deepEqual(conditional, [], 'these put conditions on the whole site; see the comment at OPEN_LICENCES in src/kit/core/sources.ts');
});

test("with a file shown with permission in the repository, NOTICE says that it is not under the code's licence", () => {
  // The licence of the site's code speaks for the code, and NOTICE says what it does not cover. A file
  // that is not open is such a thing: whoever copies the repository has to read it there.
  // (A picture made by a model has the owner's ruling as its permission: NOTICE names that ruling, below.)
  const permitted = core.permittedAssets(sources).filter((entry) => !core.madeByModel(entry));
  if (permitted.length === 0) return;
  const notice = hasFile('NOTICE') ? readFileSync(path.join(root, 'NOTICE'), 'utf8') : '';
  assert.ok(
    /permission/i.test(notice) && /data\/sources\.json/.test(notice),
    `\n${permitted.map((entry) => core.permissionLine(entry)).join('\n')}\n\n` +
      'NOTICE must say that files of this repository are shown with permission, are not under the licence of the code ' +
      'and are named in data/sources.json (a sentence with the words "permission" and "data/sources.json")',
  );
});

test("a site with a file on a ground names the switch that takes such files off, words their heading on the credits page itself, and names none of them as its icon or its link-preview picture", () => {
  // A file on a ground has neither a licence nor a permission: the site's owner decided to show it. Such
  // a site says in src/game/build.ts how the files are taken off ("ground: { show: … }"), and the kit has
  // no words for them: the heading and the sentence under it are texts of the site. Such a file is a
  // card's picture and nothing else: as the site's icon or its link-preview picture it would go out with
  // every page and every link, where the switch does not reach. A site without such a file owes none of this.
  const dues = core.groundDues(Array.isArray(sources) ? sources : [], game);
  assert.equal(dues.length, 0, `\n${dues.join('\n')}\n\n(docs/KIT.md, "show a picture that has neither a licence nor a permission")`);
});

test('with a file on a ground in the repository, NOTICE says that it has no licence', () => {
  // Whoever copies the repository reads there that these files are not under the licence of the code,
  // and that nobody gave a licence for them: switched off or not, the files are in the repository.
  const onGround = core.groundAssets(Array.isArray(sources) ? sources : []);
  if (onGround.length === 0) return;
  const notice = (hasFile('NOTICE') ? readFileSync(path.join(root, 'NOTICE'), 'utf8') : '').replace(/\s+/g, ' ');
  assert.ok(
    /\b(no|without an?y?|neither an?) licen[cs]e\b|\b(not |un)licen[cs]ed\b/i.test(notice) && /data\/sources\.json/.test(notice),
    `\n${onGround.map((entry) => core.groundLine(entry)).join('\n')}\n\n` +
      'NOTICE must say that files of this repository have no licence, are not under the licence of the code and are named in data/sources.json ' +
      '(a sentence with the words "no licence" or "without a licence", and "data/sources.json")',
  );
});

test("a site that names a ruling of its owner for pictures made by a model has it on record: the file, who ruled, the day", () => {
  // The head of data/sources.json ("modelPictures"). A site that names none passes, and shows no such picture.
  assert.equal(
    unruled.length,
    0,
    `\n${unruled.join('\n')}\n\nThe ruling is the owner's own: his words, the day and what it covers, in a file of this repository ` +
      '(docs/KIT.md, "show pictures made by a model"). Without it, take "modelPictures" out and show no such picture.',
  );
});

test('with a picture made by a model, the site says so: NOTICE names the ruling, and no language leaves the sentences for visitors empty', () => {
  if (byModel.length === 0) return;
  // Whoever copies the repository reads in NOTICE that such pictures are in it, and where the ruling is.
  const notice = hasFile('NOTICE') ? readFileSync(path.join(root, 'NOTICE'), 'utf8') : '';
  if (ruling) {
    // The word is asked of the sentence, not of the ruling's file name, which may hold it.
    const words = notice.split(ruling.ruling).join(' ');
    assert.ok(
      /\bmodels?\b/i.test(words) && notice.includes(ruling.ruling) && /data\/sources\.json/.test(notice),
      `\n${byModel.map((entry) => core.modelLine(entry)).join('\n')}\n\n` +
        `NOTICE must say that pictures of this repository were made by a model, are shown on the ruling of the site's owner and are named in data/sources.json, ` +
        `and name the file the ruling is written down in (a sentence with the word "model", "data/sources.json" and "${ruling.ruling}")`,
    );
  }
  // The kit says it to every visitor in four places, in words the site may change and may not take away.
  const silent = [];
  for (const language of game.languages) {
    const t = core.makeTranslator(language, [game.texts[language] ?? {}, game.texts[game.languages[0]] ?? {}, en]);
    for (const key of ['footer.model', 'credits.model.title', 'credits.model.intro', 'card.picture.model']) {
      if (t(key).trim() === '') silent.push(`texts.${language}: "${key}" is empty`);
    }
  }
  assert.equal(
    silent.length,
    0,
    `\n${silent.join('\n')}\n\nA site that shows pictures made by a model says so in the notice of every page, on the credits page and under the picture ` +
      'of an opened card. Word the sentences as the site needs; an empty one says nothing.',
  );
});

test('every entry has its file, and its licence text when it names one', () => {
  const missing = [];
  for (const entry of sources) {
    if (entry.file && !hasFile(entry.file)) missing.push(`${entry.file} (entry without a file)`);
    if (entry.licenceFile && !hasFile(entry.licenceFile)) missing.push(`${entry.licenceFile} (licence text of ${entry.file})`);
  }
  assert.equal(missing.length, 0, `\nmissing:\n${missing.join('\n')}`);
});

test('every file in public/ has exactly one entry', () => {
  const listed = new Map();
  for (const entry of sources) if (entry.file) listed.set(entry.file, (listed.get(entry.file) ?? 0) + 1);
  const licenceTexts = new Set(sources.map((entry) => entry.licenceFile).filter(Boolean));
  const problems = [];
  for (const file of publicFiles) {
    if (licenceTexts.has(file)) continue;
    const count = listed.get(file) ?? 0;
    if (count === 0) problems.push(`${file} has no entry in data/sources.json`);
    if (count > 1) problems.push(`${file} has ${count} entries in data/sources.json`);
  }
  for (const file of listed.keys()) {
    if (!file.startsWith('public/')) problems.push(`${file}: assets live in public/`);
  }
  assert.equal(problems.length, 0, `\n${problems.join('\n')}`);
});

test('every icon token has its picture, and every icon picture its token', () => {
  // A token's picture is public/icons/<token>.svg, or the file the config names for it. An icon that
  // is a word (`word`) has no picture. Two tokens may name one file: two values of a filter that
  // share a mark are two icons, each with its own text alternative.
  const problems = [];
  const pictured = Object.keys(game.icons).filter((token) => game.icons[token].word === undefined);
  const named = new Set();
  for (const token of pictured) {
    const file = `public/${core.iconFile(game.icons, token)}`;
    named.add(file);
    if (!hasFile(file)) problems.push(`icon [${token}]: ${file} is missing`);
  }
  for (const file of publicFiles.filter((f) => f.startsWith('public/icons/'))) {
    if (!named.has(file)) problems.push(`${file}: no icon of the config has this file`);
  }
  assert.equal(problems.length, 0, `\n${problems.join('\n')}`);
});

test('every card picture exists in public/art/', () => {
  const pictureFields = Object.entries(game.fields).filter(([, def]) => def.kind === 'picture');
  const missing = [];
  for (const card of cards) {
    for (const [key] of pictureFields) {
      if (card[key] !== undefined && !hasFile(`public/art/${card[key]}`)) {
        missing.push(`card "${card.id}" (${card.name}): public/art/${card[key]} is missing`);
      }
    }
  }
  assert.equal(missing.length, 0, `\n${missing.join('\n')}`);
});

test('the files the config names exist', () => {
  // The preview picture and the site icon are named when the site has one: a site may have neither.
  const icon = core.siteIcon(game);
  const named = [...(game.site.preloadFonts ?? []), ...(game.site.previewImage ? [game.site.previewImage] : []), ...(icon ? [icon] : [])];
  const missing = named.filter((file) => !hasFile(`public/${file}`));
  assert.equal(missing.length, 0, `\nmissing in public/: ${missing.join(', ')}`);
});

test('a link-preview picture that is a screenshot of the page is the one on record, is not open when it shows a file that is not, and shows no file on a ground', () => {
  // `npm run preview:image` writes data/preview.json beside the picture. A site whose preview was made
  // some other way, or that has none, has no record: nothing is known here about what such a picture shows.
  if (!hasFile('data/preview.json')) return;
  const file = game.site.previewImage ? `public/${game.site.previewImage}` : null;
  const sha256 = file && hasFile(file) ? createHash('sha256').update(readFileSync(path.join(root, file))).digest('hex') : null;
  const problems = core.previewProblems(readJson('data/preview.json'), file, sha256, sources);
  assert.equal(problems.length, 0, `\n${problems.join('\n')}`);
});

// ---------------------------------------------------------------- who made the pictures
//
// A site is written by whoever works on it, person or agent. A picture that was written for it (a file
// drawn for the site, a shape in a component or a style sheet) has no author a visitor could be told
// of, and where the one who wrote it is a model it is a picture made by a model. So every picture the
// site shows is someone's work that the site took from somewhere, and says whose. The rules are in
// src/kit/core/sources.ts and src/kit/core/drawings.ts, with what they know and what they miss.

/** Every file of the repository, as a path from its root; what is made and not kept left out. */
function repositoryFiles() {
  const made = new Set(['node_modules', 'dist', 'test-results', 'playwright-report', 'visual-report', '.git']);
  const walk = (dir) =>
    readdirSync(path.join(root, dir)).flatMap((name) => {
      if (made.has(name)) return [];
      const relative = dir === '.' ? name : `${dir}/${name}`;
      return statSync(path.join(root, relative)).isDirectory() ? walk(relative) : [relative];
    });
  return walk('.');
}

test('every picture in public/ is the work of someone the site can name: an author who is not the site, the address it came from, no "made for this site"', () => {
  // The names the site goes by: its own, its owner's (the name in LICENSE), the kit's.
  const owner = hasFile('LICENSE') ? /^Copyright \(c\) \d{4}(?:-\d{4})? (.+)$/m.exec(readFileSync(path.join(root, 'LICENSE'), 'utf8'))?.[1] : undefined;
  const ours = [game.site.name, owner, 'cardsearch-kit'].filter(Boolean);
  // The one picture of the site's own: the link-preview picture, when it is the screenshot on record.
  const preview = game.site.previewImage ? `public/${game.site.previewImage}` : null;
  const sha256 = preview && hasFile(preview) ? createHash('sha256').update(readFileSync(path.join(root, preview))).digest('hex') : null;
  const screenshot = hasFile('data/preview.json') && core.isScreenshotOnRecord(readJson('data/preview.json'), preview, sha256) ? preview : null;
  const problems = core.authorshipProblems(publicFiles, sources, ours, screenshot, ruling);
  assert.equal(
    problems.length,
    0,
    `\n${problems.join('\n')}\n\nA picture written for the site has no author to name. Take a picture someone made, under an open licence or with ` +
      'permission, and say whose it is; or show no picture there (docs/KIT.md, "say who made each picture").',
  );
});

test('no picture is kept outside public/, but for the files an entry names: the original, copies of its own, the record of a permission', () => {
  const strays = core.strayPictures(repositoryFiles(), sources);
  assert.deepEqual(strays, [], 'a picture file outside public/: who made it, and under which licence? (docs/KIT.md, "say who made each picture")');
});

test("the site's code and its style sheets draw nothing: no inline SVG, no canvas, no shape built in a style sheet", () => {
  const problems = [];
  for (const file of filesUnder('src')) {
    const read = () => readFileSync(path.join(root, file), 'utf8');
    // A drawing in a style sheet that data/sources.json has on record as an ornament a model wrote is
    // that ornament, in a site with its owner's ruling on record. In every other site none is on record.
    if (file.endsWith('.css')) problems.push(...core.drawnOffRecord(read(), core.ornamentsOf(sources, file, ruling)).map((found) => `${file}: ${found}`));
    // What the browser gets. An import script (src/game/*.mjs) runs in Node and is not shipped: it may hold
    // the form of the files it reads, and what it writes is a file of public/, under the rules above.
    else if (/\.(tsx?|jsx?)$/.test(file) && !/\.test\.[a-z]+$/.test(file)) problems.push(...core.drawnInCode(read()).map((line) => `${file}: ${line}`));
  }
  assert.equal(
    problems.length,
    0,
    `\n${problems.join('\n')}\n\nA shape written in the code is a picture with no author to name. Show a file of public/ (an icon may be drawn ` +
      'in the colour of the text), a character of the font, or a word (docs/KIT.md, "say who made each picture").',
  );
});

test('SVG files carry no scripts and load nothing from elsewhere', () => {
  const problems = [];
  // What visitors are sent: the files of public/, and the copies an entry names, which a step of the site ships.
  const shipped = [...publicFiles, ...sources.flatMap((entry) => (Array.isArray(entry.copies) ? entry.copies : [])).filter((file) => typeof file === 'string' && hasFile(file))];
  for (const file of shipped.filter((f) => f.endsWith('.svg'))) {
    const svg = readFileSync(path.join(root, file), 'utf8');
    if (/<script|\son\w+\s*=|javascript:/i.test(svg)) problems.push(`${file}: script content`);
    if (/(href|src)\s*=\s*["']\s*(https?:)?\/\//i.test(svg) || /url\(\s*["']?\s*(https?:)?\/\//i.test(svg)) {
      problems.push(`${file}: loads something from another address`);
    }
  }
  assert.equal(problems.length, 0, `\n${problems.join('\n')}`);
});
