// What docs/KIT.md says about the kit's styles has to stay true when the styles change.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { root } from '../scripts/lib/game.mjs';

const read = (file) => readFileSync(path.join(root, file), 'utf8');

/** The declarations of the rule with exactly these selectors, as `property: value` lines. */
function declarations(css, selectors) {
  const head = `\n  ${selectors.join(',\n  ')} {\n`;
  const from = css.indexOf(head);
  assert.notEqual(from, -1, `kit.css has no rule for ${selectors.join(', ')}`);
  const body = css.slice(from + head.length, css.indexOf('\n  }', from));
  return body
    .split('\n')
    .map((line) => line.trim().replace(/;$/, ''))
    .filter((line) => line.includes(':'));
}

test('"port an existing card face" names what the kit\'s styles hand down to a card', () => {
  const guide = read('docs/KIT.md');
  const from = guide.indexOf('### port an existing card face');
  assert.notEqual(from, -1, 'docs/KIT.md has no section "port an existing card face"');
  const section = guide.slice(from, guide.indexOf('\n### ', from + 4));
  const css = read('src/kit/styles/kit.css');

  // The rules that reach into a card whatever its classes: on every element, on links, headings and form
  // controls, and what a card inherits from the body (a margin or a background is not inherited).
  const handedDown = [
    ...declarations(css, ['*', '*::before', '*::after']),
    ...declarations(css, ['body']).filter((line) => /^(color|font|line-height|letter-spacing|word-spacing|text-)/.test(line)),
    ...declarations(css, ['a']),
    ...declarations(css, ['h1', 'h2', 'h3']),
    ...declarations(css, ['button', 'input', 'select']),
  ];
  assert.ok(handedDown.includes('box-sizing: border-box') && handedDown.includes('line-height: 1.45'), 'the rules were read');
  const missing = handedDown.filter((line) => !section.includes(`\`${line}\``));
  assert.deepEqual(missing, [], 'declarations of kit.css that the section does not name, with their values');
});

test('"count what is used" names every name the kit sends of its own, and the browser tests know the same list', async () => {
  const { KIT_NAMES, SEARCH_KINDS, THEME_CHOICES, LINK_KINDS } = await import(path.join(root, 'src/kit/core/uses.ts'));
  const guide = read('docs/KIT.md');
  const from = guide.indexOf('### count what is used');
  assert.notEqual(from, -1, 'docs/KIT.md has no section "count what is used"');
  const section = guide.slice(from, guide.indexOf('\n### ', from + 4));
  const head = "**The kit's own names.**";
  assert.ok(section.includes(head), 'the section has the table of the kit\'s own names');
  // The first column of the table: the names between backticks.
  const named = section
    .slice(section.indexOf(head))
    .split('\n')
    .filter((line) => line.startsWith('| `'))
    .flatMap((row) => [...row.split('|')[1].matchAll(/`([^`]+)`/g)].map((match) => match[1]));
  const own = [...KIT_NAMES, ...SEARCH_KINDS.map((kind) => `search-typed-${kind}`), ...THEME_CHOICES.map((choice) => `theme-${choice}`), ...LINK_KINDS.map((kind) => `link-out-${kind}`)];
  assert.equal(new Set(named).size, named.length, 'no name stands in the table twice');
  assert.deepEqual(own.filter((name) => !named.includes(name)), [], 'names the kit sends that the table does not have');
  assert.deepEqual(named.filter((name) => !name.includes('<') && !own.includes(name)), [], 'names in the table that the kit does not send');
  // The names with a place in them are the families a site's list fills.
  assert.deepEqual(
    named.filter((name) => name.includes('<')).sort(),
    ['filter-<id>', 'filter-<id>-<value>', 'language-picked-<code>', 'language-shown-<code>', 'link-more-search-<folder>', 'sort-<id>', 'view-card-<id>'],
  );
  // The browser tests read the list from the config with a list of the kit's names of their own.
  const list = /export const KIT_USES = \[([^\]]+)\] as const;/.exec(read('e2e/fixtures.ts'));
  assert.ok(list, 'e2e/fixtures.ts has its list of the kit\'s names (KIT_USES)');
  assert.deepEqual([...list[1].matchAll(/'([^']+)'/g)].map((match) => match[1]), [...KIT_NAMES]);
});
