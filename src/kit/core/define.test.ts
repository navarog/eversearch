import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GRID_GAP, gridCardHeight, gridColumns, gridTightWidths } from './define.ts';

test('the grid fits as many columns as the narrowest card allows, and shares the width out', () => {
  const grid = { minCardWidth: 264, cardHeight: 240 };
  assert.deepEqual(gridColumns(grid, 351), { columns: 1, cardWidth: 351 });
  assert.deepEqual(gridColumns(grid, 200), { columns: 1, cardWidth: 200 }, 'never less than one column');
  assert.deepEqual(gridColumns(grid, 2 * 264 + GRID_GAP - 1), { columns: 1, cardWidth: 543 });
  assert.deepEqual(gridColumns(grid, 2 * 264 + GRID_GAP), { columns: 2, cardWidth: 264 });
  assert.deepEqual(gridColumns(grid, 1200), { columns: 4, cardWidth: 288 });
});

test('a card height is one number or follows the width of the card', () => {
  assert.equal(gridCardHeight({ minCardWidth: 264, cardHeight: 240 }, 300), 240);
  const stepped = { minCardWidth: 264, cardHeight: (width: number) => (width >= 345 ? 236 : 276) };
  assert.equal(gridCardHeight(stepped, 344), 276);
  assert.equal(gridCardHeight(stepped, 345), 236);
});

test('the widths to try a card height at: the narrowest card, and wherever a card gets less height', () => {
  assert.deepEqual(gridTightWidths({ minCardWidth: 264, cardHeight: 240 }), [264]);
  assert.deepEqual(gridTightWidths({ minCardWidth: 264, cardHeight: (width) => (width >= 345 ? 236 : 276) }), [264, 345]);
  // More room for a wider card is no risk; only less room is.
  assert.deepEqual(gridTightWidths({ minCardWidth: 264, cardHeight: (width) => (width >= 400 ? 300 : 280) }), [264]);
  // A step no card can reach (two columns fit before a card gets that wide) is left out.
  assert.deepEqual(gridTightWidths({ minCardWidth: 264, cardHeight: (width) => (width >= 600 ? 200 : 280) }), [264]);
  assert.deepEqual(
    gridTightWidths({ minCardWidth: 200, cardHeight: (width) => (width >= 380 ? 180 : width >= 300 ? 220 : 260) }),
    [200, 300, 380],
  );
});
