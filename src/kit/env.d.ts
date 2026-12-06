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
