import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  GROUND_TEXTS,
  OPEN_LICENCES,
  atTheDoor,
  authorshipProblems,
  checkSources,
  creditGroups,
  entriesToCheck,
  groundAssets,
  GROUND_DESCRIPTION,
  groundDues,
  groundGroups,
  groundLine,
  isScreenshotOnRecord,
  madeByModel,
  modelAssets,
  modelLine,
  noticeCounts,
  onGround,
  ornamentsOf,
  permissionLine,
  permittedAssets,
  previewProblems,
  readRuling,
  rulingLine,
  shownSources,
  strayPictures,
  withPermission,
  withoutPictures,
  type AssetSource,
} from './sources.ts';

const open: AssetSource = {
  file: 'public/art/harbour.webp',
  kind: 'art',
  title: 'Harbour at dawn',
  author: 'A. Painter',
  source: 'https://example.org/harbour',
  licence: 'CC-BY-4.0',
  licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  credit: '"Harbour at dawn" by A. Painter, CC BY 4.0',
};
const closed: AssetSource = {
  file: 'public/art/box.webp',
  kind: 'art',
  title: 'Box front',
  author: 'B. Drawer',
  source: 'https://example.org/press-kit',
  permission: { by: 'Nobody Games', record: 'docs/permission.md', terms: 'On this site only.' },
  credit: 'Box front © Nobody Games',
};
const files = (...known: string[]) => (file: string) => known.includes(file);
const check = (entry: object, ...known: string[]) => checkSources([entry], files(...known));

test('an open file names a licence of the list, and one shown with permission says who allowed it and where that is written down', () => {
  assert.deepEqual(checkSources([open, closed], files('docs/permission.md')), []);
  assert.deepEqual(check({ ...closed, permission: { by: 'Nobody Games', record: 'https://example.org/fan-content' } }), [], 'written down at an address');
  assert.deepEqual(checkSources({ assets: [] }, files()), ['data/sources.json must hold a list: { "assets": [ … ] }']);
});

test('a file is open or shown with permission: an entry that says both, or neither, is a problem', () => {
  assert.deepEqual(check({ ...closed, licence: 'CC-BY-4.0', licenceUrl: open.licenceUrl }, 'docs/permission.md'), [
    'public/art/box.webp: has a permission and "licence": a file is open or it is shown with permission, not both',
    'public/art/box.webp: has a permission and "licenceUrl": a file is open or it is shown with permission, not both',
  ]);
  const { licence: _licence, licenceUrl: _licenceUrl, ...neither } = open;
  const problems = check(neither);
  assert.equal(problems.length, 2);
  assert.match(problems[0]!, /"licence" is missing \(a file that is not open and is shown with its owner's permission has "permission" in its place; a card's picture that has neither a licence nor a permission has "ground" there, and never a permission that nobody gave: docs\/KIT\.md, "show a picture that has neither a licence nor a permission"\)/);
  // A licence with conditions is not turned into an open one by a word: it is not on the list.
  assert.deepEqual(check({ ...open, licence: 'CC-BY-NC-4.0' }), ['public/art/harbour.webp: licence "CC-BY-NC-4.0" is not on the list of open licences']);
  assert.deepEqual(check({ ...open, licence: 'permission' }), ['public/art/harbour.webp: licence "permission" is not on the list of open licences']);
  assert.ok(!OPEN_LICENCES.some((licence) => /-(SA|NC|ND)\b|GPL/i.test(licence)));
});

test('a permission without its record is a problem: who, where, and a file that is there', () => {
  assert.deepEqual(check({ ...closed, permission: { record: 'docs/permission.md' } }, 'docs/permission.md'), [
    'public/art/box.webp: permission.by is missing: who allowed the site to show the file',
  ]);
  assert.deepEqual(check({ ...closed, permission: { by: 'Nobody Games' } }), [
    'public/art/box.webp: permission.record is missing: where the permission is written down (an https address, or a file of this repository)',
  ]);
  assert.deepEqual(check(closed), ['public/art/box.webp: permission.record: there is no file docs/permission.md in this repository']);
  for (const record of ['http://example.org/yes', 'mailto:someone@example.org', '/letters/yes.pdf', '../letters/yes.md']) {
    assert.deepEqual(check({ ...closed, permission: { by: 'Nobody Games', record } }, record), [
      `public/art/box.webp: permission.record "${record}" must be an https address or the path of a file in this repository`,
    ]);
  }
  assert.deepEqual(check({ ...closed, permission: true }), ['public/art/box.webp: permission must be { by: who allowed it, record: where that is written down }']);
  assert.deepEqual(check({ ...closed, permission: { ...closed.permission, terms: ' ' } }, 'docs/permission.md'), [
    'public/art/box.webp: permission.terms is empty: say what was allowed, or leave it out',
  ]);
  assert.deepEqual(check({ ...closed, permission: { ...closed.permission, licence: 'MIT' } }, 'docs/permission.md'), [
    'public/art/box.webp: permission.licence: a permission has "by", "record" and "terms"',
  ]);
  // Software is used under its licence; there is nothing of it to show.
  const { file: _file, ...software } = { ...closed, kind: 'software' };
  assert.deepEqual(check(software, 'docs/permission.md'), ['Box front: software is used under a licence; a permission is for a file the site shows']);
});

test('the entries that are shown with permission, and the line the tools print for each', () => {
  assert.equal(withPermission(open), false);
  assert.equal(withPermission(closed), true);
  assert.deepEqual(permittedAssets([open, closed, open]), [closed]);
  assert.equal(permissionLine(closed), 'public/art/box.webp: allowed by Nobody Games, written down in docs/permission.md');
});

test('the rest of an entry is checked as it always was', () => {
  assert.deepEqual(check({ ...open, kind: 'video', source: 'ftp://example.org/x', credit: '' }), [
    'public/art/harbour.webp: "credit" is missing',
    'public/art/harbour.webp: unknown kind "video"',
    'public/art/harbour.webp: source must be an https address or "original"',
  ]);
  assert.deepEqual(check({ ...open, licence: 'OFL-1.1' }), ['public/art/harbour.webp: OFL-1.1 asks for the licence text beside the file ("licenceFile")']);
  assert.deepEqual(check({ ...open, licenceUrl: 'http://example.org' }), ['public/art/harbour.webp: licenceUrl must be an https address']);
  const { file: _file, ...noFile } = open;
  assert.deepEqual(check(noFile), ['Harbour at dawn: "file" is missing']);
  assert.deepEqual(check({ ...noFile, kind: 'software', licence: 'MIT' }), []);
});

test('a link-preview screenshot that shows a file with a permission is on record with one itself', () => {
  const picture = 'public/preview.png';
  const preview: AssetSource = { ...open, file: picture, kind: 'site', title: 'Link preview' };
  const box: AssetSource = { ...open, file: 'public/art/box.webp', licence: undefined, licenceUrl: undefined, permission: { by: 'The Publisher', record: 'https://example.org/terms' } };
  const record = { file: picture, sha256: 'abc', shows: ['public/art/harbour.webp', 'public/art/box.webp'] };
  // Everything it shows is open: nothing to say. So with no record at all (a preview made some other way).
  assert.deepEqual(previewProblems({ ...record, shows: ['public/art/harbour.webp'] }, picture, 'abc', [open, preview]), []);
  assert.deepEqual(previewProblems(undefined, picture, 'abc', [open, box, preview]), []);
  // It shows a file that is not open: the picture's own entry has to say that it is not open either.
  assert.match(previewProblems(record, picture, 'abc', [open, box, preview]).join('\n'), /^public\/preview\.png shows public\/art\/box\.webp, which is shown with permission and is not open: .* needs a "permission"/);
  assert.deepEqual(previewProblems(record, picture, 'abc', [open, box, { ...preview, licence: undefined, licenceUrl: undefined, permission: box.permission }]), []);
  // The record is of this picture as it is now, and of what the site still has.
  assert.match(previewProblems(record, picture, 'changed', [open, box, preview]).join('\n'), /is not the picture that data\/preview\.json is the record of: take it again/);
  assert.match(previewProblems(record, 'public/preview.jpg', 'abc', [open, box, preview]).join('\n'), /is the record of public\/preview\.png, and the link-preview picture is public\/preview\.jpg/);
  assert.match(previewProblems(record, null, null, [open, box]).join('\n'), /the config names no link-preview picture/);
  assert.match(previewProblems(record, picture, 'abc', [box, preview]).join('\n'), /shows public\/art\/harbour\.webp, which has no entry in data\/sources\.json any more/);
  for (const broken of [{}, { file: picture }, { file: picture, sha256: 'abc', shows: [1] }, 'a record']) {
    assert.match(previewProblems(broken, picture, 'abc', [preview]).join('\n'), /data\/preview\.json must hold/, JSON.stringify(broken));
  }
  // The screenshot on record: the file the config names, unchanged since the script wrote it.
  assert.equal(isScreenshotOnRecord(record, picture, 'abc'), true);
  assert.equal(isScreenshotOnRecord(record, picture, 'changed'), false);
  assert.equal(isScreenshotOnRecord(record, 'public/other.png', 'abc'), false);
  assert.equal(isScreenshotOnRecord(undefined, picture, 'abc'), false);
  assert.equal(isScreenshotOnRecord(record, null, null), false);
});

test('a picture in public/ is the work of someone the site can name: not the site, not "original", not "drawn for this site"', () => {
  const ours = ['Harbour Search', 'A. Owner', 'cardsearch-kit'];
  const icon: AssetSource = { ...open, file: 'public/icons/coin.svg', kind: 'icon', title: 'Coin', author: 'I. Drew', credit: 'Icon "Coin" made by I. Drew, CC BY 4.0. Recoloured by a script of this repository.' };
  const shown = [open.file!, icon.file!, 'public/fonts/text.woff2', 'public/fonts/OFL.txt'];
  const problems = (change: Partial<AssetSource>, screenshot: string | null = null) => authorshipProblems(shown, [open, { ...icon, ...change }], ours, screenshot).join('\n');
  assert.equal(problems({}), '');
  // The site as the author: under its name, its owner's, the kit's; in any case.
  for (const author of ['Harbour Search', 'harbour search', 'A. Owner', 'cardsearch-kit', 'The makers of Harbour Search']) {
    assert.match(problems({ author }), /^public\/icons\/coin\.svg: the author is this site \(/, author);
  }
  assert.match(problems({ source: 'original' }), /^public\/icons\/coin\.svg: the source is "original": a picture has the address it was taken from$/);
  // A credit line that says so, with the site's name and without it.
  for (const credit of ['A coin, drawn for Harbour Search, CC0', 'Coin icon drawn for cardsearch-kit, CC0', 'Stand-in, made for this site', 'Generated by this project', 'Designed in 2026 for A. Owner']) {
    assert.match(problems({ credit }), /the credit line says the picture was made for this site/, credit);
  }
  // Recoloured by a script of the repository, a picture made for a book, a name that only begins like the kit's: not "made here".
  for (const credit of ['Made by I. Drew for the book of 1842. Public domain.', 'Icon by I. Drew, made for cardsearch-kits of old']) assert.equal(problems({ credit }), '', credit);
  // The rule is about pictures: a font by the site's name would be said elsewhere, a licence text is no picture.
  assert.equal(authorshipProblems(['public/fonts/text.woff2'], [{ file: 'public/fonts/text.woff2', author: 'Harbour Search', source: 'original', credit: 'made for this site' }], ours).join('\n'), '');
  // The screenshot on record is the one picture of the site's own; without the record it is a picture like any other.
  const preview: AssetSource = { ...open, file: 'public/preview.png', kind: 'site', title: 'Link preview', author: 'Harbour Search', source: 'original', credit: 'Screenshot of the front page of this site, made by npm run preview:image.' };
  assert.equal(authorshipProblems(['public/preview.png'], [preview], ours, 'public/preview.png').join('\n'), '');
  assert.match(authorshipProblems(['public/preview.png'], [preview], ours).join('\n'), /the author is this site[^]*the source is "original"/);
});

test('a picture outside public/ is the original an entry names, or a stray', () => {
  const kept = ['public/icons/coin.svg', 'data/icons/set/coin.svg', 'src/assets/logo.png', 'docs/shot.JPG', 'data/cards.json', 'scripts/icons/coin.svg'];
  assert.deepEqual(strayPictures(kept, [{ original: 'data/icons/set/coin.svg' }, {}]), ['src/assets/logo.png', 'docs/shot.JPG', 'scripts/icons/coin.svg']);
  assert.deepEqual(strayPictures(kept, []), ['data/icons/set/coin.svg', 'src/assets/logo.png', 'docs/shot.JPG', 'scripts/icons/coin.svg']);
  // The original is a file of the repository.
  const entry = { ...open, original: 'data/art/harbour.tif' };
  assert.deepEqual(checkSources([entry], (file) => file === 'data/art/harbour.tif'), []);
  assert.match(checkSources([entry], () => false).join('\n'), /"original": there is no file data\/art\/harbour\.tif in this repository/);
  for (const original of ['', 7, 'https://example.org/a.png', '/etc/a.png', '../a.png']) {
    assert.match(checkSources([{ ...open, original }], () => true).join('\n'), /"original" must be the path of a file in this repository/, String(original));
  }
});

test('a picture outside public/ that an entry names as a copy of its own is no stray', () => {
  const kept = ['public/art/harbour.webp', 'data/small/harbour.webp', 'data/small/harbour.avif', 'data/small/quay.webp'];
  const entry = { ...open, copies: ['data/small/harbour.webp', 'data/small/harbour.avif'] };
  assert.deepEqual(strayPictures(kept, [entry]), ['data/small/quay.webp']);
  assert.deepEqual(strayPictures(kept, [{ ...open, original: 'data/small/quay.webp', copies: ['data/small/harbour.webp'] }]), ['data/small/harbour.avif']);
  // Each copy is a file of the repository, and none is a file of public/: that one has its own entry.
  assert.deepEqual(checkSources([entry], (file) => kept.includes(file)), []);
  assert.match(checkSources([entry], (file) => file !== 'data/small/harbour.avif').join('\n'), /^public\/art\/harbour\.webp: "copies": there is no file data\/small\/harbour\.avif in this repository$/);
  assert.match(checkSources([{ ...open, copies: ['public/art/quay.webp'] }], () => true).join('\n'), /"copies": public\/art\/quay\.webp is a file of public\/, which has an entry of its own/);
  for (const copies of ['data/small/harbour.webp', [], [7], [''], ['https://example.org/a.png'], ['/etc/a.png'], ['../a.png']]) {
    assert.match(checkSources([{ ...open, copies }], () => true).join('\n'), /"copies" must be a list of files in this repository/, JSON.stringify(copies));
  }
});

test('a letter kept as a scan is no stray while an entry names it as the record of its permission', () => {
  const kept = ['public/art/box.webp', 'docs/permissions/2026-03-letter.png', 'docs/permissions/2026-03-letter-page-2.png', 'docs/shot.png'];
  const entry = { ...closed, permission: { by: 'the harbour office', record: 'docs/permissions/2026-03-letter.png' } };
  assert.deepEqual(strayPictures(kept, [entry]), ['docs/permissions/2026-03-letter-page-2.png', 'docs/shot.png']);
  assert.deepEqual(strayPictures(kept, [closed, { ...open, permission: null }]), ['docs/permissions/2026-03-letter.png', 'docs/permissions/2026-03-letter-page-2.png', 'docs/shot.png']);
  // The record is a file of the repository, as before.
  assert.deepEqual(checkSources([entry], (file) => kept.includes(file)), []);
});

test('the page gets an entry without the files it keeps outside public/, and with everything else', () => {
  const entry = { ...open, original: 'data/art/harbour.tif', copies: ['data/small/harbour.webp'] };
  const permitted = { ...open, licence: undefined, permission: { by: 'the harbour office', record: 'https://example.org/terms' }, original: 'data/art/quay.tif' };
  assert.deepEqual(shownSources([entry, open, permitted]), [open, open, { ...open, licence: undefined, permission: permitted.permission }]);
  // The entries themselves are left as they are: the checks read them after the build has.
  assert.equal(entry.original, 'data/art/harbour.tif');
  assert.deepEqual(entry.copies, ['data/small/harbour.webp']);
});

test('entries with the same author, licence and credit line are one group, in the place of the first; a permission stands alone', () => {
  const font = (title: string): AssetSource => ({ ...open, kind: 'font', title, file: `public/fonts/${title}.woff2`, licence: 'OFL-1.1', licenceUrl: 'https://openfontlicense.org', licenceFile: 'public/fonts/OFL.txt', credit: 'Text, the Text authors, OFL 1.1' });
  const letter: AssetSource = { ...open, title: 'Letter', licence: undefined, licenceUrl: undefined, permission: { by: 'A. Painter', record: 'https://example.org/letter' } };
  const groups = creditGroups([font('latin'), open, font('latin-ext'), letter, { ...letter, title: 'Second letter' }, { ...font('greek'), licenceFile: 'public/fonts/OFL-greek.txt' }, { ...open, title: 'Harbour at dusk' }]);
  assert.deepEqual(groups.map((group) => group.map((entry) => entry.title)), [['latin', 'latin-ext'], ['Harbour at dawn', 'Harbour at dusk'], ['Letter'], ['Second letter'], ['greek']]);
  assert.deepEqual(creditGroups([]), []);
});

// ---------------------------------------------------------------- pictures made by a model
//
// The rule is none. The one door: the owner of a site has ruled that it shows such pictures, and the
// ruling is on record. Everything below is made up: no picture, no model, no ruling.

const head = { ruling: 'docs/rulings/2026-12-04-pictures.md', by: 'A. Owner', day: '2026-12-04' };
const words = 'Ruling of 2026-12-04, by A. Owner.\n\n"The site shows pictures made by a model on every card. Each is marked as such."\n';
const texts = (known: Readonly<Record<string, string>>) => (file: string) => known[file] ?? null;
const onRecord = readRuling(head, texts({ [head.ruling]: words })).ruling;
const permission = { by: head.by, record: head.ruling, terms: 'Made by a model for this site. Shown here by the owner\'s ruling; not offered for reuse.' };
const generated = {
  file: 'public/art/baker.webp',
  kind: 'art',
  title: 'Baker',
  author: 'Brush 2.1 (a model)',
  source: 'original',
  madeByModel: { model: 'Brush 2.1', weights: { name: 'brush-2.1.safetensors', licence: 'Apache-2.0', licenceUrl: 'https://example.org/brush/LICENSE' }, day: '2026-12-06', prompt: 'a baker with bread', seed: 1234, steps: 40 },
  permission,
  credit: 'Made by an AI model for this site. Not the game\'s art.',
};
const written = { ...generated, file: 'public/forest.svg', kind: 'site', title: 'Forest', author: 'Quill 5', madeByModel: { model: 'Quill 5', day: '2026-12-05', code: true } };
const ornament = { kind: 'site', title: 'The bevel of the bar', author: 'Quill 5', source: 'original', ornament: { styleSheet: 'src/game/theme.css', selectors: ['.bar'] }, madeByModel: written.madeByModel, permission, credit: 'An ornament written as code by an AI model.' };
const ruled = (entry: object, ...known: string[]) => checkSources([entry], files(head.ruling, ...known), onRecord);

test("the owner's ruling is on record when the head names a file that is there, who ruled and the day, and the file names both", () => {
  assert.deepEqual(onRecord, head);
  assert.deepEqual(readRuling(head, texts({ [head.ruling]: words })).problems, []);
  // A site that names no ruling: nothing is wrong, and nothing is on record.
  assert.deepEqual(readRuling(undefined, texts({})), { ruling: null, problems: [] });
  const off = (change: object, known: Readonly<Record<string, string>> = { [head.ruling]: words }) => {
    const read = readRuling({ ...head, ...change }, texts(known));
    assert.equal(read.ruling, null, JSON.stringify(change));
    return read.problems.join('\n');
  };
  // The file: there, and not empty.
  assert.equal(off({}, {}), 'data/sources.json, "modelPictures": "ruling": there is no file docs/rulings/2026-12-04-pictures.md in this repository');
  assert.match(off({}, { [head.ruling]: ' \n' }), /"ruling": docs\/rulings\/2026-12-04-pictures\.md is empty: it holds the owner's words, the day and what the ruling covers$/);
  assert.match(off({ ruling: undefined }), /"ruling" is missing: the file of this repository the ruling is written down in$/);
  for (const ruling of ['https://example.org/ruling', '/srv/ruling.md', '../ruling.md']) assert.match(off({ ruling }, { [ruling]: words }), /must be the path of a file in this repository$/, ruling);
  // Whose it is and of which day, and the file says the same: another document is no ruling.
  assert.match(off({ by: ' ' }), /"by" is missing: who ruled/);
  assert.match(off({ by: 'B. Other' }), /"by": docs\/rulings\/2026-12-04-pictures\.md does not name B\. Other: the ruling says whose it is$/);
  for (const day of [undefined, '4 December 2026', '2026-13-04', '2026-02-30', 20261204]) assert.match(off({ day }), /"day" is missing or no day: the day of the ruling, as YYYY-MM-DD$/, String(day));
  assert.match(off({ day: '2026-12-05' }), /"day": docs\/rulings\/2026-12-04-pictures\.md does not name 2026-12-05: the ruling says its day, written as here$/);
  assert.match(off({ note: 'for now' }), /"note": the head has "ruling", "by" and "day"$/);
  for (const broken of [null, true, 'docs/ruling.md', [head]]) {
    const read = readRuling(broken, texts({ 'docs/ruling.md': words }));
    assert.equal(read.ruling, null);
    assert.match(read.problems.join('\n'), /"modelPictures": must be \{ "ruling": /, JSON.stringify(broken));
  }
  // The record names who ruled and the day by itself, and so does a copy of it: data is no ruling.
  const itself = JSON.stringify({ modelPictures: { ...head, ruling: 'data/sources.json' }, assets: [] });
  for (const ruling of ['data/sources.json', './data/sources.json', 'docs/rulings/copy.md']) {
    assert.match(off({ ruling }, { [ruling]: itself }), /holds data, not a ruling: the ruling is a text of its own, in the owner's words \(this record cannot be its own ruling\)$/, ruling);
  }
  // Neither is a file of the kit, which is the same in every site: the guide's examples name an owner and a day.
  for (const ruling of ['docs/KIT.md', './docs/KIT.md', 'docs//KIT.md', 'docs/./KIT.md', './docs/.//KIT.md']) {
    const read = readRuling({ ...head, ruling }, texts({ [ruling]: words }), ['docs/KIT.md', 'README.md']);
    assert.equal(read.ruling, null, ruling);
    assert.match(read.problems.join('\n'), /is a file of the kit, the same in every site: the ruling is a file of this site's own$/, ruling);
  }
  assert.deepEqual(readRuling(head, texts({ [head.ruling]: words }), ['docs/KIT.md']), { ruling: head, problems: [] });
  assert.equal(rulingLine(head), 'the ruling of A. Owner of 2026-12-04, written down in docs/rulings/2026-12-04-pictures.md');
});

test('a picture made by a model says so in a field of its own: the model, the day, the prompt and the seed or that it was written as code', () => {
  assert.deepEqual(ruled(generated), []);
  assert.deepEqual(ruled(written), []);
  assert.deepEqual(ruled({ ...generated, madeByModel: { model: 'Brush 2.1', day: '2026-12-06', prompt: 'a baker', seed: '0x4d2' } }), [], 'no weights to name, a seed written as text');
  const made = (change: object) => ruled({ ...generated, madeByModel: { ...generated.madeByModel, ...change } }).join('\n');
  assert.equal(made({ model: undefined }), 'public/art/baker.webp: madeByModel.model is missing: the model that made the picture, by its name and version');
  for (const day of [undefined, 'yesterday', '2026-12-32']) assert.equal(made({ day }), 'public/art/baker.webp: madeByModel.day is missing or no day: the day the picture was made, as YYYY-MM-DD', String(day));
  assert.match(made({ prompt: undefined }), /^public\/art\/baker\.webp: madeByModel\.prompt is missing: the prompt of a generated picture/);
  assert.equal(made({ seed: undefined }), 'public/art/baker.webp: madeByModel.seed is missing: the seed of a generated picture');
  assert.match(made({ prompt: undefined, seed: undefined }), /prompt is missing[^]*seed is missing/);
  assert.match(made({ code: true }), /madeByModel has "code" and a prompt or a seed: a picture is generated, or a model wrote it as code$/);
  assert.match(made({ code: 'svg' }), /madeByModel\.code is true for a picture a model wrote as code/);
  assert.match(made({ weights: { name: 'brush-2.1.safetensors' } }), /madeByModel\.weights\.licence is missing: the licence the weights came under$/);
  assert.match(made({ weights: { licence: 'Apache-2.0' } }), /madeByModel\.weights\.name is missing/);
  assert.match(made({ weights: 'brush-2.1' }), /madeByModel\.weights must be \{ name, licence \}/);
  assert.match(made({ weights: { name: 'w', licence: 'Apache-2.0', licenceUrl: 'http://example.org' } }), /madeByModel\.weights\.licenceUrl must be an https address/);
  for (const broken of [true, 'Brush 2.1', null, ['Brush 2.1']]) assert.match(ruled({ ...generated, madeByModel: broken }).join('\n'), /^public\/art\/baker\.webp: madeByModel must be \{ model, day \}/, JSON.stringify(broken));
  // It was made for the site, and the record names the model where an author would stand.
  assert.equal(ruled({ ...generated, source: 'https://example.org/baker' }).join('\n'), 'public/art/baker.webp: a picture made by a model has the source "original": it was made for this site and taken from nowhere');
  assert.equal(ruled({ ...generated, author: 'A. Painter' }).join('\n'), 'public/art/baker.webp: the author of a picture made by a model names the model (Brush 2.1), and is "A. Painter"');
  // The door is for pictures.
  assert.match(ruled({ ...generated, kind: 'font' }).join('\n'), /madeByModel is for a picture \(art, icon, site\), and the kind is "font"/);
});

test("a picture made by a model is not open: it names no licence, and its permission is the owner's ruling", () => {
  const { permission: _permission, ...bare } = generated;
  // An open licence in place of the permission, and beside it.
  assert.deepEqual(ruled({ ...bare, licence: 'CC0-1.0', licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/' }), [
    'public/art/baker.webp: names the licence "CC0-1.0": a picture made by a model is not offered under an open licence',
    "public/art/baker.webp: has no \"permission\": a picture made by a model names the owner's ruling as its permission (by: who ruled, record: the file of the ruling, terms: what the ruling allows)",
  ]);
  assert.deepEqual(ruled({ ...generated, licence: 'CC0-1.0' }), ['public/art/baker.webp: names the licence "CC0-1.0": a picture made by a model is not offered under an open licence']);
  assert.match(ruled(bare).join('\n'), /^public\/art\/baker\.webp: has no "permission": a picture made by a model names the owner's ruling as its permission/);
  // Another record, or someone else's word, is not the ruling.
  assert.deepEqual(ruled({ ...generated, permission: { ...permission, record: 'docs/letter.md' } }, 'docs/letter.md'), [
    'public/art/baker.webp: permission.record is "docs/letter.md", and the ruling is written down in docs/rulings/2026-12-04-pictures.md: the permission of a picture made by a model is the owner\'s ruling',
  ]);
  assert.deepEqual(ruled({ ...generated, permission: { ...permission, by: 'Nobody Games' } }), [
    'public/art/baker.webp: permission.by is "Nobody Games", and the ruling is A. Owner\'s: the permission of a picture made by a model is the owner\'s ruling',
  ]);
  // The permission is checked as every permission is.
  assert.match(ruled({ ...generated, permission: { ...permission, terms: '' } }).join('\n'), /permission\.terms is empty/);
  // A link-preview screenshot that shows such a picture is not open either: its entry names a permission, and the ruling serves.
  const shot = { file: 'public/preview.png', kind: 'site' as const, title: 'Preview', author: 'A browser', source: 'original', credit: 'A screenshot of the site.' };
  const taken = { file: shot.file, sha256: 'abc', shows: [generated.file] };
  const made = generated as unknown as AssetSource;
  const cc0 = { licence: 'CC0-1.0', licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/' };
  assert.match(previewProblems(taken, shot.file, 'abc', [made, { ...shot, ...cc0 }]).join('\n'), /^public\/preview\.png shows public\/art\/baker\.webp, which is shown with permission and is not open: .* needs a "permission"/);
  assert.deepEqual(previewProblems(taken, shot.file, 'abc', [made, { ...shot, permission }]), []);
  assert.deepEqual(checkSources([generated, { ...shot, permission }], files(head.ruling), onRecord), []);
  // The screenshot is no picture made by a model: it counts with the files shown with permission.
  assert.deepEqual(noticeCounts([generated, { ...shot, permission }]), { permitted: 1, model: 1 });
});

test('without a ruling on record no entry may say that a model made it, and every picture is held as it always was', () => {
  const said = 'says that a model made it ("madeByModel"), and no ruling of the site\'s owner is on record ("modelPictures" in the head of data/sources.json): a site shows such a picture on its owner\'s ruling only';
  // No ruling named, and a ruling named whose file is not there: the entry is the problem either way.
  assert.deepEqual(checkSources([generated], files(head.ruling)), [`public/art/baker.webp: ${said}`]);
  assert.deepEqual(checkSources([generated], files(head.ruling), readRuling(head, texts({})).ruling), [`public/art/baker.webp: ${said}`]);
  assert.deepEqual(checkSources([ornament], files(head.ruling, 'src/game/theme.css')), [`The bevel of the bar: ${said}`]);
  // Who made the pictures: with the ruling the marked picture is held by the rules above, and without it by the rule for every picture.
  const ours = ['Harbour Search', 'A. Owner', 'cardsearch-kit'];
  const shown = [open.file!, generated.file];
  const entries = [open, generated] as AssetSource[];
  assert.deepEqual(authorshipProblems(shown, entries, ours, null, onRecord), []);
  assert.deepEqual(authorshipProblems(shown, entries, ours), [
    'public/art/baker.webp: the source is "original": a picture has the address it was taken from',
    'public/art/baker.webp: the credit line says the picture was made for this site ("Made by an AI model for this site. Not the game\'s art.")',
  ]);
  assert.deepEqual(authorshipProblems(shown, entries, ours, null, null), authorshipProblems(shown, entries, ours));
  // The site is no author with the ruling either: the record names the model.
  assert.match(authorshipProblems(shown, [open, { ...generated, author: 'A. Owner with Brush 2.1' }] as AssetSource[], ours, null, onRecord).join('\n'), /^public\/art\/baker\.webp: the author is this site \(A\. Owner with Brush 2\.1\)/);
  // A picture that does not say so is held as before, ruling or not: "original" and "made for this site" are what the rule refuses.
  const unmarked = { ...open, source: 'original', credit: 'Drawn for this site.' };
  assert.equal(authorshipProblems([open.file!], [unmarked], ours, null, onRecord).length, 2);
  assert.deepEqual(authorshipProblems([open.file!], [unmarked], ours, null, onRecord), authorshipProblems([open.file!], [unmarked], ours));
});

test('an ornament of a style sheet is an entry without a file, on record as written by a model', () => {
  assert.deepEqual(ruled(ornament, 'src/game/theme.css'), []);
  const off = (change: object, ...known: string[]) => ruled({ ...ornament, ...change }, 'src/game/theme.css', ...known).join('\n');
  assert.equal(off({ madeByModel: undefined }), 'The bevel of the bar: an ornament of a style sheet is on record as written by a model: "madeByModel" with "code": true');
  assert.match(off({ madeByModel: generated.madeByModel, author: generated.author }), /an ornament of a style sheet is on record as written by a model: "madeByModel" with "code": true$/);
  assert.equal(off({ file: 'public/bar.svg' }, 'public/bar.svg'), 'public/bar.svg: has an ornament and "file": an ornament is a drawing in a style sheet and has no file');
  assert.equal(ruled(ornament).join('\n'), 'The bevel of the bar: ornament.styleSheet: there is no file src/game/theme.css in this repository');
  for (const styleSheet of [undefined, 'theme.css', 'src/game/CardFace.tsx', '/src/game/theme.css', 'src/../theme.css', 'https://example.org/src/theme.css']) {
    assert.match(off({ ornament: { ...ornament.ornament, styleSheet } }, String(styleSheet)), /^The bevel of the bar: ornament must be \{ styleSheet: a style sheet in src\//, String(styleSheet));
  }
  for (const selectors of [undefined, [], '.bar', ['.bar', ''], [7]]) assert.match(off({ ornament: { ...ornament.ornament, selectors } }), /ornament\.selectors must be a list of selectors/, JSON.stringify(selectors));
  assert.match(off({ ornament: { ...ornament.ornament, note: 'x' } }), /ornament\.note: an ornament has "styleSheet" and "selectors"$/);
  assert.match(off({ ornament: '.bar' }), /^The bevel of the bar: ornament must be \{ styleSheet/);
  // An entry that is no ornament and no software still needs its file.
  const { ornament: _ornament, ...noFile } = ornament;
  assert.deepEqual(ruled(noFile), ['The bevel of the bar: "file" is missing']);
  // What an ornament names in an author's place is not the site either, though it is no file of public/.
  const ours = ['Nimbus Yard Search', 'A. Owner'];
  assert.deepEqual(authorshipProblems([], [ornament] as unknown as AssetSource[], ours, null, onRecord), []);
  assert.deepEqual(authorshipProblems([], [{ ...ornament, author: 'Nimbus Yard Search and Quill 5' }] as unknown as AssetSource[], ours, null, onRecord), [
    "The bevel of the bar: the author is this site (Nimbus Yard Search and Quill 5): an ornament names the model that wrote it in the author's place",
  ]);
  // The ornaments on record for a style sheet, with the ruling; none without it, and none of another style sheet.
  const entries = [open, generated, ornament, { ...ornament, title: 'The banner', ornament: { styleSheet: 'src/game/other.css', selectors: ['.banner'] } }] as unknown as AssetSource[];
  assert.deepEqual(ornamentsOf(entries, 'src/game/theme.css', onRecord), [{ title: 'The bevel of the bar', selectors: ['.bar'] }]);
  assert.deepEqual(ornamentsOf(entries, 'src/game/theme.css', null), []);
  assert.deepEqual(ornamentsOf(entries, 'src/kit/styles/kit.css', onRecord), []);
});

test('a field "madeByModel" that holds no record is a problem, and gets the entry nothing that a picture made by a model gets', () => {
  for (const value of [null, true, false, 0, '', 'Brush 2.1', []]) {
    const entry = { ...generated, madeByModel: value } as unknown as AssetSource;
    const said = JSON.stringify(value);
    assert.equal(madeByModel(entry), false, said);
    // The check names it, with a ruling and without.
    assert.match(ruled(entry).join('\n'), /madeByModel must be \{ model, day \}/, said);
    assert.match(checkSources([entry], files(head.ruling)).join('\n'), /no ruling of the site's owner is on record/, said);
    // It is held as any picture: "original" is no address, also with the ruling on record.
    assert.ok(authorshipProblems([entry.file!], [entry], [], null, onRecord).includes('public/art/baker.webp: the source is "original": a picture has the address it was taken from'), said);
    assert.deepEqual(authorshipProblems([entry.file!], [generated as unknown as AssetSource], [], null, onRecord), [], said);
    // And every list reads it the same way: a file shown with permission, not a picture made by a model.
    assert.deepEqual(noticeCounts([entry]), { permitted: 1, model: 0 }, said);
    assert.deepEqual(modelAssets([entry]), [], said);
    assert.deepEqual(ornamentsOf([{ ...ornament, madeByModel: value }] as unknown as AssetSource[], 'src/game/theme.css', onRecord), [], said);
  }
  assert.equal(madeByModel(generated), true);
  assert.equal(madeByModel({}), false);
});

test('the build and the check read every entry at the door, also one that names an open licence', () => {
  // The tools read the entries that are not open. An entry with a field of the door and an open licence
  // is in no list of those, and has to be read all the same: a field that holds no record, an ornament alone.
  const cc0 = { licence: 'CC0-1.0', licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/' };
  const unsaid = { ...open, file: 'public/art/unsaid.webp', madeByModel: true } as unknown as AssetSource;
  const { permission: _permission, madeByModel: _made, ...bare } = ornament;
  const alone = { ...bare, ...cc0 } as unknown as AssetSource;
  const record = [open, unsaid, closed, alone, generated] as unknown as AssetSource[];
  assert.deepEqual([open, unsaid, closed, alone, generated].map((entry) => atTheDoor(entry as unknown as AssetSource)), [false, true, false, true, true]);
  assert.deepEqual(entriesToCheck(record), [unsaid, closed, alone, generated]);
  // Without a ruling each of the three at the door is a problem; the open file and the permission are not.
  const known = files('public/art/unsaid.webp', 'docs/permission.md', 'src/game/theme.css', head.ruling);
  const found = checkSources(entriesToCheck(record), known);
  const problems = found.join('\n');
  assert.match(problems, /^public\/art\/unsaid\.webp: says that a model made it \("madeByModel"\), and no ruling/m);
  assert.match(problems, /^public\/art\/unsaid\.webp: madeByModel must be \{ model, day \}/m);
  assert.match(problems, /^The bevel of the bar: an ornament of a style sheet is on record as written by a model/m);
  assert.match(problems, /^public\/art\/baker\.webp: says that a model made it/m);
  assert.deepEqual([...new Set(found.map((problem) => problem.split(': ')[0]))], ['public/art/unsaid.webp', 'The bevel of the bar', 'public/art/baker.webp']);
  // A record without either field: what the tools read is what they always read.
  assert.deepEqual(entriesToCheck([open, closed]), permittedAssets([open, closed]));
});

test('what the tools and the notice count as made by a model, and the line for each', () => {
  const entries = [open, closed, generated, written, ornament] as unknown as AssetSource[];
  assert.deepEqual(modelAssets(entries).map((entry) => entry.title), ['Baker', 'Forest', 'The bevel of the bar']);
  assert.equal(madeByModel(open), false);
  // A picture made by a model has a permission, and is counted as what it is: the notice has a sentence for each.
  assert.deepEqual(permittedAssets(entries).length, 4);
  assert.deepEqual(noticeCounts(entries), { permitted: 1, model: 3 });
  assert.deepEqual(noticeCounts([open]), { permitted: 0, model: 0 });
  assert.equal(modelLine(generated as unknown as AssetSource), 'public/art/baker.webp: generated by Brush 2.1');
  assert.equal(modelLine(written as unknown as AssetSource), 'public/forest.svg: written as code by Quill 5');
  assert.equal(modelLine(ornament as unknown as AssetSource), 'The bevel of the bar (an ornament of src/game/theme.css): written as code by Quill 5');
});

test('the page gets no more of how a model made a picture than its name and whether it wrote code', () => {
  assert.deepEqual(shownSources([generated, written, ornament, open]), [
    { ...generated, madeByModel: { model: 'Brush 2.1' } },
    { ...written, madeByModel: { model: 'Quill 5', code: true } },
    { kind: 'site', title: 'The bevel of the bar', author: 'Quill 5', source: 'original', madeByModel: { model: 'Quill 5', code: true }, permission, credit: ornament.credit },
    open,
  ]);
  assert.equal(generated.madeByModel.prompt, 'a baker with bread', 'the entries themselves are left as they are');
});

test('the pictures a model made the same way, with one line and on one ruling, are one group', () => {
  const picture = (title: string, change: object = {}) => ({ ...generated, title, file: `public/art/${title}.webp`, ...change }) as unknown as AssetSource;
  const groups = creditGroups([
    picture('baker'),
    picture('miller', { madeByModel: { ...generated.madeByModel, prompt: 'a miller', seed: 7, day: '2026-12-07' } }),
    written as unknown as AssetSource,
    picture('inn', { credit: 'Another line.' }),
    picture('farm', { madeByModel: { ...generated.madeByModel, model: 'Brush 3' } }),
    picture('mill'),
  ]);
  assert.deepEqual(groups.map((group) => group.map((entry) => entry.title)), [['baker', 'miller', 'mill'], ['Forest'], ['inn'], ['farm']]);
});

// ---------------------------------------------------------------- a file on a ground
//
// The third form of an entry: nobody gave a licence for the file and nobody permitted the site to show
// it, and the site shows it on a ground of its own. The entry says so in the place of both.

const grounded: AssetSource & { readonly file: string; readonly ground: { readonly words: string; readonly owner: string } } = {
  file: 'public/art/quay.webp',
  kind: 'art',
  title: 'Quay at night',
  author: 'C. Inker',
  source: 'https://example.org/cards/quay',
  ground: { words: 'Shown by the decision of the owner of this site; taken down the same day if Nobody Games asks.', owner: 'Nobody Games' },
  credit: 'Art: C. Inker / Nobody Games.',
};

test('an entry names an open licence, or a permission, or a ground: the third is for a file that has neither', () => {
  assert.deepEqual(checkSources([open, closed, grounded], files('docs/permission.md')), []);
  // Whose the file is may be left out where it is its author's.
  assert.deepEqual(check({ ...grounded, ground: { words: grounded.ground.words } }), []);
  // The record may hold more than the two things a visitor is told, in the ground and beside it.
  assert.deepEqual(check({ ...grounded, ground: { ...grounded.ground, decided: '2026-12-05' }, madeFrom: { done: 'Cut to the picture area.' }, original: 'data/art/quay.jpg' }, 'data/art/quay.jpg'), []);
});

test('a ground stands in the place of a licence and of a permission: an entry with a ground names neither', () => {
  const oneOfThree = (key: string) => `public/art/quay.webp: has a ground and "${key}": an entry names an open licence, or a permission, or the ground the file is shown on without either: one of the three`;
  assert.deepEqual(check({ ...grounded, licence: 'CC-BY-4.0', licenceUrl: open.licenceUrl }), [oneOfThree('licence'), oneOfThree('licenceUrl')]);
  assert.deepEqual(check({ ...grounded, licenceFile: 'public/art/LICENCE.txt' }), [oneOfThree('licenceFile')]);
  // Not even a permission that is on record whole: the file is under the one heading or the other.
  assert.deepEqual(check({ ...grounded, permission: closed.permission }, 'docs/permission.md'), [oneOfThree('permission')]);
  // What a model made is shown on the owner's ruling, with or without that ruling on record.
  for (const [key, value] of [
    ['madeByModel', generated.madeByModel],
    ['ornament', ornament.ornament],
  ] as const) {
    const problems = ruled({ ...grounded, [key]: value }, 'src/game/theme.css');
    assert.ok(problems.includes(`public/art/quay.webp: has a ground and "${key}": a ground is for a file the site took from somewhere; what a model made is shown on the owner's ruling`), `${key}\n${problems.join('\n')}`);
  }
  // And an entry with none of the three is told of both ways on, each with what has to be the case for it:
  // a permission is for a file someone allowed, and this message is where the wrong form would be picked.
  const { ground: _ground, ...none } = grounded;
  assert.match(check(none).join('\n'), /"licence" is missing \(a file that is not open and is shown with its owner's permission has "permission" in its place; a card's picture that has neither a licence nor a permission has "ground" there, and never a permission that nobody gave: docs\/KIT\.md, "show a picture that has neither a licence nor a permission"\)/);
});

test('a ground is a record with the words the site shows the file on, and whose the file is where it names someone', () => {
  for (const wrong of [true, null, 'Shown by the decision of the owner.', [grounded.ground], 7]) {
    assert.deepEqual(
      check({ ...grounded, ground: wrong }),
      ['public/art/quay.webp: ground must be { words: on what ground the site shows the file, in a plain sentence of its own, owner: whose the file is where that is not its author }'],
      JSON.stringify(wrong),
    );
  }
  for (const ground of [{ owner: 'Nobody Games' }, { words: ' ', owner: 'Nobody Games' }, { words: 7 }]) {
    assert.deepEqual(check({ ...grounded, ground }), ["public/art/quay.webp: ground.words is missing: on what ground the site shows the file, in a plain sentence of the site's own"], JSON.stringify(ground));
  }
  assert.deepEqual(check({ ...grounded, ground: { ...grounded.ground, owner: '' } }), ['public/art/quay.webp: ground.owner is empty: whose the file is, where that is someone else than its author; or leave it out']);
});

test("a ground is for a card's picture that the site took from somewhere: a file of public/art/, an author, an address, no copy kept elsewhere", () => {
  assert.deepEqual(check({ ...grounded, file: 'public/icons/quay.svg', kind: 'icon' }), [
    'public/icons/quay.svg: a ground is for a card\'s picture (kind "art"), and the kind is "icon": only there is the site whole without the file',
  ]);
  assert.deepEqual(check({ ...grounded, file: 'public/quay.webp' }), ['public/quay.webp: a file on a ground is a file of public/art/: the switch that takes such files off the site reaches no other folder']);
  assert.deepEqual(check({ ...grounded, source: 'original' }), ['public/art/quay.webp: the source is "original": a file on a ground is someone else\'s work, and its entry has the address it was taken from']);
  assert.deepEqual(check({ ...grounded, copies: ['data/small/quay.webp'] }, 'data/small/quay.webp'), [
    'public/art/quay.webp: has a ground and "copies": the switch that takes such files off the site reaches the files of public/art/ and no copy kept elsewhere; give each size an entry of its own there',
  ]);
  // The rest of the entry is asked as of every entry.
  const { author: _author, credit: _credit, ...bare } = grounded;
  assert.deepEqual(check({ ...bare, source: 'ftp://example.org/quay' }), [
    'public/art/quay.webp: "author" is missing',
    'public/art/quay.webp: "credit" is missing',
    'public/art/quay.webp: source must be an https address or "original"',
  ]);
  // Who made it is not the site, as for every picture.
  assert.deepEqual(authorshipProblems([grounded.file], [grounded], ['Harbour Search', 'A. Owner', 'cardsearch-kit']), []);
  assert.deepEqual(authorshipProblems([grounded.file], [{ ...grounded, author: 'A. Owner' }], ['Harbour Search', 'A. Owner', 'cardsearch-kit']), [
    'public/art/quay.webp: the author is this site (A. Owner): a picture in public/ is the work of someone the site can name',
  ]);
});

test('the files on a ground, the line the tools print for each, and what they are not counted as', () => {
  assert.equal(onGround(open), false);
  assert.equal(onGround(closed), false);
  assert.equal(onGround(grounded), true);
  assert.deepEqual(groundAssets([open, grounded, closed]), [grounded]);
  assert.equal(groundLine(grounded), 'public/art/quay.webp: by C. Inker, the property of Nobody Games');
  assert.equal(groundLine({ ...grounded, ground: { words: grounded.ground.words } }), 'public/art/quay.webp: by C. Inker');
  // A field of the name that holds no record is no ground, and the build and the check read the entry all the same.
  for (const wrong of [true, null, 'words', []]) {
    assert.equal(onGround({ ground: wrong }), false, JSON.stringify(wrong));
    assert.deepEqual(entriesToCheck([open, { ...grounded, ground: wrong }]).length, 1, JSON.stringify(wrong));
  }
  assert.deepEqual(entriesToCheck([open, grounded]), [grounded]);
  // Nobody permitted it and no model made it: the notice of every page counts it as neither.
  assert.equal(withPermission(grounded), false);
  assert.deepEqual(permittedAssets([grounded]), []);
  assert.deepEqual(modelAssets([grounded]), []);
  assert.deepEqual(noticeCounts([open, grounded]), { permitted: 0, model: 0 });
});

test('a site with a file on a ground owes the switch in the build file, and the two texts and the description of the credits page in its own words', () => {
  const own = {
    en: { 'credits.ground.title': 'Pictures of the game', 'credits.ground.intro': 'No licence was given for these pictures.', 'credits.description': 'Where the pictures and fonts of this site come from.' },
  };
  const site = { ground: { show: true }, languages: ['en'], texts: own };
  assert.deepEqual(groundDues([open, grounded], site), []);
  assert.deepEqual(groundDues([open, grounded], { ...site, ground: { show: false } }), [], 'switched off, it owes the same');
  // A site without such a file owes nothing, and is asked nothing.
  assert.deepEqual(groundDues([open, closed], { languages: ['en'], texts: { en: {} } }), []);
  assert.deepEqual(groundDues([grounded], { languages: ['en'], texts: own }), [
    'src/game/build.ts names no switch for the files that stand on a ground: a site that shows such a file says there how it is taken off ' +
      '("ground: { show: true }" shows them; "show: false" takes every one of them off the site in one step)',
  ]);
  assert.deepEqual(groundDues([grounded], { ...site, texts: { en: { 'credits.ground.title': ' ' } } }), [
    'texts.en: "credits.ground.title" is missing: the heading of the files on a ground on the credits page, in the site\'s own words (the kit has none for it)',
    'texts.en: "credits.ground.intro" is missing: the sentence under that heading, in the site\'s own words (the kit has none for it)',
    'texts.en: "credits.description" is missing: what a search engine and a link preview say of the credits page, in the site\'s own words ' +
      '(the kit\'s sentence says "with their authors and licences", and a file on a ground has no licence)',
  ]);
  // The description alone: the kit has a sentence for it, and that sentence speaks of licences. It does
  // not stand in. The built pages are in the first language, so no other language is asked for one.
  const { 'credits.description': _description, ...twoTexts } = own.en;
  assert.deepEqual(groundDues([grounded], { ...site, texts: { en: twoTexts } }), [
    'texts.en: "credits.description" is missing: what a search engine and a link preview say of the credits page, in the site\'s own words ' +
      '(the kit\'s sentence says "with their authors and licences", and a file on a ground has no licence)',
  ]);
  assert.deepEqual(groundDues([grounded], { ...site, languages: ['en', 'de'], texts: { ...own, de: { 'credits.description': '' } } }), []);
  assert.equal(GROUND_DESCRIPTION, 'credits.description');
  // Another language may leave a text out (the first language's is shown) and may not empty it.
  assert.deepEqual(groundDues([grounded], { ...site, languages: ['en', 'de', 'fr'], texts: { ...own, de: {}, fr: { 'credits.ground.intro': '' } } }), [
    'texts.fr: "credits.ground.intro" is empty: the sentence under that heading; leave it out and the first language\'s is shown',
  ]);
  // The names of the two texts, as the page asks for them.
  assert.deepEqual(GROUND_TEXTS, { title: 'credits.ground.title', intro: 'credits.ground.intro' });
  // An entry whose field holds no record owes them too: it is at the door.
  assert.equal(groundDues([{ ...grounded, ground: true }], { languages: ['en'], texts: own }).length, 1);
});

test("a file on a ground is a card's picture and nothing else: the config names none as the site's icon or as its link-preview picture", () => {
  // Both go out where the switch does not reach: the icon with every page (and into the list the
  // service worker saves on its first visit), the link-preview picture with every link to the site.
  // With the switch off the build would take the file out and every page would still ask for it.
  const own = {
    en: { 'credits.ground.title': 'Pictures of the game', 'credits.ground.intro': 'No licence was given for these pictures.', 'credits.description': 'Where the pictures and fonts of this site come from.' },
  };
  const game = (site: object, show = true) => ({ ground: { show }, languages: ['en'], texts: own, site });
  const icon =
    'site.icon is "art/quay.webp", a file that stands on a ground: it would be the icon of every page, with no credit line and no ground beside it, ' +
    "and the switch that takes such files off the site reaches a card's picture and nothing else. Name another picture, or none";
  const preview =
    'site.previewImage is "art/quay.webp", a file that stands on a ground: it would be the picture of every link to the site, with no credit line and no ground beside it, ' +
    "and the switch that takes such files off the site reaches a card's picture and nothing else. Name another picture, or none";
  assert.deepEqual(groundDues([open, grounded], game({ icon: 'art/quay.webp' })), [icon]);
  assert.deepEqual(groundDues([open, grounded], game({ previewImage: 'art/quay.webp' })), [preview]);
  assert.deepEqual(groundDues([open, grounded], game({ icon: 'art/quay.webp', previewImage: 'art/quay.webp' })), [icon, preview]);
  // Shown or switched off: the day the switch goes off is the day it would matter.
  assert.deepEqual(groundDues([open, grounded], game({ icon: 'art/quay.webp' }, false)), [icon]);
  // The same file under another spelling of its name.
  assert.equal(groundDues([grounded], game({ icon: './art/quay.webp' })).length, 1);
  assert.equal(groundDues([grounded], game({ previewImage: 'art//quay.webp' })).length, 1);
  // Any other picture may be either, also one of public/art/ that is open; and a site may have neither.
  assert.deepEqual(groundDues([open, grounded], game({ icon: 'favicon.svg', previewImage: 'preview.png' })), []);
  assert.deepEqual(groundDues([{ ...open, file: 'public/art/open.webp' }, grounded], game({ icon: 'art/open.webp', previewImage: 'art/open.webp' })), []);
  assert.deepEqual(groundDues([open, grounded], game({ icon: false })), []);
  assert.deepEqual(groundDues([open, grounded], game({})), []);
  // A site without a file on a ground is asked nothing about its icon.
  assert.deepEqual(groundDues([{ ...open, file: 'public/art/quay.webp' }], game({ icon: 'art/quay.webp' })), []);
});

test('the page gets no more of a ground than its words and whose the file is, and no such entry at all while the switch is off', () => {
  const more = { ...grounded, ground: { ...grounded.ground, decided: '2026-12-05', done: 'Cut to the picture area.' }, original: 'data/art/quay.jpg' };
  assert.deepEqual(shownSources([open, more]), [open, grounded]);
  assert.deepEqual(shownSources([{ ...grounded, ground: { words: 'Shown by the owner.', decided: '2026-12-05' } }])[0]!.ground, { words: 'Shown by the owner.' });
  assert.deepEqual(shownSources([open, more], true), [open, grounded]);
  assert.deepEqual(shownSources([open, more, closed], false), [open, closed]);
});

test('while the switch is off a card whose picture stands on a ground is a card without a picture, and every other card is as it was', () => {
  const quay = { id: 'q-1', name: 'Quay', picture: 'quay.webp', back: 'harbour.webp' };
  const harbour = { id: 'q-2', name: 'Harbour', picture: 'harbour.webp' };
  const bare = { id: 'q-3', name: 'Bare' };
  const cards = withoutPictures([quay, harbour, bare], ['picture', 'back'], [open, grounded]);
  assert.deepEqual(cards, [{ id: 'q-1', name: 'Quay', back: 'harbour.webp' }, harbour, bare]);
  assert.equal(cards[1], harbour, 'handed on as it is');
  assert.equal('picture' in cards[0]!, false, 'left out, not set to nothing: a field that may be left out is never null');
  // A field that is no picture is not read, whatever it holds.
  assert.deepEqual(withoutPictures([{ id: 'q-4', name: 'quay.webp' }], ['picture'], [grounded]), [{ id: 'q-4', name: 'quay.webp' }]);
  assert.deepEqual(withoutPictures([quay], ['picture', 'back'], [open, closed]), [quay], 'no file on a ground');
});

test('the files on a ground that share author, owner, credit line and ground are one group, so that the ground is read once', () => {
  const small = { ...grounded, file: 'public/art/quay-280.webp', title: 'Quay at night, 280 px' };
  const other = { ...grounded, file: 'public/art/mole.webp', title: 'Mole', author: 'D. Etcher', credit: 'Art: D. Etcher / Nobody Games.' };
  const elsewhere = { ...grounded, file: 'public/art/pier.webp', title: 'Pier', ground: { ...grounded.ground, owner: 'Somebody Else' } };
  const worded = { ...grounded, file: 'public/art/buoy.webp', title: 'Buoy', ground: { ...grounded.ground, words: 'Shown until someone asks.' } };
  assert.deepEqual(groundGroups([grounded, other, small, elsewhere, worded]), [[grounded, small], [other], [elsewhere], [worded]]);
  assert.deepEqual(groundGroups([]), []);
});

test('a link-preview screenshot on record that shows a file on a ground is a problem: the switch does not reach a picture of the page', () => {
  const picture = 'public/preview.png';
  const preview: AssetSource = { ...open, file: picture, kind: 'site', title: 'Link preview' };
  const record = { file: picture, sha256: 'abc', shows: ['public/art/harbour.webp', 'public/art/quay.webp'] };
  assert.deepEqual(previewProblems(record, picture, 'abc', [open, grounded, preview]), [
    'public/preview.png shows public/art/quay.webp, which stands on a ground: the switch that takes such files off the site does not reach a picture of the page. ' +
      'Take the picture from a build with those files off ("ground: { show: false }" in src/game/build.ts), or of a page that shows none',
  ]);
  // No entry of the picture's own makes it right: not a permission, which nobody gave.
  assert.equal(previewProblems(record, picture, 'abc', [open, grounded, { ...preview, licence: undefined, licenceUrl: undefined, permission: closed.permission }]).length, 1);
  assert.deepEqual(previewProblems({ ...record, shows: ['public/art/harbour.webp'] }, picture, 'abc', [open, grounded, preview]), []);
});
