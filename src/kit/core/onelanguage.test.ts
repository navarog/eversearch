// The stand-ins a site in one language is built from (onelanguage.ts): each has the names of its
// module and imports nothing. That the build hands them over, and to such a site alone, is tried
// with a real build (e2e/languages.spec.ts reads the built script of a site of either kind).
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { ONE_LANGUAGE } from './onelanguage.ts';

const root = new URL('../../../', import.meta.url);
const FILES = ['src/kit/i18n/note.ts', 'src/kit/i18n/visit.ts', 'src/kit/ui/FirstVisit.tsx', 'src/kit/ui/Note.tsx'];

/** A stand-in as the build reads it: a module of its own. */
const load = (file: string): Promise<Record<string, unknown>> => import(`data:text/javascript,${encodeURIComponent(ONE_LANGUAGE[file]!)}`);

/** The names a module's file exports as values: what another module can import and use. */
function exported(file: string): string[] {
  const source = readFileSync(new URL(file, root), 'utf8');
  return [...source.matchAll(/^export (?:async )?(?:function|const|let|class) (\w+)/gm)].map((match) => match[1]!).sort();
}

test("every module that only a site in more than one language shows has its stand-in, with the module's names and no other", async () => {
  assert.deepEqual(Object.keys(ONE_LANGUAGE).sort(), [...FILES].sort());
  for (const file of FILES) {
    assert.ok(existsSync(new URL(file, root)), file);
    const names = exported(file);
    assert.ok(names.length > 0, `${file}: its exports are found`);
    assert.deepEqual(Object.keys(await load(file)).sort(), names, file);
  }
  // The control: the names are read from the file, and one that is not there is told.
  assert.deepEqual(exported('src/kit/ui/Note.tsx'), ['TextsNote']);
  assert.ok(!exported('src/kit/i18n/note.ts').includes('NoteTextKey'), 'a type is no name of the built module');
});

test('a stand-in imports nothing, and shows and says nothing', async () => {
  for (const [file, code] of Object.entries(ONE_LANGUAGE)) assert.doesNotMatch(code, /\bimport\b|\brequire\s*\(|\bfrom\s+['"]/, file);
  assert.deepEqual((await load('src/kit/i18n/note.ts')).note, {});
  assert.deepEqual((await load('src/kit/i18n/visit.ts')).visit, {});
  const { TextsNote } = (await load('src/kit/ui/Note.tsx')) as { TextsNote: () => unknown };
  const { FirstVisit } = (await load('src/kit/ui/FirstVisit.tsx')) as { FirstVisit: () => unknown };
  assert.equal(TextsNote(), null);
  assert.equal(FirstVisit(), null);
});
