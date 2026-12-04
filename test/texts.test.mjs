// Every text the kit shows is in one table (src/kit/i18n/en.ts), so a site in
// another language translates the table and nothing else. This checks the
// table against the code both ways, and looks for words written straight into
// a component.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { root } from '../scripts/lib/game.mjs';

const { en } = await import(path.join(root, 'src/kit/i18n/en.ts'));

function sources(folder) {
  return readdirSync(path.join(root, folder)).flatMap((name) => {
    const relative = `${folder}/${name}`;
    if (statSync(path.join(root, relative)).isDirectory()) return sources(relative);
    return /\.(ts|tsx)$/.test(name) && !name.endsWith('.test.ts') && relative !== 'src/kit/i18n/en.ts' ? [relative] : [];
  });
}
const files = sources('src/kit').map((file) => ({ file, code: readFileSync(path.join(root, file), 'utf8') }));
const all = files.map(({ code }) => code).join('\n');

test('every text of the table is used by the kit', () => {
  // Keys written out ('credits.title'), and families built from a value (`theme.${choice}`).
  const literal = new Set([...all.matchAll(/'([a-z][A-Za-z]*(?:\.[A-Za-z]+)+)'/g)].map((match) => match[1]));
  const families = [...all.matchAll(/`([a-z][A-Za-z.]*\.)\$\{/g)].map((match) => match[1]);
  const unused = Object.keys(en).filter((key) => {
    const base = key.replace(/\.(zero|one|two|few|many|other)$/, '');
    return !literal.has(key) && !literal.has(base) && !families.some((family) => key.startsWith(family));
  });
  assert.deepEqual(unused, [], 'texts in src/kit/i18n/en.ts that nothing shows');
});

test('every text the kit asks for by name is in the table', () => {
  const missing = [];
  for (const { file, code } of files) {
    for (const match of code.matchAll(/\bt(\.plural)?\(\s*'([^']+)'/g)) {
      const key = match[2];
      const known = match[1] ? `${key}.other` in en : key in en;
      if (!known) missing.push(`${file}: '${key}'`);
    }
  }
  assert.deepEqual(missing, []);
});

test('no words are written straight into a component', () => {
  // Words belong in the table; signs and arrows are fine. Three places where words can hide:
  // between tags on one line, on a line of their own between tags, and in an attribute that is read out.
  const found = [];
  const words = "[A-Za-z ,.!?'’-]";
  const betweenTags = /(?:(?<![\w$])<[A-Za-z][^<>]*|[}"'])>([^<>{}]*[A-Za-z]{2,}[^<>{}]*)</g;
  const ownLine = new RegExp(`^[A-Za-z]${words}*\\s${words}*$`);
  const attribute = /\b(?:aria-label|aria-description|title|placeholder|alt)="([^"]*[A-Za-z]{2,}[^"]*)"/g;
  for (const { file, code } of files.filter(({ file: name }) => name.endsWith('.tsx'))) {
    code.split('\n').forEach((line, index) => {
      const text = line.trim();
      if (/^(\/\/|\*|\/\*)/.test(text)) return;
      const hits = [...line.matchAll(betweenTags), ...line.matchAll(attribute)].map((match) => match[1].trim());
      if (ownLine.test(text)) hits.push(text);
      for (const hit of hits) found.push(`${file}:${index + 1}: "${hit}"`);
    });
  }
  assert.deepEqual(found, [], 'move these into src/kit/i18n/en.ts and show them with t()');
});
