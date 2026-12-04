import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseCsv, rowsToCards } from './csv.ts';
import { fixtureCards, fixtureGame } from './fixture.ts';
import { checkCards } from './validate.ts';

test('parseCsv reads quoted cells, doubled quotes and line breaks inside quotes', () => {
  const rows = parseCsv('\uFEFFid,name,text\r\nf1,"Hammer, big","Says ""bang"".\nTwice."\r\n\r\nf2,Ball,\n');
  assert.deepEqual(rows, [
    ['id', 'name', 'text'],
    ['f1', 'Hammer, big', 'Says "bang".\nTwice.'],
    ['f2', 'Ball', ''],
  ]);
});

test('rowsToCards shapes each cell by the kind of its field', () => {
  const csv = [
    'name,id,kind,size,tags,text,rare,picture,colour',
    'Hammer,f1,tool,5,loud,Pay 1 [coin] to hit a nail.,,,grey',
    'Rubber Ball,f2,toy,2,red; round;soft,Bounces.<br>Gain 1 [star].,yes,,',
    'Whistle,f5,toy,,,No size at all.,no,,',
    'Screwdriver,f6,tool,"3,5",,Turns screws.,,screwdriver.svg,',
  ].join('\n');
  const { cards, problems } = rowsToCards(fixtureGame.fields, parseCsv(csv));
  assert.deepEqual(problems, ['column "colour" is not a field of the game; skipped']);
  assert.deepEqual(cards, [
    { id: 'f1', name: 'Hammer', kind: 'tool', size: 5, tags: ['loud'], text: 'Pay 1 [coin] to hit a nail.' },
    { id: 'f2', name: 'Rubber Ball', kind: 'toy', size: 2, tags: ['red', 'round', 'soft'], text: 'Bounces.\nGain 1 [star].', rare: true },
    { id: 'f5', name: 'Whistle', kind: 'toy', tags: [], text: 'No size at all.' },
    { id: 'f6', name: 'Screwdriver', kind: 'tool', size: 3.5, tags: [], text: 'Turns screws.', picture: 'screwdriver.svg' },
  ]);
  assert.deepEqual(checkCards(fixtureGame, cards), []);
});

test('what cannot be shaped is left for the data check to report', () => {
  const { cards } = rowsToCards(fixtureGame.fields, parseCsv('id,name,kind,size,tags,text\nf1,Hammer,weapon,big,,Hits.'));
  assert.deepEqual(checkCards(fixtureGame, cards), [
    'card "f1" (Hammer): "kind" is "weapon", not one of tool, toy, treat',
    'card "f1" (Hammer): "size" must be a number, not "big"',
  ]);
});

test('the fixture cards survive a trip through CSV', () => {
  const keys = Object.keys(fixtureGame.fields);
  const quote = (value: unknown) => {
    const text = Array.isArray(value) ? value.join(';') : value === undefined ? '' : String(value);
    return `"${text.replace(/"/g, '""')}"`;
  };
  const csv = [keys.join(','), ...fixtureCards.map((card) => keys.map((key) => quote(card[key])).join(','))].join('\n');
  assert.deepEqual(rowsToCards(fixtureGame.fields, parseCsv(csv)).cards, fixtureCards);
});
