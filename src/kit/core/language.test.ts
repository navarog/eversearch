import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fixtureGame, spokenGame } from './fixture.ts';
import { FROM_KEY, makeTranslator, pickLanguage, translateCards, translatedTexts } from './i18n.ts';
import { LANGUAGE_CODE, browserLanguage, languageDir, languageLocale, matchLanguage, ownLanguage, readLanguage, writtenLanguage } from './language.ts';

test('a language is written the way its code says, unless the game says otherwise', () => {
  for (const code of ['ar', 'he', 'fa', 'ur', 'ar-EG', 'ku-Arab', 'uz-Arab-AF', 'yi']) assert.equal(languageDir({}, code), 'rtl', code);
  for (const code of ['en', 'de', 'ja', 'zh-Hant', 'az-Latn', 'ku', 'sr-Cyrl', 'qab']) assert.equal(languageDir({}, code), 'ltr', code);
  // A script the code names decides before the language: Azerbaijani in Arabic letters, Hebrew in Latin ones.
  assert.equal(languageDir({}, 'az-Arab'), 'rtl');
  assert.equal(languageDir({}, 'he-Latn'), 'ltr');
  // The game's word is the last one: a made-up language has no code that says anything.
  assert.equal(languageDir(spokenGame, 'qab'), 'rtl');
  assert.equal(languageDir({ languageSettings: { ar: { dir: 'ltr' } } }, 'ar'), 'ltr');
});

test('dates and numbers go by the language, or by the tag the game names for it', () => {
  assert.equal(languageLocale({}, 'de'), 'de');
  assert.equal(languageLocale({ languageSettings: { en: { locale: 'en-GB' } } }, 'en'), 'en-GB');
  const day = Date.UTC(2026, 11, 4, 23, 30);
  const british = makeTranslator('en', [{}], { locale: 'en-GB' });
  assert.equal(british.date(day), '4 December 2026');
  assert.equal(british.date('2026-12-04'), '4 December 2026', 'a day as a file writes it');
  assert.equal(british.number(1234567), '1,234,567');
  assert.equal(british.locale, 'en-GB');
  const german = makeTranslator('de', [{}]);
  assert.equal(german.date(day), '4. Dezember 2026');
  assert.equal(german.number(1234567), '1.234.567');
  assert.equal(german.number(0.5, { style: 'percent' }), '50 %');
  assert.equal(german.locale, 'de');
  assert.equal(german.dir, 'ltr');
  assert.equal(makeTranslator('qab', [{}], { dir: 'rtl' }).dir, 'rtl');
  // A day that is none is shown as it was given, not as "Invalid Date".
  assert.equal(german.date('soon'), 'soon');
  // A made-up language, and a tag that is none: numbers and dates are still written, and nothing throws.
  assert.equal(makeTranslator('qaa', [{}]).number(1234), new Intl.NumberFormat('qaa').format(1234));
  assert.equal(makeTranslator('not a tag', [{}], { locale: '!!' }).number(1234), '1,234');
  // The time of day is the caller's to ask for.
  assert.equal(british.date(day, { hour: '2-digit', minute: '2-digit', timeZone: 'UTC', hourCycle: 'h23' }), '23:30');
});

test('a day is the same day west of Greenwich, with options of the caller as well, until the caller names a time zone', () => {
  // The machine's time zone is set for this test and put back after it: New York is five hours behind
  // UTC in December, so midnight in UTC is the evening before there.
  const before = process.env.TZ;
  process.env.TZ = 'America/New_York';
  try {
    assert.equal(new Date(Date.UTC(2026, 11, 4)).getDate(), 3, 'the machine is west of Greenwich for this test');
    const british = makeTranslator('en', [{}], { locale: 'en-GB' });
    assert.equal(british.date('2026-12-04'), '4 December 2026');
    assert.equal(british.date('2026-12-04', { day: 'numeric', month: 'short' }), '4 Dec');
    assert.equal(british.date('2026-12-04', { dateStyle: 'medium' }), '4 Dec 2026');
    assert.equal(british.date(new Date('2026-12-04'), { weekday: 'long' }), 'Friday');
    // A moment in a time zone the caller names: half past eleven at night in UTC is the same evening in New York.
    const late = Date.UTC(2026, 11, 4, 23, 30);
    assert.equal(british.date(late, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'America/New_York' }), '4 Dec, 18:30');
    assert.equal(british.date(late, { day: 'numeric', month: 'short', timeZone: 'Asia/Tokyo' }), '5 Dec');
    // An option that is there and names nothing is no time zone.
    assert.equal(british.date('2026-12-04', { day: 'numeric', month: 'short', timeZone: undefined }), '4 Dec');
  } finally {
    if (before === undefined) delete process.env.TZ;
    else process.env.TZ = before;
  }
});

test("the browser's language is matched by its whole tag, then by script for Chinese, then by the language", () => {
  assert.equal(matchLanguage(['en', 'pt-BR', 'pt'], 'pt-br'), 'pt-BR');
  assert.equal(matchLanguage(['en', 'pt-BR'], 'pt-PT'), 'pt-BR', 'the same language, written for another country');
  assert.equal(matchLanguage(['en', 'de'], 'de-AT'), 'de');
  assert.equal(matchLanguage(['en', 'de'], 'fr'), undefined);
  // Chinese is two written languages.
  const chinese = ['en', 'zh-Hans', 'zh-Hant'];
  assert.equal(matchLanguage(chinese, 'zh-TW'), 'zh-Hant');
  assert.equal(matchLanguage(chinese, 'zh-HK'), 'zh-Hant');
  assert.equal(matchLanguage(chinese, 'zh-Hant-MO'), 'zh-Hant');
  assert.equal(matchLanguage(chinese, 'zh-CN'), 'zh-Hans');
  assert.equal(matchLanguage(chinese, 'zh-SG'), 'zh-Hans');
  assert.equal(matchLanguage(chinese, 'zh'), 'zh-Hans');
  assert.equal(matchLanguage(['en', 'zh-TW', 'zh-CN'], 'zh-Hans'), 'zh-CN');
  assert.equal(matchLanguage(['en', 'zh'], 'zh-TW'), 'zh', 'the other script is still the language, where the site has one');
  // Norwegian is asked for as `no` and as `nb`.
  assert.equal(matchLanguage(['en', 'nb'], 'no'), 'nb');
  assert.equal(matchLanguage(['en', 'no'], 'nb-NO'), 'no');
  assert.equal(matchLanguage(['en', 'nb'], 'nn'), undefined);
  assert.equal(pickLanguage(['en', 'de'], ['fr', 'de-CH', 'en']), 'de');
  assert.equal(pickLanguage(['en', 'de'], ['fr']), 'en');
  for (const code of ['de', 'pt-BR', 'zh-Hant', 'qaa', 'es-419']) assert.match(code, LANGUAGE_CODE);
  for (const code of ['', 'd', 'de_AT', 'de AT', 'de&x', '12']) assert.doesNotMatch(code, LANGUAGE_CODE);
});

test('a visit begins in the language the visitor picked, else in one of the browser\'s that the site begins in, else in the first', () => {
  assert.deepEqual(ownLanguage(spokenGame, 'qab', ['qaa']), { language: 'qab', came: 'choice' });
  assert.deepEqual(ownLanguage(spokenGame, 'en', ['qaa']), { language: 'en', came: 'choice' }, 'the first language is picked like any other');
  assert.deepEqual(ownLanguage(spokenGame, 'xx', ['qaa']), { language: 'qaa', came: 'browser' }, 'a pick the site no longer has is none');
  assert.deepEqual(ownLanguage(spokenGame, null, ['qaa-QM', 'en']), { language: 'qaa', came: 'browser' });
  // A language the site has but does not begin in is passed over: the page stays in the first language,
  assert.deepEqual(ownLanguage(spokenGame, null, ['qab']), { language: 'en', came: 'first' });
  // unless a later one of the browser's is one it begins in,
  assert.deepEqual(ownLanguage(spokenGame, null, ['fr', 'qab', 'qaa']), { language: 'qaa', came: 'browser' });
  // and the first language, asked for before that one, is where the looking ends.
  assert.deepEqual(ownLanguage(spokenGame, null, ['qab', 'en-GB', 'qaa']), { language: 'en', came: 'first' });
  assert.deepEqual(ownLanguage(spokenGame, null, []), { language: 'en', came: 'first' });
  assert.equal(browserLanguage(spokenGame, ['fr', 'qab', 'qaa']), 'qab');
  assert.equal(browserLanguage(spokenGame, ['fr']), undefined);
});

test('the rule for reading an address and the rule for writing one agree', () => {
  const own = { language: 'qaa', came: 'choice' } as const;
  assert.deepEqual(readLanguage(spokenGame, { lang: 'qab', q: 'drum' }, own), { language: 'qab', came: 'address' });
  assert.deepEqual(readLanguage(spokenGame, { q: 'drum' }, own), { language: 'en', came: 'first' });
  assert.deepEqual(readLanguage(spokenGame, { q: '  ' }, own), own);
  assert.deepEqual(readLanguage(spokenGame, { lang: 'xx', q: '' }, own), own);
  // Whatever is shown, in whichever view: the address written for it is read as that language again.
  for (const shown of spokenGame.languages) {
    for (const q of ['', 'drum']) {
      for (const mine of spokenGame.languages) {
        for (const carried of [false, true]) {
          const lang = writtenLanguage(spokenGame, shown, q, mine, carried);
          assert.equal(readLanguage(spokenGame, { ...(lang === undefined ? {} : { lang }), q }, { language: mine, came: 'choice' }).language, shown, `${shown} ${q} ${mine}`);
          // And `lang` is there only where it is needed, or where it carries a pick.
          const needed = shown !== (q === '' ? mine : 'en');
          assert.equal(lang !== undefined, needed || carried, `${shown} "${q}" ${mine} ${carried}`);
        }
      }
    }
  }
  assert.equal(writtenLanguage(fixtureGame, 'en', 'drum', 'en', true), undefined, 'a game in one language never writes one');
});

test('what a file of card texts says its texts are from is no text of the card', () => {
  const cards = [
    { id: 'a', name: 'Hammer', text: 'Hits.' },
    { id: 'b', name: 'Drum', text: 'Booms.' },
  ];
  const file = { a: { name: 'Hammeraeno', text: 'Hitsaeno.', [FROM_KEY]: { text: 'machine' } } };
  assert.deepEqual(translateCards(cards, file), [{ id: 'a', name: 'Hammeraeno', text: 'Hitsaeno.' }, cards[1]]);
  assert.deepEqual(translatedTexts(file, 'a'), [{ field: 'name' }, { field: 'text', from: 'machine' }]);
  assert.deepEqual(translatedTexts(file, 'b'), []);
  assert.deepEqual(translatedTexts(null, 'a'), []);
});
