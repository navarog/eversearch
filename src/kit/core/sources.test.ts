import assert from 'node:assert/strict';
import { test } from 'node:test';
import { OPEN_LICENCES, checkSources, permissionLine, permittedAssets, withPermission, type AssetSource } from './sources.ts';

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
  assert.match(problems[0]!, /"licence" is missing \(a file that is not open and is shown with its owner's permission has "permission" in its place\)/);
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
