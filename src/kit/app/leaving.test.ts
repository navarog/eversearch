import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fixtureGame, sectionedGame } from '../core/fixture.ts';
import { referrerGuard, UNSAID } from './leaving.ts';

/** A window with an address and a head that keeps what is put into it, each element with its attributes. */
function fakeWindow(search: string) {
  const head: { held: Map<string, string>; changes: string[] }[] = [];
  const win = {
    location: { search },
    document: {
      createElement(name: string) {
        const held = new Map<string, string>();
        const changes: string[] = [];
        return {
          name,
          held,
          changes,
          getAttribute: (attribute: string) => held.get(attribute) ?? null,
          setAttribute(attribute: string, value: string) {
            held.set(attribute, value);
            // What a browser reads: the content, from the moment the element is in the page.
            if (attribute === 'content' && head.some((one) => one.held === held)) changes.push(value);
          },
        };
      },
      head: {
        append(element: { name: string; held: Map<string, string>; changes: string[] }) {
          assert.equal(element.name, 'meta');
          assert.equal(element.held.get('name'), 'referrer', 'it says what it is before it goes in');
          element.changes.push(element.held.get('content')!);
          head.push(element);
        },
      },
    },
  };
  return {
    win: win as unknown as Window,
    at: (now: string) => void (win.location.search = now),
    head,
    /** Every word the browser was given, in order. */
    told: () => head.flatMap((one) => one.changes),
  };
}

test('while the address holds a view the page names only the site to what comes next; without one it says what a browser takes unsaid', () => {
  const fake = fakeWindow('?find=ball&kind=toy');
  const addressed = referrerGuard(fixtureGame, fake.win);
  assert.equal(fake.head.length, 0, 'nothing before the store has said where the page is');
  addressed();
  assert.deepEqual(fake.told(), ['origin']);
  assert.equal(fake.head[0]!.held.has('data-kit-referrer'), true, "the element is marked as the kit's");
  // Another view, and the same address told again: nothing new to say.
  fake.at('?rare=1');
  addressed();
  addressed();
  assert.deepEqual(fake.told(), ['origin']);
  // The view is gone: what was said is taken back by saying the other thing, in the same element.
  // (Taking the element out would leave the browser with "origin".)
  fake.at('?utm_source=a');
  addressed();
  assert.deepEqual(fake.told(), ['origin', UNSAID]);
  assert.equal(UNSAID, 'strict-origin-when-cross-origin');
  fake.at('');
  addressed();
  assert.deepEqual(fake.told(), ['origin', UNSAID]);
  // And a view again, under the old name of the search text.
  fake.at('?q=ball');
  addressed();
  assert.deepEqual(fake.told(), ['origin', UNSAID, 'origin']);
  assert.equal(fake.head.length, 1, 'one element, whatever comes');
});

test('a page whose address never holds a view is not touched', () => {
  const fake = fakeWindow('');
  const addressed = referrerGuard(fixtureGame, fake.win);
  addressed();
  fake.at('?utm_source=a&finder=1');
  addressed();
  assert.equal(fake.head.length, 0);
  fake.at('?find=ball');
  addressed();
  assert.deepEqual(fake.told(), ['origin'], 'from its first view on it is');
});

test('the section of a game with sections is a view; in a game without, a parameter of that name is not', () => {
  const sectioned = fakeWindow('?shelf=tool');
  referrerGuard(sectionedGame, sectioned.win)();
  assert.deepEqual(sectioned.told(), ['origin']);
  const plain = fakeWindow('?shelf=tool');
  referrerGuard(fixtureGame, plain.win)();
  assert.equal(plain.head.length, 0);
});
