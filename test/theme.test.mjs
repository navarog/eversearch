// The colours of the two pages, worked out from the style sheet.
//
// src/game/theme.css names the colours of the light page and of the dark one. Words stand on
// some of them and marks on others, and the drawings behind the top of the page have colours of
// their own (src/game/make-drawn.mjs). These tests work out, for both pages:
//   - every pair of ink and ground on which words stand: 4.5:1 or more;
//   - every mark that must be told from its ground (the line around a control, a focus ring,
//     a chosen chip, a card on the page): 3:1 or more;
//   - every colour of a drawing against the page's soft ink, which is the faintest ink that
//     stands on the page itself: 4.5:1 or more. A light laid over a drawing's sky is held
//     against the page's ink alone; the soft ink does not read on it at its strongest.
// The browser tests read the page as it is drawn (e2e/site.spec.ts the kit's parts against the
// ground the style sheet names, e2e/theme.spec.ts the pixels under the words on the drawing).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { loadGame, root } from '../scripts/lib/game.mjs';
import { drawings } from '../src/game/make-drawn.mjs';

const game = await loadGame();
const css = readFileSync(path.join(root, 'src/game/theme.css'), 'utf8');

/** A colour as its three channels, 0 to 255. */
const channels = (hex) => [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16));
/** The lightness of a colour as WCAG counts it, 0 (black) to 1 (white). */
function lightness(hex) {
  const [red, green, blue] = channels(hex).map((value) => value / 255).map((value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}
/** How far two colours are apart: 1 (the same) to 21 (black on white). */
function contrast(one, other) {
  const [more, less] = [lightness(one), lightness(other)].sort((a, b) => b - a);
  return (more + 0.05) / (less + 0.05);
}
/** One colour laid over another at an opacity, channel by channel, as a browser does. */
const over = (top, under, opacity) => `#${channels(top).map((value, at) => Math.round(value * opacity + channels(under)[at] * (1 - opacity)).toString(16).padStart(2, '0')).join('')}`;

/** The colours a theme names, by their property: the dark page has the light page's wherever it names none of its own. */
function colours(theme) {
  const named = (block) => Object.fromEntries([...(block ?? '').matchAll(/^ {2}(--[\w-]+): (#[0-9a-f]{6});$/gm)].map(([, name, value]) => [name, value]));
  const light = named(/^:root \{\n([\s\S]*?)\n\}/m.exec(css)?.[1]);
  const dark = named(/^:root\[data-theme='dark'\] \{\n([\s\S]*?)\n\}/m.exec(css)?.[1]);
  assert.ok(Object.keys(light).length > 0 && Object.keys(dark).length > 0, 'theme.css names the colours of both pages');
  return theme === 'dark' ? { ...light, ...dark } : light;
}

/** Where words stand: what it is, the ink, the ground. */
const WORDS = [
  ['words on the page', '--kit-ink', '--kit-bg'],
  ['soft words on the page (counts, hints)', '--kit-ink-soft', '--kit-bg'],
  ['a link on the page', '--es-link', '--kit-bg'],
  ['a link of the kit on the page', '--kit-accent', '--kit-bg'],
  ['words on a note', '--kit-ink', '--es-note'],
  ['soft words on a note', '--kit-ink-soft', '--es-note'],
  ['a link on a note', '--es-link', '--es-note'],
  ['words on a panel (the filters, the credits, the sheet of the round button)', '--kit-ink', '--kit-surface'],
  ['soft words on a panel', '--kit-ink-soft', '--kit-surface'],
  ['a link on a panel', '--es-link', '--kit-surface'],
  ['a link of the kit on a panel', '--kit-accent', '--kit-surface'],
  ['words on a control (a chip, a choice, a game)', '--kit-ink', '--kit-raised'],
  ['soft words on a control (the count on a chip)', '--kit-ink-soft', '--kit-raised'],
  ['words on what is chosen (a chip that is on, the game, the theme)', '--kit-accent-ink', '--kit-accent'],
  ['words on the wood (the foot of the page)', '--es-on-wood', '--es-wood'],
  ['words on the darker wood', '--es-on-wood', '--es-wood-dark'],
  ['words on a card, and in the search box', '--es-card-ink', '--es-card'],
  ['words on a note of a card', '--es-card-ink', '--es-card-2'],
  ['soft words on a card, and the search box before anything is typed', '--es-card-ink-soft', '--es-card'],
  ['soft words on a note of a card', '--es-card-ink-soft', '--es-card-2'],
  ['a link on a card', '--es-card-link', '--es-card'],
  ['a link on a note of a card', '--es-card-link', '--es-card-2'],
  ['a link of the kit on a card', '--es-card-accent', '--es-card'],
  ['words on what is chosen on a card or in the search bar', '--es-card-accent-ink', '--es-card-accent'],
];

/** What is no word and must still be told from its ground (WCAG 1.4.11): what it is, the mark, the ground. */
const MARKS = [
  ['the line around a control, against the control', '--kit-line', '--kit-raised'],
  ['the line around a control or a panel, against the page', '--kit-line', '--kit-bg'],
  ['the line around a panel, against the panel', '--kit-line', '--kit-surface'],
  ['the focus ring on the page', '--kit-focus', '--kit-bg'],
  ['the focus ring on a panel', '--kit-focus', '--kit-surface'],
  ['the focus ring on a card', '--es-card-focus', '--es-card'],
  ['the focus ring on the wood (it has the ink of the wood)', '--es-on-wood', '--es-wood'],
  ['what is chosen, against the controls beside it', '--kit-accent', '--kit-raised'],
  ['what is chosen, against the page', '--kit-accent', '--kit-bg'],
  ['the search box against the wood it stands on', '--es-card', '--es-wood'],
  ['the line around a card, against the card', '--es-card-line', '--es-card'],
];

for (const theme of ['light', 'dark']) {
  test(`every pair of the ${theme} page's colours on which words stand holds 4.5:1, and every mark 3:1`, () => {
    const named = colours(theme);
    const of = (name) => {
      assert.ok(named[name], `theme.css names no ${name} as #rrggbb for the ${theme} page`);
      return named[name];
    };
    assert.equal(contrast('#ffffff', '#000000'), 21);
    assert.equal(contrast('#767676', '#767676'), 1);
    const faint = [];
    for (const [what, ink, ground] of WORDS) {
      const ratio = contrast(of(ink), of(ground));
      if (ratio < 4.5) faint.push(`${what}: ${ink} ${of(ink)} on ${ground} ${of(ground)} is ${ratio.toFixed(2)}:1`);
    }
    for (const [what, mark, ground] of MARKS) {
      const ratio = contrast(of(mark), of(ground));
      if (ratio < 3) faint.push(`${what}: ${mark} ${of(mark)} on ${ground} ${of(ground)} is ${ratio.toFixed(2)}:1`);
    }
    // A card is told from the page by its line on a light page and by its own ground on a dark one.
    const card = Math.max(contrast(of('--es-card-line'), of('--kit-bg')), contrast(of('--es-card'), of('--kit-bg')));
    if (card < 3) faint.push(`a card against the page: neither its line nor its ground stands out (${card.toFixed(2)}:1)`);
    assert.deepEqual(faint, []);
    // Every colour the two lists ask for was looked at: a property that theme.css names as a colour and no pair uses is a pair nobody worked out.
    const asked = new Set([...WORDS, ...MARKS].flatMap(([, one, other]) => [one, other]));
    assert.deepEqual(Object.keys(named).filter((name) => !asked.has(name)), [], 'a colour of the page that no pair above stands on or beside');
  });

  test(`the bands of the cards hold 4.5:1 under their white words, and the ${theme} page tells a browser its own colour`, () => {
    const tones = [...css.matchAll(/^\.kit-card\[data-tone='([\w-]+)'\] \{\n {2}--tone: (#[0-9a-f]{6});\n\}/gm)].map(([, tone, colour]) => [tone, colour]);
    assert.ok(tones.length >= game.fields.kind.values.length, 'a band for every kind, and one for every card colour');
    for (const [tone, colour] of tones) assert.ok(contrast('#ffffff', colour) >= 4.5, `the band of ${tone}: white on ${colour} is ${contrast('#ffffff', colour).toFixed(2)}:1`);
    // The colour a browser paints its own bars in is the page's.
    assert.equal(game.site.themeColor[theme], colours(theme)['--kit-bg'], '`themeColor` of config.ts and --kit-bg of theme.css');
  });

  test(`every colour of the drawing behind the ${theme} page holds 4.5:1 against the page's soft words, and a light laid over its sky, where there is one, against the page's ink`, () => {
    const named = colours(theme);
    const soft = named['--kit-ink-soft'];
    const behind = Object.entries(drawings(css)).filter(([, drawing]) => drawing.theme === theme && drawing.words.length > 0);
    assert.equal(behind.length, 1, 'one drawing stands behind the words of each page');
    for (const [file, drawing] of behind) {
      assert.equal(drawing.colours.page, named['--kit-bg'], `${file} ends in the colour of the page`);
      // Each colour as it is written. Where two of them meet (an edge, the fade into the page, a leaf that
      // lets the tree behind it through) the colour lies between the two, channel by channel, and so does
      // its lightness: what holds for both holds between them.
      const flat = Object.entries(drawing.colours).filter(([, value]) => typeof value === 'string' && /^#[0-9a-f]{6}$/.test(value));
      const light = drawing.over ? [drawing.over.colour] : [];
      assert.deepEqual(flat.map(([name]) => name).filter((name) => !light.includes(name)).sort(), [...drawing.words].sort(), `${file}: \`words\` names every colour of the drawing but the light laid over it`);
      for (const name of drawing.words) {
        const ratio = contrast(soft, drawing.colours[name]);
        assert.ok(ratio >= 4.5, `${file}: soft words (${soft}) on "${name}" ${drawing.colours[name]} are ${ratio.toFixed(2)}:1`);
      }
      if (!drawing.over) continue;
      // A light laid over the sky at an opacity: at its strongest it stands under the top of the page,
      // where the name is, in the page's own ink. That ink is what this holds. The soft ink does not
      // read on the light at its strongest, and nothing in that ink may stand there: the browser test
      // reads the pixels under every word, in a window of any width (the trees stop growing at
      // `--es-backdrop-most`, so the light stays where it is read).
      const { colour, opacity, on } = drawing.over;
      const lit = over(drawing.colours[colour], drawing.colours[on], drawing.colours[opacity]);
      const ratio = contrast(named['--kit-ink'], lit);
      assert.ok(ratio >= 4.5, `${file}: the page's ink (${named['--kit-ink']}) on "${on}" under "${colour}" at ${drawing.colours[opacity]} (${lit}) is ${ratio.toFixed(2)}:1`);
    }
  });
}

test('the work of the tests above: a colour a shade too dark for the soft words is found, and a colour is mixed as a browser mixes it', () => {
  // Three colours a shade darker than the trunks, the leaves and the warm leaves of the light page's trees.
  const soft = colours('light')['--kit-ink-soft'];
  for (const [colour, ratio] of [['#b6a983', '4.47'], ['#9fae7a', '4.37'], ['#c9a05a', '4.30']]) assert.equal(contrast(soft, colour).toFixed(2), ratio, colour);
  assert.equal(over('#ffffff', '#000000', 0.5), '#808080');
  assert.equal(over('#f0c96c', '#36533a', 0.2), '#5b6b44');
});
