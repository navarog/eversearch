/**
 * What the site's own specs share (everdell.spec.ts, first-visit.spec.ts, kind-order.spec.ts,
 * theme.spec.ts): a browser that nothing leaves, and the texts of the page by their key.
 *
 * The page links other hosts: the publisher's documents in the notice, the repository, the sources
 * on the credits. A test that clicks the wrong link would ask one of them for a file. The kit's
 * fixtures fail such a test (`watch`), and by then the request is sent. So here a request to any
 * address but the build's own is refused before it is sent: in the context a test is given (`test`
 * below) and in every context a spec opens itself (`keepAtHome`, the line after the one that refuses
 * Google's hosts; test/publish.test.mjs holds both). A test that plays another host with a stand-in
 * sets its route later, and the later route is asked first.
 */
import type { BrowserContext } from '@playwright/test';
import { en } from '../src/kit/i18n/en.ts';
import { game, test as kit } from './fixtures.ts';

/** Refuses, in this context, every request to an address that is not `home`'s own. */
export async function keepAtHome(context: BrowserContext, home: string | undefined): Promise<void> {
  if (!home) throw new Error('keepAtHome: the address of the build is not known (baseURL)');
  const { origin } = new URL(home);
  await context.route(
    (url) => /^https?:$/.test(url.protocol) && url.origin !== origin,
    (route) => route.abort('blockedbyclient'),
  );
}

/**
 * The kit's `test`, with the context kept at home before anything else is done with it: the kit's
 * own routes and a test's stand-ins come after this one, and are asked before it.
 */
export const test = kit.extend({
  context: async ({ context, baseURL }, hand) => {
    await keepAtHome(context, baseURL);
    await hand(context);
  },
});

/**
 * A text as the page shows it: the site's, or the kit's where the site has none. A key that neither
 * table has throws. Playwright reads `hasText: undefined` as no filter at all, and a locator that was
 * meant for one link is then every link of its place.
 */
export function text(key: string): string {
  const words = game.texts.en?.[key] ?? (en as Record<string, string>)[key];
  if (words === undefined) throw new Error(`no text "${key}" in the site's table (src/game/config.ts) or in the kit's (src/kit/i18n/en.ts)`);
  return words;
}
