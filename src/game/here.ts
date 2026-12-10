/**
 * What an entry shows for a picture, with the site's own records (shows.ts has the rule): the list of
 * the pictures a model made (ai-list.ts), the record of the entries that carry a base card's name
 * (data/prints.json), and the two settings (shown.ts).
 *
 * By name: the bundler ships the three lists of the record and not the note around them.
 */
import cardData from '../../data/cards.json';
import { checks, own, same } from '../../data/prints.json';
import { AI_ON } from './ai-list.ts';
import { AI_SHOWN, ART_SHOWN } from './shown.ts';
import { recordsOf, shows, type CheckLine, type Entry, type OwnLine, type SameLine, type Shows } from './shows.ts';

const RECORDS = recordsOf({
  cards: cardData.cards as readonly Entry[],
  prints: { same: same as readonly SameLine[], own: own as readonly OwnLine[], checks: checks as readonly CheckLine[] },
  ai: AI_ON,
  artShown: ART_SHOWN,
  aiShown: AI_SHOWN,
});

/** What an entry of the site shows. */
export const showsHere = (card: Entry): Shows => shows(card, RECORDS);

/** What the record says the art of an entry's own printed card shows: its alternative text. */
export const ownWords = (id: string): string => (own as readonly OwnLine[]).find((line) => line.entry === id)?.shows ?? '';
