// JSON is read as "unknown": the data test, not the compiler, vouches for its
// shape, and the compiler does not have to infer a type for 1,500 cards.
declare module '*.json' {
  const value: unknown;
  export default value;
}

/**
 * Whether the site shows a file on a ground (an entry of `data/sources.json` with a `ground`, and
 * the switch of `src/game/build.ts` not off): set by the build, in `vite.config.ts`. Where it is
 * false, what follows it in a condition is cut out of the script, so a site without such a file is
 * sent nothing of what the kit draws for one. Only for the components in `src/kit/ui/`.
 */
declare const KIT_GROUND: boolean;

/**
 * Whether the site names an address its visits are counted at without cookies (`count.visits` in
 * the config): set by the build, in `vite.config.ts`. Where it is false, what follows it in a
 * condition is cut out of the script, so a site that counts nothing that way is sent nothing of
 * the sender and of what the page says of such a count. Only for `src/kit/main.tsx` and the
 * components in `src/kit/ui/`: nothing that the unit tests run in Node reads it.
 */
declare const KIT_COUNT: boolean;

/**
 * Whether the site is in more than one language (`languages` in the config): set by the build, in
 * `vite.config.ts`. Where it is false, what follows it in a condition is cut out of the script, so
 * a site in one language is sent nothing of the note under a card or of the line a first visit
 * shows where the browser asks for another language of the site. Such a site is not built from
 * their modules either (`src/kit/core/onelanguage.ts`). Only for `src/kit/main.tsx` and the
 * components in `src/kit/ui/`.
 */
declare const KIT_MANY: boolean;
