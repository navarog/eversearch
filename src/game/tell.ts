/**
 * How a control of the site's own tells the count without cookies that it was used (docs/KIT.md,
 * "count what is used"). The kit's controls tell their own names; these are the calls for the site's:
 * the games, "Reset", "works with", the note on what is missing, the round button, the links of an
 * entry's details, and the links that lead away from the site.
 *
 * A name is a fixed word, written out at the call: one of `USES.own` in config.ts, or the kit's name
 * for what the control does (`filter-reset`, `filter-with`, and `filter-game` with the game that was
 * pressed). The kit looks it up in the site's list and sends a name of the list alone, once for a
 * page load, to the site's own count address; a build without a count address, or without the list,
 * has a door that does nothing. So a call needs no condition, and holds none.
 *
 * What a call may hand over is in the types below, and it is all there is: no word a visitor typed,
 * no address, no title, nothing the browser keeps, and of an entry nothing (the kit names the entry
 * whose details are drawn, by its id of the data). A control tells its use at a press of the
 * visitor's. What an address sets, or what the browser has kept, is no press and tells nothing.
 * test/uses.test.mjs reads every call in src/game/ for that.
 */
import { countEvent } from '../kit/app/count.ts';
import type { GameId, USES } from './config.ts';

/** A name of a control of the site's own. */
export type OwnUse = (typeof USES.own)[number];

/** The kit's names that a control of the site's own tells, because it does what the kit's control does. */
type KitUse = 'filter-reset' | 'filter-with';

/** A control was used: its name, and nothing else. */
export function tell(name: OwnUse | KitUse): void {
  countEvent(name);
}

/** A game was pressed in the switch: the filter's name, and the game's as the config has it. */
export function tellGame(game: GameId): void {
  countEvent('filter-game', game);
}

/**
 * For a link that leads away from the site: its click is told by the name of its kind, as the kit
 * tells its own links (`told` in src/kit/ui/Count.tsx). A link is told by its click: a middle click, a
 * finger held on it and the browser's own menu tell nothing.
 */
export const telling = (name: OwnUse): { onClick: () => void } => ({ onClick: () => tell(name) });
