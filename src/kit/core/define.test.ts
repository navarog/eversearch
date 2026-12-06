import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BUILD_SETTINGS, GRID_GAP, defineBuild, gridCardHeight, gridColumns, gridTightWidths, groundShown, withBuild } from './define.ts';

test('the grid fits as many columns as the narrowest card allows, and shares the width out', () => {
  const grid = { minCardWidth: 264, cardHeight: 240 };
  assert.deepEqual(gridColumns(grid, 351), { columns: 1, cardWidth: 351 });
  assert.deepEqual(gridColumns(grid, 200), { columns: 1, cardWidth: 200 }, 'never less than one column');
  assert.deepEqual(gridColumns(grid, 2 * 264 + GRID_GAP - 1), { columns: 1, cardWidth: 543 });
  assert.deepEqual(gridColumns(grid, 2 * 264 + GRID_GAP), { columns: 2, cardWidth: 264 });
  assert.deepEqual(gridColumns(grid, 1200), { columns: 4, cardWidth: 288 });
});

test('a card height is one number or follows the width of the card', () => {
  assert.equal(gridCardHeight({ minCardWidth: 264, cardHeight: 240 }, 300, 'en'), 240);
  const stepped = { minCardWidth: 264, cardHeight: (width: number) => (width >= 345 ? 236 : 276) };
  assert.equal(gridCardHeight(stepped, 344, 'en'), 276);
  assert.equal(gridCardHeight(stepped, 345, 'en'), 236);
});

test('a card height may follow the language of the page: longer words, more lines', () => {
  const grid = { minCardWidth: 264, cardHeight: (width: number, language: string) => (width >= 345 ? 236 : 276) + (language === 'qaa' ? 40 : 0) };
  assert.equal(gridCardHeight(grid, 300, 'en'), 276);
  assert.equal(gridCardHeight(grid, 300, 'qaa'), 316);
  assert.equal(gridCardHeight(grid, 400, 'qaa'), 276);
  // The widths to try a height at are a language's own.
  const narrowOnly = { minCardWidth: 264, cardHeight: (width: number, language: string) => (language === 'en' && width >= 345 ? 236 : 276) };
  assert.deepEqual(gridTightWidths(narrowOnly, 'en'), [264, 345]);
  assert.deepEqual(gridTightWidths(narrowOnly, 'qaa'), [264]);
});

test('the widths to try a card height at: the narrowest card, and wherever a card gets less height', () => {
  assert.deepEqual(gridTightWidths({ minCardWidth: 264, cardHeight: 240 }, 'en'), [264]);
  assert.deepEqual(gridTightWidths({ minCardWidth: 264, cardHeight: (width) => (width >= 345 ? 236 : 276) }, 'en'), [264, 345]);
  // More room for a wider card is no risk; only less room is.
  assert.deepEqual(gridTightWidths({ minCardWidth: 264, cardHeight: (width) => (width >= 400 ? 300 : 280) }, 'en'), [264]);
  // A step no card can reach (two columns fit before a card gets that wide) is left out.
  assert.deepEqual(gridTightWidths({ minCardWidth: 264, cardHeight: (width) => (width >= 600 ? 200 : 280) }, 'en'), [264]);
  assert.deepEqual(
    gridTightWidths({ minCardWidth: 200, cardHeight: (width) => (width >= 380 ? 180 : width >= 300 ? 220 : 260) }, 'en'),
    [200, 300, 380],
  );
});

test('the settings that only the build reads come from the build file, and from the config where a site keeps them there', () => {
  const config = { site: 'a site', analytics: null };
  // A site without src/game/build.ts: the config as it is, also with the settings in it (the place they had first).
  assert.equal(withBuild(config, undefined), config);
  const old = { ...config, deploy: { branch: 'trunk', onPush: true }, robots: { disallow: ['ExampleBot'] } };
  assert.equal(withBuild(old, undefined), old);
  // With the file: its settings are the game's, for the scripts and the tests.
  const build = defineBuild({ deploy: { branch: 'main', onPush: false }, robots: { disallow: ['ExampleBot'], note: 'Why.' } });
  assert.deepEqual(withBuild(config, build), { ...config, ...build });
  assert.equal('deploy' in config, false, 'the config the page gets is left as it is');
  // One setting in each file is no clash.
  assert.deepEqual(withBuild({ ...config, robots: old.robots }, { deploy: build.deploy }), { ...config, robots: old.robots, deploy: build.deploy });
  assert.deepEqual(withBuild(config, {}), config, 'a file that sets nothing');
  assert.deepEqual([...BUILD_SETTINGS], ['deploy', 'robots', 'ground']);
  // The switch for the files on a ground is read like the other two.
  assert.deepEqual(withBuild(config, { ground: { show: false } }), { ...config, ground: { show: false } });
});

test('a setting stands in one of the two files, and the build file holds nothing the page reads', () => {
  const build = { deploy: { branch: 'main', onPush: false }, robots: { disallow: ['ExampleBot'] } };
  assert.throws(() => withBuild({ deploy: { branch: 'trunk', onPush: true } }, build), /^Error: "deploy" is set in src\/game\/config\.ts and in src\/game\/build\.ts: keep it in build\.ts/);
  assert.throws(() => withBuild({ robots: { disallow: [] }, deploy: build.deploy }, build), /"deploy" is set in [^\n]*\n"robots" is set in /, 'each clash is named');
  // What the page reads would be dropped without a word: the page does not get this file.
  assert.throws(() => withBuild({}, { analytics: { provider: 'ga4', id: 'G-TEST1234' } }), /build\.ts sets "analytics": that file holds deploy, robots and ground and nothing else/);
  for (const wrong of [null, 'main', 7, [build]]) assert.throws(() => withBuild({}, wrong), /build\.ts must export `build`/, JSON.stringify(wrong));
});

test('the switch for the files on a ground stands in the build file alone, and is on where nothing says off', () => {
  // In the config the build of the page would not read it and the scripts would: it is refused there,
  // with a build file and without one.
  const inConfig = /^Error: "ground" is set in src\/game\/config\.ts: it is a setting of src\/game\/build\.ts/;
  assert.throws(() => withBuild({ ground: { show: false } }, undefined), inConfig);
  assert.throws(() => withBuild({ ground: { show: true } }, { deploy: { branch: 'main', onPush: false } }), inConfig);
  assert.equal(groundShown(undefined), true, 'a site without the file');
  assert.equal(groundShown({}), true);
  assert.equal(groundShown({ ground: { show: true } }), true);
  assert.equal(groundShown({ ground: { show: false } }), false);
  assert.equal(groundShown(withBuild({}, defineBuild({ ground: { show: false } }))), false, 'read from the game as the scripts see it');
});
