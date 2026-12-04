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
