import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ADDRESS_LIMIT, FORM_FILE, REPOSITORY, correctionAddress, noteRows } from './note.ts';

test('the note names every text that is not from a word the site calls the printed edition', () => {
  const texts = [{ field: 'name', from: 'printed' }, { field: 'text', from: 'machine' }, { field: 'flavor', from: 'players' }, { field: 'type' }];
  // The file's order is kept; a text the file says nothing of is named too.
  assert.deepEqual(noteRows(texts, ['printed']), { rows: [texts[1], texts[2], texts[3]], printed: true });
  // Two words of the site's may both mean the printed edition.
  assert.deepEqual(noteRows(texts, ['printed', 'players']), { rows: [texts[1], texts[3]], printed: true });
  // A site that names no such word: every text is named, and none is said to be printed.
  assert.deepEqual(noteRows(texts), { rows: texts, printed: false });
  assert.deepEqual(noteRows(texts, []), { rows: texts, printed: false });
});

test('a card whose texts are all the printed edition\'s has nothing for the note, and neither has a card the file does not have', () => {
  assert.deepEqual(noteRows([{ field: 'name', from: 'printed' }, { field: 'text', from: 'printed' }], ['printed']), { rows: [], printed: true });
  assert.deepEqual(noteRows([], ['printed']), { rows: [], printed: false });
});

const about = { language: 'de', card: 'ny-014', name: 'Lantern & Kite', field: 'Card text', current: 'Zieh eine Karte: jetzt, oder nie?' };

test('the address of a correction is a new issue of the repository, with the form and its fields filled in', () => {
  const address = new URL(correctionAddress({ repository: 'someone/some-search' }, about));
  assert.equal(address.origin + address.pathname, 'https://github.com/someone/some-search/issues/new');
  assert.deepEqual([...address.searchParams], [
    ['template', 'translation.yml'],
    ['title', '[de] Lantern & Kite'],
    ['language', 'de'],
    ['card', 'ny-014'],
    ['field', 'Card text'],
    ['current', 'Zieh eine Karte: jetzt, oder nie?'],
  ]);
  // A sign that would begin another field or end the address is a part of the text, not of the address.
  assert.equal(address.searchParams.getAll('current').length, 1);
  assert.equal(address.hash, '');
  // The site may name another file for its form.
  assert.equal(new URL(correctionAddress({ repository: 'someone/some-search', template: 'wording.yaml' }, about)).searchParams.get('template'), 'wording.yaml');
});

test('the text shown is in the address while the address stays under 2,000 characters, and left out where it would not', () => {
  assert.equal(ADDRESS_LIMIT, 2000);
  const to = { repository: 'someone/some-search' };
  const bare = correctionAddress(to, { ...about, current: '' }).length;
  // The longest text that still fits: one letter is one character of the address.
  const room = ADDRESS_LIMIT - 1 - bare;
  const fits = correctionAddress(to, { ...about, current: 'a'.repeat(room) });
  assert.equal(fits.length, ADDRESS_LIMIT - 1);
  assert.equal(new URL(fits).searchParams.get('current'), 'a'.repeat(room));
  // One letter more and the text is left out: the rest of the form is still filled in.
  const long = new URL(correctionAddress(to, { ...about, current: 'a'.repeat(room + 1) }));
  assert.equal(long.searchParams.has('current'), false);
  assert.equal(long.searchParams.get('field'), 'Card text');
  assert.equal(long.searchParams.get('card'), 'ny-014');
  // A text in letters that an address writes as many characters each is long before it looks it.
  const thai = new URL(correctionAddress(to, { ...about, current: 'ก'.repeat(300) }));
  assert.equal(thai.searchParams.has('current'), false);
  assert.ok(thai.href.length < ADDRESS_LIMIT);
});

test('a repository is an owner and a name, and a form is a file with no folder', () => {
  for (const name of ['someone/some-search', 'a/b', 'Some-One/some.search_2']) assert.ok(REPOSITORY.test(name), name);
  for (const name of ['some-search', 'someone/', '/some-search', 'someone/some/search', 'https://github.com/someone/some-search', '-someone/x', 'someone/some search', 'someone/x?y']) {
    assert.ok(!REPOSITORY.test(name), name);
  }
  for (const file of ['translation.yml', 'wording.yaml']) assert.ok(FORM_FILE.test(file), file);
  for (const file of ['translation', '../translation.yml', 'forms/translation.yml', 'translation.yml?x=1', 'translation.md']) assert.ok(!FORM_FILE.test(file), file);
});
