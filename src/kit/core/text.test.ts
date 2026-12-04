import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fold, iconFile, iconTokens, noticeParagraphs, parseIconText, plainText, slugify, truncate, words } from './text.ts';

test('fold removes case and accents', () => {
  assert.equal(fold('Élan Çrème BRÛLÉE'), 'elan creme brulee');
  assert.equal(fold('Straße Łódź Æsir'), 'strasse lodz aesir');
});

test('words splits on anything that is not a letter or a digit', () => {
  assert.deepEqual(words("The keeper's 2nd lamp-post (new)"), ['the', 'keepers', '2nd', 'lamp', 'post', 'new']);
  assert.deepEqual(words('  '), []);
  assert.deepEqual(words('Жар-птица'), ['жар', 'птица']);
});

test('slugify makes an address part', () => {
  assert.equal(slugify('Élan Skiff'), 'elan-skiff');
  assert.equal(slugify("Soot, the Yard's Cat!"), 'soot-the-yards-cat');
  assert.equal(slugify('***'), '');
});

test('parseIconText splits text, icons and line breaks', () => {
  assert.deepEqual(parseIconText('Pay 1 [coin]:\ngain [star][star].'), [
    { type: 'text', value: 'Pay 1 ' },
    { type: 'icon', token: 'coin' },
    { type: 'text', value: ':' },
    { type: 'break' },
    { type: 'text', value: 'gain ' },
    { type: 'icon', token: 'star' },
    { type: 'icon', token: 'star' },
    { type: 'text', value: '.' },
  ]);
  assert.deepEqual(parseIconText('No icons [here at all].'), [{ type: 'text', value: 'No icons [here at all].' }]);
});

test('iconTokens lists every token', () => {
  assert.deepEqual(iconTokens('[a] and [b-2] and [a]'), ['a', 'b-2', 'a']);
});

test('an icon is the file <token>.svg in the icons folder, or the file the game names for it', () => {
  const icons = { coin: { alt: 'coin' }, power: { alt: 'power', file: 'power-mark.webp' } };
  assert.equal(iconFile(icons, 'coin'), 'icons/coin.svg');
  assert.equal(iconFile(icons, 'power'), 'icons/power-mark.webp');
  assert.equal(iconFile(icons, 'unknown'), 'icons/unknown.svg');
});

test('plainText spells known icons out and keeps unknown ones visible', () => {
  const icons = { coin: { alt: 'coin' } };
  assert.equal(plainText('Pay 1 [coin]\nor 1 [gem].', icons), 'Pay 1 coin or 1 [gem].');
});

test('truncate cuts at a word and adds an ellipsis', () => {
  assert.equal(truncate('short', 20), 'short');
  const cut = truncate('one two three four five six seven', 20);
  assert.ok(cut.length <= 20, cut);
  assert.equal(cut, 'one two three four…');
});

test('a notice is paragraphs of words and links: an empty line parts them, [words](https://address) is a link', () => {
  assert.deepEqual(noticeParagraphs('One sentence. And another.'), [[{ text: 'One sentence. And another.' }]]);
  assert.deepEqual(noticeParagraphs('First.\n\nSecond, with the [rules](https://example.org/rules.pdf) in it.\n  \n\n[Third](https://example.org/a?b=1&c=2)'), [
    [{ text: 'First.' }],
    [{ text: 'Second, with the ' }, { text: 'rules', href: 'https://example.org/rules.pdf' }, { text: ' in it.' }],
    [{ text: 'Third', href: 'https://example.org/a?b=1&c=2' }],
  ]);
  // One line break is no new paragraph, and nothing but an https address makes a link.
  assert.deepEqual(noticeParagraphs('Two\nlines.'), [[{ text: 'Two\nlines.' }]]);
  for (const plain of ['[x](javascript:alert(1))', '[x](http://example.org)', '[x] (https://example.org)', 'a [b] c', '<a href="https://example.org">x</a>']) {
    assert.deepEqual(noticeParagraphs(plain), [[{ text: plain }]], plain);
  }
  assert.deepEqual(noticeParagraphs(''), []);
  assert.deepEqual(noticeParagraphs(' \n\n '), []);
});
