import assert from 'node:assert/strict';
import { test } from 'node:test';
import { drawnInCode, drawnInStyles, drawnOffRecord, namesItsElement, ruleIsAbout, styleDrawings } from './drawings.ts';

test('a shape made in a style sheet is seen as a drawing, in each form the check knows', () => {
  const cases: readonly (readonly [what: string, rule: string, why?: string])[] = [
    ['a turned box with two borders (an arrowhead)', '.a::before { width: 6px; height: 6px; border-right: 2px solid currentColor; border-bottom: 2px solid currentColor; transform: rotate(-45deg); }'],
    ['a turned box with a ground (a diamond)', '.a { background: currentColor; rotate: 45deg; }'],
    ['a slanted box', '.a { background-color: red; transform: skewX(20deg); }'],
    ['a triangle from one coloured border', '.a { width: 0; height: 0; border: 6px solid transparent; border-top-color: currentColor; }'],
    ['a triangle, the sides written out', '.a { border-left: 6px solid transparent; border-right: 6px solid transparent; border-bottom: 9px solid currentColor; }'],
    ['four colours on four sides', '.a { border-color: red blue red blue; }'],
    ['a box without a size, filled by its shadow', '.a { width: 0; height: 0; box-shadow: 0 0 0 4px currentColor; }', 'a box without a size'],
    ['a box without a size, its edge in another rule', '.a { height: 0; } .list .a { border-top: 2px solid; }', 'a box without a size'],
    ['a shape from several shadows', '.a { box-shadow: 4px 0 currentColor, 8px 0 currentColor, 0 4px currentColor, 0 8px currentColor; }'],
    ['a shape from the shadows of a character', '.a { text-shadow: 4px 0 currentColor, 8px 0 currentColor; }'],
    ['a cut-out', '.a { clip-path: polygon(50% 0, 100% 100%, 0 100%); }'],
    ['a round cut-out', '.a { clip-path: circle(40%); }'],
    ['a mask written in the sheet', '.a { -webkit-mask: linear-gradient(#000 0 0) center / 2px 100% no-repeat; }'],
    ['a mask as a data address', ".a { mask-image: url('data:image/svg+xml,<svg/>'); }"],
    ['a round gradient', '.a { background: radial-gradient(circle, red 40%, transparent 41%); }'],
    ['a pattern of stripes', '.a { background-image: repeating-linear-gradient(45deg, red 0 2px, transparent 2px 6px); }'],
    ['a gradient cut hard into two fields', '.a { background: linear-gradient(90deg, red 50%, blue 50%); }'],
    ['a gradient with a band', '.a { background: linear-gradient(red 0 40%, blue); }'],
    ['a gradient of three colours', '.a { background: linear-gradient(red, white, blue); }'],
    ['several backgrounds laid over each other', '.a { background: url(a.png), url(b.png); }'],
    ['a leaf from uneven corners', '.a { border-radius: 0 100% 0 100%; }'],
    ['a leaf from corners in px', '.a { border-radius: 0 24px 0 24px; }'],
    ['a leaf, two values', '.a { border-radius: 24px 0; }'],
    ['a drop', '.a { border-radius: 50% 50% 50% 0; }'],
    ['an egg', '.a { border-radius: 50% / 60% 60% 40% 40%; }'],
    ['a picture as a data address', ".a { background-image: url('data:image/svg+xml,<svg/>'); }"],
    ['a picture in place of the text', '.a::before { content: url(a.svg); }'],
    ['a border made of a picture', '.a { border-image: url(a.png) 30 round; }'],
    ['a plus sign from two thin bars', ".a::before, .a::after { content: ''; position: absolute; background: currentColor; } .a::before { width: 12px; height: 2px; } .a::after { width: 2px; height: 12px; }"],
    ['a cross from two bars, each in a rule of its own', ".a::before { content: ''; border-top: 2px solid; } .a::after { content: ''; border-left: 2px solid; }"],
    ['a ring drawn with an outline', '.a { outline: 2px solid currentColor; outline-offset: 3px; border-radius: 50%; }'],
    ['inside a media query', '@media (min-width: 720px) { .a { clip-path: polygon(0 0, 100% 50%, 0 100%); } }'],
    ['inside a layer and a rule in a rule', "@layer kit { .a { color: red; &::after { content: ''; width: 0; border-left: 2px solid; } } }", '.a::after { width: 0 }'],
  ];
  for (const [what, rule, why = ''] of cases) assert.ok(drawnInStyles(rule).some((found) => found.includes(why)), `not seen as a drawing: ${what}`);
});

test('a shape written in two rules is seen: the box in one, the turn, the corner or the side in another rule about the same element', () => {
  const cases: readonly (readonly [string, string, string])[] = [
    ['an arrowhead, the turn in the rule of a state', '.m { width: 0.5em; height: 0.5em; border-right: 2px solid currentColor; border-bottom: 2px solid currentColor; } .open .m { transform: rotate(45deg); } .shut .m { transform: rotate(-45deg); }', '.open .m { transform: rotate(45deg) } (a made box, turned'],
    ['the turn where the button says it is open', ".m { border-right: 2px solid; } .t[aria-expanded='true'] .m { transform: rotate(45deg); }", 'a made box, turned'],
    ['the turn in the rule of a class the element gets', '.m { border-right: 2px solid; } .m.open { transform: rotate(45deg); }', '.m.open { transform'],
    ['the turn on the element, the box on one of its forms', '.m { transform: rotate(45deg); } button.m { background: currentColor; }', 'a made box, turned'],
    ['the box where the element is not plain, the turn where it is open', '.m:not(.plain) { border-right: 2px solid; } .m.open { transform: rotate(45deg); }', 'a made box, turned'],
    ['the turn under the pointer','.m { background: currentColor; } .m:hover { transform: rotate(45deg); }', 'a made box, turned'],
    ['the borders in a list of selectors', '.m, .other { border-right: 2px solid; border-bottom: 2px solid; } .m { transform: rotate(45deg); }', 'a made box, turned'],
    ['the turn as a property of its own', '.m { border-right: 2px solid; } .x .m { rotate: 45deg; }', '.x .m { rotate: 45deg } (a made box, turned)'],
    ['the turn in a rule inside the rule', '.m { border-right: 2px solid; &.open { transform: rotate(45deg); } }', '.m.open { transform'],
    ['a box stretched one way', '.a { background: red; } .a.thin { transform: scaleX(0.3); }', 'a made box, turned, slanted or stretched'],
    ['a box stretched one way, as a property', '.a { background: red; scale: 1 0.2; }', 'a made box, stretched'],
    ['a leaf from two corners written singly', '.a { border-top-left-radius: 100%; border-bottom-right-radius: 100%; }', 'corners rounded unevenly (100% 0 100% 0)'],
    ['a leaf, the corners named as the writing runs', '.a { border-start-start-radius: 100%; border-end-end-radius: 100%; }', 'corners rounded unevenly (100% 0 100% 0)'],
    ['a leaf, the second corner in another rule', '.a { border-top-left-radius: 24px; } .a.on { border-bottom-right-radius: 24px; }', '.a.on { border-bottom-right-radius: 24px } (corners rounded unevenly (24px 0 24px 0)'],
    ['a drop: rounded all round, one corner taken back', '.a { border-radius: 50%; } .a.b { border-bottom-left-radius: 0; }', 'corners rounded unevenly (50% 50% 50% 0)'],
    ['a triangle, the missing sides a colour that does not show', '.a { border-left: 8px solid rgba(0, 0, 0, 0); border-right: 8px solid rgb(0 0 0 / 0%); border-bottom: 12px solid red; }', 'a side that is not there'],
    ['a triangle, the missing sides taken away one by one', '.a { border: 8px solid red; border-left-color: #0000; border-right-color: #ff000000; border-top-color: hsl(0 0% 0% / 0); }', '.a { border-left-color: #0000 } (a side that is not there'],
    ['a triangle, its one side in another rule', '.a { border: 6px solid transparent; } .a.up { border-bottom-color: currentColor; }', '.a { border: 6px solid transparent } (a side that is not there'],
    ['a plus from two bars that hold a space', ".a::before { content: ' '; background: red; width: 2px; height: 10px; } .a::after { content: \" \"; background: red; width: 10px; height: 2px; }", '.a::before and .a::after'],
    ['a plus, the ground of one bar in the rule of a state', ".a::before, .a::after { content: ''; } .on .a::before { background: red; } .a:hover::after { background: red; }", '::before and '],
  ];
  for (const [what, rule, why] of cases) assert.ok(drawnInStyles(rule).some((found) => found.includes(why)), `not seen as a drawing: ${what}\n${drawnInStyles(rule).join('\n')}`);
});

test('plain styling is no drawing: a box that is coloured, rounded, edged, moved or faded, and a picture or a character that is turned', () => {
  const plain = [
    '.swatch { display: inline-block; width: 0.85em; height: 0.85em; border: 1.5px solid color-mix(in srgb, currentColor 45%, transparent); border-radius: 50%; background: var(--swatch, transparent); }',
    '.a { min-width: 0; min-height: 40px; border-bottom: 1px solid var(--kit-line); border-radius: 8px 8px 0 0; box-shadow: 0 0 0 1.5px var(--kit-accent); }',
    '.a { border-radius: 0 0 12px 12px; } .b { border-radius: 12px 0 0 12px; } .c { border-radius: 999px; } .d { border-top-left-radius: 8px; }',
    ".a::before { content: '+' / ''; width: 0.6em; line-height: 1; }",
    // A lift on hover moves the card and makes no shape of it.
    '.card:hover { transform: translateY(-2px); } .b { transform: translate(-50%, -50%); } .c { transform: none; }',
    // So does the knob of a switch that slides: a made box, moved.
    '.card { border: 1px solid; background: white; } .card:hover { border-color: blue; transform: translateY(-2px); } .knob { background: currentColor; transform: translateX(18px); }',
    // A mark of the game, a file of public/, shown upside down; a character turned on its side.
    '.card .mark { rotate: 180deg; } .more { display: inline-block; transform: rotate(90deg); }',
    // The file's shape in the colour of the text: the file has its author.
    '.icon { background-color: currentColor; -webkit-mask: var(--kit-icon-file) center / contain no-repeat; mask: url(/icons/coin.svg) center / contain no-repeat; }',
    // What is hidden from the eye and left to a screen reader.
    '.hidden { position: absolute; width: 1px; height: 1px; clip-path: inset(50%); }',
    ':root { --page: linear-gradient(180deg, #ead9b4 0, rgb(234 217 180 / 0) 220px); } .b { background: linear-gradient(to right, red, blue); }',
    // A focus ring, also one of two rings; a soft shadow under a hard edge.
    '.a:focus-visible { outline: 3px solid var(--kit-focus); outline-offset: -3px; } .b { outline: none; } .c:focus-visible { box-shadow: 0 0 0 1.5px blue, 0 0 0 5px red; }',
    '.a { box-shadow: 0 1px 2px rgb(0 0 0 / 0.2), 0 6px 18px rgb(0 0 0 / 0.12); } .b { box-shadow: 0 2px 0 var(--edge); }',
    // One made box on an element: the knob of a switch, a line under a heading.
    ".switch::before { content: ''; width: 18px; height: 18px; border-radius: 50%; background: currentColor; } .h::after { content: ''; border-top: 1px solid; }",
    '@media (min-width: 720px) { .a:hover { border-color: var(--kit-accent); } }',
    // The place kept for an edge that comes under the pointer: all four sides gone, then all four there.
    '.a { border: 1px solid transparent; } .a:hover { border-color: var(--kit-accent); } .b { border-color: rgb(0 0 0 / 0); }',
    // A box that is folded away shows nothing, and neither does one that has no width yet.
    '.fold { height: 0; overflow: hidden; } .bar { width: 0; transition: width 0.2s; } .bar.full { width: 100%; }',
    // A card that grows a little under the pointer and gives a little when pressed is the same box.
    '.card { border: 1px solid; background: white; } .card:hover { transform: scale(1.02); } .card:active { scale: 0.98; } .card.still { transform: rotate(0deg) scale(1, 1); rotate: 0deg; }',
    // A character turned in the rule of a state, and a mark inside a box that is edged: neither is a made box.
    '.more { display: inline-block; } .open .more { transform: rotate(90deg); } .frame { border: 1px solid; } .frame .mark { rotate: 180deg; }',
    // Two elements, each with one soft corner; two corners along one side; colours that show.
    'th:first-child { border-top-left-radius: 8px; } th:last-child { border-bottom-right-radius: 8px; } .tab { border-top-left-radius: 8px; border-top-right-radius: 8px; }',
    '.a { border-left: 3px solid rgb(0 0 0 / 0.5); border-top-color: rgba(0, 0, 0, 0.4); border-bottom-color: #000000; border-right-color: rgb(0, 0, 0); }',
    // One bar: the two rules are about the same made box.
    ".a::before { content: ''; background: red; } .on .a::before { background: blue; } .b::after { content: 'x'; background: red; } .b::before { content: ''; }",
    "/* transform: rotate(45deg); clip-path: circle() */ .a { color: red; content: 'a { height: 0; }'; }",
  ];
  for (const rule of plain) assert.deepEqual(drawnInStyles(rule), [], `plain styling taken for a drawing: ${rule}`);
});

test('a finding names the rule, the declaration and the reason', () => {
  assert.deepEqual(drawnInStyles('@layer kit {\n  .a,\n  .b { color: red; clip-path: circle(40%); }\n}'), ['.a, .b { clip-path: circle(40%) } (a cut-out)']);
});

test('a drawing in a component: an inline SVG, a canvas, a picture as a data address', () => {
  for (const [line, is] of [
    // As a formatter writes it: the name on one line, each attribute on a line of its own.
    ['<svg\n  xmlns="http://www.w3.org/2000/svg"\n  viewBox="0 0 24 24"\n>', true],
    ['<path\n      strokeLinecap="round"\n      d="M4.5 12.75l6 6 9-13.5"\n    />', true],
    ['<svg\n>', true],
    ['<svg {...props}>', true],
    ['<path\n  {...shape}\n/>', true],
    ["React.createElement('svg', { viewBox: '0 0 10 10' })", true],
    ['createElement(\n  "path",\n  { d: "M0 0" })', true],
    ["jsx('svg', { children: jsxs('circle', { r: 1 }) })", true],
    ["_jsxDEV('rect', { width: 1 })", true],
    ["document.createElement('canvas')", true],
    ['const mark = `\n<svg\n  viewBox="0 0 1 1"\n>\n</svg>`;', true],
    ["const place = new OffscreenCanvas(10, 10);", true],
    ['<img src="DATA:IMAGE/png;base64,AAAA" alt="" />', true],
    // A type between such brackets, a component of another name, an element that draws nothing.
    ['const rows: Array<line> = []; const found = new Map<path, string>();', false],
    ['if (a <line && b >c) {}', false],
    ['<Line data={rows} />', false],
    ["React.createElement('p', null, text)", false],
    ['<path d="M0 0h1v1z"/>', true],
    ['<svg viewBox="0 0 1 1">', true],
    ['  <rect x="8" y="8" width="8" height="8" rx="1.5" className="where" />', true],
    ['<canvas ref={place} />', true],
    ["const context = place.getContext('2d');", true],
    ["document.createElementNS('http://www.w3.org/2000/svg', 'svg')", true],
    ["const dot = 'data:image/gif;base64,R0lGODlhAQABAAAAACw=';", true],
    [' * npm run data:import -- <path to the file>', false],
    ['<img className="kit-icon" src={src} alt={icon.alt} />', false],
    ['<link rel="icon" href="data:,">', false],
    ['const line = cards.length > 0 ? <p>{cards.length}</p> : null;', false],
  ] as const) {
    assert.equal(drawnInCode(line).length > 0, is, line);
  }
  // A finding is the line the drawing begins on, each line once.
  assert.deepEqual(drawnInCode('const a = 1;\n  <svg viewBox="0 0 1 1"><path d="M0 0" />\n</svg>'), ['line 2: <svg viewBox="0 0 1 1"><path d="M0 0" />']);
  assert.deepEqual(drawnInCode('return (\n  <svg\n    viewBox="0 0 1 1"\n  >\n    <path\n      d="M0 0"\n    />\n  </svg>\n);'), ['line 2: <svg', 'line 5: <path']);
});

test('a drawing in a rule about an element that an ornament on record names is that ornament; every other drawing is off the record', () => {
  // A bar with a bevel (two hard shadows), darker in the dark theme and under the pointer; a ring on a made box; a leaf.
  const css =
    '.bar { box-shadow: 0 1px 0 #fff, 0 -1px 0 #000; } .dark .bar:hover { box-shadow: 0 1px 0 #999, 0 -1px 0 #111; } ' +
    ".coin::after { content: ''; outline: 2px solid currentColor; } .leaf { border-radius: 0 100% 0 100%; }";
  assert.equal(styleDrawings(css).length, 4);
  assert.deepEqual(styleDrawings(css).map((drawing) => drawing.selector), ['.bar', '.dark .bar:hover', '.coin::after', '.leaf']);
  assert.deepEqual(drawnInStyles(css), styleDrawings(css).map((drawing) => drawing.text));
  // Nothing on record: every drawing, as the check always said it.
  assert.deepEqual(drawnOffRecord(css, []), drawnInStyles(css));
  // The bar is on record: its forms are the same ornament. The ring and the leaf are not.
  const bar = { title: 'The bevel of the bar', selectors: ['.bar'] };
  assert.deepEqual(drawnOffRecord(css, [bar]), [
    '.coin::after { outline: 2px solid currentColor } (an outline where nothing has the focus: a ring drawn around a box)',
    '.leaf { border-radius: 0 100% 0 100% } (corners rounded unevenly: a leaf or a drop)',
  ]);
  assert.deepEqual(drawnOffRecord(css, [bar, { title: 'The rest', selectors: ['.coin::after', '.leaf'] }]), []);
  // A list in one name is read name by name: one that nothing draws is not hidden behind one that something does.
  assert.deepEqual(drawnOffRecord('.bar { box-shadow: 0 1px 0 #fff, 0 -1px 0 #000; }', [{ title: 'Two things in one name', selectors: ['.bar, .unused'] }]), [
    'the ornament "Two things in one name" names .unused, and no rule about it draws anything: name the element as the style sheet\'s rule does, or take the entry out of data/sources.json',
  ]);
  assert.deepEqual(drawnOffRecord(css, [{ title: 'All of it', selectors: ['.bar, .coin::after, .leaf'] }]), []);
  assert.deepEqual(drawnOffRecord('.bar { box-shadow: 0 1px 0 #fff, 0 -1px 0 #000; } a { clip-path: circle(40%); }', [{ title: 'A class and a tag', selectors: ['.bar, a'] }]), [
    'a { clip-path: circle(40%) } (a cut-out)',
    'the ornament "A class and a tag" names a, which has no class, id or attribute of its element: a tag alone names every such element of the page',
  ]);
  // An ornament on record that the style sheet does not draw is a line on the credits page about nothing.
  assert.deepEqual(drawnOffRecord('.bar { box-shadow: 0 1px 0 #fff, 0 -1px 0 #000; }', [{ title: 'Two things', selectors: ['.bar', '.banner'] }]), [
    'the ornament "Two things" names .banner, and no rule about it draws anything: name the element as the style sheet\'s rule does, or take the entry out of data/sources.json',
  ]);
});

test('a rule is about a named element: the element, one of its forms, a made box of it', () => {
  for (const [selector, named, is] of [
    ['.bar', ['.bar'], true],
    ['.dark .bar', ['.bar'], true],
    ['.bar.open:hover', ['.bar'], true],
    ['.bar::before', ['.bar'], true],
    ['header > .bar', ['.page .bar'], true],
    // Another element, an element that only holds the named one, a name that asks for more than the rule has.
    ['.bark', ['.bar'], false],
    ['.bar .label', ['.bar'], false],
    ['.bar', ['.bar.open'], false],
    // A name that ends in a made box names that box alone.
    ['.coin::after', ['.coin::after'], true],
    ['.coin::before', ['.coin::after'], false],
    ['.coin', ['.coin::after'], false],
    // A rule for two elements is on record when both are.
    ['.bar, .banner', ['.bar'], false],
    ['.bar, .banner', ['.bar', '.banner'], true],
    // The plus of two made boxes is named by its element.
    ['.a', ['.a'], true],
    ['.bar', [], false],
  ] as const) {
    assert.equal(ruleIsAbout(selector, named), is, `${selector} against ${named.join(', ')}`);
  }
  // An ornament is named by a class, an id or an attribute of its element. A tag alone, with a state or
  // without, names every such element of the page: it is on record for nothing, and the record is named.
  for (const [selector, names] of [
    ['.bar', true],
    ['#bar', true],
    ['[data-bar]', true],
    ['a.more::after', true],
    ['.page a', false],
    ['a:hover', false],
    ['li::before', false],
    ['.bar, a', false],
    ['', false],
  ] as const) {
    assert.equal(namesItsElement(selector), names, selector);
  }
  const links = "a.more::after { width: 0; height: 0; border: 6px solid transparent; border-top-color: currentColor; } a:hover { outline: 2px solid currentColor; } nav a.logo { clip-path: circle(40%); }";
  const all = drawnOffRecord(links, []);
  assert.deepEqual([...new Set(all.map((found) => found.split(' {')[0]))], ['a.more::after', 'a:hover', 'nav a.logo']);
  assert.deepEqual(drawnOffRecord(links, [{ title: 'Every link', selectors: ['a:hover'] }]), [
    ...all,
    'the ornament "Every link" names a:hover, which has no class, id or attribute of its element: a tag alone names every such element of the page',
  ]);
  assert.deepEqual(drawnOffRecord(links, [{ title: 'The mark of the logo', selectors: ['a.logo'] }]), all.filter((found) => !found.startsWith('nav a.logo ')));
  const plus = ".a::before, .a::after { content: ''; position: absolute; background: currentColor; } .a::before { width: 12px; height: 2px; } .a::after { width: 2px; height: 12px; }";
  assert.equal(drawnOffRecord(plus, []).length, 1);
  assert.deepEqual(drawnOffRecord(plus, [{ title: 'A plus', selectors: ['.a'] }]), []);
});
